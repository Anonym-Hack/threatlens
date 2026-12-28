import { motion, useScroll, useSpring } from 'motion/react';
import { useEffect, useLayoutEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import {
  destroySmoothScroll,
  initSmoothScroll,
  scrollWindowToTop,
} from '../lib/smoothScroll';
import { Footer } from './Footer';
import { Header } from './Header';

function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 26, mass: 0.3 });
  return (
    <motion.div
      className="fixed inset-x-0 top-0 z-[60] h-[2px] origin-left bg-[linear-gradient(90deg,#8b7cff,#54e6ff_55%,#ff8ad6)] shadow-[0_0_18px_rgba(112,226,255,0.55)]"
      style={{ scaleX }}
      aria-hidden="true"
    />
  );
}

export function AppShell() {
  const { settings } = useApp();
  const location = useLocation();

  useEffect(() => {
    if (settings.motionEffects && settings.smoothScroll) initSmoothScroll();
    else destroySmoothScroll();
    return () => destroySmoothScroll();
  }, [settings.motionEffects, settings.smoothScroll]);

  useLayoutEffect(() => {
    let frame = 0;
    frame = requestAnimationFrame(() => {
      scrollWindowToTop(true);
      frame = requestAnimationFrame(() => scrollWindowToTop(true));
    });
    return () => cancelAnimationFrame(frame);
  }, [location.pathname]);

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      <ScrollProgress />
      <Header />
      <main className="relative flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
