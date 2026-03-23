import { pgTable, text, timestamp, primaryKey } from "drizzle-orm/pg-core";

export const favoriteCarriersTable = pgTable("favorite_carriers", {
  embarcadorId: text("embarcador_id").notNull(),
  transportadoraId: text("transportadora_id").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.embarcadorId, t.transportadoraId] })]);

export type FavoriteCarrier = typeof favoriteCarriersTable.$inferSelect;
