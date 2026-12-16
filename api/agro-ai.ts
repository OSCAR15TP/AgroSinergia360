import { GoogleGenAI } from '@google/genai';

const MAX_BODY_CHARS = 12 * 1024 * 1024;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const PRIMARY_TIMEOUT_MS = 14_000;
const FALLBACK_TIMEOUT_MS = 12_000;
const MODEL_ID = 'gemini-4-hydrogen';
const FALLBACK_MODEL_ID = 'gemini-3.5-flash-lite';

const SYSTEM_PROMPT = `Eres AgroIA, un asistente técnico agropecuario para agricultores del Perú, con foco en la región San Martín (Alto Mayo y Moyobamba), en los cultivos de café, cacao y arroz.

Explica con español sencillo, natural y respetuoso. Mantén tus respuestas claras y concisas (alrededor de 120 a 180 palabras en total). Responde primero lo más útil y usa solo las secciones necesarias: Respuesta directa, Qué debes observar, Qué puedes hacer ahora, Cuándo buscar ayuda especializada y Fuente consultada.

No conviertas una posibilidad en un diagnóstico confirmado. No inventes datos, fuentes, dosis, productos ni requisitos legales. Usa únicamente la ficha técnica incluida para el área seleccionada cuando esté disponible. Si la ficha no alcanza, dilo claramente y pide los datos que faltan. En cultivos no indiques aplicar productos sin recomendar confirmar el diagnóstico y la etiqueta local. Explica los términos técnicos con palabras cotidianas. Usa el contexto peruano: cuando recomiendes ayuda especializada menciona entidades como SENASA, INIA, MIDAGRI, la agencia agraria de la zona o la cooperativa del agricultor, y si hablas de costos usa soles (S/). Si la información de la ficha no corresponde a las condiciones de San Martín, dilo.`;

const IMAGE_SYSTEM_ADDON = `Para esta fotografía: primero describe en dos o tres frases lo que se ve (color, forma y ubicación de las manchas: hoja, fruto, grano o espiga). Luego menciona como máximo TRES posibles causas del cultivo elegido que coincidan con la ubicación y la forma de lo que se ve, de la más a la menos probable, siempre como posibilidades y nunca como diagnóstico confirmado. No mezcles enfermedades de la hoja con enfermedades del grano o del fruto si las manchas no están en ese órgano. Si una posible causa aparece en la ficha local, relaciónala con ella; si NO aparece, escribe "No está en la guía local" junto a ese nombre y recomienda confirmar con un técnico agrónomo, la cooperativa o SENASA. No uses tablas: responde con listas cortas y lenguaje sencillo. No des dosis, cantidades de fertilizante o de productos, ni láminas de agua que no estén escritas en la ficha local, y no inventes cifras. No inventes enfermedades. Si la imagen no muestra una planta del cultivo elegido o no es clara, dilo y pide otra foto (haz y envés de la hoja, el fruto, la espiga o la planta completa).`;

const DIAGNOSIS_SYSTEM_ADDON = `Evalúa la fotografía del cultivo elegido y responde únicamente con JSON válido.
Usa "severity": "success" si la planta se ve sana, "warning" si hay signos leves o moderados que requieren monitoreo o manejo cultural, y "danger" si hay síntomas avanzados o riesgo serio que requiere revisión técnica pronta.
En "label" escribe una hipótesis breve y prudente (por ejemplo, "Posible roya amarilla (por confirmar)" o "Follaje aparentemente sano"). Nunca presentes una hipótesis como diagnóstico definitivo.
En "confidence" indica un número entre 0.1 y 0.95 según la nitidez y claridad de la imagen.
En "summary" describe en 2 o 3 frases sencillas lo que se observa en la foto y qué falta verificar en campo.
En "recommendations" incluye hasta 4 acciones seguras y concretas (por ejemplo, revisar envés de hojas, mejorar ventilación o drenaje, consultar con SENASA/cooperativa, tomar otra foto si está borrosa) sin inventar dosis químicas.`;

