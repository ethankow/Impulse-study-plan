import { useState } from "react";
import {
  useGetDashboardSummary,
  useGetAiInsight,
  useGetMoodLogs,
} from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { motion } from "framer-motion";
import {
  Loader2, Flame, Sparkles, TrendingUp, CheckCircle2, Activity, Lock, Quote
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid,
} from "recharts";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";

const MOOD_SCORE: Record<string, number> = { tired: 1, stressed: 2, neutral: 3, okay: 4, motivated: 5 };

const LEVELS = [
  { name: "Novice",      min: 0,   max: 9,   roman: "I" },
  { name: "Scholar",     min: 10,  max: 24,  roman: "II" },
  { name: "Focused",     min: 25,  max: 49,  roman: "III" },
  { name: "Relentless",  min: 50,  max: 99,  roman: "IV" },
  { name: "Mastered",    min: 100, max: 9999, roman: "V" },
];

function getLevel(total: number) {
  const lvl = LEVELS.findIndex((l) => total >= l.min && total <= l.max);
  const current = LEVELS[lvl] ?? LEVELS[0];
  const next = LEVELS[lvl + 1];
  const pct = next
    ? Math.round(((total - current.min) / (next.min - current.min)) * 100)
    : 100;
  return { current, next, pct, lvlIndex: lvl };
}

const QUOTES = [
  { text: "Progress is the sum of days you chose to show up.", author: "The Long View" },
  { text: "Discipline is choosing your future self over your present comfort.", author: "Anonymous" },
  { text: "Every hard session is a deposit into your future.", author: "Compound Learning" },
  { text: "You are not behind. You are exactly where your effort has taken you.", author: "The Timeline" },
  { text: "Rest is not retreat. It is how you prepare for the next advance.", author: "Strategy" },
];

function getQuoteOfTheDay() {
  const day = new Date().getDate() + new Date().getMonth() * 31;
  return QUOTES[day % QUOTES.length];
}

interface BadgeDef {
  id: string;
  name: string;
  description: string;
  condition: string;
  check: (data: { streak: number; total: number; habitRate: number; todayDone: number; todayTotal: number }) => boolean;
  color: string;
  symbol: string;
}

const BADGES: BadgeDef[] = [
  {
    id: "first-light",
    name: "First Light",
    description: "Completed your very first task",
    condition: "Complete 1 task",
    check: ({ total }) => total >= 1,
    color: "hsl(10 57% 72%)",
    symbol: "✦",
  },
  {
    id: "seven-strong",
    name: "Seven Strong",
    description: "Maintained a 7-day study streak",
    condition: "Reach a 7-day streak",
    check: ({ streak }) => streak >= 7,
    color: "hsl(38 55% 62%)",
    symbol: "7",
  },
  {
    id: "deep-focus",
    name: "Deep Focus",
    description: "Completed all tasks in a single day",
    condition: "Finish all tasks today",
    check: ({ todayDone, todayTotal }) => todayTotal > 0 && todayDone >= todayTotal,
    color: "hsl(156 25% 48%)",
    symbol: "◉",
  },
  {
    id: "unshakeable",
    name: "Unshakeable",
    description: "Held a 14-day study streak",
    condition: "Reach a 14-day streak",
    check: ({ streak }) => streak >= 14,
    color: "hsl(195 35% 52%)",
    symbol: "◆",
  },
  {
    id: "the-long-game",
    name: "The Long Game",
    description: "Completed 30 or more tasks total",
    condition: "Complete 30 tasks",
    check: ({ total }) => total >= 30,
    color: "hsl(280 20% 58%)",
    symbol: "∞",
  },
  {
    id: "habit-keeper",
    name: "Habit Keeper",
    description: "Maintained habits at 80%+ completion",
    condition: "80%+ habit completion rate",
    check: ({ habitRate }) => habitRate >= 80,
    color: "hsl(10 57% 72%)",
    symbol: "⊕",
  },
];

