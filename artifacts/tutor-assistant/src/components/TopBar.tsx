import { useGetSession } from '@workspace/api-client-react';
import { TutorLogoMark } from '@/pages/SplashScreen';
import { CheckCircle2 } from 'lucide-react';

interface Props {
  sessionId: number | null;
  assistantName: string;
  goal: number;
  onGoHome: () => void;
}

export function TopBar({ sessionId, assistantName, goal, onGoHome }: Props) {
  // Generated hook already disables when id is null (enabled: id !== null && id !== undefined)
  const { data: session } = useGetSession(sessionId as number);
  const answered = session?.questionsAnswered ?? 0;
  const pct = goal > 0 ? Math.min(100, (answered / goal) * 100) : 0;

  return (
    <header className="h-16 border-b border-white/5 bg-[#040b16]/80 backdrop-blur-xl flex items-center justify-between px-4 sm:px-6 shrink-0 sticky top-0 z-20">
      {/* Logo / home button */}
      <button
        onClick={onGoHome}
        aria-label="Go to home"
        className="flex items-center gap-3 group focus:outline-none"
      >
        <div className="transition-transform duration-200 group-hover:scale-110 group-active:scale-95">
          <TutorLogoMark size={36} />
        </div>
        <div className="hidden sm:block">
          <h1 className="text-sm font-semibold text-white tracking-wide leading-none group-hover:text-indigo-300 transition-colors">
            {assistantName}
          </h1>
          <p className="text-[10px] text-indigo-400/70 font-mono tracking-widest uppercase mt-0.5">
            Adaptive Tutor
          </p>
        </div>
      </button>

      {/* Progress display */}
      {sessionId && (
        <div className="flex items-center gap-3 bg-white/[0.02] rounded-full pl-4 pr-5 py-2 border border-white/5 shadow-inner">
          <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400/60 hidden sm:block" />
          <span className="text-[10px] font-mono text-indigo-200/50 uppercase tracking-widest hidden sm:inline">
            Correct
          </span>
          {/* Counter */}
          <span className="text-[11px] font-bold font-mono text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded-md border border-indigo-500/20 tabular-nums">
            {answered}
            <span className="text-indigo-400/40 font-normal"> / {goal}</span>
          </span>
          {/* Progress bar */}
          <div className="w-20 sm:w-28 h-1.5 rounded-full bg-white/5 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-blue-400 transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}
    </header>
  );
}
