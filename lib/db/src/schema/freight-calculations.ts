import { pgTable, text, timestamp, real, integer, jsonb } from "drizzle-orm/pg-core";

export const freightCalculationsTable = pgTable("freight_calculations", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  label: text("label"),
  origin: text("origin").notNull(),
  destination: text("destination").notNull(),
  distanceKm: real("distance_km").notNull(),
  vehicleType: text("vehicle_type").notNull(),
  cargoType: text("cargo_type").notNull(),
  weightKg: real("weight_kg").notNull(),
  anttMinimum: real("antt_minimum").notNull(),
  totalGross: real("total_gross").notNull(),
  suggestedPrice: real("suggested_price").notNull(),
  tollValue: real("toll_value").notNull().default(0),
  snapshot: jsonb("snapshot").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type FreightCalculation = typeof freightCalculationsTable.$inferSelect;
