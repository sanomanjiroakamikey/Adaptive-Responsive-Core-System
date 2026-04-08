import { Router } from "express";
import { db, tasksTable, ngosTable, alertsTable } from "@workspace/db";
import { eq, not } from "drizzle-orm";
import {
  GetFundDashboardResponse,
  GetFundNgoComparisonResponse,
  GetFlaggedTasksResponse,
} from "@workspace/api-zod";
import type { Task } from "@workspace/db";

function serializeTask(t: Task) {
  return {
    ...t,
    dueDate: t.dueDate ? t.dueDate.toISOString() : null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    totalFundsAllocated: t.totalFundsAllocated ?? 0,
    fundsUsed: t.fundsUsed ?? 0,
    fundsRemaining: t.fundsRemaining ?? 0,
    peopleHelped: t.peopleHelped ?? 0,
    workCompletionPercentage: t.workCompletionPercentage ?? 0,
    fundEfficiency: t.fundEfficiency ?? null,
    verificationStatus: t.verificationStatus ?? "unverified",
    verificationNote: t.verificationNote ?? null,
  };
}

const router = Router();

router.get("/fund-dashboard", async (_req, res): Promise<void> => {
  const tasks = await db.select().from(tasksTable);
  const ngos = await db.select().from(ngosTable);
  const alerts = await db.select().from(alertsTable);

  const totalFundsAllocated = tasks.reduce((s, t) => s + (t.totalFundsAllocated ?? 0), 0);
  const totalFundsUsed = tasks.reduce((s, t) => s + (t.fundsUsed ?? 0), 0);
  const totalFundsRemaining = Math.max(0, totalFundsAllocated - totalFundsUsed);
  const utilizationRate = totalFundsAllocated > 0 ? Math.round((totalFundsUsed / totalFundsAllocated) * 100) : 0;
  const totalPeopleHelped = tasks.reduce((s, t) => s + (t.peopleHelped ?? 0), 0);
  const averageCostPerPerson = totalPeopleHelped > 0 ? Math.round(totalFundsUsed / totalPeopleHelped) : 0;
  const flaggedTasksCount = tasks.filter(t => t.verificationStatus === "flagged").length;
  const suspiciousNgosCount = ngos.filter(n => n.suspicionScore >= 40).length;
  const verifiedTasksCount = tasks.filter(t => t.verificationStatus === "verified").length;
  const pendingVerificationCount = tasks.filter(t => t.verificationStatus === "pending").length;
  const highEfficiencyNgos = ngos.filter(n => n.fundEfficiencyScore >= 75).length;
  const lowEfficiencyNgos = ngos.filter(n => n.fundEfficiencyScore < 40 && n.totalFundsReceived > 0).length;
  const totalFundAlerts = alerts.filter(a => !a.resolved && (a.type === "fund_misuse" || a.type === "low_efficiency" || a.type === "unverified_work")).length;

  res.json(GetFundDashboardResponse.parse({
    totalFundsAllocated,
    totalFundsUsed,
    totalFundsRemaining,
    utilizationRate,
    totalPeopleHelped,
    averageCostPerPerson,
    flaggedTasksCount,
    suspiciousNgosCount,
    verifiedTasksCount,
    pendingVerificationCount,
    highEfficiencyNgos,
    lowEfficiencyNgos,
    totalFundAlerts,
  }));
});

router.get("/fund-dashboard/ngo-comparison", async (_req, res): Promise<void> => {
  const ngos = await db.select().from(ngosTable);

  const comparison = ngos.map(n => ({
    name: n.name,
    fundsReceived: n.totalFundsReceived,
    fundsUsed: n.totalFundsUsed,
    peopleHelped: 0,
    trustScore: n.trustScore,
    suspicionScore: n.suspicionScore,
    fundEfficiency: n.fundEfficiencyScore,
  }));

  const tasks = await db.select().from(tasksTable);
  for (const ngo of ngos) {
    const ngoTasks = tasks.filter(t => t.assignedNgoId === ngo.id);
    const idx = comparison.findIndex(c => c.name === ngo.name);
    if (idx >= 0) {
      comparison[idx].peopleHelped = ngoTasks.reduce((s, t) => s + (t.peopleHelped ?? 0), 0);
    }
  }

  res.json(GetFundNgoComparisonResponse.parse(comparison));
});

router.get("/fund-dashboard/flagged-tasks", async (_req, res): Promise<void> => {
  const tasks = await db.select().from(tasksTable);

  const flagged = tasks.filter(t =>
    t.verificationStatus === "flagged" ||
    (t.totalFundsAllocated && t.totalFundsAllocated > 0 && (t.workCompletionPercentage ?? 0) < 20 && (t.fundsUsed ?? 0) > t.totalFundsAllocated * 0.4)
  );

  res.json(GetFlaggedTasksResponse.parse(flagged.map(serializeTask)));
});

export default router;
