import { useMemo, useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useCreateProfile, useUpdateProfile, useGetProfile } from "@workspace/api-client-react";
import { motion, AnimatePresence } from "framer-motion";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import { CalendarDays, Check, ChevronLeft, ChevronRight, Plus, Zap, X, Target, BookOpen } from "lucide-react";
import { format } from "date-fns";

const LEVELS = ["Primary", "Lower Secondary", "Upper Secondary"];
const EDUCATION_SYSTEMS = ["SPM", "IGCSE"] as const;
const SYSTEM_SUBJECTS: Record<string, string[]> = {
  SPM: ["Bahasa Melayu", "English First Language", "English Second Language", "Mandarin Second Language", "Mandarin Foreign Language", "Malay Foreign Language", "Mathematics", "Additional Mathematics", "Sejarah", "Science", "Physics", "Chemistry", "Biology", "Geography", "Accounts", "Economics", "Business", "Art", "Islamic Studies"],
  IGCSE: ["English First Language", "English Second Language", "Mandarin Second Language", "Mandarin Foreign Language", "Malay Foreign Language", "Mathematics", "Additional Mathematics", "Biology", "Chemistry", "Physics", "Business Studies", "Economics", "Computer Science", "History", "Geography", "Art & Design"],
};
const CHAPTER_SUGGESTIONS: Record<string, string[]> = {
  Mathematics: ["Algebra", "Calculus", "Trigonometry", "Statistics", "Geometry", "Vectors", "Complex Numbers", "Probability"],
  "Additional Mathematics": ["Functions", "Quadratics", "Indices & Logarithms", "Coordinate Geometry", "Vectors", "Trigonometry", "Differentiation", "Integration"],
  Physics: ["Mechanics", "Waves", "Thermodynamics", "Electromagnetism", "Quantum Mechanics", "Optics", "Nuclear Physics"],
  Chemistry: ["Organic Chemistry", "Inorganic Chemistry", "Thermodynamics", "Kinetics", "Electrochemistry", "Acid-Base"],
  Biology: ["Cell Biology", "Genetics", "Evolution", "Ecology", "Physiology", "Biochemistry", "Microbiology"],
  History: ["Ancient History", "Modern History", "World Wars", "Political Revolutions", "Economic History"],
  Literature: ["Poetry Analysis", "Novel Study", "Essay Writing", "Drama", "Literary Devices", "Context & Theme"],
  Economics: ["Microeconomics", "Macroeconomics", "International Trade", "Market Structures", "Fiscal Policy"],
  "Computer Science": ["Algorithms", "Data Structures", "Databases", "Networks", "OOP", "Recursion", "Complexity"],
  Geography: ["Physical Geography", "Human Geography", "Climatology", "Urbanisation", "Population"],
  Psychology: ["Cognition", "Social Psychology", "Developmental", "Abnormal Psychology", "Research Methods"],
  "Business Studies": ["Marketing", "Finance", "Operations", "HR", "Business Strategy", "Economics of Business"],
  Sejarah: ["Kemerdekaan", "Pembentukan Malaysia", "Zaman Penjajahan", "Tamadun Awal", "Sistem Pemerintahan"],
  "Bahasa Melayu": ["Karangan", "Rumusan", "Teks Sastera", "Tatabahasa", "Komsas"],
};

const STEP_LABELS = [
  "Your name",
  "Education system",
  "Academic level",
  "Your subjects",
  "Target grades",
  "Weak chapters",
  "Your goals",
  "Upcoming deadlines",
  "Daily study hours",
];

