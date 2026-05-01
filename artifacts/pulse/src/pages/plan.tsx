import { useEffect, useRef, useMemo, useState, useCallback } from "react";
import {
  useGetTasks,
  useGetProfile,
  useGetTodayMood,
  useUpdateTaskStatus,
  useSwapTask,
  useGeneratePlan,
  useUpdateTask,
  useDeleteTask,
  useAddManualTask,
  useReorderTasks,
  getGetTasksQueryKey,
} from "@workspace/api-client-react";
import type { Task } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
} from "@dnd-kit/core";
import type { DragEndEvent, DragStartEvent } from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  arrayMove,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Layout } from "@/components/layout";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  ListChecks,
  Play,
  Pause,
  RotateCcw,
  Bell,
  AlertTriangle,
  Flame,
  GripVertical,
  Pencil,
  Trash2,
  Plus,
  ArrowLeftRight,
  X,
  Save,
} from "lucide-react";
import { cn } from "@/lib/utils";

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
    .map(parseDeadline)
    .filter(Boolean)
    .map((d) => ({ name: d!.name, daysLeft: daysUntil(d!.date) }))
    .filter((d) => d.daysLeft >= 0 && d.daysLeft <= 7)
    .map((d) => ({
      ...d,
      tier: (d.daysLeft <= 1 ? "critical" : d.daysLeft <= 3 ? "high" : "elevated") as UrgentItem["tier"],
    }))
    .sort((a, b) => a.daysLeft - b.daysLeft);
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

interface TimerState {
  remaining: number;
  running: boolean;
  finished: boolean;
}

function TaskTimer({ durationMinutes, taskId }: { durationMinutes: number; taskId: number }) {
  const [state, setState] = useState<TimerState>({
    remaining: durationMinutes * 60,
    running: false,
    finished: false,
  });
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (state.running) {
      intervalRef.current = setInterval(() => {
        setState((prev) => {
          if (prev.remaining <= 1) {
            clearTimer();
            return { ...prev, remaining: 0, running: false, finished: true };
          }
          return { ...prev, remaining: prev.remaining - 1 };
        });
      }, 1000);
    }
    return clearTimer;
  }, [state.running, clearTimer]);

  const toggle = () => {
    if (state.finished) return;
    setState((prev) => ({ ...prev, running: !prev.running }));
  };

  const reset = () => {
    clearTimer();
    setState({ remaining: durationMinutes * 60, running: false, finished: false });
  };

  const mins = Math.floor(state.remaining / 60);
  const secs = state.remaining % 60;
  const pct = ((durationMinutes * 60 - state.remaining) / (durationMinutes * 60)) * 100;

  return (
    <div
      className={cn(
        "flex items-center gap-2 px-2.5 py-1.5 rounded-md border transition-colors",
        state.finished
          ? "border-primary/40 bg-primary/10"
          : state.running
          ? "border-[hsl(156_18%_30%)] bg-[hsl(156_18%_8%)]"
          : "border-border bg-muted/40"
      )}
    >
      {/* Arc progress */}
      <div className="relative w-8 h-8 shrink-0">
        <svg viewBox="0 0 32 32" className="w-8 h-8 -rotate-90">
          <circle cx="16" cy="16" r="12" fill="none" stroke="hsl(var(--border))" strokeWidth="2.5" />
          <circle
            cx="16" cy="16" r="12" fill="none"
            stroke={state.finished ? "hsl(var(--primary))" : state.running ? "hsl(156,18%,58%)" : "hsl(var(--muted-foreground))"}
            strokeWidth="2.5"
            strokeDasharray={`${2 * Math.PI * 12}`}
            strokeDashoffset={`${2 * Math.PI * 12 * (1 - pct / 100)}`}
            strokeLinecap="round"
            className="transition-all duration-1000"
          />
        </svg>
        {state.finished && (
          <Bell className="absolute inset-0 m-auto w-3.5 h-3.5 text-primary animate-pulse" />
        )}
      </div>

      {/* Time display */}
      <span className={cn(
        "font-mono text-sm tabular-nums tracking-tight",
        state.finished ? "text-primary" : state.running ? "text-[hsl(156_18%_65%)]" : "text-muted-foreground"
      )}>
        {state.finished ? "Done!" : `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`}
      </span>

      {/* Controls */}
      <div className="flex items-center gap-1 ml-auto">
        {!state.finished && (
          <button
            onClick={toggle}
            className="w-5 h-5 flex items-center justify-center rounded hover:bg-muted transition-colors"
            title={state.running ? "Pause" : "Start timer"}
          >
            {state.running
              ? <Pause className="w-3 h-3 text-muted-foreground" />
              : <Play className="w-3 h-3 text-muted-foreground" />
            }
          </button>
        )}
        <button
          onClick={reset}
          className="w-5 h-5 flex items-center justify-center rounded hover:bg-muted transition-colors"
          title="Reset timer"
        >
          <RotateCcw className="w-3 h-3 text-muted-foreground" />
        </button>
      </div>
    </div>
  );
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
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between mb-1">
        <p className="editorial-label">Edit task</p>
        <button onClick={onCancel} className="text-muted-foreground hover:text-foreground transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="space-y-2">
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

