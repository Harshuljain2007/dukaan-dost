import React, { useEffect } from 'react';
import { motion } from 'motion/react';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(onComplete, prefersReduced ? 120 : 1450);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <motion.div
      role="status"
      aria-label="Loading Dukaan Dost"
      onClick={onComplete}
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.02 }}
      transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#F4F5F7] dark:bg-[#0D0E10] px-6 cursor-pointer select-none"
    >
      {/* Subtle Obsidian & Cyan Ambient Glow */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.85 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute -top-28 -left-24 h-80 w-80 rounded-full bg-[#0097B2]/12 dark:bg-[#0097B2]/14 blur-3xl"
      />
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.85 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.75, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute -bottom-28 -right-24 h-80 w-80 rounded-full bg-[#C8E051]/10 dark:bg-[#C8E051]/10 blur-3xl"
      />

      {/* Center Emblem & Brand Reveal */}
      <div className="relative z-10 flex flex-col items-center text-center">
        <motion.div
          initial={{ scale: 0.8, opacity: 0, y: 12 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 24 }}
          className="flex h-20 w-20 items-center justify-center rounded-2xl border border-[#D8DCE2] dark:border-[#2A2E35] bg-white dark:bg-[#191B1E] shadow-xl"
        >
          <div className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-[#0097B2] text-white font-display text-xl font-bold tracking-tight">
            <span>DD</span>
            <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-[#C8E051]" />
          </div>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="mt-6 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#14171A] dark:text-white"
        >
          Dukaan Dost
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, delay: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="mt-2 text-sm text-[#606773] dark:text-[#8E95A2]"
        >
          Inventory &amp; Expiry Intelligence · ₹ INR
        </motion.p>

        {/* Crisp Progress Bar */}
        <div className="mt-7 h-1.5 w-44 overflow-hidden rounded-full bg-[#E1E4E8] dark:bg-[#23262B]">
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
            className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#0097B2] via-[#2AD4A5] to-[#C8E051]"
          />
        </div>
      </div>
    </motion.div>
  );
};
