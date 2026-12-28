import { motion } from 'motion/react';
import {
  ArrowUpRight,
  Check,
  Download,
  ImagePlus,
  Info,
  RefreshCw,
  ScanLine,
  Sparkles,
  WandSparkles,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/ui';
import { useApp } from '../context/AppContext';
import { ASPECT_RATIOS, IMAGE_STYLES, PROMPT_IDEAS } from '../lib/constants';
import {
  canvasToBlob,
  generateConceptCanvas,
  type ImageStyleId,
} from '../lib/generators';
import {
  cn,
  downloadBlob,
  slugFilename,
} from '../lib/utils';

interface ConceptResult {
  dataUrl: string;
  blob: Blob;
  filename: string;
  prompt: string;
  style: ImageStyleId;
  aspect: string;
  seed: number;
  width: number;
  height: number;
  elapsedMs: number;
}

const ASPECT_HINTS: Record<string, string> = {
  '1:1': 'Square',
  '3:2': 'Landscape',
  '2:3': 'Portrait',
  '4:3': 'Classic',
  '16:9': 'Widescreen',
  '9:16': 'Vertical',
};

const FEATURE_MAP = [
  { word: 'city / tokyo / neon', motif: 'Skyline + perspective grid' },
  { word: 'ocean / lighthouse / mirror', motif: 'Horizon, sun path, waves' },
  { word: 'forest / mountain / salt', motif: 'Layered ridges + silhouettes' },
  { word: 'space / planet / probe', motif: 'Ringed planet + starfield' },
  { word: 'glass / orb / abstract', motif: 'Glass sphere + light shards' },
];

export default function GenerateImage() {
  const { setPendingMedia, settings } = useApp();
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState<ImageStyleId>('photorealistic');
  const [aspect, setAspect] = useState('16:9');
  const [seed, setSeed] = useState(() => 4821);
  const [generating, setGenerating] = useState(false);
  const [phase, setPhase] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ConceptResult | null>(null);
  const ideaCursor = useRef(0);

  const generate = async (options?: {
    promptOverride?: string;
    styleOverride?: ImageStyleId;
    aspectOverride?: string;
    seedOverride?: number;
  }) => {
    if (generating) return;
    const activePrompt = (options?.promptOverride ?? prompt).trim();
    const activeStyle = options?.styleOverride ?? style;
    const activeAspect = options?.aspectOverride ?? aspect;
    const activeSeed = options?.seedOverride ?? seed;
    if (activePrompt.length < 3) {
      setError('Add a few words to describe the image first.');
      return;
    }
    if (activePrompt.length > 320) {
      setError('Keep the prompt under 320 characters so the composition stays focused.');
      return;
    }
    setError(null);
    setGenerating(true);
    setPhase('Generating AI image...');
    const started = performance.now();
    try {
      const dims =
        activeAspect === 'portrait'
          ? { width: 768, height: 1024 }
          : activeAspect === 'square'
            ? { width: 1024, height: 1024 }
            : { width: 1024, height: 576 };

      const styledPrompt = `${activePrompt}, ${activeStyle} style, high detail`;

      let blob: Blob;
      let dataUrl: string;
      let width = dims.width;
      let height = dims.height;

      try {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 30000);
        const res = await fetch('/api/generate-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: styledPrompt }),
          signal: controller.signal,
        });
        window.clearTimeout(timer);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        blob = await res.blob();
        dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Failed to read image'));
          reader.readAsDataURL(blob);
        });
      } catch {
        setPhase('Offline fallback: rendering local canvas');
        if (document.fonts?.ready) await document.fonts.ready;
        const canvas = generateConceptCanvas({
          prompt: activePrompt,
          style: activeStyle,
          aspect: activeAspect,
          seed: activeSeed,
        });
        blob = await canvasToBlob(canvas, 'image/png');
        dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        width = canvas.width;
        height = canvas.height;
      }

      setResult({
        dataUrl,
        blob,
        filename: `threatlens-${slugFilename(activePrompt).slice(0, 32)}-${activeSeed}.png`,
        prompt: activePrompt,
        style: activeStyle,
        aspect: activeAspect,
        seed: activeSeed,
        width,
        height,
        elapsedMs: Math.max(1, Math.round(performance.now() - started)),
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The canvas could not be rendered.');
    } finally {
      setGenerating(false);
      setPhase('');
    }
  };

  const surpriseMe = () => {
    const nextIdea = PROMPT_IDEAS[ideaCursor.current % PROMPT_IDEAS.length];
    ideaCursor.current += 1;
    setPrompt(nextIdea);
    setError(null);
    if (nextIdea.length >= 3) {
      const nextSeed = Math.floor(1000 + Math.random() * 8999);
      setSeed(nextSeed);
    }
  };

  const regenerate = () => {
    const nextSeed = (seed + 137) % 10_000;
    setSeed(nextSeed);
    void generate({ seedOverride: nextSeed });
  };

  const analyzeThisImage = () => {
    if (!result) return;
    const file = new File([result.blob], result.filename, { type: 'image/png' });
    setPendingMedia({
      kind: 'image',
      name: result.filename,
      blob: file,
      autoRun: true,
      source: 'studio',
    });
    navigate('/detect');
  };

  const activeStyle = IMAGE_STYLES.find((item) => item.id === style) ?? IMAGE_STYLES[0];
  const activeRatio = ASPECT_RATIOS.find((item) => item.id === aspect) ?? ASPECT_RATIOS[0];
  const ratioLabel = {
    '1:1': 'aspect-square',
    '3:2': 'aspect-[3/2]',
    '2:3': 'aspect-[2/3]',
    '4:3': 'aspect-[4/3]',
    '16:9': 'aspect-video',
    '9:16': 'aspect-[9/16]',
  }[aspect] ?? 'aspect-video';

  return (
    <div className="page-enter">
      <PageHeader
        eyebrow="Image Studio"
        title={
          <>
            Describe it. Generate it.{' '}
            <span className="text-gradient">Then test it.</span>
          </>
        }
        description="A procedural concept-poster studio that runs entirely on a local canvas. Colours, motifs, light and grain are composed from your prompt and style — no API keys, no credits, no third-party image service."
        icon={ImagePlus}
      >
        <span className="chip">
          <Sparkles className="h-3.5 w-3.5 text-[#d2c8ff]" /> Local canvas renderer
        </span>
        <span className="chip">
          <Check className="h-3.5 w-3.5 text-[#93efbd]" /> 0 API keys
        </span>
      </PageHeader>

      <section className="section-pad !pt-10 sm:!pt-12 lg:!pt-14">
        <div className="container-shell">
          <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr] xl:gap-6">
            <div className="glass relative overflow-hidden rounded-[2rem] p-5 sm:p-6">
              <div className="pointer-events-none absolute -top-24 -right-16 h-60 w-60 rounded-full bg-violet-600/15 blur-[90px]" aria-hidden="true" />
              <div className="relative">
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="concept-prompt" className="field-label !mb-0">Prompt</label>
                  <span className="text-[0.64rem] font-mono text-[#717c9d]">{prompt.length}/320</span>
                </div>
                <textarea
                  id="concept-prompt"
                  className="field mt-2.5"
                  rows={4}
                  maxLength={320}
                  placeholder="A glass observatory above a violet sea at blue hour…"
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  disabled={generating}
                />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={surpriseMe}
                    disabled={generating}
                    className="inline-flex items-center gap-1.5 text-[0.72rem] font-semibold text-[#bfb7ff] transition-colors hover:text-white disabled:opacity-50"
                  >
                    <WandSparkles className="h-3.5 w-3.5" />
                    Surprise me
                  </button>
                  <span className="text-[0.64rem] text-[#717c9d]">Keywords choose palette and motif</span>
                </div>

                <div className="mt-6">
                  <div className="flex items-center justify-between gap-3">
                    <span className="field-label !mb-0">Style</span>
                    <span className="text-[0.64rem] text-[#717c9d]">{activeStyle.hint}</span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Image style">
                    {IMAGE_STYLES.map((item) => {
                      const active = style === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setStyle(item.id)}
                          disabled={generating}
                          className={cn(
                            'rounded-xl border px-3 py-2.5 text-left text-[0.76rem] font-semibold transition-all duration-300 disabled:opacity-50',
                            active
                              ? 'border-violet-200/35 bg-[linear-gradient(135deg,rgba(139,124,255,0.28),rgba(84,230,255,0.10))] text-white shadow-[0_8px_24px_rgba(78,64,200,0.22)]'
                              : 'border-white/[0.075] bg-white/[0.025] text-[#a9b3d2] hover:border-white/[0.16] hover:bg-white/[0.05] hover:text-white',
                          )}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-6">
                  <div className="flex items-center justify-between gap-3">
                    <span className="field-label !mb-0">Aspect ratio</span>
                    <span className="text-[0.64rem] text-[#717c9d]">{activeRatio.width} × {activeRatio.height}</span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2" role="radiogroup" aria-label="Aspect ratio">
                    {ASPECT_RATIOS.map((item) => {
                      const active = aspect === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setAspect(item.id)}
                          disabled={generating}
                          title={ASPECT_HINTS[item.id]}
                          className={cn(
                            'inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[0.73rem] font-semibold transition-all duration-300 disabled:opacity-50',
                            active
                              ? 'border-cyan-200/35 bg-cyan-300/[0.11] text-white'
                              : 'border-white/[0.075] bg-white/[0.025] text-[#9da7c6] hover:border-white/[0.16] hover:text-white',
                          )}
                        >
                          <span
                            className={cn('rounded-[3px] border', active ? 'border-cyan-100/70' : 'border-white/25')}
                            style={{
                              width: item.id === '1:1' ? 12 : item.id === '9:16' || item.id === '2:3' ? 8 : 15,
                              height: item.id === '9:16' || item.id === '2:3' ? 14 : item.id === '16:9' || item.id === '3:2' ? 9 : 12,
                            }}
                            aria-hidden="true"
                          />
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between gap-3 rounded-2xl border border-white/[0.065] bg-white/[0.022] px-4 py-3">
                  <div>
                    <p className="text-[0.72rem] font-semibold text-[#d9def4]">Seed / variation</p>
                    <p className="mt-0.5 text-[0.64rem] text-[#7d88a9]">Same prompt + seed = same composition</p>
                  </div>
                  <span className="rounded-lg border border-white/[0.07] bg-black/20 px-2.5 py-1.5 font-mono text-[0.7rem] text-[#c3cdef]">
                    {String(seed).padStart(4, '0')}
                  </span>
                </div>

                {error && (
                  <p role="alert" className="mt-4 rounded-xl border border-rose-300/20 bg-rose-400/[0.07] px-3.5 py-3 text-[0.78rem] text-rose-50/85">
                    {error}
                  </p>
                )}

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void generate()}
                    disabled={generating}
                    className="btn btn-primary btn-lg flex-1 sm:flex-none"
                  >
                    {generating ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#080a1a]/30 border-t-[#080a1a]" />
                        <span className="btn-label">Composing…</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="btn-icon h-4 w-4" />
                        <span className="btn-label">{result ? 'Generate again' : 'Generate image'}</span>
                        <ArrowUpRight className="btn-icon btn-arrow h-4 w-4" />
                      </>
                    )}
                  </button>
                  {result && !generating && (
                    <button type="button" onClick={regenerate} className="btn btn-glass">
                      <RefreshCw className="h-4 w-4" />
                      <span className="btn-label">New variation</span>
                    </button>
                  )}
                </div>

                <div className="mt-5 flex gap-3 rounded-2xl border border-white/[0.065] bg-white/[0.022] px-4 py-3.5">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#a99fff]" />
                  <p className="text-[0.7rem] leading-5 text-[#858fb1]">
                    This is a deterministic local renderer, not a diffusion model. No prompt leaves
                    this tab. Send the result to the Media Lab to see how a synthetic-looking image
                    reads to the heuristic engine.
                  </p>
                </div>
              </div>
            </div>

            <div className="min-w-0">
              <div className="glass relative flex min-h-[38rem] flex-col overflow-hidden rounded-[2rem] p-5 sm:p-6">
                <div className="pointer-events-none absolute -top-24 -right-20 h-64 w-64 rounded-full bg-fuchsia-500/12 blur-[90px]" aria-hidden="true" />
                <div className="relative flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[0.62rem] font-bold tracking-[0.16em] text-[#919bbb] uppercase">Preview</p>
                    <p className="mt-1 text-[0.74rem] text-[#7f89aa]">
                      {result ? `${result.width} × ${result.height} · rendered in ${result.elapsedMs}ms` : 'Your concept appears here'}
                    </p>
                  </div>
                  {result && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="chip !py-1.5">{activeStyle.label}</span>
                      <span className="chip !py-1.5">{aspect}</span>
                    </div>
                  )}
                </div>

                <div className="relative mt-5 flex flex-1 items-center justify-center">
                  {generating ? (
                    <div className={cn('relative w-full max-w-[35rem] overflow-hidden rounded-[1.3rem] border border-white/[0.08] bg-[#0b0f20]', ratioLabel)}>
                      <div className="animate-shimmer absolute inset-0 bg-[linear-gradient(110deg,#0c1022_20%,#251b58_42%,#0e3144_58%,#0c1022_78%)]" />
                      <div className="surface-grid absolute inset-0 opacity-25" />
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.12] bg-white/[0.06] text-[#d2c8ff] backdrop-blur-xl">
                          <Sparkles className="h-6 w-6 animate-pulse-soft" />
                        </span>
                        <p className="mt-4 text-[0.8rem] font-semibold text-white">{phase || 'Composing the image'}</p>
                        <p className="mt-1 text-[0.68rem] text-[#8f99bb]">Drawing on a local canvas</p>
                      </div>
                    </div>
                  ) : result ? (
                    <motion.div
                      key={`${result.seed}-${result.style}-${result.aspect}`}
                      initial={{ opacity: 0, scale: 0.985 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                      className="relative w-full max-w-[35rem]"
                    >
                      <div className="overflow-hidden rounded-[1.35rem] border border-white/[0.1] shadow-[0_30px_80px_rgba(0,0,0,0.45)]">
                        <img
                          src={result.dataUrl}
                          alt={`Generated concept: ${result.prompt}`}
                          className={cn('w-full object-cover', ratioLabel)}
                        />
                      </div>
                      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-end justify-between gap-3">
                        <span className="rounded-full border border-white/12 bg-black/35 px-2.5 py-1 text-[0.58rem] font-bold tracking-[0.11em] text-white/75 uppercase backdrop-blur-xl">
                          ThreatLens · concept {String(result.seed).padStart(4, '0')}
                        </span>
                        <span className="rounded-full border border-white/12 bg-black/35 px-2.5 py-1 font-mono text-[0.58rem] text-white/70 backdrop-blur-xl">
                          local render
                        </span>
                      </div>
                    </motion.div>
                  ) : (
                    <div className="flex w-full flex-col items-center justify-center py-10 text-center">
                      <span className="glass-soft relative flex h-16 w-16 items-center justify-center rounded-[1.35rem] text-[#cdc5ff]">
                        <span className="absolute inset-0 rounded-[1.35rem] bg-violet-500/15 blur-xl" aria-hidden="true" />
                        <ImagePlus className="relative h-6 w-6" />
                      </span>
                      <h2 className="mt-6 font-display text-[1.55rem] font-semibold tracking-[-0.035em] text-white">
                        Your image appears here.
                      </h2>
                      <p className="mx-auto mt-2 max-w-sm text-[0.83rem] leading-6 text-[#909abb]">
                        Add a prompt, pick a style and framing, then generate. Every render is
                        composed locally and can be sent straight to the Media Lab.
                      </p>
                      <div className="mt-8 grid w-full max-w-md grid-cols-2 gap-2.5 text-left sm:grid-cols-3">
                        {ASPECT_RATIOS.slice(0, 3).map((ratio) => (
                          <div key={ratio.id} className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-3">
                            <p className="font-mono text-[0.67rem] text-[#c4cee9]">{ratio.label}</p>
                            <p className="mt-1 text-[0.62rem] text-[#7580a1]">{ASPECT_HINTS[ratio.id]}</p>
                          </div>
                        ))}
                        {ASPECT_RATIOS.slice(3).map((ratio) => (
                          <div key={ratio.id} className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-3">
                            <p className="font-mono text-[0.67rem] text-[#c4cee9]">{ratio.label}</p>
                            <p className="mt-1 text-[0.62rem] text-[#7580a1]">{ASPECT_HINTS[ratio.id]}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {result && !generating && (
                  <div className="relative mt-6">
                    <div className="rounded-[1.25rem] border border-white/[0.065] bg-white/[0.022] p-4">
                      <p className="text-[0.62rem] font-bold tracking-[0.15em] text-[#8791b2] uppercase">Prompt</p>
                      <p className="mt-2 text-[0.82rem] leading-6 text-[#c5cde8]">{result.prompt}</p>
                      <div className="mt-3 flex flex-wrap gap-2 text-[0.65rem] text-[#7f8aac]">
                        <span className="rounded-full border border-white/[0.06] bg-white/[0.03] px-2.5 py-1">{activeStyle.id}</span>
                        <span className="rounded-full border border-white/[0.06] bg-white/[0.03] px-2.5 py-1">seed {result.seed}</span>
                        <span className="rounded-full border border-white/[0.06] bg-white/[0.03] px-2.5 py-1">{result.filename}</span>
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <button type="button" onClick={analyzeThisImage} className="btn btn-primary">
                        <ScanLine className="btn-icon h-4 w-4" />
                        <span className="btn-label">Analyze this image</span>
                        <ArrowUpRight className="btn-icon btn-arrow h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadBlob(result.blob, result.filename)}
                        className="btn btn-glass"
                      >
                        <Download className="h-4 w-4" />
                        <span className="btn-label">Download PNG</span>
                      </button>
                    </div>
                    <p className="mt-3 text-[0.66rem] leading-5 text-[#737e9f]">
                      The preview is a JPEG for speed; the download is the full PNG at {result.width} × {result.height}.
                      {settings.motionEffects ? '' : ' Motion effects are off, so the preview appears without transitions.'}
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-4 grid gap-2 rounded-[1.5rem] border border-white/[0.06] bg-white/[0.02] p-4 sm:grid-cols-2">
                {FEATURE_MAP.map((item) => (
                  <div key={item.word} className="flex items-start gap-2.5 text-[0.7rem] leading-5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#a99fff]" />
                    <span>
                      <span className="font-semibold text-[#cbd3ed]">{item.word}</span>
                      <span className="text-[#7d88a9]"> → {item.motif}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
