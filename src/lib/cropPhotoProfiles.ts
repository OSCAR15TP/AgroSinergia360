import type { Lang } from '@/lib/i18n';
import type { LocalGuide } from '@/lib/localGuides';
import { getAIVisualDiagnosis } from '@/lib/aiService';
import type { VisualDiagnosisResult } from '@/components/ImageDiagnosisModal';
import type { AppData } from '@/types';

export type LocalizedText = Record<Lang, string>;

export interface CropPhotoPart {
  key: string;
  label: LocalizedText;
}

export interface CropPhotoCondition {
  name: LocalizedText;
  signals: LocalizedText;
}

export interface PhotoAnalysisContext {
  partKey?: string;
  stageKey?: string;
  waterDepth?: string;
  observation?: string;
}

export interface CropPhotoProfile {
  area: 'cafe' | 'cacao' | 'arroz';
  cropName: LocalizedText;
  parts: CropPhotoPart[];
  stages?: CropPhotoPart[];
  tips: Record<Lang, string[]>;
  conditions: CropPhotoCondition[];
  guideTitle: LocalizedText;
}

const es = 'es' as const satisfies Lang;

const COFFEE_PROFILE: CropPhotoProfile = {
  area: 'cafe',
  cropName: { es: 'Café', en: 'Coffee', pt: 'Café' },
  parts: [
    { key: 'leaf-upper', label: { es: 'Hoja (haz)', en: 'Leaf (upper side)', pt: 'Folha (frente)' } },
    { key: 'leaf-underside', label: { es: 'Hoja (envés)', en: 'Leaf (underside)', pt: 'Folha (verso)' } },
    { key: 'fruit', label: { es: 'Fruto', en: 'Fruit', pt: 'Fruto' } },
    { key: 'branch', label: { es: 'Rama', en: 'Branch', pt: 'Ramo' } },
    { key: 'whole', label: { es: 'Planta completa', en: 'Whole plant', pt: 'Planta inteira' } },
  ],
  tips: {
    es: [
      'Fotografía el envés y el haz de la misma hoja.',
      'Usa luz natural, sin flash.',
      'A 15-20 cm de distancia, enfocando una sola hoja por foto.',
      'Si puedes, incluye otra hoja sana para comparar.',
    ],
    en: [
      'Photograph both the underside and the upper side of the same leaf.',
      'Use natural light, no flash.',
      'From 15-20 cm away, focusing one leaf per photo.',
      'If possible, include a healthy leaf for comparison.',
    ],
    pt: [
      'Fotografe o verso e a frente da mesma folha.',
      'Use luz natural, sem flash.',
      'A 15-20 cm, focando uma folha por foto.',
      'Se possível, inclua uma folha saudável para comparar.',
    ],
  },
  conditions: [
    {
      name: { es: 'Roya del cafeto', en: 'Coffee leaf rust', pt: 'Ferrugem do cafeeiro' },
      signals: {
        es: 'Polvo amarillo-naranja en el envés; manchas amarillas en el haz que se oscurecen; defoliación.',
        en: 'Yellow-orange powder on the underside; yellow spots on the upper side that darken; defoliation.',
        pt: 'Pó amarelo-alaranjado no verso; manchas amarelas na frente que escurecem; desfolha.',
      },
    },
    {
      name: { es: 'Minador de la hoja', en: 'Leaf miner', pt: 'Minador das folhas' },
      signals: {
        es: 'Galerías serpenteantes color café dentro de la hoja; defoliación en ataques severos.',
        en: 'Serpentine brown tunnels inside the leaf; defoliation in severe attacks.',
        pt: 'Galerias serpenteantes marrons dentro da folha; desfolha em ataques severos.',
      },
    },
    {
      name: { es: 'Antracnosis', en: 'Anthracnose', pt: 'Antracnose' },
      signals: {
        es: 'Lesiones necróticas oscuras en frutos y hojas; frutos verdes que se momifican.',
        en: 'Dark necrotic lesions on fruits and leaves; green fruits that mummify.',
        pt: 'Lesões necróticas escuras em frutos e folhas; frutos verdes que mumificam.',
      },
    },
    {
      name: { es: 'Ojo de gallo', en: 'Ojo de gallo (bird\'s eye spot)', pt: 'Olho de galo' },
      signals: {
        es: 'Manchas circulares de 1-3 mm con centro gris-blanco y borde oscuro.',
        en: 'Circular spots of 1-3 mm with a gray-white center and dark border.',
        pt: 'Manchas circulares de 1-3 mm com centro cinza-branco e borda escura.',
      },
    },
    {
      name: { es: 'Broca', en: 'Coffee berry borer', pt: 'Broca' },
      signals: {
        es: 'Frutos perforados por el insecto.',
        en: 'Fruits perforated by the insect.',
        pt: 'Frutos perfurados pela praga.',
      },
    },
    {
      name: { es: 'Planta sana', en: 'Healthy plant', pt: 'Planta saudável' },
      signals: {
        es: 'Hojas verde uniforme, sin manchas, lesiones ni decoloración.',
        en: 'Uniform green leaves, without spots, lesions or discoloration.',
        pt: 'Folhas verde uniforme, sem manchas, lesões ou descoloração.',
      },
    },
  ],
  guideTitle: { es: 'Guía de Café', en: 'Coffee Guide', pt: 'Guia do Café' },
};

