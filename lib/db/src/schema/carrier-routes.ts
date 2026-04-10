import { pgTable, text, timestamp, real, integer } from "drizzle-orm/pg-core";

export const carrierRoutesTable = pgTable("carrier_routes", {
  id: text("id").primaryKey(),
  transportadoraId: text("transportadora_id").notNull(),

  // Rota principal
  origin: text("origin").notNull(),
  originState: text("origin_state").notNull(),
  destination: text("destination").notNull(),
  destinationState: text("destination_state").notNull(),
  departureDate: text("departure_date"),
  arrivalDate: text("arrival_date"),

  // Veículo
  vehicleType: text("vehicle_type").notNull(),
  vehicleCapacity: real("vehicle_capacity"),
  vehiclePlate: text("vehicle_plate"),

  // Retorno disponível
  returnAvailable: integer("return_available").notNull().default(1),
  returnOrigin: text("return_origin"),
  returnOriginState: text("return_origin_state"),
  returnDestination: text("return_destination"),
  returnDestinationState: text("return_destination_state"),
  returnAvailableFrom: text("return_available_from"),
  returnAvailableUntil: text("return_available_until"),
  acceptedCargoTypes: text("accepted_cargo_types"),
  returnNotes: text("return_notes"),
  expectedReturnValue: real("expected_return_value"),

  status: text("status").notNull().default("available"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type CarrierRoute = typeof carrierRoutesTable.$inferSelect;
