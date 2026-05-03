import { createContext, useContext, useState, type ReactNode } from "react";
import { useGetTodayMood } from "@workspace/api-client-react";
import { useClerk } from "@clerk/react";

const MOOD_COLORS: Record<string, string> = {
  motivated: "#00c9a7",
  okay:      "#84cc16",
  neutral:   "#64748b",
  stressed:  "#f59e0b",
  tired:     "#a855f7",
};

interface MoodGlowContextValue {
  setOverrideColor: (color: string | null) => void;
}

const MoodGlowContext = createContext<MoodGlowContextValue>({
  setOverrideColor: () => {},
});

export function MoodGlowProvider({ children }: { children: ReactNode }) {
  const [overrideColor, setOverrideColor] = useState<string | null>(null);
  const { user } = useClerk();

  const { data: todayMood } = useGetTodayMood({
    query: { enabled: !!user, retry: false },
  });

  const todayColor: string | null = todayMood
    ? (MOOD_COLORS[(todayMood as any).mood] ?? null)
    : null;

  const glowColor = overrideColor ?? todayColor;

  return (
    <MoodGlowContext.Provider value={{ setOverrideColor }}>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background: glowColor
            ? `radial-gradient(ellipse 100% 55% at 50% 100%, ${glowColor}28 0%, ${glowColor}0d 50%, transparent 70%)`
            : `radial-gradient(ellipse 100% 55% at 50% 100%, rgba(0,201,167,0.05) 0%, transparent 60%)`,
          transition: "background 1s ease",
        }}
      />
      {children}
    </MoodGlowContext.Provider>
  );
}

export const useMoodGlow = () => useContext(MoodGlowContext);
