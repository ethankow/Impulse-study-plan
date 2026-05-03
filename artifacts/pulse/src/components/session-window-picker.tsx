import { useMemo } from "react";
import { motion } from "framer-motion";
import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  start: string;
  end: string;
  onChange: (start: string, end: string) => void;
}

function parseHHMM(s: string): number | null {
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

function toHHMM(totalMin: number): string {
  const m = ((totalMin % (24 * 60)) + 24 * 60) % (24 * 60);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

function format12(s: string): string {
  const m = s.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return s;
  const h = parseInt(m[1], 10);
  const min = m[2];
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${h12}:${min} ${period}`;
}

const MAX_HOURS = 8;

export function SessionWindowPicker({ start, end, onChange }: Props) {
  const startMin = parseHHMM(start);
  const endMin = parseHHMM(end);

  const durationMin =
    startMin !== null && endMin !== null && endMin > startMin
      ? endMin - startMin
      : 0;

  const valid = durationMin > 0 && durationMin <= MAX_HOURS * 60;
  const tooLong = durationMin > MAX_HOURS * 60;

  const presets = useMemo(() => {
    if (startMin === null) return [];
    return [
      { label: "1 hr", mins: 60 },
      { label: "2 hrs", mins: 120 },
      { label: "3 hrs", mins: 180 },
      { label: "4 hrs", mins: 240 },
    ];
  }, [startMin]);

  const setStart = (s: string) => {
    const sMin = parseHHMM(s);
    if (sMin === null) return;
    let newEnd = end;
    const eMin = parseHHMM(end);
    if (eMin === null || eMin <= sMin) {
      newEnd = toHHMM(sMin + 120);
    } else if (eMin - sMin > MAX_HOURS * 60) {
      newEnd = toHHMM(sMin + MAX_HOURS * 60);
    }
    onChange(s, newEnd);
  };

  const setEnd = (e: string) => {
    const eMin = parseHHMM(e);
    if (eMin === null) return;
    onChange(start, e);
  };

  const applyPreset = (mins: number) => {
    if (startMin === null) return;
    onChange(start, toHHMM(startMin + mins));
  };

  const durationLabel = (() => {
    if (durationMin === 0) return "Pick an end time";
    const h = Math.floor(durationMin / 60);
    const m = durationMin % 60;
    if (h === 0) return `${m} min`;
    if (m === 0) return `${h} hr${h > 1 ? "s" : ""}`;
    return `${h} hr${h > 1 ? "s" : ""} ${m} min`;
  })();

  return (
    <div className="space-y-5">
      {/* Twin clock display */}
      <div className="grid grid-cols-2 gap-3">
        {/* Start */}
        <label className="rounded-xl border border-border bg-card p-4 cursor-pointer hover:border-primary/40 transition-colors group">
          <div className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-2">
            Start
          </div>
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-primary/70 shrink-0" />
            <input
              type="time"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="bg-transparent text-2xl font-semibold text-foreground tabular-nums focus:outline-none w-full appearance-none"
              data-testid="session-start-input"
            />
          </div>
          <div className="text-xs text-muted-foreground mt-1">{format12(start)}</div>
        </label>

        {/* End */}
        <label className="rounded-xl border border-border bg-card p-4 cursor-pointer hover:border-primary/40 transition-colors group">
          <div className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-2">
            End
          </div>
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-primary/70 shrink-0" />
            <input
              type="time"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              className="bg-transparent text-2xl font-semibold text-foreground tabular-nums focus:outline-none w-full appearance-none"
              data-testid="session-end-input"
            />
          </div>
          <div className="text-xs text-muted-foreground mt-1">{format12(end)}</div>
        </label>
      </div>

      {/* Quick presets */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mr-1">
          Quick:
        </span>
        {presets.map((p) => {
          const targetEnd = startMin !== null ? toHHMM(startMin + p.mins) : "";
          const active = end === targetEnd;
          return (
            <button
              key={p.label}
              type="button"
              onClick={() => applyPreset(p.mins)}
              className={cn(
                "px-3 py-1.5 rounded-full text-xs font-medium border transition-all",
                active
                  ? "bg-primary/15 text-primary border-primary/40 shadow-[0_0_10px_rgba(0,201,167,0.18)]"
                  : "bg-card text-muted-foreground border-border hover:bg-muted hover:text-foreground"
              )}
            >
              +{p.label}
            </button>
          );
        })}
      </div>

      {/* Live duration display */}
      <motion.div
        layout
        className={cn(
          "rounded-xl border p-3 text-center transition-colors",
          tooLong
            ? "border-amber-500/40 bg-amber-500/8"
            : valid
            ? "border-primary/30 bg-primary/8"
            : "border-border bg-muted/30"
        )}
      >
        <div className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-0.5">
          Session length
        </div>
        <div
          className={cn(
            "text-lg font-semibold tabular-nums",
            tooLong ? "text-amber-400" : valid ? "text-primary" : "text-muted-foreground"
          )}
        >
          {durationLabel}
        </div>
        {tooLong && (
          <p className="text-[11px] text-amber-400/90 mt-1">
            Sessions over {MAX_HOURS} hours aren't recommended — pick a tighter window.
          </p>
        )}
      </motion.div>
    </div>
  );
}

export function getDefaultSessionStart(): string {
  const now = new Date();
  // Round up to next hour
  const h = (now.getMinutes() === 0 ? now.getHours() : now.getHours() + 1) % 24;
  return `${String(h).padStart(2, "0")}:00`;
}

export function getDefaultSessionEnd(start: string): string {
  const m = parseHHMM(start);
  if (m === null) return "20:00";
  return toHHMM(Math.min(m + 120, 23 * 60 + 30));
}

export function isValidSessionWindow(start: string, end: string): boolean {
  const s = parseHHMM(start);
  const e = parseHHMM(end);
  if (s === null || e === null) return false;
  const dur = e - s;
  return dur > 0 && dur <= MAX_HOURS * 60;
}
