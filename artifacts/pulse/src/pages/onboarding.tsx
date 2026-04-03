import { useState } from "react";
import { useLocation } from "wouter";
import { useCreateProfile } from "@workspace/api-client-react";
import { motion, AnimatePresence } from "framer-motion";
import { Layout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { X, Plus, ChevronRight } from "lucide-react";

const LEVELS = ["High School", "Undergraduate", "Postgraduate", "Professional"];

export default function Onboarding() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [step, setStep] = useState(0);

  const [name, setName] = useState("");
  const [level, setLevel] = useState("");
  const [subjectInput, setSubjectInput] = useState("");
  const [subjects, setSubjects] = useState<string[]>([]);
  const [goalInput, setGoalInput] = useState("");
  const [goals, setGoals] = useState<string[]>([]);
  const [deadlineInput, setDeadlineInput] = useState("");
  const [deadlines, setDeadlines] = useState<string[]>([]);
  const [dailyStudyHours, setDailyStudyHours] = useState(4);

  const createProfile = useCreateProfile();

  const addItem = (input: string, list: string[], setList: (v: string[]) => void, setInput: (v: string) => void) => {
    if (input.trim() && !list.includes(input.trim())) {
      setList([...list, input.trim()]);
      setInput("");
    }
  };

  const removeItem = (item: string, list: string[], setList: (v: string[]) => void) => {
    setList(list.filter((i) => i !== item));
  };

  const handleSubmit = async () => {
    try {
      await createProfile.mutateAsync({
        data: { name, level, subjects, goals, deadlines, dailyStudyHours },
      });
      toast({ title: `Welcome to Pulse, ${name}!` });
      setLocation("/");
    } catch (error) {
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
          <Input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Aisha"
            className="text-lg h-14 rounded-2xl border-border bg-card"
            onKeyDown={(e) => e.key === "Enter" && name.trim() && setStep(1)}
            autoFocus
          />
        </div>
      ),
      canProceed: name.trim().length > 0,
    },
    {
      title: "What stage are you at?",
      subtitle: "This helps calibrate the difficulty of your plans.",
      content: (
        <div className="grid grid-cols-2 gap-3">
          {LEVELS.map((l) => (
            <button
              key={l}
              onClick={() => setLevel(l)}
              className={`p-4 rounded-2xl border text-left transition-all font-medium ${
                level === l
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-card text-foreground hover:border-primary/50"
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      ),
      canProceed: level.length > 0,
    },
    {
      title: "What are you studying?",
      subtitle: "Add subjects or topics you're working on.",
      content: (
        <div className="space-y-4">
          <div className="flex gap-2">
            <Input
              value={subjectInput}
              onChange={(e) => setSubjectInput(e.target.value)}
              placeholder="e.g. Mathematics"
              className="rounded-2xl border-border bg-card"
              onKeyDown={(e) => e.key === "Enter" && addItem(subjectInput, subjects, setSubjects, setSubjectInput)}
            />
            <Button
              size="icon"
              onClick={() => addItem(subjectInput, subjects, setSubjects, setSubjectInput)}
              className="rounded-2xl shrink-0"
            >
              <Plus className="w-4 h-4" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {subjects.map((s) => (
              <Badge key={s} variant="secondary" className="px-3 py-1 text-sm rounded-full">
                {s}
                <button onClick={() => removeItem(s, subjects, setSubjects)} className="ml-2">
                  <X className="w-3 h-3" />
                </button>
              </Badge>
            ))}
          </div>
        </div>
      ),
      canProceed: subjects.length > 0,
    },
    {
      title: "What are your goals?",
      subtitle: "Short-term or long-term — whatever drives you.",
      content: (
        <div className="space-y-4">
          <div className="flex gap-2">
            <Input
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              placeholder="e.g. Pass my finals with a B+"
              className="rounded-2xl border-border bg-card"
              onKeyDown={(e) => e.key === "Enter" && addItem(goalInput, goals, setGoals, setGoalInput)}
            />
            <Button
              size="icon"
              onClick={() => addItem(goalInput, goals, setGoals, setGoalInput)}
              className="rounded-2xl shrink-0"
            >
              <Plus className="w-4 h-4" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {goals.map((g) => (
              <Badge key={g} variant="secondary" className="px-3 py-1 text-sm rounded-full">
                {g}
                <button onClick={() => removeItem(g, goals, setGoals)} className="ml-2">
                  <X className="w-3 h-3" />
                </button>
              </Badge>
            ))}
          </div>
        </div>
      ),
      canProceed: goals.length > 0,
    },
    {
      title: "Any upcoming deadlines?",
      subtitle: "Optional — helps prioritize your plan.",
      content: (
        <div className="space-y-4">
          <div className="flex gap-2">
            <Input
              value={deadlineInput}
              onChange={(e) => setDeadlineInput(e.target.value)}
              placeholder="e.g. Chemistry exam — Apr 15"
              className="rounded-2xl border-border bg-card"
              onKeyDown={(e) => e.key === "Enter" && addItem(deadlineInput, deadlines, setDeadlines, setDeadlineInput)}
            />
            <Button
              size="icon"
              onClick={() => addItem(deadlineInput, deadlines, setDeadlines, setDeadlineInput)}
              className="rounded-2xl shrink-0"
            >
              <Plus className="w-4 h-4" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {deadlines.map((d) => (
              <Badge key={d} variant="secondary" className="px-3 py-1 text-sm rounded-full">
                {d}
                <button onClick={() => removeItem(d, deadlines, setDeadlines)} className="ml-2">
                  <X className="w-3 h-3" />
                </button>
              </Badge>
            ))}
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
          <div className="text-center">
            <span className="text-6xl font-bold text-primary">{dailyStudyHours}</span>
            <span className="text-2xl text-muted-foreground ml-2">hrs</span>
          </div>
          <Slider
            value={[dailyStudyHours]}
            onValueChange={([v]) => setDailyStudyHours(v)}
            min={1}
            max={12}
            step={0.5}
            className="w-full"
          />
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>1 hr</span>
            <span>12 hrs</span>
          </div>
        </div>
      ),
      canProceed: true,
    },
  ];

  const currentStep = steps[step];

  return (
    <Layout showBottomNav={false}>
      <div className="flex-1 flex flex-col p-6">
        <div className="mb-8">
          <div className="flex gap-1.5 mb-6">
            {steps.map((_, i) => (
              <div
                key={i}
                className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                  i <= step ? "bg-primary" : "bg-border"
                }`}
              />
            ))}
          </div>
          <p className="text-sm text-muted-foreground mb-2">Step {step + 1} of {steps.length}</p>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -30 }}
            transition={{ duration: 0.25 }}
            className="flex-1 flex flex-col"
          >
            <h1 className="text-2xl font-semibold text-foreground mb-2">{currentStep.title}</h1>
            <p className="text-muted-foreground mb-8">{currentStep.subtitle}</p>
            <div className="flex-1">{currentStep.content}</div>
          </motion.div>
        </AnimatePresence>

        <div className="mt-8">
          {step < steps.length - 1 ? (
            <Button
              className="w-full h-14 rounded-2xl text-base"
              onClick={() => setStep(step + 1)}
              disabled={!currentStep.canProceed}
            >
              Continue
              <ChevronRight className="ml-2 w-4 h-4" />
            </Button>
          ) : (
            <Button
              className="w-full h-14 rounded-2xl text-base"
              onClick={handleSubmit}
              disabled={createProfile.isPending}
            >
              {createProfile.isPending ? "Setting up..." : "Start my journey"}
            </Button>
          )}
        </div>
      </div>
    </Layout>
  );
}
