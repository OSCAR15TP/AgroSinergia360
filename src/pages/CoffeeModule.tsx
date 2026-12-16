import { useState, useRef, useEffect } from 'react';
import type { AppData, CoffeeDiagnosis, DiagnosisResult, SoilParams } from '@/types';
import { Modal } from '@/components/Modal';
import { Alert } from '@/components/Alert';
import { Badge, EmptyState } from '@/components/UI';
import { StatCard } from '@/components/StatCard';
import {
  Camera, Coffee, Image as ImageIcon, Plus, Trash2, Check,
  Bug, History, FlaskConical, Leaf, ClipboardList, X, Upload,
} from 'lucide-react';
import { DIAGNOSIS_INFO, RECOMMENDATION_INFO, generateRecommendation } from '@/lib/coffeeEngine';
import { getAIImageResponse } from '@/lib/aiService';
import type { LocalGuide } from '@/lib/localGuides';
import { uid, formatDate, todayISO } from '@/hooks/useAppData';
import { CloudSun, CalendarDays } from 'lucide-react';
import { resolveDocPath } from '@/lib/localGuides';
import { CropWeatherPanel } from '@/components/CropWeatherPanel';
import { CropCalendarPanel } from '@/components/CropCalendarPanel';
import { useCropGuide } from '@/hooks/useCropGuide';
import { CropRecordsPanel } from '@/components/CropRecordsPanel';

interface CoffeeModuleProps {
  data: AppData;
  update: (updater: (prev: AppData) => AppData) => void;
}

type Tab = 'diagnostic' | 'history' | 'climate' | 'calendar' | 'records';

const SOIL_STORAGE_KEY = 'agro360_coffee_soil_params';
const DEFAULT_SOIL_PARAMS: SoilParams = { ph: 5.5, phosphorus: 15, potassium: 0.4, organicMatter: 3.5 };

const REC_STYLE_MAP: Record<string, { box: string; title: string }> = {
  grove: { box: 'bg-grove-50 border-grove-200 dark:bg-grove-950/40 dark:border-grove-900', title: 'text-grove-700 dark:text-grove-300' },
  sky: { box: 'bg-sky-50 border-sky-200 dark:bg-sky-950/40 dark:border-sky-900', title: 'text-sky-700 dark:text-sky-300' },
  harvest: { box: 'bg-harvest-50 border-harvest-200 dark:bg-harvest-950/40 dark:border-harvest-900', title: 'text-harvest-700 dark:text-harvest-300' },
  clay: { box: 'bg-clay-50 border-clay-200 dark:bg-clay-950/40 dark:border-clay-900', title: 'text-clay-700 dark:text-clay-300' },
};

function loadSavedSoilParams(fallback?: SoilParams): SoilParams {
  try {
    const raw = localStorage.getItem(SOIL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SoilParams>;
      if (typeof parsed.ph === 'number' && typeof parsed.phosphorus === 'number') {
        return { ...DEFAULT_SOIL_PARAMS, ...parsed };
      }
    }
  } catch {
    // ignore invalid cache
  }
  return fallback ?? DEFAULT_SOIL_PARAMS;
}

