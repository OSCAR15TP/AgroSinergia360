import type { AppData } from '@/types';
import { generateResponse, type AiArea, type ChatMessage } from '@/lib/agronomistAI';
import { guideToText, type LocalGuide } from '@/lib/localGuides';

export type AISource = 'cloud' | 'local';
export type AIResult = { text: string; source: AISource; sources: string[]; error?: string };

function errorMessage(cause: unknown): string {
  if (cause instanceof Error && cause.message) return cause.message;
  if (typeof cause === 'object' && cause !== null && 'message' in cause && typeof (cause as { message: unknown }).message === 'string') {
    return (cause as { message: string }).message;
  }
  return 'La consulta conectada devolvió un error sin detalle.';
}

async function responseError(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  if (body && typeof body === 'object' && 'error' in body && typeof (body as { error: unknown }).error === 'string') {
    return (body as { error: string }).error;
  }
  if (response.status === 404) {
    return 'No se encontró la ruta de IA en el servidor (/api/agro-ai). Verifica que la función de servidor esté publicada y que GEMINI_API_KEY esté configurada.';
  }
  if (response.status === 413) {
    return 'La fotografía es demasiado pesada para enviarse al servidor. Elige una imagen más ligera e inténtalo de nuevo.';
  }
  if (response.status === 500) {
    return 'El servidor de IA encontró un error interno (500). Verifica que los últimos cambios estén publicados en Vercel y que GEMINI_API_KEY o AGRO_GEMINI_API_KEY esté configurada.';
  }
  return `La consulta conectada devolvió el estado ${response.status}.`;
}

function buildFarmContext(data: AppData): string {
  const parts: string[] = [];
  if (data.farmConfig.farmName) parts.push(`Finca: ${data.farmConfig.farmName}`);
  if (data.farmConfig.location) parts.push(`Ubicación: ${data.farmConfig.location}`);
  if (data.farmConfig.size) parts.push(`Tamaño: ${data.farmConfig.size} ha`);
  if (data.coffeeDiagnoses.length) {
    const last = data.coffeeDiagnoses[0];
    parts.push(`Último registro de café: ${last.result}; pH ${last.soilParams.ph}; fósforo ${last.soilParams.phosphorus} ppm; potasio ${last.soilParams.potassium} cmol/kg`);
  }
  if (data.cacaoLots.length) {
    const kgDry = data.cacaoHarvests.reduce((sum, h) => sum + h.dryKg, 0);
    parts.push(`Lotes de cacao: ${data.cacaoLots.length}. Cosechas registradas: ${data.cacaoHarvests.length}; cacao seco acumulado ${kgDry} kg`);
  }
  if (data.ricePlots.length) {
    parts.push(`Lotes de arroz: ${data.ricePlots.length}. Humedad registrada: ${data.ricePlots.map((plot) => `${plot.name} ${plot.soilMoisture}%`).join(', ')}`);
  }
  return parts.join('\n') || 'No hay datos de finca registrados.';
}

export async function getAIResponse(
  message: string,
  history: ChatMessage[],
  data: AppData,
  language: 'es' | 'en' | 'pt' = 'es',
  area: AiArea = 'arroz',
  guide: LocalGuide | null = null,
): Promise<AIResult> {
  const sources = guide ? [guide.title] : [];
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const localText = generateResponse(message, data, guide, area);
    return { text: localText, source: 'local', sources };
  }
  try {
    const response = await fetch('/api/agro-ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        area,
        conversationHistory: history.slice(-8).map((item) => ({ role: item.role, text: item.text })),
        farmContext: buildFarmContext(data),
        guideContext: guide ? guideToText(guide) : '',
        guideTitle: guide?.title ?? '',
        language,
      }),
    });
    if (!response.ok) throw new Error(await responseError(response));
    const result: unknown = await response.json();
    if (!result || typeof result !== 'object' || !('reply' in result) || typeof result.reply !== 'string') {
      throw new Error('Respuesta inválida');
    }
    return { text: result.reply, source: 'cloud', sources };
  } catch (cause) {
    const localText = generateResponse(message, data, guide, area);
    return { text: localText, source: 'local', sources, error: errorMessage(cause) };
  }
}

export async function getAIImageResponse(
  description: string,
  imageDataUrl: string,
  data: AppData,
  area: AiArea,
  guide: LocalGuide | null,
): Promise<AIResult> {
  const sources = guide ? [guide.title] : [];
  const localText = `**Análisis local de orientación fotográfica**\n\nSin conexión al servicio de visión en la nube, puedes usar la ficha técnica local describiendo lo que observas: color y forma de las manchas, órgano afectado (hoja, fruto, grano o tallo), cuántas plantas muestran síntomas y desde cuándo comenzó.\n\n**Importante:** una fotografía no confirma por sí sola una enfermedad. No apliques productos ni medicamentos basándote únicamente en la imagen.\n\n${guide ? `**Ficha disponible:** ${guide.title}.` : '**Fuente:** no hay una ficha local disponible en este momento.'}`;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { text: localText, source: 'local', sources, error: 'Sin conexión a internet. Conéctate para analizar fotografías.' };
  }
  try {
    const response = await fetch('/api/agro-ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageDataUrl,
        description,
        area,
        farmContext: buildFarmContext(data),
        guideContext: guide ? guideToText(guide) : '',
        guideTitle: guide?.title ?? '',
        language: 'es',
      }),
    });
    if (!response.ok) throw new Error(await responseError(response));
    const result: unknown = await response.json();
    if (!result || typeof result !== 'object' || !('reply' in result) || typeof result.reply !== 'string') {
      throw new Error('Respuesta inválida');
    }
    return { text: result.reply, source: 'cloud', sources };
  } catch (cause) {
    return { text: localText, source: 'local', sources, error: errorMessage(cause) };
  }
}

export interface VisualDiagnosis {
  label: string;
  confidence: number;
  severity: 'success' | 'warning' | 'danger';
  summary: string;
  recommendations: string[];
}

export async function getAIVisualDiagnosis(
  imageDataUrl: string,
  area: AiArea,
  data: AppData,
  guide: LocalGuide | null,
  description = '',
): Promise<VisualDiagnosis> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Sin conexión a internet. Conéctate para analizar la fotografía.');
  }
  const response = await fetch('/api/agro-ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageDataUrl,
      description,
      area,
      mode: 'diagnosis',
      farmContext: buildFarmContext(data),
      guideContext: guide ? guideToText(guide) : '',
      guideTitle: guide?.title ?? '',
      language: 'es',
    }),
  });
  if (!response.ok) throw new Error(await responseError(response));
  const result: unknown = await response.json();
  if (!result || typeof result !== 'object' || !('reply' in result) || typeof result.reply !== 'string') {
    throw new Error('Respuesta inválida');
  }
  let parsed: VisualDiagnosis;
  try {
    parsed = JSON.parse(result.reply) as VisualDiagnosis;
  } catch {
    throw new Error('La IA no devolvió un diagnóstico interpretable.');
  }
  if (!parsed || typeof parsed.label !== 'string' || typeof parsed.summary !== 'string' || !Array.isArray(parsed.recommendations)) {
    throw new Error('La IA no devolvió un diagnóstico interpretable.');
  }
  const severity = parsed.severity === 'warning' || parsed.severity === 'danger' ? parsed.severity : 'success';
  return {
    label: parsed.label,
    confidence: typeof parsed.confidence === 'number' ? Math.min(1, Math.max(0, parsed.confidence)) : 0.7,
    severity,
    summary: parsed.summary,
    recommendations: parsed.recommendations.filter((item): item is string => typeof item === 'string').slice(0, 4),
  };
}
