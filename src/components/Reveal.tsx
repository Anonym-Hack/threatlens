import { motion, type Variants } from 'motion/react';
import type { ReactNode } from 'react';
import { useApp } from '../context/AppContext';
import { cn } from '../lib/utils';

export function Reveal({
  children,
  className,
  delay = 0,
  y = 26,
  once = true,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  once?: boolean;
}) {
  const { settings } = useApp();
  return (
    <motion.div
      className={className}
      initial={settings.motionEffects ? { opacity: 0, y } : false}
      whileInView={settings.motionEffects ? { opacity: 1, y: 0 } : undefined}
      viewport={{ once, margin: '-70px 0px -40px 0px' }}
      transition={{ duration: 0.72, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}

export const staggerContainer: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08 } },
};

export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.65, ease: [0.16, 1, 0.3, 1] } },
};

export function Stagger({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const { settings } = useApp();
  return (
    <motion.div
      className={cn(className)}
      variants={staggerContainer}
      initial={settings.motionEffects ? 'hidden' : false}
      whileInView={settings.motionEffects ? 'show' : undefined}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ delayChildren: delay }}
    >
      {children}
    </motion.div>
  );
}
