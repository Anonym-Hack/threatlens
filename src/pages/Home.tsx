import { AnimatePresence, motion, useScroll, useTransform } from 'motion/react';
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Braces,
  Check,
  CircleGauge,
  Cpu,
  Eye,
  FileSearch,
  FileText,
  Film,
  Fingerprint,
  Focus,
  History,
  Layers,
  LockKeyhole,
  Minus,
  Play,
  Plus,
  Radar,
  ScanLine,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TriangleAlert,
  UploadCloud,
  type LucideIcon,
} from 'lucide-react';
import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Link } from 'react-router-dom';
import { Reveal, Stagger, staggerItem } from '../components/Reveal';
import {
  Gauge,
  IndicatorList,
  ModeBadge,
  ProbabilitySplit,
  SectionHeading,
  VerdictBadge,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { generateConceptCanvas } from '../lib/generators';
import type { Indicator } from '../types';
import { cn } from '../lib/utils';

const HeroScene = lazy(() => import('../components/HeroScene'));

class SceneBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    if (import.meta.env.DEV) console.warn('WebGL scene failed; using the CSS orb fallback.', error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

const MARQUEE_ITEMS: { icon: LucideIcon; label: string; tone: string }[] = [
  { icon: LockKeyhole, label: 'On-device analysis', tone: 'text-cyan-200' },
  { icon: Fingerprint, label: 'SHA-256 file identity', tone: 'text-violet-200' },
  { icon: Layers, label: 'Six-frame video sampling', tone: 'text-pink-200' },
  { icon: Eye, label: 'Evidence you can inspect', tone: 'text-cyan-200' },
  { icon: Radar, label: 'No media uploads', tone: 'text-lime-200' },
  { icon: FileSearch, label: 'Static file triage', tone: 'text-amber-200' },
];

const STEPS: {
  icon: LucideIcon;
  index: string;
  title: string;
  copy: string;
  footer: string;
}[] = [
  {
    icon: UploadCloud,
    index: '01',
    title: 'Drop it in',
    copy: 'Pick an image, a video or a file. ThreatLens checks format, size and duration before anything runs. Nothing leaves your browser.',
    footer: 'Validate first',
  },
  {
    icon: SlidersHorizontal,
    index: '02',
    title: 'Read the pixels',
    copy: 'Frames are scaled and measured for Laplacian detail, tonal entropy, noise uniformity, colour complexity and channel correlation.',
    footer: 'Pixel forensics',
  },
  {
    icon: Radar,
    index: '03',
    title: 'Map the signal',
    copy: 'Each cue nudges one synthetic-likelihood score. Videos are sampled at six points and checked for frame-to-frame agreement.',
    footer: 'Probabilistic bands',
  },
  {
    icon: FileText,
    index: '04',
    title: 'Show the evidence',
    copy: 'Get a plain-language explanation, the cues behind it, a visual probability split and a report you can reopen or export.',
    footer: 'Never a black box',
  },
];

const PREVIEW_INDICATORS: Indicator[] = [
  {
    label: 'Very smooth micro-texture',
    detail: 'Low residual energy across the frame — common in upscaled or rendered media.',
    direction: 'ai',
    strength: 0.84,
  },
  {
    label: 'Uniform local noise floor',
    detail: 'Residual energy varies little across the eight-by-eight region map.',
    direction: 'ai',
    strength: 0.66,
  },
  {
    label: 'Depth-varying texture',
    detail: 'Some regions carry noticeably more fine detail than others.',
    direction: 'real',
    strength: 0.42,
  },
];

const STATUS_ROWS = [
  { label: 'Pixel texture, noise & entropy heuristics', status: 'Live', tone: 'live' },
  { label: 'Six-frame sampling + temporal agreement', status: 'Live', tone: 'live' },
  { label: 'Static file screen, SHA-256 & signatures', status: 'Live', tone: 'live' },
  { label: 'Local image & motion concept studios', status: 'Live', tone: 'live' },
  { label: 'Trained CNN / ViT benchmark', status: 'Next', tone: 'next' },
];

const FAQ_ITEMS = [
  {
    question: 'Can ThreatLens tell me with certainty whether media is AI-generated?',
    answer:
      'No, and it never claims to. The on-device engine blends texture, noise, entropy, colour and temporal cues into a probabilistic synthetic-likelihood score. It can be wrong — especially after compression, resizing, screenshots or heavy editing. Use it as one piece of evidence, not a verdict.',
  },
  {
    question: 'What does UNCERTAIN mean?',
    answer:
      'The estimate landed between the real band (at or below 35%) and the synthetic band (at or above 65%). ThreatLens reports UNCERTAIN rather than forcing a side, because a forced answer would be less honest than the probability itself.',
  },
  {
    question: 'How does video analysis differ from image analysis?',
    answer:
      'A video is sampled at six evenly spaced points across its timeline. Each frame gets its own score, then the mean sets the video-level reading. The spread between frame scores becomes the temporal-agreement reading, so a clip with mixed signals is surfaced instead of hidden.',
  },
  {
    question: 'Why do compression, resizing and screenshots matter?',
    answer:
      'They remove or alter exactly the fine detail these signals depend on. Re-compression smooths texture, resizing destroys high-frequency variation and screenshots re-encode the frame. That is why every result is framed as probabilistic evidence and why robustness has to be measured, not assumed.',
  },
  {
    question: 'Is my media stored or uploaded?',
    answer:
      'No. Files are read and analysed inside this browser tab using Canvas, Web Crypto and local rules. The report is saved to this browser’s localStorage with a small thumbnail so you can reopen it. You can delete individual records or clear the library at any time.',
  },
  {
    question: 'What is Demo Mode?',
    answer:
      'A clearly labelled switch on the Media Lab that returns simulated scores for interface testing. Demo results carry a DEMO badge in tables, reports and exports and are never mixed with heuristic output.',
  },
  {
    question: 'Do I need Base44, API keys or a backend?',
    answer:
      'No. This version is a standalone React + Vite application. Three.js powers the hero scene, Motion drives the interface animations and Lenis handles smooth scrolling. Everything runs from static files.',
  },
];

function HeroStage() {
  const { settings } = useApp();

  if (!settings.motionEffects) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <div className="orb-fallback" aria-hidden="true" />
        <span className="absolute bottom-7 rounded-full border border-white/10 bg-black/25 px-3 py-1.5 text-[0.65rem] font-semibold tracking-[0.08em] text-[#a9b3d5] backdrop-blur-md">
          Motion effects paused in Settings
        </span>
      </div>
    );
  }

  return (
    <SceneBoundary
      fallback={
        <div className="flex h-full w-full items-center justify-center">
          <div className="orb-fallback" aria-hidden="true" />
        </div>
      }
    >
      <Suspense
        fallback={
          <div className="flex h-full w-full items-center justify-center">
            <div className="orb-fallback animate-pulse-soft" aria-hidden="true" />
          </div>
        }
      >
        <HeroScene />
      </Suspense>
    </SceneBoundary>
  );
}

