import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Router as WouterRouter } from 'wouter';
import { useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { SplashScreen } from '@/pages/SplashScreen';
import { GoalSetup } from '@/pages/GoalSetup';
import { ChatApp } from '@/pages/ChatApp';

const queryClient = new QueryClient();

type Phase = 'splash' | 'goal' | 'chat';

function AppShell() {
  const [phase, setPhase] = useState<Phase>('splash');
  const [goal, setGoal] = useState<number>(10);

  const handleSplashDone = () => setPhase('goal');
  const handleGoalSelect = (g: number) => { setGoal(g); setPhase('chat'); };
  const handleGoHome = () => setPhase('goal');

  return (
    <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <AnimatePresence mode="wait">
        {phase === 'splash' && (
          <SplashScreen key="splash" onComplete={handleSplashDone} />
        )}
        {phase === 'goal' && (
          <GoalSetup key="goal" onSelect={handleGoalSelect} />
        )}
        {phase === 'chat' && (
          <ChatApp key={`chat-${goal}`} goal={goal} onGoHome={handleGoHome} />
        )}
      </AnimatePresence>
    </WouterRouter>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AppShell />
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
