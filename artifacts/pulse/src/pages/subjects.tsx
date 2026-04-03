import { useState, useEffect } from "react";
import { useGetProfile, useUpdateProfile } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { X, Plus, ChevronRight, Clock, TrendingUp, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";

interface SubjectStat {
  subject: string;
  totalTasks: number;
  completedTasks: number;
  minutesStudied: number;
}

function useSubjectStats() {
  return useQuery<SubjectStat[]>({
    queryKey: ["subjects-stats"],
    queryFn: async () => {
      const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
      const res = await fetch(`${BASE}/api/subjects/stats`);
      if (!res.ok) throw new Error("Failed to fetch subject stats");
      return res.json();
    },
  });
}

const CHAPTER_SUGGESTIONS: Record<string, string[]> = {
  Mathematics: ["Algebra", "Calculus", "Trigonometry", "Statistics", "Geometry", "Vectors", "Complex Numbers", "Probability"],
  Physics: ["Mechanics", "Waves", "Thermodynamics", "Electromagnetism", "Quantum Mechanics", "Optics", "Nuclear Physics"],
  Chemistry: ["Organic Chemistry", "Inorganic Chemistry", "Thermodynamics", "Kinetics", "Electrochemistry", "Acid-Base"],
  Biology: ["Cell Biology", "Genetics", "Evolution", "Ecology", "Physiology", "Biochemistry", "Microbiology"],
  History: ["Ancient History", "Modern History", "World Wars", "Political Revolutions", "Economic History"],
  Literature: ["Poetry Analysis", "Novel Study", "Essay Writing", "Drama", "Literary Devices", "Context & Theme"],
  Economics: ["Microeconomics", "Macroeconomics", "International Trade", "Market Structures", "Fiscal Policy"],
  "Computer Science": ["Algorithms", "Data Structures", "Databases", "Networks", "OOP", "Recursion", "Complexity"],
  Geography: ["Physical Geography", "Human Geography", "Climatology", "Urbanisation", "Population"],
  Psychology: ["Cognition", "Social Psychology", "Developmental", "Abnormal Psychology", "Research Methods"],
};

export default function SubjectsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: profile, isLoading } = useGetProfile({ query: { retry: false } });
  const { data: stats = [] } = useSubjectStats();
  const updateProfile = useUpdateProfile();

  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [chapters, setChapters] = useState<Record<string, string[]>>({});
  const [customInput, setCustomInput] = useState("");

  useEffect(() => {
    if (profile?.subjectChapters) {
      setChapters(profile.subjectChapters as Record<string, string[]>);
    }
  }, [profile]);

  const statsBySubject = Object.fromEntries(stats.map((s) => [s.subject, s]));

  const subjects = profile?.subjects ?? [];

  const getProgress = (subject: string) => {
    const stat = statsBySubject[subject];
    if (!stat || stat.totalTasks === 0) return 0;
    return Math.round((stat.completedTasks / stat.totalTasks) * 100);
  };

  const getHours = (subject: string) => {
    const stat = statsBySubject[subject];
    if (!stat) return 0;
    return Math.round(stat.minutesStudied / 60 * 10) / 10;
  };

  const selectedChapters = selectedSubject ? (chapters[selectedSubject] ?? []) : [];
  const suggestions = selectedSubject ? (CHAPTER_SUGGESTIONS[selectedSubject] ?? []) : [];

  const toggleChapter = (chapter: string) => {
    if (!selectedSubject) return;
    setChapters((prev) => {
      const current = prev[selectedSubject] ?? [];
      const next = current.includes(chapter)
        ? current.filter((c) => c !== chapter)
        : [...current, chapter];
      return { ...prev, [selectedSubject]: next };
    });
  };

  const addCustomChapter = () => {
    if (!selectedSubject || !customInput.trim()) return;
    const c = customInput.trim();
    setChapters((prev) => {
      const current = prev[selectedSubject] ?? [];
      if (current.includes(c)) return prev;
      return { ...prev, [selectedSubject]: [...current, c] };
    });
    setCustomInput("");
  };

  const saveChapters = async () => {
    try {
      await updateProfile.mutateAsync({ data: { subjectChapters: chapters } });
      queryClient.invalidateQueries({ queryKey: ["getProfile"] });
      toast({ title: "Struggling chapters saved", description: "Your AI plan will now focus on these topics." });
      setSelectedSubject(null);
    } catch {
      toast({ title: "Failed to save", variant: "destructive" });
    }
  };

  const totalHoursGoal = profile?.dailyStudyHours ? profile.dailyStudyHours * 30 : 120;

  return (
    <Layout>
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-8 pt-8 pb-5 border-b border-border">
          <div className="max-w-5xl mx-auto">
            <p className="editorial-label mb-1">Academic Overview</p>
            <h1 className="text-3xl text-foreground">Subjects</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Track your progress and tell the AI which chapters need extra attention.
            </p>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-8 py-6">
          <div className="max-w-5xl mx-auto">
            {isLoading ? (
              <div className="flex items-center justify-center py-32">
                <div className="w-6 h-6 rounded-full border-2 border-primary border-t-transparent animate-spin" />
              </div>
            ) : subjects.length === 0 ? (
              <div className="text-center py-32 space-y-3">
                <p className="text-muted-foreground">No subjects set up yet.</p>
                <Button variant="outline" size="sm" onClick={() => window.location.href = "/settings"}>
                  Go to Settings
                </Button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {subjects.map((subject, i) => {
                  const progress = getProgress(subject);
                  const hours = getHours(subject);
                  const struggling = chapters[subject] ?? [];

                  return (
                    <motion.div
                      key={subject}
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="bg-card border border-border rounded-lg p-5 flex flex-col gap-4 cursor-pointer group hover:border-border/80 transition-colors"
                      onClick={() => setSelectedSubject(subject)}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="text-base font-medium text-foreground">{subject}</h3>
                          {struggling.length > 0 && (
                            <p className="text-[11px] text-primary mt-0.5">
                              {struggling.length} chapter{struggling.length > 1 ? "s" : ""} flagged
                            </p>
                          )}
                        </div>
                        <div className="w-8 h-8 rounded-md bg-muted flex items-center justify-center group-hover:bg-primary/10 transition-colors">
                          <BookOpen className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>Task completion</span>
                          <span className="text-foreground font-medium">{progress}%</span>
                        </div>
                        <Progress value={progress} className="h-1.5" />
                      </div>

                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <div className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {hours}h studied
                        </div>
                        <div className="flex items-center gap-1">
                          <TrendingUp className="w-3 h-3" />
                          {statsBySubject[subject]?.completedTasks ?? 0} tasks done
                        </div>
                      </div>

                      <button
                        className="flex items-center gap-1 text-xs text-primary hover:underline mt-auto"
                        onClick={(e) => { e.stopPropagation(); setSelectedSubject(subject); }}
                      >
                        Manage chapters <ChevronRight className="w-3 h-3" />
                      </button>
                    </motion.div>
                  );
                })}
              </div>
            )}

            {/* Study hours goal */}
            {profile && (
              <div className="mt-8 bg-card border border-border rounded-lg p-5">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <p className="editorial-label mb-1">Monthly Study Goal</p>
                    <p className="font-serif text-2xl text-foreground">
                      {stats.reduce((s, v) => s + v.minutesStudied, 0) < 60
                        ? `${stats.reduce((s, v) => s + v.minutesStudied, 0)}m`
                        : `${Math.round(stats.reduce((s, v) => s + v.minutesStudied, 0) / 60 * 10) / 10}h`
                      }
                      <span className="text-muted-foreground text-base font-sans font-normal"> / {totalHoursGoal}h</span>
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Based on {profile.dailyStudyHours}h/day × 30 days
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="editorial-label mb-1">Daily target</p>
                    <p className="font-serif text-xl text-primary">{profile.dailyStudyHours}h</p>
                  </div>
                </div>
                <Progress
                  value={Math.min(100, Math.round(stats.reduce((s, v) => s + v.minutesStudied, 0) / (totalHoursGoal * 60) * 100))}
                  className="h-2"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Chapter management drawer */}
      <AnimatePresence>
        {selectedSubject && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 z-50"
              onClick={() => setSelectedSubject(null)}
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="fixed top-0 right-0 h-full w-[420px] bg-background border-l border-border z-50 flex flex-col"
            >
              <div className="px-6 pt-7 pb-5 border-b border-border flex items-start justify-between">
                <div>
                  <p className="editorial-label mb-1">Chapter Focus</p>
                  <h2 className="text-xl font-serif text-foreground">{selectedSubject}</h2>
                  <p className="text-xs text-muted-foreground mt-1">
                    Select chapters you're struggling with. The AI plan will prioritise these.
                  </p>
                </div>
                <button
                  onClick={() => setSelectedSubject(null)}
                  className="w-7 h-7 rounded-md hover:bg-muted flex items-center justify-center transition-colors mt-1"
                >
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
                {/* Suggestions */}
                {suggestions.length > 0 && (
                  <div>
                    <p className="editorial-label mb-3">Common chapters</p>
                    <div className="flex flex-wrap gap-2">
                      {suggestions.map((ch) => {
                        const isSelected = selectedChapters.includes(ch);
                        return (
                          <button
                            key={ch}
                            onClick={() => toggleChapter(ch)}
                            className={cn(
                              "text-xs px-3 py-1.5 rounded-md border transition-all",
                              isSelected
                                ? "bg-primary/15 text-primary border-primary/30 font-medium"
                                : "border-border text-muted-foreground hover:text-foreground hover:border-border/80"
                            )}
                          >
                            {isSelected && <span className="mr-1">✓</span>}
                            {ch}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Custom chapter input */}
                <div>
                  <p className="editorial-label mb-3">Add a custom chapter</p>
                  <div className="flex gap-2">
                    <input
                      className="flex-1 bg-card border border-border rounded-md px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary/50 transition-colors"
                      placeholder="e.g. Integration by Parts…"
                      value={customInput}
                      onChange={(e) => setCustomInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && addCustomChapter()}
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-md"
                      onClick={addCustomChapter}
                      disabled={!customInput.trim()}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Currently selected */}
                {selectedChapters.length > 0 && (
                  <div>
                    <p className="editorial-label mb-3">Currently flagged ({selectedChapters.length})</p>
                    <div className="space-y-1.5">
                      {selectedChapters.map((ch) => (
                        <div key={ch} className="flex items-center gap-2 py-1.5 px-3 rounded-md bg-primary/8 border border-primary/20">
                          <span className="text-sm text-foreground flex-1">{ch}</span>
                          <button
                            onClick={() => toggleChapter(ch)}
                            className="w-4 h-4 flex items-center justify-center hover:opacity-70"
                          >
                            <X className="w-3 h-3 text-muted-foreground" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="px-6 py-4 border-t border-border flex gap-3">
                <Button
                  className="flex-1 rounded-md"
                  onClick={saveChapters}
                  disabled={updateProfile.isPending}
                >
                  {updateProfile.isPending ? "Saving…" : "Save & update AI plan"}
                </Button>
                <Button
                  variant="outline"
                  className="rounded-md"
                  onClick={() => setSelectedSubject(null)}
                >
                  Cancel
                </Button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </Layout>
  );
}
