import { useState, useMemo } from "react";
import {
  useGetCalendarEvents,
  useCreateCalendarEvent,
  useDeleteCalendarEvent,
  useGetProfile,
  getGetCalendarEventsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameDay,
  isSameMonth,
  addMonths,
  subMonths,
  isToday,
  getDay,
} from "date-fns";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Plus, X, BookOpen, AlertCircle, FileText, Bell } from "lucide-react";
import { cn } from "@/lib/utils";

const EVENT_TYPE_CONFIG = {
  study: { label: "Study", icon: BookOpen, color: "bg-primary/20 text-primary border-primary/20" },
  exam: { label: "Exam", icon: AlertCircle, color: "bg-rose-500/20 text-rose-400 border-rose-400/20" },
  homework: { label: "Homework", icon: FileText, color: "bg-amber-500/20 text-amber-400 border-amber-400/20" },
  reminder: { label: "Reminder", icon: Bell, color: "bg-[hsl(156_18%_58%)]/20 text-[hsl(156_18%_65%)] border-[hsl(156_18%_58%)]/20" },
} as const;

const DAYS_OF_WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface NewEventForm {
  title: string;
  subject: string;
  type: "study" | "exam" | "homework" | "reminder";
  startTime: string;
}

export default function CalendarPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [form, setForm] = useState<NewEventForm>({ title: "", subject: "", type: "study", startTime: "" });

  const monthKey = format(currentMonth, "yyyy-MM");

  const { data: events = [] } = useGetCalendarEvents({ month: monthKey });
  const { data: profile } = useGetProfile({ query: { retry: false } });
  const createEvent = useCreateCalendarEvent();
  const deleteEvent = useDeleteCalendarEvent();

  const calendarDays = useMemo(() => {
    const start = startOfMonth(currentMonth);
    const end = endOfMonth(currentMonth);
    const days = eachDayOfInterval({ start, end });
    const startPad = getDay(start);
    return { days, startPad };
  }, [currentMonth]);

  const eventsByDate = useMemo(() => {
    const map: Record<string, typeof events> = {};
    for (const ev of events) {
      if (!map[ev.date]) map[ev.date] = [];
      map[ev.date].push(ev);
    }
    return map;
  }, [events]);

  const selectedDayEvents = useMemo(() => {
    if (!selectedDay) return [];
    return eventsByDate[format(selectedDay, "yyyy-MM-dd")] ?? [];
  }, [selectedDay, eventsByDate]);

  const upcomingEvents = useMemo(() => {
    const today = format(new Date(), "yyyy-MM-dd");
    return events
      .filter((e) => e.date >= today && (e.type === "exam" || e.type === "homework"))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 8);
  }, [events]);

  const handleDayClick = (day: Date) => {
    setSelectedDay(day);
    setShowAddForm(false);
    setForm({ title: "", subject: "", type: "study", startTime: "" });
  };

  const handleAddEvent = async () => {
    if (!form.title.trim() || !selectedDay) return;
    try {
      await createEvent.mutateAsync({
        data: {
          date: format(selectedDay, "yyyy-MM-dd"),
          title: form.title.trim(),
          subject: form.subject || undefined,
          type: form.type,
          startTime: form.startTime || undefined,
        },
      });
      queryClient.invalidateQueries({ queryKey: getGetCalendarEventsQueryKey({ month: monthKey }) });
      setShowAddForm(false);
      setForm({ title: "", subject: "", type: "study", startTime: "" });
      toast({ title: "Event added" });
    } catch {
      toast({ title: "Failed to add event", variant: "destructive" });
    }
  };

  const handleDeleteEvent = async (id: number) => {
    try {
      await deleteEvent.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: getGetCalendarEventsQueryKey({ month: monthKey }) });
    } catch {
      toast({ title: "Failed to delete event", variant: "destructive" });
    }
  };

  return (
    <Layout>
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-8 pt-8 pb-5 border-b border-border">
          <div className="max-w-6xl mx-auto flex items-end justify-between gap-4">
            <div>
              <p className="editorial-label mb-1">Study Schedule</p>
              <h1 className="text-3xl text-foreground">Calendar</h1>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                className="rounded-md h-8 w-8"
                onClick={() => setCurrentMonth((m) => subMonths(m, 1))}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="font-serif text-lg text-foreground min-w-[160px] text-center">
                {format(currentMonth, "MMMM yyyy")}
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="rounded-md h-8 w-8"
                onClick={() => setCurrentMonth((m) => addMonths(m, 1))}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="rounded-md ml-2 text-xs h-8"
                onClick={() => setCurrentMonth(new Date())}
              >
                Today
              </Button>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-8 py-6">
          <div className="max-w-6xl mx-auto grid grid-cols-[1fr_280px] gap-6">
            {/* Calendar grid */}
            <div>
              {/* Day headers */}
              <div className="grid grid-cols-7 mb-2">
                {DAYS_OF_WEEK.map((d) => (
                  <div key={d} className="text-center editorial-label py-2">{d}</div>
                ))}
              </div>

              {/* Weeks */}
              <div className="grid grid-cols-7 border-t border-l border-border">
                {/* Padding cells */}
                {Array.from({ length: calendarDays.startPad }).map((_, i) => (
                  <div key={`pad-${i}`} className="border-r border-b border-border min-h-[100px]" />
                ))}

                {/* Day cells */}
                {calendarDays.days.map((day) => {
                  const dateKey = format(day, "yyyy-MM-dd");
                  const dayEvents = eventsByDate[dateKey] ?? [];
                  const isSelected = selectedDay ? isSameDay(day, selectedDay) : false;
                  const todayDay = isToday(day);

                  return (
                    <div
                      key={dateKey}
                      onClick={() => handleDayClick(day)}
                      className={cn(
                        "border-r border-b border-border min-h-[100px] p-2 cursor-pointer transition-colors",
                        "hover:bg-card",
                        isSelected && "bg-card ring-1 ring-primary/40 ring-inset",
                        !isSameMonth(day, currentMonth) && "opacity-30"
                      )}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span
                          className={cn(
                            "text-sm font-medium w-6 h-6 flex items-center justify-center rounded-full",
                            todayDay && "bg-primary text-primary-foreground text-xs",
                            !todayDay && "text-foreground"
                          )}
                        >
                          {format(day, "d")}
                        </span>
                        {isSelected && !showAddForm && (
                          <button
                            onClick={(e) => { e.stopPropagation(); setShowAddForm(true); }}
                            className="w-5 h-5 rounded-full bg-primary/15 hover:bg-primary/25 flex items-center justify-center transition-colors"
                          >
                            <Plus className="w-3 h-3 text-primary" />
                          </button>
                        )}
                      </div>

                      <div className="space-y-1">
                        {dayEvents.slice(0, 3).map((ev) => {
                          const cfg = EVENT_TYPE_CONFIG[ev.type as keyof typeof EVENT_TYPE_CONFIG] ?? EVENT_TYPE_CONFIG.study;
                          return (
                            <div
                              key={ev.id}
                              className={cn("text-[10px] px-1.5 py-0.5 rounded border truncate font-medium", cfg.color)}
                            >
                              {ev.title}
                            </div>
                          );
                        })}
                        {dayEvents.length > 3 && (
                          <p className="text-[10px] text-muted-foreground pl-1">+{dayEvents.length - 3} more</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right panel */}
            <div className="space-y-4">
              {/* Selected day panel */}
              {selectedDay && (
                <motion.div
                  key={format(selectedDay, "yyyy-MM-dd")}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-card border border-border rounded-lg p-4"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <p className="font-serif text-base text-foreground">{format(selectedDay, "EEEE")}</p>
                      <p className="editorial-label">{format(selectedDay, "MMMM d, yyyy")}</p>
                    </div>
                    <button
                      onClick={() => setShowAddForm((v) => !v)}
                      className="w-7 h-7 rounded-md bg-primary/15 hover:bg-primary/25 flex items-center justify-center transition-colors"
                    >
                      <Plus className="w-4 h-4 text-primary" />
                    </button>
                  </div>

                  {/* Add event form */}
                  <AnimatePresence>
                    {showAddForm && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="border border-border rounded-md p-3 mb-3 space-y-2 bg-background">
                          <input
                            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground border-b border-border pb-2 outline-none"
                            placeholder="Event title…"
                            value={form.title}
                            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                            onKeyDown={(e) => e.key === "Enter" && handleAddEvent()}
                            autoFocus
                          />

                          <div className="flex gap-2">
                            {(["study", "exam", "homework", "reminder"] as const).map((t) => (
                              <button
                                key={t}
                                onClick={() => setForm((f) => ({ ...f, type: t }))}
                                className={cn(
                                  "text-[10px] px-2 py-1 rounded border transition-colors font-medium capitalize",
                                  form.type === t
                                    ? EVENT_TYPE_CONFIG[t].color
                                    : "border-border text-muted-foreground hover:text-foreground"
                                )}
                              >
                                {t}
                              </button>
                            ))}
                          </div>

                          {form.type === "study" && profile?.subjects && profile.subjects.length > 0 && (
                            <select
                              className="w-full bg-card text-sm text-foreground border border-border rounded px-2 py-1 outline-none"
                              value={form.subject}
                              onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                            >
                              <option value="">Select subject…</option>
                              {profile.subjects.map((s) => (
                                <option key={s} value={s}>{s}</option>
                              ))}
                            </select>
                          )}

                          <input
                            type="time"
                            className="w-full bg-card text-sm text-foreground border border-border rounded px-2 py-1 outline-none"
                            value={form.startTime}
                            onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))}
                          />

                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              className="flex-1 h-7 text-xs rounded-md"
                              onClick={handleAddEvent}
                              disabled={!form.title.trim() || createEvent.isPending}
                            >
                              Add event
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-xs rounded-md"
                              onClick={() => setShowAddForm(false)}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Day events */}
                  {selectedDayEvents.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      No events. Add one with +
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {selectedDayEvents.map((ev) => {
                        const cfg = EVENT_TYPE_CONFIG[ev.type as keyof typeof EVENT_TYPE_CONFIG] ?? EVENT_TYPE_CONFIG.study;
                        const Icon = cfg.icon;
                        return (
                          <div key={ev.id} className="flex items-center gap-2 p-2 rounded-md bg-background group">
                            <Icon className={cn("w-3.5 h-3.5 shrink-0", cfg.color.split(" ")[1])} />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm text-foreground truncate">{ev.title}</p>
                              {ev.subject && <p className="text-[11px] text-muted-foreground">{ev.subject}</p>}
                              {ev.startTime && <p className="text-[11px] text-muted-foreground">{ev.startTime}</p>}
                            </div>
                            <button
                              onClick={() => handleDeleteEvent(ev.id)}
                              className="w-5 h-5 rounded flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-muted"
                            >
                              <X className="w-3 h-3 text-muted-foreground" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </motion.div>
              )}

              {/* Upcoming deadlines panel */}
              <div className="bg-card border border-border rounded-lg p-4">
                <p className="editorial-label mb-3">Upcoming Deadlines</p>
                {upcomingEvents.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No upcoming exams or homework.</p>
                ) : (
                  <div className="space-y-2">
                    {upcomingEvents.map((ev) => {
                      const cfg = EVENT_TYPE_CONFIG[ev.type as keyof typeof EVENT_TYPE_CONFIG] ?? EVENT_TYPE_CONFIG.study;
                      const Icon = cfg.icon;
                      const daysUntil = Math.ceil(
                        (new Date(ev.date).getTime() - new Date().setHours(0, 0, 0, 0)) / 86400000
                      );
                      return (
                        <div key={ev.id} className="flex items-center gap-2.5">
                          <div className={cn("w-1.5 h-1.5 rounded-full shrink-0", ev.type === "exam" ? "bg-rose-400" : "bg-amber-400")} />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-foreground truncate">{ev.title}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {format(new Date(ev.date + "T12:00:00"), "MMM d")}
                              {daysUntil === 0 ? " · Today" : daysUntil === 1 ? " · Tomorrow" : ` · ${daysUntil}d`}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Profile deadlines */}
              {profile?.deadlines && profile.deadlines.length > 0 && (
                <div className="bg-card border border-border rounded-lg p-4">
                  <p className="editorial-label mb-3">Profile Deadlines</p>
                  <div className="space-y-1.5">
                    {profile.deadlines.map((d, i) => (
                      <p key={i} className="text-sm text-muted-foreground leading-relaxed">{d}</p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
