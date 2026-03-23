import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const announcementInterestsTable = pgTable("announcement_interests", {
  id: text("id").primaryKey(),
  announcementId: text("announcement_id").notNull(),
  motoristaId: text("motorista_id").notNull(),
  motoristaName: text("motorista_name").notNull(),
  transportadoraId: text("transportadora_id").notNull(),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertAnnouncementInterestSchema = createInsertSchema(announcementInterestsTable).omit({ id: true, createdAt: true });
export type InsertAnnouncementInterest = z.infer<typeof insertAnnouncementInterestSchema>;
export type AnnouncementInterest = typeof announcementInterestsTable.$inferSelect;
