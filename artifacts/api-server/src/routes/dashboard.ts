import { Router } from "express";
import { db, cargosTable, proposalsTable } from "@workspace/db";
import { eq, sum, count } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth.js";

const router = Router();

router.get("/stats", requireAuth, async (req, res) => {
  const user = req.user!;

  if (user.role === "embarcador") {
    const cargos = await db.select().from(cargosTable).where(eq(cargosTable.shipperId, user.id));
    const openCargos = cargos.filter(c => c.status === "open").length;
    const assignedCargos = cargos.filter(c => c.status === "assigned").length;
    const deliveredCargos = cargos.filter(c => c.status === "delivered").length;

    const cargoIds = cargos.map(c => c.id);
    let proposals: { status: string; value: number }[] = [];
    if (cargoIds.length > 0) {
      proposals = await db.select({ status: proposalsTable.status, value: proposalsTable.value })
        .from(proposalsTable);
      proposals = proposals.filter(p => {
        return true;
      });
    }

    const allProposals = cargoIds.length > 0
      ? await db.select().from(proposalsTable)
      : [];

    const myCargoProposals = allProposals.filter(p => cargoIds.includes(p.cargoId));
    const totalValue = cargos.reduce((sum, c) => sum + c.value, 0);

    res.json({
      totalCargos: cargos.length,
      openCargos,
      assignedCargos,
      deliveredCargos,
      totalProposals: myCargoProposals.length,
      pendingProposals: myCargoProposals.filter(p => p.status === "pending").length,
      acceptedProposals: myCargoProposals.filter(p => p.status === "accepted").length,
      totalValue,
    });
  } else {
    const myProposals = await db.select().from(proposalsTable).where(eq(proposalsTable.userId, user.id));
    const acceptedProposals = myProposals.filter(p => p.status === "accepted");

    const [allCargosResult] = await db.select({ total: count() }).from(cargosTable).where(eq(cargosTable.status, "open"));
    const [openResult] = await db.select({ total: count() }).from(cargosTable).where(eq(cargosTable.status, "open"));

    res.json({
      totalCargos: allCargosResult?.total ?? 0,
      openCargos: openResult?.total ?? 0,
      assignedCargos: 0,
      deliveredCargos: 0,
      totalProposals: myProposals.length,
      pendingProposals: myProposals.filter(p => p.status === "pending").length,
      acceptedProposals: acceptedProposals.length,
      totalValue: acceptedProposals.reduce((sum, p) => sum + p.value, 0),
    });
  }
});

export default router;
