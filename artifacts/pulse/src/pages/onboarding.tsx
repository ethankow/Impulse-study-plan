import { useMemo, useState } from "react";
import { useLocation } from "wouter";
import { useCreateProfile } from "@workspace/api-client-react";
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
import { CalendarDays, Check, ChevronLeft, ChevronRight, Plus, Zap, X } from "lucide-react";
import { format } from "date-fns";

const LEVELS = ["Primary", "Lower Secondary", "Upper Secondary", "Pre-University", "University", "Professional"];
const EDUCATION_SYSTEMS = ["SPM", "IGCSE"] as const;
const SYSTEM_SUBJECTS: Record<string, string[]> = {
  SPM: ["Bahasa Melayu", "English", "Mathematics", "Additional Mathematics", "Sejarah", "Science", "Physics", "Chemistry", "Biology", "Geography", "Accounts", "Economics", "Business", "Art", "Islamic Studies"],
  IGCSE: ["English", "Mathematics", "Additional Mathematics", "Biology", "Chemistry", "Physics", "Business Studies", "Economics", "Computer Science", "History", "Geography", "Art & Design", "Malay", "Chinese", "French"],
};

export default function Onboarding() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [step, setStep] = useState(0);

  const [name, setName] = useState("");
  const [educationSystem, setEducationSystem] = useState<string>("");
  const [level, setLevel] = useState("");
  const [subjects, setSubjects] = useState<string[]>([]);
  const [goals, setGoals] = useState<string[]>([]);
  const [deadlines, setDeadlines] = useState<string[]>([]);
  const [dailyStudyHours, setDailyStudyHours] = useState(4);
  const [goalInput, setGoalInput] = useState("");
  const [deadlineInput, setDeadlineInput] = useState("");
  const [deadlineDate, setDeadlineDate] = useState<Date | undefined>(undefined);
  const [otherSubjectInput, setOtherSubjectInput] = useState("");

  const createProfile = useCreateProfile();
  const subjectChoices = useMemo(() => (educationSystem ? SYSTEM_SUBJECTS[educationSystem] : []), [educationSystem]);

  const toggleSubject = (subject: string) => {
    setSubjects((prev) => prev.includes(subject) ? prev.filter((s) => s !== subject) : [...prev, subject]);
  };

  const addOtherSubject = () => {
    const trimmed = otherSubjectInput.trim();
    if (trimmed && !subjects.includes(trimmed)) {
      setSubjects((prev) => [...prev, trimmed]);
      setOtherSubjectInput("");
    }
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
      toast({ title: `Welcome to Pulse, ${name}! 🎉` });
      setLocation("/home");
    } catch (err: any) {
      const msg = err?.response?.data?.error || "Failed to create profile";
      toast({ title: msg, variant: "destructive" });
    }
  };

  const steps = [
    {
      title: "What should we call you?",
      subtitle: "Pulse personalises everything around you.",
      content: (
        <div className="space-y-4 max-w-sm">
          <Label className="text-sm text-muted-foreground">Your name</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Aisha" className="text-lg h-14 rounded-2xl" autoFocus onKeyDown={(e) => e.key === "Enter" && name.trim() && setStep(1)} />
        </div>
      ),
      canProceed: name.trim().length > 0,
    },
    {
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
              <Input
                value={otherSubjectInput}
                onChange={(e) => setOtherSubjectInput(e.target.value)}
                placeholder="e.g. Tamil, Further Maths..."
                className="rounded-2xl"
                onKeyDown={(e) => e.key === "Enter" && addOtherSubject()}
              />
              <Button size="icon" onClick={addOtherSubject} className="rounded-2xl shrink-0" disabled={!otherSubjectInput.trim()}>
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {subjects.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">{subjects.length} selected</p>
              <div className="flex flex-wrap gap-2">
                {subjects
                  .filter((s) => !subjectChoices.includes(s))
                  .map((s) => (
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

  return (
    <Layout showNav={false}>
      <div className="min-h-screen flex">
        <div className="w-72 shrink-0 bg-muted/30 border-r border-border p-8 flex flex-col">
          <div className="flex items-center gap-2 mb-12">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <Zap className="w-4.5 h-4.5 text-white" strokeWidth={2.5} />
            </div>
            <span className="text-lg font-semibold">Pulse</span>
          </div>
          <div className="space-y-1 flex-1">
            {steps.map((s, i) => (
              <div key={i} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all ${i === step ? "text-primary font-medium" : i < step ? "text-foreground" : "text-muted-foreground"}`}>
                <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[10px] font-bold border-2 transition-all ${i < step ? "bg-primary border-primary text-white" : i === step ? "border-primary text-primary" : "border-muted-foreground/40 text-muted-foreground"}`}>
                  {i < step ? <Check className="w-2.5 h-2.5" /> : i + 1}
                </div>
                {s.title.split(" ").slice(0, 4).join(" ")}…
              </div>
            ))}
          </div>
        </div>

        <div className="flex-1 flex flex-col p-12">
          <div className="mb-8">
            <div className="flex gap-1.5 mb-4 max-w-xs">
              {steps.map((_, i) => <div key={i} className={`h-1 flex-1 rounded-full transition-all duration-300 ${i <= step ? "bg-primary" : "bg-border"}`} />)}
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

          <div className="mt-8 flex items-center gap-3">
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
              <Button className="h-12 px-8 rounded-2xl text-base" onClick={handleSubmit} disabled={createProfile.isPending}>
                {createProfile.isPending ? "Setting up..." : "Start my journey 🚀"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
