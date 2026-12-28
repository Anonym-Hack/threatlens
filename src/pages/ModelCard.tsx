import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Cpu } from 'lucide-react';
import { Callout, PageHeader } from '../components/ui';
import { Reveal, Stagger } from '../components/Reveal';

export default function ModelCard() {
  return (
    <div className="mx-auto max-w-[1320px] px-4 pb-24 pt-28 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="Transparency"
        title="Model & Heuristic Card"
        description="Honest documentation of what the on-device heuristic engine measures, where it works well, and its known limitations."
      >
        <Link to="/detect" className="btn btn-primary btn-sm">
          Run a Scan
        </Link>
      </PageHeader>

      <Reveal>
        <Callout tone="amber">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
            <div>
              <p className="font-semibold text-white">No formal benchmark yet</p>
              <p className="mt-1 text-white/70">
                This workbench uses deterministic on-device signal heuristics rather than a cloud-hosted neural network. We do not claim a specific benchmark accuracy percentage.
              </p>
            </div>
          </div>
        </Callout>
      </Reveal>

      <Stagger className="mt-8 grid gap-5 md:grid-cols-2">
        <div className="glass rounded-[1.75rem] p-6">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
            <Cpu className="h-4 w-4 text-[#c9c2ff]" />
            <span>Measured Signals</span>
          </div>
          <ul className="space-y-2.5 text-sm text-white/65">
            <li>• Shannon entropy &amp; pixel intensity distribution</li>
            <li>• Laplacian sharpness &amp; high-frequency detail</li>
            <li>• Local noise uniformity across 8×8 blocks</li>
            <li>• RGB channel correlation &amp; chromatic complexity</li>
            <li>• Multi-frame temporal agreement for video</li>
          </ul>
        </div>

        <div className="glass rounded-[1.75rem] p-6">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
            <CheckCircle2 className="h-4 w-4 text-emerald-300" />
            <span>Intended Use &amp; Limits</span>
          </div>
          <ul className="space-y-2.5 text-sm text-white/65">
            <li>• Designed for rapid, private triage on-device.</li>
            <li>• Heavy JPEG compression or social-media re-encoding can reduce signal clarity.</li>
            <li>• Always treat heuristic scores as supporting evidence, not legal proof.</li>
          </ul>
        </div>
      </Stagger>
    </div>
  );
}
