import { createContext, useContext, useState, type ReactNode } from "react";
import { useGetTodayMood, getGetTodayMoodQueryKey } from "@workspace/api-client-react";
import { useClerk } from "@clerk/react";

const MOOD_COLORS: Record<string, string> = {
  motivated: "#fb8216",
  okay:      "#84cc16",
  neutral:   "#64748b",
  stressed:  "#f43f5e",
  tired:     "#a855f7",
};

interface MoodGlowContextValue {
  glowColor: string | null;
  setOverrideColor: (color: string | null) => void;
}

const MoodGlowContext = createContext<MoodGlowContextValue>({
  glowColor: null,
  setOverrideColor: () => {},
});

export function MoodGlowProvider({ children }: { children: ReactNode }) {
  const [overrideColor, setOverrideColor] = useState<string | null>(null);
  const { user } = useClerk();

  const { data: todayMood } = useGetTodayMood({
    query: { queryKey: getGetTodayMoodQueryKey(), enabled: !!user },
  });

  const todayColor: string | null = todayMood
    ? (MOOD_COLORS[todayMood.mood] ?? null)
    : null;

  const glowColor = overrideColor ?? todayColor;

  return (
    <MoodGlowContext.Provider value={{ setOverrideColor, glowColor }}>
      {children}
    </MoodGlowContext.Provider>
  );
}

export const useMoodGlow = () => useContext(MoodGlowContext);
