import { ArrowUpRight, Braces, LockKeyhole } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Logo } from './Logo';

const FOOTER_COLUMNS = [
  {
    title: 'Workbench',
    links: [
      { label: 'Media Lab', to: '/detect' },
      { label: 'File Screen', to: '/analyze' },
      { label: 'Dashboard', to: '/dashboard' },
      { label: 'Report Library', to: '/history' },
    ],
  },
  {
    title: 'Create',
    links: [
      { label: 'Image Studio', to: '/generate/image' },
      { label: 'Motion Studio', to: '/generate/video' },
      { label: 'Technology', to: '/technology' },
    ],
  },
  {
    title: 'Platform',
    links: [
      { label: 'Model Card', to: '/model' },
      { label: 'Settings', to: '/settings' },
      { label: 'Back to top', to: '#' },
    ],
  },
];

export function Footer() {
  return (
    <footer className="relative z-10 mt-auto overflow-hidden border-t border-white/[0.055] bg-[#05060d]/60">
      <div
        className="pointer-events-none absolute -top-40 left-1/2 h-72 w-[44rem] -translate-x-1/2 rounded-full bg-violet-600/12 blur-[110px]"
        aria-hidden="true"
      />
      <div className="container-shell relative">
        <div className="grid gap-12 py-14 lg:grid-cols-[1.25fr_2fr] lg:gap-16 lg:py-16">
          <div className="max-w-sm">
            <Link to="/" aria-label="ThreatLens home" className="inline-flex">
              <Logo />
            </Link>
            <p className="mt-5 text-[0.86rem] leading-6 text-[#8d97b8]">
              An on-device media authenticity and digital forensics workbench. Built to show its
              evidence, own its limits, and keep your files close.
            </p>
            <div className="mt-6 inline-flex items-center gap-2.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-[0.7rem] font-semibold text-[#b7c0dd]">
              <span className="status-dot" />
              <LockKeyhole className="h-3 w-3 text-[#7de9ff]" />
              Local-first · no media uploads
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {FOOTER_COLUMNS.map((column) => (
              <div key={column.title}>
                <h3 className="text-[0.65rem] font-bold tracking-[0.2em] text-[#818bad] uppercase">
                  {column.title}
                </h3>
                <ul className="mt-5 space-y-3.5">
                  {column.links.map((link) =>
                    link.to === '#' ? (
                      <li key={link.label}>
                        <button
                          type="button"
                          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                          className="group inline-flex items-center gap-1.5 text-[0.82rem] font-medium text-[#9ba5c4] transition-colors hover:text-white"
                        >
                          {link.label}
                          <ArrowUpRight className="h-3 w-3 opacity-50 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                        </button>
                      </li>
                    ) : (
                      <li key={link.label}>
                        <Link
                          to={link.to}
                          className="inline-flex items-center gap-1.5 text-[0.82rem] font-medium text-[#9ba5c4] transition-colors hover:text-white"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ),
                  )}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="divider-glow" />
        <div className="flex flex-col gap-4 py-6 text-[0.7rem] leading-5 text-[#6e7899] lg:flex-row lg:items-start lg:justify-between">
          <p className="max-w-3xl">
            No signal engine can guarantee perfect identification of synthetic media. Results are
            probabilistic or evidence-based, never a guarantee. Compression, screenshots and unseen
            generators can move a score. ThreatLens does not upload, store or share your media.
          </p>
          <div className="flex shrink-0 items-center gap-3">
            <span>© {new Date().getFullYear()} ThreatLens</span>
            <span className="h-3 w-px bg-white/10" />
            <span className="inline-flex items-center gap-1.5">
              <Braces className="h-3 w-3" /> React + Three.js
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
