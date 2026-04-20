import { useState, useEffect } from "react";
import { useGetProfile, useUpdateProfile } from "@workspace/api-client-react";
import type { AssessmentEntry } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { X, Plus, BookOpen, Target, TrendingUp, BarChart3, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";

/* ── Types ─────────────────────────────────────────────────────── */

interface SubjectStat {
  subject: string;
  totalTasks: number;
  completedTasks: number;
  minutesStudied: number;
}

/* ── Constants ─────────────────────────────────────────────────── */
const TEAL = "#00c9a7";
const AMBER = "#f5a623";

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

/* ── Hooks ─────────────────────────────────────────────────────── */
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

/* ── Sparkline SVG ─────────────────────────────────────────────── */
function Sparkline({ marks, width = 80, height = 28 }: { marks: AssessmentEntry[]; width?: number; height?: number }) {
  if (marks.length < 2) {
    return (
      <svg width={width} height={height}>
        <line x1={0} y1={height / 2} x2={width} y2={height / 2} stroke="hsl(var(--muted-foreground))" strokeWidth={1.5} strokeDasharray="3 3" opacity={0.3} />
      </svg>
    );
  }

  const pcts = marks.map((m) => (m.mark / m.total) * 100);
  const min = Math.max(0, Math.min(...pcts) - 8);
  const max = Math.min(100, Math.max(...pcts) + 8);
  const range = max - min || 1;
  const pad = 3;

  const pts = pcts.map((p, i) => {
    const x = pad + (i / (pcts.length - 1)) * (width - pad * 2);
    const y = height - pad - ((p - min) / range) * (height - pad * 2);
    return [x, y] as [number, number];
  });

  const pathD = pts.map(([x, y], i) => (i === 0 ? `M ${x},${y}` : `L ${x},${y}`)).join(" ");
  const areaD = `${pathD} L ${pts[pts.length - 1][0]},${height} L ${pts[0][0]},${height} Z`;

  const lastPct = pcts[pcts.length - 1];
  const lineColor = lastPct >= 80 ? TEAL : lastPct >= 60 ? AMBER : "#e05555";

  return (
    <svg width={width} height={height}>
      <defs>
        <linearGradient id={`spark-fill-${marks[0]?.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={lineColor} stopOpacity={0.2} />
          <stop offset="100%" stopColor={lineColor} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={areaD} fill={`url(#spark-fill-${marks[0]?.id})`} />
      <path d={pathD} stroke={lineColor} strokeWidth={1.75} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i === pts.length - 1 ? 2.5 : 1.5} fill={lineColor} />
      ))}
    </svg>
  );
}