export function CoffeeModule({ data, update }: CoffeeModuleProps) {
  const [tab, setTab] = useState<Tab>('diagnostic');
  const [showNewDiagnosis, setShowNewDiagnosis] = useState(false);
  const [showSoilModal, setShowSoilModal] = useState(false);
  const [soilParams, setSoilParams] = useState<SoilParams>(() => loadSavedSoilParams(data.coffeeDiagnoses[0]?.soilParams));
  const { guide: coffeeGuide } = useCropGuide('cafe');

  useEffect(() => {
    try {
      localStorage.setItem(SOIL_STORAGE_KEY, JSON.stringify(soilParams));
    } catch {
      // ignore storage quota errors
    }
  }, [soilParams]);

  const healthy = data.coffeeDiagnoses.filter(d => d.result === 'sana').length;
  const issues = data.coffeeDiagnoses.length - healthy;
  const lastDiagnosis = data.coffeeDiagnoses[0];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-harvest-500 text-white shadow-md">
          <Coffee className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-earth-900 dark:text-zinc-100">Módulo Café</h1>
          <p className="text-sm text-earth-500 dark:text-zinc-400">Diagnóstico por IA y asistente agronómico</p>
        </div>
      </div>

      <div className="relative h-40 overflow-hidden rounded-3xl shadow-sm sm:h-48">
        <img src={resolveDocPath('/docs/es/cafe/image.png')} alt="Frutos de café" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/20 to-transparent" />
        <p className="absolute bottom-4 left-4 text-lg font-bold text-white drop-shadow-sm">Cuidado integral del cafetal</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard icon={<ClipboardList className="h-5 w-5" />} label="Diagnósticos" value={data.coffeeDiagnoses.length} color="harvest" />
        <StatCard icon={<Leaf className="h-5 w-5" />} label="Plantas Sanas" value={healthy} color="grove" />
        <StatCard icon={<Bug className="h-5 w-5" />} label="Con Problemas" value={issues} color="clay" />
        <StatCard icon={<FlaskConical className="h-5 w-5" />} label="pH del Suelo" value={soilParams.ph.toFixed(1)} color="sky" />
      </div>

      {/* Tabs */}
      <div className="flex min-w-0 gap-1 overflow-hidden rounded-xl bg-earth-100 dark:bg-[#1a1a1f] dark:border dark:border-zinc-800 p-1">
        <TabButton active={tab === 'diagnostic'} onClick={() => setTab('diagnostic')} icon={<Camera className="h-4 w-4" />}>Diagnosticar</TabButton>
        <TabButton active={tab === 'history'} onClick={() => setTab('history')} icon={<History className="h-4 w-4" />}>Historial</TabButton>
        <TabButton active={tab === 'climate'} onClick={() => setTab('climate')} icon={<CloudSun className="h-4 w-4" />}>Clima</TabButton>
        <TabButton active={tab === 'calendar'} onClick={() => setTab('calendar')} icon={<CalendarDays className="h-4 w-4" />}>Calendario</TabButton>
        <TabButton active={tab === 'records'} onClick={() => setTab('records')} icon={<ClipboardList className="h-4 w-4" />}>Registros</TabButton>
      </div>

      {/* Tab content */}
      {tab === 'diagnostic' && (
        <DiagnosticTab
          showNewDiagnosis={showNewDiagnosis}
          setShowNewDiagnosis={setShowNewDiagnosis}
          showSoilModal={showSoilModal}
          setShowSoilModal={setShowSoilModal}
          soilParams={soilParams}
          setSoilParams={setSoilParams}
          data={data}
          update={update}
          lastDiagnosis={lastDiagnosis}
          guide={coffeeGuide}
        />
      )}

      {tab === 'history' && <HistoryTab diagnoses={data.coffeeDiagnoses} onDelete={(id) => update(prev => ({ ...prev, coffeeDiagnoses: prev.coffeeDiagnoses.filter(d => d.id !== id) }))} />}

      {tab === 'climate' && (
        <div className="animate-fade-in">
          <CropWeatherPanel crop="cafe" location={data.farmConfig.location || undefined} />
        </div>
      )}

      {tab === 'calendar' && (
        <div className="animate-fade-in">
          <CropCalendarPanel crop="cafe" data={data} update={update} guide={coffeeGuide} />
        </div>
      )}

      {tab === 'records' && <CropRecordsPanel crop="cafe" data={data} update={update} />}
    </div>
  );
}

function TabButton({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`min-w-0 flex-1 flex items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-xs font-semibold transition-all sm:gap-1.5 sm:px-3 sm:text-sm ${
        active ? 'bg-white text-harvest-700 shadow-sm dark:bg-[#121215] dark:text-harvest-300 dark:shadow-none' : 'text-earth-500 hover:text-earth-700 dark:text-zinc-400 dark:hover:text-zinc-200'
      }`}
    >
      {icon}
      <span className="truncate">{children}</span>
    </button>
  );
}