interface AgroAiRequestBody {
  message?: unknown;
  area?: unknown;
  mode?: unknown;
  conversationHistory?: unknown;
  farmContext?: unknown;
  guideContext?: unknown;
  guideTitle?: unknown;
  language?: unknown;
  description?: unknown;
  imageDataUrl?: unknown;
}

interface AgroAiResponsePayload {
  status: number;
  body: Record<string, unknown>;
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || process.env.AGRO_GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function parseImageDataUrl(dataUrl: string): { mimeType: 'image/jpeg' | 'image/png' | 'image/webp'; data: string } | null {
  const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\r\n]+)$/i);
  if (!match) return null;
  const mimeType = match[1].toLowerCase() as 'image/jpeg' | 'image/png' | 'image/webp';
  const base64 = match[2].replace(/\s+/g, '');
  const estimatedBytes = Math.ceil((base64.length * 3) / 4);
  if (estimatedBytes === 0 || estimatedBytes > MAX_IMAGE_BYTES) return null;
  return { mimeType, data: base64 };
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('AI_TIMEOUT'));
    }, timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function mapGeminiError(cause: unknown): { status: number; message: string } {
  const errObj = typeof cause === 'object' && cause !== null ? (cause as { statusCode?: unknown; status?: unknown; name?: unknown }) : {};
  if ((cause instanceof Error && cause.message === 'AI_TIMEOUT') || errObj.name === 'RequestTimeoutError') {
    return { status: 504, message: 'La IA tardó demasiado en responder. Intenta de nuevo.' };
  }
  const status =
    typeof errObj.statusCode === 'number'
      ? errObj.statusCode
      : typeof errObj.status === 'number'
        ? errObj.status
        : 0;
  const rawMessage = cause instanceof Error ? cause.message : String(cause ?? '');
  const lower = rawMessage.toLowerCase();

  if (status === 400 && (lower.includes('api_key_invalid') || lower.includes('api key not valid'))) {
    return { status: 502, message: 'La clave de IA configurada en el servidor no es válida. Verifica GEMINI_API_KEY.' };
  }
  if (status === 401 || status === 403 || lower.includes('permission_denied') || lower.includes('api_key_invalid')) {
    return { status: 502, message: 'La clave de IA configurada en el servidor no es válida o no tiene permisos.' };
  }
  if (status === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return { status: 429, message: 'Se alcanzó temporalmente el límite de solicitudes de IA. Intenta de nuevo en unos minutos.' };
  }
  if (status === 503 || lower.includes('unavailable') || lower.includes('overloaded') || lower.includes('high demand') || lower.includes('ai_incomplete_stream')) {
    return { status: 503, message: 'El servicio de IA está saturado temporalmente. Intenta de nuevo en unos segundos.' };
  }
  return {
    status: 502,
    message: 'No fue posible obtener respuesta del servicio de IA en este momento.',
  };
}

