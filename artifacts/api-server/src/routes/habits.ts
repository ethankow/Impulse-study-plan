import { Router, type IRouter } from "express";
import { db, habitsTable, habitLogsTable } from "@workspace/db";
import {
  CreateHabitBody,
  DeleteHabitParams,
  ToggleHabitParams,
  GetHabitLogsQueryParams,
} from "@workspace/api-zod";
import { eq, gte, and } from "drizzle-orm";
import { requireAuth } from "../middlewares/requireAuth";

const router: IRouter = Router();

function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

router.get("/habits", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  const habits = await db
    .select()
    .from(habitsTable)
    .where(eq(habitsTable.clerkUserId, userId))
    .orderBy(habitsTable.createdAt);
  res.json(habits);
});

router.post("/habits", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  const parsed = CreateHabitBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [habit] = await db.insert(habitsTable).values({ clerkUserId: userId, name: parsed.data.name }).returning();
  res.status(201).json(habit);
});

router.delete("/habits/:id", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = DeleteHabitParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [habit] = await db
    .delete(habitsTable)
    .where(and(eq(habitsTable.id, params.data.id), eq(habitsTable.clerkUserId, userId)))
    .returning();
  if (!habit) {
    res.status(404).json({ error: "Habit not found" });
    return;
  }

  await db.delete(habitLogsTable).where(and(eq(habitLogsTable.habitId, params.data.id), eq(habitLogsTable.clerkUserId, userId)));

  res.sendStatus(204);
});

router.get("/habits/logs", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  const params = GetHabitLogsQueryParams.safeParse(req.query);
  const days = params.success ? (params.data.days ?? 30) : 30;

  const since = new Date();
  since.setDate(since.getDate() - days);
  const sinceStr = since.toISOString().slice(0, 10);

  const logs = await db
    .select()
    .from(habitLogsTable)
    .where(and(eq(habitLogsTable.clerkUserId, userId), gte(habitLogsTable.completedDate, sinceStr)))
    .orderBy(habitLogsTable.completedDate);

  res.json(logs);
});

router.post("/habits/:id/toggle", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = ToggleHabitParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [habit] = await db
    .select()
    .from(habitsTable)
    .where(and(eq(habitsTable.id, params.data.id), eq(habitsTable.clerkUserId, userId)))
    .limit(1);
  if (!habit) {
    res.status(404).json({ error: "Habit not found" });
    return;
  }

  const today = todayDate();

  const [existingLog] = await db
    .select()
    .from(habitLogsTable)
    .where(and(
      eq(habitLogsTable.clerkUserId, userId),
      eq(habitLogsTable.habitId, params.data.id),
      eq(habitLogsTable.completedDate, today)
    ))
    .limit(1);

  if (existingLog) {
    await db.delete(habitLogsTable).where(eq(habitLogsTable.id, existingLog.id));
    res.json({ completed: false, date: today });
  } else {
    await db.insert(habitLogsTable).values({
      clerkUserId: userId,
      habitId: params.data.id,
      habitName: habit.name,
      completedDate: today,
    });
    res.json({ completed: true, date: today });
  }
});

export default router;
