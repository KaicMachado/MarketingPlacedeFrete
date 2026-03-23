import { pgTable, text, timestamp, real } from "drizzle-orm/pg-core";

export const transactionStatusValues = ["pending", "paid", "failed", "refunded"] as const;
export type TransactionStatus = typeof transactionStatusValues[number];

export const transactionsTable = pgTable("transactions", {
  id: text("id").primaryKey(),
  amount: real("amount").notNull(),
  status: text("status").notNull().default("pending"),
  payerId: text("payer_id").notNull(),
  receiverId: text("receiver_id").notNull(),
  cargoId: text("cargo_id"),
  description: text("description"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Transaction = typeof transactionsTable.$inferSelect;