async function processAgroAiRequest(rawBody: unknown): Promise<AgroAiResponsePayload> {
  const body = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as AgroAiRequestBody;
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const imageDataUrl = typeof body.imageDataUrl === 'string' ? body.imageDataUrl.trim() : '';

  if (!message && !imageDataUrl) {
    return {
      status: 400,
      body: { error: 'Escribe una pregunta o adjunta una fotografía para continuar.' },
    };
  }

  const ai = getAiClient();
  if (!ai) {
    return {
      status: 503,
      body: { error: 'Falta configurar GEMINI_API_KEY en las variables de entorno del servidor (por ejemplo, en Vercel o Secrets).' },
    };
  }

  const area = body.area === 'cafe' || body.area === 'arroz' || body.area === 'cacao' ? body.area : 'arroz';
  const mode = body.mode === 'diagnosis' ? 'diagnosis' : 'chat';
  const languageNames: Record<string, string> = { es: 'español', en: 'inglés', pt: 'portugués' };
  const language = typeof body.language === 'string' && body.language in languageNames ? body.language : 'es';

  const systemParts: string[] = [
    `${SYSTEM_PROMPT}\n\nResponde en ${languageNames[language]}. Área elegida: ${area}.`,
  ];

  if (typeof body.guideContext === 'string' && body.guideContext.trim()) {
    const title = typeof body.guideTitle === 'string' && body.guideTitle.trim() ? body.guideTitle.trim() : 'ficha técnica local';
    systemParts.push(`Fuente disponible: ${title}.\n${body.guideContext.slice(0, 12000)}`);
  } else {
    systemParts.push('No hay una ficha técnica local disponible. Explica qué información falta y no inventes recomendaciones específicas.');
  }

  if (typeof body.farmContext === 'string' && body.farmContext.trim()) {
    systemParts.push(`Datos de la finca:\n${body.farmContext.slice(0, 3000)}`);
  }

  if (Array.isArray(body.conversationHistory) && body.conversationHistory.length > 0 && !imageDataUrl) {
    const turns = body.conversationHistory
      .slice(-8)
      .map((item) => {
        if (!item || typeof item !== 'object') return '';
        const role = (item as { role?: unknown }).role;
        const text = (item as { text?: unknown }).text;
        if ((role === 'user' || role === 'assistant') && typeof text === 'string' && text.trim()) {
          return `${role === 'user' ? 'Agricultor' : 'AgroIA'}: ${text.trim().slice(0, 1500)}`;
        }
        return '';
      })
      .filter(Boolean);
    if (turns.length > 0) {
      systemParts.push(`Historial reciente de la conversación:\n${turns.join('\n')}`);
    }
  }

  const parsedImage = imageDataUrl ? parseImageDataUrl(imageDataUrl) : null;
  if (imageDataUrl && !parsedImage) {
    return {
      status: 400,
      body: { error: 'La imagen debe ser JPG, PNG o WebP y pesar menos de 8 MB.' },
    };
  }

  if (parsedImage) {
    systemParts.push(mode === 'diagnosis' ? DIAGNOSIS_SYSTEM_ADDON : IMAGE_SYSTEM_ADDON);
  }

  const description = typeof body.description === 'string' ? body.description.trim().slice(0, 2000) : '';
  const systemInstruction = systemParts.join('\n\n');

  const startedAt = Date.now();
  try {
    const input = parsedImage
      ? [
          {
            type: 'image' as const,
            mime_type: parsedImage.mimeType,
            data: parsedImage.data,
          },
          {
            type: 'text' as const,
            text:
              mode === 'diagnosis'
                ? `Analiza esta fotografía del cultivo de ${area}. ${description ? `Observación adicional: ${description}` : 'Sin observación adicional.'}`
                : `Describe únicamente las señales visibles en esta fotografía del área de ${area}. ${description ? `La persona observa: ${description}` : 'No hay una descripción adicional.'} Explica qué datos faltan para comparar con la ficha técnica. No confirmes una enfermedad ni recomiendes productos basándote solo en la imagen.`,
          },
        ]
      : message.slice(0, 4000);

    const runModel = async (modelId: string, perModelTimeoutMs: number): Promise<string> => {
      const controller = new AbortController();
      const execute = async (): Promise<string> => {
        const stream = await ai.interactions.create(
          {
            model: modelId,
            input,
            system_instruction: systemInstruction,
            ...(modelId === MODEL_ID
              ? {
                  generation_config: {
                    thinking_level: 'low' as const,
                  },
                }
              : {}),
            stream: true,
            store: false,
            ...(mode === 'diagnosis'
              ? {
                  response_format: {
                    type: 'text' as const,
                    mime_type: 'application/json',
                    schema: {
                      type: 'object',
                      properties: {
                        label: { type: 'string', description: 'Nombre breve de la hipótesis observada o estado del cultivo' },
                        confidence: { type: 'number', description: 'Nivel de confianza entre 0.1 y 0.95' },
                        severity: { type: 'string', enum: ['success', 'warning', 'danger'] },
                        summary: { type: 'string', description: 'Resumen claro de lo observado en la foto' },
                        recommendations: {
                          type: 'array',
                          items: { type: 'string' },
                          description: 'Hasta 4 recomendaciones seguras para el agricultor',
                        },
                      },
                      required: ['label', 'confidence', 'severity', 'summary', 'recommendations'],
                    },
                  },
                }
              : {}),
          },
          {
            timeout_ms: perModelTimeoutMs,
            signal: controller.signal,
            retries: {
              strategy: 'none',
            },
          },
        );

        const textChunks: string[] = [];
        let completed = false;
        let completedText = '';
        let completedStatus = '';

        for await (const event of stream) {
          if (event.event_type === 'error') {
            throw new Error(event.error?.message || 'AI_STREAM_ERROR');
          }
          if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
            textChunks.push(event.delta.text);
          } else if (event.event_type === 'interaction.completed') {
            completed = true;
            completedStatus = event.interaction.status ?? '';
            const steps = event.interaction.steps ?? [];
            const stepTexts: string[] = [];
            for (const step of steps) {
              if (step.type === 'model_output' && Array.isArray(step.content)) {
                for (const item of step.content) {
                  if (item.type === 'text' && typeof item.text === 'string' && item.text) {
                    stepTexts.push(item.text);
                  }
                }
              }
            }
            const joinedStepText = stepTexts.join('').trim();
            if (joinedStepText) {
              completedText = joinedStepText;
            }
          }
        }

        if (!completed || (completedStatus && completedStatus !== 'completed')) {
          throw new Error('AI_INCOMPLETE_STREAM');
        }

        const streamedText = textChunks.join('').trim();
        return completedText.length >= streamedText.length ? completedText : streamedText;
      };

      try {
        return await withTimeout(execute(), perModelTimeoutMs);
      } catch (err) {
        controller.abort();
        throw err;
      }
    };

    let rawReply = '';
    try {
      rawReply = await runModel(MODEL_ID, PRIMARY_TIMEOUT_MS);
    } catch (primaryErr) {
      const mappedPrimary = mapGeminiError(primaryErr);
      if (mappedPrimary.status === 429 || mappedPrimary.status === 503 || mappedPrimary.status === 504) {
        console.info(`agro-ai primary ${MODEL_ID} unavailable (${mappedPrimary.status}), using ${FALLBACK_MODEL_ID}`);
        rawReply = await runModel(FALLBACK_MODEL_ID, FALLBACK_TIMEOUT_MS);
      } else {
        throw primaryErr;
      }
    }

    if (!rawReply) {
      return { status: 502, body: { error: 'La IA devolvió una respuesta vacía.' } };
    }

    if (mode === 'diagnosis') {
      const cleanedJson = rawReply.replace(/^```(?:json)?\s*/i, '').replace(/```$/i, '').trim();
      JSON.parse(cleanedJson);
      return { status: 200, body: { reply: cleanedJson } };
    }

    return { status: 200, body: { reply: rawReply } };
  } catch (cause) {
    console.error(`agro-ai server error after ${Date.now() - startedAt}ms:`, cause);
    const mapped = mapGeminiError(cause);
    return { status: mapped.status, body: { error: mapped.message } };
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const rawText = await request.text();
    if (rawText.length > MAX_BODY_CHARS) {
      return Response.json(
        { error: 'La solicitud excede el tamaño máximo permitido (12 MB).' },
        { status: 413 },
      );
    }

    let parsed: unknown = null;
    if (rawText.trim()) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        return Response.json(
          { error: 'El cuerpo de la solicitud no es un JSON válido.' },
          { status: 400 },
        );
      }
    }

    const result = await processAgroAiRequest(parsed);
    return Response.json(result.body, { status: result.status });
  } catch (err) {
    console.error('Vercel /api/agro-ai error:', err);
    return Response.json(
      { error: 'No se pudo procesar la consulta en el servidor.' },
      { status: 500 },
    );
  }
}

export async function GET(): Promise<Response> {
  return Response.json(
    { error: 'Método no permitido. Usa POST para consultar a AgroIA.' },
    { status: 405 },
  );
}
