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
