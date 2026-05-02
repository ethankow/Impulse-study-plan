import { useState, useEffect, useCallback, useRef } from "react";
import { useGenerateFlashcards, useGenerateQuiz } from "@workspace/api-client-react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, RotateCcw, Zap, BookOpen, HelpCircle, Loader2, ChevronRight, Check, X, RefreshCw, AlertTriangle } from "lucide-react";

/* ── Types ─────────────────────────────────────────────────────── */
interface Card {
  id: string;
  front: string;
  back: string;
  type: "basic" | "cloze" | "reversed";
  tags: string[];
}

interface SM2State {
  n: number;
  EF: number;
  I: number;
  due: number;
  lapses: number;
}

interface QuizQ {
  id: string;
  question: string;
  type: "multiple_choice" | "short_answer" | "true_false";
  options?: string[];
  correctAnswer: string;
  explanation: string;
}

/* ── SM-2 ───────────────────────────────────────────────────────── */
function sm2Update(state: SM2State, grade: number): SM2State {
  const s = { ...state };
  if (grade >= 3) {
    if (s.n === 0) s.I = 1;
    else if (s.n === 1) s.I = 6;
    else s.I = Math.round(s.I * s.EF);
    s.n += 1;
  } else {
    s.n = 0;
    s.I = 1;
    s.lapses += 1;
  }
  s.EF = Math.max(1.3, s.EF + 0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02));
  s.due = Date.now() + s.I * 86400000;
  return s;
}

function defaultSM2(): SM2State {
  return { n: 0, EF: 2.5, I: 0, due: 0, lapses: 0 };
}

/* ── Utilities ──────────────────────────────────────────────────── */
function fisherYates<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const TEAL = "#00c9a7";
const AMBER = "#f5a623";
const SM2_KEY = "impulse_sm2_v1";
const STREAK_KEY = "impulse_fc_streak";
const NEW_LIMIT_KEY = "impulse_fc_new_limit";
const DAILY_NEW_DEFAULT = 20;

function loadSM2(): Record<string, SM2State> {
  try { return JSON.parse(localStorage.getItem(SM2_KEY) ?? "{}"); } catch { return {}; }
}
function saveSM2(data: Record<string, SM2State>) {
  localStorage.setItem(SM2_KEY, JSON.stringify(data));
}

function todayStr() { return new Date().toISOString().slice(0, 10); }

function loadStreak(): { count: number; lastDate: string } {
  try { return JSON.parse(localStorage.getItem(STREAK_KEY) ?? "{}"); } catch { return { count: 0, lastDate: "" }; }
}
function saveStreak(s: { count: number; lastDate: string }) {
  localStorage.setItem(STREAK_KEY, JSON.stringify(s));
}
function bumpStreak() {
  const today = todayStr();
  const s = loadStreak();
  if (s.lastDate === today) return;
  const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
  const yStr = yesterday.toISOString().slice(0, 10);
  const newCount = s.lastDate === yStr ? s.count + 1 : 1;
  saveStreak({ count: newCount, lastDate: today });
}
function getStreak() { return loadStreak().count; }

function loadNewLimit(): { count: number; date: string } {
  try { return JSON.parse(localStorage.getItem(NEW_LIMIT_KEY) ?? "{}"); } catch { return { count: 0, date: "" }; }
}
function saveNewLimit(d: { count: number; date: string }) {
  localStorage.setItem(NEW_LIMIT_KEY, JSON.stringify(d));
}
function getNewCardsUsedToday(): number {
  const d = loadNewLimit();
  return d.date === todayStr() ? d.count : 0;
}
function incrementNewCardsToday() {
  const today = todayStr();
  const d = loadNewLimit();
  const count = d.date === today ? d.count + 1 : 1;
  saveNewLimit({ count, date: today });
}

