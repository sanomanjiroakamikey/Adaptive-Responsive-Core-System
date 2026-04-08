import { Router, type IRouter } from "express";
import healthRouter from "./health";
import tasksRouter from "./arcs/tasks";
import ngosRouter from "./arcs/ngos";
import assignmentsRouter from "./arcs/assignments";
import proofsRouter from "./arcs/proofs";
import alertsRouter from "./arcs/alerts";
import dashboardRouter from "./arcs/dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(tasksRouter);
router.use(ngosRouter);
router.use(assignmentsRouter);
router.use(proofsRouter);
router.use(alertsRouter);
router.use(dashboardRouter);

export default router;
