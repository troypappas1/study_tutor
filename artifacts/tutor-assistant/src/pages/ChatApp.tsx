import { useEffect, useState, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { 
  useGetChatConfig, 
  useCreateSession, 
  useListMessages, 
  getListMessagesQueryKey,
  useGetSession,
  getGetSessionQueryKey
} from '@workspace/api-client-react';
import { TopBar } from '@/components/TopBar';
import { ChatInput } from '@/components/ChatInput';
import { MessageItem } from '@/components/MessageItem';
import { AchievementOverlay } from '@/components/AchievementOverlay';
import { Zap, BookOpen, BrainCircuit } from 'lucide-react';
import { motion } from 'framer-motion';

const CORRECT_TOKEN = '[CORRECT]';

interface Props {
  goal: number;
  onGoHome: () => void;
}

export function ChatApp({ goal, onGoHome }: Props) {
  const queryClient = useQueryClient();
  const { data: config } = useGetChatConfig();
  const createSession = useCreateSession();
  
  const [sessionId, setSessionId] = useState<number | null>(null);
  
  const initRef = useRef(false);
  useEffect(() => {
    if (!initRef.current) {
      initRef.current = true;
      createSession.mutate({ data: { questionGoal: goal } }, {
        onSuccess: (data) => {
          setSessionId(data.id);
        }
      });
    }
  }, []);

  // Generated hooks already disable when id is null (enabled: id !== null && id !== undefined)
  const { data: session } = useGetSession(sessionId as number);
  const { data: messages = [] } = useListMessages(sessionId as number);
  
  const [streamingContent, setStreamingContent] = useState<string>('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [optimisticUserMsg, setOptimisticUserMsg] = useState<string | null>(null);
  const [showAchievement, setShowAchievement] = useState(false);
  
  const scrollRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    if (scrollRef.current) {
      const scrollEl = scrollRef.current;
      scrollEl.scrollTo({ top: scrollEl.scrollHeight, behavior: 'smooth' });
    }
  }, [messages.length, streamingContent, optimisticUserMsg]);

  const handleSend = async (text: string, fileIds: string[] = [], imageDataUrls: string[] = []) => {
    if (!sessionId) return;
    
    setOptimisticUserMsg(text);
    setIsStreaming(true);
    setStreamingContent('');
    
    try {
      const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, '');
      const resp = await fetch(`${BASE_URL}/api/chat/sessions/${sessionId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: text, attachmentFileIds: fileIds, imageDataUrls }),
      });
      
      const reader = resp.body?.getReader();
      if (!reader) throw new Error('No reader');
      const decoder = new TextDecoder();
      let buffer = '';
      
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const json = JSON.parse(line.slice(6));
            if (json.content) {
              setStreamingContent(prev => {
                const next = prev + json.content;
                // Strip [CORRECT] token from the visible stream (token may be preceded by whitespace)
                const trimmed = next.trimStart();
                return trimmed.startsWith(CORRECT_TOKEN)
                  ? trimmed.slice(CORRECT_TOKEN.length).trimStart()
                  : next;
              });
            }
            if (json.done) {
              queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(sessionId) });
              queryClient.invalidateQueries({ queryKey: getGetSessionQueryKey(sessionId) });
              setOptimisticUserMsg(null);
              setStreamingContent('');
              setIsStreaming(false);
            }
            if (json.achievementUnlocked) {
              setShowAchievement(true);
            }
          } catch (e) {
            // ignore parse error for incomplete chunks
          }
        }
      }
    } catch (err) {
      console.error(err);
      setIsStreaming(false);
      setOptimisticUserMsg(null);
    }
  };

  const hasMessages = messages.length > 0 || optimisticUserMsg || isStreaming;
  const assistantName = config?.assistantName || 'Adaptive Tutor';

  return (
    <motion.div
      key="chat-app"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
      className="flex flex-col h-[100dvh] bg-[#040b16] text-white font-sans overflow-hidden"
    >
      {/* Background glow effects */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] bg-indigo-600/10 blur-[140px] rounded-full mix-blend-screen" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] bg-blue-600/10 blur-[140px] rounded-full mix-blend-screen" />
      </div>

      <TopBar 
        sessionId={sessionId} 
        assistantName={assistantName} 
        goal={goal}
        onGoHome={onGoHome}
      />
      
      <main className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6 scrollbar-thin relative z-10" ref={scrollRef}>
        <div className="max-w-3xl mx-auto w-full pb-10">
          {!hasMessages && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="mt-24 flex flex-col items-center text-center px-4"
            >
              <div className="w-24 h-24 rounded-3xl bg-gradient-to-tr from-indigo-600 to-blue-500 p-[2px] shadow-[0_0_50px_rgba(99,102,241,0.3)] mb-8">
                <div className="w-full h-full bg-[#0a0f1e] rounded-[22px] flex items-center justify-center relative overflow-hidden">
                  <div className="absolute inset-0 bg-indigo-500/10 backdrop-blur-xl"></div>
                  <BrainCircuit className="w-12 h-12 text-indigo-400 relative z-10" />
                </div>
              </div>
              
              <h2 className="text-3xl sm:text-4xl font-bold mb-4 tracking-tight text-white">
                Welcome to your session
              </h2>
              
              <p className="text-indigo-200/80 mb-12 max-w-md mx-auto text-[16px] leading-relaxed">
                I'm {assistantName}, your personal AI tutor. Let's work through your study materials together. What would you like to focus on?
              </p>
              
              <div className="flex flex-col gap-3 w-full max-w-[28rem]">
                {[
                  { text: "Help me understand a concept I'm struggling with", icon: BookOpen },
                  { text: "Quiz me on a topic I'm studying", icon: Zap },
                  { text: "How should I study for an upcoming exam?", icon: BrainCircuit }
                ].map((item, i) => (
                  <motion.button
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.2 + i * 0.1, duration: 0.4 }}
                    key={i}
                    onClick={() => handleSend(item.text)}
                    className="flex items-center gap-4 w-full p-4 rounded-2xl bg-white/[0.03] border border-white/5 hover:bg-white/[0.06] hover:border-indigo-500/40 hover:shadow-[0_0_20px_rgba(99,102,241,0.15)] transition-all group text-left"
                  >
                    <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-400 group-hover:bg-indigo-500 group-hover:text-white transition-colors shrink-0">
                      <item.icon className="w-5 h-5" />
                    </div>
                    <span className="text-[15px] font-medium text-indigo-50/80 group-hover:text-white transition-colors">{item.text}</span>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          )}

          {hasMessages && (
            <div className="flex flex-col pt-4 min-h-full">
              {messages.map((m) => (
                <MessageItem 
                  key={m.id} 
                  role={m.role} 
                  content={m.content} 
                  citations={m.citations} 
                />
              ))}
              
              {optimisticUserMsg && (
                <MessageItem role="user" content={optimisticUserMsg} />
              )}
              
              {isStreaming && (
                <MessageItem role="assistant" content={streamingContent} />
              )}
            </div>
          )}
        </div>
      </main>

      <div className="z-20 relative">
        <ChatInput onSend={handleSend} isStreaming={isStreaming} sessionId={sessionId} />
      </div>
      
      <AchievementOverlay show={showAchievement} onDismiss={() => setShowAchievement(false)} />
    </motion.div>
  );
}
