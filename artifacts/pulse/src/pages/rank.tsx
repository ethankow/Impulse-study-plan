import { useState, useEffect, useRef } from "react";
import {
  useGetDashboardSummary,
  useGetProfile,
} from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2 } from "lucide-react";

/* ── Constants ─────────────────────────────────────────────────── */
const TEAL = "#00c9a7";
const AMBER = "#f5a623";

interface RankTier {
  name: string;
  emoji: string;
  minLevel: number;
  maxLevel: number;
  cardGradient: string;
  borderColor: string;
  glowStyle: string;
  textAccent: string;
  topBarBg: string;
}

const RANK_TIERS: RankTier[] = [
  {
    name: "Rookie",
    emoji: "🪨",
    minLevel: 1, maxLevel: 5,
    cardGradient: "linear-gradient(145deg, #1e1e28 0%, #13131a 60%, #1a1a22 100%)",
    borderColor: "#44445a",
    glowStyle: "none",
    textAccent: "#8888aa",
    topBarBg: "#13131a",
  },
  {
    name: "Scholar",
    emoji: "🥉",
    minLevel: 6, maxLevel: 15,
    cardGradient: "linear-gradient(145deg, #3d2800 0%, #1e1300 60%, #301f00 100%)",
    borderColor: "#cd7f32",
    glowStyle: "0 0 28px #cd7f3260, 0 0 56px #cd7f3220",
    textAccent: "#cd7f32",
    topBarBg: "#2a1a00",
  },
  {
    name: "Focused",
    emoji: "🥈",
    minLevel: 16, maxLevel: 30,
    cardGradient: "linear-gradient(145deg, #1a2030 0%, #0d1520 60%, #152030 100%)",
    borderColor: "#9aa8b8",
    glowStyle: "0 0 28px #9aa8b850, 0 0 56px #9aa8b820",
    textAccent: "#c0cdd8",
    topBarBg: "#0d1520",
  },
  {
    name: "Relentless",
    emoji: "🥇",
    minLevel: 31, maxLevel: 50,
    cardGradient: "linear-gradient(145deg, #2a1e00 0%, #1a1200 60%, #2e2200 100%)",
    borderColor: AMBER,
    glowStyle: `0 0 28px ${AMBER}60, 0 0 56px ${AMBER}25`,
    textAccent: AMBER,
    topBarBg: "#1a1200",
  },
  {
    name: "Mastered",
    emoji: "💎",
    minLevel: 51, maxLevel: 9999,
    cardGradient: "linear-gradient(145deg, #0a1020 0%, #060810 60%, #0d0f20 100%)",
    borderColor: TEAL,
    glowStyle: `0 0 28px ${TEAL}60, 0 0 56px ${AMBER}30, 0 0 80px ${TEAL}15`,
    textAccent: TEAL,
    topBarBg: "#060810",
  },
];

/* ── XP / Level helpers ────────────────────────────────────────── */
function computeXP(totalCompleted: number, streak: number, habitRate: number): number {
  return totalCompleted * 10 + streak * 5 + Math.round(habitRate * 1.5);
}

function computeLevel(totalXP: number): { level: number; levelXP: number; nextLevelXP: number; xpPct: number } {
  let xpLeft = totalXP;
  let level = 1;
  while (true) {
    const cost = level * 100;
    if (xpLeft < cost) break;
    xpLeft -= cost;
    level++;
  }
  const nextLevelXP = level * 100;
  const xpPct = Math.min(100, Math.round((xpLeft / nextLevelXP) * 100));
  return { level, levelXP: xpLeft, nextLevelXP, xpPct };
}

function getRankTier(level: number): RankTier {
  return RANK_TIERS.find((t) => level >= t.minLevel && level <= t.maxLevel) ?? RANK_TIERS[0];
}