const CACAO_PROFILE: CropPhotoProfile = {
  area: 'cacao',
  cropName: { es: 'Cacao', en: 'Cocoa', pt: 'Cacau' },
  parts: [
    { key: 'pod-young', label: { es: 'Mazorca joven', en: 'Young pod', pt: 'Fruto jovem' } },
    { key: 'pod-mature', label: { es: 'Mazorca madura', en: 'Ripe pod', pt: 'Fruto maduro' } },
    { key: 'shoot-branch', label: { es: 'Brote o rama', en: 'Shoot or branch', pt: 'Broto ou ramo' } },
    { key: 'leaf', label: { es: 'Hoja', en: 'Leaf', pt: 'Folha' } },
    { key: 'flower', label: { es: 'Flor', en: 'Flower', pt: 'Flor' } },
  ],
  tips: {
    es: [
      'Fotografía la mazorca entera y un primer plano de la mancha.',
      'Muestra el lado afectado y el lado sano.',
      'Indica el tamaño o la edad aproximada de la mazorca.',
    ],
    en: [
      'Photograph the whole pod and a close-up of the spot.',
      'Show both the affected side and the healthy side.',
      'Indicate the approximate size or age of the pod.',
    ],
    pt: [
      'Fotografe o fruto inteiro e um close-up da mancha.',
      'Mostre o lado afetado e o lado saudável.',
      'Indique o tamanho ou a idade aproximada do fruto.',
    ],
  },
  conditions: [
    {
      name: { es: 'Monilia', en: 'Monilia', pt: 'Monilia' },
      signals: {
        es: 'Mancha color chocolate o deformación en mazorcas jóvenes; pudrición. Favorecida por lluvia y humedad alta.',
        en: 'Chocolate-colored spot or deformation on young pods; rot. Favored by rain and high humidity.',
        pt: 'Mancha cor de chocolate ou deformação em frutos jovens; podridão. Favorecida por chuva e umidade alta.',
      },
    },
    {
      name: { es: 'Escoba de bruja', en: 'Witches\' broom', pt: 'Vassoura de bruxa' },
      signals: {
        es: 'Brotes deformes en forma de escoba; flores hinchadas. Prolifera con humedad mayor a 85%.',
        en: 'Deformed shoot clusters like a broom; swollen flowers. Thrives above 85% humidity.',
        pt: 'Brotações deformes em forma de vassoura; flores inchadas. Prolifera com umidade acima de 85%.',
      },
    },
  ],
  guideTitle: { es: 'Guía de Cacao', en: 'Cocoa Guide', pt: 'Guia do Cacau' },
};

