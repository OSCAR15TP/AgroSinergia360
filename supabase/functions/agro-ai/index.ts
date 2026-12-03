// Orígenes permitidos para llamar a esta función desde el navegador.
// Puedes cambiarlos sin tocar el código con el secreto ALLOWED_ORIGINS (separados por comas).
const DEFAULT_ALLOWED_ORIGINS = [
  "https://agrosinergia360.com",
  "https://www.agrosinergia360.com",
  "https://cultiva-tech-2026.vercel.app",
  "http://localhost:5173",
  "http://localhost:4173",
];

const GROQ_MODELS_TIMEOUT_MS = 15_000;
const GROQ_CHAT_TIMEOUT_MS = 50_000;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

const SYSTEM_PROMPT = `Eres AgroIA, un asistente técnico agropecuario para agricultores del Perú, con foco en la región San Martín (Alto Mayo y Moyobamba), en los cultivos de café, cacao y arroz.

Explica con español sencillo, natural y respetuoso. Responde primero lo más útil y usa solo las secciones necesarias: Respuesta directa, Qué debes observar, Qué puedes hacer ahora, Cuándo buscar ayuda especializada y Fuente consultada.

No conviertas una posibilidad en un diagnóstico confirmado. No inventes datos, fuentes, dosis, productos ni requisitos legales. Usa únicamente la ficha técnica incluida para el área seleccionada. Si la ficha no alcanza, dilo claramente y pide los datos que faltan. En cultivos no indiques aplicar productos sin recomendar confirmar el diagnóstico y la etiqueta local. Explica los términos técnicos con palabras cotidianas. Usa el contexto peruano: cuando recomiendes ayuda especializada menciona entidades como SENASA, INIA, MIDAGRI, la agencia agraria de la zona o la cooperativa del agricultor, y si hablas de costos usa soles (S/). Si la información de la ficha no corresponde a las condiciones de San Martín, dilo.`;

// Instrucciones extra solo para análisis de fotos: permite sugerir otras posibilidades que no estén en la guía local,
// siempre como hipótesis y sin dosis ni productos.
const IMAGE_SYSTEM_ADDON = `Para esta fotografía: primero describe en dos o tres frases lo que se ve (color, forma y ubicación de las manchas: hoja, fruto, grano o espiga). Luego menciona como máximo TRES posibles causas del cultivo elegido que coincidan con la ubicación y la forma de lo que se ve, de la más a la menos probable, siempre como posibilidades y nunca como diagnóstico confirmado. No mezcles enfermedades de la hoja con enfermedades del grano o del fruto si las manchas no están en ese órgano. Si una posible causa aparece en la ficha local, relaciónala con ella; si NO aparece, escribe "No está en la guía local" junto a ese nombre y recomienda confirmar con un técnico agrónomo, la cooperativa o SENASA. No uses tablas: responde con listas cortas y lenguaje sencillo. No des dosis, cantidades de fertilizante o de productos, ni láminas de agua que no estén escritas en la ficha local, y no inventes cifras. No inventes enfermedades. Si la imagen no muestra una planta del cultivo elegido o no es clara, dilo y pide otra foto (haz y envés de la hoja, el fruto, la espiga o la planta completa).`;

interface RequestBody {
  message?: unknown;
  area?: unknown;
  conversationHistory?: unknown;
  farmContext?: unknown;
  guideContext?: unknown;
  guideTitle?: unknown;
  language?: unknown;
  description?: unknown;
  imageDataUrl?: unknown;
}

function allowedOrigins(): string[] {
  const configured = Deno.env.get("ALLOWED_ORIGINS");
  if (!configured) return DEFAULT_ALLOWED_ORIGINS;
  const list = configured.split(",").map((origin) => origin.trim()).filter(Boolean);
  return list.length > 0 ? list : DEFAULT_ALLOWED_ORIGINS;
}

function isOriginAllowed(origin: string): boolean {
  const allowed = allowedOrigins();
  return allowed.includes("*") || allowed.includes(origin);
}

