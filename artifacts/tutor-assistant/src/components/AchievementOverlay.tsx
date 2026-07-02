import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy } from 'lucide-react';

function playAchievementSound() {
  const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioContextClass) return;
  const ctx = new AudioContextClass();
  
  // A triumphant, ascending synth bell sequence: C5 -> E5 -> G5
  const notes = [
    { freq: 523.25, time: 0 }, 
    { freq: 659.25, time: 0.12 }, 
    { freq: 783.99, time: 0.24 }  
  ];
  
  notes.forEach(note => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = 'sine';
    osc.frequency.value = note.freq;
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    const startTime = ctx.currentTime + note.time;
    osc.start(startTime);
    
    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(0.5, startTime + 0.02);
    gain.gain.linearRampToValueAtTime(0, startTime + 0.15);
    
    osc.stop(startTime + 0.15);
  });
}

export function AchievementOverlay({ show, onDismiss }: { show: boolean, onDismiss: () => void }) {
  useEffect(() => {
    if (show) {
      playAchievementSound();
      const timer = setTimeout(() => {
        onDismiss();
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [show, onDismiss]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040b16]/80 backdrop-blur-md"
          onClick={onDismiss}
        >
          <motion.div
            initial={{ scale: 0.8, y: 50 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.8, y: 20 }}
            className="flex flex-col items-center justify-center p-10 rounded-[2rem] bg-gradient-to-b from-indigo-900/40 to-blue-900/20 border border-indigo-500/30 shadow-[0_0_80px_rgba(99,102,241,0.3)] relative overflow-hidden"
          >
            {/* Sparkle background elements */}
            <div className="absolute top-0 left-1/4 w-32 h-32 bg-amber-500/20 rounded-full blur-[50px]"></div>
            <div className="absolute bottom-0 right-1/4 w-32 h-32 bg-indigo-500/20 rounded-full blur-[50px]"></div>

            <motion.div
              animate={{ rotate: [0, -10, 10, -10, 10, 0] }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="relative z-10"
            >
              <Trophy className="w-24 h-24 text-amber-400 mb-6 drop-shadow-[0_0_20px_rgba(251,191,36,0.6)]" />
            </motion.div>
            
            <h2 className="text-4xl font-bold text-white mb-3 tracking-tight relative z-10 text-center">
              Goal Reached! 🎯
            </h2>
            
            <p className="text-indigo-200/80 text-lg relative z-10 text-center font-medium max-w-sm">
              You completed your study goal for this session. Great focus.
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
