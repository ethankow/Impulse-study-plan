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
import { Layout } from "@/components/layout";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Send, Trash2, Bot, Loader2, ChevronDown, BookOpen } from "lucide-react";
import { format } from "date-fns";
import { FlashcardPanel } from "@/components/flashcard-panel";

/* ── Model definitions ─────────────────────────────────────────────────── */
type ModelId = "claude" | "chatgpt" | "gemini";

const MODELS: { id: ModelId; name: string; label: string; color: string }[] = [
  { id: "claude", name: "Claude", label: "Powered by Claude", color: "#E97449" },
  { id: "chatgpt", name: "ChatGPT", label: "Powered by ChatGPT", color: "#74AA9C" },
  { id: "gemini", name: "Gemini", label: "Powered by Gemini", color: "#4285F4" },
];

function ModelIcon({ id, size = 18 }: { id: ModelId; size?: number }) {
  if (id === "claude") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="12" fill="#E97449" />
        <path d="M8 17l4-10 4 10M9.5 13.5h5" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (id === "chatgpt") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="12" fill="#74AA9C" />
        <path d="M12 7a5 5 0 1 1 0 10A5 5 0 0 1 12 7zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" fill="white" />
        <circle cx="12" cy="12" r="1.5" fill="#74AA9C" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="12" fill="#4285F4" />
      <path d="M12 5l1.5 5.5H19l-4.5 3.3 1.7 5.2L12 16l-4.2 3 1.7-5.2L5 10.5h5.5z" fill="white" />
    </svg>
  );
}

/* ── Capability chips ──────────────────────────────────────────────────── */
const CAPABILITIES = [
  { icon: "📄", label: "Summarize a Concept", prompt: 'Can you explain and give me a clear structured summary of the concept: "' },
  { icon: "📊", label: "Generate a Mind Map", prompt: "Generate a mind map of: " },
  { icon: "🖼️", label: "Explain with a Diagram", prompt: "Create a visual diagram explaining: " },
  { icon: "✏️", label: "Grade My Assignment", prompt: "Please grade my assignment and give a score out of 100, 3 strengths, and 3 specific improvements:\n\n" },
  { icon: "📝", label: "Summarize My Notes", prompt: "Please summarize and organize my notes into key points:\n\n" },
];

const FLASHCARD_CHIP = { icon: "🃏", label: "Flashcard Generator" };

/* ── Mind map SVG renderer ─────────────────────────────────────────────── */
interface MindMapNode {
  label: string;
  children: string[];
}
interface MindMapData {
  root: string;
  nodes: MindMapNode[];
}

function wrapText(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text];
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if ((current + " " + word).trim().length <= maxChars) {
      current = (current + " " + word).trim();
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 2);
}

function SvgText({ x, y, text, fontSize, fill, fontWeight, maxChars }: {
  x: number; y: number; text: string; fontSize: number; fill: string; fontWeight?: string; maxChars: number;
}) {
  const lines = wrapText(text, maxChars);
  const lineH = fontSize * 1.3;
  const startY = lines.length === 1 ? y : y - lineH * 0.45;
  return (
    <>
      {lines.map((line, i) => (
        <text
          key={i}
          x={x}
          y={startY + i * lineH}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={fontSize}
          fill={fill}
          fontWeight={fontWeight ?? "normal"}
          fontFamily="Inter, sans-serif"
        >
          {line}
        </text>
      ))}
    </>
  );
}