const RICE_PROFILE: CropPhotoProfile = {
  area: 'arroz',
  cropName: { es: 'Arroz', en: 'Rice', pt: 'Arroz' },
  parts: [
    { key: 'leaf', label: { es: 'Hoja', en: 'Leaf', pt: 'Folha' } },
    { key: 'sheath-stem', label: { es: 'Vaina o tallo', en: 'Sheath or stem', pt: 'Bainha ou colmo' } },
    { key: 'panicle', label: { es: 'Panícula o grano', en: 'Panicle or grain', pt: 'Panícula ou grão' } },
    { key: 'whole', label: { es: 'Planta completa', en: 'Whole plant', pt: 'Planta inteira' } },
    { key: 'plot', label: { es: 'Vista del lote', en: 'Plot view', pt: 'Vista do lote' } },
  ],
  stages: [
    { key: 'germinacion', label: { es: 'Germinación', en: 'Germination', pt: 'Germinação' } },
    { key: 'macollamiento', label: { es: 'Macollamiento', en: 'Tillering', pt: 'Perfilhamento' } },
    { key: 'embuche', label: { es: 'Embuche', en: 'Panicle initiation', pt: 'Embuche' } },
    { key: 'floracion', label: { es: 'Floración', en: 'Flowering', pt: 'Floração' } },
    { key: 'cosecha', label: { es: 'Cosecha', en: 'Harvest', pt: 'Colheita' } },
  ],
  tips: {
    es: [
      'Toma una foto de una hoja individual y otra del lote completo.',
      'Indica la etapa del cultivo si la conoces.',
      'Usa luz natural y enfoca el área afectada.',
    ],
    en: [
      'Take one photo of a single leaf and another of the whole plot.',
      'Indicate the crop stage if you know it.',
      'Use natural light and focus on the affected area.',
    ],
    pt: [
      'Tire uma foto de uma folha individual e outra do lote completo.',
      'Indique o estágio da cultura se você o conhecer.',
      'Use luz natural e foco na área afetada.',
    ],
  },
  conditions: [
    {
      name: { es: 'Deficiencia de zinc', en: 'Zinc deficiency', pt: 'Deficiência de zinco' },
      signals: {
        es: 'Hojas con bandas cloróticas.',
        en: 'Leaves with chlorotic bands.',
        pt: 'Folhas com faixas cloróticas.',
      },
    },
    {
      name: { es: 'Estrés por agua', en: 'Water stress', pt: 'Estresse hídrico' },
      signals: {
        es: 'Relacionado con la lámina de agua de cada fase del riego.',
        en: 'Related to the water depth of each irrigation phase.',
        pt: 'Relacionado à lâmina de água de cada fase da irrigação.',
      },
    },
    {
      name: { es: 'Arroz rojo y malezas', en: 'Red rice and weeds', pt: 'Arroz-vermelho e ervas daninhas' },
      signals: {
        es: 'Plantas distintas dentro del lote; se controla con rotación SIPAS y semilla certificada.',
        en: 'Different plants within the plot; managed with SIPAS rotation and certified seed.',
        pt: 'Plantas diferentes dentro do lote; controladas com rotação SIPAS e sementes certificadas.',
      },
    },
  ],
  guideTitle: { es: 'Guía de Arroz', en: 'Rice Guide', pt: 'Guia do Arroz' },
};

export const CROP_PHOTO_PROFILES: Record<'cafe' | 'cacao' | 'arroz', CropPhotoProfile> = {
  cafe: COFFEE_PROFILE,
  cacao: CACAO_PROFILE,
  arroz: RICE_PROFILE,
};

const AREA_AI_NOTES: Record<CropPhotoProfile['area'], string> = {
  cafe: 'Varias causas se parecen (por ejemplo deficiencias nutricionales o daño por sol). Si faltan datos, pide fotos adicionales del envés o del fruto.',
  cacao: 'Si lo que se ve no corresponde a las condiciones de la ficha, indica que la guía local no cubre ese caso y recomienda confirmar con un técnico. No inventes nombres de enfermedades.',
  arroz: 'La guía local de arroz aún no incluye enfermedades de hojas: si observas manchas o lesiones, dilo claramente y recomienda confirmar con un técnico. Relaciona solo lo que la guía cubre (deficiencia de zinc, estrés por agua, malezas o arroz rojo).',
};

