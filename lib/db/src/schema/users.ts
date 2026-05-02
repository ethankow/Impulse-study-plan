import {
  pgTable,
  serial,
  text,
  real,
  jsonb,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  clerkUserId: text("clerk_user_id").unique(),
  name: text("name").notNull(),
  level: text("level").notNull(),
  subjects: text("subjects").array().notNull().default([]),
  goals: text("goals").array().notNull().default([]),
  deadlines: text("deadlines").array().notNull().default([]),
  dailyStudyHours: real("daily_study_hours").notNull().default(4),
  subjectChapters: jsonb("subject_chapters").notNull().default({}),
  subjectMarks: jsonb("subject_marks").notNull().default({}),
  subjectGoals: jsonb("subject_goals").notNull().default({}),
  preferredModel: text("preferred_model").notNull().default("claude"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertUserSchema = createInsertSchema(usersTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
