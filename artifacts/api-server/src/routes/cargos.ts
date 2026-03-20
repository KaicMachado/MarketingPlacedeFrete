import { Router } from "express";
import { randomUUID } from "crypto";
import { db, cargosTable, usersTable, proposalsTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth.js";
import { CreateCargoBody, ListCargosQueryParams } from "@workspace/api-zod";

const router = Router();

router.get("/", async (req, res) => {
  const parsed = ListCargosQueryParams.safeParse(req.query);
  const statusFilter = parsed.success && parsed.data.status ? parsed.data.status : null;

  const query = db
    .select({
      id: cargosTable.id,
      title: cargosTable.title,
      origin: cargosTable.origin,
      destination: cargosTable.destination,
      value: cargosTable.value,
      weight: cargosTable.weight,
      description: cargosTable.description,
      status: cargosTable.status,
      shipperId: cargosTable.shipperId,
      shipperName: usersTable.name,
      proposalCount: cargosTable.proposalCount,
      createdAt: cargosTable.createdAt,
    })
    .from(cargosTable)
    .leftJoin(usersTable, eq(cargosTable.shipperId, usersTable.id));

  const results = statusFilter
    ? await query.where(eq(cargosTable.status, statusFilter as "open" | "assigned" | "delivered"))
    : await query.orderBy(sql`${cargosTable.createdAt} DESC`);

  res.json(results.map(r => ({ ...r, shipperName: r.shipperName ?? "Desconhecido" })));
});

router.get("/my", requireAuth, async (req, res) => {
  const results = await db
    .select({
      id: cargosTable.id,
      title: cargosTable.title,
      origin: cargosTable.origin,
      destination: cargosTable.destination,
      value: cargosTable.value,
      weight: cargosTable.weight,
      description: cargosTable.description,
      status: cargosTable.status,
      shipperId: cargosTable.shipperId,
      shipperName: usersTable.name,
      proposalCount: cargosTable.proposalCount,
      createdAt: cargosTable.createdAt,
    })
    .from(cargosTable)
    .leftJoin(usersTable, eq(cargosTable.shipperId, usersTable.id))
    .where(eq(cargosTable.shipperId, req.user!.id))
    .orderBy(sql`${cargosTable.createdAt} DESC`);

  res.json(results.map(r => ({ ...r, shipperName: r.shipperName ?? "Desconhecido" })));
});

router.post("/", requireAuth, requireRole("embarcador"), async (req, res) => {
  const parsed = CreateCargoBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Dados inválidos: " + parsed.error.message });
    return;
  }
  const { title, origin, destination, value, weight, description } = parsed.data;
  const id = randomUUID();

  const [cargo] = await db.insert(cargosTable).values({
    id,
    title,
    origin,
    destination,
    value,
    weight,
    description: description ?? null,
    status: "open",
    shipperId: req.user!.id,
    proposalCount: 0,
  }).returning();

  const [shipper] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, req.user!.id));

  res.status(201).json({ ...cargo, shipperName: shipper?.name ?? "Desconhecido" });
});

router.get("/:id", async (req, res) => {
  const [cargo] = await db
    .select({
      id: cargosTable.id,
      title: cargosTable.title,
      origin: cargosTable.origin,
      destination: cargosTable.destination,
      value: cargosTable.value,
      weight: cargosTable.weight,
      description: cargosTable.description,
      status: cargosTable.status,
      shipperId: cargosTable.shipperId,
      shipperName: usersTable.name,
      proposalCount: cargosTable.proposalCount,
      createdAt: cargosTable.createdAt,
    })
    .from(cargosTable)
    .leftJoin(usersTable, eq(cargosTable.shipperId, usersTable.id))
    .where(eq(cargosTable.id, req.params.id));

  if (!cargo) {
    res.status(404).json({ error: "Carga não encontrada" });
    return;
  }

  const proposals = await db
    .select({
      id: proposalsTable.id,
      cargoId: proposalsTable.cargoId,
      userId: proposalsTable.userId,
      userName: usersTable.name,
      userRole: usersTable.role,
      company: usersTable.company,
      value: proposalsTable.value,
      message: proposalsTable.message,
      status: proposalsTable.status,
      createdAt: proposalsTable.createdAt,
    })
    .from(proposalsTable)
    .leftJoin(usersTable, eq(proposalsTable.userId, usersTable.id))
    .where(eq(proposalsTable.cargoId, req.params.id))
    .orderBy(sql`${proposalsTable.createdAt} DESC`);

  res.json({
    ...cargo,
    shipperName: cargo.shipperName ?? "Desconhecido",
    proposals: proposals.map(p => ({
      ...p,
      userName: p.userName ?? "Desconhecido",
      userRole: p.userRole ?? "motorista",
    })),
  });
});

export default router;
