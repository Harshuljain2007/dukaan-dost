import React, { useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';

/* -------------------------------------------------------------------------- */
/* 1. MagneticButton — subtle cursor-tracking magnetic pull + spring scale    */
/* -------------------------------------------------------------------------- */
interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  strength?: number;
  children: React.ReactNode;
}

export const MagneticButton: React.FC<MagneticButtonProps> = ({
  strength = 0.22,
  className = '',
  children,
  onClick,
  disabled,
  type = 'button',
  ...rest
}) => {
  const ref = useRef<HTMLButtonElement | null>(null);
  const prefersReduced = useReducedMotion();

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 320, damping: 22, mass: 0.5 });
  const springY = useSpring(y, { stiffness: 320, damping: 22, mass: 0.5 });

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (prefersReduced || disabled || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const relX = e.clientX - (rect.left + rect.width / 2);
    const relY = e.clientY - (rect.top + rect.height / 2);
    x.set(Math.max(-8, Math.min(8, relX * strength)));
    y.set(Math.max(-6, Math.min(6, relY * strength)));
  };

  const handleMouseLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={disabled}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={prefersReduced ? undefined : { x: springX, y: springY }}
      whileHover={prefersReduced || disabled ? undefined : { scale: 1.03 }}
      whileTap={prefersReduced || disabled ? undefined : { scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 450, damping: 26 }}
      className={className}
      {...(rest as Record<string, unknown>)}
    >
      {children}
    </motion.button>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. TiltCard — subtle 3D perspective tilt + cursor-following radial glow    */
/* -------------------------------------------------------------------------- */
interface TiltCardProps {
  children: React.ReactNode;
  className?: string;
  glowColor?: string;
  maxTilt?: number;
  onClick?: () => void;
  asButton?: boolean;
}

export const TiltCard: React.FC<TiltCardProps> = ({
  children,
  className = '',
  glowColor = 'rgba(0, 151, 178, 0.16)',
  maxTilt = 4.5,
  onClick,
  asButton = false,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();

  const rotateX = useMotionValue(0);
  const rotateY = useMotionValue(0);
  const mouseX = useMotionValue(-200);
  const mouseY = useMotionValue(-200);

  const springRX = useSpring(rotateX, { stiffness: 260, damping: 22 });
  const springRY = useSpring(rotateY, { stiffness: 260, damping: 22 });
  const glowBg = useMotionTemplate`radial-gradient(240px circle at ${mouseX}px ${mouseY}px, ${glowColor}, transparent 75%)`;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReduced || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    mouseX.set(px);
    mouseY.set(py);

    const normX = (px / rect.width - 0.5) * 2;
    const normY = (py / rect.height - 0.5) * 2;
    rotateX.set(-normY * maxTilt);
    rotateY.set(normX * maxTilt);
  };

  const handleMouseLeave = () => {
    rotateX.set(0);
    rotateY.set(0);
    mouseX.set(-200);
    mouseY.set(-200);
  };

  return (
    <motion.div
      ref={ref}
      role={asButton ? 'button' : undefined}
      tabIndex={asButton ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        asButton && onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={
        prefersReduced
          ? undefined
          : {
              perspective: 900,
              rotateX: springRX,
              rotateY: springRY,
              transformStyle: 'preserve-3d',
            }
      }
      whileHover={prefersReduced ? undefined : { y: -2 }}
      whileTap={asButton && !prefersReduced ? { scale: 0.985 } : undefined}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className={`group relative overflow-hidden ${className}`}
    >
      {/* Subtle interactive radial hover glow */}
      {!prefersReduced && (
        <motion.div
          aria-hidden="true"
          style={{ background: glowBg }}
          className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
        />
      )}
      <div className="relative z-10 h-full">{children}</div>
    </motion.div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. AnimatedTooltip — crisp spring tooltip for rail icons & quick actions   */
/* -------------------------------------------------------------------------- */
interface AnimatedTooltipProps {
  label: string;
  side?: 'right' | 'top' | 'bottom';
  children: React.ReactNode;
}

export const AnimatedTooltip: React.FC<AnimatedTooltipProps> = ({
  label,
  side = 'right',
  children,
}) => {
  const [open, setOpen] = useState(false);

  const posClass =
    side === 'right'
      ? 'left-full top-1/2 -translate-y-1/2 ml-2.5'
      : side === 'top'
        ? 'bottom-full left-1/2 -translate-x-1/2 mb-2'
        : 'top-full left-1/2 -translate-x-1/2 mt-2';

  const initialMotion =
    side === 'right'
      ? { opacity: 0, x: -6, scale: 0.94 }
      : side === 'top'
        ? { opacity: 0, y: 5, scale: 0.94 }
        : { opacity: 0, y: -5, scale: 0.94 };

  return (
    <div
      className="relative inline-flex items-center justify-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
      <AnimatePresence>
        {open && (
          <motion.span
            role="tooltip"
            initial={initialMotion}
            animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
            exit={initialMotion}
            transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            className={`pointer-events-none absolute z-50 whitespace-nowrap rounded-lg border border-[#2E333B] bg-[#141619] px-2.5 py-1.5 text-[11px] font-medium text-white shadow-xl ${posClass}`}
          >
            {label}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. AnimatedCounter — smooth spring-interpolated KPI number counter         */
/* -------------------------------------------------------------------------- */
interface AnimatedCounterProps {
  value: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  prefix = '',
  suffix = '',
  className = '',
}) => {
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = React.useState(value);
  const prevRef = useRef(value);

  React.useEffect(() => {
    if (prefersReduced) {
      setDisplay(value);
      prevRef.current = value;
      return;
    }
    const startVal = prevRef.current;
    const endVal = value;
    if (startVal === endVal) return;

    const duration = 420;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(startVal + (endVal - startVal) * eased);
      setDisplay(current);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = endVal;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, prefersReduced]);

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {display.toLocaleString('en-IN')}
      {suffix}
    </span>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. SkeletonCard — clean dark/light loading skeleton                        */
/* -------------------------------------------------------------------------- */
export const SkeletonCard: React.FC<{ className?: string }> = ({ className = 'h-28' }) => (
  <div
    className={`animate-pulse rounded-[16px] border border-slate-200 dark:border-[#24292E] bg-slate-100/80 dark:bg-[#15181C] p-5 ${className}`}
  >
    <div className="h-3 w-24 rounded bg-slate-200 dark:bg-[#23282E]" />
    <div className="mt-4 h-7 w-32 rounded bg-slate-200 dark:bg-[#2A3038]" />
    <div className="mt-3 h-2.5 w-40 rounded bg-slate-200/80 dark:bg-[#1E2228]" />
  </div>
);