function MindMapRenderer({ data }: { data: MindMapData }) {
  const W = 680, H = 460;
  const cx = W / 2, cy = H / 2;
  const rootR = 46;
  const branchR = 36;
  const leafR = 28;
  const branchDist = 148;
  const leafDist = 108;
  const n = data.nodes.length;

  return (
    <div className="my-3 overflow-x-auto rounded-xl border border-border bg-card/50">
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        style={{ display: "block", minWidth: W }}
      >
        {data.nodes.map((node, i) => {
          const angle = (2 * Math.PI * i) / n - Math.PI / 2;
          const bx = cx + branchDist * Math.cos(angle);
          const by = cy + branchDist * Math.sin(angle);
          const nCh = node.children.length;
          const spread = nCh <= 1 ? 0 : Math.min(Math.PI * 0.55, (nCh - 1) * 0.38);

          return (
            <g key={i}>
              {/* Root → branch connector */}
              <line
                x1={cx} y1={cy} x2={bx} y2={by}
                stroke="#00c9a7" strokeWidth="2" strokeOpacity="0.35"
                strokeLinecap="round"
              />
              {/* Branch → leaf connectors */}
              {node.children.map((child, j) => {
                const cAngle = angle + (nCh > 1 ? (j - (nCh - 1) / 2) * (spread / (nCh - 1)) : 0);
                const lx = bx + leafDist * Math.cos(cAngle);
                const ly = by + leafDist * Math.sin(cAngle);
                return (
                  <line
                    key={j}
                    x1={bx} y1={by} x2={lx} y2={ly}
                    stroke="#00c9a7" strokeWidth="1.2" strokeOpacity="0.22"
                    strokeDasharray="5,3" strokeLinecap="round"
                  />
                );
              })}
              {/* Leaf nodes */}
              {node.children.map((child, j) => {
                const cAngle = angle + (nCh > 1 ? (j - (nCh - 1) / 2) * (spread / (nCh - 1)) : 0);
                const lx = bx + leafDist * Math.cos(cAngle);
                const ly = by + leafDist * Math.sin(cAngle);
                return (
                  <g key={j}>
                    <circle
                      cx={lx} cy={ly} r={leafR}
                      fill="hsl(240 18% 8.5%)"
                      stroke="hsl(240 20% 14.5%)"
                      strokeWidth="1"
                    />
                    <SvgText x={lx} y={ly} text={child} fontSize={9.5} fill="#94a3b8" maxChars={14} />
                  </g>
                );
              })}
              {/* Branch node */}
              <circle
                cx={bx} cy={by} r={branchR}
                fill="rgba(0,201,167,0.12)"
                stroke="#00c9a7"
                strokeWidth="1.5"
              />
              <SvgText x={bx} y={by} text={node.label} fontSize={10.5} fill="#00c9a7" fontWeight="600" maxChars={12} />
            </g>
          );
        })}
        {/* Root (drawn on top) */}
        <circle cx={cx} cy={cy} r={rootR} fill="#00c9a7" />
        <circle cx={cx} cy={cy} r={rootR} fill="none" stroke="#ffffff" strokeWidth="1.5" strokeOpacity="0.25" />
        <SvgText x={cx} y={cy} text={data.root} fontSize={13} fill="white" fontWeight="bold" maxChars={14} />
      </svg>
    </div>
  );
}

/* ── Message content renderer (text + mind maps) ──────────────────────── */
function MessageContent({ content }: { content: string }) {
  const parts = content.split(/(\[\[MINDMAP\]\][\s\S]*?\[\[\/MINDMAP\]\])/g);

  return (
    <div>
      {parts.map((part, i) => {
        const mmMatch = part.match(/\[\[MINDMAP\]\]([\s\S]*?)\[\[\/MINDMAP\]\]/);
        if (mmMatch) {
          try {
            const data = JSON.parse(mmMatch[1].trim()) as MindMapData;
            return <MindMapRenderer key={i} data={data} />;
          } catch {
            return null;
          }
        }
        if (!part.trim()) return null;
        return (
          <p key={i} className="text-sm leading-relaxed whitespace-pre-wrap">
            {part}
          </p>
        );
      })}
    </div>
  );
}

