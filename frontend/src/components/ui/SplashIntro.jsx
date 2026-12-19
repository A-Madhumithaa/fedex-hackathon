import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export function SplashIntro({ onDone }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
      onDone?.();
    }, 1150);
    return () => clearTimeout(timer);
  }, [onDone]);

  const skip = () => {
    setVisible(false);
    onDone?.();
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
          onClick={skip}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#050816] cursor-pointer"
        >
          <motion.div
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className="flex flex-col items-center"
          >
            <div className="relative h-16 w-16 rounded-2xl bg-nexora-hero border border-nexora-cyan/40 flex items-center justify-center shadow-glow-cyan">
              <svg viewBox="0 0 32 32" className="h-9 w-9">
                <defs>
                  <linearGradient id="splashG" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#22D3EE" />
                    <stop offset="55%" stopColor="#6366F1" />
                    <stop offset="100%" stopColor="#8B5CF6" />
                  </linearGradient>
                </defs>
                <path
                  d="M7 22V10l9 12V10l9 12"
                  stroke="url(#splashG)"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
                <circle cx="16" cy="9" r="2.2" fill="#22D3EE" />
              </svg>
            </div>
            <h1 className="mt-4 font-display text-2xl font-bold tracking-[0.18em] text-gradient-kpi">
              NEXORA AI
            </h1>
            <p className="mt-1 text-[11px] uppercase tracking-[0.22em] text-nexora-muted">
              One Intelligence · Multiple Agents · One Root Cause
            </p>
            <div className="mt-5 h-1 w-44 rounded-full bg-white/[0.08] overflow-hidden">
              <motion.div
                initial={{ width: '0%' }}
                animate={{ width: '100%' }}
                transition={{ duration: 0.95, ease: 'easeInOut' }}
                className="h-full bg-nexora-accent"
              />
            </div>
          </motion.div>
          <span className="absolute bottom-6 text-[10px] uppercase tracking-widest text-nexora-muted">
            Click anywhere to skip
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
