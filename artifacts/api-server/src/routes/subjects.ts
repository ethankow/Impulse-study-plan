import { Router, type IRouter } from "express";
import { db, tasksTable } from "@workspace/db";
import { gte } from "drizzle-orm";

const router: IRouter = Router();

router.get("/subjects/stats", async (_req, res): Promise<void> => {
  const since = new Date();
  since.setDate(since.getDate() - 30);
  const sinceStr = since.toISOString().slice(0, 10);

  const tasks = await db
    .select()
    .from(tasksTable)
    .where(gte(tasksTable.date, sinceStr));

  const statsMap: Record<string, { totalTasks: number; completedTasks: number; minutesStudied: number }> = {};

  for (const task of tasks) {
    if (task.subject === "Wellness" || task.subject === "Break" || task.type !== "study") continue;
    if (!statsMap[task.subject]) {
      statsMap[task.subject] = { totalTasks: 0, completedTasks: 0, minutesStudied: 0 };
    }
    statsMap[task.subject].totalTasks++;
    if (task.status === "done") {
      statsMap[task.subject].completedTasks++;
      statsMap[task.subject].minutesStudied += task.durationMinutes;
    }
  }

  const result = Object.entries(statsMap).map(([subject, stats]) => ({
    subject,
    ...stats,
  }));

  res.json(result);
});

export default router;