function Hero() {
  const { settings } = useApp();
  const motionOn = settings.motionEffects;
  const spring = { duration: 0.85, ease: [0.16, 1, 0.3, 1] as const };

  return (
    <section className="relative overflow-hidden pt-28 pb-14 sm:pt-32 lg:min-h-[calc(100vh-0px)] lg:pt-36 lg:pb-20">
      <div className="surface-grid mask-fade-bottom pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
      <div
        className="pointer-events-none absolute top-0 left-[4%] h-[34rem] w-[34rem] rounded-full bg-violet-600/20 blur-[130px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute top-[10%] right-[10%] h-[28rem] w-[28rem] rounded-full bg-cyan-400/10 blur-[120px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute top-[28%] left-[45%] h-64 w-64 rounded-full bg-fuchsia-500/10 blur-[100px]"
        aria-hidden="true"
      />

      <div className="container-shell relative grid items-center gap-12 lg:grid-cols-[minmax(0,1.03fr)_minmax(0,0.97fr)] lg:gap-6 xl:gap-10">
        <div className="relative z-10">
          <motion.div
            initial={motionOn ? { opacity: 0, y: 14 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...spring, delay: 0.05 }}
            className="inline-flex items-center gap-2.5 rounded-full border border-white/[0.1] bg-white/[0.045] px-3.5 py-2 text-[0.67rem] font-semibold tracking-[0.04em] text-[#cbd2ea] shadow-[inset_0_1px_0_rgba(255,255,255,0.09)] backdrop-blur-xl sm:text-[0.71rem]"
          >
            <span className="relative flex h-5 w-5 items-center justify-center rounded-full bg-violet-400/15 text-violet-200">
              <Sparkles className="h-3 w-3" />
            </span>
            AI media authenticity · digital forensics · threat screening
          </motion.div>

          <h1 className="mt-6 font-display text-[2.7rem] leading-[0.98] font-semibold tracking-[-0.055em] text-white sm:text-[3.7rem] lg:text-[3.65rem] xl:text-[4.55rem]">
            <motion.span
              className="block"
              initial={motionOn ? { opacity: 0, y: 30, filter: 'blur(10px)' } : false}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ ...spring, delay: 0.1 }}
            >
              Investigate
            </motion.span>
            <motion.span
              className="block"
              initial={motionOn ? { opacity: 0, y: 30, filter: 'blur(10px)' } : false}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ ...spring, delay: 0.17 }}
            >
              Digital Media.
            </motion.span>
            <motion.span
              className="text-gradient block pb-1"
              initial={motionOn ? { opacity: 0, y: 30, filter: 'blur(10px)' } : false}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ ...spring, delay: 0.24 }}
            >
              Detect Potential
            </motion.span>
            <motion.span
              className="text-gradient block pb-1"
              initial={motionOn ? { opacity: 0, y: 30, filter: 'blur(10px)' } : false}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ ...spring, delay: 0.31 }}
            >
              Threats.
            </motion.span>
          </h1>

          <motion.p
            className="mt-6 max-w-[35rem] text-[0.98rem] leading-7 text-[#a2accb] sm:text-[1.06rem] sm:leading-8"
            initial={motionOn ? { opacity: 0, y: 18 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...spring, delay: 0.38 }}
          >
            ThreatLens reads the evidence inside images, video and files — texture, noise,
            structure and temporal agreement — and turns it into a clear, inspectable signal.
            All of it happens on your device.
          </motion.p>

          <motion.div
            className="mt-8 flex flex-wrap items-center gap-3 sm:gap-4"
            initial={motionOn ? { opacity: 0, y: 18 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...spring, delay: 0.45 }}
          >
            <Link to="/detect" className="btn btn-primary btn-lg">
              <ScanLine className="btn-icon h-[1.05rem] w-[1.05rem]" />
              <span className="btn-label">Start analysis</span>
              <ArrowRight className="btn-icon btn-arrow h-4 w-4" />
            </Link>
            <Link to="/technology" className="btn btn-glass btn-lg">
              <span className="btn-label">Explore capabilities</span>
              <ArrowDownRight className="btn-icon btn-arrow h-4 w-4" />
            </Link>
          </motion.div>

          <motion.div
            className="mt-10 grid max-w-[33rem] grid-cols-3 gap-0"
            initial={motionOn ? { opacity: 0, y: 18 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...spring, delay: 0.53 }}
          >
            {[
              { value: '00', label: 'files uploaded' },
              { value: '06', label: 'frames per video' },
              { value: '100%', label: 'in-browser' },
            ].map((item, index) => (
              <div
                key={item.label}
                className={cn(
                  'px-3 first:pl-0 sm:px-5',
                  index > 0 && 'border-l border-white/[0.09]',
                )}
              >
                <p className="font-display text-2xl font-semibold tracking-[-0.05em] text-white sm:text-[1.75rem]">
                  {item.value}
                </p>
                <p className="mt-1 text-[0.68rem] leading-4 font-medium text-[#7f89ab] sm:text-[0.72rem]">
                  {item.label}
                </p>
              </div>
            ))}
          </motion.div>

          <motion.p
            className="mt-7 max-w-[35rem] text-[0.7rem] leading-5 text-[#6f799a]"
            initial={motionOn ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.7, delay: 0.6 }}
          >
            Reports <span className="font-semibold text-[#b7c2e2]">REAL</span>,{' '}
            <span className="font-semibold text-[#c8bcff]">LIKELY AI-GENERATED</span> or{' '}
            <span className="font-semibold text-[#ffd796]">UNCERTAIN</span> — evidence-based
            findings, never a guarantee.
          </motion.p>
        </div>

        <motion.div
          className="relative"
          initial={motionOn ? { opacity: 0, scale: 0.94, y: 24 } : false}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 1.05, delay: 0.28, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="relative mx-auto h-[25rem] w-full max-w-[37rem] sm:h-[32rem] lg:h-[36.5rem] lg:max-w-none">
            <div
              className="absolute inset-[5%] rounded-full bg-[radial-gradient(circle,rgba(112,86,255,0.26),rgba(40,170,255,0.08)_46%,transparent_70%)] blur-2xl"
              aria-hidden="true"
            />
            <div
              className="absolute inset-x-[6%] top-[9%] bottom-[8%] overflow-hidden rounded-[2.2rem] border border-white/[0.075] bg-[radial-gradient(circle_at_50%_42%,rgba(93,79,230,0.15),rgba(6,8,20,0.2)_48%,rgba(6,8,20,0.06))] shadow-[inset_0_1px_0_rgba(255,255,255,0.075),0_40px_100px_rgba(0,0,0,0.35)] backdrop-blur-[2px]"
              aria-hidden="true"
            >
              <div className="surface-grid absolute inset-0 opacity-25" />
              <div className="absolute inset-x-8 top-8 flex items-center justify-between">
                <span className="flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#060812]/55 px-3 py-1.5 text-[0.6rem] font-bold tracking-[0.17em] text-[#c4cbed] uppercase backdrop-blur-xl">
                  <span className="status-dot" /> Signal core
                </span>
                <span className="hidden rounded-full border border-white/[0.08] bg-[#060812]/55 px-3 py-1.5 text-[0.6rem] font-bold tracking-[0.14em] text-[#8e98bb] uppercase backdrop-blur-xl sm:inline-flex">
                  WebGL · real-time
                </span>
              </div>
              <div className="absolute inset-x-8 bottom-8 flex items-end justify-between gap-3">
                <div className="rounded-2xl border border-white/[0.08] bg-[#060812]/55 px-3.5 py-3 backdrop-blur-xl">
                  <p className="text-[0.58rem] font-bold tracking-[0.16em] text-[#7f89ad] uppercase">Reading now</p>
                  <div className="mt-2 flex items-center gap-3 text-[0.7rem] font-medium text-[#bfc8e8]">
                    <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-violet-300" /> Texture</span>
                    <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-cyan-300" /> Noise floor</span>
                    <span className="hidden items-center gap-1.5 sm:flex"><span className="h-1.5 w-1.5 rounded-full bg-pink-300" /> Colour</span>
                  </div>
                </div>
                <div className="hidden rounded-2xl border border-white/[0.08] bg-[#060812]/55 px-3.5 py-3 text-right backdrop-blur-xl sm:block">
                  <p className="text-[0.58rem] font-bold tracking-[0.16em] text-[#7f89ad] uppercase">Pipeline</p>
                  <p className="mt-1.5 text-[0.72rem] font-semibold text-[#d2d8f1]">3 rotating lenses</p>
                </div>
              </div>
            </div>

            <div className="absolute inset-0">
              <HeroStage />
            </div>

            <span className="pointer-events-none absolute top-[8%] left-[5%] h-4 w-4 border-t border-l border-white/25" aria-hidden="true" />
            <span className="pointer-events-none absolute top-[8%] right-[5%] h-4 w-4 border-t border-r border-white/25" aria-hidden="true" />
            <span className="pointer-events-none absolute bottom-[7%] left-[5%] h-4 w-4 border-b border-l border-white/25" aria-hidden="true" />
            <span className="pointer-events-none absolute right-[5%] bottom-[7%] h-4 w-4 border-r border-b border-white/25" aria-hidden="true" />
          </div>
        </motion.div>
      </div>

      <motion.div
        className="container-shell relative mt-10 hidden items-center gap-3 text-[0.65rem] font-semibold tracking-[0.16em] text-[#687293] uppercase lg:flex"
        initial={motionOn ? { opacity: 0 } : false}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.9, duration: 0.7 }}
      >
        <span className="flex h-7 w-4 items-start justify-center rounded-full border border-white/15 pt-1.5">
          <span className="h-1.5 w-1 rounded-full bg-[#9a91ff]" />
        </span>
        Scroll to inspect the pipeline
      </motion.div>
    </section>
  );
}