/* ── Cloze renderer ─────────────────────────────────────────────── */
function renderCloze(text: string, revealed: boolean): JSX.Element {
  const parts = text.split(/(\{\{.+?\}\})/g);
  return (
    <span>
      {parts.map((p, i) => {
        const m = p.match(/^\{\{(.+?)\}\}$/);
        if (!m) return <span key={i}>{p}</span>;
        const answer = m[1];
        return revealed ? (
          <span key={i} className="font-bold" style={{ color: TEAL }}>{answer}</span>
        ) : (
          <span key={i} className="inline-block rounded-md px-2 py-0.5 mx-0.5" style={{ background: "rgba(0,201,167,0.15)", border: "1px dashed rgba(0,201,167,0.4)", minWidth: 48 }}>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>
        );
      })}
    </span>
  );
}

/* ── Difficulty indicator ───────────────────────────────────────── */
function DifficultyDot({ EF }: { EF: number }) {
  const color = EF >= 2.5 ? "#22c55e" : EF >= 1.8 ? AMBER : "#ef4444";
  const label = EF >= 2.5 ? "Easy" : EF >= 1.8 ? "Moderate" : "Hard";
  return (
    <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
      <span className="w-2 h-2 rounded-full inline-block" style={{ background: color }} />
      {label}
    </span>
  );
}