function DiagnosticTab({
  showNewDiagnosis, setShowNewDiagnosis, showSoilModal, setShowSoilModal,
  soilParams, setSoilParams, data, update, lastDiagnosis, guide,
}: {
  showNewDiagnosis: boolean;
  setShowNewDiagnosis: (v: boolean) => void;
  showSoilModal: boolean;
  setShowSoilModal: (v: boolean) => void;
  soilParams: SoilParams;
  setSoilParams: (v: SoilParams) => void;
  data: AppData;
  update: (updater: (prev: AppData) => AppData) => void;
  lastDiagnosis?: CoffeeDiagnosis;
  guide: LocalGuide | null;
}) {
  return (
    <div className="space-y-4 animate-fade-in">
      {/* Soil params summary */}
      <div className="card p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-sky-600 dark:text-sky-400" />
            <h3 className="text-sm font-bold text-earth-800 dark:text-zinc-100">Parámetros del Suelo</h3>
          </div>
          <button onClick={() => setShowSoilModal(true)} className="btn-secondary text-xs py-1.5 px-3">
            Editar
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <SoilIndicator label="pH" value={soilParams.ph} unit="" optimal="5.0–6.5" good={soilParams.ph >= 5.0 && soilParams.ph <= 6.5} />
          <SoilIndicator label="Fósforo (P)" value={soilParams.phosphorus} unit="ppm" optimal=">15 ppm" good={soilParams.phosphorus >= 15} />
          <SoilIndicator label="Potasio (K)" value={soilParams.potassium} unit="cmol" optimal=">0.3 cmol" good={soilParams.potassium >= 0.3} />
          <SoilIndicator label="M. Orgánica" value={soilParams.organicMatter} unit="%" optimal=">3%" good={soilParams.organicMatter >= 3} />
        </div>
      </div>

      {/* CTA */}
      <div className="card p-6 text-center bg-gradient-to-br from-harvest-50 to-white border-harvest-200 dark:from-[#181612] dark:to-[#121215] dark:border-harvest-900/60">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-harvest-500 text-white shadow-lg">
          <Camera className="h-8 w-8" />
        </div>
        <h3 className="text-lg font-bold text-earth-900 dark:text-zinc-100">Diagnóstico de Hoja de Café</h3>
        <p className="mt-1 text-sm text-earth-500 dark:text-zinc-400 max-w-md mx-auto">
          Toma o sube una foto de la hoja. El sistema analiza signos visuales de plagas y enfermedades y recomienda acciones.
        </p>
        <button onClick={() => setShowNewDiagnosis(true)} className="btn-harvest mt-4">
          <Plus className="h-4 w-4" /> Nuevo Diagnóstico
        </button>
      </div>

      {/* Last result */}
      {lastDiagnosis && (
        <div>
          <h3 className="section-title mb-2">Último Resultado</h3>
          <DiagnosisCard diagnosis={lastDiagnosis} />
        </div>
      )}

      <NewDiagnosisModal
        open={showNewDiagnosis}
        onClose={() => setShowNewDiagnosis(false)}
        soilParams={soilParams}
        data={data}
        guide={guide}
        onSave={(diag) => update(prev => ({
          ...prev,
          coffeeDiagnoses: [diag, ...prev.coffeeDiagnoses],
          events: [{
            id: uid(),
            date: diag.date,
            type: 'diagnostico' as const,
            title: `Diagnóstico: ${DIAGNOSIS_INFO[diag.result].label}`,
            description: `Confianza: ${Math.round(diag.confidence * 100)}%`,
            module: 'coffee' as const,
            done: true,
          }, ...prev.events],
        }))}
      />

      <SoilParamsModal
        open={showSoilModal}
        onClose={() => setShowSoilModal(false)}
        params={soilParams}
        onSave={setSoilParams}
      />
    </div>
  );
}

function SoilIndicator({ label, value, unit, optimal, good }: { label: string; value: number; unit: string; optimal: string; good: boolean }) {
  return (
    <div className={`rounded-xl p-3 border ${good ? 'bg-grove-50 border-grove-200 dark:bg-grove-950/40 dark:border-grove-900' : 'bg-clay-50 border-clay-200 dark:bg-clay-950/40 dark:border-clay-900'}`}>
      <p className="text-xs font-medium text-earth-500 dark:text-zinc-400">{label}</p>
      <p className={`text-lg font-bold tabular-nums ${good ? 'text-grove-700 dark:text-grove-300' : 'text-clay-700 dark:text-clay-300'}`}>
        {value}<span className="text-xs font-normal ml-0.5">{unit}</span>
      </p>
      <p className="text-[10px] text-earth-400 dark:text-zinc-500">Óptimo: {optimal}</p>
    </div>
  );
}

