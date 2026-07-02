import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const FULL_TEXT = "Troy's Adaptive Tutor";
const CHAR_DELAY_MS = 75;
const PAUSE_AFTER_MS = 900;

interface Props {
  onComplete: () => void;
}

export function SplashScreen({ onComplete }: Props) {
  const [displayed, setDisplayed] = useState('');
  const [done, setDone] = useState(false);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    let i = 0;
    const interval = setInterval(() => {
      i++;
      setDisplayed(FULL_TEXT.slice(0, i));
      if (i >= FULL_TEXT.length) {
        clearInterval(interval);
        setTimeout(() => {
          setDone(true);
          setTimeout(() => {
            setExiting(true);
            setTimeout(onComplete, 600);
          }, PAUSE_AFTER_MS);
        }, 200);
      }
    }, CHAR_DELAY_MS);
    return () => clearInterval(interval);
  }, [onComplete]);

  return (
    <AnimatePresence>
      {!exiting && (
        <motion.div
          key="splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6, ease: 'easeInOut' }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#040b16] select-none"
        >
          {/* Ambient glows */}
          <div className="fixed inset-0 pointer-events-none overflow-hidden">
            <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-600/10 blur-[160px] rounded-full" />
            <div className="absolute top-2/3 left-1/4 w-[300px] h-[300px] bg-blue-600/8 blur-[120px] rounded-full" />
          </div>

          {/* Logo mark */}
          <motion.div
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            className="mb-10 relative z-10"
          >
            <TutorLogoMark size={72} />
          </motion.div>

          {/* Typewriter text */}
          <div className="relative z-10 font-bold text-3xl sm:text-4xl tracking-tight text-white min-h-[44px] flex items-center">
            <span>{displayed}</span>
            <motion.span
              animate={{ opacity: done ? 0 : [1, 0] }}
              transition={{ repeat: done ? 0 : Infinity, duration: 0.55 }}
              className="ml-0.5 inline-block w-[3px] h-[1.1em] bg-indigo-400 rounded-sm align-middle"
            />
          </div>

          {/* Subtitle */}
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: done ? 0.5 : 0 }}
            transition={{ duration: 0.5 }}
            className="relative z-10 mt-3 text-sm text-indigo-300/70 font-mono tracking-widest uppercase"
          >
            AI-Powered Learning
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function TutorLogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="lg1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#818cf8" />
          <stop offset="100%" stopColor="#3b82f6" />
        </linearGradient>
        <linearGradient id="lg2" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#2563eb" />
        </linearGradient>
      </defs>
      {/* Outer rounded square */}
      <rect width="40" height="40" rx="10" fill="url(#lg2)" opacity="0.15" />
      <rect x="0.5" y="0.5" width="39" height="39" rx="9.5" stroke="url(#lg1)" strokeOpacity="0.4" />
      {/* Neural / brain nodes */}
      {/* Central node */}
      <circle cx="20" cy="20" r="3.5" fill="url(#lg1)" />
      {/* Outer nodes */}
      <circle cx="20" cy="9" r="2.5" fill="url(#lg1)" opacity="0.9" />
      <circle cx="20" cy="31" r="2.5" fill="url(#lg1)" opacity="0.9" />
      <circle cx="9" cy="20" r="2.5" fill="url(#lg1)" opacity="0.9" />
      <circle cx="31" cy="20" r="2.5" fill="url(#lg1)" opacity="0.9" />
      <circle cx="12" cy="12" r="2" fill="url(#lg1)" opacity="0.7" />
      <circle cx="28" cy="12" r="2" fill="url(#lg1)" opacity="0.7" />
      <circle cx="12" cy="28" r="2" fill="url(#lg1)" opacity="0.7" />
      <circle cx="28" cy="28" r="2" fill="url(#lg1)" opacity="0.7" />
      {/* Connection lines */}
      <line x1="20" y1="16.5" x2="20" y2="11.5" stroke="url(#lg1)" strokeWidth="1" strokeOpacity="0.6" />
      <line x1="20" y1="23.5" x2="20" y2="28.5" stroke="url(#lg1)" strokeWidth="1" strokeOpacity="0.6" />
      <line x1="16.5" y1="20" x2="11.5" y2="20" stroke="url(#lg1)" strokeWidth="1" strokeOpacity="0.6" />
      <line x1="23.5" y1="20" x2="28.5" y2="20" stroke="url(#lg1)" strokeWidth="1" strokeOpacity="0.6" />
      <line x1="17.5" y1="17.5" x2="13.5" y2="13.5" stroke="url(#lg1)" strokeWidth="1" strokeOpacity="0.45" />
      <line x1="22.5" y1="17.5" x2="26.5" y2="13.5" stroke="url(#lg1)" strokeWidth="1" strokeOpacity="0.45" />
      <line x1="17.5" y1="22.5" x2="13.5" y2="26.5" stroke="url(#lg1)" strokeWidth="1" strokeOpacity="0.45" />
      <line x1="22.5" y1="22.5" x2="26.5" y2="26.5" stroke="url(#lg1)" strokeWidth="1" strokeOpacity="0.45" />
    </svg>
  );
}
