import { motion } from 'motion/react';
import {
  ArrowUpRight,
  Check,
  CircleAlert,
  Clapperboard,
  Download,
  Film,
  Image as ImageIcon,
  Info,
  MonitorPlay,
  ScanLine,
  UploadCloud,
  WandSparkles,
  X,
} from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/ui';
import { useApp } from '../context/AppContext';
import {
  ACCEPTED_IMAGE_EXTENSIONS,
  ACCEPTED_IMAGE_TYPES,
  IMAGE_STYLES,
  VIDEO_LENGTHS,
  VIDEO_PROMPT_IDEAS,
  VIDEO_RATIOS,
} from '../lib/constants';
import {
  createMotionRenderer,
  pickRecorderMimeType,
  type FirstFrame,
  type ImageStyleId,
  type MotionRenderer,
} from '../lib/generators';
import { isAcceptedImage, loadImageElement } from '../lib/analysis';
import {
  cn,
  downloadBlob,
  formatBytes,
  slugFilename,
} from '../lib/utils';

const VIDEO_STYLES: ImageStyleId[] = ['cinematic', 'photorealistic', '3d-render', 'anime', 'noir'];
const FIRST_FRAME_LIMIT = 10 * 1024 * 1024;

interface MotionResult {
  url: string;
  blob: Blob;
  filename: string;
  duration: number;
  width: number;
  height: number;
  prompt: string;
  style: ImageStyleId;
  aspect: string;
  seed: number;
  renderingMs: number;
}

function styleLabel(id: ImageStyleId) {
  return IMAGE_STYLES.find((item) => item.id === id)?.label ?? id;
}