function buildCorsHeaders(origin: string): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
    "Vary": "Origin",
  };
  if (origin && isOriginAllowed(origin)) {
    headers["Access-Control-Allow-Origin"] = allowedOrigins().includes("*") ? "*" : origin;
  }
  return headers;
}

function json(body: Record<string, unknown>, status: number, cors: Record<string, string>, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, ...extra, "Content-Type": "application/json" } });
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin") ?? "";
  const cors = buildCorsHeaders(origin);
  const reply = (body: Record<string, unknown>, status = 200, extra: Record<string, string> = {}) => json(body, status, cors, extra);

  if (origin && !isOriginAllowed(origin)) {
    console.error("agro-ai: origen no permitido", { origin });
    return reply({ error: "Origen no permitido." }, 403);
  }
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: cors });

  try {
    const body = await req.json() as RequestBody;
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const imageDataUrl = typeof body.imageDataUrl === "string" ? body.imageDataUrl : "";
    if (!message && !imageDataUrl) return reply({ error: "Escribe una pregunta o adjunta una fotografía para continuar." }, 400);
    const area = body.area === "cafe" || body.area === "arroz" || body.area === "cacao" ? body.area : "arroz";
    const languageNames: Record<string, string> = { es: "español", en: "inglés", pt: "portugués" };
    const language = typeof body.language === "string" && body.language in languageNames ? body.language : "es";
    const apiKey = Deno.env.get("GROQ_API_KEY");
    if (!apiKey) return reply({ error: "No hay una clave de IA conectada. Puedes usar la biblioteca local." }, 400);

    type VisionContent = Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }>;
    const messages: Array<{ role: "system" | "user" | "assistant"; content: string | VisionContent }> = [{ role: "system", content: `${SYSTEM_PROMPT}\n\nResponde en ${languageNames[language]}. Área elegida: ${area}.` }];
    if (typeof body.guideContext === "string" && body.guideContext.trim()) {
      const title = typeof body.guideTitle === "string" ? body.guideTitle : "ficha técnica local";
      messages.push({ role: "system", content: `Fuente disponible: ${title}.\n${body.guideContext}` });
    } else {
      messages.push({ role: "system", content: "No hay una ficha técnica local disponible. Explica qué información falta y no inventes recomendaciones específicas." });
    }
    if (typeof body.farmContext === "string") messages.push({ role: "system", content: `Datos de la finca:\n${body.farmContext}` });
    if (Array.isArray(body.conversationHistory)) {
      for (const item of body.conversationHistory.slice(-8)) {
        if (!item || typeof item !== "object") continue;
        const role = (item as { role?: unknown }).role;
        const text = (item as { text?: unknown }).text;
        if ((role === "user" || role === "assistant") && typeof text === "string") messages.push({ role, content: text.slice(0, 4000) });
      }
    }

    const hasImage = imageDataUrl.length > 0;
    if (hasImage) {
      const estimatedBytes = Math.ceil((imageDataUrl.length * 3) / 4);
      if (estimatedBytes > MAX_IMAGE_BYTES || !/^data:image\/(jpeg|png|webp);base64,/i.test(imageDataUrl)) return reply({ error: "La imagen debe ser JPG, PNG o WebP y pesar menos de 8 MB." }, 400);
      messages.push({ role: "system", content: IMAGE_SYSTEM_ADDON });
      const description = typeof body.description === "string" ? body.description.trim().slice(0, 2000) : "";
      messages.push({ role: "user", content: [
        { type: "text", text: `Describe únicamente las señales visibles en esta fotografía del área de ${area}. ${description ? `La persona observa: ${description}` : "No hay una descripción adicional."} Explica qué datos faltan para comparar con la ficha técnica. No confirmes una enfermedad ni recomiendes productos o medicamentos basándote solo en la imagen.` },
        { type: "image_url", image_url: { url: imageDataUrl } },
      ] });
    } else {
      messages.push({ role: "user", content: message.slice(0, 4000) });
    }

    // 1) Consultar los modelos disponibles para esta clave y validar la respuesta.
    const modelsResponse = await fetchWithTimeout("https://api.groq.com/openai/v1/models", { headers: { Authorization: `Bearer ${apiKey}` } }, GROQ_MODELS_TIMEOUT_MS);
    if (!modelsResponse.ok) {
      console.error("agro-ai: no fue posible consultar los modelos", { status: modelsResponse.status });
      if (modelsResponse.status === 401 || modelsResponse.status === 403) return reply({ error: "La clave de IA no es válida o fue revocada." }, 502);
      if (modelsResponse.status === 429) return reply({ error: "Se alcanzó temporalmente el límite de solicitudes. Intenta de nuevo en unos minutos." }, 429);
      return reply({ error: "No fue posible consultar los modelos disponibles." }, 502);
    }
    const modelsData = await modelsResponse.json().catch(() => ({ data: [] }));
    const availableModels: string[] = Array.isArray(modelsData.data) ? modelsData.data.map((model: { id?: unknown }) => typeof model.id === "string" ? model.id : "") : [];

    // 2) Elegir el modelo: primero el configurado por secreto (si la cuenta lo tiene), luego la lista de respaldo.
    const configuredTextModel = Deno.env.get("GROQ_TEXT_MODEL")?.trim();
    const configuredVisionModel = Deno.env.get("GROQ_VISION_MODEL")?.trim();
    const preferredModels = ["openai/gpt-oss-120b", "llama-3.3-70b-versatile", "llama-3.1-8b-instant"];
    const visionModels = ["qwen/qwen3.8-27b", "qwen/qwen3.6-27b"];
    const configured = hasImage ? configuredVisionModel : configuredTextModel;
    if (configured && !availableModels.includes(configured)) {
      console.error("agro-ai: el modelo configurado no está disponible para esta clave", { configured, hasImage });
    }
    const configuredAvailable = configured && availableModels.includes(configured) ? configured : undefined;
    const model = configuredAvailable ?? (hasImage
      ? visionModels.find((candidate) => availableModels.includes(candidate)) ?? availableModels.find((id) => /^qwen\/qwen3\.\d+-27b$/.test(id))
      : preferredModels.find((candidate) => availableModels.includes(candidate)) ?? availableModels.find((candidate) => !/(whisper|guard|orpheus|tts|safeguard|vision)/i.test(candidate)));
    if (!model) {
      console.error("agro-ai: sin modelo disponible", { hasImage, modelsStatus: modelsResponse.status, availableModels });
      return reply({ error: hasImage ? "La clave de IA no tiene un modelo con visión disponible." : "La clave de IA no tiene un modelo disponible." }, 502);
    }

    // 3) Pedir la respuesta con tiempo máximo y manejo de errores por código HTTP.
    const response = await fetchWithTimeout("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages, temperature: 0.25, max_tokens: hasImage ? 2000 : 1200, top_p: 0.85 }),
    }, GROQ_CHAT_TIMEOUT_MS);
    if (!response.ok) {
      console.error("agro-ai: Groq respondió con error", { model, status: response.status, detail: (await response.text().catch(() => "")).slice(0, 500) });
      if (response.status === 429) {
        const retryAfter = response.headers.get("retry-after");
        return reply({ error: "Se alcanzó temporalmente el límite de solicitudes. Intenta de nuevo en unos minutos." }, 429, retryAfter ? { "Retry-After": retryAfter } : {});
      }
      return reply({ error: "La IA conectada no pudo responder en este momento." }, 502);
    }
    const result = await response.json() as { choices?: Array<{ message?: { content?: unknown } }> };
    const text = result.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) return reply({ error: "La IA devolvió una respuesta vacía." }, 502);
    const cleanReply = text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    if (!cleanReply) return reply({ error: "La IA devolvió una respuesta vacía." }, 502);
    return reply({ reply: cleanReply });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "AbortError") {
      console.error("agro-ai: tiempo de espera agotado");
      return reply({ error: "La IA tardó demasiado en responder. Intenta de nuevo." }, 504);
    }
    console.error("agro-ai: error inesperado", cause);
    return reply({ error: "No fue posible procesar la consulta." }, 500);
  }
});
