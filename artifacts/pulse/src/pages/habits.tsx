import { useState } from "react";
import {
  useGetHabits,
  useGetHabitLogs,
  useCreateHabit,
  useDeleteHabit,
  useToggleHabit,
  getGetHabitsQueryKey,
  getGetHabitLogsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, Check, Loader2 } from "lucide-react";
import { format } from "date-fns";

export default function Habits() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [newHabit, setNewHabit] = useState("");
  const today = format(new Date(), "yyyy-MM-dd");

  const { data: habits = [], isLoading } = useGetHabits();
  const { data: habitLogs = [] } = useGetHabitLogs({ days: 1 });
  const createHabit = useCreateHabit();
  const deleteHabit = useDeleteHabit();
  const toggleHabit = useToggleHabit();

  const completedToday = new Set(habitLogs.filter((l) => l.completedDate === today).map((l) => l.habitId));
  const completedCount = habits.filter((h) => completedToday.has(h.id)).length;
  const completionPct = habits.length > 0 ? Math.round((completedCount / habits.length) * 100) : 0;

  const handleCreate = async () => {
    if (!newHabit.trim()) return;
    try {
      await createHabit.mutateAsync({ data: { name: newHabit.trim() } });
      queryClient.invalidateQueries({ queryKey: getGetHabitsQueryKey() });
      setNewHabit("");
    } catch {
      toast({ title: "Failed to create habit", variant: "destructive" });
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteHabit.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: getGetHabitsQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetHabitLogsQueryKey() });
    } catch {
      toast({ title: "Failed to delete habit", variant: "destructive" });
    }
  };

  const handleToggle = async (id: number) => {
    try {
      await toggleHabit.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: getGetHabitLogsQueryKey() });
    } catch {
      toast({ title: "Failed to toggle habit", variant: "destructive" });
    }
  };

  return (
    <Layout>
      <div className="flex-1 flex flex-col min-h-screen">
        {/* Header */}
        <div className="shrink-0 px-8 pt-8 pb-5 border-b border-border bg-background">
          <div className="max-w-3xl mx-auto">
            <h1 className="text-2xl font-semibold">Habits</h1>
            <p className="text-sm text-muted-foreground">
              {habits.length > 0 ? `${completedCount} of ${habits.length} done today` : "Build your daily rhythm"}
            </p>
            {habits.length > 0 && (
              <div className="mt-4">
                <div className="flex justify-between text-sm mb-1.5">
                  <span className="text-muted-foreground">Daily completion</span>
                  <span className="font-medium text-primary">{completionPct}%</span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <motion.div className="h-full rounded-full bg-primary" initial={{ width: 0 }} animate={{ width: `${completionPct}%` }} transition={{ duration: 0.5, ease: "easeOut" }} />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-8 py-6">
          <div className="max-w-3xl mx-auto">
            {isLoading ? (
              <div className="flex items-center justify-center py-24">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : habits.length === 0 ? (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center justify-center py-24 space-y-3 text-center">
                <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center text-3xl">✨</div>
                <p className="text-muted-foreground">Add your first micro-habit. Small steps, big results.</p>
              </motion.div>
            ) : (
              <div className="space-y-2">
                <AnimatePresence mode="popLayout">
                  {habits.map((habit, index) => {
                    const done = completedToday.has(habit.id);
                    return (
                      <motion.div key={habit.id} layout initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16, height: 0 }} transition={{ delay: index * 0.04 }} className={`flex items-center gap-4 px-5 py-4 rounded-2xl border bg-card transition-all ${done ? "border-green-200 dark:border-green-800/50" : "border-border"}`}>
                        <button onClick={() => handleToggle(habit.id)} className={`w-9 h-9 rounded-full border-2 flex items-center justify-center transition-all shrink-0 ${done ? "bg-green-500 border-green-500" : "border-border hover:border-primary"}`}>
                          {done && <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 400, damping: 17 }}><Check className="w-4 h-4 text-white" /></motion.div>}
                        </button>
                        <span className={`flex-1 font-medium ${done ? "line-through text-muted-foreground" : "text-foreground"}`}>{habit.name}</span>
                        <button onClick={() => handleDelete(habit.id)} className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-destructive transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>

        {/* Add habit input */}
        <div className="shrink-0 border-t border-border bg-background/90 backdrop-blur-sm px-8 py-4">
          <div className="max-w-3xl mx-auto flex gap-3">
            <Input
              value={newHabit}
              onChange={(e) => setNewHabit(e.target.value)}
              placeholder="Add a new micro-habit..."
              className="flex-1 rounded-xl border-border bg-card"
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            />
            <Button onClick={handleCreate} disabled={!newHabit.trim() || createHabit.isPending} className="rounded-xl px-5">
              {createHabit.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Plus className="w-4 h-4 mr-1.5" />Add habit</>}
            </Button>
          </div>
        </div>
      </div>
    </Layout>
  );
}