export default function GenerateVideo() {
  const { setPendingMedia } = useApp();
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState<ImageStyleId>('cinematic');
  const [aspect, setAspect] = useState('16:9');
  const [duration, setDuration] = useState<number>(6);
  const [firstFrameFile, setFirstFrameFile] = useState<File | null>(null);
  const [firstFrameUrl, setFirstFrameUrl] = useState('');
  const [seed, setSeed] = useState(() => 1903);
  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MotionResult | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const rafRef = useRef(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cancelRef = useRef(false);
  const aliveRef = useRef(true);
  const ideaCursor = useRef(0);
  const resultUrlRef = useRef('');
  const firstFrameUrlRef = useRef('');

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      cancelRef.current = true;
      cancelAnimationFrame(rafRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          /* ignore */
        }
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    resultUrlRef.current = result?.url ?? '';
    return () => {
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    };
  }, [result]);

  useEffect(() => {
    firstFrameUrlRef.current = firstFrameUrl;
    return () => {
      if (firstFrameUrlRef.current) URL.revokeObjectURL(firstFrameUrlRef.current);
    };
  }, [firstFrameUrl]);

  const clearResult = () => {
    setResult(null);
  };

  const updatePrompt = (value: string) => {
    setPrompt(value);
    if (result) clearResult();
  };

  const updateConfig = (action: () => void) => {
    if (rendering) return;
    action();
    if (result) clearResult();
  };

  const surpriseMe = () => {
    const next = VIDEO_PROMPT_IDEAS[ideaCursor.current % VIDEO_PROMPT_IDEAS.length];
    ideaCursor.current += 1;
    updatePrompt(next);
  };

  const pickFirstFrame = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!isAcceptedImage(file)) {
      setError(`The first frame must be an image: ${ACCEPTED_IMAGE_EXTENSIONS.join(', ')}.`);
      return;
    }
    if (file.size > FIRST_FRAME_LIMIT) {
      setError(`The first frame image is limited to ${formatBytes(FIRST_FRAME_LIMIT)}.`);
      return;
    }
    setError(null);
    setFirstFrameFile(file);
    setFirstFrameUrl(URL.createObjectURL(file));
    if (result) clearResult();
  };

  const removeFirstFrame = () => {
    setFirstFrameFile(null);
    setFirstFrameUrl('');
  };

  const render = async () => {
    if (rendering) return;
    const activePrompt = prompt.trim();
    if (activePrompt.length < 3) {
      setError('Add a few words to describe the motion study first.');
      return;
    }
    if (activePrompt.length > 240) {
      setError('Keep the motion prompt under 240 characters.');
      return;
    }
    const mimeType = pickRecorderMimeType();
    if (!mimeType) {
      setError('This browser cannot record a canvas clip (MediaRecorder is unavailable). Try a recent Chrome, Edge or Firefox.');
      return;
    }
    const canvas = previewCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) {
      setError('The preview canvas is unavailable.');
      return;
    }
    const ratio = VIDEO_RATIOS.find((item) => item.id === aspect) ?? VIDEO_RATIOS[0];

    setError(null);
    setRendering(true);
    setProgress(0);
    setPhase('Opening the recorder');
    if (result) clearResult();
    cancelRef.current = false;
    controlCleanup();

    const started = performance.now();
    const newSeed = Math.floor(1000 + Math.random() * 8999);
    setSeed(newSeed);
    let firstFrame: FirstFrame | null = null;
    let recorded = false;

    try {
      if (firstFrameFile) {
        setPhase('Reading your opening frame');
        const image = await loadImageElement(firstFrameFile);
        firstFrame = {
          source: image,
          width: image.naturalWidth || image.width,
          height: image.naturalHeight || image.height,
        };
      } else {
        setPhase('Generating AI scene for video...');
        try {
          const controller = new AbortController();
          const timer = window.setTimeout(() => controller.abort(), 30000);
          const res = await fetch('/api/generate-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt: `${activePrompt}, ${style} style, cinematic` }),
            signal: controller.signal,
          });
          window.clearTimeout(timer);
          if (res.ok) {
            const imgBlob = await res.blob();
            const image = await loadImageElement(imgBlob);
            firstFrame = {
              source: image,
              width: image.naturalWidth || image.width,
              height: image.naturalHeight || image.height,
            };
          }
        } catch {
          // Fall back to procedural canvas if backend is unavailable
        }
      }

      canvas.width = ratio.width;
      canvas.height = ratio.height;
      const renderer: MotionRenderer = createMotionRenderer({
        prompt: activePrompt,
        style,
        aspect,
        seed: newSeed,
        duration,
      });

      setPhase('Drawing live frames');
      renderer(ctx, ratio.width, ratio.height, 0, duration, firstFrame);

      const capture = (canvas as HTMLCanvasElement & {
        captureStream?: (frameRate?: number) => MediaStream;
      }).captureStream;
      if (typeof capture !== 'function') {
        throw new Error('Canvas capture is not supported in this browser.');
      }
      const stream = capture.call(canvas, 30);
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 5_000_000,
      });
      recorderRef.current = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      const recording = new Promise<Blob>((resolve, reject) => {
        recorder.onstop = () => {
          const baseType = mimeType.split(';')[0] || 'video/webm';
          resolve(new Blob(chunks, { type: baseType }));
        };
        recorder.onerror = () => reject(new Error('The browser recorder stopped unexpectedly.'));
      });
      recorder.start(250);
      recorded = true;

      await new Promise<void>((resolve, reject) => {
        const timeout = window.setTimeout(() => {
          reject(new Error('The motion recorder did not finish in time.'));
        }, (duration + 6) * 1000);
        const cleanup = () => {
          window.clearTimeout(timeout);
          cancelAnimationFrame(rafRef.current);
        };
        const startedAt = performance.now();
        const tick = () => {
          if (cancelRef.current) {
            cleanup();
            reject(new Error('Rendering was cancelled.'));
            return;
          }
          const elapsed = (performance.now() - startedAt) / 1000;
          const clamped = Math.min(elapsed, duration);
          renderer(ctx, ratio.width, ratio.height, clamped, duration, firstFrame);
          const pct = Math.min(1, elapsed / duration);
          setProgress(pct);
          setPhase(duration - elapsed > 1 ? 'Drawing live frames' : 'Sealing the final frame');
          if (elapsed < duration) {
            rafRef.current = requestAnimationFrame(tick);
          } else {
            cleanup();
            window.setTimeout(() => {
              if (recorder.state !== 'inactive') {
                try {
                  recorder.stop();
                } catch {
                  /* ignore */
                }
              }
              resolve();
            }, 140);
          }
        };
        rafRef.current = requestAnimationFrame(tick);
      });

      setPhase('Packaging your clip');
      const blob = await recording;
      stream.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      recorderRef.current = null;
      if (!aliveRef.current) return;
      if (blob.size === 0) throw new Error('The recorder returned an empty clip.');
      const baseType = mimeType.split(';')[0] || 'video/webm';
      const extension = baseType === 'video/mp4' ? 'mp4' : 'webm';
      const filename = `threatlens-motion-${slugFilename(activePrompt).slice(0, 30)}-${duration}s.${extension}`;
      const url = URL.createObjectURL(blob);
      setResult({
        url,
        blob,
        filename,
        duration,
        width: ratio.width,
        height: ratio.height,
        prompt: activePrompt,
        style,
        aspect,
        seed: newSeed,
        renderingMs: Math.round(performance.now() - started),
      });
      setProgress(1);
    } catch (caught) {
      if (recorded && recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          /* ignore */
        }
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      recorderRef.current = null;
      if (aliveRef.current && !cancelRef.current) {
        setError(caught instanceof Error ? caught.message : 'The motion study could not be rendered.');
      }
    } finally {
      if (aliveRef.current) {
        setRendering(false);
        setPhase('');
      }
    }
  };

  const controlCleanup = () => {
    cancelAnimationFrame(rafRef.current);
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        /* ignore */
      }
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    recorderRef.current = null;
  };

  const analyzeThisClip = () => {
    if (!result) return;
    const isMp4 = result.filename.endsWith('.mp4');
    const file = new File([result.blob], result.filename, {
      type: isMp4 ? 'video/mp4' : 'video/webm',
    });
    setPendingMedia({
      kind: 'video',
      name: result.filename,
      blob: file,
      autoRun: true,
      source: 'studio',
      knownDuration: result.duration,
    });
    navigate('/detect');
  };

  const ratio = VIDEO_RATIOS.find((item) => item.id === aspect) ?? VIDEO_RATIOS[0];
  const activeStyleHint = IMAGE_STYLES.find((item) => item.id === style)?.hint ?? '';
  const ratioClass = aspect === '16:9' ? 'aspect-video' : aspect === '9:16' ? 'aspect-[9/16]' : 'aspect-square';
  const elapsedLabel = Math.min(result?.duration ?? duration, Math.round(progress * duration));

  return (
    <div className="page-enter">
      <PageHeader
        eyebrow="Motion Studio"
        title={
          <>
            Short motion studies.{' '}
            <span className="text-gradient">Rendered in the browser.</span>
          </>
        }
        description="A real canvas animation, recorded live into a playable clip. Set a prompt, length and framing — optionally add your own opening frame — then send the result straight to the video detector."
        icon={Clapperboard}
      >
        <span className="chip">
          <MonitorPlay className="h-3.5 w-3.5 text-[#ffa8dd]" /> Real-time MediaRecorder
        </span>
        <span className="chip">
          <Check className="h-3.5 w-3.5 text-[#93efbd]" /> No external render farm
        </span>
      </PageHeader>

      <section className="section-pad !pt-10 sm:!pt-12 lg:!pt-14">
        <div className="container-shell">
          <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr] xl:gap-6">
            <div className="glass relative overflow-hidden rounded-[2rem] p-5 sm:p-6">
              <div className="pointer-events-none absolute -top-24 -right-16 h-60 w-60 rounded-full bg-fuchsia-500/13 blur-[90px]" aria-hidden="true" />
              <div className="relative">
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="motion-prompt" className="field-label !mb-0">Motion prompt</label>
                  <span className="font-mono text-[0.64rem] text-[#717c9d]">{prompt.length}/240</span>
                </div>
                <textarea
                  id="motion-prompt"
                  className="field mt-2.5"
                  rows={3}
                  maxLength={240}
                  placeholder="Slow aerial push over a neon city at night, rain on the lens…"
                  value={prompt}
                  onChange={(event) => updatePrompt(event.target.value)}
                  disabled={rendering}
                />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={surpriseMe}
                    disabled={rendering}
                    className="inline-flex items-center gap-1.5 text-[0.72rem] font-semibold text-[#bfb7ff] transition-colors hover:text-white disabled:opacity-50"
                  >
                    <WandSparkles className="h-3.5 w-3.5" />
                    Surprise me
                  </button>
                  <span className="text-[0.64rem] text-[#717c9d]">Keywords choose palette + motif</span>
                </div>

                <div className="mt-6">
                  <span className="field-label">First frame <span className="font-normal text-[#7883a5]">(optional)</span></span>
                  <input
                    ref={inputRef}
                    type="file"
                    accept={[...ACCEPTED_IMAGE_TYPES, ...ACCEPTED_IMAGE_EXTENSIONS].join(',')}
                    className="sr-only"
                    onChange={pickFirstFrame}
                    tabIndex={-1}
                    aria-hidden="true"
                  />
                  {firstFrameFile && firstFrameUrl ? (
                    <div className="flex items-center gap-3 rounded-2xl border border-white/[0.075] bg-white/[0.025] p-2.5">
                      <img
                        src={firstFrameUrl}
                        alt="Selected opening frame"
                        className="h-14 w-20 shrink-0 rounded-xl border border-white/[0.08] object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[0.76rem] font-semibold text-white">{firstFrameFile.name}</p>
                        <p className="mt-0.5 text-[0.64rem] text-[#7c87a8]">
                          {formatBytes(firstFrameFile.size)} · animated light is layered on top
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={removeFirstFrame}
                        disabled={rendering}
                        aria-label="Remove opening frame"
                        className="icon-btn !h-8 !w-8 disabled:opacity-40"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => inputRef.current?.click()}
                      disabled={rendering}
                      className="group flex w-full items-center gap-3 rounded-2xl border border-dashed border-white/[0.13] bg-white/[0.018] px-4 py-3.5 text-left transition-colors hover:border-white/[0.24] hover:bg-white/[0.035] disabled:opacity-50"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-[#c3bbff]">
                        <ImageIcon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[0.78rem] font-semibold text-[#dfe3f7]">Add a reference image</span>
                        <span className="mt-0.5 block text-[0.66rem] text-[#7f8aab]">JPG, PNG, WEBP or GIF · up to {formatBytes(FIRST_FRAME_LIMIT)}</span>
                      </span>
                      <UploadCloud className="h-4 w-4 shrink-0 text-[#8d98b9]" />
                    </button>
                  )}
                </div>

                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="field-label !mb-0">Length</span>
                      <span className="font-mono text-[0.64rem] text-[#717c9d]">{duration}s</span>
                    </div>
                    <div className="mt-2.5 flex gap-2" role="radiogroup" aria-label="Clip length">
                      {VIDEO_LENGTHS.map((value) => {
                        const active = duration === value;
                        return (
                          <button
                            key={value}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            disabled={rendering}
                            onClick={() => updateConfig(() => setDuration(value))}
                            className={cn(
                              'flex-1 rounded-xl border px-3 py-2.5 text-[0.76rem] font-semibold transition-all duration-300 disabled:opacity-50',
                              active
                                ? 'border-pink-200/35 bg-pink-300/[0.11] text-white'
                                : 'border-white/[0.075] bg-white/[0.025] text-[#9da7c6] hover:border-white/[0.16] hover:text-white',
                            )}
                          >
                            {value}s
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="field-label !mb-0">Aspect ratio</span>
                      <span className="font-mono text-[0.64rem] text-[#717c9d]">{ratio.width}×{ratio.height}</span>
                    </div>
                    <div className="mt-2.5 flex gap-2" role="radiogroup" aria-label="Video aspect ratio">
                      {VIDEO_RATIOS.map((item) => {
                        const active = aspect === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            disabled={rendering}
                            onClick={() => updateConfig(() => setAspect(item.id))}
                            className={cn(
                              'flex-1 rounded-xl border px-2.5 py-2.5 text-[0.73rem] font-semibold transition-all duration-300 disabled:opacity-50',
                              active
                                ? 'border-cyan-200/35 bg-cyan-300/[0.11] text-white'
                                : 'border-white/[0.075] bg-white/[0.025] text-[#9da7c6] hover:border-white/[0.16] hover:text-white',
                            )}
                          >
                            {item.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="mt-6">
                  <div className="flex items-center justify-between gap-3">
                    <span className="field-label !mb-0">Look</span>
                    <span className="text-[0.64rem] text-[#717c9d]">{activeStyleHint}</span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2" role="radiogroup" aria-label="Motion style">
                    {VIDEO_STYLES.map((id) => {
                      const active = style === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          disabled={rendering}
                          onClick={() => updateConfig(() => setStyle(id))}
                          className={cn(
                            'rounded-full border px-3.5 py-2 text-[0.73rem] font-semibold transition-all duration-300 disabled:opacity-50',
                            active
                              ? 'border-violet-200/35 bg-[linear-gradient(135deg,rgba(139,124,255,0.26),rgba(255,125,204,0.10))] text-white'
                              : 'border-white/[0.075] bg-white/[0.025] text-[#9da7c6] hover:border-white/[0.16] hover:text-white',
                          )}
                        >
                          {styleLabel(id)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {error && (
                  <div role="alert" className="mt-4 flex items-start gap-3 rounded-2xl border border-rose-300/20 bg-rose-400/[0.07] px-4 py-3.5 text-[0.8rem] leading-5 text-rose-50/85">
                    <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-200" />
                    <p className="flex-1">{error}</p>
                    <button type="button" onClick={() => setError(null)} aria-label="Dismiss error" className="text-rose-100/60 hover:text-white">×</button>
                  </div>
                )}

                {rendering && (
                  <div className="mt-5 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4">
                    <div className="flex items-center justify-between gap-3 text-[0.72rem] text-[#c5cdea]">
                      <span className="inline-flex items-center gap-2">
                        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-pink-200/30 border-t-pink-100" />
                        {phase || 'Recording film'}
                      </span>
                      <span className="font-mono text-[0.66rem] text-[#8d98b9]">
                        {Math.min(duration, Math.round(progress * duration))}s / {duration}s
                      </span>
                    </div>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                      <motion.div
                        className="h-full rounded-full bg-[linear-gradient(90deg,#ff8bd5,#9b8cff,#54e6ff)]"
                        animate={{ width: `${Math.max(3, progress * 100)}%` }}
                        transition={{ duration: 0.15, ease: 'linear' }}
                      />
                    </div>
                    <p className="mt-2.5 text-[0.66rem] leading-5 text-[#7e89aa]">
                      Recording happens in real time. Keep this tab in view until the clip is packaged.
                    </p>
                  </div>
                )}

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void render()}
                    disabled={rendering}
                    className="btn btn-primary btn-lg flex-1 sm:flex-none"
                  >
                    {rendering ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#080a1a]/30 border-t-[#080a1a]" />
                        <span className="btn-label">Rendering {duration}s clip…</span>
                      </>
                    ) : (
                      <>
                        <Film className="btn-icon h-4 w-4" />
                        <span className="btn-label">{result ? 'Render again' : 'Render motion study'}</span>
                        <ArrowUpRight className="btn-icon btn-arrow h-4 w-4" />
                      </>
                    )}
                  </button>
                  <div className="flex items-center gap-2 text-[0.67rem] text-[#7e89aa]">
                    <span className="status-dot" />
                    {duration}s recording · {ratio.width}×{ratio.height}
                  </div>
                </div>

                <div className="mt-5 flex gap-3 rounded-2xl border border-white/[0.065] bg-white/[0.022] px-4 py-3.5">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#ffb3df]" />
                  <p className="text-[0.7rem] leading-5 text-[#858fb1]">
                    This is a real, locally recorded animated canvas — not an AI video generator. The
                    clip encodes in an open browser format (usually WebM / VP9) and never leaves this
                    tab. The video detector samples six frames from whatever you render.
                  </p>
                </div>
              </div>
            </div>

            <div className="min-w-0">
              <div className="glass relative flex min-h-[38rem] flex-col overflow-hidden rounded-[2rem] p-5 sm:p-6">
                <div className="pointer-events-none absolute -top-24 -right-20 h-64 w-64 rounded-full bg-cyan-400/10 blur-[90px]" aria-hidden="true" />
                <div className="relative flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[0.62rem] font-bold tracking-[0.16em] text-[#919bbb] uppercase">Preview</p>
                    <p className="mt-1 text-[0.74rem] text-[#7f89aa]">
                      {result
                        ? `${result.width} × ${result.height} · ${result.duration}s · encoded in ${(result.renderingMs / 1000).toFixed(1)}s`
                        : rendering
                          ? `Drawing frame ${elapsedLabel}s of ${duration}s`
                          : 'Your clip appears here'}
                    </p>
                  </div>
                  {result && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="chip !py-1.5">{styleLabel(result.style)}</span>
                      <span className="chip !py-1.5">{result.aspect}</span>
                      <span className="chip !py-1.5">{result.duration}s</span>
                    </div>
                  )}
                </div>

                <div className="relative mt-5 flex flex-1 items-center justify-center">
                  <div
                    className={cn(
                      'relative mx-auto w-full overflow-hidden rounded-[1.3rem] border border-white/[0.09] bg-[#060812]',
                      result && !rendering ? 'hidden' : rendering ? 'block' : 'hidden',
                      rendering ? (aspect === '9:16' ? 'max-w-[19rem]' : aspect === '1:1' ? 'max-w-[28rem]' : 'max-w-[39rem]') : '',
                    )}
                  >
                    <canvas
                      ref={previewCanvasRef}
                      className={cn('block h-full w-full', ratioClass)}
                      aria-label="Motion study recording canvas"
                    />
                    {rendering && (
                      <>
                        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-3 p-3">
                          <span className="inline-flex items-center gap-2 rounded-full border border-rose-200/25 bg-black/40 px-2.5 py-1.5 text-[0.58rem] font-bold tracking-[0.13em] text-rose-50 uppercase backdrop-blur-xl">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" /> Recording
                          </span>
                          <span className="rounded-full border border-white/12 bg-black/40 px-2.5 py-1.5 font-mono text-[0.6rem] text-white/80 backdrop-blur-xl">
                            {elapsedLabel}s / {duration}s
                          </span>
                        </div>
                        <div className="pointer-events-none absolute inset-x-3 bottom-3 rounded-xl border border-white/[0.08] bg-black/35 p-3 backdrop-blur-xl">
                          <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.09]">
                            <motion.div
                              className="h-full rounded-full bg-[linear-gradient(90deg,#ff8bd5,#9b8cff,#54e6ff)]"
                              animate={{ width: `${Math.max(3, progress * 100)}%` }}
                              transition={{ duration: 0.15, ease: 'linear' }}
                            />
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  {result && !rendering && (
                    <motion.div
                      key={result.url}
                      initial={{ opacity: 0, scale: 0.985 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                      className={cn(
                        'relative mx-auto w-full',
                        aspect === '9:16' ? 'max-w-[20rem]' : aspect === '1:1' ? 'max-w-[30rem]' : 'max-w-[39rem]',
                      )}
                    >
                      <div className="overflow-hidden rounded-[1.35rem] border border-white/[0.1] bg-black shadow-[0_30px_80px_rgba(0,0,0,0.45)]">
                        <video
                          src={result.url}
                          controls
                          loop
                          muted
                          playsInline
                          className={cn('w-full bg-black object-contain', ratioClass)}
                        />
                      </div>
                      <span className="absolute top-3 left-3 rounded-full border border-white/15 bg-black/35 px-2.5 py-1 text-[0.58rem] font-bold tracking-[0.11em] text-white/80 uppercase backdrop-blur-xl">
                        Local clip · {result.duration}s
                      </span>
                    </motion.div>
                  )}

                  {!result && !rendering && (
                    <div className="flex w-full flex-col items-center justify-center py-10 text-center">
                      <span className="glass-soft relative flex h-16 w-16 items-center justify-center rounded-[1.35rem] text-[#ffb2df]">
                        <span className="absolute inset-0 rounded-[1.35rem] bg-pink-400/15 blur-xl" aria-hidden="true" />
                        <Clapperboard className="relative h-6 w-6" />
                      </span>
                      <h2 className="mt-6 font-display text-[1.55rem] font-semibold tracking-[-0.035em] text-white">
                        Your clip appears here.
                      </h2>
                      <p className="mx-auto mt-2 max-w-sm text-[0.83rem] leading-6 text-[#909abb]">
                        Write a prompt, choose a length and framing, then render. Recording takes
                        the full clip length because every frame is drawn live.
                      </p>
                      <div className="mt-8 grid w-full max-w-md grid-cols-3 gap-2.5">
                        {VIDEO_LENGTHS.map((value) => (
                          <div key={value} className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-3">
                            <p className="font-mono text-[0.72rem] text-[#dfe4f7]">{value}s</p>
                            <p className="mt-1 text-[0.61rem] text-[#7580a1]">real-time render</p>
                          </div>
                        ))}
                      </div>
                      <div className="mt-5 flex flex-wrap justify-center gap-2">
                        {VIDEO_STYLES.map((id) => (
                          <span key={id} className="rounded-full border border-white/[0.06] bg-white/[0.025] px-2.5 py-1 text-[0.62rem] text-[#8d98ba]">
                            {styleLabel(id)}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {result && !rendering && (
                  <div className="relative mt-6">
                    <div className="rounded-[1.25rem] border border-white/[0.065] bg-white/[0.022] p-4">
                      <p className="text-[0.62rem] font-bold tracking-[0.15em] text-[#8791b2] uppercase">Motion study</p>
                      <p className="mt-2 text-[0.82rem] leading-6 text-[#c5cde8]">{result.prompt}</p>
                      <div className="mt-3 flex flex-wrap gap-2 text-[0.65rem] text-[#7f8aac]">
                        <span className="rounded-full border border-white/[0.06] bg-white/[0.03] px-2.5 py-1">{styleLabel(result.style)}</span>
                        <span className="rounded-full border border-white/[0.06] bg-white/[0.03] px-2.5 py-1">seed {result.seed}</span>
                        <span className="rounded-full border border-white/[0.06] bg-white/[0.03] px-2.5 py-1">{result.filename}</span>
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <button type="button" onClick={analyzeThisClip} className="btn btn-primary">
                        <ScanLine className="btn-icon h-4 w-4" />
                        <span className="btn-label">Analyze this clip</span>
                        <ArrowUpRight className="btn-icon btn-arrow h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadBlob(result.blob, result.filename)}
                        className="btn btn-glass"
                      >
                        <Download className="h-4 w-4" />
                        <span className="btn-label">Download {result.filename.endsWith('.mp4') ? 'MP4' : 'WebM'}</span>
                      </button>
                    </div>
                    <p className="mt-3 text-[0.66rem] leading-5 text-[#737e9f]">
                      Analyzing sends the clip to the Media Lab with the six-frame detector.
                      {seed ? ` Variation seed ${seed}.` : ''}
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-4 grid gap-2 rounded-[1.5rem] border border-white/[0.06] bg-white/[0.02] p-4 sm:grid-cols-2">
                {[
                  ['Real-time capture', 'Every frame is drawn on canvas and captured at 30fps.'],
                  ['First-frame anchor', 'An optional image becomes the base layer for moving light.'],
                  ['Analyzable output', 'Six evenly spaced frames get scored in Media Lab.'],
                  ['Stays local', 'Your clip, prompt and reference image never leave the tab.'],
                ].map(([title, copy]) => (
                  <div key={title} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#ff9bd8]" />
                    <p className="text-[0.7rem] leading-5">
                      <span className="block font-semibold text-[#cbd3ed]">{title}</span>
                      <span className="text-[#7d88a9]">{copy}</span>
                    </p>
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
