import { pgTable, text, timestamp, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const assignmentsTable = pgTable("assignments", {
  id: text("id").primaryKey(),
  cargoId: text("cargo_id").notNull(),
  proposalId: text("proposal_id").notNull(),
  transportadoraId: text("transportadora_id").notNull(),
  transportadoraName: text("transportadora_name").notNull(),
  motoristaId: text("motorista_id").notNull(),
  motoristaName: text("motorista_name").notNull(),
  status: text("status").notNull().default("pending"),
  value: real("value"),
  message: text("message"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertAssignmentSchema = createInsertSchema(assignmentsTable).omit({ id: true, createdAt: true });
export type InsertAssignment = z.infer<typeof insertAssignmentSchema>;
export type Assignment = typeof assignmentsTable.$inferSelect;
