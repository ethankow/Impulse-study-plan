import { useState, useRef, useEffect } from "react";
import {
  useGetDashboardSummary,
  useGetAiInsight,
  useGetMoodLogs,
} from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Flame, TrendingUp, CheckCircle2, Activity, Sparkles } from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid,
} from "recharts";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";

const TEAL = "#00c9a7";
const AMBER = "#f5a623";
const MOOD_SCORE: Record<string, number> = { tired: 1, stressed: 2, neutral: 3, okay: 4, motivated: 5 };

const LEVELS = [
  { name: "Novice",     min: 0,   max: 9 },
  { name: "Scholar",    min: 10,  max: 24 },
  { name: "Focused",    min: 25,  max: 49 },
  { name: "Relentless", min: 50,  max: 99 },
  { name: "Mastered",   min: 100, max: 9999 },
];

function getLevel(total: number) {
  const idx = LEVELS.findIndex((l) => total >= l.min && total <= l.max);
  const i = idx === -1 ? LEVELS.length - 1 : idx;
  const current = LEVELS[i];
  const next = LEVELS[i + 1];
  const pct = next ? Math.round(((total - current.min) / (next.min - current.min)) * 100) : 100;
  return { current, next, pct, idx: i };
}

interface BadgeDef {
  id: string;
  name: string;
  desc: string;
  condition: string;
  check: (d: { streak: number; total: number; habitRate: number; todayDone: number; todayTotal: number }) => boolean;
  type: "teal" | "amber";
  symbol: string;
}

const BADGES: BadgeDef[] = [
  { id: "first-light", name: "First Light", desc: "Completed your first task", condition: "Complete 1 task", check: ({ total }) => total >= 1, type: "teal", symbol: "✦" },
  { id: "seven-strong", name: "Seven Strong", desc: "7-day study streak", condition: "Reach a 7-day streak", check: ({ streak }) => streak >= 7, type: "amber", symbol: "7" },
  { id: "deep-focus", name: "Deep Focus", desc: "Finished all tasks in one day", condition: "Complete all tasks in a day", check: ({ todayDone, todayTotal }) => todayTotal > 0 && todayDone >= todayTotal, type: "teal", symbol: "◉" },
  { id: "unshakeable", name: "Unshakeable", desc: "14-day study streak", condition: "Reach a 14-day streak", check: ({ streak }) => streak >= 14, type: "teal", symbol: "◆" },
  { id: "long-game", name: "The Long Game", desc: "30+ tasks completed", condition: "Complete 30 tasks", check: ({ total }) => total >= 30, type: "amber", symbol: "∞" },
  { id: "night-owl", name: "Night Owl", desc: "Habit rate above 80%", condition: "80%+ habit completion rate", check: ({ habitRate }) => habitRate >= 80, type: "teal", symbol: "⊕" },
  { id: "momentum", name: "Momentum", desc: "50+ tasks — relentless", condition: "Complete 50 tasks", check: ({ total }) => total >= 50, type: "amber", symbol: "↑" },
];

