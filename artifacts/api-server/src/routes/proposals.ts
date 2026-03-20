import { Router } from "express";
import { randomUUID } from "crypto";
import { db, proposalsTable, cargosTable, usersTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { requireAuth, requireRole } from "../middlewares/auth.js";
import { CreateProposalBody } from "@workspace/api-zod";

const router = Router();

router.post("/", requireAuth, requireRole("transportadora", "motorista"), async (req, res) => {
  const parsed = CreateProposalBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Dados inválidos: " + parsed.error.message });
    return;
  }
  const { cargoId, value, message } = parsed.data;

  const [cargo] = await db.select().from(cargosTable).where(eq(cargosTable.id, cargoId));
  if (!cargo) {
    res.status(404).json({ error: "Carga não encontrada" });
    return;
  }
  if (cargo.status !== "open") {
    res.status(400).json({ error: "Esta carga não está disponível para propostas" });
    return;
  }

  const id = randomUUID();
  const [proposal] = await db.insert(proposalsTable).values({
    id,
    cargoId,
    userId: req.user!.id,
    value,
    message: message ?? null,
    status: "pending",
  }).returning();

  await db.update(cargosTable)
    .set({ proposalCount: sql`${cargosTable.proposalCount} + 1` })
    .where(eq(cargosTable.id, cargoId));

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user!.id));

  res.status(201).json({
    ...proposal,
    userName: user?.name ?? "Desconhecido",
    userRole: user?.role ?? "motorista",
    company: user?.company ?? null,
  });
});

router.get("/", requireAuth, async (req, res) => {
  const results = await db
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
      cargoTitle: cargosTable.title,
      cargoOrigin: cargosTable.origin,
      cargoDestination: cargosTable.destination,
    })
    .from(proposalsTable)
    .leftJoin(usersTable, eq(proposalsTable.userId, usersTable.id))
    .leftJoin(cargosTable, eq(proposalsTable.cargoId, cargosTable.id))
    .where(eq(proposalsTable.userId, req.user!.id))
    .orderBy(sql`${proposalsTable.createdAt} DESC`);

  res.json(results.map(r => ({
    ...r,
    userName: r.userName ?? "Desconhecido",
    userRole: r.userRole ?? "motorista",
    cargoTitle: r.cargoTitle ?? "Carga removida",
    cargoOrigin: r.cargoOrigin ?? "",
    cargoDestination: r.cargoDestination ?? "",
  })));
});

router.post("/:id/accept", requireAuth, requireRole("embarcador"), async (req, res) => {
  const [proposal] = await db.select().from(proposalsTable).where(eq(proposalsTable.id, req.params.id));
  if (!proposal) {
    res.status(404).json({ error: "Proposta não encontrada" });
    return;
  }

  const [cargo] = await db.select().from(cargosTable).where(eq(cargosTable.id, proposal.cargoId));
  if (!cargo || cargo.shipperId !== req.user!.id) {
    res.status(403).json({ error: "Acesso negado" });
    return;
  }

  const [updated] = await db.update(proposalsTable)
    .set({ status: "accepted" })
    .where(eq(proposalsTable.id, req.params.id))
    .returning();

  await db.update(cargosTable)
    .set({ status: "assigned" })
    .where(eq(cargosTable.id, proposal.cargoId));

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, proposal.userId));

  res.json({
    ...updated,
    userName: user?.name ?? "Desconhecido",
    userRole: user?.role ?? "motorista",
    company: user?.company ?? null,
  });
});

export default router;
