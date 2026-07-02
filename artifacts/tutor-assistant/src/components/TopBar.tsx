import { Slider } from '@/components/ui/slider';
import { useUpdateProgress, useGetSession } from '@workspace/api-client-react';
import { useState, useEffect } from 'react';

export function TopBar({ sessionId, assistantName }: { sessionId: number | null, assistantName: string }) {
  const { data: session } = useGetSession(sessionId!, { query: { enabled: !!sessionId } });
  const updateProgress = useUpdateProgress();
  const [goal, setGoal] = useState<number>(10);
  
  useEffect(() => {
    if (session?.questionGoal) setGoal(session.questionGoal);
  }, [session?.questionGoal]);

  const handleGoalChange = (val: number[]) => {
    setGoal(val[0]);
  };
  
  const handleGoalCommit = (val: number[]) => {
    if (sessionId) {
      updateProgress.mutate({ id: sessionId, data: { questionGoal: val[0] } });
    }
  };

  return (
    <header className="h-16 border-b border-white/5 bg-[#040b16]/80 backdrop-blur-xl flex items-center justify-between px-4 sm:px-6 shrink-0 sticky top-0 z-20">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-indigo-500/10 flex items-center justify-center border border-indigo-500/30 shadow-[0_0_15px_rgba(99,102,241,0.2)]">
          <span className="text-indigo-400 font-bold text-sm">{assistantName.charAt(0)}</span>
        </div>
        <div>
          <h1 className="text-sm font-semibold text-white tracking-wide">{assistantName}</h1>
          <p className="text-[10px] text-indigo-400/80 font-mono tracking-widest uppercase mt-0.5">Adaptive Tutor</p>
        </div>
      </div>
      
      {sessionId && (
        <div className="flex items-center gap-4 bg-white/[0.02] rounded-full pl-4 pr-5 py-2.5 border border-white/5 shadow-inner">
          <div className="hidden sm:flex text-[10px] font-mono text-indigo-200/60 uppercase tracking-widest items-center gap-2">
            <span>Goal Progress</span>
            <span className="text-indigo-300 font-bold bg-indigo-500/10 px-2 py-0.5 rounded-md border border-indigo-500/20">{session?.questionsAnswered || 0} / {goal}</span>
          </div>
          <div className="sm:hidden text-[10px] font-mono text-indigo-300 font-bold">
            {session?.questionsAnswered || 0} / {goal}
          </div>
          <div className="w-20 sm:w-28 px-1">
            <Slider 
              value={[goal]}
              min={1}
              max={50}
              step={1}
              onValueChange={handleGoalChange}
              onValueCommit={handleGoalCommit}
            />
          </div>
        </div>
      )}
    </header>
  );
}
