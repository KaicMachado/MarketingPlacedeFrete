import { pgTable, text, timestamp, real } from "drizzle-orm/pg-core";

export const transactionTypeValues = ["freight_payment", "commission", "payout"] as const;
export type TransactionType = typeof transactionTypeValues[number];

export const transactionStatusValues = ["pending", "paid", "failed", "refunded"] as const;
export type TransactionStatus = typeof transactionStatusValues[number];

export const transactionsTable = pgTable("transactions", {
  id: text("id").primaryKey(),
  type: text("type").notNull().default("freight_payment"),
  amount: real("amount").notNull(),
  commission: real("commission").notNull().default(0),
  netAmount: real("net_amount").notNull().default(0),
  feeRate: real("fee_rate").notNull().default(0.07),
  status: text("status").notNull().default("pending"),
  payerId: text("payer_id").notNull(),
  receiverId: text("receiver_id").notNull(),
  cargoId: text("cargo_id"),
  pixKey: text("pix_key"),
  description: text("description"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Transaction = typeof transactionsTable.$inferSelect;
