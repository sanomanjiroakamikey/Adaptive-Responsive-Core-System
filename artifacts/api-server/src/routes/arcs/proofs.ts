import { Router } from "express";
import { db, tasksTable, ngosTable, alertsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";
import {
  SubmitProofBody,
  SubmitProofResponse,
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

router.post("/proof", async (req, res): Promise<void> => {
  const parsed = SubmitProofBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", message: parsed.error.message });
    return;
  }

  const { taskId, ngoId, proofText, fundsUsed, peopleHelped, workCompletionPercentage } = parsed.data;

  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, taskId));
  if (!task) {
    res.status(404).json({ error: "not_found", message: "Task not found" });
    return;
  }

  const [ngo] = await db.select().from(ngosTable).where(eq(ngosTable.id, ngoId));
  if (!ngo) {
    res.status(404).json({ error: "not_found", message: "NGO not found" });
    return;
  }

  const actualFundsUsed = fundsUsed ?? task.fundsUsed ?? 0;
  const actualPeopleHelped = peopleHelped ?? task.peopleHelped ?? 0;
  const actualWorkPct = workCompletionPercentage ?? task.workCompletionPercentage ?? 0;
  const allocated = task.totalFundsAllocated ?? 0;
  const fundsRemaining = Math.max(0, allocated - actualFundsUsed);

  let fundEfficiency: number | null = null;
  if (actualFundsUsed > 0) {
    const costPerPerson = actualPeopleHelped > 0 ? actualFundsUsed / actualPeopleHelped : 0;
    const efficiencyByWork = actualWorkPct;
    const efficiencyByFunds = actualPeopleHelped > 0 ? Math.min(100, (actualPeopleHelped * 200) / Math.max(1, actualFundsUsed / 100)) : 0;
    fundEfficiency = Math.round((efficiencyByWork + efficiencyByFunds) / 2);
  }

  let isSuspicious = false;
  if (allocated > 0 && actualWorkPct < 30 && actualFundsUsed > allocated * 0.5) isSuspicious = true;
  if (allocated > 0 && actualFundsUsed > allocated * 0.8 && actualWorkPct < 20) isSuspicious = true;

  const [updated] = await db.update(tasksTable)
    .set({
      proofText,
      proofStatus: "pending",
      verificationStatus: "pending",
      status: "completed",
      fundsUsed: actualFundsUsed,
      fundsRemaining,
      peopleHelped: actualPeopleHelped,
      workCompletionPercentage: actualWorkPct,
      fundEfficiency,
      updatedAt: new Date(),
    })
    .where(eq(tasksTable.id, taskId))
    .returning();

  const totalAttempts = ngo.completedTasks + ngo.failedTasks + 1;
  const newCompletedTasks = ngo.completedTasks + 1;
  const successRate = Math.round((newCompletedTasks / totalAttempts) * 100);
  const newTotalFundsUsed = ngo.totalFundsUsed + actualFundsUsed;
  const newTotalFundsReceived = ngo.totalFundsReceived + (allocated > ngo.totalFundsReceived ? allocated : 0);

  let newSuspicionScore = ngo.suspicionScore;
  if (isSuspicious) {
    newSuspicionScore = Math.min(100, ngo.suspicionScore + 25);

    await db.insert(alertsTable).values({
      id: randomUUID(),
      type: "fund_misuse",
      severity: "critical",
      title: `Suspicious Proof Submitted: ${task.title}`,
      message: `High funds disbursed (₹${actualFundsUsed.toLocaleString()}) but only ${actualWorkPct}% work reported. Auto-flagged for review.`,
      area: task.area,
      taskId: task.id,
      ngoId,
      resolved: false,
    });
  }

  const newFundEfficiency = fundEfficiency ?? ngo.fundEfficiencyScore;
  const avgFundEfficiency = Math.round((ngo.fundEfficiencyScore * ngo.completedTasks + newFundEfficiency) / (ngo.completedTasks + 1));
  const performanceScore = Math.round(successRate * 0.4 + Math.max(0, 100 - ngo.delayedTasks * 5) * 0.3 + Math.min(100, Math.max(0, 100 - newSuspicionScore)) * 0.3);
  const trustScore = Math.round(Math.max(0, 100 - newSuspicionScore * 0.7 - (ngo.failedTasks * 3)));

  await db.update(ngosTable)
    .set({
      completedTasks: newCompletedTasks,
      currentLoad: Math.max(0, ngo.currentLoad - 1),
      successRate,
      performanceScore,
      totalFundsUsed: newTotalFundsUsed,
      totalFundsReceived: newTotalFundsReceived,
      suspicionScore: newSuspicionScore,
      trustScore,
      fundEfficiencyScore: avgFundEfficiency,
    })
    .where(eq(ngosTable.id, ngoId));

  res.json(SubmitProofResponse.parse({
    task: serializeTask(updated),
    proofStatus: "pending",
    message: isSuspicious
      ? "Proof submitted but flagged for suspicious fund-to-work ratio. Coordinators will review."
      : "Proof submitted successfully. Pending verification by coordinators.",
  }));
});

export default router;
