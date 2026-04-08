import { pgTable, text, real, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const tasksTable = pgTable("tasks", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  area: text("area").notNull(),
  priority: text("priority").notNull().default("medium"),
  impactScore: real("impact_score").notNull().default(50),
  status: text("status").notNull().default("pending"),
  assignedNgoId: text("assigned_ngo_id"),
  assignedNgoName: text("assigned_ngo_name"),
  proofText: text("proof_text"),
  proofStatus: text("proof_status"),
  verificationStatus: text("verification_status").default("unverified"),
  verificationNote: text("verification_note"),
  totalFundsAllocated: real("total_funds_allocated").default(0),
  fundsUsed: real("funds_used").default(0),
  fundsRemaining: real("funds_remaining").default(0),
  peopleHelped: integer("people_helped").default(0),
  workCompletionPercentage: real("work_completion_percentage").default(0),
  fundEfficiency: real("fund_efficiency"),
  dueDate: timestamp("due_date", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertTaskSchema = createInsertSchema(tasksTable).omit({ createdAt: true, updatedAt: true });
export type InsertTask = z.infer<typeof insertTaskSchema>;
export type Task = typeof tasksTable.$inferSelect;
