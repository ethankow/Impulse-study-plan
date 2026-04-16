import { Router, type IRouter } from "express";
import { db, chatMessagesTable, usersTable, moodLogsTable, tasksTable } from "@workspace/db";
import { SendChatMessageBody } from "@workspace/api-zod";
import { desc, eq, gte } from "drizzle-orm";
import { chatWithCoach } from "../lib/ai";
import { logger } from "../lib/logger";

const router: IRouter = Router();

function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

router.get("/chat/messages", async (_req, res): Promise<void> => {
  const messages = await db
    .select()
    .from(chatMessagesTable)
    .orderBy(chatMessagesTable.createdAt)
    .limit(100);

  res.json(messages);
});

router.post("/chat/messages", async (req, res): Promise<void> => {
  const parsed = SendChatMessageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [user] = await db.select().from(usersTable).limit(1);

  const today = todayDate();
  const [todayMood] = await db
    .select()
    .from(moodLogsTable)
    .where(eq(moodLogsTable.date, today))
    .limit(1);

  const todayTasks = await db
    .select()
    .from(tasksTable)
    .where(eq(tasksTable.date, today));

  const since = new Date();
  since.setDate(since.getDate() - 7);
  const recentMoods = await db
    .select()
    .from(moodLogsTable)
    .where(gte(moodLogsTable.date, since.toISOString().slice(0, 10)))
    .orderBy(desc(moodLogsTable.createdAt));

  const completedToday = todayTasks.filter((t) => t.status === "done").length;
  const todayTasksSummary = `${completedToday}/${todayTasks.length} tasks completed today`;

  await db.insert(chatMessagesTable).values({
    role: "user",
    content: parsed.data.content,
  });

  const history = await db
    .select()
    .from(chatMessagesTable)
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
    role: "assistant",
    content: aiResponse,
  }).returning();

  res.json(assistantMsg);
});

router.post("/chat/messages/clear", async (_req, res): Promise<void> => {
  await db.delete(chatMessagesTable);
  res.sendStatus(204);
});

export default router;
