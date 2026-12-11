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
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#EBDFD7] dark:bg-[#12100E] px-6 cursor-pointer select-none"
    >
      {/* Subtle Warm Coral & Gold Ambient Glow */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.85 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute -top-28 -left-24 h-80 w-80 rounded-full bg-[#E65F2B]/14 blur-3xl"
      />
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.85 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.75, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute -bottom-28 -right-24 h-80 w-80 rounded-full bg-[#F0C274]/22 blur-3xl"
      />

      {/* Center Emblem & Brand Reveal */}
      <div className="relative z-10 flex flex-col items-center text-center">
        <motion.div
          initial={{ scale: 0.8, opacity: 0, y: 12 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 24 }}
          className="flex h-20 w-20 items-center justify-center rounded-3xl bg-[#060606] shadow-xl"
        >
          <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-[#E65F2B] text-white font-display text-xl font-bold tracking-tight">
            <span>DD</span>
          </div>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="mt-6 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#060606] dark:text-[#F5EFEA]"
        >
          Dukaan Dost
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, delay: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="mt-2 text-sm text-[#6B5E55] dark:text-[#A3968D]"
        >
          Inventory &amp; Expiry Intelligence · ₹ INR
        </motion.p>

        {/* Crisp Coral Progress Bar */}
        <div className="mt-7 h-1.5 w-44 overflow-hidden rounded-full bg-[#D9C9BF] dark:bg-[#2A2420]">
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
            className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#E65F2B] via-[#F0C274] to-[#1A932E]"
          />
        </div>
      </div>
    </motion.div>
  );
};
