import { Link } from 'react-router-dom';
import { Cpu, Eye, FileCode2, Layers, Lock, Waves } from 'lucide-react';
import { PageHeader, Callout } from '../components/ui';
import { Stagger, Reveal } from '../components/Reveal';

const PIPELINE_STEPS = [
  {
    icon: Eye,
    title: 'Spatial & Texture Signal Extraction',
    body: 'Images and sampled video frames are decoded into raw RGBA buffers on an offscreen canvas. We compute Shannon entropy, local Laplacian sharpness, edge density, and high-frequency noise uniformity.',
  },
  {
    icon: Waves,
    title: 'Chromatic & Channel Correlation',
    body: 'Natural camera sensors exhibit characteristic RGB channel correlations and micro-chroma noise. Synthetic generators often produce over-smoothed gradients or unusually uniform saturation.',
  },
  {
    icon: Layers,
    title: 'Temporal Frame Agreement (Video)',
    body: 'For video files, six evenly spaced frames are sampled and scored independently. We measure the spread across frames to report HIGH, MODERATE, or LOW temporal consistency.',
  },
  {
    icon: FileCode2,
    title: 'Static File Signature & Entropy',
    body: 'Uploaded binaries, scripts, and documents are hashed with WebCrypto SHA-256, inspected for magic-byte mismatches, high-entropy packed sections, and suspicious embedded strings.',
  },
];

export default function Technology() {
  return (
    <div className="mx-auto max-w-[1320px] px-4 pb-24 pt-28 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="Architecture"
        title="How ThreatLens works"
        description="Everything runs directly in your browser using Canvas, WebCrypto, and Three.js—no external API keys or cloud uploads required."
      >
        <Link to="/detect" className="btn btn-primary btn-sm">
          Try Detector
        </Link>
      </PageHeader>

      <Stagger className="mb-10 grid gap-5 md:grid-cols-2">
        {PIPELINE_STEPS.map((step) => {
          const Icon = step.icon;
          return (
            <div key={step.title} className="glass rounded-[1.75rem] p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl border border-white/12 bg-white/[0.05]">
                <Icon className="h-5 w-5 text-[#c9c2ff]" />
              </div>
              <h3 className="text-lg font-semibold text-white">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/65">{step.body}</p>
            </div>
          );
        })}
      </Stagger>

      <Reveal>
        <Callout tone="info">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#c9c2ff]" />
            <div>
              <p className="font-semibold text-white">100% On-Device Privacy</p>
              <p className="mt-1 text-white/70">
                Your media never leaves your device. All pixel buffers, SHA-256 hashes, and scan history are processed in-memory and persisted only to your browser&apos;s localStorage.
              </p>
            </div>
          </div>
        </Callout>
      </Reveal>

      <Reveal delay={0.1}>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link to="/model" className="btn btn-glass">
            <Cpu className="h-4 w-4" />
            Read Model Card
          </Link>
          <Link to="/analyze" className="btn btn-soft">
            Open Static File Analyzer
          </Link>
        </div>
      </Reveal>
    </div>
  );
}
