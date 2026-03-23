import { pgTable, text, timestamp, integer } from "drizzle-orm/pg-core";

export const collaboratorsTable = pgTable("collaborators", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  accessLevel: text("access_level").notNull().default("operacional"),
  isActive: integer("is_active").notNull().default(1),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Collaborator = typeof collaboratorsTable.$inferSelect;
