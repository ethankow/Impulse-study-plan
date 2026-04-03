import { Router, type IRouter } from "express";
import { db, moodLogsTable } from "@workspace/db";
import { LogMoodBody, GetMoodLogsQueryParams } from "@workspace/api-zod";
import { desc, gte, eq } from "drizzle-orm";

const router: IRouter = Router();

function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

router.get("/moods/today", async (_req, res): Promise<void> => {
  const today = todayDate();
  const [log] = await db
    .select()
    .from(moodLogsTable)
    .where(eq(moodLogsTable.date, today))
    .limit(1);

  if (!log) {
    res.status(404).json({ error: "No mood logged today" });
    return;
  }

  res.json(log);
});

router.get("/moods", async (req, res): Promise<void> => {
  const params = GetMoodLogsQueryParams.safeParse(req.query);
  const days = params.success ? (params.data.days ?? 30) : 30;

  const since = new Date();
  since.setDate(since.getDate() - days);
  const sinceStr = since.toISOString().slice(0, 10);

  const logs = await db
    .select()
    .from(moodLogsTable)
    .where(gte(moodLogsTable.date, sinceStr))
    .orderBy(desc(moodLogsTable.createdAt));

  res.json(logs);
});

router.post("/moods", async (req, res): Promise<void> => {
  const parsed = LogMoodBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const today = todayDate();

  const existing = await db
    .select()
    .from(moodLogsTable)
    .where(eq(moodLogsTable.date, today))
    .limit(1);

  if (existing.length > 0) {
    const [updated] = await db
      .update(moodLogsTable)
      .set({ mood: parsed.data.mood })
      .where(eq(moodLogsTable.id, existing[0].id))
      .returning();
    res.status(201).json(updated);
    return;
  }

  const [log] = await db
    .insert(moodLogsTable)
    .values({ mood: parsed.data.mood, date: today })
    .returning();

  res.status(201).json(log);
});

export default router;
