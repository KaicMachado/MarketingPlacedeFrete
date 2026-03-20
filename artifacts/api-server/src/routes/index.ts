import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import authRouter from "./auth.js";
import cargosRouter from "./cargos.js";
import proposalsRouter from "./proposals.js";
import dashboardRouter from "./dashboard.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/cargos", cargosRouter);
router.use("/proposals", proposalsRouter);
router.use("/dashboard", dashboardRouter);

export default router;
