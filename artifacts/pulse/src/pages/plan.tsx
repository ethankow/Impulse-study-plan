import { useMemo, useState } from "react";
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
} from "lucide-react";

const MOOD_LABELS: Record<string, { emoji: string; label: string; color: string }> = {
  tired: { emoji: "😴", label: "Tired", color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" },
  stressed: { emoji: "😰", label: "Stressed", color: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300" },
  neutral: { emoji: "😐", label: "Neutral", color: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300" },
  okay: { emoji: "🙂", label: "Okay", color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" },
  motivated: { emoji: "🔥", label: "Motivated", color: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300" },
};

const TYPE_ICONS = { study: BookOpen, break: Coffee, wellbeing: Heart };
const DIFFICULTY_COLORS = {
  easy: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
  medium: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300",
  hard: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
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
              <p className="text-sm text-muted-foreground">{format(new Date(), "EEEE, MMMM d")}</p>
              <h1 className="text-2xl font-semibold">Today's Plan</h1>
              {profile?.level && <p className="text-sm text-muted-foreground mt-0.5">{profile.level}</p>}
            </div>
            <div className="flex items-center gap-3">
              {mood && (
                <Badge className={`px-3 py-1.5 text-sm rounded-full ${mood.color}`}>
                  {mood.emoji} {mood.label}
                </Badge>
              )}
              <Button variant="outline" className="rounded-xl" onClick={handleRegenerate} disabled={isRegenerating}>
                {isRegenerating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <RefreshCw className="w-4 h-4 mr-2" />}
                Regenerate
              </Button>
              <Button className="rounded-xl" onClick={() => setLocation("/?force=1")}>
                <CalendarDays className="w-4 h-4 mr-2" />
                New check-in
              </Button>
            </div>
          </div>

          {activeTasks.length > 0 && (
            <div className="max-w-5xl mx-auto mt-4">
              <div className="flex justify-between text-sm mb-1.5">
                <span className="text-muted-foreground">{completedCount} of {activeTasks.length} tasks complete</span>
                <span className="font-medium text-primary">{completionPct}%</span>
              </div>
              <Progress value={completionPct} className="h-2 rounded-full" />
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-8 py-6">
          <div className="max-w-5xl mx-auto">
            {profileLoading || tasksLoading ? (
              <div className="flex items-center justify-center py-32">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            ) : activeTasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-32 space-y-4 text-center">
                <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
                  <Zap className="w-8 h-8 text-muted-foreground" />
                </div>
                <p className="text-muted-foreground">No plan yet — log your mood to get started.</p>
                <Button onClick={() => setLocation("/")} className="rounded-xl">Check in now</Button>
              </div>
            ) : (
              <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
                {/* Task list */}
                <div className="space-y-3">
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
                          initial={{ opacity: 0, y: 16 }}
                          animate={{ opacity: isDone ? 0.55 : 1, y: 0 }}
                          exit={{ opacity: 0, x: -80, height: 0 }}
                          transition={{ delay: index * 0.04, duration: 0.25 }}
                          className={`rounded-2xl border bg-card transition-all ${isDone ? "border-green-200 dark:border-green-800/50" : "border-border"}`}
                        >
                          <div className="p-5">
                            <div className="flex items-start gap-4">
                              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${task.type === "study" ? "bg-primary/10" : task.type === "break" ? "bg-amber-100 dark:bg-amber-900/30" : "bg-rose-100 dark:bg-rose-900/30"}`}>
                                <Icon className={`w-5 h-5 ${task.type === "study" ? "text-primary" : task.type === "break" ? "text-amber-600 dark:text-amber-400" : "text-rose-500"}`} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap mb-1">
                                  <h3 className={`font-semibold text-base ${isDone ? "line-through text-muted-foreground" : ""}`}>{task.title}</h3>
                                  {isDone && <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center"><Check className="w-3 h-3 text-white" /></motion.div>}
                                </div>
                                <div className="flex items-center gap-2 flex-wrap text-xs text-muted-foreground">
                                  <span>{task.subject}</span>
                                  <span className="opacity-40">·</span>
                                  <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{task.durationMinutes}m</span>
                                  <Badge variant="outline" className={`text-xs px-2 py-0 rounded-full ${DIFFICULTY_COLORS[task.difficulty as keyof typeof DIFFICULTY_COLORS]}`}>{task.difficulty}</Badge>
                                </div>
                                {task.description && <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{task.description}</p>}
                              </div>
                              <div className="flex flex-col gap-2 shrink-0 items-end">
                                {!isDone && (
                                  <div className="flex gap-2">
                                    <Button size="sm" className="rounded-xl bg-green-500 hover:bg-green-600 text-white border-0" onClick={() => handleDone(task.id)} disabled={updateStatus.isPending}>
                                      <Check className="w-4 h-4 mr-1" /> Done
                                    </Button>
                                    <Button size="sm" variant="outline" className="rounded-xl" onClick={() => handleTooHard(task.id)} disabled={isSwapping}>
                                      {isSwapping ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Frown className="w-4 h-4 mr-1" />}
                                      Too Hard
                                    </Button>
                                  </div>
                                )}
                                <button
                                  onClick={() => toggleExpand(task.id)}
                                  className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors px-2 py-1 rounded-lg hover:bg-muted"
                                >
                                  <ListChecks className="w-3.5 h-3.5" />
                                  {isExpanded ? "Hide steps" : "How to do this"}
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
                                <div className="px-5 pb-5 pt-0 border-t border-border mt-0">
                                  <div className="mt-4 space-y-2">
                                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Step-by-step guide</p>
                                    {steps.map((step, i) => (
                                      <div key={i} className="flex items-start gap-3">
                                        <div className="w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0 text-[10px] font-bold mt-0.5">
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
                <div className="space-y-4">
                  <div className="rounded-2xl border border-amber-200/70 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800/50 p-5">
                    <div className="flex items-center gap-2 font-semibold text-amber-900 dark:text-amber-100 mb-2">
                      <Brain className="w-4 h-4" />
                      Should you keep studying?
                    </div>
                    <p className="text-sm text-amber-800 dark:text-amber-200 leading-relaxed">{examUrgency}</p>
                  </div>

                  {allDone && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="rounded-2xl border border-green-200 bg-green-50 dark:bg-green-950/30 dark:border-green-800/50 p-5 text-center space-y-3"
                    >
                      <div className="text-3xl">🎉</div>
                      <p className="font-semibold text-green-800 dark:text-green-200">All tasks complete!</p>
                      <p className="text-sm text-green-700 dark:text-green-300">Great work. How are you feeling now?</p>
                      <Button className="w-full rounded-xl" onClick={() => setLocation("/?force=1")}>
                        Log end-of-day mood
                      </Button>
                    </motion.div>
                  )}

                  {profile?.deadlines && profile.deadlines.length > 0 && (
                    <div className="rounded-2xl border border-border bg-card p-5">
                      <h3 className="font-semibold mb-3 text-sm">Upcoming Deadlines</h3>
                      <ul className="space-y-2">
                        {profile.deadlines.map((d, i) => (
                          <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                            <CalendarDays className="w-3.5 h-3.5 mt-0.5 shrink-0 text-primary" />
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
