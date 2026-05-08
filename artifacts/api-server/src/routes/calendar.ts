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
  if (!date || typeof date !== "string") {
    res.status(400).json({ error: "date is required and must be a string" });
    return;
  }
  if (!title || typeof title !== "string" || title.trim().length === 0) {
    res.status(400).json({ error: "title is required" });
    return;
  }
  const VALID_TYPES = ["study", "exam", "homework", "reminder"];
  if (!type || !VALID_TYPES.includes(type)) {
    res.status(400).json({ error: `type must be one of: ${VALID_TYPES.join(", ")}` });
    return;
  }
  const [event] = await db
    .insert(calendarEventsTable)
    .values({
      clerkUserId: userId,
      date: date.trim(),
      title: title.trim(),
      subject: typeof subject === "string" ? subject.trim() : null,
      type,
      color: typeof color === "string" ? color.trim() : null,
      startTime: typeof startTime === "string" ? startTime.trim() : null,
    })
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
