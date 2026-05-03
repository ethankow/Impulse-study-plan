import { useState, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { useGetProfile, useGetTodayMood, useLogMood, useGeneratePlan } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, ChevronRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import {
  SessionWindowPicker,
  getDefaultSessionStart,
  getDefaultSessionEnd,
  isValidSessionWindow,
} from "@/components/session-window-picker";

const MOODS = [
  { value: "motivated", emoji: "🔥", label: "Motivated", sub: "Ready to crush it", color: "bg-primary/8 text-primary border-primary/30 hover:bg-primary/14 hover:border-primary/50", glow: "0 0 20px rgba(0,201,167,0.25)" },
  { value: "okay", emoji: "🙂", label: "Okay", sub: "Feeling pretty good", color: "bg-primary/5 text-primary/80 border-primary/20 hover:bg-primary/10 hover:border-primary/35", glow: "0 0 14px rgba(0,201,167,0.15)" },
  { value: "neutral", emoji: "😐", label: "Neutral", sub: "Just getting through", color: "bg-card text-foreground border-border hover:bg-muted hover:border-border", glow: "none" },
  { value: "stressed", emoji: "😰", label: "Stressed", sub: "A lot on my plate", color: "bg-amber-500/8 text-amber-400 border-amber-500/25 hover:bg-amber-500/14 hover:border-amber-500/45", glow: "0 0 16px rgba(245,166,35,0.20)" },
  { value: "tired", emoji: "😴", label: "Tired", sub: "Low energy today", color: "bg-card text-muted-foreground border-border hover:bg-muted hover:border-muted-foreground/30 hover:text-foreground", glow: "none" },
] as const;

export default function Home() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isGenerating, setIsGenerating] = useState(false);

  const [step, setStep] = useState<"mood" | "subjects" | "session">("mood");
  const [selectedMood, setSelectedMood] = useState<string>("");
  const [focusSubjects, setFocusSubjects] = useState<string[]>([]);
  const [sessionStart, setSessionStart] = useState<string>(() => getDefaultSessionStart());
  const [sessionEnd, setSessionEnd] = useState<string>(() => getDefaultSessionEnd(getDefaultSessionStart()));
  const [useSessionWindow, setUseSessionWindow] = useState<boolean>(true);

  const forceCheckin = new URLSearchParams(search).get("force") === "1";

  const { data: profile, isLoading: isProfileLoading } = useGetProfile({ query: { retry: false } });
  const { data: todayMood, isLoading: isMoodLoading } = useGetTodayMood({ query: { retry: false, enabled: !!profile } });

  const logMood = useLogMood();
  const generatePlan = useGeneratePlan();

  useEffect(() => {
    if (!isProfileLoading && !profile) {
      setLocation("/onboarding");
    } else if (!forceCheckin && !isMoodLoading && todayMood && !isGenerating) {
      setLocation("/plan");
    }
  }, [profile, isProfileLoading, todayMood, isMoodLoading, setLocation, isGenerating, forceCheckin]);

  const handleGeneratePlan = async (
    moodValue: string,
    subjects: string[],
    session: { start: string; end: string } | null,
  ) => {
    setIsGenerating(true);
    try {
      await logMood.mutateAsync({ data: { mood: moodValue as any } });
      const today = format(new Date(), "yyyy-MM-dd");
      await generatePlan.mutateAsync({
        data: {
          mood: moodValue as any,
          date: today,
          ...(subjects.length > 0 ? { focusSubjects: subjects } : {}),
          ...(session ? { sessionStart: session.start, sessionEnd: session.end } : {}),
        },
      });
      queryClient.invalidateQueries();
      toast({ title: forceCheckin ? "New plan generated!" : "Plan generated successfully!" });
      setLocation("/plan");
    } catch {
      toast({ title: "Failed to generate plan", variant: "destructive" });
      setIsGenerating(false);
    }
  };

  const handleMoodSelect = (moodValue: string) => {
    setSelectedMood(moodValue);
    setFocusSubjects([]);
    setStep("subjects");
  };

  const handleProceedToSession = () => {
    setStep("session");
  };

  const handleConfirmSession = () => {
    const sessionPayload = useSessionWindow && isValidSessionWindow(sessionStart, sessionEnd)
      ? { start: sessionStart, end: sessionEnd }
      : null;
    handleGeneratePlan(selectedMood, focusSubjects, sessionPayload);
  };

  const toggleSubject = (s: string) => {
    setFocusSubjects((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
    );
  };

  if (isProfileLoading || isMoodLoading) {
    return (
      <Layout>
        <div className="flex-1 flex items-center justify-center min-h-screen">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      </Layout>
    );
  }

  if (isGenerating) {
    return (
      <Layout>
        <div className="flex-1 flex flex-col items-center justify-center min-h-screen space-y-6">
          <motion.div
            animate={{ scale: [1, 1.1, 1], opacity: [0.5, 1, 0.5] }}
            transition={{ repeat: Infinity, duration: 2 }}
            className="w-24 h-24 rounded-full bg-primary/20 flex items-center justify-center"
          >
            <div className="w-16 h-16 rounded-full bg-primary/40 flex items-center justify-center">
              <div className="w-8 h-8 rounded-full bg-primary" />
            </div>
          </motion.div>
          <div className="text-center space-y-2">
            <h2 className="text-xl font-medium">Taking a breath...</h2>
            <p className="text-muted-foreground">Crafting a plan that fits your energy today.</p>
          </div>
        </div>
      </Layout>
    );
  }

  const profileSubjects: string[] = (profile as any)?.subjects ?? [];

  return (
    <Layout>
      <div className="flex-1 flex flex-col items-center justify-center min-h-screen px-8 py-12">
        <div className="w-full max-w-lg">
          <AnimatePresence mode="wait">
            {step === "mood" && (
              <motion.div
                key="mood"
                initial={{ opacity: 0, x: -24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              >
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-10 text-center"
                >
                  <p className="text-sm font-medium text-muted-foreground mb-1">{format(new Date(), "EEEE, MMMM d")}</p>
                  <h1 className="text-4xl font-serif text-foreground mb-3">
                    {forceCheckin
                      ? `How are you feeling now, ${profile?.name || "there"}?`
                      : `Good ${new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"}, ${profile?.name || "there"}.`}
                  </h1>
                  <p className="text-lg text-muted-foreground">
                    {forceCheckin ? "Log your current mood and we'll refresh your plan." : "How are you feeling today?"}
                  </p>
                </motion.div>

                <div className="space-y-3">
                  {MOODS.map((mood, index) => (
                    <motion.button
                      key={mood.value}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.1 + index * 0.07 }}
                      onClick={() => handleMoodSelect(mood.value)}
                      className={`w-full flex items-center gap-4 px-5 py-4 rounded-xl border transition-all duration-150 active:scale-[0.99] hover:scale-[1.005] ${mood.color}`}
                      style={{ boxShadow: mood.glow === "none" ? undefined : mood.glow }}
                    >
                      <span className="text-3xl">{mood.emoji}</span>
                      <div className="text-left flex-1">
                        <div className="text-base font-semibold">{mood.label}</div>
                        <div className="text-xs opacity-70">{mood.sub}</div>
                      </div>
                      <ChevronRight className="w-4 h-4 opacity-40" />
                    </motion.button>
                  ))}
                </div>
              </motion.div>
            )}
            {step === "subjects" && (
              <motion.div
                key="subjects"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 24 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              >
                <div className="mb-8 text-center">
                  <div className="text-4xl mb-3">
                    {MOODS.find((m) => m.value === selectedMood)?.emoji}
                  </div>
                  <h1 className="text-3xl font-serif text-foreground mb-2">
                    Any specific subjects today?
                  </h1>
                  <p className="text-muted-foreground">
                    Select what you'd like to focus on — or skip and let us decide.
                  </p>
                </div>

                {profileSubjects.length > 0 ? (
                  <div className="flex flex-wrap gap-2.5 justify-center mb-8">
                    {profileSubjects.map((subject) => {
                      const selected = focusSubjects.includes(subject);
                      return (
                        <motion.button
                          key={subject}
                          whileTap={{ scale: 0.96 }}
                          onClick={() => toggleSubject(subject)}
                          className={cn(
                            "px-4 py-2.5 rounded-xl border text-sm font-medium transition-all duration-150",
                            selected
                              ? "bg-primary/15 text-primary border-primary/40 shadow-[0_0_12px_rgba(0,201,167,0.2)]"
                              : "bg-card text-muted-foreground border-border hover:bg-muted hover:text-foreground"
                          )}
                        >
                          {selected && <span className="mr-1.5">✓</span>}
                          {subject}
                        </motion.button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center text-muted-foreground text-sm mb-8 py-4">
                    No subjects set yet — add them in Subjects.
                  </div>
                )}

                <div className="space-y-3">
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    onClick={handleProceedToSession}
                    className="w-full py-4 rounded-xl bg-primary text-background font-semibold text-base hover:bg-primary/90 transition-colors"
                    style={{ boxShadow: "0 0 24px rgba(0,201,167,0.3)" }}
                  >
                    {focusSubjects.length > 0
                      ? `Continue · Focus on ${focusSubjects.join(", ")}`
                      : "Continue"}
                  </motion.button>
                  <button
                    onClick={() => { setFocusSubjects([]); handleProceedToSession(); }}
                    className="w-full py-3 rounded-xl text-muted-foreground text-sm hover:text-foreground transition-colors"
                  >
                    Skip — surprise me
                  </button>
                </div>

                <button
                  onClick={() => setStep("mood")}
                  className="mt-6 mx-auto flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  ← Back to mood
                </button>
              </motion.div>
            )}

            {step === "session" && (
              <motion.div
                key="session"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 24 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              >
                <div className="mb-8 text-center">
                  <div className="text-4xl mb-3">⏱️</div>
                  <h1 className="text-3xl font-serif text-foreground mb-2">
                    When are you studying?
                  </h1>
                  <p className="text-muted-foreground">
                    Pick a window and we'll size your plan to fit.
                  </p>
                </div>

                {useSessionWindow && (
                  <SessionWindowPicker
                    start={sessionStart}
                    end={sessionEnd}
                    onChange={(s, e) => { setSessionStart(s); setSessionEnd(e); }}
                  />
                )}

                {!useSessionWindow && (
                  <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-center text-sm text-muted-foreground">
                    Using your full daily study time from settings.
                  </div>
                )}

                <div className="mt-6 space-y-3">
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    onClick={handleConfirmSession}
                    disabled={useSessionWindow && !isValidSessionWindow(sessionStart, sessionEnd)}
                    className="w-full py-4 rounded-xl bg-primary text-background font-semibold text-base hover:bg-primary/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    style={{ boxShadow: "0 0 24px rgba(0,201,167,0.3)" }}
                    data-testid="confirm-session-button"
                  >
                    Build my plan
                  </motion.button>
                  <button
                    onClick={() => {
                      setUseSessionWindow(false);
                      handleGeneratePlan(selectedMood, focusSubjects, null);
                    }}
                    className="w-full py-3 rounded-xl text-muted-foreground text-sm hover:text-foreground transition-colors"
                  >
                    Skip — plan for the full day
                  </button>
                </div>

                <button
                  onClick={() => setStep("subjects")}
                  className="mt-6 mx-auto flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  ← Back to subjects
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </Layout>
  );
}
