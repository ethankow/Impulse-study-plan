import { createContext, useContext, useEffect, useRef, useState, useCallback, ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Pause, Play, X, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

interface ActiveTask {
  id: number;
  title: string;
  subject: string;
  durationMinutes: number;
}

interface TimerContextValue {
  activeTask: ActiveTask | null;
  elapsed: number;
  running: boolean;
  startTask: (task: ActiveTask) => void;
  pauseTimer: () => void;
  stopTimer: () => void;
}

const TimerContext = createContext<TimerContextValue>({
  activeTask: null,
  elapsed: 0,
  running: false,
  startTask: () => {},
  pauseTimer: () => {},
  stopTimer: () => {},
});

export function useTimer() {
  return useContext(TimerContext);
}

export function TimerProvider({ children }: { children: ReactNode }) {
  const [activeTask, setActiveTask] = useState<ActiveTask | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearTick = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (running && activeTask) {
      intervalRef.current = setInterval(() => {
        setElapsed((p) => {
          const next = p + 1;
          if (next >= activeTask.durationMinutes * 60) {
            clearTick();
            setRunning(false);
            return next;
          }
          return next;
        });
      }, 1000);
    }
    return clearTick;
  }, [running, activeTask, clearTick]);

  const startTask = useCallback((task: ActiveTask) => {
    clearTick();
    setActiveTask(task);
    setElapsed(0);
    setRunning(true);
  }, [clearTick]);

  const pauseTimer = useCallback(() => {
    setRunning((r) => !r);
  }, []);

  const stopTimer = useCallback(() => {
    clearTick();
    setRunning(false);
    setActiveTask(null);
    setElapsed(0);
  }, [clearTick]);

  return (
    <TimerContext.Provider value={{ activeTask, elapsed, running, startTask, pauseTimer, stopTimer }}>
      {children}
      <FloatingTimer />
    </TimerContext.Provider>
  );
}

function FloatingTimer() {
  const { activeTask, elapsed, running, pauseTimer, stopTimer } = useContext(TimerContext);

  if (!activeTask) return null;

  const total = activeTask.durationMinutes * 60;
  const remaining = Math.max(0, total - elapsed);
  const pct = Math.min(100, (elapsed / total) * 100);
  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const isFinished = remaining === 0;

  const timeStr = isFinished
    ? "Done!"
    : `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;

  return (
    <AnimatePresence>
      <motion.div
        key="floating-timer"
        initial={{ y: 80, opacity: 0, scale: 0.95 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 80, opacity: 0, scale: 0.95 }}
        transition={{ type: "spring", damping: 22, stiffness: 260 }}
        className="fixed bottom-6 z-50"
        style={{ left: "calc(50% + 104px)", transform: "translateX(-50%)" }}
      >
        <div
          className="flex items-center gap-3 px-4 py-3 rounded-2xl shadow-2xl"
          style={{
            background: "hsl(var(--card))",
            border: "1px solid hsl(var(--border))",
            backdropFilter: "blur(16px)",
            boxShadow: isFinished
              ? "0 8px 32px rgba(0,201,167,0.35), 0 0 0 1px rgba(0,201,167,0.3)"
              : running
              ? "0 8px 32px rgba(0,0,0,0.5), 0 0 0 1px hsl(var(--border))"
              : "0 8px 32px rgba(0,0,0,0.4), 0 0 0 1px hsl(var(--border))",
          }}
        >
          {/* Progress arc */}
          <div className="relative w-8 h-8 shrink-0">
            <svg viewBox="0 0 32 32" className="w-8 h-8 -rotate-90">
              <circle cx="16" cy="16" r="12" fill="none" stroke="hsl(var(--border))" strokeWidth="2.5" />
              <circle
                cx="16" cy="16" r="12" fill="none"
                stroke={isFinished ? "#00c9a7" : running ? "hsl(156,18%,58%)" : "hsl(var(--muted-foreground))"}
                strokeWidth="2.5"
                strokeDasharray={`${2 * Math.PI * 12}`}
                strokeDashoffset={`${2 * Math.PI * 12 * (1 - pct / 100)}`}
                strokeLinecap="round"
                style={{ transition: "stroke-dashoffset 1s linear, stroke 300ms" }}
              />
            </svg>
            <Clock className="absolute inset-0 m-auto w-3 h-3 text-muted-foreground" />
          </div>

          {/* Task info */}
          <div className="min-w-0">
            <p className="text-xs font-semibold text-foreground leading-none truncate max-w-[160px]">
              {activeTask.title}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">{activeTask.subject}</p>
          </div>

          {/* Timer display */}
          <span className={cn(
            "font-mono text-sm font-semibold tabular-nums shrink-0",
            isFinished ? "text-primary" : running ? "text-[hsl(156_18%_65%)]" : "text-muted-foreground"
          )}>
            {timeStr}
          </span>

          {/* Controls */}
          <div className="flex items-center gap-1 shrink-0">
            {!isFinished && (
              <button
                onClick={pauseTimer}
                className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-muted transition-colors"
                title={running ? "Pause" : "Resume"}
              >
                {running
                  ? <Pause className="w-3.5 h-3.5 text-muted-foreground" />
                  : <Play className="w-3.5 h-3.5 text-muted-foreground" />
                }
              </button>
            )}
            <button
              onClick={stopTimer}
              className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-rose-500/10 hover:text-rose-400 text-muted-foreground transition-colors"
              title="End task"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
