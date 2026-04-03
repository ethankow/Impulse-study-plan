import { useState } from "react";
import {
  useGetDashboardSummary,
  useGetAiInsight,
  useGetMoodLogs,
} from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { motion } from "framer-motion";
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

const MOOD_SCORE: Record<string, number> = { tired: 1, stressed: 2, neutral: 3, okay: 4, motivated: 5 };

export default function Progress() {
  const [moodRange, setMoodRange] = useState<7 | 30>(7);

  const { data: summary, isLoading: summaryLoading } = useGetDashboardSummary();
  const { data: insight, isLoading: insightLoading } = useGetAiInsight();
  const { data: moodLogs30 = [] } = useGetMoodLogs({ days: 30 });

  const moodData = (moodRange === 7 ? moodLogs30.slice(-7) : moodLogs30).map((m) => ({
    date: format(parseISO(m.date), "MMM d"),
    score: MOOD_SCORE[m.mood] ?? 3,
    mood: m.mood,
  }));

  const taskData = (summary?.dailyTaskCounts ?? []).slice(-14).map((d) => ({
    date: format(parseISO(d.date), "MMM d"),
    completed: d.completed,
    total: d.total,
  }));

  const streak = summary?.currentStreak ?? 0;
  const totalCompleted = summary?.totalTasksCompleted ?? 0;
  const habitRate = summary?.habitCompletionRate ?? 0;
  const todayCompleted = summary?.tasksCompletedToday ?? 0;
  const todayTotal = summary?.totalTasksToday ?? 0;

  return (
    <Layout>
      <div className="flex-1 flex flex-col min-h-screen">
        {/* Header */}
        <div className="shrink-0 px-8 pt-8 pb-5 border-b border-border bg-background">
          <div className="max-w-5xl mx-auto">
            <h1 className="text-2xl font-semibold">Progress</h1>
            <p className="text-sm text-muted-foreground">Your study momentum at a glance</p>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-8 py-6">
          <div className="max-w-5xl mx-auto space-y-6">
            {summaryLoading ? (
              <div className="flex items-center justify-center py-32">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                {/* AI Insight */}
                {(insight || insightLoading) && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-primary/20 bg-primary/5 p-5">
                    <div className="flex items-center gap-2 text-primary mb-2">
                      <Sparkles className="w-4 h-4" />
                      <span className="text-xs font-semibold uppercase tracking-wide">AI Insight</span>
                    </div>
                    {insightLoading ? (
                      <div className="flex gap-1.5 items-center h-5">
                        {[0, 0.2, 0.4].map((d) => (
                          <motion.div key={d} className="w-1.5 h-1.5 rounded-full bg-primary/40" animate={{ scale: [1, 1.4, 1], opacity: [0.5, 1, 0.5] }} transition={{ duration: 1, repeat: Infinity, delay: d }} />
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-foreground leading-relaxed">{insight?.insight}</p>
                    )}
                  </motion.div>
                )}

                {/* Stats grid */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { icon: <Flame className="w-5 h-5 text-orange-500" />, label: "Streak", value: streak, sub: `day${streak !== 1 ? "s" : ""} in a row` },
                    { icon: <TrendingUp className="w-5 h-5 text-green-500" />, label: "Today", value: todayCompleted, sub: `of ${todayTotal} tasks done` },
                    { icon: null, label: "Total Completed", value: totalCompleted, sub: "tasks this month" },
                    { icon: null, label: "Habit Rate", value: `${habitRate}%`, sub: "completion rate", ring: habitRate },
                  ].map((stat, i) => (
                    <motion.div key={i} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.06 }} className="rounded-2xl border border-border bg-card p-5">
                      {stat.ring !== undefined ? (
                        <div className="flex items-center gap-4">
                          <div className="relative w-14 h-14 shrink-0">
                            <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                              <circle cx="18" cy="18" r="15.9" fill="none" stroke="currentColor" strokeWidth="3" className="text-muted/30" />
                              <circle cx="18" cy="18" r="15.9" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray={`${stat.ring} 100`} className="text-primary" strokeLinecap="round" />
                            </svg>
                            <span className="absolute inset-0 flex items-center justify-center text-xs font-bold">{stat.ring}%</span>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">{stat.label}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">{stat.sub}</p>
                          </div>
                        </div>
                      ) : (
                        <>
                          {stat.icon && <div className="mb-2">{stat.icon}</div>}
                          <p className="text-xs text-muted-foreground mb-1">{stat.label}</p>
                          <p className="text-3xl font-bold">{stat.value}</p>
                          <p className="text-xs text-muted-foreground mt-1">{stat.sub}</p>
                        </>
                      )}
                    </motion.div>
                  ))}
                </div>

                {/* Charts */}
                <div className="grid lg:grid-cols-2 gap-4">
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="rounded-2xl border border-border bg-card p-5">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-semibold">Mood Pattern</h3>
                      <div className="flex gap-1">
                        {([7, 30] as const).map((r) => (
                          <button key={r} onClick={() => setMoodRange(r)} className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${moodRange === r ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>{r}d</button>
                        ))}
                      </div>
                    </div>
                    {moodData.length > 0 ? (
                      <ResponsiveContainer width="100%" height={180}>
                        <AreaChart data={moodData} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
                          <defs>
                            <linearGradient id="moodGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                              <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                          <YAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                          <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "12px", fontSize: "12px" }} formatter={(val: any, _: any, p: any) => [p.payload.mood, "Mood"]} />
                          <Area type="monotone" dataKey="score" stroke="hsl(var(--primary))" fill="url(#moodGrad)" strokeWidth={2} dot={{ fill: "hsl(var(--primary))", r: 3 }} />
                        </AreaChart>
                      </ResponsiveContainer>
                    ) : (
                      <p className="text-sm text-muted-foreground text-center py-12">Log your mood daily to see patterns.</p>
                    )}
                  </motion.div>

                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="rounded-2xl border border-border bg-card p-5">
                    <h3 className="font-semibold mb-4">Daily Consistency</h3>
                    {taskData.length > 0 ? (
                      <ResponsiveContainer width="100%" height={180}>
                        <BarChart data={taskData} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                          <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                          <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "12px", fontSize: "12px" }} />
                          <Bar dataKey="completed" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} name="Completed" />
                          <Bar dataKey="total" fill="hsl(var(--muted))" radius={[4, 4, 0, 0]} name="Total" opacity={0.4} />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <p className="text-sm text-muted-foreground text-center py-12">Complete tasks to see consistency trends.</p>
                    )}
                  </motion.div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
