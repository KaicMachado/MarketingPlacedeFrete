import { pgTable, text, timestamp, integer } from "drizzle-orm/pg-core";

export const ratingsTable = pgTable("ratings", {
  id: text("id").primaryKey(),
  cargoId: text("cargo_id").notNull(),
  fromUserId: text("from_user_id").notNull(),
  toUserId: text("to_user_id").notNull(),
  fromRole: text("from_role").notNull(),
  score: integer("score").notNull(),
  comment: text("comment"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Rating = typeof ratingsTable.$inferSelect;
