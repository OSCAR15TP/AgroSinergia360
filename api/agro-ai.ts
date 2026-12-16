import { processAgroAiRequest } from './_agroAiCore.js';

export const config = {
  maxDuration: 30,
};

const MAX_BODY_CHARS = 12 * 1024 * 1024;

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
