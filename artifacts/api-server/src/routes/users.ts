import { Router, type IRouter } from "express";
import { db, usersTable } from "@workspace/db";
import {
  CreateProfileBody,
  UpdateProfileBody,
} from "@workspace/api-zod";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middlewares/requireAuth";

const router: IRouter = Router();

router.get("/users/profile", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkUserId, userId)).limit(1);
  if (!user) {
    res.status(404).json({ error: "No profile found" });
    return;
  }
  res.json(user);
});

router.post("/users/profile", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  const parsed = CreateProfileBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const existing = await db.select().from(usersTable).where(eq(usersTable.clerkUserId, userId)).limit(1);
  if (existing.length > 0) {
    res.status(400).json({ error: "Profile already exists" });
    return;
  }

  const [user] = await db.insert(usersTable).values({
    clerkUserId: userId,
    name: parsed.data.name,
    level: parsed.data.level,
    subjects: parsed.data.subjects,
    goals: parsed.data.goals,
    deadlines: parsed.data.deadlines,
    dailyStudyHours: parsed.data.dailyStudyHours,
    subjectChapters: {},
  }).returning();

  res.status(201).json(user);
});

router.patch("/users/profile", requireAuth, async (req, res): Promise<void> => {
  const userId = (req as any).userId as string;
  const parsed = UpdateProfileBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [existing] = await db.select().from(usersTable).where(eq(usersTable.clerkUserId, userId)).limit(1);
  if (!existing) {
    res.status(404).json({ error: "No profile found" });
    return;
  }

  const updateData: Partial<typeof usersTable.$inferInsert> = {};
  if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
  if (parsed.data.level !== undefined) updateData.level = parsed.data.level;
  if (parsed.data.subjects !== undefined) updateData.subjects = parsed.data.subjects;
  if (parsed.data.goals !== undefined) updateData.goals = parsed.data.goals;
  if (parsed.data.deadlines !== undefined) updateData.deadlines = parsed.data.deadlines;
  if (parsed.data.dailyStudyHours !== undefined) updateData.dailyStudyHours = parsed.data.dailyStudyHours;
  if (parsed.data.subjectChapters !== undefined) updateData.subjectChapters = parsed.data.subjectChapters;
  if (parsed.data.subjectMarks !== undefined) updateData.subjectMarks = parsed.data.subjectMarks;
  if (parsed.data.subjectGoals !== undefined) updateData.subjectGoals = parsed.data.subjectGoals;
  if (parsed.data.preferredModel !== undefined) updateData.preferredModel = parsed.data.preferredModel;

  if (Object.keys(updateData).length === 0) {
    res.json(existing);
    return;
  }

  const [user] = await db.update(usersTable).set(updateData).where(eq(usersTable.clerkUserId, userId)).returning();

  res.json(user);
});

export default router;
