import { pgTable, text, timestamp, primaryKey } from "drizzle-orm/pg-core";

export const favoritesTable = pgTable("favorites", {
  userId: text("user_id").notNull(),
  cargoId: text("cargo_id").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.userId, t.cargoId] })]);

export type Favorite = typeof favoritesTable.$inferSelect;
