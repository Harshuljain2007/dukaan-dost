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
    const timer = window.setTimeout(onComplete, prefersReduced ? 120 : 1550);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <motion.div
      role="status"
      aria-label="Loading Dukaan Dost"
      onClick={onComplete}
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.03 }}
      transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#F9F8FC] dark:bg-[#11131C] px-6 cursor-pointer select-none"
    >
      {/* Soft Pastel Ambient Washes */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.85 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#DFF3EA]/80 dark:bg-[#1C382F]/45 blur-3xl"
      />
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.85 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-[#ECE6FB]/90 dark:bg-[#272042]/50 blur-3xl"
      />
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.7 }}
        transition={{ duration: 0.9 }}
        className="pointer-events-none absolute top-1/3 right-1/4 h-56 w-56 rounded-full bg-[#FDEEEB]/75 dark:bg-[#382028]/35 blur-3xl"
      />

      {/* Center Emblem & Brand Reveal */}
      <div className="relative z-10 flex flex-col items-center text-center">
        <motion.div
          initial={{ scale: 0.78, opacity: 0, y: 12 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 24 }}
          className="flex h-20 w-20 items-center justify-center rounded-3xl border border-[#CBEAD9] dark:border-[#2C5446] bg-[#EBF7F1] dark:bg-[#192D26] shadow-sm"
        >
          <svg
            viewBox="0 0 64 64"
            className="h-11 w-11"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <motion.path
              d="M17 25h30l-3.2 23a3 3 0 0 1-3 2.6H23.2a3 3 0 0 1-3-2.6L17 25Z"
              fill="#2D7A5F"
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.45, delay: 0.12 }}
            />
            <motion.path
              d="M24 25v-4.5a8 8 0 0 1 16 0V25"
              stroke="#14533C"
              className="dark:stroke-[#8CE0BD]"
              strokeWidth="4"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.55, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
            />
            <motion.path
              d="M26 36.5h12M26 42h8"
              stroke="#EBF7F1"
              strokeWidth="3"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.45, delay: 0.35 }}
            />
          </svg>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="mt-6 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1F2430] dark:text-[#F8F7FC]"
        >
          Dukaan Dost
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.34, ease: [0.16, 1, 0.3, 1] }}
          className="mt-2 text-sm text-[#5B6070] dark:text-[#B5B9CC]"
        >
          आपकी दुकान का स्मार्ट स्टॉक दोस्त · Morning Action Assistant (₹)
        </motion.p>

        {/* Smooth Pastel Progress Bar */}
        <div className="mt-8 h-1.5 w-44 overflow-hidden rounded-full bg-[#ECE7F7] dark:bg-[#23273A]">
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 1.25, ease: [0.22, 1, 0.36, 1] }}
            className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#2D7A5F] via-[#7A63B8] to-[#2D7A5F] dark:from-[#8CE0BD] dark:via-[#C4B5FD] dark:to-[#8CE0BD]"
          />
        </div>
      </div>
    </motion.div>
  );
};
