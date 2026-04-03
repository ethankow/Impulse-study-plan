import { useState } from "react";
import { useLocation } from "wouter";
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
} from "lucide-react";

const MOOD_LABELS: Record<string, { emoji: string; label: string; color: string }> = {
  tired: { emoji: "😴", label: "Tired", color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" },
  stressed: { emoji: "😰", label: "Stressed", color: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300" },
  neutral: { emoji: "😐", label: "Neutral", color: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300" },
  okay: { emoji: "🙂", label: "Okay", color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" },
  motivated: { emoji: "🔥", label: "Motivated", color: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300" },
};

const TYPE_ICONS = {
  study: BookOpen,
  break: Coffee,
  wellbeing: Heart,
};

const DIFFICULTY_COLORS = {
  easy: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
  medium: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300",
  hard: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
};

export default function Plan() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const today = format(new Date(), "yyyy-MM-dd");
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [swappingId, setSwappingId] = useState<number | null>(null);

  const { data: profile, isLoading: profileLoading } = useGetProfile({ query: { retry: false } });
  const { data: todayMood } = useGetTodayMood({ query: { retry: false } });
  const { data: tasks = [], isLoading: tasksLoading } = useGetTasks({ date: today });
  const updateStatus = useUpdateTaskStatus();
  const swapTask = useSwapTask();
  const generatePlan = useGeneratePlan();

  const activeTasks = tasks.filter((t) => t.status !== "swapped");
  const completedCount = activeTasks.filter((t) => t.status === "done").length;
  const completionPct = activeTasks.length > 0 ? Math.round((completedCount / activeTasks.length) * 100) : 0;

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
    if (!todayMood) {
      setLocation("/");
      return;
    }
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

  if (profileLoading || tasksLoading) {
    return (
      <Layout>
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      </Layout>
    );
  }

  const mood = todayMood ? MOOD_LABELS[todayMood.mood] : null;

  return (
    <Layout>
      <div className="flex-1 flex flex-col">
        <div className="px-6 pt-8 pb-4 space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-muted-foreground">{format(new Date(), "EEEE, MMMM d")}</p>
              <h1 className="text-2xl font-semibold text-foreground">Today's Plan</h1>
            </div>
            {mood && (
              <Badge className={`px-3 py-1 text-sm rounded-full ${mood.color}`}>
                {mood.emoji} {mood.label}
              </Badge>
            )}
          </div>

          {activeTasks.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{completedCount} of {activeTasks.length} complete</span>
                <span className="font-medium text-primary">{completionPct}%</span>
              </div>
              <Progress value={completionPct} className="h-2 rounded-full" />
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-6 pb-4 space-y-3">
          {activeTasks.length === 0 && !tasksLoading ? (
            <div className="flex flex-col items-center justify-center py-20 space-y-4 text-center">
              <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
                <Zap className="w-8 h-8 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground">No plan yet. Log your mood to get started.</p>
              <Button onClick={() => setLocation("/")} className="rounded-2xl">
                Check in now
              </Button>
            </div>
          ) : (
            <AnimatePresence mode="popLayout">
              {activeTasks.map((task, index) => {
                const Icon = TYPE_ICONS[task.type as keyof typeof TYPE_ICONS] || BookOpen;
                const isDone = task.status === "done";
                const isSwapping = swappingId === task.id;

                return (
                  <motion.div
                    key={task.id}
                    layout
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: isDone ? 0.6 : 1, y: 0 }}
                    exit={{ opacity: 0, x: -100, height: 0 }}
                    transition={{ delay: index * 0.05, duration: 0.3 }}
                    className={`rounded-3xl border bg-card p-4 space-y-3 transition-all ${
                      isDone ? "border-green-200 dark:border-green-800/50" : "border-border"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                        task.type === "study" ? "bg-primary/10" :
                        task.type === "break" ? "bg-amber-100 dark:bg-amber-900/30" :
                        "bg-rose-100 dark:bg-rose-900/30"
                      }`}>
                        <Icon className={`w-5 h-5 ${
                          task.type === "study" ? "text-primary" :
                          task.type === "break" ? "text-amber-600 dark:text-amber-400" :
                          "text-rose-500"
                        }`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className={`font-medium text-base ${isDone ? "line-through text-muted-foreground" : "text-foreground"}`}>
                            {task.title}
                          </h3>
                          {isDone && (
                            <motion.div
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center"
                            >
                              <Check className="w-3 h-3 text-white" />
                            </motion.div>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className="text-xs text-muted-foreground">{task.subject}</span>
                          <span className="text-muted-foreground/50">·</span>
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="w-3 h-3" />
                            {task.durationMinutes}m
                          </span>
                          <Badge variant="outline" className={`text-xs px-2 py-0 rounded-full ${DIFFICULTY_COLORS[task.difficulty as keyof typeof DIFFICULTY_COLORS]}`}>
                            {task.difficulty}
                          </Badge>
                        </div>
                      </div>
                    </div>

                    {task.description && (
                      <p className="text-sm text-muted-foreground leading-relaxed">{task.description}</p>
                    )}

                    {!isDone && (
                      <div className="flex gap-2 pt-1">
                        <Button
                          size="sm"
                          className="flex-1 rounded-2xl h-9 bg-green-500 hover:bg-green-600 text-white border-0"
                          onClick={() => handleDone(task.id)}
                          disabled={updateStatus.isPending}
                        >
                          <Check className="w-4 h-4 mr-1" />
                          Done
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1 rounded-2xl h-9"
                          onClick={() => handleTooHard(task.id)}
                          disabled={isSwapping}
                        >
                          {isSwapping ? (
                            <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                          ) : (
                            <Frown className="w-4 h-4 mr-1" />
                          )}
                          Too Hard
                        </Button>
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </div>

        {activeTasks.length > 0 && (
          <div className="px-6 pb-2">
            <Button
              variant="outline"
              className="w-full rounded-2xl h-11"
              onClick={handleRegenerate}
              disabled={isRegenerating}
            >
              {isRegenerating ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4 mr-2" />
              )}
              Regenerate Plan
            </Button>
          </div>
        )}
      </div>
    </Layout>
  );
}