/* ── Overall rating ────────────────────────────────────────────── */
function computeStats(
  streak: number,
  totalCompleted: number,
  habitRate: number,
  dailyTaskCounts: Array<{ completed: number; total: number }>,
  level: number,
  totalXP: number
) {
  const activeDays = dailyTaskCounts.filter((d) => d.total > 0);
  const daysWithAny = activeDays.filter((d) => d.completed > 0).length;
  const consistency = activeDays.length > 0
    ? Math.min(99, Math.round((daysWithAny / activeDays.length) * 99))
    : Math.min(99, totalCompleted > 0 ? 30 : 0);

  const avgRate = activeDays.length > 0
    ? activeDays.reduce((s, d) => s + d.completed / d.total, 0) / activeDays.length
    : 0;
  const focus = Math.min(99, Math.round(avgRate * 99));

  const momentum = Math.min(99, streak * 5);

  const discipline = Math.min(99, Math.round(habitRate * 0.99));

  const adaptability = Math.min(99, Math.round(
    ((focus * 0.4) + (consistency * 0.35) + (totalCompleted > 0 ? Math.min(30, totalCompleted) : 0))
  ));

  const growth = Math.min(99, Math.round(totalXP / 12));

  const overall = Math.round((consistency + focus + momentum + discipline + adaptability + growth) / 6);
  return { consistency, focus, momentum, discipline, adaptability, growth, overall };
}

/* ── Attribute bar ─────────────────────────────────────────────── */
function AttributeBar({ label, value, color, delay = 0 }: {
  label: string; value: number; color: string; delay?: number;
}) {
  const [animated, setAnimated] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setAnimated(true), 300 + delay);
    return () => clearTimeout(t);
  }, [delay]);

  const ratingColor = value >= 80 ? TEAL : value >= 60 ? AMBER : "#888";

  return (
    <div className="flex items-center gap-3">
      <span className="text-[11px] font-bold tracking-wider uppercase w-24 shrink-0 text-muted-foreground">
        {label}
      </span>
      <div className="flex-1 relative h-2.5 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
        <motion.div
          className="absolute left-0 top-0 h-full rounded-full"
          style={{ background: `linear-gradient(90deg, ${color}, ${color}cc)`, boxShadow: `0 0 8px ${color}60` }}
          initial={{ width: 0 }}
          animate={{ width: animated ? `${value}%` : 0 }}
          transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>
      <span
        className="text-lg font-bold w-9 text-right tabular-nums font-serif"
        style={{ color: ratingColor }}
      >
        {value}
      </span>
    </div>
  );
}

/* ── FIFA-style Player Card ────────────────────────────────────── */
function PlayerCard({
  name, overall, tier, level, consistency, focus, momentum,
}: {
  name: string; overall: number; tier: RankTier; level: number;
  consistency: number; focus: number; momentum: number;
}) {
  const initials = name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);

  return (
    <div
      className="relative select-none"
      style={{
        width: 190,
        height: 280,
        borderRadius: 16,
        background: tier.cardGradient,
        border: `1.5px solid ${tier.borderColor}`,
        boxShadow: tier.glowStyle !== "none" ? tier.glowStyle : undefined,
        overflow: "hidden",
        flexShrink: 0,
      }}
    >
      {/* Top strip */}
      <div
        className="flex items-start justify-between px-3 pt-3 pb-1"
        style={{ background: tier.topBarBg }}
      >
        <div>
          <div className="text-[34px] font-black leading-none font-serif" style={{ color: tier.textAccent }}>
            {overall}
          </div>
          <div className="text-[9px] font-bold tracking-wider uppercase mt-0.5" style={{ color: tier.textAccent, opacity: 0.8 }}>
            OVR
          </div>
        </div>
        <div className="text-right">
          <div className="text-lg">{tier.emoji}</div>
          <div className="text-[9px] font-bold tracking-wider uppercase mt-1" style={{ color: tier.textAccent, opacity: 0.8 }}>
            {tier.name}
          </div>
        </div>
      </div>

      {/* Avatar */}
      <div className="flex justify-center mt-3">
        <div
          className="w-16 h-16 rounded-full flex items-center justify-center text-xl font-black"
          style={{
            background: `radial-gradient(circle, ${tier.borderColor}30, ${tier.borderColor}08)`,
            border: `2px solid ${tier.borderColor}60`,
            color: tier.textAccent,
            boxShadow: tier.glowStyle !== "none" ? `0 0 20px ${tier.borderColor}30` : undefined,
            fontFamily: "'Fraunces', serif",
          }}
        >
          {initials || "?"}
        </div>
      </div>

      {/* Name */}
      <div className="text-center mt-3 px-2">
        <div
          className="text-sm font-bold tracking-wide truncate"
          style={{ color: "rgba(255,255,255,0.95)", fontFamily: "'Fraunces', serif" }}
        >
          {name}
        </div>
        <div
          className="text-[9px] font-bold tracking-widest uppercase mt-0.5"
          style={{ color: tier.textAccent, opacity: 0.85 }}
        >
          Level {level} · {tier.name}
        </div>
      </div>

      {/* Mini stats row */}
      <div
        className="absolute bottom-0 left-0 right-0 flex justify-around px-2 py-2"
        style={{ borderTop: `1px solid ${tier.borderColor}30`, background: tier.topBarBg }}
      >
        {[
          { abbr: "CON", val: consistency },
          { abbr: "FOC", val: focus },
          { abbr: "MOM", val: momentum },
        ].map(({ abbr, val }) => (
          <div key={abbr} className="text-center">
            <div className="text-xs font-bold" style={{ color: tier.textAccent }}>{val}</div>
            <div className="text-[8px] font-medium tracking-wide uppercase mt-0.5" style={{ color: tier.textAccent, opacity: 0.6 }}>{abbr}</div>
          </div>
        ))}
      </div>

      {/* Mastered prismatic shimmer overlay */}
      {tier.name === "Mastered" && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: "linear-gradient(135deg, transparent 40%, rgba(0,201,167,0.04) 50%, rgba(245,166,35,0.04) 60%, transparent 70%)",
            animation: "shimmer-sweep 3s ease-in-out infinite",
          }}
        />
      )}
    </div>
  );
}

