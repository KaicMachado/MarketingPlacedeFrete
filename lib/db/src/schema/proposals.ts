import { pgTable, text, timestamp, real, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const proposalStatusEnum = pgEnum("proposal_status", ["pending", "accepted", "rejected"]);

export const proposalsTable = pgTable("proposals", {
  id: text("id").primaryKey(),
  cargoId: text("cargo_id").notNull(),
  userId: text("user_id").notNull(),
  value: real("value").notNull(),
  message: text("message"),
  status: proposalStatusEnum("status").notNull().default("pending"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertProposalSchema = createInsertSchema(proposalsTable).omit({ id: true, createdAt: true });
export type InsertProposal = z.infer<typeof insertProposalSchema>;
export type Proposal = typeof proposalsTable.$inferSelect;
