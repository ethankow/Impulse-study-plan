import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useGetProfile, useGetTodayMood, useLogMood, useGeneratePlan } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

const MOODS = [
  { value: "motivated", emoji: "🔥", label: "Motivated", color: "bg-purple-500/10 text-purple-600 border-purple-200 dark:border-purple-800" },
  { value: "okay", emoji: "🙂", label: "Okay", color: "bg-green-500/10 text-green-600 border-green-200 dark:border-green-800" },
  { value: "neutral", emoji: "😐", label: "Neutral", color: "bg-gray-500/10 text-gray-600 border-gray-200 dark:border-gray-800" },
  { value: "stressed", emoji: "😰", label: "Stressed", color: "bg-orange-500/10 text-orange-600 border-orange-200 dark:border-orange-800" },
  { value: "tired", emoji: "😴", label: "Tired", color: "bg-blue-500/10 text-blue-600 border-blue-200 dark:border-blue-800" },
] as const;

export default function Home() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [isGenerating, setIsGenerating] = useState(false);

  const { data: profile, isLoading: isProfileLoading, error: profileError } = useGetProfile({
    query: { retry: false }
  });

  const { data: todayMood, isLoading: isMoodLoading } = useGetTodayMood({
    query: { 
      retry: false,
      enabled: !!profile 
    }
  });

  const logMood = useLogMood();
  const generatePlan = useGeneratePlan();

  useEffect(() => {
    if (!isProfileLoading && !profile) {
      setLocation("/onboarding");
    } else if (!isMoodLoading && todayMood && !isGenerating) {
      setLocation("/plan");
    }
  }, [profile, isProfileLoading, todayMood, isMoodLoading, setLocation, isGenerating]);

  const handleMoodSelect = async (moodValue: string) => {
    setIsGenerating(true);
    try {
      await logMood.mutateAsync({ data: { mood: moodValue as any } });
      const today = format(new Date(), "yyyy-MM-dd");
      await generatePlan.mutateAsync({ data: { mood: moodValue as any, date: today } });
      toast({ title: "Plan generated successfully!" });
      setLocation("/plan");
    } catch (error) {
      toast({ title: "Failed to generate plan", variant: "destructive" });
      setIsGenerating(false);
    }
  };

  if (isProfileLoading || isMoodLoading) {
    return (
      <Layout showBottomNav={false}>
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      </Layout>
    );
  }

  if (isGenerating) {
    return (
      <Layout showBottomNav={false}>
        <div className="flex-1 flex flex-col items-center justify-center p-6 space-y-6">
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
    <Layout showBottomNav={false}>
      <div className="flex-1 flex flex-col p-6 items-center justify-center space-y-12">
        <div className="text-center space-y-4">
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-3xl font-serif text-foreground"
          >
            Good morning, {profile?.name || "there"}.
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-lg text-muted-foreground"
          >
            How are you feeling today?
          </motion.p>
        </div>

        <div className="w-full max-w-sm space-y-4">
          {MOODS.map((mood, index) => (
            <motion.button
              key={mood.value}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 + index * 0.1 }}
              onClick={() => handleMoodSelect(mood.value)}
              className={`w-full flex items-center p-4 rounded-2xl border transition-all active:scale-[0.98] ${mood.color}`}
            >
              <span className="text-4xl mr-4">{mood.emoji}</span>
              <span className="text-xl font-medium">{mood.label}</span>
            </motion.button>
          ))}
        </div>
      </div>
    </Layout>
  );
}