/* ── Achievement Badge ─────────────────────────────────────────── */
interface AchievementDef {
  id: string;
  name: string;
  icon: string;
  condition: string;
  desc: string;
  check: (d: BadgeCheckData) => boolean;
  type: "teal" | "amber";
}

interface BadgeCheckData {
  streak: number;
  totalCompleted: number;
  habitRate: number;
  todayDone: number;
  todayTotal: number;
  level: number;
  dailyTaskCounts: Array<{ completed: number; total: number; date: string }>;
}

const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: "first-light", name: "First Light", icon: "✦", type: "teal",
    condition: "Complete your first task",
    desc: "You started the journey.",
    check: ({ totalCompleted }) => totalCompleted >= 1,
  },
  {
    id: "seven-strong", name: "Seven Strong", icon: "7", type: "amber",
    condition: "Reach a 7-day streak",
    desc: "7 days of unstoppable focus.",
    check: ({ streak }) => streak >= 7,
  },
  {
    id: "night-owl", name: "Night Owl", icon: "◎", type: "teal",
    condition: "Complete 15+ tasks",
    desc: "You burn the midnight oil.",
    check: ({ totalCompleted }) => totalCompleted >= 15,
  },
  {
    id: "deep-focus", name: "Deep Focus", icon: "◉", type: "teal",
    condition: "Complete a full day's plan (all tasks)",
    desc: "Every task. One day. Flawless.",
    check: ({ dailyTaskCounts }) => dailyTaskCounts.some((d) => d.total >= 3 && d.completed >= d.total),
  },
  {
    id: "unshakeable", name: "Unshakeable", icon: "◆", type: "amber",
    condition: "Reach a 30-day streak",
    desc: "A month of relentless discipline.",
    check: ({ streak }) => streak >= 30,
  },
  {
    id: "long-game", name: "The Long Game", icon: "∞", type: "amber",
    condition: "Reach Level 20",
    desc: "You're in it for the long run.",
    check: ({ level }) => level >= 20,
  },
  {
    id: "clutch", name: "Clutch", icon: "⚡", type: "amber",
    condition: "Complete all tasks today",
    desc: "Pressure? You love it.",
    check: ({ todayDone, todayTotal }) => todayTotal >= 3 && todayDone >= todayTotal,
  },
  {
    id: "momentum", name: "Momentum", icon: "↑", type: "amber",
    condition: "Reach a 14-day streak",
    desc: "Two weeks, no breaks.",
    check: ({ streak }) => streak >= 14,
  },
  {
    id: "full-send", name: "Full Send", icon: "⊛", type: "teal",
    condition: "Complete 5 perfect days",
    desc: "100% completion, five times.",
    check: ({ dailyTaskCounts }) =>
      dailyTaskCounts.filter((d) => d.total >= 3 && d.completed >= d.total).length >= 5,
  },
  {
    id: "overachiever", name: "Overachiever", icon: "★", type: "teal",
    condition: "Complete 50+ tasks total",
    desc: "You never stop.",
    check: ({ totalCompleted }) => totalCompleted >= 50,
  },
];

