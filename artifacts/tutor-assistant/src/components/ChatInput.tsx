import { useState, useRef } from 'react';
import { Send, Paperclip, Loader2, ImagePlus, X } from 'lucide-react';

interface AttachedImage {
  name: string;
  dataUrl: string;
}

interface AttachedFile {
  id: string;
  name: string;
}

interface Props {
  onSend: (text: string, fileIds: string[], imageDataUrls: string[]) => void;
  isStreaming: boolean;
  sessionId: number | null;
}

export function ChatInput({ onSend, isStreaming, sessionId }: Props) {
  const [text, setText] = useState('');
  const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>([]);
  const [attachedImages, setAttachedImages] = useState<AttachedImage[]>([]);
  const [uploading, setUploading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const hasContent = text.trim() || attachedFiles.length > 0 || attachedImages.length > 0;
    if (!hasContent) return;
    onSend(text, attachedFiles.map(f => f.id), attachedImages.map(i => i.dataUrl));
    setText('');
    setAttachedFiles([]);
    setAttachedImages([]);
  };

  // --- File upload (docs/pdfs → OpenAI files API) ---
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
        setAttachedFiles(prev => [...prev, { id: data.fileId, name: file.name }]);
      }
    } catch (err) {
      console.error('File upload failed', err);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // --- Image selection (read as base64, sent inline with message) ---
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = ev => {
        const dataUrl = ev.target?.result as string;
        if (dataUrl) {
          setAttachedImages(prev => [...prev, { name: file.name, dataUrl }]);
        }
      };
      reader.readAsDataURL(file);
    });
    if (imageInputRef.current) imageInputRef.current.value = '';
  };

  const removeFile = (id: string) => setAttachedFiles(prev => prev.filter(f => f.id !== id));
  const removeImage = (name: string) => setAttachedImages(prev => prev.filter(i => i.name !== name));

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e as unknown as React.FormEvent);
    }
  };

  const hasAttachments = attachedFiles.length > 0 || attachedImages.length > 0;

  return (
    <div className="p-4 sm:p-6 pt-8 shrink-0 relative bg-gradient-to-t from-[#040b16] via-[#040b16]/90 to-transparent">
      <div className="max-w-3xl mx-auto relative group">
        {/* Glow effect */}
        <div className="absolute -inset-0.5 bg-gradient-to-r from-indigo-500/20 to-blue-500/20 rounded-[1.25rem] blur opacity-40 group-focus-within:opacity-100 transition duration-500" />

        <form
          onSubmit={handleSubmit}
          className="relative flex flex-col bg-[#0a0f1e] rounded-2xl border border-white/10 shadow-xl z-10 overflow-hidden"
        >
          {/* Attachment preview row */}
          {hasAttachments && (
            <div className="flex flex-wrap gap-2 px-4 pt-3 pb-0">
              {/* File chips */}
              {attachedFiles.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center gap-1.5 bg-indigo-500/10 text-indigo-200 text-xs px-2.5 py-1.5 rounded-md border border-indigo-500/20 font-mono max-w-[180px]"
                >
                  <Paperclip className="w-3 h-3 text-indigo-400 shrink-0" />
                  <span className="truncate">{f.name}</span>
                  <button
                    type="button"
                    onClick={() => removeFile(f.id)}
                    className="ml-1 text-indigo-400/50 hover:text-indigo-300 shrink-0"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
              {/* Image thumbnails */}
              {attachedImages.map((img) => (
                <div key={img.name} className="relative group/img shrink-0">
                  <img
                    src={img.dataUrl}
                    alt={img.name}
                    className="h-14 w-14 object-cover rounded-lg border border-white/10"
                  />
                  <button
                    type="button"
                    onClick={() => removeImage(img.name)}
                    className="absolute -top-1.5 -right-1.5 bg-[#0a0f1e] border border-white/10 rounded-full p-0.5 text-indigo-400/70 hover:text-red-400 transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-end gap-2 p-2">
            {/* Hidden file inputs */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".pdf,.txt,.docx,.doc,.md,.csv"
              className="hidden"
            />
            <input
              type="file"
              ref={imageInputRef}
              onChange={handleImageChange}
              accept="image/*"
              multiple
              className="hidden"
            />

            {/* File upload button */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={!sessionId || isStreaming || uploading}
              title="Attach a file (PDF, text, doc)"
              className="p-3 text-indigo-400/50 hover:text-indigo-300 hover:bg-white/5 rounded-xl transition-colors disabled:opacity-50 disabled:hover:bg-transparent mb-0.5 ml-1 shrink-0"
            >
              {uploading ? (
                <Loader2 className="w-5 h-5 animate-spin text-indigo-400" />
              ) : (
                <Paperclip className="w-5 h-5" />
              )}
            </button>

            {/* Image upload button */}
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              disabled={!sessionId || isStreaming}
              title="Attach an image"
              className="p-3 text-indigo-400/50 hover:text-indigo-300 hover:bg-white/5 rounded-xl transition-colors disabled:opacity-50 disabled:hover:bg-transparent mb-0.5 shrink-0"
            >
              <ImagePlus className="w-5 h-5" />
            </button>

            {/* Text area */}
            <div className="flex-1 py-1">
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

            {/* Send button */}
            <button
              type="submit"
              disabled={(!text.trim() && !hasAttachments) || isStreaming || !sessionId}
              className="p-3.5 bg-indigo-600 text-white rounded-[14px] hover:bg-indigo-500 transition-all disabled:opacity-50 disabled:hover:bg-indigo-600 shadow-[0_0_15px_rgba(99,102,241,0.3)] mb-0.5 mr-0.5 active:scale-95 shrink-0"
            >
              <Send className="w-4 h-4 ml-0.5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