/* ── Input Phase ────────────────────────────────────────────────── */
function InputPhase({
  onGenerate,
}: {
  onGenerate: (topic: string, notes: string, count: number) => void;
}) {
  const [topic, setTopic] = useState("");
  const [notes, setNotes] = useState("");
  const [count, setCount] = useState(15);
  const counts = [10, 15, 20, 30];

  return (
    <div className="flex flex-col gap-5 max-w-xl w-full mx-auto">
      <div>
        <label className="editorial-label mb-2 block">Topic or subject</label>
        <input
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="e.g. Cell Biology, The French Revolution, Quadratic Equations…"
          className="w-full rounded-xl border border-border bg-card px-4 py-3 text-sm focus:outline-none focus:border-primary/60 text-foreground placeholder:text-muted-foreground transition-colors"
          onKeyDown={(e) => e.key === "Enter" && topic.trim() && onGenerate(topic, notes, count)}
        />
      </div>
      <div>
        <label className="editorial-label mb-2 block">Your notes <span className="text-muted-foreground font-normal normal-case tracking-normal">(optional — paste text to base cards on)</span></label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Paste your notes, textbook content, or bullet points here…"
          rows={5}
          className="w-full rounded-xl border border-border bg-card px-4 py-3 text-sm focus:outline-none focus:border-primary/60 text-foreground placeholder:text-muted-foreground transition-colors resize-none"
        />
      </div>
      <div>
        <label className="editorial-label mb-2 block">Number of cards</label>
        <div className="flex gap-2">
          {counts.map((n) => (
            <button
              key={n}
              onClick={() => setCount(n)}
              className="px-4 py-2 rounded-lg text-sm font-medium transition-all"
              style={{
                background: count === n ? "rgba(0,201,167,0.15)" : "hsl(var(--card))",
                border: count === n ? "1.5px solid rgba(0,201,167,0.5)" : "1.5px solid hsl(var(--border))",
                color: count === n ? TEAL : "hsl(var(--muted-foreground))",
                boxShadow: count === n ? `0 0 12px rgba(0,201,167,0.2)` : undefined,
              }}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
      <button
        disabled={!topic.trim()}
        onClick={() => onGenerate(topic, notes, count)}
        className="w-full py-3.5 rounded-xl text-sm font-bold transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed hover:scale-[1.01] active:scale-[0.99]"
        style={{
          background: "linear-gradient(135deg, rgba(0,201,167,0.18) 0%, rgba(0,201,167,0.08) 100%)",
          border: "1.5px solid rgba(0,201,167,0.5)",
          color: TEAL,
          boxShadow: "0 0 20px rgba(0,201,167,0.2), inset 0 1px 0 rgba(255,255,255,0.05)",
        }}
      >
        <Zap className="w-4 h-4 inline mr-2 fill-current" />
        Generate Flashcards
      </button>
    </div>
  );
}

/* ── Review Phase ───────────────────────────────────────────────── */
const GRADE_CONFIG = [
  { grade: 1, label: "Again", color: "#ef4444", key: "1" },
  { grade: 3, label: "Hard", color: AMBER, key: "2" },
  { grade: 4, label: "Good", color: TEAL, key: "3" },
  { grade: 5, label: "Easy", color: "#22c55e", key: "4" },
];

function ReviewPhase({
  cards,
  topic,
  onStartQuiz,
}: {
  cards: Card[];
  topic: string;
  onStartQuiz: () => void;
}) {
  const [sm2, setSm2] = useState<Record<string, SM2State>>(loadSM2);
  const [flipped, setFlipped] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [sessionDone, setSessionDone] = useState(false);
  const [showBack, setShowBack] = useState(false);
  const flipRef = useRef(false);

  const now = Date.now();
  const newUsedToday = getNewCardsUsedToday();

  const dueCards = cards.filter((c) => {
    const s = sm2[c.id];
    return s && s.due <= now;
  }).sort((a, b) => (sm2[a.id]?.due ?? 0) - (sm2[b.id]?.due ?? 0));

  const newCards = cards.filter((c) => !sm2[c.id]);
  const newAllowed = Math.max(0, DAILY_NEW_DEFAULT - newUsedToday);
  const shuffledNew = fisherYates(newCards).slice(0, newAllowed);

  const queue = [...dueCards, ...shuffledNew];
  const currentCard = queue[0] ?? null;

  const currentSM2 = currentCard ? (sm2[currentCard.id] ?? defaultSM2()) : defaultSM2();
  const isLeech = currentCard && currentSM2.lapses > 4;
  const streak = getStreak();

  const totalDue = dueCards.length;
  const totalNew = Math.min(newCards.length, newAllowed);
  const remaining = queue.length;

  useEffect(() => {
    if (!currentCard) setSessionDone(true);
  }, [currentCard]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === " " && !flipped) { e.preventDefault(); setFlipped(true); setShowBack(true); }
      if (flipped) {
        const g = GRADE_CONFIG.find((gc) => gc.key === e.key);
        if (g) handleGrade(g.grade);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const handleGrade = useCallback((grade: number) => {
    if (!currentCard || flipRef.current) return;
    flipRef.current = true;
    const wasNew = !sm2[currentCard.id];
    const newState = sm2Update(sm2[currentCard.id] ?? defaultSM2(), grade);
    const updated = { ...sm2, [currentCard.id]: newState };
    setSm2(updated);
    saveSM2(updated);
    if (wasNew) incrementNewCardsToday();
    bumpStreak();
    if (grade >= 3) setCorrect((c) => c + 1);
    setReviewed((r) => r + 1);
    setFlipped(false);
    setShowBack(false);
    setTimeout(() => { flipRef.current = false; }, 50);
  }, [currentCard, sm2]);

  if (sessionDone || !currentCard) {
    const accuracy = reviewed > 0 ? Math.round((correct / reviewed) * 100) : 0;
    const dueTomorrow = cards.filter((c) => {
      const s = sm2[c.id];
      return s && s.due > now && s.due <= now + 86400000;
    }).length;

    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center gap-6 text-center py-4 max-w-sm mx-auto"
      >
        <div className="text-5xl">🎉</div>
        <div>
          <h3 className="font-bold text-lg mb-1">Session complete!</h3>
          <p className="text-muted-foreground text-sm">You crushed it. Here's how it went:</p>
        </div>
        <div className="grid grid-cols-2 gap-3 w-full">
          {[
            { label: "Cards reviewed", value: reviewed },
            { label: "Accuracy", value: `${accuracy}%` },
            { label: "Due tomorrow", value: dueTomorrow },
            { label: "Streak 🔥", value: `${streak} day${streak !== 1 ? "s" : ""}` },
          ].map(({ label, value }) => (
            <div key={label} className="rounded-xl p-3 border border-border bg-card text-center">
              <p className="text-lg font-bold tabular-nums" style={{ color: TEAL }}>{value}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">{label}</p>
            </div>
          ))}
        </div>
        <button
          onClick={onStartQuiz}
          className="w-full py-3 rounded-xl text-sm font-bold transition-all"
          style={{
            background: `rgba(${245},${166},${35},0.12)`,
            border: `1.5px solid ${AMBER}60`,
            color: AMBER,
            boxShadow: `0 0 16px ${AMBER}25`,
          }}
        >
          <HelpCircle className="w-4 h-4 inline mr-2" />
          Take the AI Quiz
        </button>
      </motion.div>
    );
  }

  const displayFront = currentCard.type === "reversed" ? currentCard.back : currentCard.front;
  const displayBack = currentCard.type === "reversed" ? currentCard.front : currentCard.back;
  const isCloze = currentCard.type === "cloze";

  return (
    <div className="flex flex-col gap-4 items-center w-full max-w-lg mx-auto">
      {/* Progress */}
      <div className="w-full flex items-center justify-between text-xs text-muted-foreground">
        <span>{remaining} remaining · {totalDue} due · {totalNew} new</span>
        <span className="flex items-center gap-1.5">
          {streak > 0 && <span>🔥 {streak}d</span>}
          <span>{reviewed > 0 ? Math.round((correct / reviewed) * 100) : 0}% acc</span>
        </span>
      </div>
      <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${cards.length > 0 ? Math.round((reviewed / cards.length) * 100) : 0}%`, background: TEAL, boxShadow: `0 0 8px ${TEAL}60` }}
        />
      </div>

      {/* Card */}
      <div className="w-full" style={{ perspective: 1000 }}>
        <motion.div
          className="relative w-full cursor-pointer select-none"
          style={{ minHeight: 220, transformStyle: "preserve-3d" }}
          onClick={() => { if (!flipped) { setFlipped(true); setShowBack(true); } }}
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        >
          {/* Front */}
          <div
            className="absolute inset-0 rounded-2xl border border-border p-6 flex flex-col items-center justify-center"
            style={{ background: "hsl(var(--card))", backfaceVisibility: "hidden" }}
          >
            {isLeech && (
              <div className="absolute top-3 right-3 flex items-center gap-1 text-[10px] text-yellow-400 bg-yellow-400/10 border border-yellow-400/30 px-2 py-0.5 rounded-full">
                <AlertTriangle className="w-3 h-3" />
                Leech — consider rewriting
              </div>
            )}
            <div className="absolute top-3 left-3 flex gap-2">
              <DifficultyDot EF={currentSM2.EF} />
            </div>
            <div className="text-center">
              {isCloze ? (
                <p className="text-base leading-relaxed">{renderCloze(displayFront, false)}</p>
              ) : (
                <p className="text-base leading-relaxed">{displayFront}</p>
              )}
              {currentCard.type === "reversed" && (
                <p className="text-[10px] text-muted-foreground mt-3">↩ Reversed card</p>
              )}
            </div>
            <p className="absolute bottom-4 text-[11px] text-muted-foreground/50">Click to reveal · Space</p>
          </div>

          {/* Back */}
          <div
            className="absolute inset-0 rounded-2xl border p-6 flex flex-col items-center justify-center"
            style={{
              background: "hsl(var(--card))",
              border: `1px solid rgba(0,201,167,0.3)`,
              backfaceVisibility: "hidden",
              transform: "rotateY(180deg)",
              boxShadow: "0 0 24px rgba(0,201,167,0.1)",
            }}
          >
            <div className="text-center">
              {isCloze ? (
                <p className="text-base leading-relaxed">{renderCloze(displayFront, true)}</p>
              ) : (
                <p className="text-lg font-bold" style={{ color: TEAL }}>{displayBack}</p>
              )}
            </div>
          </div>
        </motion.div>
      </div>

      {/* Grading */}
      <AnimatePresence>
        {showBack && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            className="w-full grid grid-cols-4 gap-2"
          >
            {GRADE_CONFIG.map(({ grade, label, color, key }) => (
              <button
                key={grade}
                onClick={() => handleGrade(grade)}
                className="py-2.5 rounded-xl text-sm font-bold transition-all hover:scale-[1.03] active:scale-[0.97]"
                style={{
                  background: `${color}18`,
                  border: `1.5px solid ${color}50`,
                  color,
                  boxShadow: `0 0 10px ${color}20`,
                }}
              >
                <span className="block text-[10px] opacity-60 mb-0.5">{key}</span>
                {label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <p className="text-[10px] text-muted-foreground/40">Again=1 · Hard=2 · Good=3 · Easy=4</p>
    </div>
  );
}

/* ── Quiz Phase ─────────────────────────────────────────────────── */
function QuizPhase({
  topic,
  cards,
  questions,
  isLoading,
}: {
  topic: string;
  cards: Card[];
  questions: QuizQ[];
  isLoading: boolean;
}) {
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [graded, setGraded] = useState<Record<number, boolean>>({});
  const [done, setDone] = useState(false);
  const [shortInput, setShortInput] = useState("");

  if (isLoading) {
    return (
      <div className="flex flex-col items-center gap-3 py-12 text-muted-foreground">
        <Loader2 className="w-6 h-6 animate-spin" />
        <p className="text-sm">Generating quiz questions…</p>
      </div>
    );
  }

  if (!questions.length) {
    return (
      <div className="flex flex-col items-center gap-3 py-12 text-muted-foreground">
        <HelpCircle className="w-8 h-8" />
        <p className="text-sm">No questions generated. Try again.</p>
      </div>
    );
  }

  if (done) {
    const total = questions.length;
    const correct = Object.values(graded).filter(Boolean).length;
    const pct = Math.round((correct / total) * 100);

    const weakTopics = questions
      .filter((_, i) => !graded[i])
      .flatMap((q) => {
        const card = cards.find((c) => q.question.toLowerCase().includes(c.front.toLowerCase().slice(0, 20)));
        return card?.tags ?? [];
      })
      .filter((t, i, a) => a.indexOf(t) === i)
      .slice(0, 3);

    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-5 max-w-sm mx-auto"
      >
        <div className="text-center">
          <div className="text-4xl mb-2">{pct >= 80 ? "🏆" : pct >= 60 ? "📚" : "💡"}</div>
          <h3 className="font-bold text-lg mb-1">{pct}% — {pct >= 80 ? "Excellent!" : pct >= 60 ? "Good effort!" : "Keep studying!"}</h3>
          <p className="text-muted-foreground text-sm">{correct} of {total} correct</p>
        </div>

        {weakTopics.length > 0 && (
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">Review these topics</p>
            <div className="flex flex-wrap gap-2">
              {weakTopics.map((t) => (
                <span key={t} className="px-2 py-0.5 rounded-full text-xs font-medium bg-amber-400/10 text-amber-400 border border-amber-400/30">{t}</span>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          {questions.map((q, i) => (
            <div key={q.id} className="flex items-start gap-2.5 rounded-xl border border-border bg-card p-3">
              <div className="mt-0.5 shrink-0">
                {graded[i] ? (
                  <Check className="w-4 h-4 text-green-400" />
                ) : (
                  <X className="w-4 h-4 text-red-400" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-foreground leading-snug">{q.question}</p>
                {!graded[i] && (
                  <>
                    <p className="text-xs text-muted-foreground mt-1">Your answer: <span className="text-foreground">{answers[i] || "—"}</span></p>
                    <p className="text-xs text-muted-foreground mt-0.5">Correct: <span style={{ color: TEAL }}>{q.correctAnswer}</span></p>
                    <p className="text-xs text-muted-foreground/70 mt-0.5 italic">{q.explanation}</p>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </motion.div>
    );
  }

  const q = questions[qIndex];
  const answered = answers[qIndex] !== undefined;
  const isCorrect = graded[qIndex];

  const handleAnswer = (answer: string) => {
    if (answered) return;
    const correct = answer.toLowerCase().trim() === q.correctAnswer.toLowerCase().trim()
      || (q.type === "multiple_choice" && answer === q.correctAnswer);
    setAnswers((a) => ({ ...a, [qIndex]: answer }));
    setGraded((g) => ({ ...g, [qIndex]: correct }));
  };

  const handleNext = () => {
    setShortInput("");
    if (qIndex + 1 >= questions.length) setDone(true);
    else setQIndex((i) => i + 1);
  };

  return (
    <div className="flex flex-col gap-5 max-w-lg mx-auto w-full">
      {/* Progress */}
      <div className="flex items-center gap-3">
        <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${Math.round(((qIndex) / questions.length) * 100)}%`, background: AMBER, boxShadow: `0 0 8px ${AMBER}60` }}
          />
        </div>
        <span className="text-xs text-muted-foreground shrink-0">{qIndex + 1}/{questions.length}</span>
      </div>

      {/* Question card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={qIndex}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.22 }}
          className="rounded-2xl border border-border bg-card p-6"
        >
          <div className="flex items-center gap-2 mb-4">
            <span
              className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border"
              style={{
                background: `${AMBER}18`,
                borderColor: `${AMBER}40`,
                color: AMBER,
              }}
            >
              {q.type === "multiple_choice" ? "Multiple Choice" : q.type === "true_false" ? "True / False" : "Short Answer"}
            </span>
          </div>
          <p className="text-base leading-relaxed mb-5">{q.question}</p>

          {(q.type === "multiple_choice" || q.type === "true_false") && q.options && (
            <div className="space-y-2">
              {q.options.map((opt) => {
                const selected = answers[qIndex] === opt;
                const isRight = opt === q.correctAnswer;
                let bg = "hsl(var(--muted)/0.4)";
                let border = "hsl(var(--border))";
                let color = "hsl(var(--foreground))";
                if (answered && isRight) { bg = "rgba(34,197,94,0.12)"; border = "rgba(34,197,94,0.5)"; color = "#22c55e"; }
                else if (answered && selected && !isRight) { bg = "rgba(239,68,68,0.1)"; border = "rgba(239,68,68,0.4)"; color = "#ef4444"; }

                return (
                  <button
                    key={opt}
                    onClick={() => handleAnswer(opt)}
                    disabled={answered}
                    className="w-full text-left px-4 py-3 rounded-xl text-sm transition-all"
                    style={{ background: bg, border: `1px solid ${border}`, color }}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          )}

          {q.type === "short_answer" && (
            <div className="space-y-3">
              <input
                value={shortInput}
                onChange={(e) => setShortInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !answered && shortInput.trim() && handleAnswer(shortInput.trim())}
                disabled={answered}
                placeholder="Type your answer…"
                className="w-full rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm focus:outline-none focus:border-primary/50 text-foreground placeholder:text-muted-foreground disabled:opacity-60"
              />
              {!answered && (
                <button
                  onClick={() => handleAnswer(shortInput.trim())}
                  disabled={!shortInput.trim()}
                  className="px-4 py-2 rounded-xl text-sm font-medium disabled:opacity-40"
                  style={{ background: "rgba(0,201,167,0.12)", border: "1px solid rgba(0,201,167,0.4)", color: TEAL }}
                >
                  Submit
                </button>
              )}
            </div>
          )}

          {answered && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 rounded-xl p-3"
              style={{
                background: isCorrect ? "rgba(34,197,94,0.08)" : "rgba(239,68,68,0.08)",
                border: `1px solid ${isCorrect ? "rgba(34,197,94,0.3)" : "rgba(239,68,68,0.3)"}`,
              }}
            >
              <p className="text-sm font-semibold mb-1" style={{ color: isCorrect ? "#22c55e" : "#ef4444" }}>
                {isCorrect ? "✓ Correct!" : `✗ The answer is: ${q.correctAnswer}`}
              </p>
              <p className="text-xs text-muted-foreground leading-snug">{q.explanation}</p>
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>

      {answered && (
        <button
          onClick={handleNext}
          className="w-full py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all"
          style={{ background: `${AMBER}18`, border: `1.5px solid ${AMBER}50`, color: AMBER }}
        >
          {qIndex + 1 >= questions.length ? "See Results" : "Next Question"}
          <ChevronRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

/* ── Main FlashcardPanel ─────────────────────────────────────────── */
type Phase = "input" | "generating" | "review" | "quiz-loading" | "quiz";

export function FlashcardPanel({ onBack }: { onBack: () => void }) {
  const [phase, setPhase] = useState<Phase>("input");
  const [topic, setTopic] = useState("");
  const [cards, setCards] = useState<Card[]>([]);
  const [quizQuestions, setQuizQuestions] = useState<QuizQ[]>([]);

  const generateFlashcards = useGenerateFlashcards();
  const generateQuiz = useGenerateQuiz();

  const handleGenerate = async (t: string, notes: string, count: number) => {
    setTopic(t);
    setPhase("generating");
    try {
      const result = await generateFlashcards.mutateAsync({
        data: { topic: t, notes: notes || undefined, count },
      });
      setCards(result as Card[]);
      setPhase("review");
    } catch {
      setPhase("input");
    }
  };

  const handleStartQuiz = async () => {
    setPhase("quiz-loading");
    try {
      const result = await generateQuiz.mutateAsync({
        data: {
          topic,
          cards: cards.map((c) => ({ front: c.front, back: c.back })),
          count: Math.min(10, Math.max(5, Math.round(cards.length / 3))),
        },
      });
      setQuizQuestions(result as QuizQ[]);
      setPhase("quiz");
    } catch {
      setPhase("review");
    }
  };

  const phaseLabel: Record<Phase, string> = {
    input: "Flashcard Generator",
    generating: "Generating…",
    review: `${cards.length} Cards · ${topic}`,
    "quiz-loading": "Building Quiz…",
    quiz: `Quiz · ${topic}`,
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="shrink-0 flex items-center gap-3 px-8 pt-6 pb-4 border-b border-border">
        <button
          onClick={onBack}
          className="w-8 h-8 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4" style={{ color: TEAL }} />
          <span className="text-sm font-semibold">{phaseLabel[phase]}</span>
        </div>
        {phase === "review" && cards.length > 0 && (
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={() => setPhase("input")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground border border-border hover:bg-muted/50 transition-all"
            >
              <RefreshCw className="w-3 h-3" />
              New deck
            </button>
            <button
              onClick={handleStartQuiz}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
              style={{ background: `${AMBER}18`, border: `1px solid ${AMBER}40`, color: AMBER }}
            >
              <HelpCircle className="w-3 h-3" />
              Quiz me
            </button>
          </div>
        )}
        {phase === "quiz" && (
          <button
            onClick={() => setPhase("review")}
            className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground border border-border hover:bg-muted/50 transition-all"
          >
            <RotateCcw className="w-3 h-3" />
            Back to cards
          </button>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-8 py-6">
        <AnimatePresence mode="wait">
          {phase === "input" && (
            <motion.div key="input" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <InputPhase onGenerate={handleGenerate} />
            </motion.div>
          )}
          {phase === "generating" && (
            <motion.div key="gen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="flex flex-col items-center gap-4 py-16 text-muted-foreground"
            >
              <Loader2 className="w-8 h-8 animate-spin" style={{ color: TEAL }} />
              <p className="text-sm">Generating cards for <span style={{ color: TEAL }}>{topic}</span>…</p>
              <p className="text-xs opacity-60">Applying Wozniak's minimum information principle</p>
            </motion.div>
          )}
          {phase === "review" && (
            <motion.div key="review" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <ReviewPhase cards={cards} topic={topic} onStartQuiz={handleStartQuiz} />
            </motion.div>
          )}
          {(phase === "quiz-loading" || phase === "quiz") && (
            <motion.div key="quiz" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <QuizPhase
                topic={topic}
                cards={cards}
                questions={quizQuestions}
                isLoading={phase === "quiz-loading"}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
