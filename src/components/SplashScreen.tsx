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
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#0D0F10] px-6 cursor-pointer select-none"
    >
      {/* Subtle Teal & Lime Ambient Glow */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.85 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute -top-28 -left-24 h-80 w-80 rounded-full bg-[#0097B2]/18 blur-3xl"
      />
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.85 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.75, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute -bottom-28 -right-24 h-80 w-80 rounded-full bg-[#C8EA60]/14 blur-3xl"
      />

      {/* Center Emblem & Brand Reveal */}
      <div className="relative z-10 flex flex-col items-center text-center">
        <motion.div
          initial={{ scale: 0.8, opacity: 0, y: 12 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 24 }}
          className="relative flex h-20 w-20 items-center justify-center rounded-2xl border border-[#23272E] bg-[#14171A] shadow-2xl"
        >
          <span className="font-display text-2xl font-bold tracking-tight text-white">DD</span>
          <span className="absolute -top-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-lg bg-[#0097B2] text-xs font-bold text-white shadow-lg shadow-[#0097B2]/40">
            +
          </span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="mt-6 font-display text-3xl sm:text-4xl font-bold tracking-tight text-white"
        >
          Dukaan Dost
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, delay: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="mt-2 text-sm text-[#8E96A4]"
        >
          Inventory &amp; Expiry Intelligence · ₹ INR
        </motion.p>

        {/* Crisp Teal-to-Lime Progress Bar */}
        <div className="mt-7 h-1.5 w-44 overflow-hidden rounded-full bg-[#1E2227]">
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
            className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#0097B2] via-[#1DD3B0] to-[#C8EA60]"
          />
        </div>
      </div>
    </motion.div>
  );
};