function AchievementBadge({ badge, unlocked }: { badge: AchievementDef; unlocked: boolean }) {
  const [hovered, setHovered] = useState(false);
  const color = badge.type === "teal" ? TEAL : AMBER;

  return (
    <div
      className="relative flex flex-col items-center gap-2 cursor-default"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <motion.div
        className="relative w-20 h-20"
        animate={unlocked && hovered ? { scale: 1.1 } : { scale: 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 20 }}
      >
        <svg viewBox="0 0 80 80" className="w-full h-full">
          <defs>
            {unlocked && (
              <radialGradient id={`rg-glow-${badge.id}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={color} stopOpacity={hovered ? 0.55 : 0.2} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </radialGradient>
            )}
            <linearGradient id={`rg-fill-${badge.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={unlocked ? color : "#2a2a3a"} stopOpacity={unlocked ? 0.9 : 1} />
              <stop offset="100%" stopColor={unlocked ? (badge.type === "teal" ? "#00857a" : "#c07c10") : "#1a1a2a"} stopOpacity={1} />
            </linearGradient>
          </defs>
          {/* Glow blob */}
          {unlocked && <circle cx="40" cy="40" r="38" fill={`url(#rg-glow-${badge.id})`} />}
          {/* Hex */}
          <polygon
            points="40,5 72,22 72,58 40,75 8,58 8,22"
            fill={`url(#rg-fill-${badge.id})`}
            stroke={unlocked ? color : "#2a2a3a"}
            strokeWidth="1.5"
            opacity={unlocked ? 1 : 0.35}
          />
          {/* Inner ring */}
          {unlocked && (
            <polygon
              points="40,12 65,26 65,54 40,68 15,54 15,26"
              fill="none"
              stroke="white"
              strokeWidth="0.75"
              opacity={0.18}
            />
          )}
          {/* Icon */}
          <text
            x="40" y="46"
            textAnchor="middle"
            fontSize={unlocked ? "22" : "18"}
            fill={unlocked ? "white" : "#444466"}
            fontFamily="Inter, sans-serif"
            fontWeight="700"
            opacity={unlocked ? 1 : 0.4}
          >
            {unlocked ? badge.icon : "🔒"}
          </text>
        </svg>

        {unlocked && hovered && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ boxShadow: `0 0 28px ${color}55`, borderRadius: "50%" }}
          />
        )}
      </motion.div>

      <span
        className="text-[11px] font-semibold text-center leading-tight max-w-[72px]"
        style={{ color: unlocked ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))", opacity: unlocked ? 1 : 0.45 }}
      >
        {badge.name}
      </span>

      <AnimatePresence>
        {hovered && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.92 }}
            transition={{ duration: 0.15 }}
            className="absolute bottom-[calc(100%+8px)] left-1/2 -translate-x-1/2 z-50 w-48 rounded-xl p-3 text-center pointer-events-none"
            style={{
              background: "hsl(var(--card))",
              border: `1px solid ${unlocked ? color : "hsl(var(--border))"}`,
              boxShadow: unlocked ? `0 0 20px ${color}30` : "none",
            }}
          >
            <p className="text-xs font-bold mb-1" style={{ color: unlocked ? color : "hsl(var(--foreground))" }}>
              {badge.name}
            </p>
            <p className="text-[11px] leading-snug" style={{ color: "hsl(var(--muted-foreground))" }}>
              {unlocked ? badge.desc : `Unlock: ${badge.condition}`}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── Level-Up Cinematic ────────────────────────────────────────── */
function LevelUpCinematic({ level, tier, onDone }: { level: number; tier: RankTier; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 3000);
    return () => clearTimeout(t);
  }, [onDone]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center"
      style={{ background: "rgba(0,0,0,0.88)", backdropFilter: "blur(12px)" }}
      onClick={onDone}
    >
      {/* Glow burst */}
      <motion.div
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1.4, opacity: 0.15 }}
        transition={{ duration: 2, ease: "easeOut" }}
        className="absolute w-[600px] h-[600px] rounded-full pointer-events-none"
        style={{ background: `radial-gradient(circle, ${tier.borderColor}, transparent 70%)` }}
      />

      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.15, duration: 0.6, type: "spring", stiffness: 200, damping: 16 }}
        className="text-center relative z-10"
      >
        <p
          className="text-sm font-bold tracking-[0.4em] uppercase mb-4"
          style={{ color: tier.borderColor }}
        >
          Rank Up
        </p>
        <div
          className="text-[88px] font-black leading-none font-serif mb-2"
          style={{
            color: "white",
            textShadow: `0 0 40px ${tier.borderColor}, 0 0 80px ${tier.borderColor}60`,
            fontFamily: "'Fraunces', serif",
          }}
        >
          {level}
        </div>
        <div className="text-2xl mb-1">{tier.emoji}</div>
        <p
          className="text-xl font-bold font-serif"
          style={{ color: tier.textAccent, fontFamily: "'Fraunces', serif" }}
        >
          {tier.name}
        </p>
        <p className="text-sm text-muted-foreground mt-4">You've leveled up. Keep going.</p>
        <p className="text-xs text-muted-foreground/50 mt-6">click anywhere to continue</p>
      </motion.div>

      {/* Border flash lines */}
      {[...Array(4)].map((_, i) => (
        <motion.div
          key={i}
          className="absolute"
          style={{
            top: i < 2 ? (i === 0 ? 0 : undefined) : undefined,
            bottom: i >= 2 ? (i === 2 ? 0 : undefined) : undefined,
            left: i === 1 || i === 3 ? 0 : undefined,
            right: i === 0 || i === 2 ? 0 : undefined,
            width: i % 2 === 0 ? "100%" : 2,
            height: i % 2 === 0 ? 2 : "100%",
            background: tier.borderColor,
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 0] }}
          transition={{ delay: 0.1 + i * 0.05, duration: 1.5 }}
        />
      ))}
    </motion.div>
  );
}

