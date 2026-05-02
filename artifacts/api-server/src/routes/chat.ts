import { Router, type IRouter } from "express";
import { db, chatMessagesTable, usersTable, moodLogsTable, tasksTable } from "@workspace/db";
import { SendChatMessageBody } from "@workspace/api-zod";
import { desc, eq, gte, and } from "drizzle-orm";
import { chatWithCoach } from "../lib/ai";
import { logger } from "../lib/logger";
import { requireAuth } from "../middlewares/requireAuth";

const router: IRouter = Router();

function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

router.get("/chat/messages", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  const messages = await db
    .select()
    .from(chatMessagesTable)
    .where(eq(chatMessagesTable.clerkUserId, userId))
    .orderBy(chatMessagesTable.createdAt)
    .limit(100);

  res.json(messages);
});

router.post("/chat/messages", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  const parsed = SendChatMessageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkUserId, userId)).limit(1);

  const today = todayDate();
  const [todayMood] = await db
    .select()
    .from(moodLogsTable)
    .where(and(eq(moodLogsTable.clerkUserId, userId), eq(moodLogsTable.date, today)))
    .limit(1);

  const todayTasks = await db
    .select()
    .from(tasksTable)
    .where(and(eq(tasksTable.clerkUserId, userId), eq(tasksTable.date, today)));

  const since = new Date();
  since.setDate(since.getDate() - 7);
  const recentMoods = await db
    .select()
    .from(moodLogsTable)
    .where(and(eq(moodLogsTable.clerkUserId, userId), gte(moodLogsTable.date, since.toISOString().slice(0, 10))))
    .orderBy(desc(moodLogsTable.createdAt));

  const completedToday = todayTasks.filter((t) => t.status === "done").length;
  const todayTasksSummary = `${completedToday}/${todayTasks.length} tasks completed today`;

  await db.insert(chatMessagesTable).values({
    clerkUserId: userId,
    role: "user",
    content: parsed.data.content,
  });

  const history = await db
    .select()
    .from(chatMessagesTable)
    .where(eq(chatMessagesTable.clerkUserId, userId))
    .orderBy(chatMessagesTable.createdAt)
    .limit(20);

  const preferredModel = user?.preferredModel ?? "claude";

  const aiResponse = await chatWithCoach(
    history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
    {
      name: user?.name ?? "Student",
      mood: todayMood?.mood ?? "neutral",
      goals: user?.goals ?? [],
      subjects: user?.subjects ?? [],
      todayTasksSummary,
      recentMoods: recentMoods.slice(0, 7).map((m) => m.mood),
      preferredModel,
    }
  );

  const [assistantMsg] = await db.insert(chatMessagesTable).values({
    clerkUserId: userId,
    role: "assistant",
    content: aiResponse,
  }).returning();

  res.json(assistantMsg);
});

router.post("/chat/messages/clear", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  await db.delete(chatMessagesTable).where(eq(chatMessagesTable.clerkUserId, userId));
  res.sendStatus(204);
});

export default router;
