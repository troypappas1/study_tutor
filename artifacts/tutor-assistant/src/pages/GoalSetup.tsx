import { motion } from 'framer-motion';
import { TutorLogoMark } from './SplashScreen';
import { Flame, BookOpen, Zap } from 'lucide-react';

interface Level {
  label: string;
  sublabel: string;
  goal: number;
  icon: React.ElementType;
  description: string;
  accent: string;
  glow: string;
  iconBg: string;
}

const LEVELS: Level[] = [
  {
    label: 'Beginner',
    sublabel: '5 correct answers',
    goal: 5,
    icon: BookOpen,
    description: 'Get comfortable. A short, focused session to build confidence.',
    accent: 'border-emerald-500/40 hover:border-emerald-400/60',
    glow: 'hover:shadow-[0_0_30px_rgba(16,185,129,0.15)]',
    iconBg: 'bg-emerald-500/10 text-emerald-400 group-hover:bg-emerald-500 group-hover:text-white',
  },
  {
    label: 'Serious',
    sublabel: '15 correct answers',
    goal: 15,
    icon: Zap,
    description: 'Push your understanding. A solid session for real learning.',
    accent: 'border-indigo-500/40 hover:border-indigo-400/60',
    glow: 'hover:shadow-[0_0_30px_rgba(99,102,241,0.2)]',
    iconBg: 'bg-indigo-500/10 text-indigo-400 group-hover:bg-indigo-500 group-hover:text-white',
  },
  {
    label: 'Intense',
    sublabel: '25 correct answers',
    goal: 25,
    icon: Flame,
    description: 'Maximum effort. For those who want to master the material.',
    accent: 'border-amber-500/40 hover:border-amber-400/60',
    glow: 'hover:shadow-[0_0_30px_rgba(245,158,11,0.15)]',
    iconBg: 'bg-amber-500/10 text-amber-400 group-hover:bg-amber-500 group-hover:text-white',
  },
];

interface Props {
  onSelect: (goal: number) => void;
}

export function GoalSetup({ onSelect }: Props) {
  return (
    <motion.div
      key="goal-setup"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5 }}
      className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#040b16] px-4"
    >
      {/* Ambient glows */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-indigo-600/8 blur-[160px] rounded-full" />
        <div className="absolute bottom-1/4 left-1/4 w-[300px] h-[300px] bg-blue-600/6 blur-[120px] rounded-full" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="relative z-10 flex flex-col items-center w-full max-w-lg"
      >
        {/* Logo */}
        <div className="mb-6">
          <TutorLogoMark size={48} />
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2 tracking-tight text-center">
          Set your session goal
        </h1>
        <p className="text-indigo-200/60 text-sm mb-10 text-center max-w-sm leading-relaxed">
          How many questions do you want to answer correctly? Your progress updates in real time.
        </p>

        <div className="flex flex-col gap-4 w-full">
          {LEVELS.map((level, i) => (
            <motion.button
              key={level.label}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 + i * 0.08, duration: 0.4 }}
              onClick={() => onSelect(level.goal)}
              className={`group flex items-center gap-5 w-full p-5 rounded-2xl bg-white/[0.025] border ${level.accent} ${level.glow} transition-all duration-200 text-left`}
            >
              <div className={`p-3 rounded-xl ${level.iconBg} transition-colors duration-200 shrink-0`}>
                <level.icon className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="font-semibold text-white text-[16px]">{level.label}</span>
                  <span className="text-xs font-mono text-indigo-300/60 bg-white/5 px-2 py-0.5 rounded-md border border-white/5">
                    {level.sublabel}
                  </span>
                </div>
                <p className="text-[13px] text-indigo-200/50 mt-1 leading-snug">{level.description}</p>
              </div>
              <div className="text-indigo-400/30 group-hover:text-indigo-300 transition-colors shrink-0 text-lg">›</div>
            </motion.button>
          ))}
        </div>
      </motion.div>
    </motion.div>
  );
}
