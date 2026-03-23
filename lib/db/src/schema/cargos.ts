import { pgTable, text, timestamp, real, integer, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const cargoStatusEnum = pgEnum("cargo_status", ["open", "assigned", "delivered"]);

export const cargosTable = pgTable("cargos", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  origin: text("origin").notNull(),
  destination: text("destination").notNull(),
  value: real("value").notNull(),
  weight: real("weight").notNull(),
  vehicleType: text("vehicle_type"),
  description: text("description"),
  imageUrl: text("image_url"),
  isUrgent: integer("is_urgent").notNull().default(0),
  status: cargoStatusEnum("status").notNull().default("open"),
  shipperId: text("shipper_id").notNull(),
  proposalCount: integer("proposal_count").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertCargoSchema = createInsertSchema(cargosTable).omit({ id: true, createdAt: true, proposalCount: true });
export type InsertCargo = z.infer<typeof insertCargoSchema>;
export type Cargo = typeof cargosTable.$inferSelect;