export const PHOTO_UI: Record<string, LocalizedText> = {
  part_label: { es: 'Parte de la planta fotografiada', en: 'Plant part photographed', pt: 'Parte da planta fotografada' },
  stage_label: { es: 'Etapa del cultivo (opcional)', en: 'Crop stage (optional)', pt: 'Estágio da cultura (opcional)' },
  stage_none: { es: '— No la sé —', en: '— I don\'t know —', pt: '— Não sei —' },
  water_label: { es: 'Lámina de agua aproximada (opcional)', en: 'Approximate water depth (optional)', pt: 'Lâmina de água aproximada (opcional)' },
  water_placeholder: { es: 'Ej.: 10 cm', en: 'E.g.: 10 cm', pt: 'Ex.: 10 cm' },
  observation_label: { es: '¿Qué estás observando? (opcional)', en: 'What are you observing? (optional)', pt: 'O que você está observando? (opcional)' },
  observation_placeholder: { es: 'Ej.: Estas manchas aparecieron hace tres días...', en: 'E.g.: These spots appeared three days ago...', pt: 'Ex.: Estas manchas apareceram há três dias...' },
  tips_title: { es: 'Cómo tomar una buena foto', en: 'How to take a good photo', pt: 'Como tirar uma boa foto' },
  compare_title: { es: 'Compara con lo que conocemos de este cultivo', en: 'Compare with what we know about this crop', pt: 'Compare com o que sabemos sobre esta cultura' },
  guide_hint: { es: 'Señales basadas en la guía local de la app.', en: 'Signals based on the app\'s local guide.', pt: 'Sinais baseados no guia local do aplicativo.' },
  crop_check: { es: 'Verifica que elegiste el cultivo correcto.', en: 'Verify that you chose the correct crop.', pt: 'Verifique que você escolheu a cultura correta.' },
};

export function photoUiText(key: string, lang: Lang): string {
  return PHOTO_UI[key]?.[lang] ?? PHOTO_UI[key]?.es ?? key;
}

export function buildPhotoDescription(profile: CropPhotoProfile, ctx: PhotoAnalysisContext, lang: Lang = es): string {
  const part = profile.parts.find((item) => item.key === ctx.partKey);
  const stage = profile.stages?.find((item) => item.key === ctx.stageKey);
  const lines: string[] = [`Cultivo: ${profile.cropName[lang]}.`];
  if (part) lines.push(`Parte fotografiada: ${part.label[lang]}.`);
  if (stage) lines.push(`Etapa: ${stage.label[lang]}.`);
  if (profile.area === 'arroz' && ctx.waterDepth?.trim()) lines.push(`Lámina de agua aproximada: ${ctx.waterDepth.trim()}.`);
  lines.push(ctx.observation?.trim() ? `Observación del agricultor: ${ctx.observation.trim()}` : 'No hay observación adicional del agricultor.');
  lines.push(AREA_AI_NOTES[profile.area]);
  lines.push('Si la fotografía no corresponde al cultivo indicado, señálalo.');
  return lines.join(' ');
}

export function extendGuideWithSignals(guide: LocalGuide | null, profile: CropPhotoProfile, lang: Lang = es): LocalGuide | null {
  if (!guide) return null;
  const content = profile.conditions.map((condition) => `${condition.name[lang]}: ${condition.signals[lang]}`).join('\n');
  return {
    ...guide,
    sections: [...guide.sections, { title: 'Señales visibles de referencia', keywords: [], content }],
  };
}

const UNAVAILABLE_TEXT: Record<Lang, { label: string; summary: string; recommendations: string[] }> = {
  es: {
    label: 'Análisis no disponible',
    summary: 'No se pudo analizar la fotografía en este momento. No se generó ningún diagnóstico.',
    recommendations: ['Intenta de nuevo en unos minutos.', 'Describe lo que observas al asistente IA para una orientación basada en la ficha local.'],
  },
  en: {
    label: 'Analysis unavailable',
    summary: 'The photo could not be analyzed at this time. No diagnosis was generated.',
    recommendations: ['Try again in a few minutes.', 'Describe what you see to the AI assistant for guidance based on the local guide.'],
  },
  pt: {
    label: 'Análise indisponível',
    summary: 'Não foi possível analisar a fotografia neste momento. Nenhum diagnóstico foi gerado.',
    recommendations: ['Tente novamente em alguns minutos.', 'Descreva o que você observa ao assistente IA para uma orientação baseada no guia local.'],
  },
};

export function createPhotoAnalyzer(options: {
  profile: CropPhotoProfile;
  guide: LocalGuide | null;
  data: AppData;
  lang?: Lang;
}) {
  const lang = options.lang ?? es;
  return async (photoDataUrl: string, ctx: PhotoAnalysisContext = {}): Promise<VisualDiagnosisResult> => {
    const description = buildPhotoDescription(options.profile, ctx, lang);
    const extendedGuide = extendGuideWithSignals(options.guide, options.profile, lang);
    try {
      return await getAIVisualDiagnosis(photoDataUrl, options.profile.area, options.data, extendedGuide, description);
    } catch {
      const fallback = UNAVAILABLE_TEXT[lang];
      return { label: fallback.label, confidence: 0, severity: 'warning', summary: fallback.summary, recommendations: fallback.recommendations };
    }
  };
}
