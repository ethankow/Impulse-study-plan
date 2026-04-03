import { useState } from "react";
import {
  useGetDashboardSummary,
  useGetAiInsight,
  useGetMoodLogs,
} from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { motion } from "framer-motion";
import { Loader2, Flame, Sparkles, TrendingUp, Quote } from "lucide-react";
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

const QUOTES = [
  { text: "you didn't come this far to only come this far.", author: "unknown", vibe: "🔥" },
  { text: "main character energy only. you got this.", author: "the universe", vibe: "✨" },
  { text: "ur literally built different. keep going.", author: "your future self", vibe: "💪" },
  { text: "progress, not perfection. no cap.", author: "wise person", vibe: "🌱" },
  { text: "the grind doesn't lie. bet on yourself.", author: "hustle culture (but real)", vibe: "💯" },
  { text: "one day you'll look back and be shook by how far you've come.", author: "time", vibe: "🚀" },
  { text: "rest is not quitting. rest is loading.", author: "your brain", vibe: "💤" },
  { text: "hard days are just plot twists. the story isn't over.", author: "narrative arc", vibe: "📖" },
  { text: "low key, every study session is you investing in your future self.", author: "compound interest", vibe: "📈" },
  { text: "don't compare your chapter 1 to someone else's chapter 20.", author: "literally everyone needs this", vibe: "🎯" },
  { text: "you're not behind. you're exactly where you need to be.", author: "the timeline", vibe: "⏳" },
  { text: "crying in the library is still studying. resilience unlocked.", author: "every student ever", vibe: "😭📚" },
];

function getQuoteOfTheDay() {
  const day = new Date().getDate() + new Date().getMonth() * 31;
  return QUOTES[day % QUOTES.length];
}

export default function Progress() {
  const [moodRange, setMoodRange] = useState<7 | 30>(7);
  const quote = getQuoteOfTheDay();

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

            {/* Quote of the day */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="relative overflow-hidden rounded-2xl p-6 bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-600 text-white"
            >
              <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-32 translate-x-32" />
              <div className="absolute bottom-0 left-0 w-48 h-48 bg-white/5 rounded-full translate-y-24 -translate-x-12" />
              <div className="relative z-10">
                <div className="flex items-center gap-2 mb-3">
                  <Quote className="w-4 h-4 text-white/60" />
                  <span className="text-xs font-semibold uppercase tracking-widest text-white/60">vibe of the day</span>
                  <span className="ml-auto text-lg">{quote.vibe}</span>
                </div>
                <p className="text-xl font-medium leading-relaxed mb-3">"{quote.text}"</p>
                <p className="text-sm text-white/60">— {quote.author}</p>
              </div>
            </motion.div>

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

                {/* More quotes */}
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="rounded-2xl border border-border bg-card p-6">
                  <div className="flex items-center gap-2 mb-4">
                    <Sparkles className="w-4 h-4 text-primary" />
                    <h3 className="font-semibold">Keep going — for real</h3>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {QUOTES.slice(0, 4).filter((q) => q.text !== quote.text).slice(0, 3).map((q, i) => (
                      <div key={i} className="p-4 rounded-xl bg-muted/40 border border-border">
                        <p className="text-sm font-medium mb-1.5 leading-relaxed">"{q.text}" {q.vibe}</p>
                        <p className="text-xs text-muted-foreground">— {q.author}</p>
                      </div>
                    ))}
                    <div className="p-4 rounded-xl bg-gradient-to-br from-violet-500/10 to-indigo-500/10 border border-violet-200/50 dark:border-violet-800/50 flex flex-col justify-center items-center text-center gap-2">
                      <span className="text-2xl">🏆</span>
                      <p className="text-sm font-medium text-violet-700 dark:text-violet-300">you're literally doing amazing</p>
                      <p className="text-xs text-violet-600/70 dark:text-violet-400/70">no fr tho. keep it up.</p>
                    </div>
                  </div>
                </motion.div>
              </>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
