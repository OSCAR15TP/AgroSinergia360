import { useRef, useState, type ReactNode } from 'react';
import { Camera, Check, ChevronDown, Image as ImageIcon, Loader2, Upload } from 'lucide-react';
import { Modal } from '@/components/Modal';
import { photoUiText, type CropPhotoProfile, type PhotoAnalysisContext } from '@/lib/cropPhotoProfiles';
import type { Lang } from '@/lib/i18n';

export interface VisualDiagnosisResult {
  label: string;
  confidence: number;
  summary: string;
  recommendations: string[];
  severity: 'success' | 'warning' | 'danger';
}

interface ImageDiagnosisModalProps {
  open: boolean;
  title: string;
  description: string;
  accent: 'sky' | 'clay';
  analyze: (photoDataUrl: string, context?: PhotoAnalysisContext) => Promise<VisualDiagnosisResult>;
  onClose: () => void;
  profile?: CropPhotoProfile;
  lang?: Lang;
  guidePath?: string;
}

export function ImageDiagnosisModal({ open, title, description, accent, analyze, onClose, profile, lang = 'es', guidePath }: ImageDiagnosisModalProps) {
  const [photo, setPhoto] = useState<string | null>(null);
  const [result, setResult] = useState<VisualDiagnosisResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [partKey, setPartKey] = useState('');
  const [stageKey, setStageKey] = useState('');
  const [waterDepth, setWaterDepth] = useState('');
  const [observation, setObservation] = useState('');
  const [tipsOpen, setTipsOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setPhoto(null);
    setResult(null);
    setAnalyzing(false);
    setPartKey('');
    setStageKey('');
    setWaterDepth('');
    setObservation('');
    onClose();
  };

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setPhoto(typeof reader.result === 'string' ? reader.result : null);
      setResult(null);
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async () => {
    if (!photo || analyzing) return;
    setAnalyzing(true);
    if (profile) {
      const ctx: PhotoAnalysisContext = { partKey, stageKey, waterDepth, observation };
      setResult(await analyze(photo, ctx));
    } else {
      setResult(await analyze(photo));
    }
    setAnalyzing(false);
  };

  const accentClasses = accent === 'sky'
    ? { button: 'btn-primary', border: 'border-sky-200', background: 'bg-sky-50', text: 'text-sky-700' }
    : { button: 'btn-clay', border: 'border-clay-200', background: 'bg-clay-50', text: 'text-clay-700' };

  const tipsBlock: ReactNode = profile ? (
    <div className="rounded-2xl border border-earth-200 bg-earth-50">
      <button
        type="button"
        onClick={() => setTipsOpen((current) => !current)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
      >
        <span className="text-xs font-bold text-earth-700">{photoUiText('tips_title', lang)}</span>
        <ChevronDown className={`h-4 w-4 text-earth-400 transition-transform ${tipsOpen ? 'rotate-180' : ''}`} />
      </button>
      {tipsOpen && (
        <ul className="space-y-1 px-4 pb-3 text-xs leading-relaxed text-earth-600">
          {profile.tips[lang].map((tip) => (
            <li key={tip} className="flex gap-1.5"><span className="text-earth-400">•</span>{tip}</li>
          ))}
        </ul>
      )}
    </div>
  ) : null;

  const contextInputs: ReactNode = profile ? (
    <div className="space-y-3">
      <div>
        <label className="label">{photoUiText('part_label', lang)}</label>
        <select value={partKey} onChange={(event) => setPartKey(event.target.value)} className="input">
          <option value="">—</option>
          {profile.parts.map((part) => (
            <option key={part.key} value={part.key}>{part.label[lang]}</option>
          ))}
        </select>
      </div>
      {profile.stages && (
        <div>
          <label className="label">{photoUiText('stage_label', lang)}</label>
          <select value={stageKey} onChange={(event) => setStageKey(event.target.value)} className="input">
            <option value="">{photoUiText('stage_none', lang)}</option>
            {profile.stages.map((stage) => (
              <option key={stage.key} value={stage.key}>{stage.label[lang]}</option>
            ))}
          </select>
        </div>
      )}
      {profile.stages && profile.area === 'arroz' && (
        <div>
          <label className="label">{photoUiText('water_label', lang)}</label>
          <input
            type="text"
            value={waterDepth}
            onChange={(event) => setWaterDepth(event.target.value)}
            placeholder={photoUiText('water_placeholder', lang)}
            className="input"
          />
        </div>
      )}
      <div>
        <label className="label">{photoUiText('observation_label', lang)}</label>
        <textarea
          value={observation}
          onChange={(event) => setObservation(event.target.value)}
          placeholder={photoUiText('observation_placeholder', lang)}
          rows={2}
          className="input resize-none"
        />
      </div>
    </div>
  ) : null;

  const compareBlock: ReactNode = profile && result ? (
    <div className="rounded-2xl border border-earth-200 bg-white p-4 dark:bg-earth-800/60">
      <p className="text-xs font-bold uppercase tracking-wide text-earth-500">{photoUiText('compare_title', lang)}</p>
      <p className="mt-1 text-[11px] text-earth-400">{photoUiText('guide_hint', lang)}</p>
      <div className="mt-2 space-y-2">
        {profile.conditions.map((condition) => (
          <div key={condition.name[lang]}>
            <p className="text-sm font-semibold text-earth-800">{condition.name[lang]}</p>
            <p className="text-xs leading-relaxed text-earth-600">{condition.signals[lang]}</p>
          </div>
        ))}
      </div>
      {guidePath && (
        <a href={guidePath} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs font-semibold text-grove-600 hover:underline">
          {profile.guideTitle[lang]} →
        </a>
      )}
    </div>
  ) : null;

  return (
    <Modal open={open} onClose={reset} title={title} size="md">
      <div className="space-y-4">
        <p className="text-sm text-earth-500">{description}</p>
        {!photo ? (
          <>
            {contextInputs}
            {tipsBlock}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className={`w-full rounded-2xl border-2 border-dashed ${accentClasses.border} ${accentClasses.background} p-8 text-center transition-colors hover:brightness-95`}
            >
              <Camera className={`mx-auto h-10 w-10 ${accentClasses.text} mb-3`} />
              <span className="block text-sm font-semibold text-earth-700">Sube una fotografía para analizarla</span>
              <span className="mt-1 block text-xs text-earth-500">Usa una imagen clara y bien iluminada</span>
            </button>
          </>
        ) : (
          <div className="space-y-3">
            <img src={photo} alt="Imagen seleccionada para diagnóstico" className="mx-auto max-h-56 w-full rounded-2xl object-contain bg-earth-50" />
            {contextInputs}
            <div className="flex gap-2">
              <button type="button" onClick={() => fileRef.current?.click()} className="btn-secondary flex-1">
                <Upload className="h-4 w-4" /> Cambiar imagen
              </button>
              <button type="button" onClick={handleAnalyze} disabled={analyzing} className={`${accentClasses.button} flex-1`}>
                {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
                {analyzing ? 'Analizando...' : 'Analizar imagen'}
              </button>
            </div>
            {profile && <p className="text-[11px] text-earth-400">{photoUiText('crop_check', lang)}</p>}
          </div>
        )}
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(event) => event.target.files?.[0] && handleFile(event.target.files[0])} />

        {result && (
          <>
            <div className={`rounded-2xl border p-4 ${result.severity === 'danger' ? 'border-clay-200 bg-clay-50' : result.severity === 'warning' ? 'border-harvest-200 bg-harvest-50' : 'border-grove-200 bg-grove-50'}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-earth-500">Resultado estimado</p>
                  <h3 className="mt-1 text-lg font-bold text-earth-900">{result.label}</h3>
                </div>
                <span className="rounded-full bg-white/70 px-2.5 py-1 text-xs font-bold text-earth-700">{Math.round(result.confidence * 100)}%</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-earth-700">{result.summary}</p>
              <div className="mt-3 space-y-2">
                {result.recommendations.map((recommendation) => (
                  <p key={recommendation} className="flex gap-2 text-sm text-earth-700">
                    <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-grove-600" />
                    <span>{recommendation}</span>
                  </p>
                ))}
              </div>
            </div>
            {compareBlock}
          </>
        )}
      </div>
    </Modal>
  );
}
