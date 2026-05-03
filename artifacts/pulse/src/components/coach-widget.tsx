import { useState, useRef, useEffect, useCallback, type KeyboardEvent } from "react";
import {
  useGetChatMessages,
  useSendChatMessage,
  useClearChatMessages,
  getGetChatMessagesQueryKey,
  useGetProfile,
  useUpdateProfile,
  getGetProfileQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Send, Trash2, Bot, Loader2, X, Maximize2, ChevronDown } from "lucide-react";
import { useLocation } from "wouter";

type ModelId = "claude" | "chatgpt" | "gemini";

const MODELS: { id: ModelId; name: string; color: string }[] = [
  { id: "claude",  name: "Claude",  color: "#E97449" },
  { id: "chatgpt", name: "ChatGPT", color: "#74AA9C" },
  { id: "gemini",  name: "Gemini",  color: "#4285F4" },
];

const CAPABILITIES = [
  { icon: "📄", label: "Summarize a Concept",    prompt: 'Can you explain and give me a clear structured summary of the concept: "' },
  { icon: "📊", label: "Generate a Mind Map",     prompt: "Generate a mind map of: " },
  { icon: "🖼️", label: "Explain with a Diagram",  prompt: "Create a visual diagram explaining: " },
  { icon: "✏️", label: "Grade My Assignment",     prompt: "Please grade my assignment and give a score out of 100, 3 strengths, and 3 specific improvements:\n\n" },
  { icon: "📝", label: "Summarize My Notes",      prompt: "Please summarize and organize my notes into key points:\n\n" },
];

function ModelIcon({ id, size = 16 }: { id: ModelId; size?: number }) {
  if (id === "claude") return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="12" fill="#E97449" />
      <path d="M8 17l4-10 4 10M9.5 13.5h5" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
  if (id === "chatgpt") return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="12" fill="#74AA9C" />
      <path d="M12 7a5 5 0 1 1 0 10A5 5 0 0 1 12 7zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" fill="white" />
      <circle cx="12" cy="12" r="1.5" fill="#74AA9C" />
    </svg>
  );
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="12" fill="#4285F4" />
      <path d="M12 5l1.5 5.5H19l-4.5 3.3 1.7 5.2L12 16l-4.2 3 1.7-5.2L5 10.5h5.5z" fill="white" />
    </svg>
  );
}