function SignalMarquee() {
  const sequence = [...MARQUEE_ITEMS, ...MARQUEE_ITEMS];
  return (
    <section aria-label="ThreatLens principles" className="relative overflow-hidden border-y border-white/[0.06] bg-white/[0.018] py-4">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r from-[#06070f] to-transparent" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l from-[#06070f] to-transparent" aria-hidden="true" />
      <div className="animate-marquee flex w-max items-center gap-10 hover:[animation-play-state:paused]">
        {sequence.map((item, index) => (
          <div key={`${item.label}-${index}`} className="flex items-center gap-3 whitespace-nowrap text-[0.72rem] font-semibold tracking-[0.02em] text-[#8e98ba]">
            <item.icon className={cn('h-3.5 w-3.5', item.tone)} />
            {item.label}
            <span className="ml-7 h-1 w-1 rounded-full bg-white/15" aria-hidden="true" />
          </div>
        ))}
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="how-it-works" className="section-pad relative">
      <div className="container-shell">
        <SectionHeading
          eyebrow="How it works"
          title={
            <>
              Upload <span className="text-[#7d87ab]">→</span> Analyze{' '}
              <span className="text-[#7d87ab]">→</span> Detect{' '}
              <span className="text-[#7d87ab]">→</span>{' '}
              <span className="text-gradient">Explain.</span>
            </>
          }
          description="A four-step read of the evidence. No mystery box, no forced verdict — just measurable cues and the reasoning that connects them."
        />

        <Stagger className="mt-12 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {STEPS.map((step, index) => (
            <motion.article
              key={step.index}
              variants={staggerItem}
              className="glass card-hover group relative flex min-h-[17rem] flex-col overflow-hidden rounded-[1.7rem] p-5 sm:p-6"
            >
              <div className="flex items-start justify-between">
                <span className="relative flex h-11 w-11 items-center justify-center rounded-2xl border border-white/[0.09] bg-white/[0.045] text-[#c6bfff] transition-colors duration-500 group-hover:border-violet-300/30 group-hover:text-white">
                  <span className="absolute inset-0 rounded-2xl bg-violet-400/10 opacity-0 blur-xl transition-opacity duration-500 group-hover:opacity-100" aria-hidden="true" />
                  <step.icon className="relative h-[1.15rem] w-[1.15rem]" />
                </span>
                <span className="step-index">{step.index}</span>
              </div>
              <h3 className="mt-7 font-display text-[1.25rem] font-semibold tracking-[-0.03em] text-white">
                {step.title}
              </h3>
              <p className="mt-3 text-[0.83rem] leading-6 text-[#919bbb]">{step.copy}</p>
              <div className="mt-auto flex items-center gap-2 pt-7 text-[0.65rem] font-bold tracking-[0.13em] text-[#7d87aa] uppercase">
                <span className="h-1 w-1 rounded-full bg-[#9f93ff]" />
                {step.footer}
              </div>
              <span
                className={cn(
                  'absolute inset-x-0 bottom-0 h-px w-0 bg-[linear-gradient(90deg,transparent,#9b8cff,#62e6ff,transparent)] transition-all duration-700 group-hover:w-full',
                  index === 3 && 'bg-[linear-gradient(90deg,transparent,#ff8ed6,#9b8cff,transparent)]',
                )}
                aria-hidden="true"
              />
            </motion.article>
          ))}
        </Stagger>
      </div>
    </section>
  );
}

function StudioPreview() {
  const [preview, setPreview] = useState('');
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      try {
        const canvas = generateConceptCanvas({
          prompt: 'A glass orb floating over a violet sea at blue hour',
          style: '3d-render',
          aspect: '3:2',
          seed: 7341,
        });
        if (!cancelled) setPreview(canvas.toDataURL('image/jpeg', 0.82));
      } catch {
        if (!cancelled) setPreview('');
      }
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div className="relative aspect-[3/2] w-full overflow-hidden rounded-2xl border border-white/[0.09] bg-[linear-gradient(135deg,#24135d,#116477_55%,#ffb36a)]">
      {preview ? (
        <img
          src={preview}
          alt="Locally generated concept preview: a glass orb above a violet sea"
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.035]"
          loading="lazy"
        />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_62%_38%,rgba(255,214,163,0.85),transparent_22%),linear-gradient(160deg,#20115b,#115a72_55%,#04101f)]" />
      )}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(4,6,16,0)_45%,rgba(4,6,16,0.55))]" />
      <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/30 px-2.5 py-1 text-[0.58rem] font-bold tracking-[0.12em] text-white/85 uppercase backdrop-blur-xl">
        <Sparkles className="h-2.5 w-2.5" /> Local canvas
      </span>
      <span className="absolute right-3 bottom-3 rounded-full border border-white/15 bg-black/30 px-2.5 py-1 font-mono text-[0.58rem] text-white/75 backdrop-blur-xl">
        seed 7341
      </span>
    </div>
  );
}

