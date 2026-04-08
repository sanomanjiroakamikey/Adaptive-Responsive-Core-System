import { Router } from "express";
import { db, tasksTable, ngosTable, alertsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  GetDashboardSummaryResponse,
  GetCompletionChartResponse,
  GetAreaStatsResponse,
} from "@workspace/api-zod";

const router = Router();

router.get("/dashboard/summary", async (_req, res): Promise<void> => {
  const tasks = await db.select().from(tasksTable);
  const ngos = await db.select().from(ngosTable);
  const alerts = await db.select().from(alertsTable);

  const totalTasks = tasks.length;
  const pendingTasks = tasks.filter(t => t.status === "pending").length;
  const assignedTasks = tasks.filter(t => t.status === "assigned" || t.status === "in_progress").length;
  const completedTasks = tasks.filter(t => t.status === "completed").length;
  const failedTasks = tasks.filter(t => t.status === "failed").length;
  const delayedTasks = tasks.filter(t => t.status === "delayed").length;
  const totalNgos = ngos.length;
  const activeNgos = ngos.filter(n => n.available).length;
  const totalAlerts = alerts.filter(a => !a.resolved).length;
  const criticalAlerts = alerts.filter(a => !a.resolved && a.severity === "critical").length;
  const deadZones = alerts.filter(a => !a.resolved && a.type === "dead_zone").length;
  const overallCompletionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const totalFundsAllocated = tasks.reduce((s, t) => s + (t.totalFundsAllocated ?? 0), 0);
  const totalFundsUsed = tasks.reduce((s, t) => s + (t.fundsUsed ?? 0), 0);
  const fundsUtilizationRate = totalFundsAllocated > 0 ? Math.round((totalFundsUsed / totalFundsAllocated) * 100) : 0;
  const flaggedTasks = tasks.filter(t => t.verificationStatus === "flagged").length;

  res.json(GetDashboardSummaryResponse.parse({
    totalTasks, pendingTasks, assignedTasks, completedTasks, failedTasks, delayedTasks,
    totalNgos, activeNgos, totalAlerts, criticalAlerts, deadZones, overallCompletionRate,
    totalFundsAllocated, totalFundsUsed, fundsUtilizationRate, flaggedTasks,
  }));
});

router.get("/dashboard/completion-chart", async (_req, res): Promise<void> => {
  const tasks = await db.select().from(tasksTable);
  const areas = [...new Set(tasks.map(t => t.area))];

  const chartData = areas.map(area => {
    const areaTasks = tasks.filter(t => t.area === area);
    return {
      label: area,
      completed: areaTasks.filter(t => t.status === "completed").length,
      pending: areaTasks.filter(t => t.status === "pending").length,
      failed: areaTasks.filter(t => t.status === "failed").length,
      total: areaTasks.length,
    };
  });

  res.json(GetCompletionChartResponse.parse(chartData));
});

router.get("/dashboard/area-stats", async (_req, res): Promise<void> => {
  const tasks = await db.select().from(tasksTable);
  const alerts = await db.select().from(alertsTable);

  const areas = [...new Set(tasks.map(t => t.area))];

  const areaStats = areas.map(area => {
    const areaTasks = tasks.filter(t => t.area === area);
    const completedTasks = areaTasks.filter(t => t.status === "completed").length;
    const pendingTasks = areaTasks.filter(t => t.status === "pending").length;
    const totalTasks = areaTasks.length;
    const isDeadZone = alerts.some(a => !a.resolved && a.type === "dead_zone" && a.area === area);
    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    const assignedNgoIds = new Set(areaTasks.filter(t => t.assignedNgoId).map(t => t.assignedNgoId));
    const totalFundsAllocated = areaTasks.reduce((s, t) => s + (t.totalFundsAllocated ?? 0), 0);
    const fundsUsed = areaTasks.reduce((s, t) => s + (t.fundsUsed ?? 0), 0);

    return {
      area, totalTasks, completedTasks, pendingTasks,
      assignedNgos: assignedNgoIds.size,
      isDeadZone, completionRate, totalFundsAllocated, fundsUsed,
    };
  });

  res.json(GetAreaStatsResponse.parse(areaStats));
});

export default router;
