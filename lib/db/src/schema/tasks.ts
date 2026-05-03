import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const tasksTable = pgTable("tasks", {
  id: serial("id").primaryKey(),
  clerkUserId: text("clerk_user_id"),
  date: text("date").notNull(),
  title: text("title").notNull(),
  subject: text("subject").notNull(),
  type: text("type").notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
  difficulty: text("difficulty").notNull(),
  description: text("description").notNull(),
  status: text("status").notNull().default("pending"),
  swapCount: integer("swap_count").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
  manuallyEdited: boolean("manually_edited").notNull().default(false),
  sessionStart: text("session_start"),
  sessionEnd: text("session_end"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertTaskSchema = createInsertSchema(tasksTable).omit({ id: true, createdAt: true });
export type InsertTask = z.infer<typeof insertTaskSchema>;
export type Task = typeof tasksTable.$inferSelect;
