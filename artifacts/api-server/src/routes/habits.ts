import { Router, type IRouter } from "express";
import { db, habitsTable, habitLogsTable } from "@workspace/db";
import {
  CreateHabitBody,
  DeleteHabitParams,
  ToggleHabitParams,
  GetHabitLogsQueryParams,
} from "@workspace/api-zod";
import { eq, gte, and } from "drizzle-orm";

const router: IRouter = Router();

function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

router.get("/habits", async (_req, res): Promise<void> => {
  const habits = await db.select().from(habitsTable).orderBy(habitsTable.createdAt);
  res.json(habits);
});

router.post("/habits", async (req, res): Promise<void> => {
  const parsed = CreateHabitBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [habit] = await db.insert(habitsTable).values({ name: parsed.data.name }).returning();
  res.status(201).json(habit);
});

router.delete("/habits/:id", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = DeleteHabitParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [habit] = await db.delete(habitsTable).where(eq(habitsTable.id, params.data.id)).returning();
  if (!habit) {
    res.status(404).json({ error: "Habit not found" });
    return;
  }

  await db.delete(habitLogsTable).where(eq(habitLogsTable.habitId, params.data.id));

  res.sendStatus(204);
});

router.get("/habits/logs", async (req, res): Promise<void> => {
  const params = GetHabitLogsQueryParams.safeParse(req.query);
  const days = params.success ? (params.data.days ?? 30) : 30;

  const since = new Date();
  since.setDate(since.getDate() - days);
  const sinceStr = since.toISOString().slice(0, 10);

  const logs = await db
    .select()
    .from(habitLogsTable)
    .where(gte(habitLogsTable.completedDate, sinceStr))
    .orderBy(habitLogsTable.completedDate);

  res.json(logs);
});

router.post("/habits/:id/toggle", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = ToggleHabitParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [habit] = await db.select().from(habitsTable).where(eq(habitsTable.id, params.data.id)).limit(1);
  if (!habit) {
    res.status(404).json({ error: "Habit not found" });
    return;
  }

  const today = todayDate();

  const [existingLog] = await db
    .select()
    .from(habitLogsTable)
    .where(and(eq(habitLogsTable.habitId, params.data.id), eq(habitLogsTable.completedDate, today)))
    .limit(1);

  if (existingLog) {
    await db.delete(habitLogsTable).where(eq(habitLogsTable.id, existingLog.id));
    res.json({ completed: false, date: today });
  } else {
    await db.insert(habitLogsTable).values({
      habitId: params.data.id,
      habitName: habit.name,
      completedDate: today,
    });
    res.json({ completed: true, date: today });
  }
});

export default router;