function DiagnosisCard({ diagnosis }: { diagnosis: CoffeeDiagnosis }) {
  const info = DIAGNOSIS_INFO[diagnosis.result];
  const recInfo = RECOMMENDATION_INFO[diagnosis.recommendationType];
  const recStyles = REC_STYLE_MAP[recInfo.color] ?? REC_STYLE_MAP.sky;
  const sevColor = info.severity === 'success' ? 'grove' : info.severity === 'warning' ? 'harvest' : 'clay';
  return (
    <div className="card overflow-hidden animate-slide-up">
      <div className={`flex items-center gap-3 px-4 py-3 ${info.bgColor} ${info.color} border-b border-current/10`}>
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${info.bgColor} ring-1 ring-current/20`}>
          <Leaf className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h4 className="font-bold">{info.label}</h4>
            <Badge color={sevColor as 'grove' | 'harvest' | 'clay'} dot>
              {Math.round(diagnosis.confidence * 100)}% confianza
            </Badge>
          </div>
          <p className="text-xs opacity-80">{formatDate(diagnosis.date)}</p>
        </div>
      </div>
      <div className="p-4 space-y-3">
        <div>
          <p className="text-xs font-semibold text-earth-500 dark:text-zinc-400 uppercase tracking-wide mb-1">Descripción</p>
          <p className="text-sm text-earth-700 dark:text-zinc-200">{info.description}</p>
        </div>
        <div>
          <p className="text-xs font-semibold text-earth-500 dark:text-zinc-400 uppercase tracking-wide mb-1">Síntomas</p>
          <p className="text-sm text-earth-600 dark:text-zinc-300 italic">{info.symptoms}</p>
        </div>
        <div className={`rounded-xl border p-3 ${recStyles.box}`}>
          <p className={`text-xs font-bold uppercase tracking-wide ${recStyles.title} mb-1`}>Recomendación: {recInfo.label}</p>
          <p className="text-sm text-earth-700 dark:text-zinc-200 whitespace-pre-line">{diagnosis.recommendation}</p>
        </div>
        {diagnosis.notes && (
          <div className="text-sm text-earth-500 dark:text-zinc-400 italic border-l-2 border-earth-200 dark:border-zinc-700 pl-3">{diagnosis.notes}</div>
        )}
      </div>
    </div>
  );
}

function NewDiagnosisModal({ open, onClose, soilParams, data, guide, onSave }: {
  open: boolean;
  onClose: () => void;
  soilParams: SoilParams;
  data: AppData;
  guide: LocalGuide | null;
  onSave: (diag: CoffeeDiagnosis) => void;
}) {
  const [photo, setPhoto] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiResult, setAiResult] = useState<Awaited<ReturnType<typeof getAIImageResponse>> | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setAiError('Elige una fotografía en formato JPG, PNG o WebP.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setAiError('La fotografía debe pesar menos de 8 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPhoto(reader.result as string);
      setAiResult(null);
      setAiError(null);
    };
    reader.onerror = () => {
      setAiError('No se pudo leer la fotografía seleccionada.');
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async () => {
    if (!photo || analyzing) return;
    setAnalyzing(true);
    setAiError(null);
    const res = await getAIImageResponse(
      'Analiza esta fotografía del cultivo de café e identifica qué observas. Estructura tu respuesta así: 1) "Posible causa:" nombra la plaga o enfermedad más probable (por ejemplo: Roya del Cafeto, Minador de la Hoja, Antracnosis, Ojo de Gallo, Broca) o indica "Planta aparentemente sana" si no ves signos de problema; 2) "Lo que veo en la foto:" describe los signos visuales que sustentan tu conclusión (color, forma y ubicación de manchas, lesiones o insectos); 3) "Qué hacer:" 2 o 3 acciones concretas. Si la imagen NO muestra una planta de café ni una parte de ella, dilo claramente en "Posible causa" y describe qué es lo que realmente se ve. Responde siempre en español.',
      photo, data, 'cafe', guide);
    if (res.error) {
      setAiError(res.error);
      setAiResult(null);
    } else {
      setAiResult(res);
    }
    setAnalyzing(false);
  };

  const categoryFromAiText = (text: string): DiagnosisResult => {
    const normalized = text.toLowerCase();
    if (normalized.includes('roya')) return 'roya';
    if (normalized.includes('minador')) return 'minador';
    if (normalized.includes('antracnosis')) return 'antracnosis';
    if (normalized.includes('ojo de gallo')) return 'ojo_de_gallo';
    return 'sana';
  };

  const handleSave = () => {
    if (!aiResult) return;
    const category = categoryFromAiText(aiResult.text);
    const rec = generateRecommendation(category, soilParams);
    const diag: CoffeeDiagnosis = {
      id: uid(),
      date: todayISO(),
      result: category,
      confidence: 0.85,
      photoDataUrl: photo || undefined,
      soilParams,
      recommendation: aiResult.text,
      recommendationType: rec.type,
      notes,
    };
    onSave(diag);
    handleClose();
  };

  const handleClose = () => {
    setPhoto(null);
    setAiResult(null);
    setAiError(null);
    setNotes('');
    onClose();
  };

  return (
    <Modal open={open} onClose={handleClose} title="Nuevo Diagnóstico" size="lg">
      <div className="space-y-4">
        {!photo && (
          <div className="space-y-3">
            <div className="rounded-2xl border-2 border-dashed border-harvest-200 bg-harvest-50 dark:border-harvest-900/60 dark:bg-[#1a1a1f] p-8 text-center">
              <Camera className="mx-auto h-12 w-12 text-harvest-400 mb-3" />
              <p className="text-sm font-semibold text-earth-700 dark:text-zinc-200">Toma o sube una foto de la hoja</p>
              <p className="text-xs text-earth-500 dark:text-zinc-400 mt-1">Para mejor resultado, enfoca una sola hoja bien iluminada</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => fileRef.current?.click()} className="btn-harvest">
                <Camera className="h-4 w-4" /> Tomar Foto
              </button>
              <button onClick={() => fileRef.current?.click()} className="btn-secondary">
                <Upload className="h-4 w-4" /> Subir Imagen
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              className="hidden"
              onChange={(e) => { if (e.target.files?.[0]) handleFile(e.target.files[0]); e.target.value = ''; }}
            />
          </div>
        )}

        {photo && (
          <div className="space-y-4">
            <div className="relative rounded-2xl overflow-hidden bg-zinc-950">
              <img src={photo} alt="Hoja analizada" className="w-full h-64 object-contain" />
              <button
                onClick={() => { setPhoto(null); setAiResult(null); setAiError(null); }}
                className="absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!aiResult && !aiError && !analyzing && (
              <button onClick={handleAnalyze} className="btn-harvest w-full">
                <FlaskConical className="h-4 w-4" /> Analizar con IA
              </button>
            )}

            {analyzing && (
              <div className="text-center py-6">
                <div className="inline-block h-10 w-10 rounded-full border-4 border-harvest-200 dark:border-harvest-900 border-t-harvest-500 animate-spin mb-3" />
                <p className="text-sm font-semibold text-earth-700 dark:text-zinc-200">Analizando imagen...</p>
                <p className="text-xs text-earth-500 dark:text-zinc-400">AgroIA está revisando la fotografía con la guía local de café</p>
              </div>
            )}

            {aiError && (
              <div className="rounded-2xl border border-clay-200 bg-clay-50 dark:border-clay-900 dark:bg-clay-950/40 p-4 text-center">
                <p className="text-sm font-bold text-clay-800 dark:text-clay-200">No se pudo completar el análisis</p>
                <p className="mt-1 text-sm text-clay-700 dark:text-clay-300">{aiError}</p>
                <button onClick={handleAnalyze} className="btn-primary mt-3">
                  Reintentar
                </button>
                <a href={resolveDocPath('/docs/es/cafe/guia-cafe.json')} target="_blank" rel="noreferrer" className="mt-3 block text-xs font-semibold text-grove-600 dark:text-grove-400 hover:underline">
                  Consultar la guía local de café →
                </a>
              </div>
            )}

            {aiResult && (
              <div className="space-y-4 animate-scale-in">
                <div className="rounded-2xl border border-harvest-200 bg-harvest-50 dark:border-harvest-900 dark:bg-harvest-950/40 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-harvest-700 dark:text-harvest-300">Orientación de AgroIA sobre tu foto</p>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-earth-800 dark:text-zinc-200">{aiResult.text}</p>
                </div>
                <Alert type="info">
                  Esto es una orientación, no un diagnóstico confirmado. Confirma con un técnico agrónomo, tu cooperativa o SENASA antes de aplicar cualquier producto.
                </Alert>

                <div>
                  <label className="label">Notas del agricultor (opcional)</label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Observaciones del lote, variedad de café, ubicación..."
                    className="input min-h-[80px] resize-y"
                  />
                </div>

                <div className="flex gap-2">
                  <button onClick={() => { setPhoto(null); setAiResult(null); setAiError(null); }} className="btn-secondary flex-1">
                    Descartar
                  </button>
                  <button onClick={handleSave} className="btn-primary flex-1">
                    <Check className="h-4 w-4" /> Guardar Diagnóstico
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

function SoilParamsModal({ open, onClose, params, onSave }: {
  open: boolean;
  onClose: () => void;
  params: SoilParams;
  onSave: (params: SoilParams) => void;
}) {
  const [local, setLocal] = useState<SoilParams>(params);
  useEffect(() => {
    if (open) setLocal(params);
  }, [open, params]);
  const handleSave = () => { onSave(local); onClose(); };

  return (
    <Modal open={open} onClose={onClose} title="Parámetros del Suelo">
      <div className="space-y-4">
        <p className="text-sm text-earth-500 dark:text-zinc-400">Ingrese los resultados del análisis de suelo. Estos valores se usan en el motor de decisiones.</p>
        <div>
          <label className="label">pH del suelo</label>
          <input type="number" step="0.1" min="0" max="14" value={local.ph} onChange={(e) => setLocal({ ...local, ph: parseFloat(e.target.value) || 0 })} className="input" />
          <p className="mt-1 text-xs text-earth-400 dark:text-zinc-500">Rango óptimo para café: 5.0 – 6.5</p>
        </div>
        <div>
          <label className="label">Fósforo (P) — ppm</label>
          <input type="number" step="1" min="0" value={local.phosphorus} onChange={(e) => setLocal({ ...local, phosphorus: parseFloat(e.target.value) || 0 })} className="input" />
          <p className="mt-1 text-xs text-earth-400 dark:text-zinc-500">Adecuado: mayor a 15 ppm</p>
        </div>
        <div>
          <label className="label">Potasio (K) — cmol/kg</label>
          <input type="number" step="0.01" min="0" value={local.potassium} onChange={(e) => setLocal({ ...local, potassium: parseFloat(e.target.value) || 0 })} className="input" />
          <p className="mt-1 text-xs text-earth-400 dark:text-zinc-500">Adecuado: mayor a 0.3 cmol/kg</p>
        </div>
        <div>
          <label className="label">Materia Orgánica — %</label>
          <input type="number" step="0.1" min="0" value={local.organicMatter} onChange={(e) => setLocal({ ...local, organicMatter: parseFloat(e.target.value) || 0 })} className="input" />
          <p className="mt-1 text-xs text-earth-400 dark:text-zinc-500">Adecuado: mayor a 3%</p>
        </div>
        <button onClick={handleSave} className="btn-primary w-full">
          <Check className="h-4 w-4" /> Guardar Parámetros
        </button>
      </div>
    </Modal>
  );
}

function HistoryTab({ diagnoses, onDelete }: { diagnoses: CoffeeDiagnosis[]; onDelete: (id: string) => void }) {
  if (diagnoses.length === 0) {
    return (
      <EmptyState
        icon={<History className="h-8 w-8" />}
        title="Sin diagnósticos registrados"
        description="Toma tu primera foto de una hoja de café para comenzar el monitoreo de tu plantación."
      />
    );
  }
  return (
    <div className="space-y-3 animate-fade-in">
      {diagnoses.map((d) => {
        const info = DIAGNOSIS_INFO[d.result];
        const sevColor = info.severity === 'success' ? 'grove' : info.severity === 'warning' ? 'harvest' : 'clay';
        return (
          <div key={d.id} className="card p-4">
            <div className="flex items-start gap-3">
              {d.photoDataUrl ? (
                <img src={d.photoDataUrl} alt="Hoja" className="h-16 w-16 rounded-xl object-cover flex-shrink-0" />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-earth-100 dark:bg-[#1a1a1f] flex-shrink-0">
                  <ImageIcon className="h-6 w-6 text-earth-400 dark:text-zinc-500" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-sm font-bold text-earth-900 dark:text-zinc-100">{info.label}</h4>
                  <Badge color={sevColor as 'grove' | 'harvest' | 'clay'} dot>{Math.round(d.confidence * 100)}%</Badge>
                </div>
                <p className="text-xs text-earth-500 dark:text-zinc-400 mt-0.5">{formatDate(d.date)}</p>
                <p className="text-xs text-earth-600 dark:text-zinc-300 mt-1 line-clamp-2">{d.recommendation}</p>
              </div>
              <button onClick={() => onDelete(d.id)} className="flex h-8 w-8 items-center justify-center rounded-lg text-earth-400 hover:bg-clay-50 hover:text-clay-600 dark:text-zinc-500 dark:hover:bg-clay-950/40 dark:hover:text-clay-400 transition-colors flex-shrink-0">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