export default function Onboarding() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [step, setStep] = useState(0);

  const [name, setName] = useState("");
  const [educationSystem, setEducationSystem] = useState<string>("");
  const [level, setLevel] = useState("");
  const [subjects, setSubjects] = useState<string[]>([]);
  const [subjectGoals, setSubjectGoals] = useState<Record<string, number>>({});
  const [subjectChapters, setSubjectChapters] = useState<Record<string, string[]>>({});
  const [goals, setGoals] = useState<string[]>([]);
  const [deadlines, setDeadlines] = useState<string[]>([]);
  const [dailyStudyHours, setDailyStudyHours] = useState(4);
  const [goalInput, setGoalInput] = useState("");
  const [deadlineInput, setDeadlineInput] = useState("");
  const [deadlineDate, setDeadlineDate] = useState<Date | undefined>(undefined);
  const [otherSubjectInput, setOtherSubjectInput] = useState("");
  const [customChapterInput, setCustomChapterInput] = useState<Record<string, string>>({});
  const [activeChapterSubject, setActiveChapterSubject] = useState<string | null>(null);

  const createProfile = useCreateProfile();
  const updateProfile = useUpdateProfile();
  const { data: existingProfile, isLoading: isProfileLoading } = useGetProfile();
  const subjectChoices = useMemo(() => (educationSystem ? SYSTEM_SUBJECTS[educationSystem] : []), [educationSystem]);

  useEffect(() => {
    if (!isProfileLoading && existingProfile) {
      setLocation("/home");
    }
  }, [existingProfile, isProfileLoading, setLocation]);

  const toggleSubject = (subject: string) => {
    setSubjects((prev) => {
      const next = prev.includes(subject) ? prev.filter((s) => s !== subject) : [...prev, subject];
      if (!prev.includes(subject) && subjectGoals[subject] === undefined) {
        setSubjectGoals((g) => ({ ...g, [subject]: 75 }));
      }
      return next;
    });
  };

  const addOtherSubject = () => {
    const trimmed = otherSubjectInput.trim();
    if (trimmed && !subjects.includes(trimmed)) {
      setSubjects((prev) => [...prev, trimmed]);
      setSubjectGoals((g) => ({ ...g, [trimmed]: 75 }));
      setOtherSubjectInput("");
    }
  };

  const setGoalForSubject = (subject: string, value: number) => {
    setSubjectGoals((prev) => ({ ...prev, [subject]: value }));
  };

  const toggleChapter = (subject: string, chapter: string) => {
    setSubjectChapters((prev) => {
      const current = prev[subject] ?? [];
      const next = current.includes(chapter)
        ? current.filter((c) => c !== chapter)
        : [...current, chapter];
      return { ...prev, [subject]: next };
    });
  };

  const addCustomChapter = (subject: string) => {
    const val = (customChapterInput[subject] ?? "").trim();
    if (!val) return;
    setSubjectChapters((prev) => {
      const current = prev[subject] ?? [];
      if (current.includes(val)) return prev;
      return { ...prev, [subject]: [...current, val] };
    });
    setCustomChapterInput((prev) => ({ ...prev, [subject]: "" }));
  };

  const addGoal = () => {
    if (goalInput.trim() && !goals.includes(goalInput.trim())) {
      setGoals([...goals, goalInput.trim()]);
      setGoalInput("");
    }
  };

  const addDeadline = () => {
    if (!deadlineInput.trim() || !deadlineDate) return;
    setDeadlines([...deadlines, `${format(deadlineDate, "yyyy-MM-dd")} · ${deadlineInput.trim()}`]);
    setDeadlineInput("");
    setDeadlineDate(undefined);
  };

  const handleSubmit = async () => {
    try {
      await createProfile.mutateAsync({
        data: { name, level: `${educationSystem} · ${level}`, subjects, goals, deadlines, dailyStudyHours },
      });
      const hasGoals = Object.keys(subjectGoals).length > 0;
      const hasChapters = Object.values(subjectChapters).some((c) => c.length > 0);
      if (hasGoals || hasChapters) {
        await updateProfile.mutateAsync({
          data: {
            ...(hasGoals ? { subjectGoals } : {}),
            ...(hasChapters ? { subjectChapters } : {}),
          },
        });
      }
      toast({ title: `Welcome to Impulse, ${name}! 🎉` });
      setLocation("/home");
    } catch (err: any) {
      if (err?.data?.error === "Profile already exists") {
        setLocation("/home");
        return;
      }
      const msg = err?.data?.error || err?.message || "Failed to create profile";
      toast({ title: msg, variant: "destructive" });
    }
  };

  const goalColor = (pct: number) =>
    pct >= 85 ? "#00c9a7" : pct >= 70 ? "#f5a623" : "#e05555";

  const totalChaptersFlagged = Object.values(subjectChapters).reduce((s, c) => s + c.length, 0);

  const steps = [
    {
      label: STEP_LABELS[0],
      title: "What should we call you?",
      subtitle: "Impulse personalises everything around you.",
      content: (
        <div className="space-y-4 max-w-sm">
          <Label className="text-sm text-muted-foreground">Your name</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Aisha" className="text-lg h-14 rounded-2xl" autoFocus onKeyDown={(e) => e.key === "Enter" && name.trim() && setStep(1)} />
        </div>
      ),
      canProceed: name.trim().length > 0,
    },
    {
      label: STEP_LABELS[1],
      title: "Which education system are you in?",
      subtitle: "This determines your subject list and plan style.",
      content: (
        <div className="grid grid-cols-2 gap-4 max-w-sm">
          {EDUCATION_SYSTEMS.map((sys) => (
            <button key={sys} onClick={() => { setEducationSystem(sys); setSubjects([]); }} className={`p-6 rounded-2xl border-2 text-left font-semibold text-lg transition-all ${educationSystem === sys ? "border-primary bg-primary/10 text-primary" : "border-border bg-card hover:border-primary/50"}`}>
              {sys}
            </button>
          ))}
        </div>
      ),
      canProceed: !!educationSystem,
    },
    {
      label: STEP_LABELS[2],
      title: "What academic level are you at?",
      subtitle: "This calibrates the depth and difficulty of your tasks.",
      content: (
        <div className="grid grid-cols-2 gap-3 max-w-md">
          {LEVELS.map((l) => (
            <button key={l} onClick={() => setLevel(l)} className={`p-4 rounded-2xl border-2 text-left font-medium transition-all ${level === l ? "border-primary bg-primary/10 text-primary" : "border-border bg-card hover:border-primary/50"}`}>
              {l}
            </button>
          ))}
        </div>
      ),
      canProceed: !!level,
    },
    {
      label: STEP_LABELS[3],
      title: "Pick your subjects",
      subtitle: "Tap to select — or add your own.",
      content: (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 max-w-2xl">
            {subjectChoices.map((subject) => (
              <button key={subject} onClick={() => toggleSubject(subject)} className={`flex items-center gap-1.5 px-4 py-2 rounded-full border-2 text-sm font-medium transition-all ${subjects.includes(subject) ? "border-primary bg-primary/10 text-primary" : "border-border bg-card hover:border-primary/40"}`}>
                {subjects.includes(subject) && <Check className="w-3.5 h-3.5" />}
                {subject}
              </button>
            ))}
          </div>
          <div className="max-w-sm space-y-2 pt-2">
            <Label className="text-sm text-muted-foreground">Other subject (type your own)</Label>
            <div className="flex gap-2">
              <Input value={otherSubjectInput} onChange={(e) => setOtherSubjectInput(e.target.value)} placeholder="e.g. Tamil, Further Maths..." className="rounded-2xl" onKeyDown={(e) => e.key === "Enter" && addOtherSubject()} />
              <Button size="icon" onClick={addOtherSubject} className="rounded-2xl shrink-0" disabled={!otherSubjectInput.trim()}><Plus className="w-4 h-4" /></Button>
            </div>
          </div>
          {subjects.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">{subjects.length} selected</p>
              <div className="flex flex-wrap gap-2">
                {subjects.filter((s) => !subjectChoices.includes(s)).map((s) => (
                  <Badge key={s} variant="secondary" className="px-3 py-1.5 text-sm rounded-full gap-2 bg-primary/10 text-primary border border-primary/30">
                    {s}
                    <button onClick={() => setSubjects(subjects.filter((x) => x !== s))}><X className="w-3 h-3" /></button>
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      ),
      canProceed: subjects.length > 0,
    },
    {
      label: STEP_LABELS[4],
      title: "Set a target grade for each subject",
      subtitle: "We'll track your progress and push you toward these in every plan.",
      icon: <Target className="w-5 h-5 text-primary" />,
      content: (
        <div className="space-y-4 max-w-lg">
          {subjects.map((subject) => {
            const pct = subjectGoals[subject] ?? 75;
            const color = goalColor(pct);
            return (
              <div key={subject} className="bg-card border border-border rounded-2xl px-5 py-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="font-medium text-sm text-foreground">{subject}</span>
                  <span className="text-2xl font-bold tabular-nums" style={{ color }}>{pct}%</span>
                </div>
                <Slider
                  value={[pct]}
                  onValueChange={([v]) => setGoalForSubject(subject, v)}
                  min={50}
                  max={100}
                  step={5}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-muted-foreground mt-1.5">
                  <span>50%</span>
                  <span className="text-[10px]" style={{ color }}>
                    {pct >= 85 ? "Distinction" : pct >= 70 ? "Credit" : "Pass"}
                  </span>
                  <span>100%</span>
                </div>
              </div>
            );
          })}
        </div>
      ),
      canProceed: true,
    },
    {
      label: STEP_LABELS[5],
      title: "Flag any topics you're struggling with",
      subtitle: "Impulse will prioritise these in your daily plan. You can always update this later.",
      icon: <BookOpen className="w-5 h-5 text-primary" />,
      content: (
        <div className="space-y-5 max-w-lg">
          {subjects.map((subject) => {
            const suggestions = CHAPTER_SUGGESTIONS[subject] ?? [];
            const flagged = subjectChapters[subject] ?? [];
            const isActive = activeChapterSubject === subject;
            return (
              <div key={subject} className="bg-card border border-border rounded-2xl overflow-hidden">
                <button
                  className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-muted/30 transition-colors"
                  onClick={() => setActiveChapterSubject(isActive ? null : subject)}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">{subject}</span>
                    {flagged.length > 0 && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "rgba(245,166,35,0.12)", color: "#f5a623" }}>
                        {flagged.length} flagged
                      </span>
                    )}
                  </div>
                  <ChevronRight className={`w-4 h-4 text-muted-foreground transition-transform ${isActive ? "rotate-90" : ""}`} />
                </button>
                <AnimatePresence>
                  {isActive && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="px-5 pb-4 space-y-3 border-t border-border pt-3">
                        {suggestions.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {suggestions.map((ch) => (
                              <button
                                key={ch}
                                onClick={() => toggleChapter(subject, ch)}
                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium transition-all ${flagged.includes(ch) ? "border-amber-500/60 bg-amber-500/10 text-amber-400" : "border-border bg-muted/30 text-muted-foreground hover:border-border/80"}`}
                              >
                                {flagged.includes(ch) && <Check className="w-3 h-3" />}
                                {ch}
                              </button>
                            ))}
                          </div>
                        )}
                        <div className="flex gap-2">
                          <Input
                            value={customChapterInput[subject] ?? ""}
                            onChange={(e) => setCustomChapterInput((prev) => ({ ...prev, [subject]: e.target.value }))}
                            placeholder="Add a topic..."
                            className="rounded-xl text-sm h-9"
                            onKeyDown={(e) => e.key === "Enter" && addCustomChapter(subject)}
                          />
                          <Button size="sm" variant="outline" onClick={() => addCustomChapter(subject)} className="rounded-xl h-9 px-3" disabled={!(customChapterInput[subject] ?? "").trim()}>
                            <Plus className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                        {flagged.filter((c) => !suggestions.includes(c)).length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {flagged.filter((c) => !suggestions.includes(c)).map((c) => (
                              <Badge key={c} variant="secondary" className="text-xs rounded-full gap-1.5 px-2.5 py-1" style={{ background: "rgba(245,166,35,0.1)", color: "#f5a623", borderColor: "rgba(245,166,35,0.3)" }}>
                                {c}
                                <button onClick={() => toggleChapter(subject, c)}><X className="w-2.5 h-2.5" /></button>
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
          {totalChaptersFlagged === 0 && (
            <p className="text-xs text-muted-foreground text-center py-1">No chapters flagged yet — you can skip this and add them anytime from the Subjects page.</p>
          )}
        </div>
      ),
      canProceed: true,
    },
    {
      label: STEP_LABELS[6],
      title: "What are your goals?",
      subtitle: "Short or long term — whatever motivates you.",
      content: (
        <div className="space-y-4 max-w-lg">
          <div className="flex gap-2">
            <Input value={goalInput} onChange={(e) => setGoalInput(e.target.value)} placeholder="e.g. Improve my Chemistry grade" className="rounded-2xl" onKeyDown={(e) => e.key === "Enter" && addGoal()} />
            <Button size="icon" onClick={addGoal} className="rounded-2xl shrink-0"><Plus className="w-4 h-4" /></Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {goals.map((g) => <Badge key={g} variant="secondary" className="px-3 py-1.5 text-sm rounded-full gap-2">{g}<button onClick={() => setGoals(goals.filter((x) => x !== g))}><X className="w-3 h-3" /></button></Badge>)}
          </div>
        </div>
      ),
      canProceed: goals.length > 0,
    },
    {
      label: STEP_LABELS[7],
      title: "Add upcoming deadlines",
      subtitle: "We'll factor urgency into your daily plan.",
      content: (
        <div className="space-y-4 max-w-lg">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-sm text-muted-foreground">Deadline name</Label>
              <Input value={deadlineInput} onChange={(e) => setDeadlineInput(e.target.value)} placeholder="e.g. Chemistry Paper 2" className="rounded-2xl" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm text-muted-foreground">Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-start rounded-2xl font-normal">
                    <CalendarDays className="mr-2 h-4 w-4" />
                    {deadlineDate ? format(deadlineDate, "PPP") : "Choose date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={deadlineDate} onSelect={setDeadlineDate} initialFocus />
                </PopoverContent>
              </Popover>
            </div>
          </div>
          <Button variant="secondary" onClick={addDeadline} disabled={!deadlineInput.trim() || !deadlineDate} className="rounded-2xl">Add deadline</Button>
          <div className="flex flex-wrap gap-2">
            {deadlines.map((d) => <Badge key={d} variant="secondary" className="px-3 py-1.5 text-sm rounded-full gap-2">{d}<button onClick={() => setDeadlines(deadlines.filter((x) => x !== d))}><X className="w-3 h-3" /></button></Badge>)}
          </div>
        </div>
      ),
      canProceed: true,
    },
    {
      label: STEP_LABELS[8],
      title: "How many hours do you study daily?",
      subtitle: "Be honest — we'll build sustainable habits.",
      content: (
        <div className="space-y-8 max-w-sm">
          <div className="text-center"><span className="text-7xl font-bold text-primary">{dailyStudyHours}</span><span className="text-2xl text-muted-foreground ml-2">hrs / day</span></div>
          <Slider value={[dailyStudyHours]} onValueChange={([v]) => setDailyStudyHours(v)} min={1} max={12} step={0.5} className="w-full" />
          <div className="flex justify-between text-sm text-muted-foreground"><span>1 hr</span><span>12 hrs</span></div>
        </div>
      ),
      canProceed: true,
    },
  ];

  const currentStep = steps[step];
  const isPending = createProfile.isPending || updateProfile.isPending;

  return (
    <Layout showNav={false}>
      <div className="min-h-screen flex">
        <div className="w-64 shrink-0 bg-muted/30 border-r border-border p-8 flex flex-col">
          <div className="flex items-center gap-2 mb-10">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <Zap className="w-4.5 h-4.5 text-white" strokeWidth={2.5} />
            </div>
            <span className="text-lg font-semibold">Impulse</span>
          </div>
          <div className="space-y-0.5 flex-1">
            {steps.map((s, i) => (
              <div key={i} className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm transition-all ${i === step ? "text-primary font-medium bg-primary/5" : i < step ? "text-foreground" : "text-muted-foreground"}`}>
                <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[10px] font-bold border-2 transition-all ${i < step ? "bg-primary border-primary text-white" : i === step ? "border-primary text-primary" : "border-muted-foreground/30 text-muted-foreground"}`}>
                  {i < step ? <Check className="w-2.5 h-2.5" /> : i + 1}
                </div>
                <span className="truncate">{s.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex-1 flex flex-col p-12 overflow-y-auto">
          <div className="mb-8">
            <div className="flex gap-1 mb-4 max-w-xs">
              {steps.map((_, i) => (
                <div key={i} className={`h-1 flex-1 rounded-full transition-all duration-300 ${i <= step ? "bg-primary" : "bg-border"}`} />
              ))}
            </div>
            <p className="text-xs text-muted-foreground">Step {step + 1} of {steps.length}</p>
          </div>

          <div className="flex-1">
            <AnimatePresence mode="wait">
              <motion.div key={step} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}>
                <h1 className="text-3xl font-semibold mb-2">{currentStep.title}</h1>
                <p className="text-muted-foreground mb-8">{currentStep.subtitle}</p>
                {currentStep.content}
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="mt-10 flex items-center gap-3">
            {step > 0 && (
              <Button variant="outline" className="h-12 px-6 rounded-2xl text-base" onClick={() => setStep(step - 1)}>
                <ChevronLeft className="mr-2 w-4 h-4" /> Back
              </Button>
            )}
            {step < steps.length - 1 ? (
              <Button className="h-12 px-8 rounded-2xl text-base" onClick={() => setStep(step + 1)} disabled={!currentStep.canProceed}>
                Continue <ChevronRight className="ml-2 w-4 h-4" />
              </Button>
            ) : (
              <Button className="h-12 px-8 rounded-2xl text-base" onClick={handleSubmit} disabled={isPending}>
                {isPending ? "Setting up..." : "Start my journey 🚀"}
              </Button>
            )}
            {(step === 5) && (
              <Button variant="ghost" className="h-12 px-5 rounded-2xl text-sm text-muted-foreground" onClick={() => setStep(step + 1)}>
                Skip for now
              </Button>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
