import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

export const IOS_SPRING = { type: 'spring' as const, damping: 30, stiffness: 340, mass: 0.9 };

export const AnimatedNumber: React.FC<{ value: number; className?: string; suffix?: string }> = ({
  value,
  className = '',
  suffix = '',
}) => {
  const [display, setDisplay] = useState(value);
  const currentRef = useRef(value);

  useEffect(() => {
    const start = currentRef.current;
    const end = value;
    if (start === end) return;
    const duration = 420;
    const startTime = performance.now();
    let raf = 0;

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      // easeOutExpo
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      const next = Math.round(start + (end - start) * eased);
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <span className={`tabular-nums ${className}`}>
      {display}
      {suffix}
    </span>
  );
};

export const IosSheet: React.FC<{
  onClose?: () => void;
  children: React.ReactNode;
  fullScreen?: boolean;
}> = ({ onClose, children, fullScreen = false }) => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={onClose}
      className={`fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex justify-center ${
        fullScreen ? 'items-stretch' : 'items-end sm:items-center sm:p-4'
      }`}
    >
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={IOS_SPRING}
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-[402px] bg-black border border-white/10 shadow-[0_-12px_48px_rgba(0,0,0,0.98)] flex flex-col overflow-hidden ${
          fullScreen ? 'h-full' : 'max-h-[92vh] rounded-t-[32px] sm:rounded-[32px]'
        }`}
      >
        {!fullScreen && (
          <div className="pt-2.5 pb-1 flex justify-center shrink-0">
            <div className="w-10 h-1 rounded-full bg-white/20" />
          </div>
        )}
        {children}
      </motion.div>
    </motion.div>
  );
};

export const GlassCard: React.FC<{
  accent?: string;
  className?: string;
  children: React.ReactNode;
  onClick?: () => void;
}> = ({ accent = '#8F47FF', className = '', children, onClick }) => {
  const baseStyle: React.CSSProperties = {
    background: 'linear-gradient(145deg, rgba(6,6,8,0.97), rgba(0,0,0,0.99))',
    boxShadow: `0 10px 28px -8px ${accent}2E, 0 6px 18px rgba(0,0,0,0.95)`,
    borderColor: `${accent}44`,
  };

  if (onClick) {
    return (
      <motion.button
        whileTap={{ scale: 0.97 }}
        transition={{ duration: 0.12 }}
        onClick={onClick}
        style={baseStyle}
        className={`border backdrop-blur-xl text-left ${className}`}
      >
        {children}
      </motion.button>
    );
  }

  return (
    <div style={baseStyle} className={`border backdrop-blur-xl ${className}`}>
      {children}
    </div>
  );
};

export const DualWaveLiquid: React.FC<{
  percent: number;
  gradientId: string;
  topColor: string;
  midColor: string;
  bottomColor: string;
}> = ({ percent, gradientId, topColor, midColor, bottomColor }) => {
  const clamped = Math.max(4, Math.min(100, percent));
  // SVG viewBox 0..200 x 0..200; water top Y moves from 192 (4%) to 0 (100%)
  const topY = 200 - (clamped / 100) * 200;

  return (
    <svg viewBox="0 0 200 200" className="absolute inset-0 w-full h-full pointer-events-none">
      <defs>
        <linearGradient id={gradientId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={topColor} />
          <stop offset="50%" stopColor={midColor} />
          <stop offset="100%" stopColor={bottomColor} />
        </linearGradient>
      </defs>

      {/* Back wave */}
      <g
        style={{
          transform: `translateY(${topY}px)`,
          transition: 'transform 700ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <path
          d="M-200 0 Q-150 -10 -100 0 T0 0 T100 0 T200 0 T300 0 T400 0 L400 240 L-200 240 Z"
          fill={topColor}
          opacity="0.38"
          className="animate-wave-slow"
        />
        {/* Front wave */}
        <path
          d="M-200 4 Q-150 13 -100 4 T0 4 T100 4 T200 4 T300 4 T400 4 L400 240 L-200 240 Z"
          fill={`url(#${gradientId})`}
        />
      </g>
    </svg>
  );
};
