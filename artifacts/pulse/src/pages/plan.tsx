import { useEffect, useMemo, useState, useCallback, type FormEvent } from "react";
import {
  useGetTasks,
  useGetProfile,
  useGetTodayMood,
  useUpdateTaskStatus,
  useSwapTask,
  useUpdateTask,
  useDeleteTask,
  useAddManualTask,
  useDeleteHabit,
  useLogMood,
  getGetTasksQueryKey,
  useGetHabits,
  useGetHabitLogs,
  useToggleHabit,
  useCreateHabit,
  getGetHabitLogsQueryKey,
  getGetHabitsQueryKey,
} from "@workspace/api-client-react";
import type { Task } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useLocation } from "wouter";
import {
  Check,
  Frown,
  RefreshCw,
  BookOpen,
  Coffee,
  Heart,
  Loader2,
  Clock,
  Zap,
  Brain,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Play,
  AlertTriangle,
  Flame,
  Pencil,
  Trash2,
  Plus,
  ArrowLeftRight,
  X,
  Save,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTimer } from "@/contexts/timer-context";
import { CoachWidget } from "@/components/coach-widget";

/* ── Deadline urgency helpers ──────────────────────────────────── */
function parseDeadline(s: string): { date: string; name: string } | null {
  const m = s.match(/^(\d{4}-\d{2}-\d{2})\s*[·•]\s*(.+)$/);
  return m ? { date: m[1], name: m[2].trim() } : null;
}

