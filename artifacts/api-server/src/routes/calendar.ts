import { Router, type IRouter } from "express";
import { db, calendarEventsTable } from "@workspace/db";
import { eq, like, and } from "drizzle-orm";
import { requireAuth } from "../middlewares/requireAuth";

const router: IRouter = Router();

router.get("/calendar-events", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  const month = typeof req.query.month === "string" ? req.query.month : new Date().toISOString().slice(0, 7);
  const events = await db
    .select()
    .from(calendarEventsTable)
    .where(and(eq(calendarEventsTable.clerkUserId, userId), like(calendarEventsTable.date, `${month}%`)))
    .orderBy(calendarEventsTable.date);
  res.json(events);
});

router.post("/calendar-events", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  const { date, title, subject, type, color, startTime } = req.body;
  if (!date || !title || !type) {
    res.status(400).json({ error: "date, title, and type are required" });
    return;
  }
  const [event] = await db
    .insert(calendarEventsTable)
    .values({ clerkUserId: userId, date, title, subject: subject ?? null, type, color: color ?? null, startTime: startTime ?? null })
    .returning();
  res.status(201).json(event);
});

router.delete("/calendar-events/:id", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  const id = parseInt(String(req.params.id));
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const deleted = await db
    .delete(calendarEventsTable)
    .where(and(eq(calendarEventsTable.id, id), eq(calendarEventsTable.clerkUserId, userId)))
    .returning();
  if (deleted.length === 0) {
    res.status(404).json({ error: "Event not found" });
    return;
  }
  res.status(204).end();
});

export default router;
