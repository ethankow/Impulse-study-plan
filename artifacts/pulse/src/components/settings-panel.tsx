import { useState, useEffect } from "react";
import { useGetProfile, useUpdateProfile } from "@workspace/api-client-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { useTheme } from "next-themes";
import {
  CalendarDays,
  Check,
  Plus,
  X,
  Loader2,
  BookOpen,
  GraduationCap,
  Clock,
  Save,
  Sun,
  Moon,
  Settings,
  Shield,
  Bell,
} from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

const LEVELS = ["Primary", "Lower Secondary", "Upper Secondary", "Pre-University", "University", "Professional"];
const EDUCATION_SYSTEMS = ["SPM", "IGCSE"] as const;
const SYSTEM_SUBJECTS: Record<string, string[]> = {
  SPM: ["Bahasa Melayu", "English", "Mathematics", "Additional Mathematics", "Sejarah", "Science", "Physics", "Chemistry", "Biology", "Geography", "Accounts", "Economics", "Business", "Art", "Islamic Studies"],
  IGCSE: ["English", "Mathematics", "Additional Mathematics", "Biology", "Chemistry", "Physics", "Business Studies", "Economics", "Computer Science", "History", "Geography", "Art & Design", "Malay", "Chinese", "French"],
};

interface SettingsPanelProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsPanel({ open, onClose }: SettingsPanelProps) {
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();
  const isDark = theme === "dark";
  const { data: profile, isLoading } = useGetProfile({ query: { retry: false } });
  const updateProfile = useUpdateProfile();

