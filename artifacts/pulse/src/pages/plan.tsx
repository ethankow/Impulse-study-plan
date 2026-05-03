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
import { CoachWidget } from "@/components/coach-widget";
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
      return { name: parsed.name, daysLeft: daysUntil(parsed.date) };
    })
    .filter(Boolean)
    .filter((item): item is { name: string; daysLeft: number } => !!item)
    .filter((item) => item.daysLeft <= 7)
    .map((item) => ({
      ...item,
      tier: item.daysLeft <= 1 ? "critical" : item.daysLeft <= 3 ? "high" : "elevated",
    }))
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

/* ── Moods ─────────────────────────────────────────────────────── */
const MOODS = [
  { value: "motivated", label: "Motivated", sub: "Ready to crush it", color: "bg-orange-500/8 text-orange-400 border-orange-500/30 hover:bg-orange-500/14 hover:border-orange-500/55", glow: "0 0 20px rgba(251,130,22,0.32)", iconColor: "#fb8216" },
  { value: "okay", label: "Okay", sub: "Feeling pretty good", color: "bg-lime-500/8 text-lime-400 border-lime-500/28 hover:bg-lime-500/14 hover:border-lime-500/52", glow: "0 0 16px rgba(132,204,22,0.22)", iconColor: "#84cc16" },
  { value: "neutral", label: "Neutral", sub: "Just getting through", color: "bg-slate-500/8 text-slate-400 border-slate-500/25 hover:bg-slate-500/14 hover:border-slate-500/48", glow: "0 0 14px rgba(100,116,139,0.20)", iconColor: "#64748b" },
  { value: "stressed", label: "Stressed", sub: "A lot on my plate", color: "bg-rose-500/8 text-rose-400 border-rose-500/28 hover:bg-rose-500/14 hover:border-rose-500/52", glow: "0 0 16px rgba(244,63,94,0.24)", iconColor: "#f43f5e" },
  { value: "tired", label: "Tired", sub: "Low energy today", color: "bg-purple-500/8 text-purple-400 border-purple-500/25 hover:bg-purple-500/14 hover:border-purple-500/48", glow: "0 0 14px rgba(168,85,247,0.22)", iconColor: "#a855f7" },
] as const;

const MOOD_ICONS: Record<string, React.ReactNode> = {};

export default function Plan() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedMood, setSelectedMood] = useState<string>("");
  const [showEndOfDayModal, setShowEndOfDayModal] = useState(false);
  const [endStep, setEndStep] = useState<"mood" | "choice">("mood");
  const [endMood, setEndMood] = useState<string | null>(null);
  const [savingMood, setSavingMood] = useState(false);
  const [clearingPlan, setClearingPlan] = useState(false);

  const logMood = useLogMood();
  const { data: todayMood } = useGetTodayMood();
  const { data: profile } = useGetProfile();
  const { data: tasks = [] } = useGetTasks();
  const { data: habits = [] } = useGetHabits();
  const { data: habitLogs = [] } = useGetHabitLogs();
  const updateTaskStatus = useUpdateTaskStatus();
  const swapTask = useSwapTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const addManualTask = useAddManualTask();
  const deleteHabit = useDeleteHabit();
  const toggleHabit = useToggleHabit();
  const createHabit = useCreateHabit();
  const [location, setLocation] = useLocation();
  const { startTask } = useTimer();

  const today = new Date().toISOString().slice(0, 10);
  const orderedTasks = tasks;
  const isTweaked = false;
  const currentStep = 0;
  const sessionStart = "08:00";
  const sessionEnd = "09:00";
  const sessionWindowLabel = "8:00 AM – 9:00 AM · 1h";
  const todaysMood = todayMood?.mood ?? null;
  const urgentDeadlines = useMemo(() => getUrgentDeadlines([]), []);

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
        <div className="flex-1 flex flex-col h-screen overflow-hidden">
          <div className="shrink-0 px-8 pt-8 pb-5 border-b border-border bg-background">
            <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
              <div>
                <p className="editorial-label">Study Plan</p>
                <div className="flex items-center gap-2 mt-1">
                  <h1 className="text-3xl">Study Plan</h1>
                  {isTweaked && (
                    <span className="text-[10px] font-semibold uppercase tracking-widest px-2 py-1 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/25 self-end mb-1">
                      Tweaked
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto px-8 py-6">
            <div className="max-w-5xl mx-auto space-y-6">Study plan content</div>
          </div>
        </div>
      </Layout>
      <CoachWidget />
    </>
  );
}
