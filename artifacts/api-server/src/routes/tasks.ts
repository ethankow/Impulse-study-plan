import { Router, type IRouter } from "express";
import { db, tasksTable, moodLogsTable, usersTable, studySessionsTable } from "@workspace/db";
import {
  CreateTasksBody,
  UpdateTaskStatusBody,
  UpdateTaskStatusParams,
  GetTasksQueryParams,
  GeneratePlanBody,
  SwapTaskBody,
  UpdateTaskParams,
  UpdateTaskBody,
  DeleteTaskParams,
  AddManualTaskBody,
  ReorderTasksBody,
} from "@workspace/api-zod";
import { eq, and, gte, desc, sql } from "drizzle-orm";
import { generateDailyPlan, generateSwapTask } from "../lib/ai";
import { logger } from "../lib/logger";
import { requireAuth } from "../middlewares/requireAuth";

const router: IRouter = Router();

function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function getDayOfWeek(): string {
  return new Date().toLocaleDateString("en-US", { weekday: "long" });
}

router.get("/tasks", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  const params = GetTasksQueryParams.safeParse(req.query);
  const date = (params.success && params.data.date) ? params.data.date : todayDate();

  const tasks = await db
    .select()
    .from(tasksTable)
    .where(and(eq(tasksTable.clerkUserId, userId), eq(tasksTable.date, date)))
    .orderBy(tasksTable.sortOrder, tasksTable.createdAt);

  res.json(tasks);
});

router.post("/tasks", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  const parsed = CreateTasksBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  await db.delete(tasksTable).where(and(eq(tasksTable.clerkUserId, userId), eq(tasksTable.date, parsed.data.date)));

  const rows = parsed.data.tasks.map((t, i) => ({
    clerkUserId: userId,
    date: parsed.data.date,
    title: t.title,
    subject: t.subject,
    type: t.type,
    durationMinutes: t.durationMinutes,
    difficulty: t.difficulty,
    description: t.description,
    status: "pending" as const,
    swapCount: 0,
    sortOrder: i,
    manuallyEdited: false,
  }));

  const inserted = await db.insert(tasksTable).values(rows).returning();
  res.status(201).json(inserted);
});

router.patch("/tasks/:id/status", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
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
    .where(and(eq(tasksTable.id, params.data.id), eq(tasksTable.clerkUserId, userId)))
    .returning();

  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  res.json(task);
});

router.get("/plan/session", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  const dateParam = typeof req.query.date === "string" ? req.query.date : todayDate();

  const [session] = await db
    .select()
    .from(studySessionsTable)
    .where(and(eq(studySessionsTable.clerkUserId, userId), eq(studySessionsTable.date, dateParam)))
    .limit(1);

  if (!session) {
    res.status(404).json({ error: "No session found for the date" });
    return;
  }

  res.json(session);
});

router.post("/plan/generate", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  const parsed = GeneratePlanBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  // Validate session window: HH:MM (24h), both-or-none, end > start, max 8h.
  const ss = parsed.data.sessionStart;
  const se = parsed.data.sessionEnd;
  if ((ss && !se) || (!ss && se)) {
    res.status(400).json({ error: "sessionStart and sessionEnd must both be provided" });
    return;
  }
  if (ss && se) {
    const re = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (!re.test(ss) || !re.test(se)) {
      res.status(400).json({ error: "session times must be HH:MM (24h)" });
      return;
    }
    const toMin = (s: string) => parseInt(s.slice(0, 2), 10) * 60 + parseInt(s.slice(3, 5), 10);
    const dur = toMin(se) - toMin(ss);
    if (dur <= 0) {
      res.status(400).json({ error: "sessionEnd must be after sessionStart" });
      return;
    }
    if (dur > 8 * 60) {
      res.status(400).json({ error: "session length cannot exceed 8 hours" });
      return;
    }
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkUserId, userId)).limit(1);
  if (!user) {
    res.status(404).json({ error: "No user profile found" });
    return;
  }

  // Manual edits no longer block regeneration — every check-in/regenerate
  // call wipes the day and produces a fresh plan.
  const since = new Date();
  since.setDate(since.getDate() - 7);
  const sinceStr = since.toISOString().slice(0, 10);

  const recentTasks = await db
    .select()
    .from(tasksTable)
    .where(and(eq(tasksTable.clerkUserId, userId), gte(tasksTable.date, sinceStr)))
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
    focusSubjects: parsed.data.focusSubjects,
    sessionStart: parsed.data.sessionStart,
    sessionEnd: parsed.data.sessionEnd,
  });

  const rows = taskInputs.map((t, i) => ({
    clerkUserId: userId,
    date: parsed.data.date,
    title: t.title,
    subject: t.subject,
    type: t.type as "study" | "break" | "wellbeing",
    durationMinutes: t.duration_minutes,
    difficulty: t.difficulty as "easy" | "medium" | "hard",
    description: t.description,
    status: "pending" as const,
    swapCount: 0,
    sortOrder: i,
    manuallyEdited: false,
  }));

  // Persist the session window and tasks atomically so a partial failure
  // cannot leave a session row without tasks or vice-versa.
  const inserted = await db.transaction(async (tx) => {
    await tx.delete(tasksTable).where(and(eq(tasksTable.clerkUserId, userId), eq(tasksTable.date, parsed.data.date)));

    // Upsert the session window once for this (user, date) — single source of truth.
    await tx
      .insert(studySessionsTable)
      .values({
        clerkUserId: userId,
        date: parsed.data.date,
        sessionStart: parsed.data.sessionStart ?? null,
        sessionEnd: parsed.data.sessionEnd ?? null,
      })
      .onConflictDoUpdate({
        target: [studySessionsTable.clerkUserId, studySessionsTable.date],
        set: {
          sessionStart: parsed.data.sessionStart ?? null,
          sessionEnd: parsed.data.sessionEnd ?? null,
          updatedAt: new Date(),
        },
      });

    return tx.insert(tasksTable).values(rows).returning();
  });

  res.json(inserted);
});

