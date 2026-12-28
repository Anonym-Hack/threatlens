import { cn } from '../lib/utils';

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'relative inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[0.85rem]',
        'bg-[linear-gradient(140deg,#a493ff_0%,#6e8cff_42%,#5ee8ff_100%)]',
        'shadow-[0_8px_24px_rgba(104,108,255,0.4),inset_0_1px_0_rgba(255,255,255,0.6)]',
        className,
      )}
      aria-hidden="true"
    >
      <span className="absolute inset-0 bg-[radial-gradient(circle_at_24%_14%,rgba(255,255,255,0.65),transparent_38%)]" />
      <svg viewBox="0 0 24 24" className="relative h-[22px] w-[22px]" fill="none">
        <path
          d="M12 2.6 4.6 5.6v5.7c0 4.4 2.9 8.1 7.4 10.1 4.5-2 7.4-5.7 7.4-10.1V5.6L12 2.6Z"
          stroke="#080a1a"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M8.2 11.9c1.5-2.4 3.7-3.4 6.8-3.1-.6 2.6-2.2 4.7-5.3 5.9"
          stroke="#080a1a"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <circle cx="13.7" cy="11.2" r="1.25" fill="#080a1a" />
        <path d="M12 17.3v2.2" stroke="#080a1a" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    </span>
  );
}

export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark />
      <span
        className={cn(
          'font-display text-[1.08rem] font-semibold tracking-[-0.035em] text-white',
          compact && 'sr-only',
        )}
      >
        Threat<span className="text-[#b6afff]">Lens</span>
      </span>
    </span>
  );
}
