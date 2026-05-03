import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  useGetDashboardSummary,
  useGetProfile,
} from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Pencil, X } from "lucide-react";

/* ── Constants ─────────────────────────────────────────────────── */
const TEAL = "#00c9a7";
const AMBER = "#f5a623";

/* ── Character Icons ───────────────────────────────────────────── */
const CHARACTER_KEY = "impulse_character";

interface CharacterDef {
  id: string;
  name: string;
  label: string;
  bg: string;
  Icon: () => React.ReactElement;
}

function DuckIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Head */}
      <circle cx="32" cy="36" r="22" fill="#FFD93D"/>
      {/* Tuft feathers */}
      <ellipse cx="25" cy="16" rx="5" ry="7.5" fill="#FFD93D" transform="rotate(-25 25 16)"/>
      <ellipse cx="32" cy="13" rx="5.5" ry="8" fill="#FFE566"/>
      <ellipse cx="39" cy="16" rx="5" ry="7.5" fill="#FFD93D" transform="rotate(25 39 16)"/>
      {/* Beak */}
      <path d="M51 36 Q58 34 58 38 Q58 42 51 40 Z" fill="#FF8C42"/>
      <line x1="51" y1="38" x2="58" y2="38" stroke="#E07030" strokeWidth="1"/>
      {/* Eye white */}
      <circle cx="27" cy="33" r="5" fill="white"/>
      {/* Pupil */}
      <circle cx="27.5" cy="33.5" r="3" fill="#1a1a2e"/>
      {/* Eye shine */}
      <circle cx="29" cy="32" r="1.2" fill="white"/>
      {/* Cheek blush */}
      <ellipse cx="19" cy="41" rx="5.5" ry="3.5" fill="#FFAD5A" opacity="0.5"/>
      {/* Wing hint */}
      <ellipse cx="38" cy="50" rx="8" ry="5" fill="#F0C420" opacity="0.6"/>
    </svg>
  );
}

function DogIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Floppy ears */}
      <ellipse cx="14" cy="28" rx="8" ry="14" fill="#C47C3A" transform="rotate(-10 14 28)"/>
      <ellipse cx="14" cy="28" rx="5" ry="10" fill="#D9935A" transform="rotate(-10 14 28)"/>
      <ellipse cx="50" cy="28" rx="8" ry="14" fill="#C47C3A" transform="rotate(10 50 28)"/>
      <ellipse cx="50" cy="28" rx="5" ry="10" fill="#D9935A" transform="rotate(10 50 28)"/>
      {/* Head */}
      <circle cx="32" cy="34" r="22" fill="#D9935A"/>
      {/* Muzzle */}
      <ellipse cx="32" cy="44" rx="12" ry="9" fill="#E8AD7A"/>
      {/* Nose */}
      <ellipse cx="32" cy="39" rx="5" ry="3.5" fill="#2d1a0e"/>
      <ellipse cx="31" cy="38" rx="1.5" ry="1" fill="#5a3a2a" opacity="0.5"/>
      {/* Eyes */}
      <circle cx="22" cy="29" r="5" fill="white"/>
      <circle cx="42" cy="29" r="5" fill="white"/>
      <circle cx="22.5" cy="29.5" r="3.2" fill="#3d2810"/>
      <circle cx="42.5" cy="29.5" r="3.2" fill="#3d2810"/>
      <circle cx="24" cy="28" r="1.3" fill="white"/>
      <circle cx="44" cy="28" r="1.3" fill="white"/>
      {/* Happy mouth */}
      <path d="M26 48 Q32 54 38 48" stroke="#2d1a0e" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
      {/* Cheek blush */}
      <ellipse cx="16" cy="38" rx="5" ry="3" fill="#FFAD5A" opacity="0.35"/>
      <ellipse cx="48" cy="38" rx="5" ry="3" fill="#FFAD5A" opacity="0.35"/>
    </svg>
  );
}

function CatIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Ears */}
      <polygon points="10,24 18,8 24,22" fill="#B0B0C8"/>
      <polygon points="12,23 18,11 23,22" fill="#E8A0B0"/>
      <polygon points="40,22 46,8 54,24" fill="#B0B0C8"/>
      <polygon points="41,22 46,11 52,23" fill="#E8A0B0"/>
      {/* Head */}
      <circle cx="32" cy="36" r="22" fill="#C8C8DC"/>
      {/* Muzzle */}
      <ellipse cx="32" cy="45" rx="10" ry="7" fill="#DCDCEA"/>
      {/* Nose */}
      <path d="M29 40 L32 43 L35 40 Q32 37 29 40Z" fill="#FF8FA0"/>
      {/* Eyes — half-moon */}
      <ellipse cx="22" cy="32" rx="5.5" ry="4" fill="white"/>
      <ellipse cx="42" cy="32" rx="5.5" ry="4" fill="white"/>
      <ellipse cx="22" cy="33" rx="3.5" ry="3" fill="#3d7a3d"/>
      <ellipse cx="42" cy="33" rx="3.5" ry="3" fill="#3d7a3d"/>
      <ellipse cx="22" cy="33" rx="1.5" ry="2.8" fill="#1a1a2e"/>
      <ellipse cx="42" cy="33" rx="1.5" ry="2.8" fill="#1a1a2e"/>
      <circle cx="23.5" cy="31.5" r="1" fill="white"/>
      <circle cx="43.5" cy="31.5" r="1" fill="white"/>
      {/* Whiskers */}
      <line x1="8" y1="44" x2="24" y2="46" stroke="#888899" strokeWidth="1" strokeLinecap="round"/>
      <line x1="8" y1="48" x2="24" y2="48" stroke="#888899" strokeWidth="1" strokeLinecap="round"/>
      <line x1="40" y1="46" x2="56" y2="44" stroke="#888899" strokeWidth="1" strokeLinecap="round"/>
      <line x1="40" y1="48" x2="56" y2="48" stroke="#888899" strokeWidth="1" strokeLinecap="round"/>
      {/* Mouth */}
      <path d="M28 48 Q32 52 36 48" stroke="#888899" strokeWidth="1.2" strokeLinecap="round" fill="none"/>
      {/* Cheeks */}
      <ellipse cx="16" cy="42" rx="5" ry="3" fill="#FFB0C0" opacity="0.4"/>
      <ellipse cx="48" cy="42" rx="5" ry="3" fill="#FFB0C0" opacity="0.4"/>
    </svg>
  );
}

function CapybaraIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Small round ears */}
      <circle cx="16" cy="18" r="7" fill="#8B6340"/>
      <circle cx="16" cy="18" r="4.5" fill="#A87850"/>
      <circle cx="48" cy="18" r="7" fill="#8B6340"/>
      <circle cx="48" cy="18" r="4.5" fill="#A87850"/>
      {/* Head — wider, rounder */}
      <ellipse cx="32" cy="37" rx="24" ry="20" fill="#A87850"/>
      {/* Big flat muzzle */}
      <ellipse cx="32" cy="48" rx="16" ry="10" fill="#BF9068"/>
      {/* Big flat nostrils */}
      <ellipse cx="27" cy="44" rx="3.5" ry="2.5" fill="#7a5030"/>
      <ellipse cx="37" cy="44" rx="3.5" ry="2.5" fill="#7a5030"/>
      {/* Eyes — small, friendly */}
      <circle cx="22" cy="31" r="4.5" fill="white"/>
      <circle cx="42" cy="31" r="4.5" fill="white"/>
      <circle cx="22.3" cy="31.3" r="3" fill="#3d2810"/>
      <circle cx="42.3" cy="31.3" r="3" fill="#3d2810"/>
      <circle cx="23.5" cy="30" r="1.1" fill="white"/>
      <circle cx="43.5" cy="30" r="1.1" fill="white"/>
      {/* Gentle smile */}
      <path d="M24 52 Q32 57 40 52" stroke="#7a5030" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
      {/* Cheeks */}
      <ellipse cx="15" cy="40" rx="5" ry="3.5" fill="#C88858" opacity="0.5"/>
      <ellipse cx="49" cy="40" rx="5" ry="3.5" fill="#C88858" opacity="0.5"/>
    </svg>
  );
}

function CowIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Horns */}
      <path d="M18 16 Q12 6 20 10" stroke="#D4A843" strokeWidth="3" strokeLinecap="round" fill="none"/>
      <path d="M46 16 Q52 6 44 10" stroke="#D4A843" strokeWidth="3" strokeLinecap="round" fill="none"/>
      {/* Ears */}
      <ellipse cx="11" cy="24" rx="7" ry="5" fill="#e0e0e0" transform="rotate(-20 11 24)"/>
      <ellipse cx="11" cy="24" rx="4.5" ry="3" fill="#FFB0A0" transform="rotate(-20 11 24)"/>
      <ellipse cx="53" cy="24" rx="7" ry="5" fill="#e0e0e0" transform="rotate(20 53 24)"/>
      <ellipse cx="53" cy="24" rx="4.5" ry="3" fill="#FFB0A0" transform="rotate(20 53 24)"/>
      {/* Head */}
      <circle cx="32" cy="35" r="22" fill="#f0f0f0"/>
      {/* Patch on head */}
      <ellipse cx="26" cy="26" rx="9" ry="7" fill="#2d2d2d" opacity="0.75"/>
      <circle cx="42" cy="22" rx="5" ry="4.5" fill="#2d2d2d" opacity="0.65"/>
      {/* Muzzle */}
      <ellipse cx="32" cy="46" rx="13" ry="9" fill="#FFD0C0"/>
      {/* Nostrils */}
      <ellipse cx="27.5" cy="47" rx="3" ry="2.2" fill="#E8A090"/>
      <ellipse cx="36.5" cy="47" rx="3" ry="2.2" fill="#E8A090"/>
      {/* Eyes */}
      <circle cx="22" cy="30" r="5" fill="white"/>
      <circle cx="42" cy="30" r="5" fill="white"/>
      <circle cx="22.3" cy="30.3" r="3.2" fill="#2d1a0e"/>
      <circle cx="42.3" cy="30.3" r="3.2" fill="#2d1a0e"/>
      <circle cx="23.8" cy="28.8" r="1.2" fill="white"/>
      <circle cx="43.8" cy="28.8" r="1.2" fill="white"/>
      {/* Long lashes */}
      <line x1="18" y1="25.5" x2="16" y2="23" stroke="#2d1a0e" strokeWidth="1.2" strokeLinecap="round"/>
      <line x1="20.5" y1="24.8" x2="19.5" y2="22" stroke="#2d1a0e" strokeWidth="1.2" strokeLinecap="round"/>
      <line x1="38" y1="25.5" x2="36" y2="23" stroke="#2d1a0e" strokeWidth="1.2" strokeLinecap="round"/>
      <line x1="40.5" y1="24.8" x2="39.5" y2="22" stroke="#2d1a0e" strokeWidth="1.2" strokeLinecap="round"/>
      {/* Smile */}
      <path d="M26 51 Q32 56 38 51" stroke="#E8A090" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
    </svg>
  );
}

