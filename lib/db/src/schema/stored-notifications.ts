import { pgTable, text, timestamp, boolean } from "drizzle-orm/pg-core";

export const storedNotificationsTable = pgTable("notifications", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  message: text("message").notNull(),
  read: boolean("read").notNull().default(false),
  type: text("type"),
  link: text("link"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type StoredNotification = typeof storedNotificationsTable.$inferSelect;
