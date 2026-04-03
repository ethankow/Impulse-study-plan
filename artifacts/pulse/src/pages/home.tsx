import { useState, useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { useGetProfile, useGetTodayMood, useLogMood, useGeneratePlan } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";

const MOODS = [
  { value: "motivated", emoji: "🔥", label: "Motivated", sub: "Ready to crush it", color: "bg-purple-500/10 text-purple-700 border-purple-200 hover:border-purple-400 dark:text-purple-300 dark:border-purple-800 dark:hover:border-purple-600" },
  { value: "okay", emoji: "🙂", label: "Okay", sub: "Feeling pretty good", color: "bg-green-500/10 text-green-700 border-green-200 hover:border-green-400 dark:text-green-300 dark:border-green-800 dark:hover:border-green-600" },
  { value: "neutral", emoji: "😐", label: "Neutral", sub: "Just getting through", color: "bg-gray-500/10 text-gray-700 border-gray-200 hover:border-gray-400 dark:text-gray-300 dark:border-gray-800 dark:hover:border-gray-600" },
  { value: "stressed", emoji: "😰", label: "Stressed", sub: "A lot on my plate", color: "bg-orange-500/10 text-orange-700 border-orange-200 hover:border-orange-400 dark:text-orange-300 dark:border-orange-800 dark:hover:border-orange-600" },
  { value: "tired", emoji: "😴", label: "Tired", sub: "Low energy today", color: "bg-blue-500/10 text-blue-700 border-blue-200 hover:border-blue-400 dark:text-blue-300 dark:border-blue-800 dark:hover:border-blue-600" },
] as const;

export default function Home() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isGenerating, setIsGenerating] = useState(false);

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

  const handleMoodSelect = async (moodValue: string) => {
    setIsGenerating(true);
    try {
      await logMood.mutateAsync({ data: { mood: moodValue as any } });
      const today = format(new Date(), "yyyy-MM-dd");
      await generatePlan.mutateAsync({ data: { mood: moodValue as any, date: today } });
      queryClient.invalidateQueries();
      toast({ title: forceCheckin ? "New plan generated!" : "Plan generated successfully!" });
      setLocation("/plan");
    } catch {
      toast({ title: "Failed to generate plan", variant: "destructive" });
      setIsGenerating(false);
    }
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

  return (
    <Layout>
      <div className="flex-1 flex flex-col items-center justify-center min-h-screen px-8 py-12">
        <div className="w-full max-w-lg">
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
                className={`w-full flex items-center gap-4 px-5 py-4 rounded-2xl border-2 transition-all duration-200 active:scale-[0.99] hover:scale-[1.01] hover:shadow-md ${mood.color}`}
              >
                <span className="text-3xl">{mood.emoji}</span>
                <div className="text-left">
                  <div className="text-base font-semibold">{mood.label}</div>
                  <div className="text-xs opacity-70">{mood.sub}</div>
                </div>
              </motion.button>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
}