router.post("/plan/swap-task", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  const parsed = SwapTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [originalTask] = await db
    .select()
    .from(tasksTable)
    .where(and(eq(tasksTable.id, parsed.data.taskId), eq(tasksTable.clerkUserId, userId)));

  if (!originalTask) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkUserId, userId)).limit(1);
  const [todayMood] = await db
    .select()
    .from(moodLogsTable)
    .where(and(eq(moodLogsTable.clerkUserId, userId), eq(moodLogsTable.date, parsed.data.date)))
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
    clerkUserId: userId,
    date: parsed.data.date,
    title: replacement.title,
    subject: replacement.subject,
    type: replacement.type as "study" | "break" | "wellbeing",
    durationMinutes: replacement.duration_minutes,
    difficulty: replacement.difficulty as "easy" | "medium" | "hard",
    description: replacement.description,
    status: "pending",
    swapCount: 0,
    sortOrder: originalTask.sortOrder ?? 999,
    manuallyEdited: false,
  }).returning();

  res.json(inserted);
});

router.patch("/tasks/reorder", requireAuth, async (req, res): Promise<void> => {
  const parsed = ReorderTasksBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  await db.transaction(async (tx) => {
    for (const { id, sortOrder } of parsed.data.tasks) {
      await tx
        .update(tasksTable)
        .set({ sortOrder, manuallyEdited: true })
        .where(eq(tasksTable.id, id));
    }
  });

  res.json({ ok: true });
});

router.post("/tasks/manual", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  const parsed = AddManualTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const existingCount = await db
    .select({ count: sql<number>`count(*)` })
    .from(tasksTable)
    .where(and(eq(tasksTable.clerkUserId, userId), eq(tasksTable.date, parsed.data.date)));

  const sortOrder = Number(existingCount[0]?.count ?? 0);

  const [inserted] = await db
    .insert(tasksTable)
    .values({
      clerkUserId: userId,
      date: parsed.data.date,
      title: parsed.data.title,
      subject: parsed.data.subject ?? "",
      type: parsed.data.type,
      durationMinutes: parsed.data.durationMinutes ?? 30,
      difficulty: parsed.data.difficulty ?? "medium",
      description: parsed.data.description ?? "",
      status: "pending",
      swapCount: 0,
      sortOrder,
      manuallyEdited: true,
    })
    .returning();

  res.status(201).json(inserted);
});

router.patch("/tasks/:id", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UpdateTaskParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [task] = await db
    .update(tasksTable)
    .set({ ...parsed.data, manuallyEdited: true })
    .where(and(eq(tasksTable.id, params.data.id), eq(tasksTable.clerkUserId, userId)))
    .returning();

  if (!task) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  res.json(task);
});

router.delete("/tasks/:id", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = DeleteTaskParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [deleted] = await db
    .delete(tasksTable)
    .where(and(eq(tasksTable.id, params.data.id), eq(tasksTable.clerkUserId, userId)))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  await db
    .update(tasksTable)
    .set({ manuallyEdited: true })
    .where(and(eq(tasksTable.clerkUserId, userId), eq(tasksTable.date, deleted.date), eq(tasksTable.manuallyEdited, false)));

  res.json({ ok: true });
});

export default router;
