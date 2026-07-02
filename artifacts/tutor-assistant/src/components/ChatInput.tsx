import { useState, useRef } from 'react';
import { Send, Paperclip, Loader2 } from 'lucide-react';

export function ChatInput({ onSend, isStreaming, sessionId }: { onSend: (text: string, fileIds: string[]) => void, isStreaming: boolean, sessionId: number | null }) {
  const [text, setText] = useState('');
  const [fileIds, setFileIds] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && fileIds.length === 0) return;
    onSend(text, fileIds);
    setText('');
    setFileIds([]);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !sessionId) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, '');
      const resp = await fetch(`${BASE_URL}/api/chat/sessions/${sessionId}/files`, {
        method: 'POST',
        body: formData,
      });
      const data = await resp.json();
      if (data.fileId) {
        setFileIds(prev => [...prev, data.fileId]);
      }
    } catch (err) {
      console.error('File upload failed', err);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e as any);
    }
  };

  return (
    <div className="p-4 sm:p-6 pt-8 shrink-0 relative bg-gradient-to-t from-[#040b16] via-[#040b16]/90 to-transparent">
      <div className="max-w-3xl mx-auto relative group">
        {/* Glow effect behind the input */}
        <div className="absolute -inset-0.5 bg-gradient-to-r from-indigo-500/20 to-blue-500/20 rounded-[1.25rem] blur opacity-40 group-focus-within:opacity-100 transition duration-500"></div>
        
        <form 
          onSubmit={handleSubmit} 
          className="relative flex items-end gap-2 bg-[#0a0f1e] p-2 rounded-2xl border border-white/10 shadow-xl z-10"
        >
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            className="hidden" 
          />
          <button 
            type="button" 
            onClick={() => fileInputRef.current?.click()}
            disabled={!sessionId || isStreaming || uploading}
            className="p-3 text-indigo-400/50 hover:text-indigo-300 hover:bg-white/5 rounded-xl transition-colors disabled:opacity-50 disabled:hover:bg-transparent mb-0.5 ml-1"
          >
            {uploading ? <Loader2 className="w-5 h-5 animate-spin text-indigo-400" /> : <Paperclip className="w-5 h-5" />}
          </button>
          
          <div className="flex-1 flex flex-col py-1">
            {fileIds.length > 0 && (
              <div className="flex flex-wrap gap-2 px-2 pb-2">
                {fileIds.map((id, idx) => (
                  <div key={idx} className="bg-indigo-500/10 text-indigo-200 text-xs px-2.5 py-1.5 rounded-md border border-indigo-500/20 font-mono flex items-center gap-1.5">
                    <Paperclip className="w-3 h-3 text-indigo-400" />
                    File attached
                  </div>
                ))}
              </div>
            )}
            <textarea
              value={text}
              onChange={e => setText(e.target.value)}
              placeholder="Ask a question..."
              className="w-full bg-transparent text-indigo-50 placeholder-indigo-200/30 resize-none max-h-40 focus:outline-none px-2 py-2 scrollbar-thin font-sans text-[15px]"
              rows={1}
              onKeyDown={handleKeyDown}
              style={{ minHeight: '40px' }}
            />
          </div>
          
          <button 
            type="submit" 
            disabled={(!text.trim() && fileIds.length === 0) || isStreaming || !sessionId}
            className="p-3.5 bg-indigo-600 text-white rounded-[14px] hover:bg-indigo-500 transition-all disabled:opacity-50 disabled:hover:bg-indigo-600 shadow-[0_0_15px_rgba(99,102,241,0.3)] mb-0.5 mr-0.5 active:scale-95"
          >
            <Send className="w-4 h-4 ml-0.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
