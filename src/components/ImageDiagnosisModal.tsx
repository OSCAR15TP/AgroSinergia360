import { useRef, useState, type ReactNode } from 'react';
import { Camera, ChevronDown, ExternalLink, Image as ImageIcon, Loader2, Upload } from 'lucide-react';
import { Modal } from '@/components/Modal';
import { AiFormattedText } from '@/components/AiFormattedText';
import { photoUiText, type CropPhotoProfile, type PhotoAnalysisContext } from '@/lib/cropPhotoProfiles';
import type { LocalGuide } from '@/lib/localGuides';
import type { Lang } from '@/lib/i18n';

interface ImageDiagnosisModalProps {
  open: boolean;
  title: string;
  description: string;
  accent: 'sky' | 'clay';
  analyze: (photoDataUrl: string, context?: PhotoAnalysisContext) => Promise<{ text?: string; error?: string }>;
  onClose: () => void;
  profile?: CropPhotoProfile;
  lang?: Lang;
  guidePath?: string;
  guide?: LocalGuide | null;
}

export function ImageDiagnosisModal({ open, title, description, accent, analyze, onClose, profile, lang = 'es', guidePath, guide }: ImageDiagnosisModalProps) {
  const [photo, setPhoto] = useState<string | null>(null);
  const [result, setResult] = useState<{ text?: string; error?: string } | null>(null);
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
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setResult({ error: 'Elige una fotografía en formato JPG, PNG o WebP.' });
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setResult({ error: 'La fotografía debe pesar menos de 8 MB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPhoto(typeof reader.result === 'string' ? reader.result : null);
      setResult(null);
    };
    reader.onerror = () => {
      setResult({ error: 'No se pudo leer la fotografía seleccionada.' });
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

  const sources = guide?.fuentes ?? [];

  const accentClasses = accent === 'sky'
    ? { button: 'btn-primary', border: 'border-sky-200 dark:border-sky-800/70', background: 'bg-sky-50 dark:bg-sky-950/30', text: 'text-sky-700 dark:text-sky-400' }
    : { button: 'btn-clay', border: 'border-clay-200 dark:border-clay-800/70', background: 'bg-clay-50 dark:bg-clay-950/30', text: 'text-clay-700 dark:text-clay-400' };

  const tipsBlock: ReactNode = profile ? (
    <div className="rounded-2xl border border-earth-200 bg-earth-50 dark:border-zinc-800 dark:bg-[#1a1a1f]">
      <button
        type="button"
        onClick={() => setTipsOpen((current) => !current)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
      >
        <span className="text-xs font-bold text-earth-700 dark:text-zinc-200">{photoUiText('tips_title', lang)}</span>
        <ChevronDown className={`h-4 w-4 text-earth-400 dark:text-zinc-500 transition-transform ${tipsOpen ? 'rotate-180' : ''}`} />
      </button>
      {tipsOpen && (
        <ul className="space-y-1 px-4 pb-3 text-xs leading-relaxed text-earth-600 dark:text-zinc-300">
          {profile.tips[lang].map((tip) => (
            <li key={tip} className="flex gap-1.5"><span className="text-earth-400 dark:text-zinc-500">•</span>{tip}</li>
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
    <div className="rounded-2xl border border-earth-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#1a1a1f]">
      <p className="text-xs font-bold uppercase tracking-wide text-earth-500 dark:text-zinc-400">{photoUiText('compare_title', lang)}</p>
      <p className="mt-1 text-[11px] text-earth-400 dark:text-zinc-500">{photoUiText('guide_hint', lang)}</p>
      <div className="mt-2 space-y-2">
        {profile.conditions.map((condition) => (
          <div key={condition.name[lang]}>
            <p className="text-sm font-semibold text-earth-800 dark:text-zinc-100">{condition.name[lang]}</p>
            <p className="text-xs leading-relaxed text-earth-600 dark:text-zinc-300">{condition.signals[lang]}</p>
          </div>
        ))}
      </div>
      {guidePath && (
        <a href={guidePath} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs font-semibold text-grove-600 dark:text-grove-400 hover:underline">
          {profile.guideTitle[lang]} →
        </a>
      )}
    </div>
  ) : null;

  return (
    <Modal open={open} onClose={reset} title={title} size="md">
      <div className="space-y-4">
        <p className="text-sm text-earth-500 dark:text-zinc-400">{description}</p>
        {!photo ? (
          <>
            {contextInputs}
            {tipsBlock}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className={`w-full rounded-2xl border-2 border-dashed ${accentClasses.border} ${accentClasses.background} p-8 text-center transition-colors hover:brightness-95 dark:hover:brightness-110`}
            >
              <Camera className={`mx-auto h-10 w-10 ${accentClasses.text} mb-3`} />
              <span className="block text-sm font-semibold text-earth-700 dark:text-zinc-200">Sube una fotografía para analizarla</span>
              <span className="mt-1 block text-xs text-earth-500 dark:text-zinc-400">Usa una imagen clara y bien iluminada</span>
            </button>
          </>
        ) : (
          <div className="space-y-3">
            <img src={photo} alt="Imagen seleccionada para diagnóstico" className="mx-auto max-h-56 w-full rounded-2xl object-contain bg-earth-50 dark:bg-zinc-950" />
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
            {profile && <p className="text-[11px] text-earth-400 dark:text-zinc-500">{photoUiText('crop_check', lang)}</p>}
          </div>
        )}
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => { if (event.target.files?.[0]) handleFile(event.target.files[0]); event.target.value = ''; }} />

        {result && result.text && (
          <>
            <div className="rounded-2xl border border-harvest-200 bg-harvest-50 p-4 dark:border-harvest-800/70 dark:bg-harvest-950/35">
              <p className="text-xs font-bold uppercase tracking-wide text-harvest-700 dark:text-harvest-300">{photoUiText('orientation_title', lang)}</p>
              <AiFormattedText text={result.text} className="mt-2" />
            </div>
            <p className="rounded-2xl border border-earth-200 bg-white p-3 text-xs leading-relaxed text-earth-600 dark:border-zinc-800 dark:bg-[#1a1a1f] dark:text-zinc-300">
              {photoUiText('disclaimer', lang)}
            </p>
            {compareBlock}
            {sources.length > 0 && (
              <div className="rounded-2xl border border-earth-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#1a1a1f]">
                <p className="text-xs font-bold uppercase tracking-wide text-earth-500 dark:text-zinc-400">{photoUiText('sources_title', lang)}</p>
                <ul className="mt-2 space-y-1.5">
                  {sources.map((fuente) => (
                    <li key={fuente.url} className="text-sm">
                      <a
                        href={fuente.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-start gap-1 text-grove-700 hover:text-grove-800 hover:underline dark:text-grove-400 dark:hover:text-grove-300"
                      >
                        <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        {fuente.titulo}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}

        {result && result.error && (
          <div className="rounded-2xl border border-clay-200 bg-clay-50 p-4 text-center dark:border-clay-800/70 dark:bg-clay-950/40">
            <p className="text-sm font-bold text-clay-800 dark:text-clay-300">{photoUiText('error_title', lang)}</p>
            <p className="mt-1 text-sm text-clay-700 dark:text-clay-300/90">{result.error}</p>
            <button type="button" onClick={handleAnalyze} className="btn-primary mt-3">
              {photoUiText('retry', lang)}
            </button>
            {guidePath && (
              <a href={guidePath} target="_blank" rel="noreferrer" className="mt-3 block text-xs font-semibold text-grove-600 dark:text-grove-400 hover:underline">
                {profile ? profile.guideTitle[lang] : 'Guía local'} →
              </a>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
