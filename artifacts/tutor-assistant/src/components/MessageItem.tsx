import { Citation as CitationType } from '@workspace/api-client-react';
import { Citations } from './Citations';
import { motion } from 'framer-motion';

export function MessageItem({ role, content, citations }: { role: 'user' | 'assistant', content: string, citations?: CitationType[] | null }) {
  const isUser = role === 'user';
  
  return (
    <motion.div 
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className={`flex w-full ${isUser ? 'justify-end' : 'justify-start'} mb-8`}
    >
      <div className={`max-w-[85%] sm:max-w-[75%] flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
        <div 
          className={`px-5 py-4 rounded-2xl whitespace-pre-wrap font-sans text-[15px] leading-relaxed shadow-sm relative ${
            isUser 
              ? 'bg-indigo-600 text-white rounded-br-sm shadow-[0_0_20px_rgba(99,102,241,0.15)] border border-indigo-500' 
              : 'bg-white/[0.03] text-indigo-50 border border-white/10 rounded-bl-sm backdrop-blur-sm'
          }`}
        >
          {content || (
            <span className="flex items-center gap-1 h-6">
              <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1.5, delay: 0 }} className="w-1.5 h-1.5 bg-indigo-400 rounded-full" />
              <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1.5, delay: 0.2 }} className="w-1.5 h-1.5 bg-indigo-400 rounded-full" />
              <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1.5, delay: 0.4 }} className="w-1.5 h-1.5 bg-indigo-400 rounded-full" />
            </span>
          )}
        </div>
        {!isUser && citations && citations.length > 0 && (
          <div className="w-full mt-2 pl-2">
            <Citations citations={citations} />
          </div>
        )}
      </div>
    </motion.div>
  );
}
