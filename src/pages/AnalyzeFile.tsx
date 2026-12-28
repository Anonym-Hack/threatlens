import { motion } from 'motion/react';
import {
  ArrowUpRight,
  Braces,
  Check,
  CircleAlert,
  Clock,
  Copy,
  Download,
  FileArchive,
  FileCode2,
  FileSearch,
  FileText,
  Film,
  Image as ImageIcon,
  Info,
  Layers,
  Link2,
  LockKeyhole,
  ScanLine,
  ShieldCheck,
  UploadCloud,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  IndicatorList,
  ModeBadge,
  PageHeader,
  VerdictBadge,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import {
  analyzeStaticFile,
  analyzeUrlSafety,
  estimateDocumentAiPercentage,
  extensionOf,
  isAcceptedImage,
  isAcceptedVideo,
  isSupportedScreenFile,
  type UrlSafetyResult,
} from '../lib/analysis';
import { MEDIA_LIMITS } from '../lib/constants';
import type { AnalysisRecord } from '../types';
import {
  cn,
  downloadText,
  formatBytes,
  formatDate,
  slugFilename,
  wait,
} from '../lib/utils';

const FILE_LIMIT = MEDIA_LIMITS.fileBytes;

interface FileIconSpec {
  icon: LucideIcon;
  tone: string;
}

function iconForFile(name: string): FileIconSpec {
  const ext = extensionOf(name).replace('.', '');
  if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'tif', 'tiff', 'ico', 'heic', 'avif', 'svg'].includes(ext)) {
    return { icon: ImageIcon, tone: 'border-cyan-200/20 bg-cyan-300/[0.07] text-cyan-100' };
  }
  if (['mp4', 'webm', 'mov', 'm4v', 'avi', 'mkv', 'ogv', 'mpg', 'mpeg', '3gp'].includes(ext)) {
    return { icon: Film, tone: 'border-pink-200/20 bg-pink-300/[0.07] text-pink-100' };
  }
  if (['zip', 'rar', '7z', 'tar', 'gz', 'tgz', 'bz2', 'xz', 'jar', 'apk', 'msix', 'epub'].includes(ext)) {
    return { icon: FileArchive, tone: 'border-amber-200/20 bg-amber-300/[0.07] text-amber-100' };
  }
  if (['js', 'mjs', 'cjs', 'vbs', 'vbe', 'ps1', 'bat', 'cmd', 'hta', 'wsf', 'wsh', 'sh', 'py', 'reg', 'html', 'htm', 'json', 'xml', 'yaml', 'yml', 'css'].includes(ext)) {
    return { icon: FileCode2, tone: 'border-violet-200/20 bg-violet-300/[0.08] text-violet-100' };
  }
  return { icon: FileText, tone: 'border-white/[0.09] bg-white/[0.045] text-[#c5cee9]' };
}

const CHECKLIST = [
  { icon: Braces, label: 'True file signature', copy: 'Opening bytes are compared with the extension you see.' },
  { icon: Layers, label: 'Byte entropy', copy: 'Packed or encrypted payloads stand out in normally compressible files.' },
  { icon: FileSearch, label: 'Strings and embedded URLs', copy: 'Readable text is scanned for links and high-signal tokens.' },
  { icon: ShieldCheck, label: 'Risk rules', copy: 'Double extensions, macros, scripts and executable containers are flagged.' },
];

