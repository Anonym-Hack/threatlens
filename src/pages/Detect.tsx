import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  Check,
  CircleAlert,
  Clock,
  Download,
  Film,
  FlaskConical,
  Image as ImageIcon,
  Info,
  Layers,
  LockKeyhole,
  ScanLine,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  type LucideIcon,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import { Link } from 'react-router-dom';
import {
  Gauge,
  IndicatorList,
  ModeBadge,
  PageHeader,
  ProbabilitySplit,
  VerdictBadge,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import {
  analyzeImageFile,
  analyzeVideoFile,
  isAcceptedImage,
  isAcceptedVideo,
} from '../lib/analysis';
import {
  ACCEPTED_IMAGE_EXTENSIONS,
  ACCEPTED_IMAGE_TYPES,
  ACCEPTED_VIDEO_EXTENSIONS,
  ACCEPTED_VIDEO_TYPES,
  MEDIA_LIMITS,
} from '../lib/constants';
import type { AnalysisMode, AnalysisRecord } from '../types';
import {
  cn,
  downloadText,
  formatBytes,
  slugFilename,
  uid,
  wait,
} from '../lib/utils';

type MediaTab = 'image' | 'video';

interface SelectedMedia {
  key: string;
  file: File;
  kind: MediaTab;
  source: 'upload' | 'studio' | 'sample';
  autoRun?: boolean;
  autoMode?: AnalysisMode;
  knownDuration?: number;
}

function FrameTimeline({ record }: { record: AnalysisRecord }) {
  const frames = record.framePredictions ?? [];
  if (frames.length === 0) return null;
  const consistencyTone =
    record.temporalConsistency === 'HIGH'
      ? 'border-emerald-300/20 bg-emerald-300/[0.07] text-emerald-100'
      : record.temporalConsistency === 'LOW'
        ? 'border-rose-300/20 bg-rose-400/[0.07] text-rose-100'
        : 'border-amber-300/20 bg-amber-300/[0.07] text-amber-100';
  return (
    <div className="rounded-[1.25rem] border border-white/[0.065] bg-white/[0.025] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[0.62rem] font-bold tracking-[0.16em] text-[#8791b2] uppercase">Frame timeline</p>
          <p className="mt-1 text-[0.72rem] text-[#8d98b9]">
            {record.suspiciousFrames ?? 0} of {record.framesAnalyzed ?? frames.length} sampled frames above the AI threshold
          </p>
        </div>
        <span className={cn('rounded-full border px-2.5 py-1.5 text-[0.6rem] font-bold tracking-[0.1em] uppercase', consistencyTone)}>
          {record.temporalConsistency ?? 'MODERATE'} agreement
        </span>
      </div>
      <div className="relative mt-6 h-32">
        <div className="pointer-events-none absolute inset-x-0 bottom-[65%] z-10 border-t border-dashed border-amber-200/25">
          <span className="absolute -top-2.5 right-0 rounded bg-[#0a0d1b] px-1.5 py-0.5 text-[0.53rem] font-semibold text-amber-100/60">
            65% AI
          </span>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-[35%] border-t border-dashed border-cyan-200/15" />
        <div className="flex h-full items-end gap-2">
          {frames.map((frame) => {
            const height = Math.max(6, frame.aiProbability * 100);
            const fill =
              frame.aiProbability >= 0.65
                ? 'bg-[linear-gradient(180deg,#ff8ed6,#8c7cff)]'
                : frame.aiProbability <= 0.35
                  ? 'bg-[linear-gradient(180deg,#7feaff,#3a9db5)]'
                  : 'bg-[linear-gradient(180deg,#ffd184,#b789ff)]';
            return (
              <div key={frame.index} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                <span className="font-mono text-[0.58rem] text-[#aeb8d7]">{Math.round(frame.aiProbability * 100)}%</span>
                <div
                  className={cn('w-full max-w-[2.6rem] rounded-t-lg rounded-b-sm opacity-85 transition-all duration-500 group-hover:opacity-100', fill)}
                  style={{ height: `${height}%` }}
                />
                <span className="font-mono text-[0.56rem] text-[#6f7a9c]">{frame.timestampSeconds.toFixed(1)}s</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ResultPanel({
  record,
  previewUrl,
  onReplace,
}: {
  record: AnalysisRecord;
  previewUrl: string;
  onReplace: () => void;
}) {
  const isVideo = record.kind === 'video';
  const [showAllDetails, setShowAllDetails] = useState(false);
  const detailEntries = Object.entries(record.details).filter(([key]) => key !== 'SHA-256');
  const shownDetails = showAllDetails ? detailEntries : detailEntries.slice(0, isVideo ? 8 : 6);

  const exportReport = () => {
    downloadText(
      JSON.stringify(record, null, 2),
      `${slugFilename(record.filename)}-threatlens-report.json`,
      'application/json',
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
      className="glass relative overflow-hidden rounded-[2rem] p-5 sm:p-6"
    >
      <div className="pointer-events-none absolute -top-24 -right-20 h-64 w-64 rounded-full bg-violet-600/15 blur-[90px]" aria-hidden="true" />
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <VerdictBadge verdict={record.verdict} />
            <ModeBadge mode={record.mode} kind={isVideo ? 'video' : 'image'} />
          </div>
          <h2 className="mt-4 truncate font-display text-[1.55rem] leading-tight font-semibold tracking-[-0.045em] text-white sm:text-[1.8rem]">
            {record.label}
          </h2>
          <p className="mt-1.5 truncate text-[0.76rem] text-[#8792b4]">
            {record.filename} · {formatBytes(record.size)} · {isVideo ? `${(record.durationSeconds ?? 0).toFixed(1)}s clip` : record.details.Resolution}
          </p>
        </div>
        <Link to={`/report/${record.id}`} className="btn btn-glass btn-sm">
          <span className="btn-label">Permalink</span>
          <ArrowUpRight className="btn-icon btn-arrow h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="relative mt-5 overflow-hidden rounded-[1.35rem] border border-white/[0.08] bg-[#070a16]">
        {isVideo ? (
          previewUrl ? (
            <video src={previewUrl} controls muted playsInline preload="metadata" className="max-h-[20rem] w-full object-contain" />
          ) : record.thumbnail ? (
            <img src={record.thumbnail} alt="" className="max-h-[20rem] w-full object-cover" />
          ) : null
        ) : previewUrl ? (
          <img src={previewUrl} alt={`Analysed media: ${record.filename}`} className="max-h-[24rem] w-full object-contain" />
        ) : record.thumbnail ? (
          <img src={record.thumbnail} alt="" className="max-h-[24rem] w-full object-cover" />
        ) : null}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-[linear-gradient(180deg,transparent,rgba(3,5,14,0.84))] px-4 pt-14 pb-3">
          <span className="rounded-full border border-white/12 bg-black/30 px-2.5 py-1 text-[0.6rem] font-bold tracking-[0.12em] text-white/70 uppercase backdrop-blur-xl">
            {isVideo ? 'Clip preview' : 'Image preview'}
          </span>
          <span className="font-mono text-[0.6rem] text-white/55">{record.id.slice(-8)}</span>
        </div>
      </div>

      <div className="relative mt-5 grid gap-5 rounded-[1.35rem] border border-white/[0.065] bg-white/[0.025] p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
        <ProbabilitySplit aiProbability={record.aiProbability ?? 0.5} realProbability={record.realProbability ?? 0.5} />
        <div className="flex justify-center sm:pl-5 sm:border-l sm:border-white/[0.07]">
          <Gauge
            value={record.confidence ?? 0.5}
            label={record.mode === 'demo' ? 'simulated confidence' : 'leading-class confidence'}
            tone={record.verdict === 'REAL' ? 'cyan' : record.verdict === 'AI_GENERATED' ? 'violet' : 'amber'}
            size={100}
          />
        </div>
      </div>

      <div className="relative mt-4 flex gap-3 rounded-[1.25rem] border border-white/[0.065] bg-white/[0.022] px-4 py-4">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#a99fff]" />
        <div>
          <p className="text-[0.72rem] font-bold tracking-[0.13em] text-[#919bbb] uppercase">What the engine saw</p>
          <p className="mt-2 text-[0.82rem] leading-6 text-[#bcc5e2]">{record.explanation}</p>
        </div>
      </div>

      {isVideo && <div className="relative mt-4"><FrameTimeline record={record} /></div>}

      <div className="relative mt-4 rounded-[1.25rem] border border-white/[0.065] bg-white/[0.022] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[0.62rem] font-bold tracking-[0.16em] text-[#8791b2] uppercase">Signal evidence</p>
          <span className="text-[0.62rem] text-[#7480a1]">Ordered by strength</span>
        </div>
        <div className="mt-4">
          <IndicatorList indicators={record.indicators} />
        </div>
      </div>

      <div className="relative mt-4 grid gap-2 sm:grid-cols-2">
        {shownDetails.map(([key, value]) => (
          <div key={key} className="rounded-xl border border-white/[0.055] bg-white/[0.022] px-3.5 py-2.5">
            <p className="text-[0.58rem] font-bold tracking-[0.12em] text-[#737e9f] uppercase">{key}</p>
            <p className="mt-1 break-words font-mono text-[0.68rem] leading-5 text-[#c8d0ea]">{value}</p>
          </div>
        ))}
      </div>
      {detailEntries.length > (isVideo ? 8 : 6) && (
        <button
          type="button"
          onClick={() => setShowAllDetails((value) => !value)}
          className="relative mt-3 text-[0.72rem] font-semibold text-[#bcb4ff] hover:text-white"
        >
          {showAllDetails ? 'Show fewer details' : `Show all ${detailEntries.length} details`}
        </button>
      )}

      <div className="relative mt-6 flex flex-wrap items-center gap-3">
        <Link to={`/report/${record.id}`} className="btn btn-primary">
          <span className="btn-label">Open full report</span>
          <ArrowUpRight className="btn-icon btn-arrow h-4 w-4" />
        </Link>
        <button type="button" onClick={exportReport} className="btn btn-glass">
          <Download className="h-4 w-4" />
          <span className="btn-label">Export JSON</span>
        </button>
        <button type="button" onClick={onReplace} className="btn btn-ghost">
          <UploadCloud className="h-4 w-4" />
          <span className="btn-label">Try another file</span>
        </button>
      </div>
      <p className="relative mt-4 text-[0.65rem] leading-5 text-[#6f7a9b]">
        {record.mode === 'demo'
          ? 'Demo Mode is on: this result is simulated and is labelled DEMO in your library and exports.'
          : `Engine: ${record.engine}. This is a heuristic signal, not proof of origin.`}
      </p>
    </motion.div>
  );
}

function ScanningPanel({
  kind,
  phase,
  progress,
}: {
  kind: MediaTab;
  phase: string;
  progress: number;
}) {
  const steps = useMemo(
    () =>
      kind === 'video'
        ? ['Decode clip', 'Sample 6 frames', 'Read pixel features', 'Aggregate + explain']
        : ['Validate format', 'Scale canvas', 'Read pixel features', 'Score + explain'],
    [kind],
  );
  const activeStep = Math.min(steps.length - 1, Math.floor((progress / 100) * steps.length));
  return (
    <div className="glass relative flex min-h-[31rem] flex-col items-center justify-center overflow-hidden rounded-[2rem] p-6 text-center sm:p-8">
      <div className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-violet-600/20 blur-[100px]" aria-hidden="true" />
      <div className="relative flex h-28 w-28 items-center justify-center">
        <span className="absolute inset-0 animate-spin rounded-full border border-dashed border-violet-300/35 [animation-duration:9s]" aria-hidden="true" />
        <span className="absolute inset-3 animate-spin rounded-full border-2 border-transparent border-r-cyan-200/70 border-b-cyan-200/30 [animation-duration:2.8s]" aria-hidden="true" />
        <span className="absolute inset-6 rounded-full bg-[radial-gradient(circle_at_35%_28%,rgba(255,255,255,0.65),rgba(124,218,255,0.35)_25%,rgba(85,63,214,0.5)_62%,rgba(5,7,18,0.9))] shadow-[0_0_45px_rgba(111,92,255,0.4)]" aria-hidden="true" />
        {kind === 'video' ? <Film className="relative h-6 w-6 text-white/90" /> : <ScanLine className="relative h-6 w-6 text-white/90" />}
      </div>
      <p className="mt-7 text-[0.64rem] font-bold tracking-[0.18em] text-[#a99fff] uppercase">Signal in progress</p>
      <h2 className="mt-2 font-display text-[1.7rem] font-semibold tracking-[-0.04em] text-white">
        {phase || 'Reading the media'}
      </h2>
      <p className="mt-2 max-w-sm text-[0.81rem] leading-6 text-[#8f9aba]">
        {kind === 'video'
          ? 'Frames are sampled evenly across the clip, read one by one and compared for agreement.'
          : 'The image stays on this device. Pixels are scaled, measured and scored locally.'}
      </p>
      <div className="mt-7 w-full max-w-sm">
        <div className="flex items-center justify-between text-[0.66rem] text-[#8791b2]">
          <span>{Math.round(progress)}%</span>
          <span>{activeStep + 1} of {steps.length}</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
          <motion.div
            className="h-full rounded-full bg-[linear-gradient(90deg,#8b7cff,#54e6ff,#ff8ad6)]"
            animate={{ width: `${Math.max(4, progress)}%` }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
          />
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2 text-left">
          {steps.map((step, index) => (
            <div
              key={step}
              className={cn(
                'flex items-center gap-2 rounded-xl border px-3 py-2 text-[0.67rem] transition-colors',
                index < activeStep
                  ? 'border-emerald-300/15 bg-emerald-300/[0.04] text-emerald-100/75'
                  : index === activeStep
                    ? 'border-white/[0.13] bg-white/[0.06] text-white'
                    : 'border-white/[0.05] bg-white/[0.015] text-[#6e799a]',
              )}
            >
              {index < activeStep ? <Check className="h-3 w-3 shrink-0" /> : <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-60" />}
              {step}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function EmptyResultPanel() {
  const rows: { icon: LucideIcon; label: string }[] = [
    { icon: Sparkles, label: 'A probability split and confidence gauge' },
    { icon: Layers, label: 'The strongest cues behind the reading' },
    { icon: Clock, label: 'Frame-by-frame scores when you upload video' },
  ];
  return (
    <div className="glass relative flex min-h-[31rem] flex-col justify-center overflow-hidden rounded-[2rem] p-6 sm:p-8">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_0%,rgba(125,92,255,0.14),transparent_48%),radial-gradient(ellipse_at_8%_100%,rgba(54,209,235,0.09),transparent_42%)]" aria-hidden="true" />
      <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-[1.35rem] border border-white/[0.1] bg-white/[0.045] text-[#c5beff] shadow-[0_18px_50px_rgba(78,64,200,0.25)]">
        <span className="absolute inset-0 rounded-[1.35rem] bg-violet-500/15 blur-xl" aria-hidden="true" />
        <ScanLine className="relative h-6 w-6" />
      </div>
      <h2 className="relative mt-6 text-center font-display text-[1.6rem] font-semibold tracking-[-0.035em] text-white">
        No analysis yet.
      </h2>
      <p className="relative mx-auto mt-2 max-w-sm text-center text-[0.84rem] leading-6 text-[#909abb]">
        Add an image or a video, then run the detector. The reading, confidence split, cues and
        frame timeline will appear right here.
      </p>
      <div className="relative mx-auto mt-8 w-full max-w-md space-y-2.5">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-3 text-[0.77rem] text-[#b7c0de]">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/[0.05] text-[#b3aaff]">
              <row.icon className="h-3.5 w-3.5" />
            </span>
            {row.label}
          </div>
        ))}
      </div>
      <div className="relative mt-7 flex items-center justify-center gap-2 text-[0.66rem] text-[#7480a1]">
        <LockKeyhole className="h-3.5 w-3.5 text-[#7ee8ff]" />
        Nothing leaves your browser during analysis
      </div>
    </div>
  );
}

export default function Detect() {
  const { addRecord, settings, pendingMedia, setPendingMedia } = useApp();
  const [tab, setTab] = useState<MediaTab>('image');
  const [mode, setMode] = useState<AnalysisMode>(settings.defaultScanMode);
  const [selected, setSelected] = useState<SelectedMedia | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [isDragging, setDragging] = useState(false);
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState('');
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<AnalysisRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const autoRanRef = useRef<string>('');

  const runAnalysis = useCallback(
    async (target: SelectedMedia | null, modeOverride?: AnalysisMode) => {
      if (!target) return;
      const activeMode = modeOverride ?? mode;
      setRunning(true);
      setError(null);
      setResult(null);
      setProgress(6);
      setPhase('Validating media');
      try {
        await wait(140);
        if (target.kind === 'image') {
          setPhase('Reading pixel features');
          setProgress(34);
          await wait(100);
          const record = await analyzeImageFile(target.file, {
            mode: activeMode,
            source: target.source,
          });
          setPhase('Scoring + composing explanation');
          setProgress(92);
          await wait(160);
          addRecord(record);
          setResult(record);
          setProgress(100);
        } else {
          const record = await analyzeVideoFile(target.file, {
            mode: activeMode,
            source: target.source,
            knownDuration: target.knownDuration,
            onProgress: (done, total) => {
              setPhase(`Scoring frame ${done} of ${total}`);
              setProgress(22 + Math.round((done / total) * 64));
            },
          });
          setPhase('Aggregating temporal agreement');
          setProgress(94);
          await wait(160);
          addRecord(record);
          setResult(record);
          setProgress(100);
        }
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'The analysis could not be completed.');
        setProgress(0);
      } finally {
        setRunning(false);
        setPhase('');
      }
    },
    [addRecord, mode],
  );

  // A studio or dashboard sample can hand media straight to the Media Lab.
  useEffect(() => {
    if (!pendingMedia) return;
    const fallbackType = pendingMedia.kind === 'video' ? 'video/webm' : 'image/png';
    const file = new File([pendingMedia.blob], pendingMedia.name, {
      type: pendingMedia.blob.type || fallbackType,
    });
    const next: SelectedMedia = {
      key: uid('pending'),
      file,
      kind: pendingMedia.kind,
      source: pendingMedia.source ?? 'studio',
      autoRun: pendingMedia.autoRun,
      autoMode: settings.defaultScanMode,
      knownDuration: pendingMedia.knownDuration,
    };
    setTab(pendingMedia.kind);
    setMode(settings.defaultScanMode);
    setSelected(next);
    setResult(null);
    setError(null);
    setPendingMedia(null);
  }, [pendingMedia, setPendingMedia, settings.defaultScanMode]);

  useEffect(() => {
    if (!selected) {
      setPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(selected.file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selected]);

  useEffect(() => {
    if (!selected?.autoRun || autoRanRef.current === selected.key) return;
    autoRanRef.current = selected.key;
    void runAnalysis(selected, selected.autoMode ?? mode);
  }, [selected, runAnalysis, mode]);

  const pickFile = (file: File | undefined | null) => {
    if (!file) return;
    const accepts = tab === 'image' ? isAcceptedImage(file) : isAcceptedVideo(file);
    if (!accepts) {
      setError(
        tab === 'image'
          ? `That file is not a supported image. Use ${ACCEPTED_IMAGE_EXTENSIONS.join(', ')}.`
          : `That file is not a supported video. Use ${ACCEPTED_VIDEO_EXTENSIONS.join(', ')}.`,
      );
      return;
    }
    const limit = tab === 'image' ? MEDIA_LIMITS.imageBytes : MEDIA_LIMITS.videoBytes;
    if (file.size > limit) {
      setError(`${tab === 'image' ? 'Images' : 'Videos'} are limited to ${formatBytes(limit)} in this browser.`);
      return;
    }
    setError(null);
    setResult(null);
    setSelected({ key: uid('pick'), file, kind: tab, source: 'upload' });
  };

  const clearSelection = () => {
    if (running) return;
    setSelected(null);
    setResult(null);
    setError(null);
    setProgress(0);
    if (inputRef.current) inputRef.current.value = '';
  };

  const switchTab = (next: MediaTab) => {
    if (next === tab || running) return;
    setTab(next);
    clearSelection();
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (running) return;
    pickFile(event.dataTransfer.files?.[0]);
  };

  const handleDropzoneKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      inputRef.current?.click();
    }
  };

  const acceptString =
    tab === 'image'
      ? [...ACCEPTED_IMAGE_TYPES, ...ACCEPTED_IMAGE_EXTENSIONS].join(',')
      : [...ACCEPTED_VIDEO_TYPES, ...ACCEPTED_VIDEO_EXTENSIONS].join(',');
  const limitLabel = formatBytes(tab === 'image' ? MEDIA_LIMITS.imageBytes : MEDIA_LIMITS.videoBytes);

  return (
    <div className="page-enter">
      <PageHeader
        eyebrow="Detection"
        title={
          <>
            Analyze your media.{' '}
            <span className="text-gradient">See the signal.</span>
          </>
        }
        description="Upload an image or a video. ThreatLens validates it, reads the pixels, maps the evidence and reports a probabilistic reading — locally, in this browser."
        icon={ScanLine}
      >
        <span className="chip">
          <LockKeyhole className="h-3.5 w-3.5 text-[#7feaff]" /> On-device heuristics
        </span>
        <span className="chip">
          <FlaskConical className="h-3.5 w-3.5 text-[#ffd28a]" /> Demo switch inside
        </span>
      </PageHeader>

      <section className="section-pad !pt-10 sm:!pt-12 lg:!pt-14">
        <div className="container-shell">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="segmented" role="tablist" aria-label="Media type">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'image'}
                className="segment"
                data-active={tab === 'image'}
                onClick={() => switchTab('image')}
              >
                <ImageIcon className="h-3.5 w-3.5" /> Image
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'video'}
                className="segment"
                data-active={tab === 'video'}
                onClick={() => switchTab('video')}
              >
                <Film className="h-3.5 w-3.5" /> Video
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[0.67rem] text-[#7d88a9]">
              <span className="chip !py-1.5">
                {tab === 'image' ? 'JPG · PNG · WEBP · GIF' : 'MP4 · WEBM · MOV · OGV'}
              </span>
              <span className="chip !py-1.5">Up to {limitLabel}</span>
              {tab === 'video' && <span className="chip !py-1.5">6 frames · ≤ {MEDIA_LIMITS.videoSeconds}s</span>}
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-[0.92fr_1.08fr] xl:gap-6">
            <div
              onDragOver={(event) => {
                event.preventDefault();
                if (!running) setDragging(true);
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false);
              }}
              onDrop={handleDrop}
              className={cn(
                'glass relative rounded-[2rem] p-5 transition-[border-color,box-shadow] duration-300 sm:p-6',
                isDragging && 'border-cyan-200/40 shadow-[0_0_0_3px_rgba(84,230,255,0.08),0_0_60px_rgba(84,230,255,0.14)]',
              )}
            >
              <input
                ref={inputRef}
                type="file"
                className="sr-only"
                accept={acceptString}
                onChange={(event) => {
                  pickFile(event.target.files?.[0]);
                  event.currentTarget.value = '';
                }}
                tabIndex={-1}
                aria-hidden="true"
              />

              {!selected ? (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => inputRef.current?.click()}
                  onKeyDown={handleDropzoneKey}
                  aria-label={`Drop your ${tab} here or browse files`}
                  className={cn(
                    'group relative flex min-h-[24rem] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[1.6rem] border border-dashed px-5 py-10 text-center transition-all duration-300',
                    isDragging
                      ? 'border-cyan-200/60 bg-cyan-300/[0.06]'
                      : 'border-white/[0.14] bg-white/[0.02] hover:border-white/[0.25] hover:bg-white/[0.035]',
                  )}
                >
                  <div className="surface-grid pointer-events-none absolute inset-0 opacity-20 [mask-image:radial-gradient(circle_at_center,black,transparent_72%)]" aria-hidden="true" />
                  <span className="pointer-events-none absolute top-1/2 left-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-500/10 blur-[70px]" aria-hidden="true" />
                  <span className="glass-soft relative flex h-16 w-16 items-center justify-center rounded-[1.35rem] text-[#c9c2ff] transition-transform duration-500 group-hover:-translate-y-1">
                    <UploadCloud className="h-7 w-7" />
                  </span>
                  <h2 className="relative mt-6 font-display text-[1.35rem] font-semibold tracking-[-0.03em] text-white">
                    {isDragging ? `Release to load this ${tab}` : `Drop your ${tab} here`}
                  </h2>
                  <p className="relative mt-2 max-w-xs text-[0.81rem] leading-6 text-[#8e98ba]">
                    {tab === 'image'
                      ? 'One still frame. PNG, JPG, WEBP or GIF up to 20 MB.'
                      : 'A short clip. Six evenly spaced frames are read for the analysis.'}
                  </p>
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      inputRef.current?.click();
                    }}
                    className="btn btn-glass relative mt-6"
                  >
                    <span className="btn-label">Browse files</span>
                    <ArrowUpRight className="btn-icon btn-arrow h-4 w-4" />
                  </button>
                  <div className="relative mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[0.64rem] text-[#707b9d]">
                    <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3 w-3 text-[#8ae9ff]" /> Never uploaded</span>
                    <span className="inline-flex items-center gap-1.5"><FlaskConical className="h-3 w-3 text-[#ffd08a]" /> Demo mode optional</span>
                  </div>
                </div>
              ) : (
                <div className="relative">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.045] text-[#c1b9ff]">
                        {tab === 'image' ? <ImageIcon className="h-4 w-4" /> : <Film className="h-4 w-4" />}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[0.82rem] font-semibold text-white">{selected.file.name}</p>
                        <p className="mt-0.5 text-[0.66rem] text-[#7f8aac]">
                          {formatBytes(selected.file.size)} · {selected.source === 'studio' ? 'from a local studio' : 'from this device'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={clearSelection}
                      disabled={running}
                      className="btn btn-soft btn-sm"
                    >
                      <UploadCloud className="h-3.5 w-3.5" />
                      <span className="btn-label">Replace</span>
                    </button>
                  </div>

                  <div className="relative mt-4 overflow-hidden rounded-[1.45rem] border border-white/[0.08] bg-[#050711]">
                    {tab === 'image' ? (
                      previewUrl ? (
                        <img
                          src={previewUrl}
                          alt={`Selected image: ${selected.file.name}`}
                          className="mx-auto max-h-[25rem] min-h-[15rem] w-full object-contain"
                        />
                      ) : null
                    ) : previewUrl ? (
                      <video
                        src={previewUrl}
                        controls
                        muted
                        playsInline
                        preload="metadata"
                        className="mx-auto max-h-[25rem] min-h-[15rem] w-full bg-black object-contain"
                      />
                    ) : null}
                    {running && (
                      <>
                        <div className="pointer-events-none absolute inset-0 bg-[#040611]/35" />
                        <div className="animate-scan pointer-events-none absolute inset-x-3 top-0 h-20 rounded-2xl border border-cyan-200/35 bg-[linear-gradient(180deg,rgba(116,236,255,0.18),rgba(116,236,255,0))]" />
                      </>
                    )}
                    <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between gap-3">
                      <span className="rounded-full border border-white/12 bg-black/35 px-2.5 py-1 text-[0.58rem] font-bold tracking-[0.13em] text-white/75 uppercase backdrop-blur-xl">
                        {tab === 'image' ? 'Still frame' : 'Clip preview'}
                      </span>
                      {selected.source === 'studio' && (
                        <span className="rounded-full border border-pink-200/20 bg-black/35 px-2.5 py-1 text-[0.58rem] font-bold tracking-[0.11em] text-pink-50/85 uppercase backdrop-blur-xl">
                          Studio output
                        </span>
                      )}
                    </div>
                  </div>
                  {isDragging && (
                    <div className="absolute inset-0 z-20 flex items-center justify-center rounded-[1.5rem] border border-dashed border-cyan-200/60 bg-[#060814]/85 backdrop-blur-xl">
                      <div className="text-center">
                        <UploadCloud className="mx-auto h-7 w-7 text-cyan-100" />
                        <p className="mt-3 text-sm font-semibold text-white">Drop to replace this media</p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {error && (
                <div role="alert" className="relative mt-4 flex items-start gap-3 rounded-2xl border border-rose-300/20 bg-rose-400/[0.07] px-4 py-3.5 text-[0.8rem] leading-5 text-rose-50/85">
                  <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-200" />
                  <p className="flex-1">{error}</p>
                  <button type="button" onClick={() => setError(null)} aria-label="Dismiss error" className="text-rose-100/60 hover:text-white">
                    ×
                  </button>
                </div>
              )}

              <div className="relative mt-4 rounded-[1.3rem] border border-white/[0.065] bg-white/[0.022] p-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border', mode === 'demo' ? 'border-amber-300/20 bg-amber-300/[0.08] text-amber-100' : 'border-white/[0.08] bg-white/[0.04] text-[#b9c3e2]')}>
                      <FlaskConical className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-[0.8rem] font-semibold text-white">Demo Mode</p>
                      <p className="mt-0.5 text-[0.7rem] leading-5 text-[#8590b1]">
                        {mode === 'demo'
                          ? 'On — scores are simulated for interface testing, never mixed with real output.'
                          : 'Off — reading pixels with the local heuristic engine.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={mode === 'demo'}
                    aria-label="Toggle Demo Mode"
                    disabled={running}
                    onClick={() => setMode(mode === 'demo' ? 'heuristic' : 'demo')}
                    className={cn(
                      'relative h-7 w-12 shrink-0 rounded-full border transition-colors duration-300 disabled:opacity-50',
                      mode === 'demo' ? 'border-amber-200/30 bg-amber-300/30' : 'border-white/[0.1] bg-white/[0.06]',
                    )}
                  >
                    <span
                      className={cn(
                        'absolute top-1/2 h-5 w-5 -translate-y-1/2 rounded-full shadow-lg transition-all duration-300',
                        mode === 'demo' ? 'left-[1.45rem] bg-amber-100' : 'left-[0.2rem] bg-[#aab4d4]',
                      )}
                    />
                  </button>
                </div>
              </div>

              <div className="relative mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void runAnalysis(selected)}
                  disabled={!selected || running}
                  className="btn btn-primary btn-lg"
                >
                  {running ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#080a1a]/30 border-t-[#080a1a]" />
                      <span className="btn-label">Analyzing…</span>
                    </>
                  ) : (
                    <>
                      <ScanLine className="btn-icon h-4 w-4" />
                      <span className="btn-label">{tab === 'image' ? 'Analyze image' : 'Analyze video'}</span>
                      <ArrowUpRight className="btn-icon btn-arrow h-4 w-4" />
                    </>
                  )}
                </button>
                <span className="max-w-[15rem] text-[0.68rem] leading-5 text-[#7e89aa]">
                  {mode === 'demo'
                    ? 'Simulated result — no pixels are analysed.'
                    : running
                      ? phase
                      : 'On-device heuristic. No upload.'}
                </span>
              </div>
              <div className="relative mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[0.66rem] text-[#737e9f]">
                <span className="inline-flex items-center gap-1.5"><LockKeyhole className="h-3 w-3 text-[#7be7ff]" /> Files never leave this browser</span>
                <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3 w-3 text-[#9feebd]" /> {tab === 'image' ? '6 feature families' : '6 frames + temporal agreement'}</span>
              </div>
            </div>

            <div className="min-w-0">
              <AnimatePresence mode="wait">
                {running ? (
                  <motion.div key="scanning" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <ScanningPanel kind={tab} phase={phase} progress={progress} />
                  </motion.div>
                ) : result && selected ? (
                  <ResultPanel key={result.id} record={result} previewUrl={previewUrl} onReplace={clearSelection} />
                ) : (
                  <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <EmptyResultPanel />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-4 rounded-[1.5rem] border border-white/[0.06] bg-white/[0.02] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#a99fff]" />
              <p className="max-w-3xl text-[0.74rem] leading-6 text-[#8590b1]">
                ThreatLens reports <span className="font-semibold text-cyan-100">REAL</span>,{' '}
                <span className="font-semibold text-violet-100">LIKELY AI-GENERATED</span> or{' '}
                <span className="font-semibold text-amber-100">UNCERTAIN</span>. Bands are at 35% and 65%
                synthetic likelihood. The on-device heuristic is a transparent preview, not a trained
                forensic classifier or proof of origin.
              </p>
            </div>
            <Link to="/model" className="btn btn-soft btn-sm shrink-0">
              <span className="btn-label">Model card</span>
              <ArrowUpRight className="btn-icon btn-arrow h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
