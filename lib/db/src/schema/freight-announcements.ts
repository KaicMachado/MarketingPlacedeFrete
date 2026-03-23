import { pgTable, text, timestamp, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const freightAnnouncementsTable = pgTable("freight_announcements", {
  id: text("id").primaryKey(),
  proposalId: text("proposal_id").notNull(),
  cargoId: text("cargo_id").notNull(),
  transportadoraId: text("transportadora_id").notNull(),
  transportadoraName: text("transportadora_name").notNull(),
  transportadoraCompany: text("transportadora_company"),
  origin: text("origin").notNull(),
  destination: text("destination").notNull(),
  vehicleType: text("vehicle_type"),
  weight: real("weight"),
  freightValue: real("freight_value"),
  notes: text("notes"),
  status: text("status").notNull().default("open"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertFreightAnnouncementSchema = createInsertSchema(freightAnnouncementsTable).omit({ id: true, createdAt: true });
export type InsertFreightAnnouncement = z.infer<typeof insertFreightAnnouncementSchema>;
export type FreightAnnouncement = typeof freightAnnouncementsTable.$inferSelect;