function MiniModelSelector({ current, onChange }: { current: ModelId; onChange: (m: ModelId) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
      >
        <ModelIcon id={current} size={13} />
        <ChevronDown className={`w-3 h-3 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ duration: 0.1 }}
            className="absolute right-0 top-full mt-1 w-36 rounded-xl border border-border bg-card shadow-lg z-50 overflow-hidden"
          >
            {MODELS.map(m => (
              <button
                key={m.id}
                onClick={() => { onChange(m.id); setOpen(false); }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-primary/10 transition-colors ${current === m.id ? "text-primary bg-primary/5" : "text-foreground"}`}
              >
                <ModelIcon id={m.id} size={14} />
                <span className="font-medium">{m.name}</span>
                {current === m.id && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-primary" />}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function WidgetMessageContent({ content, onExpandCoach }: { content: string; onExpandCoach: () => void }) {
  const parts = content.split(/(\[\[MINDMAP\]\][\s\S]*?\[\[\/MINDMAP\]\])/g);
  return (
    <div className="space-y-1.5">
      {parts.map((part, i) => {
        if (part.match(/\[\[MINDMAP\]\]/)) {
          return (
            <button
              key={i}
              onClick={onExpandCoach}
              className="flex items-center gap-2 w-full px-3 py-2 rounded-lg bg-primary/10 border border-primary/25 text-primary text-xs font-medium hover:bg-primary/20 transition-colors"
            >
              <span>📊</span>
              <span className="flex-1 text-left">Mind map generated</span>
              <Maximize2 className="w-3 h-3 shrink-0" />
            </button>
          );
        }
        if (!part.trim()) return null;
        return (
          <p key={i} className="text-xs leading-relaxed whitespace-pre-wrap">
            {part}
          </p>
        );
      })}
    </div>
  );
}

export function CoachWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [model, setModel] = useState<ModelId>("claude");
  const [, navigate] = useLocation();
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const qc = useQueryClient();

  const { data: messages = [] } = useGetChatMessages();
  const { data: profile } = useGetProfile();
  const sendMsg = useSendChatMessage();
  const clearMsg = useClearChatMessages();
  const updateProfile = useUpdateProfile();

  useEffect(() => {
    if (profile?.preferredModel && MODELS.some(m => m.id === profile.preferredModel)) {
      setModel(profile.preferredModel as ModelId);
    }
  }, [profile?.preferredModel]);

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending, open]);

  const handleModelChange = useCallback(async (m: ModelId) => {
    setModel(m);
    try {
      await updateProfile.mutateAsync({ data: { preferredModel: m } });
      qc.invalidateQueries({ queryKey: getGetProfileQueryKey() });
    } catch {}
  }, [updateProfile, qc]);

  const handleSend = async () => {
    if (!input.trim() || isSending) return;
    const content = input.trim();
    setInput("");
    setIsSending(true);
    try {
      await sendMsg.mutateAsync({ data: { content } });
      qc.invalidateQueries({ queryKey: getGetChatMessagesQueryKey() });
    } finally {
      setIsSending(false);
    }
  };

  const handleClear = async () => {
    try {
      await clearMsg.mutateAsync();
      qc.invalidateQueries({ queryKey: getGetChatMessagesQueryKey() });
    } catch {}
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleChipClick = (prompt: string) => {
    setInput(prompt);
    textareaRef.current?.focus();
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.selectionStart = prompt.length;
        textareaRef.current.selectionEnd = prompt.length;
      }
    }, 10);
  };

  const openFullCoach = () => navigate("/coach");
  const currentModel = MODELS.find(m => m.id === model) ?? MODELS[0];
  const hasMessages = messages.length > 0;

  const unreadDot = !open && hasMessages;

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.95 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="w-[360px] flex flex-col rounded-2xl border border-border bg-background overflow-hidden"
            style={{ height: 500, boxShadow: "0 12px 48px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.04)" }}
          >
            {/* Header */}
            <div className="shrink-0 flex items-center gap-2.5 px-4 py-3 border-b border-border bg-card">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
                style={{ background: `${currentModel.color}22`, border: `1px solid ${currentModel.color}40` }}
              >
                <Bot className="w-3.5 h-3.5" style={{ color: currentModel.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold leading-none text-foreground">THE IMPULSER</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 flex items-center gap-1">
                  <span className="inline-block w-1 h-1 rounded-full" style={{ background: currentModel.color }} />
                  {currentModel.name}
                </p>
              </div>
              <div className="flex items-center gap-0.5">
                <MiniModelSelector current={model} onChange={handleModelChange} />
                {hasMessages && (
                  <button
                    onClick={handleClear}
                    title="Clear chat"
                    className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-destructive transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  onClick={openFullCoach}
                  title="Open full view"
                  className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-3 py-3">
              {!hasMessages ? (
                <div className="flex flex-col items-center pt-4 gap-3 text-center">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center"
                    style={{ background: `${currentModel.color}18`, border: `1.5px solid ${currentModel.color}40` }}
                  >
                    <Bot className="w-6 h-6" style={{ color: currentModel.color }} />
                  </div>
                  <p className="text-xs text-muted-foreground max-w-[200px] leading-relaxed">
                    Ask me anything — I have full context on your plan, subjects and mood.
                  </p>
                  <div className="flex flex-col gap-1.5 w-full mt-1">
                    {CAPABILITIES.map(cap => (
                      <button
                        key={cap.label}
                        onClick={() => handleChipClick(cap.prompt)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-border bg-card text-xs text-muted-foreground hover:text-foreground hover:border-primary/40 hover:bg-primary/5 transition-all text-left"
                      >
                        <span className="shrink-0">{cap.icon}</span>
                        <span>{cap.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  <div className="space-y-3">
                    {messages.map(msg => (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"} gap-2`}
                      >
                        {msg.role === "assistant" && (
                          <div
                            className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                            style={{ background: `${currentModel.color}18` }}
                          >
                            <Bot className="w-3 h-3" style={{ color: currentModel.color }} />
                          </div>
                        )}
                        <div
                          className={`max-w-[84%] rounded-2xl px-3 py-2 ${
                            msg.role === "user"
                              ? "bg-primary text-primary-foreground rounded-br-sm"
                              : "bg-card border border-border rounded-bl-sm"
                          }`}
                        >
                          {msg.role === "assistant" ? (
                            <WidgetMessageContent content={msg.content} onExpandCoach={openFullCoach} />
                          ) : (
                            <p className="text-xs leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                          )}
                        </div>
                      </motion.div>
                    ))}
                    {isSending && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex justify-start gap-2"
                      >
                        <div
                          className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                          style={{ background: `${currentModel.color}18` }}
                        >
                          <Bot className="w-3 h-3" style={{ color: currentModel.color }} />
                        </div>
                        <div className="bg-card border border-border rounded-2xl rounded-bl-sm px-3 py-2.5">
                          <div className="flex gap-1 items-center h-3">
                            {[0, 0.2, 0.4].map(d => (
                              <motion.div
                                key={d}
                                className="w-1 h-1 rounded-full bg-muted-foreground/50"
                                animate={{ scale: [1, 1.4, 1], opacity: [0.5, 1, 0.5] }}
                                transition={{ duration: 1, repeat: Infinity, delay: d }}
                              />
                            ))}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </div>
                </AnimatePresence>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Capability chips (when messages exist) */}
            {hasMessages && (
              <div className="shrink-0 px-3 pt-2 flex gap-1.5 overflow-x-auto scrollbar-none">
                {CAPABILITIES.map(cap => (
                  <button
                    key={cap.label}
                    onClick={() => handleChipClick(cap.prompt)}
                    className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-full border border-border bg-card text-[10px] text-muted-foreground hover:text-primary hover:border-primary/40 hover:bg-primary/5 transition-all whitespace-nowrap"
                  >
                    <span>{cap.icon}</span>
                    <span>{cap.label}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Input */}
            <div className="shrink-0 px-3 pt-2 pb-3 bg-card border-t border-border mt-2">
              <div className="flex gap-2 items-end">
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask anything… (Enter to send)"
                  className="flex-1 resize-none rounded-xl border border-border bg-background min-h-[36px] max-h-[96px] text-xs px-3 py-2.5 focus:outline-none focus:border-primary/50 text-foreground placeholder:text-muted-foreground"
                  rows={1}
                />
                <button
                  onClick={handleSend}
                  disabled={!input.trim() || isSending}
                  className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center text-primary-foreground disabled:opacity-35 shrink-0 transition-opacity hover:bg-primary/90"
                >
                  {isSending
                    ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    : <Send className="w-3.5 h-3.5" />
                  }
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toggle bubble */}
      <motion.button
        onClick={() => setOpen(v => !v)}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        className="relative flex items-center justify-center rounded-full"
        style={{
          width: 52,
          height: 52,
          background: "#00c9a7",
          boxShadow: "0 0 22px rgba(0,201,167,0.45), 0 4px 18px rgba(0,0,0,0.35)",
        }}
      >
        <AnimatePresence mode="wait">
          {open ? (
            <motion.div key="x" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }} transition={{ duration: 0.14 }}>
              <X className="w-5 h-5 text-background" />
            </motion.div>
          ) : (
            <motion.div key="bot" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }} transition={{ duration: 0.14 }}>
              <Bot className="w-5 h-5 text-background" />
            </motion.div>
          )}
        </AnimatePresence>
        {unreadDot && (
          <span className="absolute top-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-orange-400 border-2 border-background" />
        )}
      </motion.button>
    </div>
  );
}
