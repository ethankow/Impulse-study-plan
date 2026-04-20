import { Router, type IRouter } from "express";
import { db, tasksTable, moodLogsTable, usersTable } from "@workspace/db";
import {
  CreateTasksBody,
  UpdateTaskStatusBody,
  UpdateTaskStatusParams,
  GetTasksQueryParams,
  GeneratePlanBody,
  SwapTaskBody,
} from "@workspace/api-zod";
import { eq, and, gte, desc } from "drizzle-orm";
import { generateDailyPlan, generateSwapTask } from "../lib/ai";
import { logger } from "../lib/logger";

const router: IRouter = Router();

function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function getDayOfWeek(): string {
  return new Date().toLocaleDateString("en-US", { weekday: "long" });
}

router.get("/tasks", async (req, res): Promise<void> => {
  const params = GetTasksQueryParams.safeParse(req.query);
  const date = (params.success && params.data.date) ? params.data.date : todayDate();

  const tasks = await db
    .select()
    .from(tasksTable)
    .where(eq(tasksTable.date, date))
    .orderBy(tasksTable.createdAt);

  res.json(tasks);
});

router.post("/tasks", async (req, res): Promise<void> => {
  const parsed = CreateTasksBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  await db.delete(tasksTable).where(eq(tasksTable.date, parsed.data.date));

  const rows = parsed.data.tasks.map((t) => ({
    date: parsed.data.date,
    title: t.title,
    subject: t.subject,
    type: t.type,
    durationMinutes: t.durationMinutes,
    difficulty: t.difficulty,
    description: t.description,
    status: "pending" as const,
    swapCount: 0,
  }));

  const inserted = await db.insert(tasksTable).values(rows).returning();
  res.status(201).json(inserted);
});

router.patch("/tasks/:id/status", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UpdateTaskStatusParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateTaskStatusBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [task] = await db
    .update(tasksTable)
    .set({ status: parsed.data.status })
    .where(eq(tasksTable.id, params.data.id))
    .returning();

  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  res.json(task);
});

router.post("/plan/generate", async (req, res): Promise<void> => {
  const parsed = GeneratePlanBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [user] = await db.select().from(usersTable).limit(1);
  if (!user) {
    res.status(404).json({ error: "No user profile found" });
    return;
  }

  const since = new Date();
  since.setDate(since.getDate() - 7);
  const sinceStr = since.toISOString().slice(0, 10);

  const recentTasks = await db
    .select()
    .from(tasksTable)
    .where(gte(tasksTable.date, sinceStr))
    .orderBy(desc(tasksTable.createdAt));

  const recentByDate: Record<string, { completed: number; total: number }> = {};
  for (const t of recentTasks) {
    if (!recentByDate[t.date]) recentByDate[t.date] = { completed: 0, total: 0 };
    recentByDate[t.date].total++;
    if (t.status === "done") recentByDate[t.date].completed++;
  }
  const recentHistory = Object.entries(recentByDate).map(([date, v]) => ({ date, ...v }));

  req.log.info({ mood: parsed.data.mood }, "Generating daily plan");

  const taskInputs = await generateDailyPlan({
    name: user.name,
    level: user.level,
    subjects: user.subjects,
    goals: user.goals,
    deadlines: user.deadlines,
    dailyStudyHours: user.dailyStudyHours,
    subjectChapters: (user.subjectChapters as Record<string, string[]>) ?? {},
    subjectMarks: (user.subjectMarks as Record<string, Array<{ id: string; name: string; mark: number; total: number; date: string }>>) ?? {},
    subjectGoals: (user.subjectGoals as Record<string, number>) ?? {},
    mood: parsed.data.mood,
    date: parsed.data.date,
    dayOfWeek: getDayOfWeek(),
    recentHistory,
  });

  await db.delete(tasksTable).where(eq(tasksTable.date, parsed.data.date));

  const rows = taskInputs.map((t) => ({
    date: parsed.data.date,
    title: t.title,
    subject: t.subject,
    type: t.type as "study" | "break" | "wellbeing",
    durationMinutes: t.duration_minutes,
    difficulty: t.difficulty as "easy" | "medium" | "hard",
    description: t.description,
    status: "pending" as const,
    swapCount: 0,
  }));

  const inserted = await db.insert(tasksTable).values(rows).returning();
  res.json(inserted);
});

router.post("/plan/swap-task", async (req, res): Promise<void> => {
  const parsed = SwapTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [originalTask] = await db
    .select()
    .from(tasksTable)
    .where(eq(tasksTable.id, parsed.data.taskId));

  if (!originalTask) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  const [user] = await db.select().from(usersTable).limit(1);
  const [todayMood] = await db
    .select()
    .from(moodLogsTable)
    .where(eq(moodLogsTable.date, parsed.data.date))
    .limit(1);

  await db.update(tasksTable).set({ status: "swapped", swapCount: originalTask.swapCount + 1 }).where(eq(tasksTable.id, parsed.data.taskId));

  const replacement = await generateSwapTask(
    {
      title: originalTask.title,
      subject: originalTask.subject,
      type: originalTask.type,
      difficulty: originalTask.difficulty,
    },
    {
      name: user?.name ?? "Student",
      mood: todayMood?.mood ?? "neutral",
      subjects: user?.subjects ?? [],
    }
  );

  const [inserted] = await db.insert(tasksTable).values({
    date: parsed.data.date,
    title: replacement.title,
    subject: replacement.subject,
    type: replacement.type as "study" | "break" | "wellbeing",
    durationMinutes: replacement.duration_minutes,
    difficulty: replacement.difficulty as "easy" | "medium" | "hard",
    description: replacement.description,
    status: "pending",
    swapCount: 0,
  }).returning();

  res.json(inserted);
});

export default router;
