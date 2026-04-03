import { useEffect, useRef, useMemo, useState, useCallback } from "react";
import {
  useGetTasks,
  useGetProfile,
  useGetTodayMood,
  useUpdateTaskStatus,
  useSwapTask,
  useGeneratePlan,
  getGetTasksQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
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
} from "lucide-react";
import { cn } from "@/lib/utils";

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

  const activeTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.status !== "swapped")
        .sort((a, b) => Number(a.status === "done") - Number(b.status === "done")),
    [tasks]
  );
  const completedCount = activeTasks.filter((t) => t.status === "done").length;
  const completionPct = activeTasks.length > 0 ? Math.round((completedCount / activeTasks.length) * 100) : 0;
  const allDone = activeTasks.length > 0 && completedCount === activeTasks.length;

  const examUrgency = useMemo(() => {
    const count = profile?.deadlines?.length ?? 0;
    if (count === 0) return "No upcoming deadlines yet. Keep a gentle, consistent pace.";
    if (count >= 3) return "You have several deadlines coming up. Consider one more focused block if you have energy.";
    return "You have a manageable load. A short extra session now could help.";
  }, [profile?.deadlines]);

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

  const mood = todayMood ? MOOD_LABELS[todayMood.mood] : null;

  return (
    <Layout>
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Top bar */}
        <div className="shrink-0 px-8 pt-8 pb-5 border-b border-border bg-background">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
            <div>
              <p className="editorial-label">{format(new Date(), "EEEE, MMMM d")}</p>
              <h1 className="text-3xl mt-1">Today's Plan</h1>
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

          {activeTasks.length > 0 && (
            <div className="max-w-5xl mx-auto mt-4">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-muted-foreground">{completedCount} of {activeTasks.length} complete</span>
                <span className="font-medium text-primary">{completionPct}%</span>
              </div>
              <Progress value={completionPct} className="h-1 rounded-full" />
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-8 py-6">
          <div className="max-w-5xl mx-auto">
            {profileLoading || tasksLoading ? (
              <div className="flex items-center justify-center py-32">
                <div className="w-6 h-6 rounded-full border-2 border-primary border-t-transparent animate-spin" />
              </div>
            ) : activeTasks.length === 0 ? (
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
                  <AnimatePresence mode="popLayout">
                    {activeTasks.map((task, index) => {
                      const Icon = TYPE_ICONS[task.type as keyof typeof TYPE_ICONS] || BookOpen;
                      const isDone = task.status === "done";
                      const isSwapping = swappingId === task.id;
                      const isExpanded = expandedTasks.has(task.id);
                      const steps = getStudySteps(task as any);
                      return (
                        <motion.div
                          key={task.id}
                          layout
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: isDone ? 0.5 : 1, y: 0 }}
                          exit={{ opacity: 0, x: -60, height: 0 }}
                          transition={{ delay: index * 0.04, duration: 0.22 }}
                          className={cn(
                            "rounded-lg border bg-card transition-all",
                            isDone ? "border-[hsl(156_18%_20%)]" : "border-border"
                          )}
                        >
                          <div className="p-5">
                            <div className="flex items-start gap-4">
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
                                </div>
                                <div className="flex items-center gap-2 flex-wrap text-xs text-muted-foreground">
                                  <span>{task.subject}</span>
                                  <span className="opacity-40">·</span>
                                  <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{task.durationMinutes}m</span>
                                  <span className={cn("px-2 py-0.5 rounded border text-[10px] font-medium uppercase tracking-wide", DIFFICULTY_COLORS[task.difficulty as keyof typeof DIFFICULTY_COLORS])}>
                                    {task.difficulty}
                                  </span>
                                </div>
                                {task.description && <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{task.description}</p>}

                                {/* Timer — only for non-done tasks */}
                                {!isDone && (
                                  <div className="mt-3">
                                    <TaskTimer key={task.id} durationMinutes={task.durationMinutes} taskId={task.id} />
                                  </div>
                                )}
                              </div>
                              <div className="flex flex-col gap-2 shrink-0 items-end">
                                {!isDone && (
                                  <div className="flex gap-1.5">
                                    <Button
                                      size="sm"
                                      className="rounded-md h-7 text-xs bg-[hsl(156_18%_25%)] hover:bg-[hsl(156_18%_30%)] text-[hsl(156_18%_80%)] border-0 font-medium"
                                      onClick={() => handleDone(task.id)}
                                      disabled={updateStatus.isPending}
                                    >
                                      <Check className="w-3 h-3 mr-1" /> Done
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="rounded-md h-7 text-xs"
                                      onClick={() => handleTooHard(task.id)}
                                      disabled={isSwapping}
                                    >
                                      {isSwapping ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Frown className="w-3 h-3 mr-1" />}
                                      Too Hard
                                    </Button>
                                  </div>
                                )}
                                <button
                                  onClick={() => toggleExpand(task.id)}
                                  className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors px-2 py-0.5 rounded hover:bg-muted"
                                >
                                  <ListChecks className="w-3 h-3" />
                                  {isExpanded ? "Hide" : "Steps"}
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
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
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
                      <ul className="space-y-1.5">
                        {profile.deadlines.map((d, i) => (
                          <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                            <div className="w-1 h-1 rounded-full bg-primary mt-2 shrink-0" />
                            {d}
                          </li>
                        ))}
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
