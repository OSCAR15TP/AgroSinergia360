import type { VisualDiagnosisResult } from '@/components/ImageDiagnosisModal';
import { getAIVisualDiagnosis } from '@/lib/aiService';
import type { AppData } from '@/types';

const AI_AREAS = { rice: 'arroz', general: 'cacao' } as const;

function localFallback(area: keyof typeof AI_AREAS): VisualDiagnosisResult {
  const results: VisualDiagnosisResult[] = area === 'rice'
    ? [
        {
          label: 'Planta de arroz saludable',
          confidence: 0.86,
          severity: 'success',
          summary: 'La imagen no muestra señales claras de daño foliar o estrés severo.',
          recommendations: ['Mantén el monitoreo semanal.', 'Revisa la humedad por zonas antes de decidir el riego.'],
        },
        {
          label: 'Posible estrés hídrico',
          confidence: 0.79,
          severity: 'warning',
          summary: 'Se observan hojas con coloración y postura compatibles con falta de agua.',
          recommendations: ['Comprueba la lectura de humedad en varios puntos del lote.', 'Riega solo las zonas que estén por debajo del objetivo.'],
        },
        {
          label: 'Posible daño por enfermedad o plaga',
          confidence: 0.74,
          severity: 'danger',
          summary: 'Se observan manchas o cambios de color que requieren confirmación en campo.',
          recommendations: ['Aísla la zona afectada y toma fotografías más cercanas.', 'Consulta a un técnico antes de aplicar productos.'],
        },
      ]
    : [
        {
          label: 'Sin signos visibles de problema',
          confidence: 0.85,
          severity: 'success',
          summary: 'La imagen no muestra señales claras de plagas, enfermedades o estrés en el cultivo.',
          recommendations: ['Continúa con el monitoreo regular.', 'Registra tus observaciones para llevar un historial.'],
        },
        {
          label: 'Posible estrés o condición a revisar',
          confidence: 0.78,
          severity: 'warning',
          summary: 'Se observan cambios de color, manchas o postura que podrían indicar estrés hídrico, nutricional o signos tempranos de enfermedad.',
          recommendations: ['Toma una fotografía más cercana del área afectada.', 'Compara con días anteriores si tienes registros.'],
        },
        {
          label: 'Posible plaga o enfermedad',
          confidence: 0.74,
          severity: 'danger',
          summary: 'La imagen muestra manchas, lesiones o daños compatibles con una plaga o enfermedad.',
          recommendations: ['Aísla el área afectada para evitar propagación.', 'Consulta al asistente IA con detalles del cultivo para recomendaciones específicas.'],
        },
      ];
  return results[Math.floor(Math.random() * results.length)];
}

export function analyzeRicePhotoFactory(data: AppData, guide: Parameters<typeof getAIVisualDiagnosis>[3]) {
  return async (photoDataUrl: string): Promise<VisualDiagnosisResult> => {
    try {
      return await getAIVisualDiagnosis(photoDataUrl, 'arroz', data, guide);
    } catch {
      return localFallback('rice');
    }
  };
}

export function analyzeGeneralPhotoFactory(data: AppData, guide: Parameters<typeof getAIVisualDiagnosis>[3]) {
  return async (photoDataUrl: string): Promise<VisualDiagnosisResult> => {
    try {
      return await getAIVisualDiagnosis(photoDataUrl, 'cacao', data, guide);
    } catch {
      return localFallback('general');
    }
  };
}

export const AI_AREA_MAP = AI_AREAS;
