import { motion } from 'motion/react';
import type { LucideIcon } from 'lucide-react';
import { ArrowUpRight, FlaskConical, LockKeyhole, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { VERDICT_META } from '../lib/constants';
import type { AnalysisMode, Indicator, Verdict } from '../types';
import { cn, clamp, formatPercent } from '../lib/utils';
import { Reveal } from './Reveal';

const VERDICT_STYLES: Record<Verdict, { wrap: string; dot: string; text: string }> = {
  REAL: {
    wrap: 'border-cyan-300/25 bg-cyan-300/[0.08]',
    dot: 'bg-cyan-300 shadow-[0_0_12px_rgba(103,232,249,0.85)]',
    text: 'text-cyan-100',
  },
  AI_GENERATED: {
    wrap: 'border-violet-300/30 bg-violet-400/[0.11]',
    dot: 'bg-violet-300 shadow-[0_0_12px_rgba(196,181,253,0.9)]',
    text: 'text-violet-100',
  },
  UNCERTAIN: {
    wrap: 'border-amber-300/25 bg-amber-300/[0.08]',
    dot: 'bg-amber-300 shadow-[0_0_12px_rgba(252,211,77,0.8)]',
    text: 'text-amber-100',
  },
  SUSPICIOUS: {
    wrap: 'border-rose-300/30 bg-rose-400/[0.1]',
    dot: 'bg-rose-400 shadow-[0_0_12px_rgba(251,113,133,0.9)]',
    text: 'text-rose-100',
  },
  NO_KNOWN_THREAT: {
    wrap: 'border-emerald-300/25 bg-emerald-300/[0.08]',
    dot: 'bg-emerald-300 shadow-[0_0_12px_rgba(110,231,183,0.85)]',
    text: 'text-emerald-100',
  },
};

export function VerdictBadge({
  verdict,
  label,
  size = 'md',
  className,
}: {
  verdict: Verdict;
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const style = VERDICT_STYLES[verdict];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 rounded-full border font-bold leading-none tracking-[0.02em] whitespace-nowrap',
        style.wrap,
        style.text,
        size === 'sm' ? 'px-2.5 py-1.5 text-[0.64rem]' : 'px-3 py-2 text-[0.72rem]',
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', style.dot)} />
      {label ?? VERDICT_META[verdict].label}
    </span>
  );
}

export function ModeBadge({
  mode,
  kind,
  className,
}: {
  mode: AnalysisMode;
  kind?: 'image' | 'video' | 'file';
  className?: string;
}) {
  const isDemo = mode === 'demo';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[0.62rem] font-bold tracking-[0.12em] uppercase leading-none whitespace-nowrap',
        isDemo
          ? 'border-amber-300/25 bg-amber-300/[0.08] text-amber-100'
          : 'border-cyan-300/20 bg-cyan-300/[0.06] text-cyan-100',
        className,
      )}
    >
      {isDemo ? <FlaskConical className="h-3 w-3" /> : <LockKeyhole className="h-3 w-3" />}
      {isDemo ? 'Demo mode' : kind === 'file' ? 'Local rules' : 'On-device'}
    </span>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  icon: Icon,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  icon?: LucideIcon;
  children?: ReactNode;
}) {
  return (
    <div className="relative overflow-hidden border-b border-white/[0.055] pt-32 pb-12 sm:pt-36 sm:pb-14">
      <div
        className="pointer-events-none absolute -top-28 left-[8%] h-72 w-72 rounded-full bg-violet-500/20 blur-[110px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -top-10 right-[6%] h-64 w-64 rounded-full bg-cyan-400/10 blur-[100px]"
        aria-hidden="true"
      />
      <div className="surface-grid mask-fade-bottom pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
      <div className="container-shell relative">
        <Reveal>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="eyebrow">{eyebrow}</span>
            {Icon && (
              <span className="glass-soft hidden h-11 w-11 items-center justify-center rounded-2xl text-[#c0b9ff] sm:inline-flex">
                <Icon className="h-5 w-5" />
              </span>
            )}
          </div>
        </Reveal>
        <div className="mt-5 flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
          <Reveal delay={0.06}>
            <h1 className="max-w-4xl font-display text-[2.2rem] font-semibold leading-[1.02] tracking-[-0.045em] text-white sm:text-5xl lg:text-[3.8rem]">
              {title}
            </h1>
            {description && (
              <p className="mt-5 max-w-2xl text-[0.96rem] leading-7 text-[#9ca6c7] sm:text-base">{description}</p>
            )}
          </Reveal>
          {children && (
            <Reveal delay={0.12} className="shrink-0">
              <div className="flex flex-wrap items-center gap-3">{children}</div>
            </Reveal>
          )}
        </div>
      </div>
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'left',
  action,
}: {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  align?: 'left' | 'center';
  action?: ReactNode;
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-6',
        align === 'center' ? 'items-center text-center' : 'lg:flex-row lg:items-end lg:justify-between',
      )}
    >
      <Reveal className={cn('max-w-3xl', align === 'center' && 'mx-auto')}>
        <span className={cn('eyebrow', align === 'center' && 'justify-center')}>{eyebrow}</span>
        <h2 className="mt-4 font-display text-[1.9rem] font-semibold leading-[1.06] tracking-[-0.04em] text-white sm:text-4xl lg:text-[3rem]">
          {title}
        </h2>
        {description && (
          <p className="mt-4 max-w-2xl text-[0.95rem] leading-7 text-[#98a2c3] sm:text-base">{description}</p>
        )}
      </Reveal>
      {action && <Reveal className="shrink-0">{action}</Reveal>}
    </div>
  );
}