/* ── XP Bar ────────────────────────────────────────────────────── */
function XpBar({ pct }: { pct: number }) {
  const [animated, setAnimated] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setAnimated(true), 400);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="relative h-3 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
      <motion.div
        className="absolute left-0 top-0 h-full rounded-full xp-shimmer"
        style={{
          background: `linear-gradient(90deg, ${TEAL}, #00e5c4)`,
          boxShadow: `0 0 14px ${TEAL}80`,
        }}
        initial={{ width: 0 }}
        animate={{ width: animated ? `${pct}%` : 0 }}
        transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1] }}
      />
    </div>
  );
}

/* ── Main Page ─────────────────────────────────────────────────── */
const PREV_LEVEL_KEY = "pulse_rank_level";

export default function Rank() {
  const [showLevelUp, setShowLevelUp] = useState(false);
  const levelRef = useRef(0);

  const { data: summary, isLoading } = useGetDashboardSummary();
  const { data: profile } = useGetProfile();

  const streak = summary?.currentStreak ?? 0;
  const totalCompleted = summary?.totalTasksCompleted ?? 0;
  const habitRate = summary?.habitCompletionRate ?? 0;
  const todayDone = summary?.tasksCompletedToday ?? 0;
  const todayTotal = summary?.totalTasksToday ?? 0;
  const dailyTaskCounts = (summary?.dailyTaskCounts ?? []) as Array<{ completed: number; total: number; date: string }>;
  const name = profile?.name ?? "Student";

  const totalXP = computeXP(totalCompleted, streak, habitRate);
  const { level, levelXP, nextLevelXP, xpPct } = computeLevel(totalXP);
  const tier = getRankTier(level);
  const stats = computeStats(streak, totalCompleted, habitRate, dailyTaskCounts, level, totalXP);

  const badgeCheckData: BadgeCheckData = {
    streak, totalCompleted, habitRate, todayDone, todayTotal, level, dailyTaskCounts,
  };

  /* Level-up cinematic check */
  useEffect(() => {
    if (isLoading || level === 0) return;
    const prev = parseInt(localStorage.getItem(PREV_LEVEL_KEY) ?? "0");
    if (level > prev && prev > 0) {
      setShowLevelUp(true);
    }
    if (level !== levelRef.current) {
      levelRef.current = level;
      localStorage.setItem(PREV_LEVEL_KEY, String(level));
    }
  }, [isLoading, level]);

  const ATTR_BARS = [
    { label: "Consistency", value: stats.consistency, color: TEAL, delay: 0 },
    { label: "Focus", value: stats.focus, color: TEAL, delay: 80 },
    { label: "Momentum", value: stats.momentum, color: AMBER, delay: 160 },
    { label: "Adaptability", value: stats.adaptability, color: TEAL, delay: 240 },
    { label: "Discipline", value: stats.discipline, color: AMBER, delay: 320 },
    { label: "Growth", value: stats.growth, color: TEAL, delay: 400 },
  ];

  return (
    <Layout>
      {/* Level-up cinematic */}
      <AnimatePresence>
        {showLevelUp && (
          <LevelUpCinematic level={level} tier={tier} onDone={() => setShowLevelUp(false)} />
        )}
      </AnimatePresence>

      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-8 pt-8 pb-6 border-b border-border bg-background/80 backdrop-blur-sm">
          <div className="max-w-5xl mx-auto">
            <p className="editorial-label mb-1">Player Identity</p>
            <h1 className="text-3xl font-serif">Rank</h1>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-8 py-8">
          <div className="max-w-5xl mx-auto space-y-8">

            {isLoading ? (
              <div className="flex items-center justify-center py-32">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                {/* ── Player Card + Attributes ─────────────────────────── */}
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5 }}
                  className="flex gap-10 items-start flex-wrap"
                >
                  {/* FIFA Card */}
                  <PlayerCard
                    name={name}
                    overall={stats.overall}
                    tier={tier}
                    level={level}
                    consistency={stats.consistency}
                    focus={stats.focus}
                    momentum={stats.momentum}
                  />

                  {/* Attribute bars */}
                  <div className="flex-1 min-w-[280px]">
                    <div className="mb-5">
                      <p className="editorial-label mb-1">Attributes</p>
                      <div className="flex items-baseline gap-3">
                        <span
                          className="text-5xl font-black font-serif"
                          style={{ color: tier.textAccent }}
                        >
                          {stats.overall}
                        </span>
                        <span className="text-muted-foreground text-sm">Overall Rating</span>
                      </div>
                    </div>

                    <div className="space-y-4">
                      {ATTR_BARS.map((bar) => (
                        <AttributeBar key={bar.label} {...bar} />
                      ))}
                    </div>
                  </div>
                </motion.div>

                {/* ── XP & Level ──────────────────────────────────────── */}
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.12 }}
                  className="rounded-2xl border border-border p-6"
                  style={{ background: "hsl(var(--card))" }}
                >
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <p className="editorial-label mb-0.5">Experience</p>
                      <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-black font-serif" style={{ color: TEAL }}>
                          Level {level}
                        </span>
                        <span className="text-muted-foreground text-sm">· {tier.name}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold tabular-nums" style={{ color: TEAL }}>
                        {totalXP.toLocaleString()}
                      </p>
                      <p className="text-xs text-muted-foreground">Total XP</p>
                    </div>
                  </div>

                  <XpBar pct={xpPct} />

                  <div className="flex justify-between mt-2">
                    <span className="text-xs text-muted-foreground">{levelXP} / {nextLevelXP} XP</span>
                    <span className="text-xs font-medium" style={{ color: TEAL }}>
                      {nextLevelXP - levelXP} XP to Level {level + 1}
                    </span>
                  </div>

                  {/* XP breakdown */}
                  <div className="flex gap-4 mt-4 flex-wrap">
                    {[
                      { label: "Tasks (×10 XP)", value: totalCompleted * 10 },
                      { label: "Streak (×5 XP)", value: streak * 5 },
                      { label: "Habits", value: Math.round(habitRate * 1.5) },
                    ].map(({ label, value }) => (
                      <div key={label} className="text-center px-3 py-2 rounded-xl" style={{ background: "hsl(var(--muted)/0.4)" }}>
                        <p className="text-sm font-bold tabular-nums" style={{ color: TEAL }}>{value}</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">{label}</p>
                      </div>
                    ))}
                  </div>
                </motion.div>

                {/* ── Achievements ────────────────────────────────────── */}
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.24 }}
                >
                  <div className="mb-5">
                    <p className="editorial-label mb-1">Achievements</p>
                    <p className="text-sm text-muted-foreground">
                      {ACHIEVEMENTS.filter((a) => a.check(badgeCheckData)).length} / {ACHIEVEMENTS.length} unlocked
                    </p>
                  </div>

                  <div className="grid grid-cols-5 gap-6">
                    {ACHIEVEMENTS.map((badge) => (
                      <AchievementBadge
                        key={badge.id}
                        badge={badge}
                        unlocked={badge.check(badgeCheckData)}
                      />
                    ))}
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
