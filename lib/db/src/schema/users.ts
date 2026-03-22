import { pgTable, text, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const userRoleEnum = pgEnum("user_role", ["embarcador", "transportadora", "motorista"]);

export const usersTable = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: userRoleEnum("role").notNull(),
  company: text("company"),
  phone: text("phone"),

  // Motorista - Documentos
  cnh: text("cnh"),
  cnhCategory: text("cnh_category"),
  cnhExpiry: text("cnh_expiry"),
  antt: text("antt"),

  // Motorista - Endereço
  address: text("address"),
  city: text("city"),
  state: text("state"),
  zipCode: text("zip_code"),

  // Motorista - Veículo
  vehicleType: text("vehicle_type"),
  vehicleBrand: text("vehicle_brand"),
  vehicleModel: text("vehicle_model"),
  vehicleYear: text("vehicle_year"),
  vehiclePlate: text("vehicle_plate"),

  // Motorista - Fotos
  profilePhotoUrl: text("profile_photo_url"),
  vehiclePhotoUrl: text("vehicle_photo_url"),

  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertUserSchema = createInsertSchema(usersTable).omit({ id: true, createdAt: true });
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
