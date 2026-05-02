import { useState, useEffect } from "react";
import { useGenerateQuiz } from "@workspace/api-client-react";
import { useGetProfile } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { motion, AnimatePresence } from "framer-motion";
import {
  ClipboardList, Plus, ChevronRight, Check, X, Loader2,
  FolderOpen, Folder, Trash2, RotateCcw, ArrowLeft, Trophy,
} from "lucide-react";

/* ── Constants ──────────────────────────────────────────────────── */
const TEAL = "#00c9a7";
const AMBER = "#f5a623";
const QUIZZES_KEY = "impulse_quizzes_v2";

/* ── Types ──────────────────────────────────────────────────────── */
interface QuizQ {
  id: string;
  question: string;
  type: "multiple_choice" | "short_answer" | "true_false";
  options?: string[];
  correctAnswer: string;
  explanation: string;
}

interface QuizAttempt {
  id: string;
  completedAt: number;
  score: number;
  correct: number;
  total: number;
}

interface SavedQuiz {
  id: string;
  title: string;
  subject: string;
  notes: string;
  questions: QuizQ[];
  createdAt: number;
  attempts: QuizAttempt[];
}

/* ── localStorage helpers ───────────────────────────────────────── */
function loadQuizzes(): SavedQuiz[] {
  try { return JSON.parse(localStorage.getItem(QUIZZES_KEY) ?? "[]"); } catch { return []; }
}
function saveQuizzes(quizzes: SavedQuiz[]) {
  localStorage.setItem(QUIZZES_KEY, JSON.stringify(quizzes));
}

