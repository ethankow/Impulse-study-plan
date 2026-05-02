import { Router, type IRouter } from "express";
import { db, usersTable, moodLogsTable, tasksTable, habitLogsTable, habitsTable } from "@workspace/db";
import { eq, gte, and, desc } from "drizzle-orm";
import { generateInsight } from "../lib/ai";
import { logger } from "../lib/logger";
import { requireAuth } from "../middlewares/requireAuth";

const router: IRouter = Router();

function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

router.get("/dashboard/summary", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  const today = todayDate();

  const since30 = new Date();
  since30.setDate(since30.getDate() - 30);
  const since30Str = since30.toISOString().slice(0, 10);

  const moodLogs = await db
    .select()
    .from(moodLogsTable)
    .where(and(eq(moodLogsTable.clerkUserId, userId), gte(moodLogsTable.date, since30Str)))
    .orderBy(moodLogsTable.date);

  const allTasks30 = await db
    .select()
    .from(tasksTable)
    .where(and(eq(tasksTable.clerkUserId, userId), gte(tasksTable.date, since30Str)))
    .orderBy(tasksTable.date);

  const todayTasks = allTasks30.filter((t) => t.date === today);
  const tasksCompletedToday = todayTasks.filter((t) => t.status === "done").length;
  const totalTasksToday = todayTasks.length;

  const totalTasksCompleted = allTasks30.filter((t) => t.status === "done").length;

  const byDate: Record<string, { completed: number; total: number }> = {};
  for (const task of allTasks30) {
    if (!byDate[task.date]) byDate[task.date] = { completed: 0, total: 0 };
    byDate[task.date].total++;
    if (task.status === "done") byDate[task.date].completed++;
  }
  const dailyTaskCounts = Object.entries(byDate)
    .map(([date, v]) => ({ date, completed: v.completed, total: v.total }))
    .sort((a, b) => a.date.localeCompare(b.date));

  let currentStreak = 0;
  const streakDate = new Date();
  for (let i = 0; i < 365; i++) {
    const dateStr = streakDate.toISOString().slice(0, 10);
    const dayData = byDate[dateStr];
    if (dayData && dayData.completed > 0) {
      currentStreak++;
      streakDate.setDate(streakDate.getDate() - 1);
    } else {
      break;
    }
  }

  const habits = await db.select().from(habitsTable).where(eq(habitsTable.clerkUserId, userId));
  const habitLogs30 = await db
    .select()
    .from(habitLogsTable)
    .where(and(eq(habitLogsTable.clerkUserId, userId), gte(habitLogsTable.completedDate, since30Str)));

  let habitCompletionRate = 0;
  if (habits.length > 0) {
    const totalPossible = habits.length * 30;
    habitCompletionRate = totalPossible > 0 ? (habitLogs30.length / totalPossible) * 100 : 0;
  }

  res.json({
    currentStreak,
    totalTasksCompleted,
    habitCompletionRate: Math.round(habitCompletionRate),
    tasksCompletedToday,
    totalTasksToday,
    moodLogs,
    dailyTaskCounts,
  });
});

router.get("/dashboard/insight", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkUserId, userId)).limit(1);

  const since30 = new Date();
  since30.setDate(since30.getDate() - 30);
  const since30Str = since30.toISOString().slice(0, 10);

  const moodHistory = await db
    .select()
    .from(moodLogsTable)
    .where(and(eq(moodLogsTable.clerkUserId, userId), gte(moodLogsTable.date, since30Str)))
    .orderBy(moodLogsTable.date);

  const allTasks = await db
    .select()
    .from(tasksTable)
    .where(and(eq(tasksTable.clerkUserId, userId), gte(tasksTable.date, since30Str)))
    .orderBy(tasksTable.date);

  const today = todayDate();
  const byDate: Record<string, { completed: number; total: number }> = {};
  for (const task of allTasks) {
    if (!byDate[task.date]) byDate[task.date] = { completed: 0, total: 0 };
    byDate[task.date].total++;
    if (task.status === "done") byDate[task.date].completed++;
  }
  const taskHistory = Object.entries(byDate).map(([date, v]) => ({ date, ...v }));

  let currentStreak = 0;
  const streakDate = new Date();
  for (let i = 0; i < 365; i++) {
    const dateStr = streakDate.toISOString().slice(0, 10);
    const dayData = byDate[dateStr];
    if (dayData && dayData.completed > 0) {
      currentStreak++;
      streakDate.setDate(streakDate.getDate() - 1);
    } else {
      break;
    }
  }

  const insight = await generateInsight({
    name: user?.name ?? "Student",
    moodHistory: moodHistory.map((m) => ({ date: m.date, mood: m.mood })),
    taskHistory,
    subjects: user?.subjects ?? [],
    currentStreak,
  });

  res.json({
    insight,
    generatedAt: new Date().toISOString(),
  });
});

export default router;