const CHARACTERS: CharacterDef[] = [
  { id: "duck", name: "Duck", label: "🦆 Duck", bg: "#FFD93D22", Icon: DuckIcon },
  { id: "dog", name: "Dog", label: "🐶 Dog", bg: "#D9935A22", Icon: DogIcon },
  { id: "cat", name: "Cat", label: "🐱 Cat", bg: "#C8C8DC22", Icon: CatIcon },
  { id: "capybara", name: "Capybara", label: "🦫 Capybara", bg: "#A8785022", Icon: CapybaraIcon },
  { id: "cow", name: "Cow", label: "🐄 Cow", bg: "#f0f0f022", Icon: CowIcon },
];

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
  characterId, onChangeCharacter,
}: {
  name: string; overall: number; tier: RankTier; level: number;
  consistency: number; focus: number; momentum: number;
  characterId: string | null;
  onChangeCharacter: () => void;
}) {
  const character = CHARACTERS.find((c) => c.id === characterId) ?? null;

  return (
    <div
      className="relative select-none"
      style={{
        width: 190,
        height: 290,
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

      {/* Avatar — character or initials */}
      <div className="flex justify-center mt-2">
        <button
          onClick={onChangeCharacter}
          className="group relative"
          title="Change character"
          style={{ background: "none", border: "none", padding: 0, cursor: "pointer" }}
        >
          <div
            className="w-[68px] h-[68px] rounded-full overflow-hidden flex items-center justify-center"
            style={{
              background: character
                ? character.bg
                : `radial-gradient(circle, ${tier.borderColor}30, ${tier.borderColor}08)`,
              border: `2px solid ${tier.borderColor}60`,
              boxShadow: tier.glowStyle !== "none" ? `0 0 20px ${tier.borderColor}30` : undefined,
            }}
          >
            {character ? (
              <div className="w-full h-full p-1">
                <character.Icon />
              </div>
            ) : (
              <span
                className="text-xl font-black"
                style={{ color: tier.textAccent, fontFamily: "'Fraunces', serif" }}
              >
                {name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2) || "?"}
              </span>
            )}
          </div>
          {/* Edit overlay on hover */}
          <div
            className="absolute inset-0 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
            style={{ background: "rgba(0,0,0,0.55)" }}
          >
            <Pencil size={14} color="white" />
          </div>
        </button>
      </div>

      {/* Name */}
      <div className="text-center mt-2 px-2">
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

/* ── Character Picker ──────────────────────────────────────────── */
function CharacterPicker({
  selected,
  onSelect,
  onClose,
  tier,
}: {
  selected: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
  tier: RankTier;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -8, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.96 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className="rounded-2xl border p-5"
      style={{
        background: "hsl(var(--card))",
        border: `1px solid ${tier.borderColor}50`,
        boxShadow: `0 8px 40px rgba(0,0,0,0.5), 0 0 24px ${tier.borderColor}20`,
        width: 340,
      }}
    >
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-[10px] font-bold tracking-wider uppercase text-muted-foreground mb-0.5">Customise</p>
          <p className="text-sm font-bold text-foreground">Choose your character</p>
        </div>
        <button
          onClick={onClose}
          className="w-7 h-7 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
        >
          <X size={14} />
        </button>
      </div>
      <div className="grid grid-cols-5 gap-2">
        {CHARACTERS.map((char) => {
          const isSelected = selected === char.id;
          return (
            <button
              key={char.id}
              onClick={() => onSelect(char.id)}
              className="flex flex-col items-center gap-1.5 group"
            >
              <div
                className="w-14 h-14 rounded-xl overflow-hidden flex items-center justify-center transition-all duration-150"
                style={{
                  background: char.bg,
                  border: isSelected
                    ? `2px solid ${tier.borderColor}`
                    : "2px solid transparent",
                  boxShadow: isSelected
                    ? `0 0 14px ${tier.borderColor}60`
                    : "0 0 0 1px rgba(255,255,255,0.08)",
                  transform: isSelected ? "scale(1.08)" : undefined,
                }}
              >
                <div className="w-full h-full p-1">
                  <char.Icon />
                </div>
              </div>
              <span
                className="text-[10px] font-semibold transition-colors"
                style={{ color: isSelected ? tier.textAccent : "hsl(var(--muted-foreground))" }}
              >
                {char.name}
              </span>
            </button>
          );
        })}
      </div>
    </motion.div>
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
  const [showCharacterPicker, setShowCharacterPicker] = useState(false);
  const [selectedCharacter, setSelectedCharacter] = useState<string | null>(
    () => localStorage.getItem(CHARACTER_KEY)
  );
  const levelRef = useRef(0);

  const handleSelectCharacter = useCallback((id: string) => {
    setSelectedCharacter(id);
    localStorage.setItem(CHARACTER_KEY, id);
    setShowCharacterPicker(false);
  }, []);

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
                  {/* FIFA Card + character picker */}
                  <div className="flex flex-col gap-3">
                    <PlayerCard
                      name={name}
                      overall={stats.overall}
                      tier={tier}
                      level={level}
                      consistency={stats.consistency}
                      focus={stats.focus}
                      momentum={stats.momentum}
                      characterId={selectedCharacter}
                      onChangeCharacter={() => setShowCharacterPicker((v) => !v)}
                    />
                    <AnimatePresence>
                      {showCharacterPicker && (
                        <CharacterPicker
                          selected={selectedCharacter}
                          onSelect={handleSelectCharacter}
                          onClose={() => setShowCharacterPicker(false)}
                          tier={tier}
                        />
                      )}
                    </AnimatePresence>
                  </div>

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
