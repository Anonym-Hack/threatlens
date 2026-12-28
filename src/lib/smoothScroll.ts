import Lenis from 'lenis';

let lenis: Lenis | null = null;
let rafId = 0;

export function initSmoothScroll() {
  if (lenis) return;
  lenis = new Lenis({
    lerp: 0.095,
    smoothWheel: true,
    wheelMultiplier: 0.92,
    touchMultiplier: 1.3,
  });
  const raf = (time: number) => {
    lenis?.raf(time);
    rafId = requestAnimationFrame(raf);
  };
  rafId = requestAnimationFrame(raf);
}

export function destroySmoothScroll() {
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
  lenis?.destroy();
  lenis = null;
}

export function pauseSmoothScroll(paused: boolean) {
  if (!lenis) return;
  if (paused) lenis.stop();
  else lenis.start();
}

export function scrollWindowToTop(immediate = true) {
  if (lenis) {
    lenis.scrollTo(0, { immediate, force: true });
  } else {
    window.scrollTo({ top: 0, left: 0, behavior: immediate ? 'auto' : 'smooth' });
  }
}