/* ── Model selector dropdown ───────────────────────────────────────────── */
function ModelSelector({
  current,
  onChange,
}: {
  current: ModelId;
  onChange: (m: ModelId) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const currentModel = MODELS.find((m) => m.id === current) ?? MODELS[0];

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-border bg-card hover:bg-card/80 text-sm font-medium transition-colors"
      >
        <ModelIcon id={current} size={16} />
        <span>{currentModel.name}</span>
        <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ duration: 0.12 }}
            className="absolute right-0 top-full mt-2 w-48 rounded-xl border border-border bg-card shadow-lg z-50 overflow-hidden"
          >
            {MODELS.map((model) => (
              <button
                key={model.id}
                onClick={() => {
                  onChange(model.id);
                  setOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-primary/10 transition-colors ${
                  current === model.id ? "text-primary bg-primary/5" : "text-foreground"
                }`}
              >
                <ModelIcon id={model.id} size={18} />
                <div className="text-left">
                  <p className="font-medium leading-none">{model.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {model.id === "claude" ? "Anthropic" : model.id === "chatgpt" ? "OpenAI" : "Google"}
                  </p>
                </div>
                {current === model.id && (
                  <div className="ml-auto w-1.5 h-1.5 rounded-full bg-primary" />
                )}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── Main Coach page ───────────────────────────────────────────────────── */
export default function Coach() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [model, setModel] = useState<ModelId>("claude");
  const [showFlashcards, setShowFlashcards] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { data: messages = [], isLoading } = useGetChatMessages();
  const { data: profile } = useGetProfile();
  const sendMessage = useSendChatMessage();
  const clearMessages = useClearChatMessages();
  const updateProfile = useUpdateProfile();

  /* Sync model from profile */
  useEffect(() => {
    if (profile?.preferredModel && ["claude", "chatgpt", "gemini"].includes(profile.preferredModel)) {
      setModel(profile.preferredModel as ModelId);
    }
  }, [profile?.preferredModel]);

  /* Auto-scroll */
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending]);

  /* Change model + persist */
  const handleModelChange = useCallback(
    async (newModel: ModelId) => {
      setModel(newModel);
      try {
        await updateProfile.mutateAsync({ data: { preferredModel: newModel } });
        queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
      } catch {
        /* silent */
      }
    },
    [updateProfile, queryClient]
  );

  /* Send message */
  const handleSend = async () => {
    if (!input.trim() || isSending) return;
    const content = input.trim();
    setInput("");
    setIsSending(true);
    try {
      await sendMessage.mutateAsync({ data: { content } });
      queryClient.invalidateQueries({ queryKey: getGetChatMessagesQueryKey() });
    } catch {
      toast({ title: "Failed to send message", variant: "destructive" });
    } finally {
      setIsSending(false);
    }
  };

  /* Clear chat */
  const handleClear = async () => {
    try {
      await clearMessages.mutateAsync();
      queryClient.invalidateQueries({ queryKey: getGetChatMessagesQueryKey() });
    } catch {
      toast({ title: "Failed to clear chat", variant: "destructive" });
    }
  };

  /* Keyboard handling */
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  /* Capability chip clicked */
  const handleCapabilityClick = (prompt: string) => {
    setInput(prompt);
    textareaRef.current?.focus();
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.selectionStart = prompt.length;
        textareaRef.current.selectionEnd = prompt.length;
      }
    }, 10);
  };

  const currentModelMeta = MODELS.find((m) => m.id === model) ?? MODELS[0];

  if (showFlashcards) {
    return (
      <Layout>
        <div className="flex-1 flex flex-col h-screen overflow-hidden">
          <FlashcardPanel onBack={() => setShowFlashcards(false)} />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* ── Header ── */}
        <div className="shrink-0 px-8 pt-7 pb-5 border-b border-border bg-background">
          <div className="max-w-3xl mx-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="editorial-label mb-1">YOUR ACADEMIC ASSISTANT</p>
                <h1 className="text-2xl font-bold font-serif">AI Coach</h1>
                <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1.5">
                  <span
                    className="inline-block w-1.5 h-1.5 rounded-full"
                    style={{ background: currentModelMeta.color }}
                  />
                  {currentModelMeta.label}
                </p>
              </div>
              <div className="flex items-center gap-2 mt-1">
                <ModelSelector current={model} onChange={handleModelChange} />
                {messages.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleClear}
                    className="rounded-xl gap-2 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="w-4 h-4" />
                    Clear
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ── Messages ── */}
        <div className="flex-1 overflow-y-auto px-8 py-6">
          <div className="max-w-3xl mx-auto space-y-4">
            {isLoading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : messages.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col items-center py-10 space-y-5 text-center"
              >
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center"
                  style={{ background: `${currentModelMeta.color}18`, border: `1.5px solid ${currentModelMeta.color}40` }}
                >
                  <Bot className="w-8 h-8" style={{ color: currentModelMeta.color }} />
                </div>
                <div>
                  <h3 className="font-semibold text-lg mb-1">Ready to help you excel</h3>
                  <p className="text-muted-foreground text-sm max-w-sm">
                    Ask anything — I have full context on your plan, subjects, and mood. Use the tools below to unlock specialized capabilities.
                  </p>
                </div>
                {/* Capability feature cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-lg text-left">
                  {CAPABILITIES.map((cap) => (
                    <button
                      key={cap.label}
                      onClick={() => handleCapabilityClick(cap.prompt)}
                      className="flex items-start gap-3 px-4 py-3 rounded-xl border border-border bg-card text-sm text-muted-foreground hover:text-foreground hover:border-primary/50 hover:bg-primary/5 transition-all"
                    >
                      <span className="text-base shrink-0 mt-0.5">{cap.icon}</span>
                      <span className="leading-snug">{cap.label}</span>
                    </button>
                  ))}
                  <button
                    onClick={() => setShowFlashcards(true)}
                    className="flex items-start gap-3 px-4 py-3 rounded-xl border text-sm transition-all sm:col-span-2"
                    style={{
                      background: "rgba(0,201,167,0.06)",
                      borderColor: "rgba(0,201,167,0.35)",
                      color: "#00c9a7",
                      boxShadow: "0 0 16px rgba(0,201,167,0.12)",
                    }}
                  >
                    <BookOpen className="w-4 h-4 shrink-0 mt-0.5" />
                    <div className="text-left">
                      <span className="font-semibold leading-snug block">{FLASHCARD_CHIP.label}</span>
                      <span className="text-xs opacity-70">SM-2 spaced repetition · quiz mode · leech detection</span>
                    </div>
                  </button>
                </div>
              </motion.div>
            ) : (
              <AnimatePresence initial={false}>
                {messages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"} gap-3`}
                  >
                    {msg.role === "assistant" && (
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-1"
                        style={{ background: `${currentModelMeta.color}18`, border: `1px solid ${currentModelMeta.color}35` }}
                      >
                        <Bot className="w-4 h-4" style={{ color: currentModelMeta.color }} />
                      </div>
                    )}
                    <div
                      className={`max-w-[78%] rounded-2xl px-4 py-3 ${
                        msg.role === "user"
                          ? "bg-primary text-primary-foreground rounded-br-sm"
                          : "bg-card border border-border rounded-bl-sm"
                      }`}
                    >
                      {msg.role === "assistant" ? (
                        <MessageContent content={msg.content} />
                      ) : (
                        <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                      )}
                      <p
                        className={`text-[10px] mt-1.5 ${
                          msg.role === "user" ? "text-primary-foreground/60" : "text-muted-foreground"
                        }`}
                      >
                        {format(new Date(msg.createdAt), "h:mm a")}
                      </p>
                    </div>
                  </motion.div>
                ))}
                {isSending && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex justify-start gap-3"
                  >
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                      style={{ background: `${currentModelMeta.color}18` }}
                    >
                      <Bot className="w-4 h-4" style={{ color: currentModelMeta.color }} />
                    </div>
                    <div className="bg-card border border-border rounded-2xl rounded-bl-sm px-4 py-3">
                      <div className="flex gap-1.5 items-center h-4">
                        {[0, 0.2, 0.4].map((d) => (
                          <motion.div
                            key={d}
                            className="w-1.5 h-1.5 rounded-full bg-muted-foreground/50"
                            animate={{ scale: [1, 1.4, 1], opacity: [0.5, 1, 0.5] }}
                            transition={{ duration: 1, repeat: Infinity, delay: d }}
                          />
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        {/* ── Input area ── */}
        <div className="shrink-0 border-t border-border bg-background/90 backdrop-blur-sm px-8 pt-3 pb-5">
          <div className="max-w-3xl mx-auto space-y-2.5">
            {/* Capability chips */}
            <div className="flex gap-2 overflow-x-auto pb-0.5 scrollbar-none">
              {CAPABILITIES.map((cap) => (
                <button
                  key={cap.label}
                  onClick={() => handleCapabilityClick(cap.prompt)}
                  className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border bg-card text-xs text-muted-foreground hover:text-primary hover:border-primary/50 hover:bg-primary/5 transition-all whitespace-nowrap"
                >
                  <span>{cap.icon}</span>
                  <span>{cap.label}</span>
                </button>
              ))}
              <button
                onClick={() => setShowFlashcards(true)}
                className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap"
                style={{
                  background: "rgba(0,201,167,0.1)",
                  border: "1px solid rgba(0,201,167,0.4)",
                  color: "#00c9a7",
                  boxShadow: "0 0 10px rgba(0,201,167,0.15)",
                }}
              >
                <BookOpen className="w-3 h-3" />
                <span>{FLASHCARD_CHIP.icon} {FLASHCARD_CHIP.label}</span>
              </button>
            </div>
            {/* Text input + send */}
            <div className="flex gap-3 items-end">
              <Textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask your coach anything… (Enter to send, Shift+Enter for new line)"
                className="flex-1 resize-none rounded-xl border-border bg-card min-h-[48px] max-h-36 text-sm"
                rows={1}
              />
              <Button
                size="icon"
                className="w-11 h-11 rounded-xl shrink-0"
                onClick={handleSend}
                disabled={!input.trim() || isSending}
              >
                {isSending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
