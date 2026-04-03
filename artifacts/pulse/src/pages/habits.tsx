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

  const completedToday = new Set(
    habitLogs.filter((l) => l.completedDate === today).map((l) => l.habitId)
  );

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

  const completedCount = habits.filter((h) => completedToday.has(h.id)).length;

  return (
    <Layout>
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="px-6 pt-8 pb-4 shrink-0">
          <h1 className="text-2xl font-semibold text-foreground">Habits</h1>
          <p className="text-sm text-muted-foreground">
            {habits.length > 0
              ? `${completedCount} of ${habits.length} done today`
              : "Build your daily rhythm"}
          </p>
        </div>

        {habits.length > 0 && (
          <div className="px-6 mb-4 shrink-0">
            <div className="h-2 rounded-full bg-muted overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-primary"
                initial={{ width: 0 }}
                animate={{ width: `${habits.length > 0 ? (completedCount / habits.length) * 100 : 0}%` }}
                transition={{ duration: 0.5, ease: "easeOut" }}
              />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 pb-4 space-y-3">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : habits.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center py-16 space-y-3 text-center"
            >
              <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center text-2xl">
                ✨
              </div>
              <p className="text-muted-foreground text-sm max-w-[200px]">
                Add your first micro-habit. Small steps, big results.
              </p>
            </motion.div>
          ) : (
            <AnimatePresence mode="popLayout">
              {habits.map((habit, index) => {
                const done = completedToday.has(habit.id);
                return (
                  <motion.div
                    key={habit.id}
                    layout
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20, height: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className={`flex items-center gap-4 p-4 rounded-3xl border bg-card transition-all ${
                      done ? "border-green-200 dark:border-green-800/50" : "border-border"
                    }`}
                  >
                    <button
                      onClick={() => handleToggle(habit.id)}
                      className={`w-10 h-10 rounded-full border-2 flex items-center justify-center transition-all shrink-0 ${
                        done
                          ? "bg-green-500 border-green-500"
                          : "border-border hover:border-primary"
                      }`}
                    >
                      {done && (
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ type: "spring", stiffness: 400, damping: 17 }}
                        >
                          <Check className="w-5 h-5 text-white" />
                        </motion.div>
                      )}
                    </button>
                    <span className={`flex-1 font-medium text-base ${done ? "line-through text-muted-foreground" : "text-foreground"}`}>
                      {habit.name}
                    </span>
                    <button
                      onClick={() => handleDelete(habit.id)}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-destructive transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          )}
        </div>

        <div className="px-6 pb-4 shrink-0 border-t border-border bg-background/80 backdrop-blur-sm pt-4">
          <div className="flex gap-2">
            <Input
              value={newHabit}
              onChange={(e) => setNewHabit(e.target.value)}
              placeholder="New micro-habit..."
              className="flex-1 rounded-2xl border-border bg-card"
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            />
            <Button
              size="icon"
              onClick={handleCreate}
              disabled={!newHabit.trim() || createHabit.isPending}
              className="w-11 h-11 rounded-2xl shrink-0"
            >
              {createHabit.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
            </Button>
          </div>
        </div>
      </div>
    </Layout>
  );
}