function Capabilities() {
  return (
    <section id="capabilities" className="section-pad relative pt-4 sm:pt-6 lg:pt-8">
      <div className="container-shell">
        <SectionHeading
          eyebrow="One workbench"
          title={
            <>
              Five ways into <span className="text-gradient">the signal.</span>
            </>
          }
          description="Run a forensic read, triage a file, make something new, or reopen yesterday’s evidence. Each tool shares one local library and one honest vocabulary."
        />

        <div className="mt-12 grid gap-4 lg:grid-cols-12">
          {/* Flagship: Media Lab */}
          <Reveal className="lg:col-span-7 lg:row-span-2">
            <Link
              to="/detect"
              className="glass card-hover group relative flex h-full min-h-[34rem] flex-col overflow-hidden rounded-[2rem] p-6 sm:p-8"
            >
              <div className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-violet-600/25 blur-[100px] transition-colors duration-700 group-hover:bg-violet-500/30" aria-hidden="true" />
              <div className="pointer-events-none absolute right-8 bottom-8 h-52 w-52 rounded-full bg-cyan-400/10 blur-[80px]" aria-hidden="true" />
              <div className="relative flex items-start justify-between gap-4">
                <div>
                  <span className="chip">
                    <ScanLine className="h-3.5 w-3.5 text-[#bcb2ff]" /> Flagship
                  </span>
                  <h3 className="mt-5 font-display text-[1.85rem] leading-[1.05] font-semibold tracking-[-0.045em] text-white sm:text-[2.2rem]">
                    Media Lab
                  </h3>
                  <p className="mt-3 max-w-md text-[0.86rem] leading-6 text-[#919bbb]">
                    Drop an image or a video. Get a probability split, the strongest cues, frame-by-frame
                    scores for video and a report that stays in your library.
                  </p>
                </div>
                <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/[0.09] bg-white/[0.045] text-[#cfc8ff] transition-all duration-500 group-hover:rotate-6 group-hover:border-white/20 group-hover:bg-white/[0.08] sm:flex">
                  <ArrowUpRight className="h-5 w-5" />
                </span>
              </div>

              <div className="relative mt-8 grid flex-1 gap-3 sm:grid-cols-[1.1fr_0.9fr]">
                <div className="relative min-h-[13rem] overflow-hidden rounded-[1.35rem] border border-white/[0.08] bg-[linear-gradient(150deg,#162350,#32207e_40%,#a04c8d_76%,#ffb36d)]">
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_62%_36%,rgba(255,232,186,0.85),transparent_16%),radial-gradient(circle_at_40%_72%,rgba(69,210,255,0.35),transparent_38%)]" />
                  <div className="absolute inset-x-0 bottom-0 h-2/5 bg-[linear-gradient(180deg,transparent,rgba(4,6,16,0.92))]" />
                  <div className="surface-grid absolute inset-0 opacity-25" />
                  <div className="absolute inset-x-4 top-4 flex items-center justify-between text-[0.58rem] font-semibold tracking-[0.14em] text-white/70 uppercase">
                    <span>signal_preview.png</span>
                    <span className="rounded-full border border-white/15 bg-black/25 px-2 py-1 backdrop-blur-xl">Frame 01 / 01</span>
                  </div>
                  <span className="animate-scan absolute inset-x-4 top-12 h-16 rounded-2xl border border-cyan-200/30 bg-[linear-gradient(180deg,rgba(116,236,255,0.14),rgba(116,236,255,0)))] shadow-[0_0_28px_rgba(88,225,255,0.18)]" aria-hidden="true" />
                  <div className="absolute right-4 bottom-4 left-4 flex items-end justify-between">
                    <div className="flex items-end gap-[3px]" aria-hidden="true">
                      {[36, 58, 44, 72, 52, 84, 61, 40, 66, 48, 78, 34].map((height, index) => (
                        <span
                          key={index}
                          className="w-1.5 rounded-full bg-[linear-gradient(180deg,#8ef1ff,#8d78ff)] opacity-80"
                          style={{ height: `${height * 0.42}px` }}
                        />
                      ))}
                    </div>
                    <span className="font-mono text-[0.6rem] text-white/55">local · 0 uploads</span>
                  </div>
                </div>

                <div className="glass-inset flex flex-col justify-between rounded-[1.35rem] p-4">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[0.62rem] font-bold tracking-[0.15em] text-[#838db0] uppercase">Preview result</span>
                      <ModeBadge mode="heuristic" />
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-3">
                      <div>
                        <VerdictBadge verdict="AI_GENERATED" label="Likely AI-generated" size="sm" />
                        <p className="mt-2.5 font-display text-[1.55rem] leading-none font-semibold tracking-[-0.05em] text-white">68%</p>
                        <p className="mt-1 text-[0.67rem] text-[#8590b1]">synthetic likelihood</p>
                      </div>
                      <Gauge value={0.68} label="" size={74} />
                    </div>
                    <div className="mt-5 space-y-2.5">
                      {[
                        { label: 'Micro-texture', value: 'low', width: '82%' },
                        { label: 'Noise uniformity', value: 'even', width: '66%' },
                        { label: 'Tonal entropy', value: 'medium', width: '54%' },
                      ].map((row) => (
                        <div key={row.label}>
                          <div className="flex justify-between text-[0.66rem] text-[#aab3d2]">
                            <span>{row.label}</span>
                            <span className="font-mono text-[#7f8aad]">{row.value}</span>
                          </div>
                          <div className="mt-1.5 h-1 rounded-full bg-white/[0.06]">
                            <div className="h-full rounded-full bg-[linear-gradient(90deg,#8b7cff,#62e6ff)]" style={{ width: row.width }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <p className="mt-5 inline-flex items-center gap-1.5 text-[0.72rem] font-semibold text-[#cfc9ff]">
                    Open Media Lab <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                  </p>
                </div>
              </div>
              <p className="relative mt-4 text-[0.65rem] leading-5 text-[#707b9c]">
                Interface illustration. Import a file to generate your own report.
              </p>
            </Link>
          </Reveal>

          {/* Image Studio */}
          <Reveal delay={0.06} className="lg:col-span-5">
            <Link to="/generate/image" className="glass card-hover group flex h-full flex-col overflow-hidden rounded-[2rem] p-5 sm:p-6">
              <StudioPreview />
              <div className="mt-5 flex items-start justify-between gap-4">
                <div>
                  <p className="text-[0.62rem] font-bold tracking-[0.16em] text-[#a99fff] uppercase">Image Studio</p>
                  <h3 className="mt-2 font-display text-[1.35rem] font-semibold tracking-[-0.035em] text-white">Prompt it. Then test it.</h3>
                  <p className="mt-2 text-[0.8rem] leading-6 text-[#919bbb]">
                    Compose a concept poster on a local canvas and send it straight to the detector.
                  </p>
                </div>
                <span className="icon-btn shrink-0 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
            </Link>
          </Reveal>

          {/* File Screen */}
          <Reveal delay={0.1} className="lg:col-span-5">
            <Link to="/analyze" className="glass card-hover group flex h-full flex-col overflow-hidden rounded-[2rem] p-5 sm:p-6">
              <div className="relative overflow-hidden rounded-[1.35rem] border border-white/[0.07] bg-[#080b18]/75 p-4">
                <div className="absolute -top-16 -right-10 h-40 w-40 rounded-full bg-amber-400/10 blur-[60px]" aria-hidden="true" />
                <div className="relative flex items-center gap-3">
                  <span className="flex h-10 w-12 items-center justify-center rounded-xl border border-amber-200/20 bg-amber-200/[0.08] text-amber-100">
                    <FileSearch className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.8rem] font-semibold text-white">quarterly-report.pdf</p>
                    <p className="mt-0.5 font-mono text-[0.62rem] text-[#7f8aad]">2.4 MB · 8f41c0…9bd2</p>
                  </div>
                  <span className="rounded-full border border-emerald-300/20 bg-emerald-300/[0.07] px-2.5 py-1 text-[0.59rem] font-bold tracking-[0.08em] text-emerald-100 uppercase">
                    Checked
                  </span>
                </div>
                <div className="relative mt-4 grid grid-cols-3 gap-2 text-center">
                  {[
                    ['Signature', 'PDF'],
                    ['Entropy', '7.18'],
                    ['URLs', '0 found'],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-xl border border-white/[0.06] bg-white/[0.028] px-2 py-2.5">
                      <p className="text-[0.55rem] font-bold tracking-[0.12em] text-[#7883a6] uppercase">{label}</p>
                      <p className="mt-1 font-mono text-[0.68rem] text-[#ccd4ef]">{value}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-5 flex items-start justify-between gap-4">
                <div>
                  <p className="text-[0.62rem] font-bold tracking-[0.16em] text-[#ffd18a] uppercase">File Screen</p>
                  <h3 className="mt-2 font-display text-[1.35rem] font-semibold tracking-[-0.035em] text-white">Look under the hood.</h3>
                  <p className="mt-2 text-[0.8rem] leading-6 text-[#919bbb]">
                    SHA-256, true file signature, byte entropy, embedded strings and behaviour flags — never executed.
                  </p>
                </div>
                <span className="icon-btn shrink-0">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
            </Link>
          </Reveal>

          {/* Motion Studio */}
          <Reveal delay={0.06} className="lg:col-span-6">
            <Link to="/generate/video" className="glass card-hover group relative flex h-full min-h-[15rem] flex-col overflow-hidden rounded-[2rem] p-5 sm:p-6">
              <div className="pointer-events-none absolute -right-10 -bottom-20 h-56 w-56 rounded-full bg-pink-500/15 blur-[80px]" aria-hidden="true" />
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-2 rounded-full border border-pink-300/20 bg-pink-300/[0.07] px-2.5 py-1 text-[0.6rem] font-bold tracking-[0.14em] text-pink-100 uppercase">
                    <Film className="h-3 w-3" /> Motion Studio
                  </span>
                  <h3 className="mt-4 font-display text-[1.45rem] leading-tight font-semibold tracking-[-0.04em] text-white">
                    Short clips, rendered live.
                  </h3>
                  <p className="mt-2 max-w-md text-[0.8rem] leading-6 text-[#919bbb]">
                    Turn a prompt into a four-to-eight second motion study using a canvas renderer and MediaRecorder. Then run it through the video detector.
                  </p>
                </div>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.07] text-white transition-transform duration-500 group-hover:scale-110 group-hover:bg-white/[0.12]">
                  <Play className="ml-0.5 h-4 w-4 fill-current" />
                </span>
              </div>
              <div className="mt-auto flex items-end gap-[4px] pt-6" aria-hidden="true">
                {[18, 28, 22, 40, 30, 54, 42, 64, 38, 46, 26, 52, 34, 72, 48, 58, 28, 44, 36, 60, 42, 30, 50, 24, 38, 56, 30, 46, 26, 38].map((height, index) => (
                  <span
                    key={index}
                    className="flex-1 rounded-full bg-[linear-gradient(180deg,#ff8bd5,#8e7dff_55%,#59dcfa)] opacity-75 transition-all duration-500 group-hover:opacity-100"
                    style={{ height: `${height * 0.62}px`, transitionDelay: `${index * 9}ms` }}
                  />
                ))}
              </div>
            </Link>
          </Reveal>

          {/* Report Library */}
          <Reveal delay={0.1} className="lg:col-span-6">
            <Link to="/history" className="glass card-hover group flex h-full min-h-[15rem] flex-col overflow-hidden rounded-[2rem] p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[0.62rem] font-bold tracking-[0.16em] text-[#b9f0ff] uppercase">Report Library</p>
                  <h3 className="mt-2 font-display text-[1.45rem] leading-tight font-semibold tracking-[-0.04em] text-white">
                    Evidence you can reopen.
                  </h3>
                  <p className="mt-2 max-w-md text-[0.8rem] leading-6 text-[#919bbb]">
                    Every analysis is saved to this browser with its evidence, mode badge and exportable JSON record.
                  </p>
                </div>
                <History className="mt-1 h-5 w-5 shrink-0 text-[#aeb8d8]" />
              </div>
              <div className="mt-6 space-y-2">
                {[
                  { name: 'harbour-blue-hour.png', verdict: 'UNCERTAIN' as const, meta: 'image · 6m ago' },
                  { name: 'quarterly-report.pdf', verdict: 'NO_KNOWN_THREAT' as const, meta: 'file · 1h ago' },
                  { name: 'aurora-drift.webm', verdict: 'AI_GENERATED' as const, meta: 'video · 2h ago' },
                ].map((row) => (
                  <div
                    key={row.name}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.028] px-3 py-2.5 transition-colors duration-300 group-hover:border-white/[0.1]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/[0.05] text-[#b7c2e2]">
                        {row.meta.startsWith('video') ? <Film className="h-3.5 w-3.5" /> : row.meta.startsWith('file') ? <FileText className="h-3.5 w-3.5" /> : <ScanLine className="h-3.5 w-3.5" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[0.75rem] font-semibold text-[#e8ebfb]">{row.name}</span>
                        <span className="mt-0.5 block text-[0.6rem] text-[#7e88aa]">{row.meta}</span>
                      </span>
                    </div>
                    <VerdictBadge verdict={row.verdict} size="sm" className="hidden sm:inline-flex" />
                  </div>
                ))}
              </div>
            </Link>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function SignalCoreSection() {
  const { settings } = useApp();
  const sectionRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const y = useTransform(scrollYProgress, [0, 1], [50, -50]);
  const rotateY = useTransform(scrollYProgress, [0, 0.5, 1], [12, 1, -9]);
  const rotateX = useTransform(scrollYProgress, [0, 0.5, 1], [8, 1, -5]);

  return (
    <section ref={sectionRef} className="section-pad relative overflow-hidden pt-6 sm:pt-8 lg:pt-10">
      <div className="pointer-events-none absolute top-1/2 left-1/2 h-[32rem] w-[32rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-600/10 blur-[140px]" aria-hidden="true" />
      <div className="container-shell relative grid items-center gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <div>
          <Reveal>
            <span className="eyebrow">Explainable by default</span>
            <h2 className="mt-4 max-w-xl font-display text-[2rem] leading-[1.06] font-semibold tracking-[-0.045em] text-white sm:text-4xl lg:text-[3.05rem]">
              A score is the headline.{' '}
              <span className="text-gradient">The evidence is the story.</span>
            </h2>
            <p className="mt-5 max-w-lg text-[0.95rem] leading-7 text-[#98a2c3]">
              Every result unpacks what moved the reading and what pulled against it.
              For video, each sampled frame carries its own timestamp and score, so odd
              frames cannot hide inside an average.
            </p>
          </Reveal>
          <Stagger className="mt-8 space-y-5">
            {[
              {
                icon: Eye,
                title: 'Plain-language indicators',
                copy: 'Texture, noise and colour cues are translated into readable evidence — not a wall of logits.',
              },
              {
                icon: Layers,
                title: 'Frame-level video map',
                copy: 'Six timestamps, six scores, one agreement reading. See exactly where a clip changes its mind.',
              },
              {
                icon: Focus,
                title: 'Uncertainty stays visible',
                copy: 'When the signal sits between bands, ThreatLens says UNCERTAIN instead of picking a winner.',
              },
            ].map((item) => (
              <motion.div key={item.title} variants={staggerItem} className="flex gap-4">
                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-[#bfb6ff]">
                  <item.icon className="h-[1.05rem] w-[1.05rem]" />
                </span>
                <div>
                  <h3 className="text-[0.92rem] font-semibold text-white">{item.title}</h3>
                  <p className="mt-1 text-[0.82rem] leading-6 text-[#8e98ba]">{item.copy}</p>
                </div>
              </motion.div>
            ))}
          </Stagger>
          <Reveal delay={0.1} className="mt-9">
            <Link to="/detect" className="btn btn-glass">
              <span className="btn-label">Run your first scan</span>
              <ArrowRight className="btn-icon btn-arrow h-4 w-4" />
            </Link>
          </Reveal>
        </div>

        <div className="perspective-1200 relative">
          <div className="pointer-events-none absolute inset-x-[10%] top-[20%] h-[60%] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(115,91,255,0.26),transparent_68%)] blur-3xl" aria-hidden="true" />
          <motion.div
            className="preserve-3d relative mx-auto max-w-[36rem]"
            style={settings.motionEffects ? { y, rotateY, rotateX } : undefined}
          >
            <div className="glass overflow-hidden rounded-[1.9rem] p-5 shadow-[0_45px_100px_rgba(0,0,0,0.5)] sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.09] bg-white/[0.05] text-[#c0b7ff]">
                    <ScanLine className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[0.8rem] font-semibold text-white">Signal report</p>
                    <p className="text-[0.63rem] text-[#7f89aa]">harbour-blue-hour.png</p>
                  </div>
                </div>
                <ModeBadge mode="heuristic" />
              </div>

              <div className="relative mt-5 overflow-hidden rounded-[1.3rem] border border-white/[0.08] bg-[linear-gradient(150deg,#101a3d,#2b1e6c_45%,#175c72_78%,#e8a06b)]">
                <div className="h-36 w-full bg-[radial-gradient(ellipse_at_58%_36%,rgba(255,226,174,0.9),transparent_18%),radial-gradient(ellipse_at_38%_78%,rgba(82,214,238,0.35),transparent_42%),linear-gradient(155deg,#0b163a,#3a2184_42%,#12627a_76%,#f0ae71)] sm:h-40" />
                <span className="absolute top-3 left-3 rounded-full border border-white/15 bg-black/30 px-2.5 py-1 text-[0.58rem] font-bold tracking-[0.13em] text-white/75 uppercase backdrop-blur-xl">
                  Illustrative preview
                </span>
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-[linear-gradient(180deg,transparent,rgba(3,5,14,0.84))] px-3.5 pt-8 pb-3">
                  <span className="text-[0.62rem] font-medium text-white/70">1280 × 720 · 2.1 MB</span>
                  <VerdictBadge verdict="AI_GENERATED" size="sm" />
                </div>
              </div>

              <div className="mt-5 grid gap-5 sm:grid-cols-[1fr_auto] sm:items-center">
                <ProbabilitySplit aiProbability={0.68} realProbability={0.32} animate={false} />
                <Gauge value={0.68} label="leading class" size={96} />
              </div>

              <div className="mt-5 rounded-[1.25rem] border border-white/[0.065] bg-white/[0.025] p-4">
                <p className="text-[0.62rem] font-bold tracking-[0.16em] text-[#8590b1] uppercase">Indicators</p>
                <div className="mt-3.5">
                  <IndicatorList indicators={PREVIEW_INDICATORS} compact />
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3 rounded-[1.15rem] border border-white/[0.065] bg-white/[0.02] px-4 py-3">
                <div className="flex items-center gap-2 text-[0.7rem] text-[#9da7c7]">
                  <ShieldCheck className="h-4 w-4 text-[#8be9ff]" />
                  Processed locally · never uploaded
                </div>
                <span className="font-mono text-[0.61rem] text-[#717c9e]">0.231s</span>
              </div>
            </div>
            <div className="glass-soft absolute -right-2 -bottom-5 hidden items-center gap-2 rounded-2xl px-4 py-3 text-[0.7rem] font-semibold text-[#d7dcf4] shadow-2xl sm:flex lg:-right-6">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-cyan-300/10 text-cyan-200">
                <Check className="h-3.5 w-3.5" />
              </span>
              Evidence included, not just a score
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

function HonestByDesign() {
  const metrics = [
    { label: 'Accuracy', note: 'held-out set' },
    { label: 'Precision', note: 'per class' },
    { label: 'Recall', note: 'per class' },
    { label: 'F1 score', note: 'binary' },
    { label: 'ROC-AUC', note: 'threshold-free' },
    { label: 'Robustness', note: 'post-processing' },
  ];
  return (
    <section className="section-pad relative">
      <div className="container-shell">
        <SectionHeading
          eyebrow="Model performance"
          title={
            <>
              Honest by default.{' '}
              <span className="text-gradient-warm">Benchmarks can wait.</span>
            </>
          }
          description="ThreatLens is a transparent local signal engine, not a trained foundation model. Until a real held-out evaluation exists, every performance field below stays empty rather than estimated."
        />

        <div className="mt-12 grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
          <Reveal className="h-full">
            <div className="glass relative flex h-full flex-col overflow-hidden rounded-[1.9rem] p-6 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-amber-200/15 bg-amber-200/[0.06] text-amber-100">
                    <CircleGauge className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">Not yet benchmarked</p>
                    <p className="mt-0.5 text-[0.68rem] text-[#8590b0]">Awaiting a real evaluation set</p>
                  </div>
                </div>
                <span className="rounded-full border border-amber-200/20 bg-amber-200/[0.055] px-3 py-1.5 text-[0.62rem] font-bold tracking-[0.12em] text-amber-100 uppercase">
                  Evidence pending
                </span>
              </div>
              <div className="mt-7 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.07] sm:grid-cols-3">
                {metrics.map((metric) => (
                  <div key={metric.label} className="bg-[#090c1a]/90 px-4 py-5">
                    <p className="text-[0.62rem] font-bold tracking-[0.14em] text-[#818bad] uppercase">{metric.label}</p>
                    <p className="mt-2 font-display text-[2rem] leading-none font-medium tracking-[-0.06em] text-[#5e6889]">—</p>
                    <p className="mt-2 text-[0.63rem] text-[#697395]">{metric.note}</p>
                  </div>
                ))}
              </div>
              <p className="mt-5 text-[0.78rem] leading-6 text-[#8e98b9]">
                The local engine reports cue-level evidence and probability bands. It does not claim
                a trained-model accuracy figure, and no chart here is decorative make-believe. If a
                trained model is connected later, its held-out results belong in these fields.
              </p>
            </div>
          </Reveal>

          <Reveal delay={0.08} className="h-full">
            <div className="glass relative flex h-full flex-col overflow-hidden rounded-[1.9rem] p-6 sm:p-7">
              <div className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-cyan-400/10 blur-[80px]" aria-hidden="true" />
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[0.62rem] font-bold tracking-[0.16em] text-[#a9a1ff] uppercase">What runs today</p>
                  <h3 className="mt-2 font-display text-[1.45rem] font-semibold tracking-[-0.035em] text-white">
                    Real local machinery.
                  </h3>
                </div>
                <Activity className="h-5 w-5 text-[#8eeaff]" />
              </div>
              <div className="mt-6 flex flex-1 flex-col gap-2.5">
                {STATUS_ROWS.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-3"
                  >
                    <span className="text-[0.78rem] leading-5 text-[#c6cde7]">{row.label}</span>
                    <span
                      className={cn(
                        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.57rem] font-bold tracking-[0.13em] uppercase',
                        row.tone === 'live'
                          ? 'border-emerald-300/20 bg-emerald-300/[0.07] text-emerald-100'
                          : 'border-white/[0.08] bg-white/[0.035] text-[#8d97b8]',
                      )}
                    >
                      <span className={cn('h-1 w-1 rounded-full', row.tone === 'live' ? 'bg-emerald-300' : 'bg-[#7b85a8]')} />
                      {row.status}
                    </span>
                  </div>
                ))}
              </div>
              <Link to="/model" className="btn btn-soft mt-6 w-fit">
                <span className="btn-label">Read the model card</span>
                <ArrowUpRight className="btn-icon btn-arrow h-4 w-4" />
              </Link>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function TechnologyBand() {
  const stages = ['React UI', 'On-device engine', 'Feature layer', 'Verdict bands', 'Evidence report', 'Local library'];
  const layers = [
    { icon: Braces, label: 'Interface', detail: 'React 19 · Motion · Lenis' },
    { icon: Cpu, label: 'Signal engine', detail: 'Canvas pixels · Web Crypto' },
    { icon: Cpu, label: '3D layer', detail: 'Three.js · R3F · Drei' },
    { icon: LockKeyhole, label: 'Data', detail: 'localStorage only' },
  ];
  return (
    <section className="relative pb-8 sm:pb-12">
      <div className="container-shell">
        <Reveal>
          <div className="glass relative overflow-hidden rounded-[2.1rem] p-6 sm:p-8 lg:p-10">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_15%_0%,rgba(125,92,255,0.2),transparent_48%),radial-gradient(ellipse_at_92%_100%,rgba(50,184,225,0.13),transparent_48%)]" aria-hidden="true" />
            <div className="surface-grid pointer-events-none absolute inset-0 opacity-20 [mask-image:linear-gradient(90deg,transparent,black_40%,black)]" aria-hidden="true" />
            <div className="relative grid gap-10 lg:grid-cols-[0.86fr_1.14fr] lg:gap-14">
              <div>
                <span className="eyebrow">Technology</span>
                <h2 className="mt-4 font-display text-[2rem] leading-[1.06] font-semibold tracking-[-0.045em] text-white sm:text-4xl">
                  A real pipeline,{' '}
                  <span className="text-gradient">not a black box.</span>
                </h2>
                <p className="mt-4 max-w-md text-[0.9rem] leading-7 text-[#98a2c3]">
                  The interface speaks to a local engine through separate, inspectable stages. Swap
                  the scoring layer for a trained model later without rewriting the experience.
                </p>
                <Link to="/technology" className="btn btn-glass mt-6">
                  <span className="btn-label">Read the technology page</span>
                  <ArrowUpRight className="btn-icon btn-arrow h-4 w-4" />
                </Link>
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  {stages.map((stage, index) => (
                    <div key={stage} className="flex items-center gap-2">
                      <span className="rounded-full border border-white/[0.085] bg-white/[0.035] px-3 py-2 text-[0.68rem] font-semibold text-[#c5cde8] backdrop-blur-md">
                        {stage}
                      </span>
                      {index < stages.length - 1 && (
                        <ArrowRight className="h-3 w-3 shrink-0 text-[#657092]" aria-hidden="true" />
                      )}
                    </div>
                  ))}
                </div>

                <div className="mt-7 grid gap-3 sm:grid-cols-2">
                  {layers.map((layer) => (
                    <div key={layer.label} className="rounded-2xl border border-white/[0.065] bg-[#070a17]/45 p-4 backdrop-blur-xl">
                      <div className="flex items-center gap-2 text-[0.7rem] font-bold tracking-[0.12em] text-[#8e99bb] uppercase">
                        <layer.icon className="h-3.5 w-3.5 text-[#bfb5ff]" />
                        {layer.label}
                      </div>
                      <p className="mt-2 font-mono text-[0.72rem] text-[#d0d7ef]">{layer.detail}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.66rem] text-[#7782a4]">
                  <span className="inline-flex items-center gap-1.5"><span className="status-dot" /> Builds to static files</span>
                  <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3 w-3 text-[#84e9ff]" /> No server required</span>
                  <span className="inline-flex items-center gap-1.5"><Sparkles className="h-3 w-3 text-[#c7b9ff]" /> Fully typed</span>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Limitations() {
  return (
    <section className="relative pb-10 sm:pb-14">
      <div className="container-shell">
        <Reveal>
          <div className="relative overflow-hidden rounded-[1.9rem] border border-amber-200/[0.13] bg-[linear-gradient(135deg,rgba(255,184,94,0.075),rgba(255,255,255,0.022)_42%,rgba(139,124,255,0.055))] p-6 backdrop-blur-2xl sm:p-8">
            <div className="pointer-events-none absolute -top-24 -left-16 h-64 w-64 rounded-full bg-amber-400/10 blur-[90px]" aria-hidden="true" />
            <div className="relative flex flex-col gap-7 lg:flex-row lg:items-start lg:justify-between">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-2 text-[0.65rem] font-bold tracking-[0.18em] text-amber-100/80 uppercase">
                  <TriangleAlert className="h-3.5 w-3.5" /> Scientific limitations
                </span>
                <h2 className="mt-3 font-display text-[1.7rem] leading-[1.1] font-semibold tracking-[-0.04em] text-white sm:text-[2rem]">
                  What this system cannot promise.
                </h2>
                <p className="mt-3 text-[0.86rem] leading-6 text-[#b6b9c9]">
                  No signal engine can guarantee perfect identification of synthetic media. Results
                  are probabilistic and may be affected by compression, resizing, editing,
                  screenshots, post-processing and previously unseen generation techniques. Static
                  file screening cannot replace sandbox detonation, and no result here is proof of
                  safety or origin.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 lg:max-w-xs lg:justify-end">
                {['Not proof of origin', 'Not a safety guarantee', 'Not a trained benchmark'].map((item) => (
                  <span key={item} className="rounded-full border border-amber-100/15 bg-black/15 px-3 py-2 text-[0.68rem] font-semibold text-amber-50/75">
                    {item}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className="section-pad relative pt-14 sm:pt-16 lg:pt-20">
      <div className="container-shell grid gap-10 lg:grid-cols-[0.72fr_1.28fr] lg:gap-16">
        <Reveal>
          <span className="eyebrow">FAQ</span>
          <h2 className="mt-4 font-display text-[2.05rem] leading-[1.06] font-semibold tracking-[-0.045em] text-white sm:text-4xl lg:text-[3rem]">
            Questions people <span className="text-gradient">ask first.</span>
          </h2>
          <p className="mt-4 max-w-sm text-[0.9rem] leading-7 text-[#94a0c2]">
            Straight answers about what the signal means, where your files go and what still has to
            be proven.
          </p>
          <div className="mt-7 glass-soft rounded-2xl p-4">
            <p className="flex items-center gap-2 text-[0.75rem] font-semibold text-[#dfe4f8]">
              <FileText className="h-4 w-4 text-[#b4abff]" /> Want the longer version?
            </p>
            <p className="mt-2 text-[0.76rem] leading-6 text-[#8f9aba]">
              The model card documents every cue, threshold and explicit non-capability.
            </p>
            <Link to="/model" className="mt-3 inline-flex items-center gap-1.5 text-[0.76rem] font-semibold text-[#c9c2ff] hover:text-white">
              Open model card <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Reveal>

        <Reveal delay={0.08}>
          <div className="space-y-2.5">
            {FAQ_ITEMS.map((item, index) => {
              const expanded = open === index;
              return (
                <div
                  key={item.question}
                  className={cn(
                    'overflow-hidden rounded-[1.25rem] border backdrop-blur-xl transition-colors duration-300',
                    expanded
                      ? 'border-white/[0.13] bg-white/[0.055]'
                      : 'border-white/[0.065] bg-white/[0.025] hover:border-white/[0.1]',
                  )}
                >
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-5 px-4 py-4 text-left sm:px-5 sm:py-[1.1rem]"
                    aria-expanded={expanded}
                    onClick={() => setOpen(expanded ? null : index)}
                  >
                    <span className="text-[0.86rem] leading-6 font-semibold text-[#eef1ff] sm:text-[0.9rem]">
                      {item.question}
                    </span>
                    <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors', expanded ? 'border-white/20 bg-white/10 text-white' : 'border-white/[0.08] bg-white/[0.025] text-[#9da7c7]')}>
                      {expanded ? <Minus className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                    </span>
                  </button>
                  <AnimatePresence initial={false}>
                    {expanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                      >
                        <p className="px-4 pb-5 text-[0.83rem] leading-6 text-[#9ca6c6] sm:px-5">{item.answer}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="relative pb-20 sm:pb-24 lg:pb-28">
      <div className="container-shell">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2.2rem] border border-white/[0.1] bg-[linear-gradient(130deg,rgba(108,82,255,0.24),rgba(11,14,31,0.78)_42%,rgba(40,164,199,0.16))] px-6 py-12 shadow-[0_40px_120px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-2xl sm:px-10 sm:py-16 lg:px-16 lg:py-20">
            <div className="surface-grid pointer-events-none absolute inset-0 opacity-25" aria-hidden="true" />
            <div className="pointer-events-none absolute -top-36 right-[10%] h-80 w-80 rounded-full bg-cyan-400/15 blur-[100px]" aria-hidden="true" />
            <div className="pointer-events-none absolute -bottom-40 left-[20%] h-80 w-80 rounded-full bg-fuchsia-500/15 blur-[100px]" aria-hidden="true" />
            <div className="pointer-events-none absolute top-1/2 right-[8%] hidden h-72 w-72 -translate-y-1/2 lg:block" aria-hidden="true">
              <span className="animate-spin-slow absolute inset-0 rounded-full border border-white/[0.09]" />
              <span className="animate-float absolute inset-[18%] rounded-full border border-violet-200/20" />
              <span className="absolute inset-[34%] rounded-full border border-cyan-200/25 bg-[radial-gradient(circle_at_35%_28%,rgba(255,255,255,0.65),rgba(122,228,255,0.3)_24%,rgba(84,63,214,0.35)_58%,rgba(5,7,18,0.85))] shadow-[0_0_60px_rgba(111,92,255,0.35)]" />
            </div>

            <div className="relative max-w-2xl">
              <span className="chip">
                <Sparkles className="h-3.5 w-3.5 text-[#ffd494]" /> No account. No upload. No black box.
              </span>
              <h2 className="mt-6 font-display text-[2.35rem] leading-[1.02] font-semibold tracking-[-0.05em] text-white sm:text-5xl lg:text-[4rem]">
                Put the signal <span className="text-gradient">under the lens.</span>
              </h2>
              <p className="mt-5 max-w-xl text-[0.95rem] leading-7 text-[#aab3d0]">
                Start with one image, one clip or one suspicious file. You will get an answer, the
                evidence behind it and a clear view of what it cannot tell you.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3 sm:gap-4">
                <Link to="/detect" className="btn btn-primary btn-lg">
                  <ScanLine className="btn-icon h-[1.05rem] w-[1.05rem]" />
                  <span className="btn-label">Open Media Lab</span>
                  <ArrowRight className="btn-icon btn-arrow h-4 w-4" />
                </Link>
                <Link to="/technology" className="btn btn-glass btn-lg">
                  <span className="btn-label">See how it works</span>
                  <ArrowUpRight className="btn-icon btn-arrow h-4 w-4" />
                </Link>
              </div>
              <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.68rem] text-[#8792b4]">
                <span className="inline-flex items-center gap-2"><span className="status-dot" /> Works offline after first load</span>
                <span className="inline-flex items-center gap-2"><LockKeyhole className="h-3.5 w-3.5 text-[#8ae9ff]" /> Files stay on this device</span>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <div className="page-enter">
      <Hero />
      <SignalMarquee />
      <HowItWorks />
      <Capabilities />
      <SignalCoreSection />
      <HonestByDesign />
      <TechnologyBand />
      <Limitations />
      <Faq />
      <FinalCta />
    </div>
  );
}
