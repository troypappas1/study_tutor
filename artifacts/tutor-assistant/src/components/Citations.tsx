import { Citation as CitationType } from '@workspace/api-client-react';
import { useState } from 'react';
import { ChevronRight, FileText } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

export function Citations({ citations }: { citations: CitationType[] }) {
  if (!citations?.length) return null;
  
  return (
    <div className="mt-4 flex flex-col gap-2 w-full">
      <div className="text-[10px] text-indigo-300/80 font-bold uppercase tracking-[0.15em] mb-1 flex items-center gap-1.5 ml-1">
        <FileText className="w-3 h-3 text-indigo-400" />
        References
      </div>
      <div className="flex flex-col gap-2">
        {citations.map((c, i) => (
          <CitationItem key={i} citation={c} />
        ))}
      </div>
    </div>
  );
}

function CitationItem({ citation }: { citation: CitationType }) {
  const [open, setOpen] = useState(false);
  
  return (
    <div className="flex flex-col bg-white/[0.02] border border-white/10 rounded-xl overflow-hidden max-w-full hover:bg-white/[0.04] hover:border-indigo-500/30 transition-all duration-300">
      <button 
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-3 py-2 text-xs text-indigo-100 hover:text-white transition-colors text-left"
      >
        <ChevronRight className={cn("w-3.5 h-3.5 text-indigo-400/70 transition-transform duration-300 shrink-0", open && "rotate-90 text-indigo-400")} />
        <span className="truncate font-mono text-[11px] leading-none py-0.5">{citation.filename}</span>
      </button>
      <AnimatePresence initial={false}>
        {open && citation.quote && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-3 pt-1">
              <div className="text-[13px] leading-relaxed text-indigo-200/70 pl-4 py-1 italic border-l-2 border-l-indigo-500/50 relative">
                "{citation.quote}"
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