  const [educationSystem, setEducationSystem] = useState<string>("");
  const [level, setLevel] = useState<string>("");
  const [profileSubjects, setProfileSubjects] = useState<string[]>([]);
  const [deadlines, setDeadlines] = useState<string[]>([]);
  const [dailyStudyHours, setDailyStudyHours] = useState(4);
  const [deadlineInput, setDeadlineInput] = useState("");
  const [deadlineDate, setDeadlineDate] = useState<Date | undefined>(undefined);
  const [otherSubjectInput, setOtherSubjectInput] = useState("");
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    if (profile) {
      const parts = profile.level?.split(" · ") ?? [];
      setEducationSystem(parts[0] ?? "");
      setLevel(parts[1] ?? "");
      setProfileSubjects(profile.subjects ?? []);
      setDeadlines(profile.deadlines ?? []);
      setDailyStudyHours(profile.dailyStudyHours ?? 4);
    }
  }, [profile]);

  const subjectChoices = educationSystem ? (SYSTEM_SUBJECTS[educationSystem] ?? []) : [];

  const toggleSubject = (subject: string) => {
    setProfileSubjects((prev) => prev.includes(subject) ? prev.filter((s) => s !== subject) : [...prev, subject]);
    setIsDirty(true);
  };

  const addOtherSubject = () => {
    const trimmed = otherSubjectInput.trim();
    if (trimmed && !profileSubjects.includes(trimmed)) {
      setProfileSubjects((prev) => [...prev, trimmed]);
      setOtherSubjectInput("");
      setIsDirty(true);
    }
  };

  const addDeadline = () => {
    if (!deadlineInput.trim() || !deadlineDate) return;
    const entry = `${format(deadlineDate, "yyyy-MM-dd")} · ${deadlineInput.trim()}`;
    setDeadlines((prev) => [...prev, entry]);
    setDeadlineInput("");
    setDeadlineDate(undefined);
    setIsDirty(true);
  };

  const removeDeadline = (d: string) => {
    setDeadlines((prev) => prev.filter((x) => x !== d));
    setIsDirty(true);
  };

  const handleSave = async () => {
    try {
      await updateProfile.mutateAsync({
        data: {
          level: `${educationSystem} · ${level}`,
          subjects: profileSubjects,
          deadlines,
          dailyStudyHours,
        },
      });
      toast({ title: "Settings saved" });
      setIsDirty(false);
    } catch {
      toast({ title: "Failed to save settings", variant: "destructive" });
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Panel */}
          <motion.div
            key="panel"
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 280 }}
            className="fixed left-52 top-0 h-full w-[420px] z-50 flex flex-col overflow-hidden"
            style={{
              background: "hsl(var(--card))",
              borderRight: "1px solid hsl(var(--border))",
              boxShadow: "4px 0 32px rgba(0,0,0,0.35)",
            }}
          >
            {/* Header */}
            <div className="shrink-0 flex items-center justify-between px-6 py-5 border-b border-border">
              <div className="flex items-center gap-2.5">
                <Settings className="w-4 h-4 text-primary" />
                <span className="font-semibold text-base">Settings</span>
              </div>
              <div className="flex items-center gap-2">
                {isDirty && (
                  <Button size="sm" className="rounded-xl h-8 text-xs" onClick={handleSave} disabled={updateProfile.isPending}>
                    {updateProfile.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <Save className="w-3.5 h-3.5 mr-1.5" />}
                    Save
                  </Button>
                )}
                <button
                  onClick={onClose}
                  className="w-7 h-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable content */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {isLoading ? (
                <div className="flex items-center justify-center py-20">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <>
                  {/* Appearance */}
                  <section className="space-y-3">
                    <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground uppercase tracking-wider">
                      <Sun className="w-3.5 h-3.5" />
                      <span>Appearance</span>
                    </div>
                    <div className="rounded-xl border border-border bg-background p-1 flex">
                      <button
                        onClick={() => setTheme("light")}
                        className={cn(
                          "flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-all",
                          !isDark ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <Sun className="w-3.5 h-3.5" /> Light
                      </button>
                      <button
                        onClick={() => setTheme("dark")}
                        className={cn(
                          "flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-all",
                          isDark ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <Moon className="w-3.5 h-3.5" /> Dark
                      </button>
                    </div>
                  </section>

                  {/* Notifications placeholder */}
                  <section className="space-y-3">
                    <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground uppercase tracking-wider">
                      <Bell className="w-3.5 h-3.5" />
                      <span>Notifications</span>
                    </div>
                    <div className="rounded-xl border border-border bg-background p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium">Study reminders</p>
                          <p className="text-xs text-muted-foreground mt-0.5">Daily nudges to keep your streak alive</p>
                        </div>
                        <span className="text-xs text-muted-foreground px-2 py-1 rounded-md border border-border">Coming soon</span>
                      </div>
                    </div>
                  </section>

                  {/* Education System & Level */}
                  <section className="space-y-3">
                    <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground uppercase tracking-wider">
                      <GraduationCap className="w-3.5 h-3.5" />
                      <span>Education</span>
                    </div>
                    <div className="rounded-xl border border-border bg-background p-4 space-y-4">
                      <div>
                        <Label className="text-xs text-muted-foreground mb-2 block">System</Label>
                        <div className="flex gap-2">
                          {EDUCATION_SYSTEMS.map((sys) => (
                            <button
                              key={sys}
                              onClick={() => { setEducationSystem(sys); setProfileSubjects([]); setIsDirty(true); }}
                              className={cn(
                                "flex-1 py-2 rounded-xl border-2 text-sm font-semibold transition-all",
                                educationSystem === sys ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-primary/50"
                              )}
                            >
                              {sys}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground mb-2 block">Level</Label>
                        <div className="grid grid-cols-2 gap-2">
                          {LEVELS.map((l) => (
                            <button
                              key={l}
                              onClick={() => { setLevel(l); setIsDirty(true); }}
                              className={cn(
                                "p-2.5 rounded-xl border-2 text-xs font-medium text-left transition-all",
                                level === l ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-primary/50"
                              )}
                            >
                              {l}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* Subjects */}
                  <section className="space-y-3">
                    <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground uppercase tracking-wider">
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Subjects</span>
                      {profileSubjects.length > 0 && (
                        <Badge variant="secondary" className="ml-auto normal-case text-xs">{profileSubjects.length} selected</Badge>
                      )}
                    </div>
                    <div className="rounded-xl border border-border bg-background p-4 space-y-3">
                      {subjectChoices.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {subjectChoices.map((subject) => (
                            <button
                              key={subject}
                              onClick={() => toggleSubject(subject)}
                              className={cn(
                                "flex items-center gap-1 px-3 py-1.5 rounded-full border text-xs font-medium transition-all",
                                profileSubjects.includes(subject)
                                  ? "border-primary bg-primary/10 text-primary"
                                  : "border-border hover:border-primary/40"
                              )}
                            >
                              {profileSubjects.includes(subject) && <Check className="w-3 h-3" />}
                              {subject}
                            </button>
                          ))}
                        </div>
                      )}
                      <div>
                        <Label className="text-xs text-muted-foreground mb-1.5 block">Add custom subject</Label>
                        <div className="flex gap-2">
                          <Input
                            value={otherSubjectInput}
                            onChange={(e) => setOtherSubjectInput(e.target.value)}
                            placeholder="e.g. Tamil, Further Maths..."
                            className="rounded-xl text-sm h-8"
                            onKeyDown={(e) => e.key === "Enter" && addOtherSubject()}
                          />
                          <Button size="icon" onClick={addOtherSubject} className="rounded-xl shrink-0 h-8 w-8" disabled={!otherSubjectInput.trim()}>
                            <Plus className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                      {profileSubjects.filter((s) => !subjectChoices.includes(s)).length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {profileSubjects.filter((s) => !subjectChoices.includes(s)).map((s) => (
                            <Badge key={s} variant="secondary" className="px-2.5 py-1 text-xs rounded-full gap-1.5 bg-primary/10 text-primary border border-primary/30">
                              {s}
                              <button onClick={() => { setProfileSubjects(profileSubjects.filter((x) => x !== s)); setIsDirty(true); }}>
                                <X className="w-2.5 h-2.5" />
                              </button>
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </section>

                  {/* Daily Study Hours */}
                  <section className="space-y-3">
                    <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground uppercase tracking-wider">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Daily Study Hours</span>
                    </div>
                    <div className="rounded-xl border border-border bg-background p-4 space-y-4">
                      <div className="text-center">
                        <span className="text-4xl font-bold text-primary">{dailyStudyHours}</span>
                        <span className="text-lg text-muted-foreground ml-2">hrs / day</span>
                      </div>
                      <Slider
                        value={[dailyStudyHours]}
                        onValueChange={([v]) => { setDailyStudyHours(v); setIsDirty(true); }}
                        min={1} max={12} step={0.5}
                        className="w-full"
                      />
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>1 hr</span><span>12 hrs</span>
                      </div>
                    </div>
                  </section>

                  {/* Deadlines */}
                  <section className="space-y-3">
                    <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground uppercase tracking-wider">
                      <CalendarDays className="w-3.5 h-3.5" />
                      <span>Deadlines</span>
                    </div>
                    <div className="rounded-xl border border-border bg-background p-4 space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <Label className="text-xs text-muted-foreground mb-1 block">Name</Label>
                          <Input
                            value={deadlineInput}
                            onChange={(e) => setDeadlineInput(e.target.value)}
                            placeholder="e.g. Chemistry Paper 2"
                            className="rounded-xl text-sm h-8"
                            onKeyDown={(e) => e.key === "Enter" && addDeadline()}
                          />
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground mb-1 block">Date</Label>
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button variant="outline" className="w-full justify-start rounded-xl font-normal h-8 text-xs">
                                <CalendarDays className="mr-1.5 h-3 w-3" />
                                {deadlineDate ? format(deadlineDate, "dd MMM") : "Pick date"}
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                              <Calendar mode="single" selected={deadlineDate} onSelect={setDeadlineDate} initialFocus />
                            </PopoverContent>
                          </Popover>
                        </div>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={addDeadline}
                        disabled={!deadlineInput.trim() || !deadlineDate}
                        className="rounded-xl w-full"
                      >
                        <Plus className="w-3.5 h-3.5 mr-1.5" /> Add deadline
                      </Button>
                      {deadlines.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          {deadlines.map((d) => (
                            <div key={d} className="flex items-center justify-between p-2.5 rounded-xl bg-muted/40 border border-border">
                              <div className="flex items-center gap-2 text-xs">
                                <CalendarDays className="w-3.5 h-3.5 text-primary shrink-0" />
                                <span className="truncate max-w-[240px]">{d}</span>
                              </div>
                              <button
                                onClick={() => removeDeadline(d)}
                                className="w-5 h-5 rounded-full hover:bg-destructive/10 flex items-center justify-center text-muted-foreground hover:text-destructive transition-colors shrink-0"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </section>

                  {/* Privacy */}
                  <section className="space-y-3">
                    <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground uppercase tracking-wider">
                      <Shield className="w-3.5 h-3.5" />
                      <span>Data & Privacy</span>
                    </div>
                    <div className="rounded-xl border border-border bg-background p-4">
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Your data is stored securely and never shared with third parties. AI conversations are used only to generate your personalised study plan.
                      </p>
                    </div>
                  </section>

                  {isDirty && (
                    <Button className="w-full h-11 rounded-xl" onClick={handleSave} disabled={updateProfile.isPending}>
                      {updateProfile.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                      Save all changes
                    </Button>
                  )}

                  <div className="pb-4 text-center">
                    <p className="text-[10px] tracking-widest uppercase opacity-30 text-muted-foreground">impulse · 2026</p>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
