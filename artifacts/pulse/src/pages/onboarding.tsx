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
import { CalendarDays, Check, ChevronRight, Plus, X } from "lucide-react";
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

  const createProfile = useCreateProfile();

  const subjectChoices = useMemo(() => (educationSystem ? SYSTEM_SUBJECTS[educationSystem] : []), [educationSystem]);

  const toggleSelect = (value: string, list: string[], setList: (v: string[]) => void) => {
    setList(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  };

  const addGoal = () => {
    if (goalInput.trim() && !goals.includes(goalInput.trim())) {
      setGoals([...goals, goalInput.trim()]);
      setGoalInput("");
    }
  };

  const addDeadline = () => {
    if (!deadlineInput.trim() || !deadlineDate) return;
    const formatted = `${format(deadlineDate, "yyyy-MM-dd")} · ${deadlineInput.trim()}`;
    setDeadlines([...deadlines, formatted]);
    setDeadlineInput("");
    setDeadlineDate(undefined);
  };

  const handleSubmit = async () => {
    try {
      await createProfile.mutateAsync({
        data: { name, level: `${educationSystem} · ${level}`, subjects, goals, deadlines, dailyStudyHours },
      });
      toast({ title: `Welcome to Pulse, ${name}!` });
      setLocation("/");
    } catch {
      toast({ title: "Failed to create profile", variant: "destructive" });
    }
  };

  const steps = [
    {
      title: "What should we call you?",
      subtitle: "Pulse adapts everything to you personally.",
      content: (
        <div className="space-y-4">
          <Label htmlFor="name" className="text-base text-muted-foreground">Your name</Label>
          <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Aisha" className="text-lg h-14 rounded-2xl border-border bg-card" autoFocus />
        </div>
      ),
      canProceed: name.trim().length > 0,
    },
    {
      title: "Which education system are you in?",
      subtitle: "This shapes the subjects and study plan.",
      content: (
        <div className="grid grid-cols-2 gap-3">
          {EDUCATION_SYSTEMS.map((system) => (
            <button key={system} onClick={() => { setEducationSystem(system); setSubjects([]); }} className={`p-4 rounded-2xl border text-left transition-all font-medium ${educationSystem === system ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-foreground hover:border-primary/50"}`}>
              {system}
            </button>
          ))}
        </div>
      ),
      canProceed: educationSystem.length > 0,
    },
    {
      title: "What academic level are you at?",
      subtitle: "This helps set the right task depth.",
      content: (
        <div className="grid grid-cols-2 gap-3">
          {LEVELS.map((item) => (
            <button key={item} onClick={() => setLevel(item)} className={`p-4 rounded-2xl border text-left transition-all font-medium ${level === item ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-foreground hover:border-primary/50"}`}>
              {item}
            </button>
          ))}
        </div>
      ),
      canProceed: level.length > 0,
    },
    {
      title: "Pick your subjects",
      subtitle: "Tap to select. No typing needed.",
      content: (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {subjectChoices.map((subject) => (
              <button key={subject} onClick={() => toggleSelect(subject, subjects, setSubjects)} className={`px-3 py-2 rounded-full border text-sm transition-all ${subjects.includes(subject) ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-foreground hover:border-primary/40"}`}>
                {subjects.includes(subject) && <Check className="inline w-3 h-3 mr-1" />}
                {subject}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Selected: {subjects.length}</p>
        </div>
      ),
      canProceed: subjects.length > 0,
    },
    {
      title: "What are your goals?",
      subtitle: "You can keep this short.",
      content: (
        <div className="space-y-4">
          <div className="flex gap-2">
            <Input value={goalInput} onChange={(e) => setGoalInput(e.target.value)} placeholder="e.g. Improve biology grade" className="rounded-2xl border-border bg-card" onKeyDown={(e) => e.key === "Enter" && addGoal()} />
            <Button size="icon" onClick={addGoal} className="rounded-2xl shrink-0"><Plus className="w-4 h-4" /></Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {goals.map((g) => <Badge key={g} variant="secondary" className="px-3 py-1 text-sm rounded-full">{g}<button onClick={() => setGoals(goals.filter((item) => item !== g))} className="ml-2"><X className="w-3 h-3" /></button></Badge>)}
          </div>
        </div>
      ),
      canProceed: goals.length > 0,
    },
    {
      title: "Add deadlines",
      subtitle: "Pick dates from the calendar.",
      content: (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-2">
              <Label className="text-sm text-muted-foreground">Deadline name</Label>
              <Input value={deadlineInput} onChange={(e) => setDeadlineInput(e.target.value)} placeholder="e.g. Chemistry paper" className="rounded-2xl border-border bg-card" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm text-muted-foreground">Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-start rounded-2xl bg-card font-normal">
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
            {deadlines.map((d) => <Badge key={d} variant="secondary" className="px-3 py-1 text-sm rounded-full">{d}<button onClick={() => setDeadlines(deadlines.filter((item) => item !== d))} className="ml-2"><X className="w-3 h-3" /></button></Badge>)}
          </div>
        </div>
      ),
      canProceed: true,
    },
    {
      title: "How many hours do you study daily?",
      subtitle: "Be realistic — we'll build sustainable habits.",
      content: (
        <div className="space-y-8">
          <div className="text-center"><span className="text-6xl font-bold text-primary">{dailyStudyHours}</span><span className="text-2xl text-muted-foreground ml-2">hrs</span></div>
          <Slider value={[dailyStudyHours]} onValueChange={([v]) => setDailyStudyHours(v)} min={1} max={12} step={0.5} className="w-full" />
          <div className="flex justify-between text-sm text-muted-foreground"><span>1 hr</span><span>12 hrs</span></div>
        </div>
      ),
      canProceed: true,
    },
  ];

  const currentStep = steps[step];

  return (
    <Layout showBottomNav={false}>
      <div className="flex-1 flex flex-col p-6 max-w-3xl mx-auto w-full">
        <div className="mb-8"><div className="flex gap-1.5 mb-6">{steps.map((_, i) => <div key={i} className={`h-1 flex-1 rounded-full transition-all duration-300 ${i <= step ? "bg-primary" : "bg-border"}`} />)}</div><p className="text-sm text-muted-foreground mb-2">Step {step + 1} of {steps.length}</p></div>
        <AnimatePresence mode="wait"><motion.div key={step} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.25 }} className="flex-1 flex flex-col"><h1 className="text-2xl font-semibold text-foreground mb-2">{currentStep.title}</h1><p className="text-muted-foreground mb-8">{currentStep.subtitle}</p><div className="flex-1">{currentStep.content}</div></motion.div></AnimatePresence>
        <div className="mt-8">{step < steps.length - 1 ? <Button className="w-full h-14 rounded-2xl text-base" onClick={() => setStep(step + 1)} disabled={!currentStep.canProceed}>Continue<ChevronRight className="ml-2 w-4 h-4" /></Button> : <Button className="w-full h-14 rounded-2xl text-base" onClick={handleSubmit} disabled={createProfile.isPending}>{createProfile.isPending ? "Setting up..." : "Start my journey"}</Button>}</div>
      </div>
    </Layout>
  );
}