function FileResult({
  record,
  canSendToMediaLab,
  onSendToMediaLab,
}: {
  record: AnalysisRecord;
  canSendToMediaLab: boolean;
  onSendToMediaLab: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const details = Object.entries(record.details);
  const hash = record.sha256 ?? record.details['SHA-256'] ?? '';
  const exportReport = () => {
    downloadText(
      JSON.stringify(record, null, 2),
      `${slugFilename(record.filename)}-threatlens-file-screen.json`,
      'application/json',
    );
  };
  const copyHash = async () => {
    if (!hash) return;
    try {
      await navigator.clipboard.writeText(hash);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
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
            <ModeBadge mode="heuristic" kind="file" />
          </div>
          <h2 className="mt-4 font-display text-[1.55rem] leading-tight font-semibold tracking-[-0.045em] text-white sm:text-[1.8rem]">
            {record.label}
          </h2>
          <p className="mt-1.5 truncate text-[0.76rem] text-[#8792b4]">
            {record.filename} · {formatBytes(record.size)} · {formatDate(record.createdAt)}
          </p>
        </div>
        <Link to={`/report/${record.id}`} className="btn btn-glass btn-sm">
          <span className="btn-label">Permalink</span>
          <ArrowUpRight className="btn-icon btn-arrow h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="relative mt-5 flex gap-3 rounded-[1.25rem] border border-white/[0.065] bg-white/[0.025] px-4 py-4">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#a99fff]" />
        <div>
          <p className="text-[0.72rem] font-bold tracking-[0.13em] text-[#919bbb] uppercase">What the screen found</p>
          <p className="mt-2 text-[0.82rem] leading-6 text-[#bcc5e2]">{record.explanation}</p>
        </div>
      </div>

      <div className="relative mt-4 rounded-[1.25rem] border border-white/[0.065] bg-white/[0.022] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[0.62rem] font-bold tracking-[0.16em] text-[#8791b2] uppercase">Static indicators</p>
          <span className="text-[0.62rem] text-[#7480a1]">{record.indicators.length} checks</span>
        </div>
        <div className="mt-4">
          <IndicatorList indicators={record.indicators} />
        </div>
      </div>

      {hash && (
        <div className="relative mt-4 rounded-[1.25rem] border border-white/[0.065] bg-white/[0.022] p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[0.62rem] font-bold tracking-[0.16em] text-[#8791b2] uppercase">SHA-256 fingerprint</p>
            <button type="button" onClick={copyHash} className="inline-flex items-center gap-1.5 text-[0.68rem] font-semibold text-[#bdb6ff] hover:text-white">
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy hash'}
            </button>
          </div>
          <p className="mt-2.5 font-mono text-[0.66rem] leading-5 break-all text-[#aab7dd]">{hash}</p>
        </div>
      )}

      <div className="relative mt-4 grid gap-2 sm:grid-cols-2">
        {details.map(([key, value]) => (
          <div key={key} className="rounded-xl border border-white/[0.055] bg-white/[0.022] px-3.5 py-2.5">
            <p className="text-[0.58rem] font-bold tracking-[0.12em] text-[#737e9f] uppercase">{key}</p>
            <p className="mt-1 font-mono text-[0.67rem] leading-5 break-words text-[#c8d0ea]">{value}</p>
          </div>
        ))}
      </div>

      <div className="relative mt-6 flex flex-wrap items-center gap-3">
        {canSendToMediaLab && (
          <button type="button" onClick={onSendToMediaLab} className="btn btn-primary">
            <ScanLine className="btn-icon h-4 w-4" />
            <span className="btn-label">Check in Media Lab</span>
            <ArrowUpRight className="btn-icon btn-arrow h-4 w-4" />
          </button>
        )}
        <button type="button" onClick={exportReport} className="btn btn-glass">
          <Download className="h-4 w-4" />
          <span className="btn-label">Export JSON</span>
        </button>
      </div>
      <p className="relative mt-4 text-[0.65rem] leading-5 text-[#6f7a9b]">
        {record.engine}. Static checks only — the file was never opened, executed or uploaded.
      </p>
    </motion.div>
  );
}

export default function AnalyzeFile() {
  const { addRecord, setPendingMedia } = useApp();
  const navigate = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState('');
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<AnalysisRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [urlResult, setUrlResult] = useState<UrlSafetyResult | null>(null);
  const [docAiPct, setDocAiPct] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setResult(null);
    setError(null);
  }, [file]);

  const pickFile = (next: File | undefined | null) => {
    if (!next) return;
    if (!isSupportedScreenFile(next.name)) {
      setError(`.${extensionOf(next.name).replace('.', '') || 'unknown'} is not in the supported static-screening set.`);
      return;
    }
    if (next.size === 0) {
      setError('This file is empty.');
      return;
    }
    if (next.size > FILE_LIMIT) {
      setError(`Files are limited to ${formatBytes(FILE_LIMIT)} for local screening.`);
      return;
    }
    setError(null);
    setResult(null);
    setFile(next);
  };

  const runScreen = async () => {
    if (!file || running) return;
    setRunning(true);
    setError(null);
    setResult(null);
    setProgress(8);
    setPhase('Fingerprinting with SHA-256');
    try {
      await wait(150);
      setProgress(34);
      setPhase('Checking signature, entropy and strings');
      const record = await analyzeStaticFile(file);
      setProgress(88);
      setPhase('Weighing static risk signals');
      await wait(200);
      addRecord(record);
      setResult(record);
      const ext = extensionOf(file.name);
      if (['pdf', 'docx', 'doc', 'txt', 'md'].includes(ext)) {
        const text = await file.text().catch(() => '');
        setDocAiPct(estimateDocumentAiPercentage(text));
      } else {
        setDocAiPct(null);
      }
      setProgress(100);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The file could not be screened.');
      setProgress(0);
    } finally {
      setRunning(false);
      setPhase('');
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (!running) pickFile(event.dataTransfer.files?.[0]);
  };

  const handleKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      inputRef.current?.click();
    }
  };

  const sendToMediaLab = () => {
    if (!file) return;
    const mediaKind = isAcceptedImage(file) ? 'image' : isAcceptedVideo(file) ? 'video' : null;
    if (!mediaKind) return;
    setPendingMedia({ kind: mediaKind, name: file.name, blob: file, autoRun: false, source: 'upload' });
    navigate('/detect');
  };

  const canSendToMediaLab = Boolean(file && (isAcceptedImage(file) || isAcceptedVideo(file)));
  const fileIcon = file ? iconForFile(file.name) : null;

  return (
    <div className="page-enter">
      <PageHeader
        eyebrow="Static file analysis"
        title={
          <>
            Screen the file.{' '}
            <span className="text-gradient">Never execute it.</span>
          </>
        }
        description="Upload a supported file for a local security triage — SHA-256 fingerprinting, true file identification, byte entropy, readable strings and structural risk rules. Nothing runs except the checks."
        icon={FileSearch}
      >
        <span className="chip">
          <LockKeyhole className="h-3.5 w-3.5 text-[#7feaff]" /> Nothing executed
        </span>
        <span className="chip">
          <ShieldCheck className="h-3.5 w-3.5 text-[#8cebb7]" /> Up to {formatBytes(FILE_LIMIT)}
        </span>
      </PageHeader>

      <section className="section-pad !pt-10 sm:!pt-12 lg:!pt-14">
        <div className="container-shell">
          <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr] xl:gap-6">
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
                dragging && 'border-cyan-200/40 shadow-[0_0_0_3px_rgba(84,230,255,0.08),0_0_60px_rgba(84,230,255,0.14)]',
              )}
            >
              <input
                ref={inputRef}
                type="file"
                className="sr-only"
                onChange={(event) => {
                  pickFile(event.target.files?.[0]);
                  event.currentTarget.value = '';
                }}
                tabIndex={-1}
                aria-hidden="true"
              />

              {!file ? (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => inputRef.current?.click()}
                  onKeyDown={handleKey}
                  className={cn(
                    'group relative flex min-h-[23rem] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[1.6rem] border border-dashed px-5 py-10 text-center transition-all duration-300',
                    dragging
                      ? 'border-cyan-200/60 bg-cyan-300/[0.06]'
                      : 'border-white/[0.14] bg-white/[0.02] hover:border-white/[0.25] hover:bg-white/[0.035]',
                  )}
                >
                  <div className="surface-grid pointer-events-none absolute inset-0 opacity-20 [mask-image:radial-gradient(circle_at_center,black,transparent_72%)]" aria-hidden="true" />
                  <span className="pointer-events-none absolute top-1/2 left-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-400/10 blur-[70px]" aria-hidden="true" />
                  <span className="glass-soft relative flex h-16 w-16 items-center justify-center rounded-[1.35rem] text-[#ffd38f] transition-transform duration-500 group-hover:-translate-y-1">
                    <FileSearch className="h-7 w-7" />
                  </span>
                  <h2 className="relative mt-6 font-display text-[1.35rem] font-semibold tracking-[-0.03em] text-white">
                    {dragging ? 'Release to screen this file' : 'Drop a file here, or click to browse'}
                  </h2>
                  <p className="relative mt-2 max-w-xs text-[0.81rem] leading-6 text-[#8e98ba]">
                    Documents, executables, archives, images, video and audio — up to {formatBytes(FILE_LIMIT)}.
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
                  <p className="relative mt-5 text-[0.64rem] text-[#707b9d]">
                    Static checks only · no sandbox detonation · no upload
                  </p>
                </div>
              ) : (
                <div className="relative">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-[0.95rem] border', fileIcon?.tone)}>
                        {fileIcon && <fileIcon.icon className="h-5 w-5" />}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[0.86rem] font-semibold text-white">{file.name}</p>
                        <p className="mt-0.5 text-[0.67rem] text-[#7f8aac]">
                          {formatBytes(file.size)} · {extensionOf(file.name).replace('.', '').toUpperCase()} · stays on this device
                        </p>
                      </div>
                    </div>
                    <button type="button" onClick={() => setFile(null)} disabled={running} className="btn btn-soft btn-sm">
                      <UploadCloud className="h-3.5 w-3.5" />
                      <span className="btn-label">Replace</span>
                    </button>
                  </div>

                  <div className="mt-5 rounded-[1.4rem] border border-white/[0.065] bg-[#070a16]/55 p-4">
                    <p className="text-[0.62rem] font-bold tracking-[0.16em] text-[#8590b1] uppercase">What will be checked</p>
                    <div className="mt-4 grid gap-3">
                      {CHECKLIST.map((item) => (
                        <div key={item.label} className="flex gap-3">
                          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.04] text-[#b9b0ff]">
                            <item.icon className="h-3.5 w-3.5" />
                          </span>
                          <div>
                            <p className="text-[0.77rem] font-semibold text-[#e8ebfb]">{item.label}</p>
                            <p className="mt-0.5 text-[0.7rem] leading-5 text-[#8590b1]">{item.copy}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {error && (
                <div role="alert" className="relative mt-4 flex items-start gap-3 rounded-2xl border border-rose-300/20 bg-rose-400/[0.07] px-4 py-3.5 text-[0.8rem] leading-5 text-rose-50/85">
                  <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-200" />
                  <p className="flex-1">{error}</p>
                  <button type="button" onClick={() => setError(null)} aria-label="Dismiss error" className="text-rose-100/60 hover:text-white">×</button>
                </div>
              )}

              {running && (
                <div className="relative mt-4 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4">
                  <div className="flex items-center justify-between text-[0.7rem] text-[#b7c1df]">
                    <span className="inline-flex items-center gap-2">
                      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-violet-200/30 border-t-violet-100" />
                      {phase}
                    </span>
                    <span className="font-mono text-[0.64rem] text-[#8590b1]">{Math.round(progress)}%</span>
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <motion.div
                      className="h-full rounded-full bg-[linear-gradient(90deg,#8b7cff,#54e6ff,#ffd38f)]"
                      animate={{ width: `${Math.max(4, progress)}%` }}
                      transition={{ duration: 0.35 }}
                    />
                  </div>
                </div>
              )}

              <div className="relative mt-4 flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => void runScreen()} disabled={!file || running} className="btn btn-primary btn-lg">
                  {running ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#080a1a]/30 border-t-[#080a1a]" />
                      <span className="btn-label">Screening…</span>
                    </>
                  ) : (
                    <>
                      <FileSearch className="btn-icon h-4 w-4" />
                      <span className="btn-label">Screen this file</span>
                      <ArrowUpRight className="btn-icon btn-arrow h-4 w-4" />
                    </>
                  )}
                </button>
                <span className="text-[0.68rem] leading-5 text-[#7e89aa]">
                  File size limit: {formatBytes(FILE_LIMIT)}
                </span>
              </div>
              <p className="relative mt-4 text-[0.66rem] leading-5 text-[#737e9f]">
                ThreatLens never labels a file “100% safe”. It reports the evidence found and honest
                limits — this is triage, not an antivirus engine.
              </p>
            </div>

            <div className="min-w-0">
              {result ? (
                <FileResult
                  key={result.id}
                  record={result}
                  canSendToMediaLab={canSendToMediaLab}
                  onSendToMediaLab={sendToMediaLab}
                />
              ) : (
                <div className="glass relative flex min-h-[31rem] flex-col justify-center overflow-hidden rounded-[2rem] p-6 sm:p-8">
                  <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_0%,rgba(255,180,90,0.1),transparent_48%),radial-gradient(ellipse_at_8%_100%,rgba(125,92,255,0.12),transparent_42%)]" aria-hidden="true" />
                  <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-[1.35rem] border border-white/[0.1] bg-white/[0.045] text-[#ffd38f] shadow-[0_18px_50px_rgba(136,88,30,0.2)]">
                    <span className="absolute inset-0 rounded-[1.35rem] bg-amber-400/10 blur-xl" aria-hidden="true" />
                    <FileSearch className="relative h-6 w-6" />
                  </div>
                  <h2 className="relative mt-6 text-center font-display text-[1.6rem] font-semibold tracking-[-0.035em] text-white">
                    No findings yet.
                  </h2>
                  <p className="relative mx-auto mt-2 max-w-sm text-center text-[0.84rem] leading-6 text-[#909abb]">
                    Pick a file on the left. We will fingerprint it, inspect its structure and show
                    what — if anything — looks worth a closer look.
                  </p>
                  <div className="relative mx-auto mt-8 w-full max-w-md space-y-2.5">
                    {[
                      { icon: Clock, label: 'A SHA-256 identity you can copy and compare' },
                      { icon: Layers, label: 'Signature, entropy and size in plain terms' },
                      { icon: ShieldCheck, label: 'Only the rules that actually fired' },
                    ].map((row) => (
                      <div key={row.label} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-3 text-[0.77rem] text-[#b7c0de]">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/[0.05] text-[#ffd38f]">
                          <row.icon className="h-3.5 w-3.5" />
                        </span>
                        {row.label}
                      </div>
                    ))}
                  </div>
                  <div className="relative mt-7 flex items-center justify-center gap-2 text-[0.66rem] text-[#7480a1]">
                    <LockKeyhole className="h-3.5 w-3.5 text-[#7ee8ff]" />
                    Static checks, local only, never executed
                  </div>
                </div>
              )}
            </div>
          </div>

          {docAiPct !== null && result && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-[1.5rem] border border-[#9e94ff]/25 bg-[#9e94ff]/[0.08] p-4 sm:p-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#c9c2ff]">
                  Document AI-Text Heuristic
                </p>
                <p className="mt-1 text-sm text-white/80">
                  Estimated AI-generated text likelihood for <span className="font-semibold text-white">{result.filename}</span>
                </p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-white">{docAiPct}%</p>
                <p className="text-[0.7rem] text-white/55">On-device burstiness &amp; lexical check</p>
              </div>
            </div>
          )}

          <div className="mb-6 rounded-[1.5rem] border border-white/[0.08] bg-white/[0.03] p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <Link2 className="h-4 w-4 text-[#c9c2ff]" />
              <span>Link / URL Safety Checker</span>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="Paste a URL to check (e.g. https://example.com/login)"
                className="flex-1 rounded-full border border-white/12 bg-black/30 px-4 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-[#9e94ff]/60 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (urlInput.trim()) setUrlResult(analyzeUrlSafety(urlInput));
                }}
                className="btn btn-primary btn-sm shrink-0"
              >
                Check Link
              </button>
            </div>
            {urlResult && (
              <div className="mt-4 rounded-xl border border-white/10 bg-black/25 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="truncate text-xs font-mono text-white/80">{urlResult.url}</span>
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                      urlResult.verdict === 'SAFE'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : urlResult.verdict === 'SUSPICIOUS'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-rose-500/20 text-rose-300'
                    )}
                  >
                    {urlResult.verdict} · Risk {urlResult.riskScore}/100
                  </span>
                </div>
                <ul className="mt-2.5 space-y-1 text-xs text-white/65">
                  {urlResult.reasons.map((r) => (
                    <li key={r}>• {r}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-col gap-4 rounded-[1.5rem] border border-white/[0.06] bg-white/[0.02] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#ffd38f]" />
              <p className="max-w-3xl text-[0.74rem] leading-6 text-[#8590b1]">
                Static screening can miss novel, obfuscated or logic-level threats. A “No known threat”
                result means the rules that ran found nothing suspicious — not that the file is safe.
                Treat binaries and scripts from unknown sources with care.
              </p>
            </div>
            <Link to="/technology" className="btn btn-soft btn-sm shrink-0">
              <span className="btn-label">How screening works</span>
              <ArrowUpRight className="btn-icon btn-arrow h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