/* ── Sortable task card wrapper ────────────────────────────────── */
function SortableTaskCard({
  task,
  subjects,
  isDraggingActive,
  expandedTasks,
  editingId,
  swappingId,
  onToggleExpand,
  onDone,
  onTooHard,
  onEdit,
  onEditSave,
  onEditCancel,
  onDelete,
  onSwapSubject,
  editSaving,
  deletingId,
}: {
  task: Task;
  subjects: string[];
  isDraggingActive: boolean;
  expandedTasks: Set<number>;
  editingId: number | null;
  swappingId: number | null;
  onToggleExpand: (id: number) => void;
  onDone: (id: number) => void;
  onTooHard: (id: number) => void;
  onEdit: (id: number) => void;
  onEditSave: (id: number, data: EditFormState) => void;
  onEditCancel: () => void;
  onDelete: (id: number) => void;
  onSwapSubject: (id: number, subject: string) => void;
  editSaving: boolean;
  deletingId: number | null;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const Icon = TYPE_ICONS[task.type as keyof typeof TYPE_ICONS] || BookOpen;
  const isDone = task.status === "done";
  const isSwapping = swappingId === task.id;
  const isExpanded = expandedTasks.has(task.id);
  const isEditing = editingId === task.id;
  const isDeleting = deletingId === task.id;
  const steps = getStudySteps(task as any);
  const [showSubjectSwap, setShowSubjectSwap] = useState(false);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "rounded-lg border bg-card transition-all select-none",
        isDone ? "border-[hsl(156_18%_20%)]" : "border-border",
        isDragging ? "opacity-40 shadow-xl z-50" : "",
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
          <div className="p-5">
            <div className="flex items-start gap-3">
              {/* Drag handle */}
              <button
                className="mt-0.5 cursor-grab active:cursor-grabbing text-muted-foreground/40 hover:text-muted-foreground transition-colors shrink-0 touch-none"
                {...attributes}
                {...listeners}
                tabIndex={-1}
              >
                <GripVertical className="w-4 h-4" />
              </button>

              <div className={cn(
                "w-9 h-9 rounded-md flex items-center justify-center shrink-0",
                task.type === "study" ? "bg-primary/10"
                  : task.type === "break" ? "bg-amber-500/10"
                  : "bg-primary/8"
              )}>
                <Icon className={cn(
                  "w-4.5 h-4.5",
                  task.type === "study" ? "text-primary"
                    : task.type === "break" ? "text-amber-400"
                    : "text-primary/70"
                )} />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-0.5">
                  <h3 className={cn(
                    "font-medium text-[15px] font-sans",
                    isDone ? "line-through text-muted-foreground" : "text-foreground"
                  )}>
                    {task.title}
                  </h3>
                  {isDone && (
                    <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}>
                      <Check className="w-3.5 h-3.5 text-[hsl(156_18%_58%)]" />
                    </motion.div>
                  )}
                  {task.manuallyEdited && (
                    <span className="text-[9px] font-semibold uppercase tracking-widest px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                      Custom
                    </span>
                  )}
                </div>

                {/* Subject + meta row */}
                <div className="flex items-center gap-2 flex-wrap text-xs text-muted-foreground">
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
                      <div className="absolute top-5 left-0 z-20 bg-card border border-border rounded-lg shadow-lg py-1 min-w-[140px]">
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
                  <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{task.durationMinutes}m</span>
                  <span className={cn("px-2 py-0.5 rounded border text-[10px] font-medium uppercase tracking-wide", DIFFICULTY_COLORS[task.difficulty as keyof typeof DIFFICULTY_COLORS])}>
                    {task.difficulty}
                  </span>
                </div>
                {task.description && <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{task.description}</p>}

                {!isDone && (
                  <div className="mt-3">
                    <TaskTimer key={task.id} durationMinutes={task.durationMinutes} taskId={task.id} />
                  </div>
                )}
              </div>

              {/* Action buttons column */}
              <div className="flex flex-col gap-1.5 shrink-0 items-end">
                {!isDone && (
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      className="rounded-md h-7 text-xs bg-[hsl(156_18%_25%)] hover:bg-[hsl(156_18%_30%)] text-[hsl(156_18%_80%)] border-0 font-medium"
                      onClick={() => onDone(task.id)}
                    >
                      <Check className="w-3 h-3 mr-1" /> Done
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-md h-7 text-xs"
                      onClick={() => onTooHard(task.id)}
                      disabled={isSwapping}
                    >
                      {isSwapping ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Frown className="w-3 h-3 mr-1" />}
                      Too Hard
                    </Button>
                  </div>
                )}

                {/* Edit / Delete row */}
                {!isDone && (
                  <div className="flex gap-1">
                    <button
                      onClick={() => onEdit(task.id)}
                      className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors px-1.5 py-1 rounded hover:bg-muted"
                      title="Edit task"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => onDelete(task.id)}
                      disabled={isDeleting}
                      className="flex items-center gap-1 text-xs text-muted-foreground hover:text-rose-400 transition-colors px-1.5 py-1 rounded hover:bg-rose-500/10"
                      title="Delete task"
                    >
                      {isDeleting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                    </button>
                    <button
                      onClick={() => onToggleExpand(task.id)}
                      className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors px-1.5 py-1 rounded hover:bg-muted"
                    >
                      <ListChecks className="w-3 h-3" />
                      {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    </button>
                  </div>
                )}
                {isDone && (
                  <button
                    onClick={() => onToggleExpand(task.id)}
                    className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors px-1.5 py-1 rounded hover:bg-muted"
                  >
                    <ListChecks className="w-3 h-3" />
                    {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>
                )}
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
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <div className="px-5 pb-5 border-t border-border">
                  <div className="mt-4 space-y-2.5">
                    <p className="editorial-label mb-3">Step-by-step guide</p>
                    {steps.map((step, i) => (
                      <div key={i} className="flex items-start gap-3">
                        <div className="w-4.5 h-4.5 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0 text-[9px] font-bold mt-0.5">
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
      className="rounded-lg border border-primary/30 bg-card p-4 space-y-3"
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

export default function Plan() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const today = format(new Date(), "yyyy-MM-dd");
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [swappingId, setSwappingId] = useState<number | null>(null);
  const [expandedTasks, setExpandedTasks] = useState<Set<number>>(new Set());

  const { data: profile, isLoading: profileLoading } = useGetProfile({ query: { retry: false } });
  const { data: todayMood } = useGetTodayMood({ query: { retry: false } });
  const { data: tasks = [], isLoading: tasksLoading } = useGetTasks({ date: today });
  const updateStatus = useUpdateTaskStatus();
  const swapTask = useSwapTask();
  const generatePlan = useGeneratePlan();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const addManualTask = useAddManualTask();
  const reorderTasks = useReorderTasks();

  const subjects: string[] = useMemo(() => profile?.subjects ?? [], [profile]);

  // Editing state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [addingTask, setAddingTask] = useState(false);
  const [addSaving, setAddSaving] = useState(false);

  // DnD state
  const [activeId, setActiveId] = useState<number | null>(null);
  const [orderedTasks, setOrderedTasks] = useState<Task[]>([]);

  // Sensors — require 8px movement before activating drag
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  const activeTasks = useMemo(
    () => tasks.filter((t: Task) => t.status !== "swapped"),
    [tasks]
  );

  // Sync orderedTasks with activeTasks when data changes, preserving sortOrder
  useEffect(() => {
    const sorted = [...activeTasks].sort((a: Task, b: Task) =>
      a.sortOrder !== b.sortOrder
        ? a.sortOrder - b.sortOrder
        : a.id - b.id
    );
    setOrderedTasks(sorted);
  }, [activeTasks]);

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

  const handleDone = async (id: number) => {
    try {
      await updateStatus.mutateAsync({ id, data: { status: "done" } });
      queryClient.invalidateQueries({ queryKey: getGetTasksQueryKey({ date: today }) });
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

  const handleRegenerate = async () => {
    if (!todayMood) { setLocation("/?force=1"); return; }
    setIsRegenerating(true);
    try {
      await generatePlan.mutateAsync({ data: { mood: todayMood.mood as any, date: today } });
      queryClient.invalidateQueries({ queryKey: getGetTasksQueryKey({ date: today }) });
      toast({ title: "Plan regenerated!" });
    } catch {
      toast({ title: "Failed to regenerate", variant: "destructive" });
    } finally {
      setIsRegenerating(false);
    }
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

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as number);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    if (!over || active.id === over.id) return;

    setOrderedTasks((prev) => {
      const oldIndex = prev.findIndex((t) => t.id === active.id);
      const newIndex = prev.findIndex((t) => t.id === over.id);
      const reordered = arrayMove(prev, oldIndex, newIndex);

      reorderTasks.mutate({
        data: {
          tasks: reordered.map((t, i) => ({ id: t.id, sortOrder: i })),
        },
      });

      return reordered;
    });
  };

  const mood = todayMood ? MOOD_LABELS[todayMood.mood] : null;

  return (
    <Layout>
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Top bar */}
        <div className="shrink-0 px-8 pt-8 pb-5 border-b border-border bg-background">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
            <div>
              <p className="editorial-label">{format(new Date(), "EEEE, MMMM d")}</p>
              <div className="flex items-center gap-2 mt-1">
                <h1 className="text-3xl">Today's Plan</h1>
                {isTweaked && (
                  <span className="text-[10px] font-semibold uppercase tracking-widest px-2 py-1 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/25 self-end mb-1">
                    Tweaked
                  </span>
                )}
              </div>
              {profile?.level && <p className="text-sm text-muted-foreground mt-0.5">{profile.level}</p>}
            </div>
            <div className="flex items-center gap-2">
              {mood && (
                <span className={cn("text-xs px-2.5 py-1 rounded-md border font-medium", mood.color)}>
                  {mood.emoji} {mood.label}
                </span>
              )}
              <Button variant="outline" size="sm" className="rounded-md text-xs h-8" onClick={handleRegenerate} disabled={isRegenerating}>
                {isRegenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <RefreshCw className="w-3.5 h-3.5 mr-1.5" />}
                Regenerate
              </Button>
              <Button size="sm" className="rounded-md text-xs h-8" onClick={() => setLocation("/?force=1")}>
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
                              color: d.tier === "critical" ? "#ef4444"
                                : d.tier === "high" ? "#f5a623"
                                : "#00c9a7",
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
                      <p className="text-xs mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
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
              <div className="flex flex-col items-center justify-center py-32 space-y-4 text-center">
                <div className="w-14 h-14 rounded-lg bg-muted flex items-center justify-center">
                  <Zap className="w-6 h-6 text-muted-foreground" />
                </div>
                <p className="text-muted-foreground">No plan yet — log your mood to get started.</p>
                <Button size="sm" variant="outline" onClick={() => setLocation("/")} className="rounded-md">Check in now</Button>
              </div>
            ) : (
              <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
                {/* Task list */}
                <div className="space-y-2">
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragStart={handleDragStart}
                    onDragEnd={handleDragEnd}
                  >
                    <SortableContext
                      items={orderedTasks.map((t) => t.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      <AnimatePresence mode="popLayout">
                        {orderedTasks.map((task) => (
                          <motion.div
                            key={task.id}
                            layout
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: task.status === "done" ? 0.5 : 1, y: 0 }}
                            exit={{ opacity: 0, x: -60, height: 0 }}
                            transition={{ duration: 0.2 }}
                          >
                            <SortableTaskCard
                              task={task}
                              subjects={subjects}
                              isDraggingActive={activeId !== null}
                              expandedTasks={expandedTasks}
                              editingId={editingId}
                              swappingId={swappingId}
                              onToggleExpand={toggleExpand}
                              onDone={handleDone}
                              onTooHard={handleTooHard}
                              onEdit={(id) => setEditingId(id)}
                              onEditSave={handleEditSave}
                              onEditCancel={() => setEditingId(null)}
                              onDelete={handleDelete}
                              onSwapSubject={handleSwapSubject}
                              editSaving={editSaving}
                              deletingId={deletingId}
                            />
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </SortableContext>

                    <DragOverlay>
                      {activeId !== null && (() => {
                        const t = orderedTasks.find((x) => x.id === activeId);
                        if (!t) return null;
                        const Icon = TYPE_ICONS[t.type as keyof typeof TYPE_ICONS] || BookOpen;
                        return (
                          <div className="rounded-lg border border-primary/50 bg-card shadow-2xl p-4 opacity-95">
                            <div className="flex items-center gap-3">
                              <GripVertical className="w-4 h-4 text-muted-foreground" />
                              <div className={cn("w-8 h-8 rounded-md flex items-center justify-center shrink-0",
                                t.type === "study" ? "bg-primary/10" : t.type === "break" ? "bg-amber-500/10" : "bg-primary/8"
                              )}>
                                <Icon className={cn("w-4 h-4", t.type === "study" ? "text-primary" : t.type === "break" ? "text-amber-400" : "text-primary/70")} />
                              </div>
                              <div>
                                <p className="font-medium text-sm">{t.title}</p>
                                <p className="text-xs text-muted-foreground">{t.subject} · {t.durationMinutes}m</p>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </DragOverlay>
                  </DndContext>

                  {/* Add task section */}
                  <AnimatePresence>
                    {addingTask && (
                      <AddTaskForm
                        subjects={subjects}
                        onAdd={handleAddTask}
                        onCancel={() => setAddingTask(false)}
                        saving={addSaving}
                      />
                    )}
                  </AnimatePresence>

                  {!addingTask && (
                    <button
                      onClick={() => setAddingTask(true)}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-dashed border-border text-muted-foreground hover:text-foreground hover:border-primary/40 transition-colors text-sm"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add task
                    </button>
                  )}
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
                      <p className="font-medium text-[hsl(156_18%_70%)] text-sm">All tasks complete!</p>
                      <p className="text-xs text-muted-foreground">Great work today.</p>
                      <Button size="sm" className="w-full rounded-md text-xs h-7" onClick={() => setLocation("/?force=1")}>
                        Log end-of-day mood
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
                              {item.days !== null && (
                                <p
                                  className="text-[11px] font-medium mt-0.5"
                                  style={{
                                    color: item.tier === "critical" ? "#ef4444"
                                      : item.tier === "high" ? "#f5a623"
                                      : item.tier === "elevated" ? "#00c9a7"
                                      : "hsl(var(--muted-foreground))",
                                  }}
                                >
                                  {item.days === 0 ? "Today"
                                    : item.days === 1 ? "Tomorrow"
                                    : `In ${item.days} days`}
                                  {item.tier === "critical" ? " · CRITICAL" : item.tier === "high" ? " · HIGH" : ""}
                                </p>
                              )}
                            </div>
                          </li>
                        ));
                        })()}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
