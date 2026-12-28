import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'motion/react';
import {
  ArrowUpRight,
  BookOpenText,
  ChevronDown,
  Cpu,
  Film,
  History,
  ImagePlus,
  Menu,
  ScanLine,
  Settings,
  Sparkles,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { pauseSmoothScroll } from '../lib/smoothScroll';
import { cn } from '../lib/utils';
import { Logo } from './Logo';

interface NavItem {
  label: string;
  to: string;
  description: string;
  icon: LucideIcon;
}

const PRIMARY_LINKS = [
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'Media Lab', to: '/detect' },
  { label: 'File Screen', to: '/analyze' },
];

const CREATE_ITEMS: NavItem[] = [
  {
    label: 'Image Studio',
    to: '/generate/image',
    description: 'Compose a local concept poster from a prompt.',
    icon: ImagePlus,
  },
  {
    label: 'Motion Studio',
    to: '/generate/video',
    description: 'Render a short motion study, right in the browser.',
    icon: Film,
  },
];

const EXPLORE_ITEMS: NavItem[] = [
  {
    label: 'Technology',
    to: '/technology',
    description: 'How the local pipeline, rules and UI fit together.',
    icon: Cpu,
  },
  {
    label: 'Model Card',
    to: '/model',
    description: 'What the signal engine measures — and what it cannot.',
    icon: BookOpenText,
  },
  {
    label: 'Report Library',
    to: '/history',
    description: 'Reopen, export or remove your local analyses.',
    icon: History,
  },
];

function isPathActive(pathname: string, to: string) {
  if (to === '/') return pathname === '/';
  return pathname === to || pathname.startsWith(`${to}/`);
}

function DesktopMenu({
  label,
  items,
  active,
}: {
  label: string;
  items: NavItem[];
  active: boolean;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const location = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const handlePointer = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div
      ref={wrapRef}
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        type="button"
        className="nav-link"
        data-active={active}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((value) => !value)}
      >
        {label}
        <ChevronDown
          className={cn('h-3.5 w-3.5 opacity-70 transition-transform duration-300', open && 'rotate-180')}
        />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.985 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="absolute top-full left-1/2 w-[22rem] -translate-x-1/2 pt-3"
          >
            <div className="glass overflow-hidden rounded-[1.4rem] p-2.5 shadow-[0_28px_80px_rgba(0,0,0,0.55)]">
              {items.map((item) => {
                const activeItem = isPathActive(location.pathname, item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={cn(
                      'group flex items-start gap-3 rounded-2xl px-3 py-3 transition-colors',
                      activeItem ? 'bg-white/[0.07]' : 'hover:bg-white/[0.055]',
                    )}
                  >
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.045] text-[#c5beff] transition-colors group-hover:border-white/15 group-hover:text-white">
                      <item.icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-3 text-sm font-semibold text-white">
                        {item.label}
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#7e89ae] transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" />
                      </span>
                      <span className="mt-1 block text-[0.74rem] leading-5 text-[#8d97ba]">{item.description}</span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Header() {
  const location = useLocation();
  const isHome = location.pathname === '/';
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useMotionValueEvent(scrollY, 'change', (value) => {
    setScrolled(value > 18);
  });

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    pauseSmoothScroll(true);
    return () => {
      document.body.style.overflow = previousOverflow;
      pauseSmoothScroll(false);
    };
  }, [mobileOpen]);

  const createActive = isPathActive(location.pathname, '/generate/image') || isPathActive(location.pathname, '/generate/video');
  const exploreActive =
    isPathActive(location.pathname, '/technology') ||
    isPathActive(location.pathname, '/model') ||
    isPathActive(location.pathname, '/history') ||
    isPathActive(location.pathname, '/report');
  const solid = scrolled || !isHome || mobileOpen;

  return (
    <>
      <header
        className={cn(
          'fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,box-shadow,backdrop-filter] duration-500',
          solid
            ? 'border-b border-white/[0.065] bg-[#06070f]/72 shadow-[0_10px_40px_rgba(0,0,0,0.24)] backdrop-blur-2xl'
            : 'border-b border-transparent bg-transparent',
        )}
      >
        <div className="container-shell flex h-[74px] items-center gap-3">
          <Link to="/" aria-label="ThreatLens home" className="group shrink-0">
            <Logo />
          </Link>

          <nav className="ml-2 hidden items-center gap-0.5 lg:flex" aria-label="Primary navigation">
            {PRIMARY_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="nav-link"
                data-active={isPathActive(location.pathname, item.to)}
              >
                {item.label}
              </Link>
            ))}
            <DesktopMenu label="Create" items={CREATE_ITEMS} active={createActive} />
            <DesktopMenu label="Explore" items={EXPLORE_ITEMS} active={exploreActive} />
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <Link
              to="/settings"
              aria-label="Open settings"
              className="icon-btn hidden sm:inline-flex"
              data-active={isPathActive(location.pathname, '/settings')}
            >
              <Settings className="h-[1.05rem] w-[1.05rem]" />
            </Link>
            <Link to="/detect" className="btn btn-primary btn-sm hidden sm:inline-flex">
              <span className="btn-label">Start scan</span>
              <ScanLine className="btn-icon h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              className="icon-btn lg:hidden"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((value) => !value)}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="fixed inset-x-0 top-[74px] bottom-0 z-40 overflow-y-auto bg-[#06070f]/94 backdrop-blur-2xl lg:hidden"
          >
            <div className="container-shell flex min-h-full flex-col py-6">
              <div className="space-y-1">
                {PRIMARY_LINKS.map((item) => {
                  const active = isPathActive(location.pathname, item.to);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={cn(
                        'flex items-center justify-between rounded-2xl px-4 py-3.5 font-display text-lg font-medium tracking-[-0.02em]',
                        active ? 'bg-white/[0.07] text-white' : 'text-[#b3bbd9]',
                      )}
                    >
                      {item.label}
                      <ArrowUpRight className="h-4 w-4 opacity-50" />
                    </Link>
                  );
                })}
              </div>

              <div className="my-5 divider-glow" />
              <p className="px-4 text-[0.65rem] font-bold tracking-[0.18em] text-[#7781a4] uppercase">Create</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {CREATE_ITEMS.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="glass-soft flex items-center gap-3 rounded-2xl p-3.5"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.055] text-[#c4bcff]">
                      <item.icon className="h-[1.1rem] w-[1.1rem]" />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-white">{item.label}</span>
                      <span className="mt-0.5 block text-[0.7rem] text-[#8892b4]">{item.description}</span>
                    </span>
                  </Link>
                ))}
              </div>

              <div className="my-5 divider-glow" />
              <p className="px-4 text-[0.65rem] font-bold tracking-[0.18em] text-[#7781a4] uppercase">Explore</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {EXPLORE_ITEMS.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="glass-soft flex items-center gap-3 rounded-2xl p-3.5"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.055] text-[#c4bcff]">
                      <item.icon className="h-[1.1rem] w-[1.1rem]" />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-white">{item.label}</span>
                      <span className="mt-0.5 block text-[0.7rem] text-[#8892b4]">{item.description}</span>
                    </span>
                  </Link>
                ))}
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3">
                <Link to="/settings" className="btn btn-glass">
                  <Settings className="h-4 w-4" />
                  Settings
                </Link>
                <Link to="/detect" className="btn btn-primary">
                  <Sparkles className="btn-icon h-4 w-4" />
                  Start scan
                </Link>
              </div>

              <div className="mt-auto flex items-center justify-center gap-2 pt-8 text-[0.68rem] text-[#737d9f]">
                <span className="status-dot" />
                Local-first · your media stays in this browser
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
