import { useState, useEffect } from "react";
import { useGetProfile, useUpdateProfile } from "@workspace/api-client-react";
import { Layout } from "@/components/layout";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import {
  Check,
  Plus,
  X,
  Loader2,
  BookOpen,
  GraduationCap,
  Clock,
  Save,
} from "lucide-react";

const LEVELS = ["Primary", "Lower Secondary", "Upper Secondary"];
const EDUCATION_SYSTEMS = ["SPM", "IGCSE"] as const;
const SYSTEM_SUBJECTS: Record<string, string[]> = {
  SPM: ["Bahasa Melayu", "English First Language", "English Second Language", "Mandarin Second Language", "Mandarin Foreign Language", "Malay Foreign Language", "Mathematics", "Additional Mathematics", "Sejarah", "Science", "Physics", "Chemistry", "Biology", "Geography", "Accounts", "Economics", "Business", "Art", "Islamic Studies"],
  IGCSE: ["English First Language", "English Second Language", "Mandarin Second Language", "Mandarin Foreign Language", "Malay Foreign Language", "Mathematics", "Additional Mathematics", "Biology", "Chemistry", "Physics", "Business Studies", "Economics", "Computer Science", "History", "Geography", "Art & Design"],
};

export default function Settings() {
  const { toast } = useToast();
  const { data: profile, isLoading } = useGetProfile();
  const updateProfile = useUpdateProfile();

  const [educationSystem, setEducationSystem] = useState<string>("");
  const [level, setLevel] = useState<string>("");
  const [subjects, setSubjects] = useState<string[]>([]);
  const [dailyStudyHours, setDailyStudyHours] = useState(4);
  const [otherSubjectInput, setOtherSubjectInput] = useState("");
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    if (profile) {
      const parts = profile.level?.split(" · ") ?? [];
      const sys = parts[0] ?? "";
      const lvl = parts[1] ?? "";
      setEducationSystem(sys);
      setLevel(lvl);
      setSubjects(profile.subjects ?? []);
      setDailyStudyHours(profile.dailyStudyHours ?? 4);
    }
  }, [profile]);

  const subjectChoices = educationSystem ? (SYSTEM_SUBJECTS[educationSystem] ?? []) : [];

  const toggleSubject = (subject: string) => {
    setSubjects((prev) => prev.includes(subject) ? prev.filter((s) => s !== subject) : [...prev, subject]);
    setIsDirty(true);
  };

  const addOtherSubject = () => {
    const trimmed = otherSubjectInput.trim();
    if (trimmed && !subjects.includes(trimmed)) {
      setSubjects((prev) => [...prev, trimmed]);
      setOtherSubjectInput("");
      setIsDirty(true);
    }
  };

  const handleSave = async () => {
    try {
      await updateProfile.mutateAsync({
        data: {
          level: `${educationSystem} · ${level}`,
          subjects,
          dailyStudyHours,
        },
      });
      toast({ title: "Settings saved! ✅" });
      setIsDirty(false);
    } catch {
      toast({ title: "Failed to save settings", variant: "destructive" });
    }
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="flex-1 flex items-center justify-center min-h-screen">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="flex-1 flex flex-col min-h-screen">
        {/* Header */}
        <div className="shrink-0 px-8 pt-8 pb-5 border-b border-border bg-background">
          <div className="max-w-3xl mx-auto flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-semibold">Settings</h1>
              <p className="text-sm text-muted-foreground">Update your subjects, level, and study hours</p>
            </div>
            {isDirty && (
              <Button className="rounded-xl" onClick={handleSave} disabled={updateProfile.isPending}>
                {updateProfile.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                Save changes
              </Button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-8 py-6">
          <div className="max-w-3xl mx-auto space-y-8">

            {/* Education System */}
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-border bg-card p-6 space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <GraduationCap className="w-5 h-5 text-primary" />
                <h2 className="font-semibold text-base">Education System & Level</h2>
              </div>

              <div>
                <Label className="text-sm text-muted-foreground mb-3 block">Education System</Label>
                <div className="flex gap-3">
                  {EDUCATION_SYSTEMS.map((sys) => (
                    <button
                      key={sys}
                      onClick={() => { setEducationSystem(sys); setSubjects([]); setIsDirty(true); }}
                      className={`px-6 py-3 rounded-2xl border-2 font-semibold transition-all ${educationSystem === sys ? "border-primary bg-primary/10 text-primary" : "border-border bg-background hover:border-primary/50"}`}
                    >
                      {sys}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <Label className="text-sm text-muted-foreground mb-3 block">Academic Level</Label>
                <div className="grid grid-cols-3 gap-2">
                  {LEVELS.map((l) => (
                    <button
                      key={l}
                      onClick={() => { setLevel(l); setIsDirty(true); }}
                      className={`p-3 rounded-xl border-2 text-sm font-medium text-left transition-all ${level === l ? "border-primary bg-primary/10 text-primary" : "border-border bg-background hover:border-primary/50"}`}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>

            {/* Subjects */}
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="rounded-2xl border border-border bg-card p-6 space-y-4">
              <div className="flex items-center gap-2 mb-1">
                <BookOpen className="w-5 h-5 text-primary" />
                <h2 className="font-semibold text-base">Subjects</h2>
                {subjects.length > 0 && <Badge variant="secondary" className="ml-auto">{subjects.length} selected</Badge>}
              </div>

              {subjectChoices.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {subjectChoices.map((subject) => (
                    <button
                      key={subject}
                      onClick={() => toggleSubject(subject)}
                      className={`flex items-center gap-1.5 px-4 py-2 rounded-full border-2 text-sm font-medium transition-all ${subjects.includes(subject) ? "border-primary bg-primary/10 text-primary" : "border-border bg-background hover:border-primary/40"}`}
                    >
                      {subjects.includes(subject) && <Check className="w-3.5 h-3.5" />}
                      {subject}
                    </button>
                  ))}
                </div>
              )}

              <div className="pt-2">
                <Label className="text-sm text-muted-foreground mb-2 block">Add other subject</Label>
                <div className="flex gap-2 max-w-sm">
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

              {subjects.filter((s) => !subjectChoices.includes(s)).length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {subjects
                    .filter((s) => !subjectChoices.includes(s))
                    .map((s) => (
                      <Badge key={s} variant="secondary" className="px-3 py-1.5 text-sm rounded-full gap-2 bg-primary/10 text-primary border border-primary/30">
                        {s}
                        <button onClick={() => { setSubjects(subjects.filter((x) => x !== s)); setIsDirty(true); }}>
                          <X className="w-3 h-3" />
                        </button>
                      </Badge>
                    ))}
                </div>
              )}
            </motion.div>

            {/* Daily Study Hours */}
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="rounded-2xl border border-border bg-card p-6 space-y-4">
              <div className="flex items-center gap-2 mb-1">
                <Clock className="w-5 h-5 text-primary" />
                <h2 className="font-semibold text-base">Daily Study Hours</h2>
              </div>
              <div className="space-y-4">
                <div className="text-center">
                  <span className="text-5xl font-bold text-primary">{dailyStudyHours}</span>
                  <span className="text-xl text-muted-foreground ml-2">hrs / day</span>
                </div>
                <Slider
                  value={[dailyStudyHours]}
                  onValueChange={([v]) => { setDailyStudyHours(v); setIsDirty(true); }}
                  min={1}
                  max={12}
                  step={0.5}
                  className="w-full"
                />
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>1 hr</span><span>12 hrs</span>
                </div>
              </div>
            </motion.div>

            {isDirty && (
              <div className="pb-8">
                <Button className="w-full h-12 rounded-2xl text-base" onClick={handleSave} disabled={updateProfile.isPending}>
                  {updateProfile.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                  Save all changes
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
