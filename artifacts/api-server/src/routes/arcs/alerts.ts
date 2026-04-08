import { Router } from "express";
import { db, alertsTable } from "@workspace/db";
import { GetAlertsResponse } from "@workspace/api-zod";

const router = Router();

router.get("/alerts", async (req, res): Promise<void> => {
  const alerts = await db.select().from(alertsTable).orderBy(alertsTable.createdAt);
  res.json(GetAlertsResponse.parse(alerts.map(a => ({
    ...a,
    createdAt: a.createdAt.toISOString(),
  }))));
});

export default router;
