import { useState } from "react";
import {
  useGetDashboardSummary,
  useGetAiInsight,
  useGetMoodLogs,
} from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Loader2, Flame, Sparkles, TrendingUp } from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { format, parseISO } from "date-fns";

const MOOD_SCORE: Record<string, number> = {
  tired: 1,
  stressed: 2,
  neutral: 3,
  okay: 4,
  motivated: 5,
};

const MOOD_COLORS: Record<string, string> = {
  tired: "#93c5fd",
  stressed: "#fdba74",
  neutral: "#9ca3af",
  okay: "#86efac",
  motivated: "#c084fc",
};

export default function Progress() {
  const [moodRange, setMoodRange] = useState<7 | 30>(7);

  const { data: summary, isLoading: summaryLoading } = useGetDashboardSummary();
  const { data: insight, isLoading: insightLoading } = useGetAiInsight();
  const { data: moodLogs30 = [] } = useGetMoodLogs({ days: 30 });

  const moodData = (moodRange === 7 ? moodLogs30.slice(-7) : moodLogs30).map((m) => ({
    date: format(parseISO(m.date), "MMM d"),
    score: MOOD_SCORE[m.mood] ?? 3,
    mood: m.mood,
    color: MOOD_COLORS[m.mood] ?? "#9ca3af",
  }));

  const taskData = (summary?.dailyTaskCounts ?? []).slice(-14).map((d) => ({
    date: format(parseISO(d.date), "MMM d"),
    completed: d.completed,
    total: d.total,
  }));

  if (summaryLoading) {
    return (
      <Layout>
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      </Layout>
    );
  }

  const streak = summary?.currentStreak ?? 0;
  const totalCompleted = summary?.totalTasksCompleted ?? 0;
  const habitRate = summary?.habitCompletionRate ?? 0;
  const todayCompleted = summary?.tasksCompletedToday ?? 0;
  const todayTotal = summary?.totalTasksToday ?? 0;

  return (
    <Layout>
      <div className="flex-1 overflow-y-auto">
        <div className="px-6 pt-8 pb-4">
          <h1 className="text-2xl font-semibold text-foreground">Progress</h1>
          <p className="text-sm text-muted-foreground">Your study momentum</p>
        </div>

        <div className="px-6 space-y-5 pb-6">
          {(insight || insightLoading) && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-3xl border border-primary/20 bg-primary/5 p-4 space-y-2"
            >
              <div className="flex items-center gap-2 text-primary">
                <Sparkles className="w-4 h-4" />
                <span className="text-xs font-medium uppercase tracking-wide">AI Insight</span>
              </div>
              {insightLoading ? (
                <div className="flex gap-1.5 items-center h-5">
                  {[0, 0.2, 0.4].map((delay) => (
                    <motion.div
                      key={delay}
                      className="w-1.5 h-1.5 rounded-full bg-primary/40"
                      animate={{ scale: [1, 1.4, 1], opacity: [0.5, 1, 0.5] }}
                      transition={{ duration: 1, repeat: Infinity, delay }}
                    />
                  ))}
                </div>
              ) : (
                <p className="text-sm text-foreground leading-relaxed">{insight?.insight}</p>
              )}
            </motion.div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.1 }}
              className="rounded-3xl border border-border bg-card p-4 space-y-1"
            >
              <div className="flex items-center gap-1.5 text-orange-500">
                <Flame className="w-5 h-5" />
                <span className="text-xs font-medium text-muted-foreground">Streak</span>
              </div>
              <p className="text-4xl font-bold text-foreground">{streak}</p>
              <p className="text-xs text-muted-foreground">day{streak !== 1 ? "s" : ""} in a row</p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.15 }}
              className="rounded-3xl border border-border bg-card p-4 space-y-1"
            >
              <div className="flex items-center gap-1.5">
                <TrendingUp className="w-5 h-5 text-green-500" />
                <span className="text-xs font-medium text-muted-foreground">Today</span>
              </div>
              <p className="text-4xl font-bold text-foreground">{todayCompleted}</p>
              <p className="text-xs text-muted-foreground">of {todayTotal} tasks done</p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2 }}
              className="rounded-3xl border border-border bg-card p-4 space-y-1"
            >
              <span className="text-xs font-medium text-muted-foreground">Total Completed</span>
              <p className="text-4xl font-bold text-foreground">{totalCompleted}</p>
              <p className="text-xs text-muted-foreground">tasks this month</p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.25 }}
              className="rounded-3xl border border-border bg-card p-4 space-y-2"
            >
              <span className="text-xs font-medium text-muted-foreground">Habit Rate</span>
              <div className="relative w-16 h-16">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                  <circle cx="18" cy="18" r="15.9" fill="none" stroke="currentColor" strokeWidth="3" className="text-muted/30" />
                  <circle
                    cx="18"
                    cy="18"
                    r="15.9"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeDasharray={`${habitRate} 100`}
                    className="text-primary"
                    strokeLinecap="round"
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-foreground">{habitRate}%</span>
              </div>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="rounded-3xl border border-border bg-card p-4 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-medium text-foreground">Mood Pattern</h3>
              <div className="flex gap-1">
                {([7, 30] as const).map((range) => (
                  <button
                    key={range}
                    onClick={() => setMoodRange(range)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                      moodRange === range
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {range}d
                  </button>
                ))}
              </div>
            </div>
            {moodData.length > 0 ? (
              <ResponsiveContainer width="100%" height={140}>
                <AreaChart data={moodData} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
                  <defs>
                    <linearGradient id="moodGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip
                    contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "12px", fontSize: "12px" }}
                    formatter={(val: any, _name: any, props: any) => [props.payload.mood, "Mood"]}
                  />
                  <Area type="monotone" dataKey="score" stroke="hsl(var(--primary))" fill="url(#moodGradient)" strokeWidth={2} dot={{ fill: "hsl(var(--primary))", r: 3 }} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-8">Log your mood daily to see patterns.</p>
            )}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
            className="rounded-3xl border border-border bg-card p-4 space-y-4"
          >
            <h3 className="font-medium text-foreground">Daily Consistency</h3>
            {taskData.length > 0 ? (
              <ResponsiveContainer width="100%" height={140}>
                <BarChart data={taskData} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip
                    contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "12px", fontSize: "12px" }}
                  />
                  <Bar dataKey="completed" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} name="Completed" />
                  <Bar dataKey="total" fill="hsl(var(--muted))" radius={[4, 4, 0, 0]} name="Total" opacity={0.4} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-8">Complete tasks to track consistency.</p>
            )}
          </motion.div>
        </div>
      </div>
    </Layout>
  );
}