function normalizeText(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function toKeywords(value: string) {
  return normalizeText(value)
    .split(" ")
    .filter((word) => word.length > 2 && !["the", "and", "for", "with", "that", "this", "from", "into", "are", "was", "were", "have", "has", "had", "you", "your", "but", "not", "can", "will", "all", "any", "use"].includes(word));
}

function shortAnswerScore(answer: string, correctAnswer: string) {
  const answerKeywords = new Set(toKeywords(answer));
  const correctKeywords = toKeywords(correctAnswer);
  if (correctKeywords.length === 0) return normalizeText(answer) === normalizeText(correctAnswer);
  const matched = correctKeywords.filter((keyword) => answerKeywords.has(keyword)).length;
  return matched / correctKeywords.length >= 0.5;
}

function buildWeakTopics(questions: QuizQ[], graded: Record<number, boolean>) {
  return questions
    .filter((_, i) => graded[i] === false)
    .map((q) => ({
      question: q.question,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
    }));
}

/* ── Quiz taking component ──────────────────────────────────────── */
function TakeQuiz({
  quiz,
  onFinish,
  onBack,
}: {
  quiz: SavedQuiz;
  onFinish: (attempt: QuizAttempt) => void;
  onBack: () => void;
}) {
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [graded, setGraded] = useState<Record<number, boolean>>({});
  const [shortInput, setShortInput] = useState("");
  const [done, setDone] = useState(false);
  const [saved, setSaved] = useState(false);

  const questions = quiz.questions;
  const q = questions[qIndex];
  const answered = answers[qIndex] !== undefined;
  const isCorrect = graded[qIndex];
  const weakTopics = done ? buildWeakTopics(questions, graded) : [];

  useEffect(() => {
    if (done && !saved) {
      const correct = Object.values(graded).filter(Boolean).length;
      const total = questions.length;
      const attempt: QuizAttempt = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        completedAt: Date.now(),
        score: Math.round((correct / total) * 100),
        correct,
        total,
      };
      onFinish(attempt);
      setSaved(true);
    }
  }, [done, saved, graded, questions.length, onFinish]);

  const handleAnswer = (answer: string) => {
    if (answered) return;
    let correct: boolean;
    if (q.type === "short_answer") {
      correct = shortAnswerScore(answer, q.correctAnswer);
    } else {
      correct = answer.toLowerCase().trim() === q.correctAnswer.toLowerCase().trim();
    }
    setAnswers((a) => ({ ...a, [qIndex]: answer }));
    setGraded((g) => ({ ...g, [qIndex]: correct }));
  };

  const handleNext = () => {
    setShortInput("");
    if (qIndex + 1 >= questions.length) setDone(true);
    else setQIndex((i) => i + 1);
  };

  if (done) {
    const correct = Object.values(graded).filter(Boolean).length;
    const total = questions.length;
    const pct = Math.round((correct / total) * 100);
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-5 max-w-lg mx-auto"
      >
        <div className="text-center py-6">
          <div className="text-5xl mb-3">{pct >= 80 ? "🏆" : pct >= 60 ? "📚" : "💡"}</div>
          <h3 className="font-bold text-2xl mb-1" style={{ color: pct >= 80 ? TEAL : pct >= 60 ? AMBER : "#ef4444" }}>
            {pct}%
          </h3>
          <p className="text-muted-foreground">{correct} of {total} correct · {pct >= 80 ? "Excellent!" : pct >= 60 ? "Good effort!" : "Keep studying!"}</p>
        </div>

        {weakTopics.length > 0 && (
          <div
            className="rounded-2xl border p-4"
            style={{ background: "rgba(245,166,35,0.06)", borderColor: `${AMBER}35` }}
          >
            <div className="flex items-center gap-2 mb-3">
              <span className="text-base">📌</span>
              <p className="text-xs font-bold uppercase tracking-wider" style={{ color: AMBER }}>
                Topics to focus on ({weakTopics.length} missed)
              </p>
            </div>
            <div className="space-y-2.5">
              {weakTopics.map((item, i) => (
                <div key={i} className="space-y-0.5">
                  <p className="text-xs font-medium leading-snug">{item.question}</p>
                  <p className="text-[11px] text-muted-foreground">
                    Answer: <span style={{ color: TEAL }}>{item.correctAnswer}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          {questions.map((question, i) => (
            <div key={question.id} className="flex items-start gap-2.5 rounded-xl border border-border bg-card p-3">
              <div className="mt-0.5 shrink-0">
                {graded[i] ? <Check className="w-4 h-4 text-green-400" /> : <X className="w-4 h-4 text-red-400" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium leading-snug">{question.question}</p>
                {!graded[i] && (
                  <>
                    <p className="text-xs text-muted-foreground mt-1">Your answer: <span className="text-foreground">{answers[i] || "—"}</span></p>
                    <p className="text-xs text-muted-foreground mt-0.5">Correct: <span style={{ color: TEAL }}>{question.correctAnswer}</span></p>
                    <p className="text-xs text-muted-foreground/70 mt-0.5 italic">{question.explanation}</p>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={onBack}
          className="w-full py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 border border-border hover:bg-muted/40 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to library
        </button>
      </motion.div>
    );
  }

  return (
    <div className="flex flex-col gap-5 max-w-lg mx-auto w-full">
      {/* Header row */}
      <div className="flex items-center gap-3">
        <button
          onClick={onBack}
          className="w-7 h-7 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${Math.round((qIndex / questions.length) * 100)}%`, background: AMBER, boxShadow: `0 0 8px ${AMBER}60` }}
          />
        </div>
        <span className="text-xs text-muted-foreground shrink-0">{qIndex + 1}/{questions.length}</span>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={qIndex}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.2 }}
          className="rounded-2xl border border-border bg-card p-6"
        >
          <div className="flex items-center gap-2 mb-4">
            <span
              className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border"
              style={{ background: `${AMBER}18`, borderColor: `${AMBER}40`, color: AMBER }}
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
                className="w-full rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm focus:outline-none focus:border-primary/50 disabled:opacity-60"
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
                {isCorrect ? "✓ Correct!" : `✗ Answer: ${q.correctAnswer}`}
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

/* ── Create quiz form ───────────────────────────────────────────── */
function CreateQuizForm({
  subjects,
  onCancel,
  onCreate,
}: {
  subjects: string[];
  onCancel: () => void;
  onCreate: (quiz: SavedQuiz) => void;
}) {
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState(subjects[0] ?? "General");
  const [customSubject, setCustomSubject] = useState("");
  const [notes, setNotes] = useState("");
  const [count, setCount] = useState(10);
  const [isGenerating, setIsGenerating] = useState(false);

  const generateQuiz = useGenerateQuiz();
  const activeSubject = subject === "__custom__" ? customSubject : subject;

  const handleGenerate = async () => {
    if (!title.trim() || !activeSubject.trim()) return;
    setIsGenerating(true);
    try {
      const questions = await generateQuiz.mutateAsync({
        data: { topic: title.trim(), notes: notes.trim() || undefined, count },
      });
      const quiz: SavedQuiz = {
        id: `quiz-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        title: title.trim(),
        subject: activeSubject.trim(),
        notes: notes.trim(),
        questions: questions as QuizQ[],
        createdAt: Date.now(),
        attempts: [],
      };
      onCreate(quiz);
    } catch {
      setIsGenerating(false);
    }
  };

  if (isGenerating) {
    return (
      <div className="flex flex-col items-center gap-4 py-20 text-muted-foreground">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: TEAL }} />
        <p className="text-sm">Generating <span style={{ color: TEAL }}>{count} questions</span> for <span className="text-foreground font-medium">{title}</span>…</p>
        <p className="text-xs opacity-60">Grounding answers in your notes</p>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-lg mx-auto space-y-5"
    >
      <div className="flex items-center gap-3 mb-2">
        <button
          onClick={onCancel}
          className="w-7 h-7 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <h2 className="text-base font-semibold">New Quiz</h2>
      </div>

      {/* Title */}
      <div>
        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Quiz Title *</label>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Cell Biology Chapter 3"
          className="w-full rounded-xl border border-border bg-card px-4 py-3 text-sm focus:outline-none focus:border-primary/50"
        />
      </div>

      {/* Subject folder */}
      <div>
        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Subject Folder *</label>
        <select
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="w-full rounded-xl border border-border bg-card px-4 py-3 text-sm focus:outline-none focus:border-primary/50 appearance-none"
        >
          {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
          <option value="General">General</option>
          <option value="__custom__">+ Custom subject…</option>
        </select>
        {subject === "__custom__" && (
          <input
            value={customSubject}
            onChange={(e) => setCustomSubject(e.target.value)}
            placeholder="Enter subject name"
            className="w-full mt-2 rounded-xl border border-border bg-card px-4 py-3 text-sm focus:outline-none focus:border-primary/50"
          />
        )}
      </div>

      {/* Notes */}
      <div>
        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Notes / Content <span className="normal-case text-muted-foreground/60">(optional — paste your notes for accurate questions)</span></label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Paste your lecture notes, textbook extracts, or any study material here… The AI will generate questions grounded exclusively in this content."
          rows={7}
          className="w-full rounded-xl border border-border bg-card px-4 py-3 text-sm focus:outline-none focus:border-primary/50 resize-none placeholder:text-muted-foreground/50"
        />
        {notes.length > 0 && (
          <p className="text-[11px] text-muted-foreground mt-1">{notes.length.toLocaleString()} chars · {Math.ceil(notes.length / 5)} words approx.</p>
        )}
      </div>

      {/* Question count */}
      <div>
        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Number of Questions</label>
        <div className="flex gap-2">
          {[5, 10, 15, 20].map((n) => (
            <button
              key={n}
              onClick={() => setCount(n)}
              className="flex-1 py-2.5 rounded-xl text-sm font-medium transition-all"
              style={
                count === n
                  ? { background: `${TEAL}18`, border: `1.5px solid ${TEAL}50`, color: TEAL }
                  : { background: "hsl(var(--muted)/0.4)", border: "1px solid hsl(var(--border))", color: "hsl(var(--muted-foreground))" }
              }
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      {/* Generate */}
      <button
        onClick={handleGenerate}
        disabled={!title.trim() || !activeSubject.trim()}
        className="w-full py-3.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
        style={{ background: `${TEAL}18`, border: `1.5px solid ${TEAL}50`, color: TEAL, boxShadow: `0 0 16px ${TEAL}20` }}
      >
        <ClipboardList className="w-4 h-4" />
        Generate Quiz
      </button>
    </motion.div>
  );
}

/* ── Quiz library ───────────────────────────────────────────────── */
function QuizLibrary({
  quizzes,
  onNew,
  onTake,
  onDelete,
}: {
  quizzes: SavedQuiz[];
  onNew: () => void;
  onTake: (quiz: SavedQuiz) => void;
  onDelete: (id: string) => void;
}) {
  const [openFolders, setOpenFolders] = useState<Set<string>>(new Set());

  const bySubject = quizzes.reduce<Record<string, SavedQuiz[]>>((acc, q) => {
    const s = q.subject || "General";
    if (!acc[s]) acc[s] = [];
    acc[s].push(q);
    return acc;
  }, {});

  const toggleFolder = (subject: string) => {
    setOpenFolders((prev) => {
      const next = new Set(prev);
      if (next.has(subject)) next.delete(subject);
      else next.add(subject);
      return next;
    });
  };

  useEffect(() => {
    if (Object.keys(bySubject).length > 0) {
      setOpenFolders(new Set(Object.keys(bySubject)));
    }
  }, [quizzes.length]);

  if (quizzes.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center gap-5 py-20 text-center"
      >
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center"
          style={{ background: `${TEAL}12`, border: `1.5px solid ${TEAL}30` }}
        >
          <ClipboardList className="w-8 h-8" style={{ color: TEAL }} />
        </div>
        <div>
          <h3 className="font-semibold text-lg mb-1">No quizzes yet</h3>
          <p className="text-muted-foreground text-sm max-w-xs">Create your first quiz from your notes — the AI will generate questions and save them here for review any time.</p>
        </div>
        <button
          onClick={onNew}
          className="flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold transition-all"
          style={{ background: `${TEAL}18`, border: `1.5px solid ${TEAL}50`, color: TEAL, boxShadow: `0 0 16px ${TEAL}20` }}
        >
          <Plus className="w-4 h-4" />
          Create First Quiz
        </button>
      </motion.div>
    );
  }

  return (
    <div className="space-y-3">
      {Object.entries(bySubject).map(([subject, subjectQuizzes]) => {
        const isOpen = openFolders.has(subject);
        const total = subjectQuizzes.length;
        const withAttempts = subjectQuizzes.filter((q) => q.attempts.length > 0).length;
        return (
          <motion.div
            key={subject}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-border overflow-hidden"
          >
            {/* Folder header */}
            <button
              onClick={() => toggleFolder(subject)}
              className="w-full flex items-center gap-3 px-5 py-4 bg-card hover:bg-muted/30 transition-colors"
            >
              {isOpen
                ? <FolderOpen className="w-4 h-4 shrink-0" style={{ color: AMBER }} />
                : <Folder className="w-4 h-4 shrink-0" style={{ color: AMBER }} />
              }
              <span className="font-semibold text-sm flex-1 text-left">{subject}</span>
              <span className="text-xs text-muted-foreground">{total} quiz{total !== 1 ? "zes" : ""} · {withAttempts} attempted</span>
              <ChevronRight className={`w-4 h-4 text-muted-foreground transition-transform ${isOpen ? "rotate-90" : ""}`} />
            </button>

            {/* Quiz cards inside folder */}
            <AnimatePresence>
              {isOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="border-t border-border divide-y divide-border/50">
                    {subjectQuizzes.map((quiz) => {
                      const lastAttempt = quiz.attempts[quiz.attempts.length - 1];
                      const bestScore = quiz.attempts.length > 0
                        ? Math.max(...quiz.attempts.map((a) => a.score))
                        : null;
                      const scoreColor = bestScore !== null
                        ? bestScore >= 80 ? TEAL : bestScore >= 60 ? AMBER : "#ef4444"
                        : "hsl(var(--muted-foreground))";

                      return (
                        <div key={quiz.id} className="flex items-center gap-4 px-5 py-3.5 bg-card/50 group hover:bg-muted/20 transition-colors">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{quiz.title}</p>
                            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                              <span className="text-[11px] text-muted-foreground">{quiz.questions.length} questions</span>
                              {quiz.attempts.length > 0 && (
                                <span className="text-[11px] text-muted-foreground">· {quiz.attempts.length} attempt{quiz.attempts.length !== 1 ? "s" : ""}</span>
                              )}
                              {lastAttempt && (
                                <span className="text-[11px] text-muted-foreground">
                                  · last: {new Date(lastAttempt.completedAt).toLocaleDateString()}
                                </span>
                              )}
                            </div>
                          </div>

                          {bestScore !== null && (
                            <div className="text-right shrink-0">
                              <div className="flex items-center gap-1">
                                <Trophy className="w-3 h-3" style={{ color: scoreColor }} />
                                <span className="text-sm font-bold tabular-nums" style={{ color: scoreColor }}>{bestScore}%</span>
                              </div>
                              <p className="text-[10px] text-muted-foreground">best</p>
                            </div>
                          )}

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              onClick={() => onTake(quiz)}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
                              style={{ background: `${TEAL}14`, border: `1px solid ${TEAL}35`, color: TEAL }}
                            >
                              {quiz.attempts.length > 0 ? <RotateCcw className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                              {quiz.attempts.length > 0 ? "Retry" : "Start"}
                            </button>
                            <button
                              onClick={() => onDelete(quiz.id)}
                              className="w-7 h-7 flex items-center justify-center rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-400/10 transition-all opacity-0 group-hover:opacity-100"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        );
      })}
    </div>
  );
}

/* ── Main Quiz page ─────────────────────────────────────────────── */
type View = "library" | "create" | "taking";

export default function QuizPage() {
  const [view, setView] = useState<View>("library");
  const [quizzes, setQuizzes] = useState<SavedQuiz[]>([]);
  const [activeQuiz, setActiveQuiz] = useState<SavedQuiz | null>(null);

  const { data: profile } = useGetProfile();
  const subjects: string[] = profile?.subjects ?? [];

  useEffect(() => {
    setQuizzes(loadQuizzes());
  }, []);

  const handleCreate = (quiz: SavedQuiz) => {
    const updated = [quiz, ...quizzes];
    setQuizzes(updated);
    saveQuizzes(updated);
    setActiveQuiz(quiz);
    setView("taking");
  };

  const handleTake = (quiz: SavedQuiz) => {
    setActiveQuiz(quiz);
    setView("taking");
  };

  const handleDelete = (id: string) => {
    const updated = quizzes.filter((q) => q.id !== id);
    setQuizzes(updated);
    saveQuizzes(updated);
  };

  const handleFinish = (attempt: QuizAttempt) => {
    if (!activeQuiz) return;
    const updated = quizzes.map((q) =>
      q.id === activeQuiz.id
        ? { ...q, attempts: [...q.attempts, attempt] }
        : q
    );
    setQuizzes(updated);
    saveQuizzes(updated);
  };

  const handleBack = () => {
    setActiveQuiz(null);
    setView("library");
  };

  return (
    <Layout>
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-8 pt-7 pb-5 border-b border-border bg-background">
          <div className="max-w-3xl mx-auto flex items-start justify-between">
            <div>
              <p className="editorial-label mb-1">AI-POWERED STUDY TOOL</p>
              <h1 className="text-2xl font-bold font-serif">Quiz</h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                Generate quizzes from your notes · save and revisit any time · organised by subject
              </p>
            </div>
            {view === "library" && (
              <button
                onClick={() => setView("create")}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all mt-1"
                style={{ background: `${TEAL}18`, border: `1.5px solid ${TEAL}50`, color: TEAL, boxShadow: `0 0 12px ${TEAL}18` }}
              >
                <Plus className="w-4 h-4" />
                New Quiz
              </button>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-8 py-6">
          <div className="max-w-3xl mx-auto">
            <AnimatePresence mode="wait">
              {view === "library" && (
                <motion.div key="library" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <QuizLibrary
                    quizzes={quizzes}
                    onNew={() => setView("create")}
                    onTake={handleTake}
                    onDelete={handleDelete}
                  />
                </motion.div>
              )}
              {view === "create" && (
                <motion.div key="create" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <CreateQuizForm
                    subjects={subjects}
                    onCancel={() => setView("library")}
                    onCreate={handleCreate}
                  />
                </motion.div>
              )}
              {view === "taking" && activeQuiz && (
                <motion.div key="taking" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <TakeQuiz
                    quiz={activeQuiz}
                    onFinish={handleFinish}
                    onBack={handleBack}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </Layout>
  );
}