/* ── Goal bar ──────────────────────────────────────────────────── */
function GoalBar({ avg, goal }: { avg: number; goal: number }) {
  const [animated, setAnimated] = useState(false);
  useEffect(() => { const t = setTimeout(() => setAnimated(true), 300); return () => clearTimeout(t); }, []);

  const avgColor = avg >= goal ? TEAL : avg >= goal * 0.85 ? AMBER : "#e05555";

  return (
    <div className="space-y-1">
      <div className="relative h-1.5 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
        {/* Goal marker */}
        <div
          className="absolute top-0 bottom-0 w-px z-10"
          style={{ left: `${goal}%`, background: TEAL, boxShadow: `0 0 4px ${TEAL}80` }}
        />
        {/* Avg fill */}
        <motion.div
          className="absolute left-0 top-0 h-full rounded-full"
          style={{ background: avgColor, boxShadow: `0 0 6px ${avgColor}50` }}
          initial={{ width: 0 }}
          animate={{ width: animated ? `${avg}%` : 0 }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>
      <div className="flex justify-between text-[10px]">
        <span style={{ color: avgColor }} className="font-medium">{avg}% avg</span>
        <span className="text-muted-foreground">Target: {goal}%</span>
      </div>
    </div>
  );
}

/* ── Mark row ──────────────────────────────────────────────────── */
function MarkRow({ entry, onDelete }: { entry: AssessmentEntry; onDelete: () => void }) {
  const pct = Math.round((entry.mark / entry.total) * 100);
  const color = pct >= 80 ? TEAL : pct >= 60 ? AMBER : "#e05555";

  return (
    <div className="flex items-center gap-3 py-2.5 px-3 rounded-xl group" style={{ background: "hsl(var(--muted)/0.35)" }}>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground truncate">{entry.name}</p>
        <p className="text-[11px] text-muted-foreground">{format(new Date(entry.date), "d MMM yyyy")}</p>
      </div>
      <div className="text-right shrink-0">
        <p className="text-sm font-bold tabular-nums" style={{ color }}>{pct}%</p>
        <p className="text-[10px] text-muted-foreground">{entry.mark}/{entry.total}</p>
      </div>
      <button
        onClick={onDelete}
        className="w-6 h-6 rounded-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-muted"
      >
        <X className="w-3 h-3 text-muted-foreground" />
      </button>
    </div>
  );
}

/* ── Main Page ─────────────────────────────────────────────────── */
type DrawerTab = "performance" | "goal" | "chapters";

export default function SubjectsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: profile, isLoading } = useGetProfile({ query: { retry: false } });
  const { data: stats = [] } = useSubjectStats();
  const updateProfile = useUpdateProfile();

  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("performance");

  /* Subject data state */
  const [chapters, setChapters] = useState<Record<string, string[]>>({});
  const [marks, setMarks] = useState<Record<string, AssessmentEntry[]>>({});
  const [goals, setGoals] = useState<Record<string, number>>({});

  /* Add mark form */
  const [assessmentName, setAssessmentName] = useState("");
  const [assessmentMark, setAssessmentMark] = useState("");
  const [assessmentTotal, setAssessmentTotal] = useState("100");
  const [assessmentDate, setAssessmentDate] = useState(new Date().toISOString().slice(0, 10));

  /* Chapters custom input */
  const [customInput, setCustomInput] = useState("");

  /* Goal input */
  const [goalInput, setGoalInput] = useState("");

  /* Load from profile */
  useEffect(() => {
    if (profile?.subjectChapters) setChapters(profile.subjectChapters as Record<string, string[]>);
    if (profile?.subjectMarks) setMarks(profile.subjectMarks as Record<string, AssessmentEntry[]>);
    if (profile?.subjectGoals) setGoals(profile.subjectGoals as Record<string, number>);
  }, [profile]);

  useEffect(() => {
    if (selectedSubject && goals[selectedSubject] !== undefined) {
      setGoalInput(String(goals[selectedSubject]));
    } else {
      setGoalInput("");
    }
  }, [selectedSubject, goals]);

  const statsBySubject = Object.fromEntries(stats.map((s) => [s.subject, s]));
  const subjects = profile?.subjects ?? [];

  const getAvg = (subject: string): number => {
    const entries = marks[subject] ?? [];
    if (entries.length === 0) return 0;
    return Math.round(entries.reduce((s, e) => s + (e.mark / e.total) * 100, 0) / entries.length);
  };

  const getProgress = (subject: string) => {
    const stat = statsBySubject[subject];
    if (!stat || stat.totalTasks === 0) return 0;
    return Math.round((stat.completedTasks / stat.totalTasks) * 100);
  };

  const getHours = (subject: string) => {
    const stat = statsBySubject[subject];
    if (!stat) return 0;
    return Math.round((stat.minutesStudied / 60) * 10) / 10;
  };

  /* ── Actions ─────────────────────────────────────────────────── */
  const addAssessment = () => {
    if (!selectedSubject || !assessmentName.trim() || !assessmentMark || !assessmentTotal) return;
    const mark = parseFloat(assessmentMark);
    const total = parseFloat(assessmentTotal);
    if (isNaN(mark) || isNaN(total) || total <= 0 || mark < 0 || mark > total) return;

    const entry: AssessmentEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      name: assessmentName.trim(),
      mark,
      total,
      date: assessmentDate,
    };

    setMarks((prev) => ({
      ...prev,
      [selectedSubject]: [...(prev[selectedSubject] ?? []), entry].sort((a, b) => a.date.localeCompare(b.date)),
    }));

    setAssessmentName("");
    setAssessmentMark("");
    setAssessmentTotal("100");
    setAssessmentDate(new Date().toISOString().slice(0, 10));
  };

  const deleteAssessment = (subject: string, id: string) => {
    setMarks((prev) => ({
      ...prev,
      [subject]: (prev[subject] ?? []).filter((e) => e.id !== id),
    }));
  };

  const saveGoal = () => {
    if (!selectedSubject) return;
    const v = parseFloat(goalInput);
    if (isNaN(v) || v < 0 || v > 100) return;
    setGoals((prev) => ({ ...prev, [selectedSubject]: v }));
  };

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

  const saveAll = async () => {
    try {
      await updateProfile.mutateAsync({
        data: {
          subjectChapters: chapters,
          subjectMarks: marks,
          subjectGoals: goals,
        },
      });
      queryClient.invalidateQueries({ queryKey: ["getProfile"] });
      toast({ title: "Saved", description: "Marks, goals, and chapters updated. AI plan will reflect these." });
      setSelectedSubject(null);
    } catch {
      toast({ title: "Failed to save", variant: "destructive" });
    }
  };

  const totalHoursGoal = profile?.dailyStudyHours ? profile.dailyStudyHours * 30 : 120;
  const selectedChapters = selectedSubject ? (chapters[selectedSubject] ?? []) : [];
  const selectedMarks = selectedSubject ? (marks[selectedSubject] ?? []) : [];
  const suggestions = selectedSubject ? (CHAPTER_SUGGESTIONS[selectedSubject] ?? []) : [];
  const selectedAvg = selectedSubject ? getAvg(selectedSubject) : 0;
  const selectedGoal = selectedSubject ? (goals[selectedSubject] ?? 0) : 0;

  return (
    <Layout>
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-8 pt-8 pb-5 border-b border-border bg-background/80 backdrop-blur-sm">
          <div className="max-w-5xl mx-auto">
            <p className="editorial-label mb-1">Academic Performance</p>
            <h1 className="text-3xl text-foreground font-serif">Subjects</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Track marks, set targets, and flag topics you're struggling with — all fed into your AI plan.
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
              <div className="grid gap-4 sm:grid-cols-2">
                {subjects.map((subject, i) => {
                  const avg = getAvg(subject);
                  const goal = goals[subject];
                  const subjectMarks = marks[subject] ?? [];
                  const struggling = chapters[subject] ?? [];
                  const hours = getHours(subject);
                  const tasksProgress = getProgress(subject);

                  const avgColor = avg > 0 ? (avg >= (goal ?? 75) ? TEAL : avg >= (goal ?? 75) * 0.85 ? AMBER : "#e05555") : "hsl(var(--muted-foreground))";

                  return (
                    <motion.div
                      key={subject}
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-4 cursor-pointer hover:border-primary/30 transition-colors group"
                      style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.12)" }}
                      onClick={() => { setSelectedSubject(subject); setDrawerTab("performance"); }}
                    >
                      {/* Top row */}
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <h3 className="text-base font-semibold text-foreground">{subject}</h3>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            {struggling.length > 0 && (
                              <span className="text-[11px] font-medium" style={{ color: AMBER }}>
                                {struggling.length} chapter{struggling.length > 1 ? "s" : ""} flagged
                              </span>
                            )}
                            {subjectMarks.length > 0 && (
                              <span className="text-[11px] text-muted-foreground">
                                {subjectMarks.length} assessment{subjectMarks.length > 1 ? "s" : ""}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Sparkline + avg */}
                        <div className="flex flex-col items-end gap-1 shrink-0 ml-3">
                          <Sparkline marks={subjectMarks} />
                          {subjectMarks.length > 0 && (
                            <span className="text-xs font-bold tabular-nums" style={{ color: avgColor }}>
                              {avg}% avg
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Goal bar (if set) */}
                      {goal !== undefined && subjectMarks.length > 0 && (
                        <GoalBar avg={avg} goal={goal} />
                      )}

                      {/* No marks yet prompt */}
                      {subjectMarks.length === 0 && (
                        <div
                          className="flex items-center gap-2 py-2 px-3 rounded-lg border border-dashed border-border"
                          style={{ background: "hsl(var(--muted)/0.3)" }}
                        >
                          <BarChart3 className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                          <span className="text-xs text-muted-foreground">No marks logged yet — click to add assessments</span>
                        </div>
                      )}

                      {/* Task stats */}
                      <div className="flex items-center gap-4 text-xs text-muted-foreground pt-1 border-t border-border">
                        <span>{hours}h studied</span>
                        <span>{statsBySubject[subject]?.completedTasks ?? 0} tasks done</span>
                        {tasksProgress > 0 && (
                          <span className="ml-auto font-medium" style={{ color: TEAL }}>{tasksProgress}% completion</span>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}

            {/* Monthly study goal */}
            {profile && (
              <div className="mt-8 bg-card border border-border rounded-2xl p-5">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <p className="editorial-label mb-1">Monthly Study Goal</p>
                    <p className="font-serif text-2xl text-foreground">
                      {stats.reduce((s, v) => s + v.minutesStudied, 0) < 60
                        ? `${stats.reduce((s, v) => s + v.minutesStudied, 0)}m`
                        : `${Math.round((stats.reduce((s, v) => s + v.minutesStudied, 0) / 60) * 10) / 10}h`
                      }
                      <span className="text-muted-foreground text-base font-sans font-normal"> / {totalHoursGoal}h</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="editorial-label mb-1">Daily target</p>
                    <p className="font-serif text-xl" style={{ color: TEAL }}>{profile.dailyStudyHours}h</p>
                  </div>
                </div>
                <Progress
                  value={Math.min(100, Math.round((stats.reduce((s, v) => s + v.minutesStudied, 0) / (totalHoursGoal * 60)) * 100))}
                  className="h-2"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Subject detail drawer */}
      <AnimatePresence>
        {selectedSubject && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 z-50"
              onClick={saveAll}
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="fixed top-0 right-0 h-full w-[480px] z-50 flex flex-col"
              style={{ background: "hsl(var(--background))", borderLeft: "1px solid hsl(var(--border))" }}
            >
              {/* Drawer header */}
              <div className="px-6 pt-7 pb-4 border-b border-border flex items-start justify-between">
                <div>
                  <p className="editorial-label mb-1">Subject Detail</p>
                  <h2 className="text-xl font-serif text-foreground">{selectedSubject}</h2>
                  {selectedMarks.length > 0 && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {selectedMarks.length} assessment{selectedMarks.length > 1 ? "s" : ""} · avg{" "}
                      <span className="font-semibold" style={{ color: TEAL }}>{selectedAvg}%</span>
                      {selectedGoal > 0 && ` · target ${selectedGoal}%`}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => setSelectedSubject(null)}
                  className="w-7 h-7 rounded-md hover:bg-muted flex items-center justify-center transition-colors mt-1"
                >
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>

              {/* Tab bar */}
              <div className="flex border-b border-border px-6">
                {(["performance", "goal", "chapters"] as DrawerTab[]).map((tab) => {
                  const labels: Record<DrawerTab, string> = {
                    performance: "Marks",
                    goal: "Goal",
                    chapters: "Chapters",
                  };
                  const icons: Record<DrawerTab, React.ReactNode> = {
                    performance: <BarChart3 className="w-3.5 h-3.5" />,
                    goal: <Target className="w-3.5 h-3.5" />,
                    chapters: <BookOpen className="w-3.5 h-3.5" />,
                  };
                  return (
                    <button
                      key={tab}
                      onClick={() => setDrawerTab(tab)}
                      className={cn(
                        "flex items-center gap-1.5 text-xs font-medium py-3 px-4 border-b-2 transition-all",
                        drawerTab === tab
                          ? "border-primary text-primary"
                          : "border-transparent text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {icons[tab]}
                      {labels[tab]}
                      {tab === "chapters" && selectedChapters.length > 0 && (
                        <span
                          className="ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold"
                          style={{ background: `${AMBER}20`, color: AMBER }}
                        >
                          {selectedChapters.length}
                        </span>
                      )}
                      {tab === "performance" && selectedMarks.length > 0 && (
                        <span
                          className="ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold"
                          style={{ background: `${TEAL}20`, color: TEAL }}
                        >
                          {selectedMarks.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Tab content */}
              <div className="flex-1 overflow-y-auto px-6 py-5">

                {/* ── MARKS TAB ─────────────────────────────────── */}
                {drawerTab === "performance" && (
                  <div className="space-y-5">
                    {/* Add assessment form */}
                    <div>
                      <p className="editorial-label mb-3">Log an Assessment</p>
                      <div className="space-y-2.5">
                        <input
                          className="w-full bg-card border border-border rounded-xl px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary/50 transition-colors"
                          placeholder="Assessment name (e.g. Chemistry Quiz 1)"
                          value={assessmentName}
                          onChange={(e) => setAssessmentName(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && addAssessment()}
                        />
                        <div className="flex gap-2">
                          <div className="flex-1 relative">
                            <input
                              type="number"
                              min={0}
                              className="w-full bg-card border border-border rounded-xl px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary/50 transition-colors"
                              placeholder="Mark received"
                              value={assessmentMark}
                              onChange={(e) => setAssessmentMark(e.target.value)}
                            />
                          </div>
                          <div className="w-6 flex items-center justify-center text-muted-foreground text-sm">/</div>
                          <div className="flex-1 relative">
                            <input
                              type="number"
                              min={1}
                              className="w-full bg-card border border-border rounded-xl px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary/50 transition-colors"
                              placeholder="Total marks"
                              value={assessmentTotal}
                              onChange={(e) => setAssessmentTotal(e.target.value)}
                            />
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="date"
                            className="flex-1 bg-card border border-border rounded-xl px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary/50 transition-colors"
                            value={assessmentDate}
                            onChange={(e) => setAssessmentDate(e.target.value)}
                          />
                          <Button
                            size="sm"
                            className="rounded-xl px-4"
                            onClick={addAssessment}
                            disabled={!assessmentName.trim() || !assessmentMark || !assessmentTotal}
                          >
                            <Plus className="w-3.5 h-3.5 mr-1" />
                            Add
                          </Button>
                        </div>
                      </div>

                      {/* Live preview */}
                      {assessmentMark && assessmentTotal && parseFloat(assessmentTotal) > 0 && (
                        <div
                          className="mt-2 flex items-center gap-2 px-3 py-2 rounded-lg"
                          style={{ background: "hsl(var(--muted)/0.4)" }}
                        >
                          <span className="text-xs text-muted-foreground">Preview:</span>
                          <span
                            className="text-sm font-bold"
                            style={{
                              color: (() => {
                                const p = (parseFloat(assessmentMark) / parseFloat(assessmentTotal)) * 100;
                                return p >= 80 ? TEAL : p >= 60 ? AMBER : "#e05555";
                              })(),
                            }}
                          >
                            {Math.round((parseFloat(assessmentMark) / parseFloat(assessmentTotal)) * 100)}%
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Mark history */}
                    {selectedMarks.length > 0 && (
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <p className="editorial-label">History ({selectedMarks.length})</p>
                          {selectedMarks.length >= 2 && (
                            <div className="flex items-center gap-2">
                              <Sparkline marks={selectedMarks} width={100} height={32} />
                              <TrendingUp className="w-3.5 h-3.5 text-muted-foreground" />
                            </div>
                          )}
                        </div>

                        <div className="space-y-2">
                          {[...selectedMarks].reverse().map((entry) => (
                            <MarkRow
                              key={entry.id}
                              entry={entry}
                              onDelete={() => deleteAssessment(selectedSubject!, entry.id)}
                            />
                          ))}
                        </div>

                        {/* Stats summary */}
                        <div className="mt-4 grid grid-cols-3 gap-2">
                          {[
                            { label: "Average", value: `${selectedAvg}%` },
                            { label: "Best", value: `${Math.round(Math.max(...selectedMarks.map((e) => (e.mark / e.total) * 100)))}%` },
                            { label: "Latest", value: `${Math.round((selectedMarks[selectedMarks.length - 1].mark / selectedMarks[selectedMarks.length - 1].total) * 100)}%` },
                          ].map(({ label, value }) => (
                            <div key={label} className="text-center py-2 rounded-xl" style={{ background: "hsl(var(--muted)/0.4)" }}>
                              <p className="text-sm font-bold" style={{ color: TEAL }}>{value}</p>
                              <p className="text-[10px] text-muted-foreground mt-0.5">{label}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {selectedMarks.length === 0 && (
                      <div className="flex flex-col items-center justify-center py-10 text-center gap-2">
                        <BarChart3 className="w-8 h-8 text-muted-foreground/40" />
                        <p className="text-sm text-muted-foreground">No assessments logged yet for {selectedSubject}.</p>
                        <p className="text-xs text-muted-foreground/70">Add your first mark above to start tracking your performance.</p>
                      </div>
                    )}
                  </div>
                )}

                {/* ── GOAL TAB ──────────────────────────────────── */}
                {drawerTab === "goal" && (
                  <div className="space-y-6">
                    <div>
                      <p className="editorial-label mb-1">Target Grade</p>
                      <p className="text-sm text-muted-foreground mb-4">
                        Set a target percentage for {selectedSubject}. This is shown on your subject card and passed to the AI when generating your plan.
                      </p>

                      <div className="flex gap-2 items-center">
                        <div className="relative flex-1">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            className="w-full bg-card border border-border rounded-xl px-3 py-3 text-lg font-bold text-foreground outline-none focus:border-primary/50 transition-colors tabular-nums"
                            placeholder="85"
                            value={goalInput}
                            onChange={(e) => setGoalInput(e.target.value)}
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">%</span>
                        </div>
                        <Button className="rounded-xl px-6 py-3 h-auto" onClick={saveGoal}>
                          Set Goal
                        </Button>
                      </div>

                      {/* Quick presets */}
                      <div className="flex gap-2 mt-3 flex-wrap">
                        {[60, 70, 75, 80, 85, 90].map((v) => (
                          <button
                            key={v}
                            onClick={() => setGoalInput(String(v))}
                            className={cn(
                              "text-xs px-3 py-1.5 rounded-lg border transition-all",
                              goalInput === String(v)
                                ? "border-primary/40 bg-primary/10 text-primary font-medium"
                                : "border-border text-muted-foreground hover:text-foreground hover:border-border/80"
                            )}
                          >
                            {v}%
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Current goal visualization */}
                    {selectedGoal > 0 && (
                      <div className="rounded-2xl border border-border p-4" style={{ background: "hsl(var(--card))" }}>
                        <p className="editorial-label mb-3">Progress to Goal</p>
                        <GoalBar avg={selectedAvg} goal={selectedGoal} />
                        {selectedMarks.length === 0 && (
                          <p className="text-xs text-muted-foreground mt-3">
                            Log your first assessment on the Marks tab to see progress here.
                          </p>
                        )}
                        {selectedMarks.length > 0 && selectedAvg < selectedGoal && (
                          <p className="text-xs mt-3" style={{ color: AMBER }}>
                            {selectedGoal - selectedAvg}% below your target — the AI will prioritize {selectedSubject} in your plans.
                          </p>
                        )}
                        {selectedMarks.length > 0 && selectedAvg >= selectedGoal && (
                          <p className="text-xs mt-3" style={{ color: TEAL }}>
                            You're meeting your target. Keep it up!
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* ── CHAPTERS TAB ──────────────────────────────── */}
                {drawerTab === "chapters" && (
                  <div className="space-y-5">
                    <p className="text-sm text-muted-foreground">
                      Flag chapters or topics you're finding difficult. The AI will include targeted practice for these in your daily plan.
                    </p>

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
                                  "text-xs px-3 py-1.5 rounded-xl border transition-all",
                                  isSelected
                                    ? "bg-amber-500/10 text-amber-400 border-amber-400/30 font-medium"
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

                    <div>
                      <p className="editorial-label mb-3">Add a custom chapter</p>
                      <div className="flex gap-2">
                        <input
                          className="flex-1 bg-card border border-border rounded-xl px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary/50 transition-colors"
                          placeholder="e.g. Integration by Parts…"
                          value={customInput}
                          onChange={(e) => setCustomInput(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && addCustomChapter()}
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          className="rounded-xl"
                          onClick={addCustomChapter}
                          disabled={!customInput.trim()}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>

                    {selectedChapters.length > 0 && (
                      <div>
                        <p className="editorial-label mb-3">Flagged ({selectedChapters.length})</p>
                        <div className="space-y-1.5">
                          {selectedChapters.map((ch) => (
                            <div key={ch} className="flex items-center gap-2 py-2 px-3 rounded-xl" style={{ background: `${AMBER}10`, border: `1px solid ${AMBER}25` }}>
                              <span className="text-sm text-foreground flex-1">{ch}</span>
                              <button onClick={() => toggleChapter(ch)} className="w-5 h-5 flex items-center justify-center hover:opacity-70">
                                <X className="w-3 h-3 text-muted-foreground" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {selectedChapters.length === 0 && suggestions.length === 0 && (
                      <div className="flex flex-col items-center justify-center py-10 text-center gap-2">
                        <BookOpen className="w-8 h-8 text-muted-foreground/40" />
                        <p className="text-sm text-muted-foreground">No chapters flagged yet.</p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Drawer footer */}
              <div className="px-6 py-4 border-t border-border flex gap-3">
                <Button
                  className="flex-1 rounded-xl"
                  onClick={saveAll}
                  disabled={updateProfile.isPending}
                >
                  {updateProfile.isPending ? "Saving…" : "Save & update AI plan"}
                </Button>
                <Button
                  variant="outline"
                  className="rounded-xl"
                  onClick={() => setSelectedSubject(null)}
                >
                  Discard
                </Button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </Layout>
  );
}