function BadgeShape({
  badge,
  unlocked,
  tooltip,
}: {
  badge: BadgeDef;
  unlocked: boolean;
  tooltip: string;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <div className="relative flex flex-col items-center gap-2" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      {/* Hexagon badge */}
      <div
        className={cn(
          "relative w-16 h-16 transition-all duration-300",
          unlocked ? "opacity-100" : "opacity-35 grayscale"
        )}
        style={{ transform: hovered && unlocked ? "scale(1.08)" : "scale(1)" }}
      >
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <polygon
            points="32,4 58,18 58,46 32,60 6,46 6,18"
            fill={unlocked ? badge.color : "hsl(var(--muted))"}
            stroke={unlocked ? badge.color : "hsl(var(--border))"}
            strokeWidth="1.5"
            opacity={unlocked ? 1 : 0.6}
          />
          {unlocked && (
            <polygon
              points="32,4 58,18 58,46 32,60 6,46 6,18"
              fill="none"
              stroke="white"
              strokeWidth="1"
              opacity={0.2}
            />
          )}
          {!unlocked && (
            <text x="32" y="36" textAnchor="middle" fontSize="16" fill="hsl(var(--muted-foreground))" fontFamily="Inter">
              🔒
            </text>
          )}
          {unlocked && (
            <text x="32" y="38" textAnchor="middle" fontSize="20" fill="white" fontFamily="Inter" fontWeight="600">
              {badge.symbol}
            </text>
          )}
        </svg>
        {unlocked && (
          <div
            className="absolute inset-0 rounded-full blur-xl opacity-30 pointer-events-none"
            style={{ background: badge.color }}
          />
        )}
      </div>
      <span className={cn(
        "text-[11px] font-medium text-center leading-tight tracking-wide",
        unlocked ? "text-foreground" : "text-muted-foreground"
      )}>
        {badge.name}
      </span>

      {/* Tooltip */}
      {hovered && (
        <motion.div
          initial={{ opacity: 0, y: 6, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="absolute bottom-[calc(100%+8px)] left-1/2 -translate-x-1/2 z-50 w-44 rounded-lg border border-border bg-card shadow-lg p-3 text-center pointer-events-none"
        >
          <p className="text-xs font-medium text-foreground mb-1">{badge.name}</p>
          <p className="text-[11px] text-muted-foreground leading-snug">
            {unlocked ? badge.description : `Unlock: ${badge.condition}`}
          </p>
        </motion.div>
      )}
    </div>
  );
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

  const consistencyScore = Math.round(
    (habitRate * 0.4) +
    (Math.min(streak, 30) / 30 * 100 * 0.35) +
    (todayTotal > 0 ? (todayCompleted / todayTotal) * 100 * 0.25 : 0)
  );

  const { current: lvl, next: nextLvl, pct: xpPct, lvlIndex } = getLevel(totalCompleted);

  const badgeData = { streak, total: totalCompleted, habitRate, todayDone: todayCompleted, todayTotal };

  return (
    <Layout>
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-8 pt-8 pb-5 border-b border-border bg-background">
          <div className="max-w-5xl mx-auto">
            <p className="editorial-label">Your journey</p>
            <h1 className="text-3xl mt-1">Progress</h1>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-8 py-6">
          <div className="max-w-5xl mx-auto space-y-6">

            {/* ── Level & XP Bar ─────────────────────────────────────── */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl border border-border bg-card px-6 py-5"
            >
              <div className="flex items-end justify-between mb-3">
                <div>
                  <p className="editorial-label mb-1">Level {lvlIndex + 1}</p>
                  <h2 className="text-2xl">{lvl.name}</h2>
                </div>
                {nextLvl && (
                  <p className="text-xs text-muted-foreground pb-1">
                    Next: <span className="text-foreground font-medium">{nextLvl.name}</span>
                    {" "}· {nextLvl.min - totalCompleted} tasks away
                  </p>
                )}
              </div>
              {/* Thin elegant XP bar */}
              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                <motion.div
                  className="h-full rounded-full bg-primary"
                  initial={{ width: 0 }}
                  animate={{ width: `${xpPct}%` }}
                  transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-muted-foreground mt-1.5">
                <span>{totalCompleted} tasks completed</span>
                <span>{xpPct}%</span>
              </div>
            </motion.div>

            {summaryLoading ? (
              <div className="flex items-center justify-center py-24">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                {/* ── Stats Row ──────────────────────────────────────── */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    {
                      label: "Current Streak",
                      value: streak,
                      sub: `day${streak !== 1 ? "s" : ""} in a row`,
                      icon: <Flame className="w-4 h-4 text-primary" />,
                      accent: streak >= 7,
                    },
                    {
                      label: "Total Completed",
                      value: totalCompleted,
                      sub: "tasks all time",
                      icon: <CheckCircle2 className="w-4 h-4 text-[hsl(156_25%_48%)]" />,
                      accent: false,
                    },
                    {
                      label: "Habit Rate",
                      value: `${habitRate}%`,
                      sub: "completion rate",
                      icon: <Activity className="w-4 h-4 text-[hsl(195_35%_52%)]" />,
                      accent: false,
                    },
                    {
                      label: "Consistency",
                      value: `${consistencyScore}`,
                      sub: "out of 100",
                      icon: <TrendingUp className="w-4 h-4 text-[hsl(38_55%_60%)]" />,
                      accent: false,
                    },
                  ].map((stat, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.07 }}
                      className={cn(
                        "rounded-2xl border bg-card p-6 hover-lift",
                        stat.accent ? "border-primary/25" : "border-border"
                      )}
                    >
                      <div className="flex items-center gap-2 mb-3">
                        {stat.icon}
                        <p className="editorial-label">{stat.label}</p>
                      </div>
                      <p className="font-serif text-5xl text-foreground leading-none mb-2">{stat.value}</p>
                      <p className="text-xs text-muted-foreground">{stat.sub}</p>
                    </motion.div>
                  ))}
                </div>

                {/* ── AI Insight ─────────────────────────────────────── */}
                {(insight || insightLoading) && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-2xl border border-primary/20 bg-primary/5 p-5"
                  >
                    <div className="flex items-center gap-2 text-primary mb-2">
                      <Sparkles className="w-4 h-4" />
                      <span className="editorial-label" style={{ color: "hsl(var(--primary))" }}>AI Insight</span>
                    </div>
                    {insightLoading ? (
                      <div className="flex gap-1.5 items-center h-5">
                        {[0, 0.2, 0.4].map((d) => (
                          <motion.div key={d} className="w-1.5 h-1.5 rounded-full bg-primary/40"
                            animate={{ scale: [1, 1.4, 1], opacity: [0.5, 1, 0.5] }}
                            transition={{ duration: 1, repeat: Infinity, delay: d }} />
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-foreground leading-relaxed">{insight?.insight}</p>
                    )}
                  </motion.div>
                )}

                {/* ── Charts: Mood + Consistency ─────────────────────── */}
                <div className="grid lg:grid-cols-2 gap-4">
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    className="rounded-2xl border border-border bg-card p-6"
                  >
                    <div className="flex items-center justify-between mb-5">
                      <div>
                        <p className="editorial-label mb-1">Mood Trend</p>
                        <h3 className="text-lg text-foreground font-sans font-medium">How you've been feeling</h3>
                      </div>
                      <div className="flex gap-1 border border-border rounded-lg p-0.5">
                        {([7, 30] as const).map((r) => (
                          <button
                            key={r}
                            onClick={() => setMoodRange(r)}
                            className={cn(
                              "px-2.5 py-1 rounded-md text-xs font-medium transition-colors",
                              moodRange === r
                                ? "bg-primary text-primary-foreground"
                                : "text-muted-foreground hover:text-foreground"
                            )}
                          >
                            {r}d
                          </button>
                        ))}
                      </div>
                    </div>
                    {moodData.length > 0 ? (
                      <ResponsiveContainer width="100%" height={180}>
                        <AreaChart data={moodData} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
                          <defs>
                            <linearGradient id="moodGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.25} />
                              <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                          <YAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                          <Tooltip
                            contentStyle={{
                              background: "hsl(var(--card))",
                              border: "1px solid hsl(var(--border))",
                              borderRadius: "12px",
                              fontSize: "12px",
                            }}
                            formatter={(val: any, _: any, p: any) => [p.payload.mood, "Mood"]}
                          />
                          <Area
                            type="monotone"
                            dataKey="score"
                            stroke="hsl(var(--primary))"
                            fill="url(#moodGrad)"
                            strokeWidth={2}
                            dot={{ fill: "hsl(var(--primary))", r: 3 }}
                            activeDot={{ r: 5 }}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    ) : (
                      <p className="text-sm text-muted-foreground text-center py-14">Log your mood daily to see patterns.</p>
                    )}
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.25 }}
                    className="rounded-2xl border border-border bg-card p-6"
                  >
                    <div className="mb-5">
                      <p className="editorial-label mb-1">Study Consistency</p>
                      <h3 className="text-lg text-foreground font-sans font-medium">Tasks per day (14d)</h3>
                    </div>
                    {taskData.length > 0 ? (
                      <ResponsiveContainer width="100%" height={180}>
                        <BarChart data={taskData} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                          <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                          <Tooltip
                            contentStyle={{
                              background: "hsl(var(--card))",
                              border: "1px solid hsl(var(--border))",
                              borderRadius: "12px",
                              fontSize: "12px",
                            }}
                          />
                          <Bar dataKey="total" fill="hsl(var(--muted))" radius={[4, 4, 0, 0]} name="Total" />
                          <Bar dataKey="completed" fill="hsl(156 25% 48%)" radius={[4, 4, 0, 0]} name="Completed" />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <p className="text-sm text-muted-foreground text-center py-14">Complete tasks to see consistency trends.</p>
                    )}
                  </motion.div>
                </div>

                {/* ── Achievement Badges ─────────────────────────────── */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                  className="rounded-2xl border border-border bg-card p-6"
                >
                  <div className="mb-6">
                    <p className="editorial-label mb-1">Achievements</p>
                    <h3 className="text-lg text-foreground font-sans font-medium">
                      {BADGES.filter((b) => b.check(badgeData)).length} of {BADGES.length} unlocked
                    </h3>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-6">
                    {BADGES.map((badge) => {
                      const unlocked = badge.check(badgeData);
                      return (
                        <BadgeShape
                          key={badge.id}
                          badge={badge}
                          unlocked={unlocked}
                          tooltip={unlocked ? badge.description : badge.condition}
                        />
                      );
                    })}
                  </div>
                </motion.div>

                {/* ── Editorial Quote ─────────────────────────────────── */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.35 }}
                  className="rounded-2xl border border-border bg-card p-6"
                >
                  <Quote className="w-4 h-4 text-primary mb-4 opacity-60" />
                  <p className="font-serif text-xl text-foreground leading-relaxed mb-3">
                    "{quote.text}"
                  </p>
                  <p className="editorial-label">— {quote.author}</p>
                </motion.div>
              </>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