export function ProbabilitySplit({
  aiProbability,
  realProbability,
  animate = true,
}: {
  aiProbability: number;
  realProbability: number;
  animate?: boolean;
}) {
  const aiPct = clamp(aiProbability) * 100;
  const realPct = clamp(realProbability) * 100;
  return (
    <div>
      <div className="mb-3 flex items-end justify-between gap-4">
        <div>
          <p className="text-[0.65rem] font-bold tracking-[0.16em] text-[#8f98ba] uppercase">Likely real</p>
          <p className="mt-1 font-display text-2xl font-semibold tracking-[-0.04em] text-cyan-100">
            {formatPercent(realProbability, 0)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[0.65rem] font-bold tracking-[0.16em] text-[#8f98ba] uppercase">Likely synthetic</p>
          <p className="mt-1 font-display text-2xl font-semibold tracking-[-0.04em] text-violet-100">
            {formatPercent(aiProbability, 0)}
          </p>
        </div>
      </div>
      <div className="relative h-3 overflow-hidden rounded-full border border-white/[0.08] bg-white/[0.035]">
        <div className="absolute inset-y-0 left-0 flex" style={{ width: '100%' }}>
          <motion.div
            className="h-full rounded-l-full bg-[linear-gradient(90deg,#0e5c72,#44d8ed)]"
            initial={animate ? { width: 0 } : false}
            animate={{ width: `${realPct}%` }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          />
          <motion.div
            className="h-full bg-[linear-gradient(90deg,#7c5cff,#ff8bd5)]"
            initial={animate ? { width: 0 } : false}
            animate={{ width: `${aiPct}%` }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          />
        </div>
        <span className="absolute top-0 bottom-0 left-[35%] w-px bg-white/35" aria-hidden="true" />
        <span className="absolute top-0 bottom-0 left-[65%] w-px bg-white/35" aria-hidden="true" />
      </div>
      <div className="mt-2 flex justify-between text-[0.62rem] font-semibold tracking-[0.08em] text-[#737d9f]">
        <span>REAL · ≤ 35</span>
        <span>UNCERTAIN · 35–65</span>
        <span>AI · ≥ 65</span>
      </div>
    </div>
  );
}

export function Gauge({
  value,
  label,
  tone = 'violet',
  size = 108,
}: {
  value: number;
  label: string;
  tone?: 'violet' | 'cyan' | 'amber' | 'rose' | 'emerald';
  size?: number;
}) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const pct = clamp(value);
  const stroke = {
    violet: '#b8a6ff',
    cyan: '#76e8ff',
    amber: '#ffd07c',
    rose: '#ff8a9b',
    emerald: '#8cf0bd',
  }[tone];
  return (
    <div className="inline-flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" className="-rotate-90" width={size} height={size} aria-hidden="true">
          <circle cx="50" cy="50" r={radius} fill="none" stroke="rgba(255,255,255,0.075)" strokeWidth="7" />
          <motion.circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke={stroke}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: circumference * (1 - pct) }}
            transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
            style={{ filter: `drop-shadow(0 0 7px ${stroke}88)` }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-[1.55rem] font-semibold tracking-[-0.05em] text-white">
            {formatPercent(value, 0)}
          </span>
          <span className="text-[0.56rem] font-bold tracking-[0.15em] text-[#8d96b8] uppercase">confidence</span>
        </div>
      </div>
      <span className="mt-2 text-xs font-medium text-[#9ea7c7]">{label}</span>
    </div>
  );
}

export function MiniMeter({
  label,
  value,
  hint,
}: {
  label: string;
  value: number;
  hint?: string;
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="font-semibold text-[#c9d0e9]">{label}</span>
        <span className="font-mono text-[0.68rem] text-[#8d97b9]">{hint ?? formatPercent(value, 0)}</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-[#8b7cff] to-[#54e6ff]"
          initial={{ width: 0 }}
          whileInView={{ width: `${clamp(value) * 100}%` }}
          viewport={{ once: true }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>
    </div>
  );
}

export function IndicatorList({ indicators, compact = false }: { indicators: Indicator[]; compact?: boolean }) {
  const tone = (direction: Indicator['direction']) => {
    if (direction === 'ai') return 'bg-[#b9a8ff]';
    if (direction === 'real') return 'bg-[#73e7fb]';
    if (direction === 'risk') return 'bg-[#ff7c8e]';
    return 'bg-[#8f99bb]';
  };
  return (
    <ul className={cn('space-y-3', compact && 'space-y-2.5')}>
      {indicators.map((indicator) => (
        <li key={`${indicator.label}-${indicator.detail.slice(0, 20)}`} className="flex gap-3">
          <span className={cn('mt-[0.42rem] h-1.5 w-1.5 shrink-0 rounded-full', tone(indicator.direction))} />
          <div className="min-w-0">
            <p className="text-[0.82rem] font-semibold leading-5 text-[#edf0ff]">{indicator.label}</p>
            <p className={cn('mt-0.5 text-[0.76rem] leading-5 text-[#8e98ba]', compact && 'line-clamp-2')}>
              {indicator.detail}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  children,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-12 text-center', className)}>
      <span className="glass-soft relative flex h-14 w-14 items-center justify-center rounded-2xl text-[#c2bbff]">
        <span className="absolute inset-0 rounded-2xl bg-violet-500/15 blur-xl" aria-hidden="true" />
        <Icon className="relative h-6 w-6" />
      </span>
      <h3 className="mt-5 font-display text-lg font-semibold tracking-[-0.025em] text-white">{title}</h3>
      <p className="mt-2 max-w-sm text-sm leading-6 text-[#8f99ba]">{description}</p>
      {children && <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}

export function Callout({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: 'neutral' | 'amber' | 'danger' | 'info';
  children: ReactNode;
  className?: string;
}) {
  const styles = {
    neutral: 'border-white/[0.075] bg-white/[0.03] text-[#aeb7d6]',
    amber: 'border-amber-300/20 bg-amber-300/[0.055] text-amber-50/85',
    danger: 'border-rose-300/20 bg-rose-400/[0.06] text-rose-50/85',
    info: 'border-cyan-300/20 bg-cyan-300/[0.05] text-cyan-50/85',
  }[tone];
  return (
    <div className={cn('flex gap-3 rounded-2xl border px-4 py-3.5 text-[0.8rem] leading-6', styles, className)}>
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 opacity-75" />
      <div>{children}</div>
    </div>
  );
}

export function TextLink({
  to,
  children,
  className,
}: {
  to: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link
      to={to}
      className={cn(
        'group inline-flex items-center gap-1.5 text-sm font-semibold text-[#c5bfff] transition-colors hover:text-white',
        className,
      )}
    >
      {children}
      <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
    </Link>
  );
}
