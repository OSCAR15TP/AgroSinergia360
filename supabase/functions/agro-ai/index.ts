const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const SYSTEM_PROMPT = `Eres AgroIA, un asistente técnico agropecuario para agricultores de América Latina.

Explica con español sencillo, natural y respetuoso. Responde primero lo más útil y usa solo las secciones necesarias: Respuesta directa, Qué debes observar, Qué puedes hacer ahora, Cuándo buscar ayuda especializada y Fuente consultada.

No conviertas una posibilidad en un diagnóstico confirmado. No inventes datos, fuentes, dosis, productos ni requisitos legales. Usa únicamente la ficha técnica incluida para el área seleccionada. Si la ficha no alcanza, dilo claramente y pide los datos que faltan. En cultivos no indiques aplicar productos sin recomendar confirmar el diagnóstico y la etiqueta local. Explica los términos técnicos con palabras cotidianas.`;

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
  mode?: unknown;
}

function respond(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });
  try {
    const body = await req.json() as RequestBody;
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const imageDataUrl = typeof body.imageDataUrl === "string" ? body.imageDataUrl : "";
    if (!message && !imageDataUrl) return respond({ error: "Escribe una pregunta o adjunta una fotografía para continuar." }, 400);
    const area = body.area === "cafe" || body.area === "arroz" || body.area === "cacao" ? body.area : "arroz";
    const languageNames: Record<string, string> = { es: "español", en: "inglés", pt: "portugués" };
    const language = typeof body.language === "string" && body.language in languageNames ? body.language : "es";
    const apiKey = Deno.env.get("GROQ_API_KEY");
    if (!apiKey) return respond({ error: "No hay una clave de IA conectada. Puedes usar la biblioteca local." }, 400);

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
      if (imageDataUrl.length > 12000000 || !/^data:image\/(jpeg|png|webp);base64,/i.test(imageDataUrl)) return respond({ error: "La imagen debe ser JPG, PNG o WebP y pesar menos de 8 MB." }, 400);
      const description = typeof body.description === "string" ? body.description.trim().slice(0, 2000) : "";
      const diagnosisPrompt = body.mode === "diagnosis"
        ? `Analiza únicamente las señales visibles en esta fotografía del área de ${area}. ${description ? `La persona observa: ${description}.` : "No hay una descripción adicional."} Compara con la ficha técnica y responde EXCLUSIVAMENTE con un objeto JSON válido, sin texto adicional, con esta forma exacta: {"label": string, "confidence": number entre 0 y 1, "severity": "success" | "warning" | "danger", "summary": string, "recommendations": string[]}. "label" es una posible causa breve en español. "severity" usa "success" si no hay señales claras de problema, "warning" si hay señales de estrés o posible problema, "danger" si hay señales compatibles con plaga o enfermedad. "summary" explica qué observas y qué datos faltan. "recommendations" son 2 o 3 pasos prudentes. No confirmes un diagnóstico: usa palabras como "posible" o "compatible con". No recomiendes productos químicos específicos; recomienda confirmar con un técnico.`
        : `Describe únicamente las señales visibles en esta fotografía del área de ${area}. ${description ? `La persona observa: ${description}` : "No hay una descripción adicional."} Explica qué datos faltan para comparar con la ficha técnica. No confirmes una enfermedad ni recomiendes productos o medicamentos basándote solo en la imagen.`;
      messages.push({ role: "user", content: [
        { type: "text", text: diagnosisPrompt },
        { type: "image_url", image_url: { url: imageDataUrl } },
      ] });
    } else {
      messages.push({ role: "user", content: message.slice(0, 4000) });
    }

    const modelsResponse = await fetch("https://api.groq.com/openai/v1/models", { headers: { Authorization: `Bearer ${apiKey}` } });
    const modelsData = await modelsResponse.json().catch(() => ({ data: [] }));
    const availableModels = Array.isArray(modelsData.data) ? modelsData.data.map((model: { id?: unknown }) => typeof model.id === "string" ? model.id : "") : [];
    const preferredModels = ["openai/gpt-oss-120b", "llama-3.3-70b-versatile", "llama-3.1-8b-instant"];
    const visionModels = ["qwen/qwen3.8-27b", "qwen/qwen3.6-27b"];
    const model = hasImage
      ? visionModels.find((candidate) => availableModels.includes(candidate)) ?? availableModels.find((id) => /^qwen\/qwen3\.\d+-27b$/.test(id))
      : preferredModels.find((candidate) => availableModels.includes(candidate)) ?? availableModels.find((candidate) => !/(whisper|guard|orpheus|tts|safeguard|vision)/i.test(candidate));
    if (!model) {
      console.error("agro-ai: sin modelo disponible", { hasImage, modelsStatus: modelsResponse.status, availableModels });
      return respond({ error: hasImage ? "La clave de IA no tiene un modelo con visión disponible." : "La clave de IA no tiene un modelo disponible." }, 502);
    }

    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages, temperature: 0.25, max_tokens: hasImage ? 2000 : 1200, top_p: 0.85 }),
    });
    if (!response.ok) {
      console.error("agro-ai: Groq respondió con error", { model, status: response.status, detail: (await response.text().catch(() => "")).slice(0, 500) });
      return respond({ error: "La IA conectada no pudo responder en este momento." }, 502);
    }
    const result = await response.json() as { choices?: Array<{ message?: { content?: unknown } }> };
    const reply = result.choices?.[0]?.message?.content;
    if (typeof reply !== "string" || !reply.trim()) return respond({ error: "La IA devolvió una respuesta vacía." }, 502);
    const cleanReply = reply.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    if (!cleanReply) return respond({ error: "La IA devolvió una respuesta vacía." }, 502);
    if (body.mode === "diagnosis") {
      const jsonMatch = cleanReply.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return respond({ error: "La IA no devolvió un diagnóstico interpretable." }, 502);
      try {
        const parsed = JSON.parse(jsonMatch[0]) as Record<string, unknown>;
        return respond({ reply: JSON.stringify(parsed) });
      } catch {
        return respond({ error: "La IA no devolvió un diagnóstico interpretable." }, 502);
      }
    }
    return respond({ reply: cleanReply });
  } catch (cause) {
    console.error("agro-ai: error inesperado", cause);
    return respond({ error: "No fue posible procesar la consulta." }, 500);
  }
});
