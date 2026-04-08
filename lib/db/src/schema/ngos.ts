import { pgTable, text, integer, real, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const ngosTable = pgTable("ngos", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  specialization: text("specialization").notNull(),
  capacity: integer("capacity").notNull(),
  currentLoad: integer("current_load").notNull().default(0),
  available: boolean("available").notNull().default(true),
  performanceScore: real("performance_score").notNull().default(100),
  completedTasks: integer("completed_tasks").notNull().default(0),
  delayedTasks: integer("delayed_tasks").notNull().default(0),
  failedTasks: integer("failed_tasks").notNull().default(0),
  successRate: real("success_rate").notNull().default(100),
  contactEmail: text("contact_email").notNull(),
  region: text("region").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertNgoSchema = createInsertSchema(ngosTable).omit({ createdAt: true, updatedAt: true });
export type InsertNgo = z.infer<typeof insertNgoSchema>;
export type Ngo = typeof ngosTable.$inferSelect;
