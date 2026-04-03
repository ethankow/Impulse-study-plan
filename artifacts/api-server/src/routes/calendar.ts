import { Router, type IRouter } from "express";
import { db, calendarEventsTable } from "@workspace/db";
import { eq, like } from "drizzle-orm";

const router: IRouter = Router();

router.get("/calendar-events", async (req, res): Promise<void> => {
  const month = typeof req.query.month === "string" ? req.query.month : new Date().toISOString().slice(0, 7);
  const events = await db
    .select()
    .from(calendarEventsTable)
    .where(like(calendarEventsTable.date, `${month}%`))
    .orderBy(calendarEventsTable.date);
  res.json(events);
});

router.post("/calendar-events", async (req, res): Promise<void> => {
  const { date, title, subject, type, color, startTime } = req.body;
  if (!date || !title || !type) {
    res.status(400).json({ error: "date, title, and type are required" });
    return;
  }
  const [event] = await db
    .insert(calendarEventsTable)
    .values({ date, title, subject: subject ?? null, type, color: color ?? null, startTime: startTime ?? null })
    .returning();
  res.status(201).json(event);
});

router.delete("/calendar-events/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const deleted = await db.delete(calendarEventsTable).where(eq(calendarEventsTable.id, id)).returning();
  if (deleted.length === 0) {
    res.status(404).json({ error: "Event not found" });
    return;
  }
  res.status(204).end();
});

export default router;