function daysUntil(dateStr: string): number {
  const target = new Date(dateStr + "T00:00:00");
  const now = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00");
  return Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

interface UrgentItem {
  name: string;
  daysLeft: number;
  tier: "critical" | "high" | "elevated";
}

function getUrgentDeadlines(deadlines: string[]): UrgentItem[] {
  return deadlines
    .map((d) => {
      const parsed = parseDeadline(d);
      if (!parsed) return null;
      const days = daysUntil(parsed.date);
      if (days < 0 || days > 7) return null;
      return {
        name: parsed.name,
        daysLeft: days,
        tier: days <= 1 ? "critical" : days <= 3 ? "high" : "elevated",
      } as UrgentItem;
    })
    .filter(Boolean)
    .sort((a, b) => a!.daysLeft - b!.daysLeft) as UrgentItem[];
}

const MOOD_LABELS: Record<string, { emoji: string; label: string; color: string }> = {
  tired: { emoji: "😴", label: "Tired", color: "bg-blue-500/15 text-blue-300 border-blue-500/20" },
  stressed: { emoji: "😰", label: "Stressed", color: "bg-orange-500/15 text-orange-300 border-orange-500/20" },
  neutral: { emoji: "😐", label: "Neutral", color: "bg-muted text-muted-foreground border-border" },
  okay: { emoji: "🙂", label: "Okay", color: "bg-[hsl(156_18%_15%)] text-[hsl(156_18%_65%)] border-[hsl(156_18%_30%)]" },
  motivated: { emoji: "🔥", label: "Motivated", color: "bg-primary/15 text-primary border-primary/25" },
};

const TYPE_ICONS = { study: BookOpen, break: Coffee, wellbeing: Heart };
const DIFFICULTY_COLORS = {
  easy: "bg-[hsl(156_18%_15%)] text-[hsl(156_18%_65%)] border-[hsl(156_18%_25%)]",
  medium: "bg-amber-500/15 text-amber-300 border-amber-500/20",
  hard: "bg-rose-500/15 text-rose-300 border-rose-500/20",
};

function getStudySteps(task: { type: string; subject: string; title: string; durationMinutes: number; difficulty: string }): string[] {
  if (task.type === "break") {
    return [
      "Step away from your desk completely",
      "Drink a glass of water or have a snack",
      "Do a quick stretch or short walk",
      "Take a few deep breaths to reset",
    ];
  }
  if (task.type === "wellbeing") {
    return [
      "Find a comfortable, quiet space",
      "Put your phone on do not disturb",
      "Focus on your breathing for 1–2 minutes",
      "Reflect on one thing that went well today",
    ];
  }
  const steps = [
    `Review your notes or textbook for ${task.subject}`,
    `Identify the key concepts related to: ${task.title}`,
    `Work through 2–3 practice problems or examples`,
  ];
  if (task.difficulty === "hard") {
    steps.push("Break the topic into smaller chunks if stuck");
    steps.push("Try the Pomodoro method: 25 min focus, 5 min break");
  } else if (task.difficulty === "medium") {
    steps.push("Summarise what you've learned in your own words");
  } else {
    steps.push("Challenge yourself with an extension question");
  }
  steps.push(`After ${task.durationMinutes} mins, note any remaining questions`);
  return steps;
}

/* ── Inline edit form ──────────────────────────────────────────── */
interface EditFormState {
  title: string;
  subject: string;
  durationMinutes: number;
  difficulty: "easy" | "medium" | "hard";
  type: "study" | "break" | "wellbeing";
}

function InlineEditForm({
  task,
  subjects,
  onSave,
  onCancel,
  saving,
}: {
  task: Task;
  subjects: string[];
  onSave: (data: EditFormState) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [form, setForm] = useState<EditFormState>({
    title: task.title,
    subject: task.subject,
    durationMinutes: task.durationMinutes,
    difficulty: task.difficulty as EditFormState["difficulty"],
    type: task.type as EditFormState["type"],
  });
  const update = <K extends keyof EditFormState>(k: K, v: EditFormState[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="p-5 space-y-3">
      <div className="flex items-center justify-between mb-1">
        <p className="editorial-label">Edit task</p>
        <button onClick={onCancel} className="text-muted-foreground hover:text-foreground transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>

      <input
        className="w-full bg-muted/60 border border-border rounded-md px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
        value={form.title}
        onChange={(e) => update("title", e.target.value)}
        placeholder="Task title"
      />

      <div className="grid grid-cols-2 gap-2">
        <select
          className="bg-muted/60 border border-border rounded-md px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          value={form.subject}
          onChange={(e) => update("subject", e.target.value)}
        >
          {[...subjects, "Break", "Wellness"].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          className="bg-muted/60 border border-border rounded-md px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          value={form.type}
          onChange={(e) => update("type", e.target.value as EditFormState["type"])}
        >
          <option value="study">Study</option>
          <option value="break">Break</option>
          <option value="wellbeing">Wellbeing</option>
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex items-center gap-1.5 bg-muted/60 border border-border rounded-md px-3 py-1.5">
          <Clock className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          <input
            type="number"
            min={5}
            max={180}
            className="w-full bg-transparent text-sm text-foreground focus:outline-none"
            value={form.durationMinutes}
            onChange={(e) => update("durationMinutes", parseInt(e.target.value, 10) || 30)}
          />
          <span className="text-xs text-muted-foreground shrink-0">min</span>
        </div>
        <select
          className="bg-muted/60 border border-border rounded-md px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          value={form.difficulty}
          onChange={(e) => update("difficulty", e.target.value as EditFormState["difficulty"])}
        >
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
      </div>

      <div className="flex gap-2 pt-1">
        <Button
          size="sm"
          className="h-7 text-xs rounded-md flex-1"
          onClick={() => onSave(form)}
          disabled={saving || !form.title.trim()}
        >
          {saving ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Save className="w-3 h-3 mr-1" />}
          Save
        </Button>
        <Button size="sm" variant="outline" className="h-7 text-xs rounded-md" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

/* ── Add task form ─────────────────────────────────────────────── */
interface AddFormState {
  title: string;
  subject: string;
  type: "study" | "break" | "wellbeing";
  durationMinutes: number;
  difficulty: "easy" | "medium" | "hard";
}

function AddTaskForm({
  subjects,
  onAdd,
  onCancel,
  saving,
}: {
  subjects: string[];
  onAdd: (data: AddFormState) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [form, setForm] = useState<AddFormState>({
    title: "",
    subject: subjects[0] ?? "Study",
    type: "study",
    durationMinutes: 30,
    difficulty: "medium",
  });
  const update = <K extends keyof AddFormState>(k: K, v: AddFormState[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="rounded-xl border border-primary/30 bg-card p-4 space-y-3"
    >
      <div className="flex items-center justify-between">
        <p className="editorial-label">New task</p>
        <button onClick={onCancel} className="text-muted-foreground hover:text-foreground transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>

      <input
        className="w-full bg-muted/60 border border-border rounded-md px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
        value={form.title}
        onChange={(e) => update("title", e.target.value)}
        placeholder="Task title"
        autoFocus
      />

      <div className="grid grid-cols-2 gap-2">
        <select
          className="bg-muted/60 border border-border rounded-md px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          value={form.subject}
          onChange={(e) => update("subject", e.target.value)}
        >
          {[...subjects, "Break", "Wellness"].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          className="bg-muted/60 border border-border rounded-md px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          value={form.type}
          onChange={(e) => update("type", e.target.value as AddFormState["type"])}
        >
          <option value="study">Study</option>
          <option value="break">Break</option>
          <option value="wellbeing">Wellbeing</option>
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex items-center gap-1.5 bg-muted/60 border border-border rounded-md px-3 py-1.5">
          <Clock className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          <input
            type="number"
            min={5}
            max={180}
            className="w-full bg-transparent text-sm text-foreground focus:outline-none"
            value={form.durationMinutes}
            onChange={(e) => update("durationMinutes", parseInt(e.target.value, 10) || 30)}
          />
          <span className="text-xs text-muted-foreground shrink-0">min</span>
        </div>
        <select
          className="bg-muted/60 border border-border rounded-md px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          value={form.difficulty}
          onChange={(e) => update("difficulty", e.target.value as AddFormState["difficulty"])}
        >
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
      </div>

      <div className="flex gap-2 pt-1">
        <Button
          size="sm"
          className="h-7 text-xs rounded-md flex-1"
          onClick={() => onAdd(form)}
          disabled={saving || !form.title.trim()}
        >
          {saving ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Plus className="w-3 h-3 mr-1" />}
          Add Task
        </Button>
        <Button size="sm" variant="outline" className="h-7 text-xs rounded-md" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </motion.div>
  );
}

/* ── Start Task button ─────────────────────────────────────────── */
function StartTaskButton({ task }: { task: Task }) {
  const { activeTask, startTask, stopTimer } = useTimer();
  const isActive = activeTask?.id === task.id;

  if (isActive) {
    return (
      <button
        onClick={stopTimer}
        className="w-full flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200"
        style={{
          border: "1px solid rgba(0,201,167,0.55)",
          background: "rgba(0,201,167,0.12)",
          color: "#00c9a7",
          boxShadow: "0 0 20px rgba(0,201,167,0.35), 0 0 40px rgba(0,201,167,0.12)",
        }}
      >
        <span className="w-2.5 h-2.5 rounded-full bg-[#00c9a7] animate-pulse shrink-0" />
        Task in progress — click to stop
      </button>
    );
  }

  return (
    <button
      onClick={() => startTask({ id: task.id, title: task.title, subject: task.subject, durationMinutes: task.durationMinutes })}
      className="w-full flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl text-sm font-bold transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
      style={{
        border: "1.5px solid rgba(0,201,167,0.5)",
        background: "linear-gradient(135deg, rgba(0,201,167,0.14) 0%, rgba(0,201,167,0.07) 100%)",
        color: "#00c9a7",
        boxShadow: "0 0 18px rgba(0,201,167,0.25), 0 0 40px rgba(0,201,167,0.08), inset 0 1px 0 rgba(255,255,255,0.06)",
        letterSpacing: "0.02em",
      }}
      onMouseEnter={(e) => {
        const b = e.currentTarget as HTMLButtonElement;
        b.style.boxShadow = "0 0 32px rgba(0,201,167,0.55), 0 0 64px rgba(0,201,167,0.22), inset 0 1px 0 rgba(255,255,255,0.08)";
        b.style.borderColor = "rgba(0,201,167,0.8)";
        b.style.background = "linear-gradient(135deg, rgba(0,201,167,0.22) 0%, rgba(0,201,167,0.12) 100%)";
      }}
      onMouseLeave={(e) => {
        const b = e.currentTarget as HTMLButtonElement;
        b.style.boxShadow = "0 0 18px rgba(0,201,167,0.25), 0 0 40px rgba(0,201,167,0.08), inset 0 1px 0 rgba(255,255,255,0.06)";
        b.style.borderColor = "rgba(0,201,167,0.5)";
        b.style.background = "linear-gradient(135deg, rgba(0,201,167,0.14) 0%, rgba(0,201,167,0.07) 100%)";
      }}
    >
      <Play className="w-4 h-4 fill-current" />
      Start Task
    </button>
  );
}

/* ── Carousel task card ────────────────────────────────────────── */
function CarouselTaskCard({
  task,
  subjects,
  isExpanded,
  editingId,
  swappingId,
  deletingId,
  editSaving,
  onToggleExpand,
  onDone,
  onTooHard,
  onEdit,
  onEditSave,
  onEditCancel,
  onDelete,
  onSwapSubject,
}: {
  task: Task;
  subjects: string[];
  isExpanded: boolean;
  editingId: number | null;
  swappingId: number | null;
  deletingId: number | null;
  editSaving: boolean;
  onToggleExpand: (id: number) => void;
  onDone: (id: number) => void;
  onTooHard: (id: number) => void;
  onEdit: (id: number) => void;
  onEditSave: (id: number, data: EditFormState) => void;
  onEditCancel: () => void;
  onDelete: (id: number) => void;
  onSwapSubject: (id: number, subject: string) => void;
}) {
  const Icon = TYPE_ICONS[task.type as keyof typeof TYPE_ICONS] || BookOpen;
  const isDone = task.status === "done";
  const isSwapping = swappingId === task.id;
  const isEditing = editingId === task.id;
  const isDeleting = deletingId === task.id;
  const steps = getStudySteps(task as any);
  const [showSubjectSwap, setShowSubjectSwap] = useState(false);

  return (
    <motion.div
      key={task.id}
      initial={{ opacity: 0, x: 30 }}
      animate={{ opacity: isDone ? 0.7 : 1, x: 0 }}
      exit={{ opacity: 0, x: -30 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className={cn(
        "rounded-xl border bg-card transition-all",
        isDone ? "border-[hsl(156_18%_20%)]" : "border-border",
      )}
    >
      {isEditing ? (
        <InlineEditForm
          task={task}
          subjects={subjects}
          onSave={(data) => onEditSave(task.id, data)}
          onCancel={onEditCancel}
          saving={editSaving}
        />
      ) : (
        <>
          {/* Card body */}
          <div className="p-6">
            {/* Top: icon + title + actions */}
            <div className="flex items-start gap-4">
              <div className={cn(
                "w-11 h-11 rounded-lg flex items-center justify-center shrink-0",
                task.type === "study" ? "bg-primary/10"
                  : task.type === "break" ? "bg-amber-500/10"
                  : "bg-primary/8"
              )}>
                <Icon className={cn(
                  "w-5 h-5",
                  task.type === "study" ? "text-primary"
                    : task.type === "break" ? "text-amber-400"
                    : "text-primary/70"
                )} />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <h2 className={cn(
                    "font-semibold text-lg leading-snug font-sans",
                    isDone ? "line-through text-muted-foreground" : "text-foreground"
                  )}>
                    {task.title}
                  </h2>
                  {isDone && (
                    <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}>
                      <Check className="w-4 h-4 text-[hsl(156_18%_58%)]" />
                    </motion.div>
                  )}
                  {task.manuallyEdited && (
                    <span className="text-[9px] font-semibold uppercase tracking-widest px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                      Custom
                    </span>
                  )}
                </div>

                {/* Subject + meta */}
                <div className="flex items-center gap-2 flex-wrap text-sm text-muted-foreground">
                  <div className="flex items-center gap-1 group/sub relative">
                    <span>{task.subject}</span>
                    {!isDone && (
                      <button
                        onClick={() => setShowSubjectSwap((v) => !v)}
                        className="opacity-0 group-hover/sub:opacity-100 transition-opacity text-muted-foreground hover:text-foreground"
                        title="Swap subject"
                      >
                        <ArrowLeftRight className="w-3 h-3" />
                      </button>
                    )}
                    {showSubjectSwap && (
                      <div className="absolute top-6 left-0 z-20 bg-card border border-border rounded-lg shadow-lg py-1 min-w-[140px]">
                        {[...subjects, "Break", "Wellness"].map((s) => (
                          <button
                            key={s}
                            className="w-full text-left px-3 py-1.5 text-xs hover:bg-muted transition-colors text-foreground"
                            onClick={() => {
                              onSwapSubject(task.id, s);
                              setShowSubjectSwap(false);
                            }}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <span className="opacity-40">·</span>
                  <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{task.durationMinutes}m</span>
                  <span className={cn("px-2 py-0.5 rounded border text-[10px] font-medium uppercase tracking-wide", DIFFICULTY_COLORS[task.difficulty as keyof typeof DIFFICULTY_COLORS])}>
                    {task.difficulty}
                  </span>
                </div>
              </div>
            </div>

            {/* Description */}
            {task.description && (
              <p className="text-sm text-muted-foreground mt-4 leading-relaxed pl-[60px]">{task.description}</p>
            )}

            {/* Start Task button */}
            {!isDone && (
              <div className="mt-4 pl-[60px]">
                <StartTaskButton task={task} />
              </div>
            )}

            {/* Action buttons */}
            <div className="mt-5 pl-[60px] flex items-center justify-between">
              <div className="flex gap-2">
                {!isDone && (
                  <>
                    <Button
                      size="sm"
                      className="rounded-lg h-9 text-sm px-4 bg-[hsl(156_18%_25%)] hover:bg-[hsl(156_18%_30%)] text-[hsl(156_18%_80%)] border-0 font-medium"
                      onClick={() => onDone(task.id)}
                    >
                      <Check className="w-3.5 h-3.5 mr-1.5" /> Done
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-lg h-9 text-sm"
                      onClick={() => onTooHard(task.id)}
                      disabled={isSwapping}
                    >
                      {isSwapping ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <Frown className="w-3.5 h-3.5 mr-1.5" />}
                      Too Hard
                    </Button>
                  </>
                )}
              </div>

              {/* Utility controls */}
              <div className="flex items-center gap-1">
                {!isDone && (
                  <>
                    <button
                      onClick={() => onEdit(task.id)}
                      className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors px-2 py-1.5 rounded-md hover:bg-muted"
                      title="Edit task"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onDelete(task.id)}
                      disabled={isDeleting}
                      className="flex items-center gap-1 text-xs text-muted-foreground hover:text-rose-400 transition-colors px-2 py-1.5 rounded-md hover:bg-rose-500/10"
                      title="Delete task"
                    >
                      {isDeleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                    </button>
                  </>
                )}
                <button
                  onClick={() => onToggleExpand(task.id)}
                  className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors px-2 py-1.5 rounded-md hover:bg-muted"
                  title="Show steps"
                >
                  <ListChecks className="w-3.5 h-3.5" />
                  <span className="text-xs">{isExpanded ? "Hide" : "Steps"}</span>
                  {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
              </div>
            </div>
          </div>

          {/* Expandable steps */}
          <AnimatePresence>
            {isExpanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.22 }}
                className="overflow-hidden"
              >
                <div className="px-6 pb-6 border-t border-border">
                  <div className="mt-4 space-y-2.5">
                    <p className="editorial-label mb-3">Step-by-step guide</p>
                    {steps.map((step, i) => (
                      <div key={i} className="flex items-start gap-3">
                        <div className="w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0 text-[9px] font-bold mt-0.5">
                          {i + 1}
                        </div>
                        <p className="text-sm text-foreground leading-relaxed">{step}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
    </motion.div>
  );
}

/* ── Plan page ─────────────────────────────────────────────────── */
export default function Plan() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const today = format(new Date(), "yyyy-MM-dd");
  const [swappingId, setSwappingId] = useState<number | null>(null);
  const [expandedTasks, setExpandedTasks] = useState<Set<number>>(new Set());

  const { data: profile, isLoading: profileLoading } = useGetProfile({ query: { retry: false } });
  const { data: todayMood } = useGetTodayMood({ query: { retry: false } });
  const { data: tasks = [], isLoading: tasksLoading } = useGetTasks({ date: today });
  const updateStatus = useUpdateTaskStatus();
  const swapTask = useSwapTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const addManualTask = useAddManualTask();
  const logMood = useLogMood();

  // Habits for sidebar widget
  const { data: habits = [] } = useGetHabits();
  const { data: habitLogs = [] } = useGetHabitLogs({ days: 1 });
  const toggleHabit = useToggleHabit();
  const createHabit = useCreateHabit();
  const deleteHabit = useDeleteHabit();
  const [newHabitInput, setNewHabitInput] = useState("");
  const [addingHabit, setAddingHabit] = useState(false);
  const todayStr = format(new Date(), "yyyy-MM-dd");
  const completedHabitsToday = useMemo(
    () => new Set(habitLogs.filter((l) => l.completedDate === todayStr).map((l) => l.habitId)),
    [habitLogs, todayStr]
  );

  const profileSubjects: string[] = useMemo(() => profile?.subjects ?? [], [profile]);

  // Editing / adding state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [addingTask, setAddingTask] = useState(false);
  const [addSaving, setAddSaving] = useState(false);

  // Carousel state
  const [currentIndex, setCurrentIndex] = useState(0);
  const [subjectFilter, setSubjectFilter] = useState<string | null>(null);

  // Build ordered task list (sorted by sortOrder)
  const activeTasks = useMemo(
    () => tasks.filter((t: Task) => t.status !== "swapped"),
    [tasks]
  );
  const orderedTasks = useMemo(
    () => [...activeTasks].sort((a: Task, b: Task) =>
      a.sortOrder !== b.sortOrder ? a.sortOrder - b.sortOrder : a.id - b.id
    ),
    [activeTasks]
  );

  // Filtered tasks for carousel display
  const displayTasks = useMemo(
    () => subjectFilter
      ? orderedTasks.filter((t) => t.subject === subjectFilter)
      : orderedTasks,
    [orderedTasks, subjectFilter]
  );

  // Unique subjects in today's plan (for filter chips)
  const planSubjects = useMemo(
    () => Array.from(new Set(orderedTasks.map((t) => t.subject))),
    [orderedTasks]
  );

  // Clamp currentIndex when displayTasks changes
  useEffect(() => {
    setCurrentIndex((prev) => Math.min(prev, Math.max(0, displayTasks.length - 1)));
  }, [displayTasks.length]);

  const completedCount = orderedTasks.filter((t) => t.status === "done").length;
  const completionPct = orderedTasks.length > 0 ? Math.round((completedCount / orderedTasks.length) * 100) : 0;
  const allDone = orderedTasks.length > 0 && completedCount === orderedTasks.length;
  const isTweaked = activeTasks.some((t: Task) => t.manuallyEdited);

  const urgentDeadlines = useMemo(
    () => getUrgentDeadlines(profile?.deadlines ?? []),
    [profile?.deadlines]
  );
  const primaryUrgent = urgentDeadlines[0] ?? null;

  const examUrgency = useMemo(() => {
    if (urgentDeadlines.length === 0) {
      const count = profile?.deadlines?.length ?? 0;
      if (count === 0) return "No upcoming deadlines yet. Keep a gentle, consistent pace.";
      return "No exams this week. Maintain your study rhythm — consistency beats cramming.";
    }
    if (primaryUrgent?.tier === "critical") {
      return `${primaryUrgent.name} is ${primaryUrgent.daysLeft === 0 ? "today" : "tomorrow"}. Today's plan has been fully optimised for it.`;
    }
    if (primaryUrgent?.tier === "high") {
      return `${primaryUrgent.name} is in ${primaryUrgent.daysLeft} days. Over half your study time is allocated to it.`;
    }
    return `${primaryUrgent?.name} is in ${primaryUrgent?.daysLeft} days — it's been factored into today's plan.`;
  }, [urgentDeadlines, primaryUrgent, profile?.deadlines]);

  /* ── Handlers ── */
  const handleDone = async (id: number) => {
    try {
      await updateStatus.mutateAsync({ id, data: { status: "done" } });
      queryClient.invalidateQueries({ queryKey: getGetTasksQueryKey({ date: today }) });
      // Advance to next undone task if available
      setCurrentIndex((prev) =>
        prev < displayTasks.length - 1 ? prev + 1 : prev
      );
    } catch {
      toast({ title: "Failed to mark task", variant: "destructive" });
    }
  };

  const handleTooHard = async (id: number) => {
    setSwappingId(id);
    try {
      await swapTask.mutateAsync({ data: { taskId: id, date: today } });
      queryClient.invalidateQueries({ queryKey: getGetTasksQueryKey({ date: today }) });
    } catch {
      toast({ title: "Failed to swap task", variant: "destructive" });
    } finally {
      setSwappingId(null);
    }
  };

  const handleRegenerate = () => {
    // Always route through the check-in flow so the user picks a fresh mood,
    // focus subjects, and session window — never silently regenerate with stale inputs.
    setLocation("/home?force=1");
  };

  const toggleExpand = (id: number) => {
    setExpandedTasks((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleEditSave = async (id: number, data: EditFormState) => {
    setEditSaving(true);
    try {
      await updateTask.mutateAsync({ id, data });
      queryClient.invalidateQueries({ queryKey: getGetTasksQueryKey({ date: today }) });
      setEditingId(null);
      toast({ title: "Task updated" });
    } catch {
      toast({ title: "Failed to update task", variant: "destructive" });
    } finally {
      setEditSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    try {
      await deleteTask.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: getGetTasksQueryKey({ date: today }) });
      toast({ title: "Task removed" });
    } catch {
      toast({ title: "Failed to delete task", variant: "destructive" });
    } finally {
      setDeletingId(null);
    }
  };

  const handleAddTask = async (data: AddFormState) => {
    setAddSaving(true);
    try {
      await addManualTask.mutateAsync({
        data: { date: today, ...data, description: "" },
      });
      queryClient.invalidateQueries({ queryKey: getGetTasksQueryKey({ date: today }) });
      setAddingTask(false);
      toast({ title: "Task added!" });
    } catch {
      toast({ title: "Failed to add task", variant: "destructive" });
    } finally {
      setAddSaving(false);
    }
  };

  const handleSwapSubject = async (id: number, subject: string) => {
    try {
      await updateTask.mutateAsync({ id, data: { subject } });
      queryClient.invalidateQueries({ queryKey: getGetTasksQueryKey({ date: today }) });
    } catch {
      toast({ title: "Failed to swap subject", variant: "destructive" });
    }
  };

  const handleCreateHabit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newHabitInput.trim();
    if (!name) return;
    try {
      await createHabit.mutateAsync({ data: { name, frequency: "daily" } });
      queryClient.invalidateQueries({ queryKey: getGetHabitsQueryKey() });
      setNewHabitInput("");
      setAddingHabit(false);
    } catch {
      toast({ title: "Failed to add habit", variant: "destructive" });
    }
  };

  const handleDeleteHabit = async (id: number) => {
    try {
      await deleteHabit.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: getGetHabitsQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetHabitLogsQueryKey() });
    } catch {
      toast({ title: "Failed to remove habit", variant: "destructive" });
    }
  };

  const mood = todayMood ? MOOD_LABELS[todayMood.mood] : null;
  const currentTask = displayTasks[currentIndex] ?? null;

  // Session window — read from the first task (all tasks share the same window)
  const sessionStart = orderedTasks.find((t) => t.sessionStart)?.sessionStart ?? null;
  const sessionEnd = orderedTasks.find((t) => t.sessionEnd)?.sessionEnd ?? null;
  const sessionLabel = (() => {
    if (!sessionStart || !sessionEnd) return null;
    const fmt = (s: string) => {
      const m = s.match(/^(\d{1,2}):(\d{2})$/);
      if (!m) return s;
      const h = parseInt(m[1], 10);
      const min = m[2];
      const period = h >= 12 ? "PM" : "AM";
      const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
      return `${h12}:${min} ${period}`;
    };
    const toMin = (s: string) => {
      const m = s.match(/^(\d{1,2}):(\d{2})$/);
      return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : 0;
    };
    const mins = Math.max(0, toMin(sessionEnd) - toMin(sessionStart));
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    const dur = h > 0 && m > 0 ? `${h}h ${m}m` : h > 0 ? `${h}h` : `${m}m`;
    return `${fmt(sessionStart)} – ${fmt(sessionEnd)} · ${dur}`;
  })();

  // End-of-session modal state — first the user logs how the session went,
  // then they pick: start another session (re-check-in) or wait till later (clear plan).
  const [showEndOfDayModal, setShowEndOfDayModal] = useState(false);
  const [endStep, setEndStep] = useState<"mood" | "choice">("mood");
  const [endMood, setEndMood] = useState<string | null>(null);
  const [savingMood, setSavingMood] = useState(false);
  const [clearingPlan, setClearingPlan] = useState(false);

  const openEndOfDayModal = () => {
    setEndStep("mood");
    setEndMood(null);
    setShowEndOfDayModal(true);
  };

  const handleLogEndMood = async (moodValue: string) => {
    setEndMood(moodValue);
    setSavingMood(true);
    try {
      await logMood.mutateAsync({ data: { mood: moodValue as any } });
      setEndStep("choice");
    } catch {
      toast({ title: "Couldn't save mood — try again", variant: "destructive" });
    } finally {
      setSavingMood(false);
    }
  };

  const handleClearPlan = async () => {
    setClearingPlan(true);
    try {
      await Promise.all(orderedTasks.map((t) => deleteTask.mutateAsync({ id: t.id })));
      queryClient.invalidateQueries({ queryKey: getGetTasksQueryKey({ date: today }) });
      setShowEndOfDayModal(false);
      toast({ title: "Plan cleared — check in when you're ready." });
    } catch {
      toast({ title: "Failed to clear plan", variant: "destructive" });
    } finally {
      setClearingPlan(false);
    }
  };

  const END_MOOD_OPTIONS = [
    { value: "motivated", emoji: "🔥", label: "Energised" },
    { value: "okay", emoji: "🙂", label: "Good" },
    { value: "neutral", emoji: "😐", label: "Okay" },
    { value: "stressed", emoji: "😰", label: "Drained" },
    { value: "tired", emoji: "😴", label: "Tired" },
  ];

  return (
    <>
    <Layout>
      <div className="flex-1 flex flex-col h-screen overflow-hidden relative">
        {/* Constellation background */}
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full" style={{ zIndex: 0 }}>
          <defs>
            <radialGradient id="node-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(0,201,167,0.5)" />
              <stop offset="100%" stopColor="rgba(0,201,167,0)" />
            </radialGradient>
          </defs>
          {/* Edges */}
          {([
            [[80,130],[260,85]],[[260,85],[500,185]],[[500,185],[650,115]],[[650,115],[860,240]],
            [[80,130],[220,290]],[[220,290],[430,300]],[[430,300],[600,350]],[[600,350],[800,390]],[[800,390],[860,240]],
            [[220,290],[300,490]],[[300,490],[460,550]],[[460,550],[660,530]],[[660,530],[860,560]],[[860,560],[1020,590]],
            [[300,490],[180,640]],[[180,640],[380,700]],[[380,700],[570,670]],[[570,670],[760,710]],[[760,710],[980,695]],
            [[600,350],[660,530]],[[800,390],[860,560]],[[500,185],[430,300]],[[660,530],[570,670]],[[860,560],[980,695]],
            [[260,85],[220,290]],[[650,115],[800,390]],[[460,550],[380,700]],[[1020,590],[980,695]],
          ] as [number,number][][]).map(([[x1,y1],[x2,y2]], i) => (
            <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(0,201,167,0.09)" strokeWidth="0.75" />
          ))}
          {/* Glow halos for larger nodes */}
          {([
            [500,185,3],[860,240,3],[660,530,3],[180,640,2.5],[760,710,2.5],
          ] as [number,number,number][]).map(([x,y,r], i) => (
            <circle key={i} cx={x} cy={y} r={r * 5} fill={`rgba(0,201,167,${r >= 3 ? 0.07 : 0.05})`} />
          ))}
          {/* Nodes */}
          {([
            [80,130,2.2,0.45],[260,85,1.8,0.38],[500,185,3,0.58],[650,115,1.5,0.32],[860,240,2.5,0.52],
            [220,290,1.8,0.36],[430,300,1.5,0.30],[600,350,2,0.42],[800,390,1.5,0.30],[1020,295,1.8,0.35],
            [300,490,1.8,0.38],[460,550,2.2,0.46],[660,530,3,0.55],[860,560,1.8,0.36],[1020,590,2,0.40],
            [180,640,2.5,0.50],[380,700,1.5,0.28],[570,670,1.8,0.34],[760,710,2.5,0.48],[980,695,2,0.38],
            [1100,180,1.5,0.28],[1150,420,1.8,0.33],[1080,560,1.5,0.28],[1160,680,2,0.35],
          ] as [number,number,number,number][]).map(([x,y,r,o], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill={`rgba(0,201,167,${o})`} />
          ))}
        </svg>
        {/* Top bar */}
        <div className="shrink-0 px-8 pt-8 pb-5 border-b border-border bg-background">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
            <div>
              <p className="editorial-label">{format(new Date(), "EEEE, MMMM d")}</p>
              <div className="flex items-center gap-2 mt-1">
                <h1 className="text-3xl">Study Plan</h1>
                {isTweaked && (
                  <span className="text-[10px] font-semibold uppercase tracking-widest px-2 py-1 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/25 self-end mb-1">
                    Tweaked
                  </span>
                )}
              </div>
              {sessionLabel ? (
                <p className="text-sm text-primary/90 mt-0.5 flex items-center gap-1.5" data-testid="session-window-label">
                  <Clock className="w-3.5 h-3.5" />
                  Today's session · {sessionLabel}
                </p>
              ) : profile?.level && (
                <p className="text-sm text-muted-foreground mt-0.5">{profile.level}</p>
              )}
            </div>
            <div className="flex items-center gap-2">
              {mood && (
                <span className={cn("text-xs px-2.5 py-1 rounded-md border font-medium", mood.color)}>
                  {mood.emoji} {mood.label}
                </span>
              )}
              {orderedTasks.length > 0 && (
                <>
                  <Button variant="outline" size="sm" className="rounded-md text-xs h-8" onClick={handleRegenerate}>
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                    Regenerate
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-md text-xs h-8"
                    onClick={openEndOfDayModal}
                    data-testid="wrap-session-header"
                  >
                    Wrap up session
                  </Button>
                </>
              )}
              <Button size="sm" className="rounded-md text-xs h-8" onClick={() => setLocation("/home?force=1")}>
                <CalendarDays className="w-3.5 h-3.5 mr-1.5" />
                New check-in
              </Button>
            </div>
          </div>

          {orderedTasks.length > 0 && (
            <div className="max-w-5xl mx-auto mt-4">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-muted-foreground">{completedCount} of {orderedTasks.length} complete</span>
                <span className="font-medium text-primary">{completionPct}%</span>
              </div>
              <Progress value={completionPct} className="h-1 rounded-full" />
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-8 py-6">
          <div className="max-w-5xl mx-auto">

            {/* Urgency banner */}
            <AnimatePresence>
              {urgentDeadlines.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: -8, height: 0 }}
                  animate={{ opacity: 1, y: 0, height: "auto" }}
                  exit={{ opacity: 0, y: -8, height: 0 }}
                  transition={{ duration: 0.3 }}
                  className="mb-5"
                >
                  <div
                    className="rounded-xl px-4 py-3 flex items-start gap-3"
                    style={
                      primaryUrgent?.tier === "critical"
                        ? { background: "rgba(239,68,68,0.10)", border: "1px solid rgba(239,68,68,0.30)" }
                        : primaryUrgent?.tier === "high"
                        ? { background: "rgba(245,166,35,0.10)", border: "1px solid rgba(245,166,35,0.30)" }
                        : { background: "rgba(0,201,167,0.08)", border: "1px solid rgba(0,201,167,0.25)" }
                    }
                  >
                    {primaryUrgent?.tier === "critical" ? (
                      <Flame className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "#ef4444" }} />
                    ) : primaryUrgent?.tier === "high" ? (
                      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "#f5a623" }} />
                    ) : (
                      <Zap className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "#00c9a7" }} />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {urgentDeadlines.map((d) => (
                          <span
                            key={d.name}
                            className="text-sm font-semibold"
                            style={{
                              color: d.tier === "critical" ? "#ef4444" : d.tier === "high" ? "#f5a623" : "#00c9a7",
                            }}
                          >
                            {d.tier === "critical" ? "⚡⚡⚡" : d.tier === "high" ? "⚡⚡" : "⚡"}
                            {" "}{d.name}
                            {" "}
                            <span className="font-normal opacity-80">
                              {d.daysLeft === 0 ? "— TODAY" : d.daysLeft === 1 ? "— TOMORROW" : `— in ${d.daysLeft} days`}
                            </span>
                          </span>
                        ))}
                      </div>
                      <p className="text-xs mt-0.5 text-muted-foreground">
                        {primaryUrgent?.tier === "critical"
                          ? "Plan fully optimised — all study slots dedicated to this exam."
                          : primaryUrgent?.tier === "high"
                          ? "Plan optimised — majority of study time allocated to this deadline."
                          : "Plan updated — extra sessions included for upcoming deadline."}
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {profileLoading || tasksLoading ? (
              <div className="flex items-center justify-center py-32">
                <div className="w-6 h-6 rounded-full border-2 border-primary border-t-transparent animate-spin" />
              </div>
            ) : orderedTasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-32 space-y-5 text-center">
                <div className="w-16 h-16 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center">
                  <CalendarDays className="w-7 h-7 text-primary" />
                </div>
                <div className="space-y-1.5 max-w-sm">
                  <p className="text-lg font-medium text-foreground">Your plan is clear.</p>
                  <p className="text-sm text-muted-foreground">
                    {todayMood
                      ? "Ready for another study session? Check in to build a new plan."
                      : "Check in with how you're feeling and we'll build a plan for your next session."}
                  </p>
                </div>
                <Button
                  size="lg"
                  onClick={() => setLocation("/home?force=1")}
                  className="rounded-xl px-6 font-semibold"
                  style={{ boxShadow: "0 0 20px rgba(0,201,167,0.30)" }}
                  data-testid="empty-state-checkin"
                >
                  Check in to create study plan
                </Button>
              </div>
            ) : (
              <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
                {/* Main carousel column */}
                <div className="space-y-4">

                  {/* Subject filter chips */}
                  {planSubjects.length > 1 && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider shrink-0">Study:</span>
                      <button
                        onClick={() => { setSubjectFilter(null); setCurrentIndex(0); }}
                        className={cn(
                          "px-3 py-1 rounded-full border text-xs font-medium transition-all",
                          subjectFilter === null
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                        )}
                      >
                        All
                      </button>
                      {planSubjects.map((sub) => (
                        <button
                          key={sub}
                          onClick={() => { setSubjectFilter(sub === subjectFilter ? null : sub); setCurrentIndex(0); }}
                          className={cn(
                            "px-3 py-1 rounded-full border text-xs font-medium transition-all",
                            subjectFilter === sub
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                          )}
                        >
                          {sub}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Carousel navigation */}
                  {displayTasks.length > 0 && (
                    <div className="flex items-center justify-between">
                      <button
                        onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                        disabled={currentIndex === 0}
                        className={cn(
                          "flex items-center gap-1 text-sm font-medium transition-all px-3 py-1.5 rounded-lg border",
                          currentIndex === 0
                            ? "border-transparent text-muted-foreground/40 cursor-not-allowed"
                            : "border-border text-muted-foreground hover:text-foreground hover:border-primary/40"
                        )}
                      >
                        <ChevronLeft className="w-4 h-4" />
                        Previous
                      </button>

                      <div className="flex items-center gap-3">
                        {/* Dot indicators */}
                        <div className="flex items-center gap-1">
                          {displayTasks.map((t, i) => (
                            <button
                              key={t.id}
                              onClick={() => setCurrentIndex(i)}
                              className={cn(
                                "rounded-full transition-all duration-200",
                                i === currentIndex
                                  ? "w-4 h-1.5 bg-primary"
                                  : t.status === "done"
                                  ? "w-1.5 h-1.5 bg-primary/40"
                                  : "w-1.5 h-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/60"
                              )}
                            />
                          ))}
                        </div>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {currentIndex + 1} / {displayTasks.length}
                        </span>
                      </div>

                      <button
                        onClick={() => setCurrentIndex((i) => Math.min(displayTasks.length - 1, i + 1))}
                        disabled={currentIndex === displayTasks.length - 1}
                        className={cn(
                          "flex items-center gap-1 text-sm font-medium transition-all px-3 py-1.5 rounded-lg border",
                          currentIndex === displayTasks.length - 1
                            ? "border-transparent text-muted-foreground/40 cursor-not-allowed"
                            : "border-border text-muted-foreground hover:text-foreground hover:border-primary/40"
                        )}
                      >
                        Next
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* Task card */}
                  <AnimatePresence mode="wait">
                    {currentTask ? (
                      <CarouselTaskCard
                        key={currentTask.id}
                        task={currentTask}
                        subjects={profileSubjects}
                        isExpanded={expandedTasks.has(currentTask.id)}
                        editingId={editingId}
                        swappingId={swappingId}
                        deletingId={deletingId}
                        editSaving={editSaving}
                        onToggleExpand={toggleExpand}
                        onDone={handleDone}
                        onTooHard={handleTooHard}
                        onEdit={(id) => setEditingId(id)}
                        onEditSave={handleEditSave}
                        onEditCancel={() => setEditingId(null)}
                        onDelete={handleDelete}
                        onSwapSubject={handleSwapSubject}
                      />
                    ) : (
                      displayTasks.length === 0 && subjectFilter && (
                        <motion.div
                          key="no-subject"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="flex flex-col items-center justify-center py-20 text-center space-y-2"
                        >
                          <p className="text-muted-foreground text-sm">No tasks for <span className="text-foreground font-medium">{subjectFilter}</span> today.</p>
                          <button onClick={() => setSubjectFilter(null)} className="text-xs text-primary hover:underline">Show all tasks</button>
                        </motion.div>
                      )
                    )}
                  </AnimatePresence>

                  {/* Add task */}
                  <div className="pt-2">
                    <AnimatePresence>
                      {addingTask && (
                        <AddTaskForm
                          subjects={profileSubjects}
                          onAdd={handleAddTask}
                          onCancel={() => setAddingTask(false)}
                          saving={addSaving}
                        />
                      )}
                    </AnimatePresence>

                    {!addingTask && (
                      <button
                        onClick={() => setAddingTask(true)}
                        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-dashed border-border text-muted-foreground hover:text-foreground hover:border-primary/40 transition-colors text-sm"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add task
                      </button>
                    )}
                  </div>
                </div>

                {/* Sidebar info */}
                <div className="space-y-3">
                  <div className="rounded-lg border border-border bg-card p-4">
                    <div className="flex items-center gap-2 font-medium text-foreground mb-2 text-sm">
                      <Brain className="w-3.5 h-3.5 text-primary" />
                      Should you keep studying?
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">{examUrgency}</p>
                  </div>

                  {allDone && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="rounded-lg border border-[hsl(156_18%_25%)] bg-[hsl(156_18%_8%)] p-4 text-center space-y-2.5"
                    >
                      <div className="text-2xl">🎉</div>
                      <p className="font-medium text-[hsl(156_18%_70%)] text-sm">Session complete!</p>
                      <p className="text-xs text-muted-foreground">Great work. What's next?</p>
                      <Button
                        size="sm"
                        className="w-full rounded-md text-xs h-7"
                        onClick={openEndOfDayModal}
                        data-testid="end-of-session-button"
                      >
                        Wrap up session
                      </Button>
                    </motion.div>
                  )}

                  {profile?.deadlines && profile.deadlines.length > 0 && (
                    <div className="rounded-lg border border-border bg-card p-4">
                      <p className="editorial-label mb-3">Upcoming Deadlines</p>
                      <ul className="space-y-2">
                        {(() => {
                          type DlItem = { raw: string; name: string; days: number | null; tier: string | null };
                          const items: DlItem[] = profile.deadlines.map((d: string) => {
                            const parsed = parseDeadline(d);
                            const days = parsed ? daysUntil(parsed.date) : null;
                            const tier = days === null ? null
                              : days < 0 ? "past"
                              : days <= 1 ? "critical"
                              : days <= 3 ? "high"
                              : days <= 7 ? "elevated"
                              : "upcoming";
                            return { raw: d, name: parsed?.name ?? d, days, tier };
                          });
                          return items
                            .filter((item) => item.days === null || item.days >= 0)
                            .sort((a, b) => (a.days ?? 999) - (b.days ?? 999))
                            .map((item, i) => (
                              <li key={i} className="flex items-start gap-2.5">
                                <div
                                  className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                                  style={{
                                    background: item.tier === "critical" ? "#ef4444"
                                      : item.tier === "high" ? "#f5a623"
                                      : item.tier === "elevated" ? "#00c9a7"
                                      : "hsl(var(--muted-foreground))",
                                  }}
                                />
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm text-foreground leading-snug">{item.name}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {item.days === null ? "No date" : item.days === 0 ? "Today" : item.days === 1 ? "Tomorrow" : `In ${item.days} days`}
                                  </p>
                                </div>
                              </li>
                            ));
                        })()}
                      </ul>
                    </div>
                  )}

                  {/* Daily Habits widget — below deadlines */}
                  <div className="rounded-lg border border-border bg-card p-4">
                    <div className="flex items-center justify-between mb-3">
                      <p className="editorial-label">Daily Habits</p>
                      <div className="flex items-center gap-2">
                        {habits.length > 0 && (
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {habits.filter((h) => completedHabitsToday.has(h.id)).length}/{habits.length}
                          </span>
                        )}
                        <button
                          onClick={() => setAddingHabit((v) => !v)}
                          className="text-xs font-medium px-2.5 py-1 rounded-full border border-border text-muted-foreground hover:text-foreground hover:border-primary/40 transition-colors"
                        >
                          {addingHabit ? "Close" : "+ Add"}
                        </button>
                      </div>
                    </div>
                    {habits.length > 0 && (
                      <ul className="space-y-2 mb-3">
                        {habits.map((habit) => {
                          const done = completedHabitsToday.has(habit.id);
                          return (
                            <li key={habit.id} className="flex items-center gap-2.5 group py-0.5">
                              <button
                                onClick={async () => {
                                  try {
                                    await toggleHabit.mutateAsync({ id: habit.id });
                                    queryClient.invalidateQueries({ queryKey: getGetHabitLogsQueryKey() });
                                  } catch {}
                                }}
                                className={cn(
                                  "flex flex-1 items-center gap-2.5 text-left transition-colors",
                                  done ? "text-muted-foreground" : "text-foreground hover:text-primary"
                                )}
                              >
                                <div
                                  className={cn(
                                    "w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-all",
                                    done
                                      ? "bg-[hsl(156_18%_20%)] border-[hsl(156_18%_30%)]"
                                      : "border-border group-hover:border-primary/50"
                                  )}
                                >
                                  {done && <Check className="w-2.5 h-2.5 text-[hsl(156_18%_65%)]" />}
                                </div>
                                <span className={cn("text-sm leading-snug", done && "line-through opacity-60")}>{habit.name}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteHabit(habit.id)}
                                className="text-muted-foreground hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                                aria-label={`Remove ${habit.name}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    {addingHabit ? (
                      <form onSubmit={handleCreateHabit} className="flex gap-1.5">
                        <input
                          autoFocus
                          value={newHabitInput}
                          onChange={(e) => setNewHabitInput(e.target.value)}
                          onKeyDown={(e) => { if (e.key === "Escape") { setAddingHabit(false); setNewHabitInput(""); } }}
                          placeholder="New habit…"
                          className="flex-1 min-w-0 text-sm bg-transparent border border-border rounded-md px-2.5 py-1.5 focus:outline-none focus:border-primary/50 text-foreground placeholder:text-muted-foreground"
                        />
                        <button
                          type="submit"
                          disabled={!newHabitInput.trim() || createHabit.isPending}
                          className="px-2.5 py-1.5 rounded-md text-xs font-semibold bg-primary/15 text-primary border border-primary/30 hover:bg-primary/25 transition-colors disabled:opacity-40"
                        >
                          Add
                        </button>
                        <button
                          type="button"
                          onClick={() => { setAddingHabit(false); setNewHabitInput(""); }}
                          className="px-2 py-1.5 rounded-md text-xs text-muted-foreground hover:text-foreground transition-colors"
                        >
                          ✕
                        </button>
                      </form>
                    ) : (
                      <button
                        onClick={() => setAddingHabit(true)}
                        className="w-full flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors py-0.5"
                      >
                        <span className="text-base leading-none">+</span>
                        Add habit
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* End-of-session modal */}
      <AnimatePresence>
        {showEndOfDayModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4"
            onClick={() => !clearingPlan && setShowEndOfDayModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 12 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {endStep === "mood" ? (
                <>
                  <div className="text-center mb-5">
                    <div className="text-4xl mb-2">🌿</div>
                    <h2 className="text-xl font-serif text-foreground">How was that session?</h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      A quick mood check helps tomorrow's plan.
                    </p>
                  </div>
                  <div className="grid grid-cols-5 gap-2 mb-3" data-testid="end-of-session-mood-grid">
                    {END_MOOD_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        disabled={savingMood}
                        onClick={() => handleLogEndMood(opt.value)}
                        data-testid={`end-mood-${opt.value}`}
                        className={cn(
                          "flex flex-col items-center gap-1 py-3 rounded-xl border text-xs font-medium transition-colors disabled:opacity-50",
                          endMood === opt.value
                            ? "border-primary/50 bg-primary/10 text-primary"
                            : "border-border bg-card text-foreground hover:bg-muted",
                        )}
                      >
                        <span className="text-xl">{opt.emoji}</span>
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  {savingMood && (
                    <p className="text-center text-xs text-muted-foreground flex items-center justify-center gap-1.5">
                      <Loader2 className="w-3 h-3 animate-spin" /> Saving…
                    </p>
                  )}
                  <button
                    onClick={() => setShowEndOfDayModal(false)}
                    className="w-full py-2 mt-2 text-xs text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Stay on plan
                  </button>
                </>
              ) : (
                <>
                  <div className="text-center mb-5">
                    <div className="text-4xl mb-2">✨</div>
                    <h2 className="text-xl font-serif text-foreground">Logged. What's next?</h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      Start another study session, or come back later.
                    </p>
                  </div>
                  <div className="space-y-3">
                    <button
                      onClick={() => { setShowEndOfDayModal(false); setLocation("/home?force=1"); }}
                      className="w-full py-3.5 rounded-xl bg-primary text-background font-semibold text-sm hover:bg-primary/90 transition-colors"
                      style={{ boxShadow: "0 0 18px rgba(0,201,167,0.28)" }}
                      data-testid="start-another-session"
                    >
                      Start another study session
                    </button>
                    <button
                      onClick={handleClearPlan}
                      disabled={clearingPlan}
                      className="w-full py-3 rounded-xl border border-border bg-card text-foreground font-medium text-sm hover:bg-muted transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                      data-testid="wait-till-later"
                    >
                      {clearingPlan && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Wait till later — clear plan
                    </button>
                    <button
                      onClick={() => setShowEndOfDayModal(false)}
                      className="w-full py-2 text-xs text-muted-foreground hover:text-foreground transition-colors"
                    >
                      Stay on plan
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Layout>
    <CoachWidget />
    </>
  );
}