function GlowBadge({ badge, unlocked }: { badge: BadgeDef; unlocked: boolean }) {
  const [hovered, setHovered] = useState(false);
  const color = badge.type === "teal" ? TEAL : AMBER;

  return (
    <div
      className="relative flex flex-col items-center gap-2 cursor-default"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <motion.div
        className="relative w-[68px] h-[68px]"
        animate={unlocked && hovered ? { scale: 1.1 } : { scale: 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 20 }}
      >
        <svg viewBox="0 0 68 68" className="w-full h-full">
          <defs>
            {unlocked && (
              <radialGradient id={`badge-glow-${badge.id}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={color} stopOpacity={0.5} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </radialGradient>
            )}
            <linearGradient id={`badge-fill-${badge.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={unlocked ? color : "#2a2a3a"} stopOpacity={unlocked ? 0.95 : 1} />
              <stop offset="100%" stopColor={unlocked ? (badge.type === "teal" ? "#00857a" : "#c07c10") : "#1a1a2a"} stopOpacity={1} />
            </linearGradient>
          </defs>

          {/* Hex background */}
          <polygon
            points="34,4 62,19 62,49 34,64 6,49 6,19"
            fill={`url(#badge-fill-${badge.id})`}
            stroke={unlocked ? color : "#2a2a3a"}
            strokeWidth="1.5"
            opacity={unlocked ? 1 : 0.4}
          />

          {/* Inner lighter hex ring */}
          {unlocked && (
            <polygon
              points="34,10 56,22 56,46 34,58 12,46 12,22"
              fill="none"
              stroke="white"
              strokeWidth="0.75"
              opacity={0.2}
            />
          )}

          {/* Glow blob behind (unlocked only) */}
          {unlocked && hovered && (
            <circle cx="34" cy="34" r="30" fill={`url(#badge-glow-${badge.id})`} />
          )}

          {/* Symbol */}
          <text
            x="34" y="40"
            textAnchor="middle"
            fontSize={unlocked ? "20" : "16"}
            fill={unlocked ? "white" : "#444466"}
            fontFamily="Inter, sans-serif"
            fontWeight="700"
            opacity={unlocked ? 1 : 0.4}
          >
            {unlocked ? badge.symbol : "🔒"}
          </text>
        </svg>

        {/* Outer glow ring on hover */}
        {unlocked && hovered && (
          <div
            className="absolute inset-0 rounded-full pointer-events-none"
            style={{
              boxShadow: `0 0 24px ${color}60`,
              borderRadius: "50%",
            }}
          />
        )}
      </motion.div>

      <span
        className="text-[11px] font-medium text-center leading-tight"
        style={{ color: unlocked ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))", opacity: unlocked ? 1 : 0.5 }}
      >
        {badge.name}
      </span>

      {/* Tooltip */}
      <AnimatePresence>
        {hovered && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.92 }}
            transition={{ duration: 0.15 }}
            className="absolute bottom-[calc(100%+10px)] left-1/2 -translate-x-1/2 z-50 w-44 rounded-xl p-3 text-center pointer-events-none"
            style={{
              background: "hsl(var(--card))",
              border: `1px solid ${unlocked ? color : "hsl(var(--border))"}`,
              boxShadow: unlocked ? `0 0 16px ${color}30` : "none",
            }}
          >
            <p className="text-xs font-semibold mb-1" style={{ color: unlocked ? color : "hsl(var(--foreground))" }}>{badge.name}</p>
            <p className="text-[11px] leading-snug" style={{ color: "hsl(var(--muted-foreground))" }}>
              {unlocked ? badge.desc : `Unlock: ${badge.condition}`}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function XpBar({ pct, lvlIdx }: { pct: number; lvlIdx: number }) {
  const [animated, setAnimated] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setAnimated(true), 200);
    return () => clearTimeout(t);
  }, []);

  return (
    <div
      className="relative h-2 rounded-full overflow-hidden"
      style={{ background: "hsl(var(--muted))" }}
    >
      <motion.div
        className="absolute left-0 top-0 h-full rounded-full xp-shimmer"
        style={{ background: `linear-gradient(90deg, ${TEAL}, #00e5c4)`, boxShadow: `0 0 12px ${TEAL}80` }}
        initial={{ width: 0 }}
        animate={{ width: animated ? `${pct}%` : 0 }}
        transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
      />
    </div>
  );
}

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
  const consistencyScore = Math.round((habitRate * 0.4) + (Math.min(streak, 30) / 30 * 100 * 0.35) + (todayTotal > 0 ? (todayCompleted / todayTotal) * 100 * 0.25 : 0));

  const { current: lvl, next: nextLvl, pct: xpPct, idx: lvlIdx } = getLevel(totalCompleted);
  const badgeData = { streak, total: totalCompleted, habitRate, todayDone: todayCompleted, todayTotal };

  const tooltipStyle = {
    background: "hsl(var(--card))",
    border: `1px solid ${TEAL}50`,
    borderRadius: "12px",
    fontSize: "12px",
    color: "hsl(var(--foreground))",
    boxShadow: `0 0 16px ${TEAL}20`,
  };

  return (
    <Layout>
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-8 pt-8 pb-6 border-b border-border bg-background/80 backdrop-blur-sm">
          <div className="max-w-5xl mx-auto">
            <p className="editorial-label mb-1">Your journey</p>
            <h1 className="text-3xl" style={{ color: "hsl(var(--foreground))" }}>Progress</h1>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-8 py-6">
          <div className="max-w-5xl mx-auto space-y-5">

            {/* ── AI Insight — magazine callout ─────────────────────── */}
            {(insight || insightLoading) && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl p-6 relative overflow-hidden"
                style={{
                  background: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderLeft: `3px solid ${TEAL}`,
                  boxShadow: `inset 4px 0 24px rgba(0,201,167,0.06)`,
                }}
              >
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="w-4 h-4" style={{ color: TEAL }} />
                  <span className="editorial-label" style={{ color: TEAL }}>AI Insight</span>
                </div>
                {insightLoading ? (
                  <div className="flex gap-1.5 items-center h-6">
                    {[0, 0.2, 0.4].map((d) => (
                      <motion.div key={d} className="w-1.5 h-1.5 rounded-full"
                        style={{ background: TEAL }}
                        animate={{ scale: [1, 1.5, 1], opacity: [0.4, 1, 0.4] }}
                        transition={{ duration: 1, repeat: Infinity, delay: d }} />
                    ))}
                  </div>
                ) : (
                  <p className="font-serif text-xl italic leading-relaxed" style={{ color: "hsl(var(--foreground))" }}>
                    "{insight?.insight}"
                  </p>
                )}
              </motion.div>
            )}

            {/* ── Level & XP Bar ─────────────────────────────────────── */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
              className="rounded-2xl px-7 py-6"
              style={{
                background: "hsl(var(--card))",
                border: "1px solid hsl(var(--border))",
                boxShadow: `0 0 40px rgba(0,201,167,0.06)`,
              }}
            >
              <div className="flex items-end justify-between mb-4">
                <div>
                  <p className="editorial-label mb-1">Level {lvlIdx + 1}</p>
                  <h2
                    className="text-4xl font-serif"
                    style={{
                      color: TEAL,
                      textShadow: `0 0 24px rgba(0,201,167,0.5)`,
                    }}
                  >
                    {lvl.name}
                  </h2>
                </div>
                {nextLvl && (
                  <p className="text-xs pb-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                    Next: <span style={{ color: "hsl(var(--foreground))", fontWeight: 500 }}>{nextLvl.name}</span>
                    {" "}· {nextLvl.min - totalCompleted} tasks away
                  </p>
                )}
              </div>
              <XpBar pct={xpPct} lvlIdx={lvlIdx} />
              <div className="flex justify-between text-[11px] mt-2" style={{ color: "hsl(var(--muted-foreground))" }}>
                <span>{totalCompleted} tasks completed</span>
                <span style={{ color: TEAL }}>{xpPct}%</span>
              </div>
            </motion.div>

            {summaryLoading ? (
              <div className="flex items-center justify-center py-24">
                <Loader2 className="w-6 h-6 animate-spin" style={{ color: TEAL }} />
              </div>
            ) : (
              <>
                {/* ── Stats Row ──────────────────────────────────────── */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { label: "Current Streak", value: streak, sub: `day${streak !== 1 ? "s" : ""} in a row`, color: AMBER, glow: "amber", icon: <Flame className="w-4 h-4" style={{ color: AMBER }} /> },
                    { label: "Total Completed", value: totalCompleted, sub: "tasks all time", color: TEAL, glow: "teal", icon: <CheckCircle2 className="w-4 h-4" style={{ color: TEAL }} /> },
                    { label: "Habit Rate", value: `${habitRate}%`, sub: "completion rate", color: TEAL, glow: "none", icon: <Activity className="w-4 h-4" style={{ color: TEAL }} /> },
                    { label: "Consistency", value: `${consistencyScore}`, sub: "out of 100", color: AMBER, glow: "none", icon: <TrendingUp className="w-4 h-4" style={{ color: AMBER }} /> },
                  ].map((stat, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.08 + i * 0.07 }}
                      className={cn("rounded-2xl p-6 cursor-default hover-lift", stat.glow === "amber" && "animate-pulse-amber")}
                      style={{
                        background: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        backgroundImage: `radial-gradient(ellipse at top right, ${stat.color}0a 0%, transparent 60%)`,
                      }}
                    >
                      <div className="flex items-center gap-2 mb-3">
                        {stat.icon}
                        <p className="editorial-label">{stat.label}</p>
                      </div>
                      <p
                        className="font-serif leading-none mb-2"
                        style={{
                          fontSize: "clamp(2.5rem, 4vw, 3.5rem)",
                          color: stat.color,
                          textShadow: `0 0 28px ${stat.color}60`,
                        }}
                      >
                        {stat.value}
                      </p>
                      <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>{stat.sub}</p>
                    </motion.div>
                  ))}
                </div>

                {/* ── Charts ─────────────────────────────────────────── */}
                <div className="grid lg:grid-cols-2 gap-4">
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.22 }}
                    className="rounded-2xl p-6"
                    style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                  >
                    <div className="flex items-center justify-between mb-5">
                      <div>
                        <p className="editorial-label mb-1">Mood Trend</p>
                        <h3 className="text-lg font-sans font-medium" style={{ color: "hsl(var(--foreground))" }}>
                          How you've been feeling
                        </h3>
                      </div>
                      <div
                        className="flex gap-1 p-0.5 rounded-lg"
                        style={{ border: "1px solid hsl(var(--border))" }}
                      >
                        {([7, 30] as const).map((r) => (
                          <button
                            key={r}
                            onClick={() => setMoodRange(r)}
                            className="px-2.5 py-1 rounded-md text-xs font-medium transition-all duration-150"
                            style={{
                              background: moodRange === r ? TEAL : "transparent",
                              color: moodRange === r ? "#0a0a0f" : "hsl(var(--muted-foreground))",
                              boxShadow: moodRange === r ? `0 0 10px ${TEAL}50` : "none",
                            }}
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
                              <stop offset="5%" stopColor={TEAL} stopOpacity={0.3} />
                              <stop offset="95%" stopColor={TEAL} stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                          <YAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                          <Tooltip contentStyle={tooltipStyle} formatter={(v: any, _: any, p: any) => [p.payload.mood, "Mood"]} />
                          <Area type="monotone" dataKey="score" stroke={TEAL} strokeWidth={2.5} fill="url(#moodGrad)"
                            dot={{ fill: TEAL, r: 3.5, strokeWidth: 0 }}
                            activeDot={{ r: 6, fill: TEAL, stroke: "#0a0a0f", strokeWidth: 2, style: { filter: `drop-shadow(0 0 6px ${TEAL})` } }} />
                        </AreaChart>
                      </ResponsiveContainer>
                    ) : (
                      <p className="text-sm text-center py-14" style={{ color: "hsl(var(--muted-foreground))" }}>
                        Log your mood daily to see patterns.
                      </p>
                    )}
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.28 }}
                    className="rounded-2xl p-6"
                    style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                  >
                    <div className="mb-5">
                      <p className="editorial-label mb-1">Study Consistency</p>
                      <h3 className="text-lg font-sans font-medium" style={{ color: "hsl(var(--foreground))" }}>
                        Tasks per day (14d)
                      </h3>
                    </div>
                    {taskData.length > 0 ? (
                      <ResponsiveContainer width="100%" height={180}>
                        <BarChart data={taskData} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                          <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                          <Tooltip contentStyle={tooltipStyle} />
                          <Bar dataKey="total" fill="hsl(var(--muted))" radius={[4, 4, 0, 0]} name="Total" />
                          <Bar dataKey="completed" fill={TEAL} radius={[4, 4, 0, 0]} name="Completed"
                            style={{ filter: `drop-shadow(0 0 4px ${TEAL}80)` }} />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <p className="text-sm text-center py-14" style={{ color: "hsl(var(--muted-foreground))" }}>
                        Complete tasks to see consistency trends.
                      </p>
                    )}
                  </motion.div>
                </div>

                {/* ── Achievement Badges ─────────────────────────────── */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.34 }}
                  className="rounded-2xl p-6"
                  style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                >
                  <div className="mb-6">
                    <p className="editorial-label mb-1">Achievements</p>
                    <h3 className="text-lg font-sans font-medium" style={{ color: "hsl(var(--foreground))" }}>
                      {BADGES.filter((b) => b.check(badgeData)).length} of {BADGES.length} unlocked
                    </h3>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-4">
                    {BADGES.map((badge, i) => {
                      const unlocked = badge.check(badgeData);
                      return (
                        <motion.div
                          key={badge.id}
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: 0.36 + i * 0.05, type: "spring", stiffness: 300 }}
                        >
                          <GlowBadge badge={badge} unlocked={unlocked} />
                        </motion.div>
                      );
                    })}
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
