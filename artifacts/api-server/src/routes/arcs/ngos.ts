import { Router } from "express";
import { db, ngosTable, tasksTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";
import {
  CreateNgoBody,
  GetNgoParams,
  GetNgoFundUtilizationParams,
  GetNgosResponse,
  GetNgoResponse,
  GetNgoFundUtilizationResponse,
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

function serializeNgo(n: typeof ngosTable.$inferSelect) {
  return {
    ...n,
    totalFundsReceived: n.totalFundsReceived ?? 0,
    totalFundsUsed: n.totalFundsUsed ?? 0,
    suspicionScore: n.suspicionScore ?? 0,
    trustScore: n.trustScore ?? 100,
    fundEfficiencyScore: n.fundEfficiencyScore ?? 100,
  };
}

const router = Router();

router.get("/ngos", async (_req, res): Promise<void> => {
  const ngos = await db.select().from(ngosTable).orderBy(ngosTable.name);
  res.json(GetNgosResponse.parse(ngos.map(serializeNgo)));
});

router.post("/ngos", async (req, res): Promise<void> => {
  const parsed = CreateNgoBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", message: parsed.error.message });
    return;
  }

  const id = randomUUID();
  const [ngo] = await db.insert(ngosTable).values({
    id,
    ...parsed.data,
    currentLoad: 0,
    available: true,
    performanceScore: 100,
    completedTasks: 0,
    delayedTasks: 0,
    failedTasks: 0,
    successRate: 100,
    totalFundsReceived: 0,
    totalFundsUsed: 0,
    suspicionScore: 0,
    trustScore: 100,
    fundEfficiencyScore: 100,
  }).returning();

  res.status(201).json(GetNgoResponse.parse(serializeNgo(ngo)));
});

router.get("/ngos/:ngoId", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.ngoId) ? req.params.ngoId[0] : req.params.ngoId;
  const params = GetNgoParams.safeParse({ ngoId: rawId });
  if (!params.success) {
    res.status(400).json({ error: "validation_error", message: params.error.message });
    return;
  }

  const [ngo] = await db.select().from(ngosTable).where(eq(ngosTable.id, params.data.ngoId));
  if (!ngo) {
    res.status(404).json({ error: "not_found", message: "NGO not found" });
    return;
  }

  res.json(GetNgoResponse.parse(serializeNgo(ngo)));
});

router.get("/ngos/:ngoId/fund-utilization", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.ngoId) ? req.params.ngoId[0] : req.params.ngoId;
  const params = GetNgoFundUtilizationParams.safeParse({ ngoId: rawId });
  if (!params.success) {
    res.status(400).json({ error: "validation_error", message: params.error.message });
    return;
  }

  const [ngo] = await db.select().from(ngosTable).where(eq(ngosTable.id, params.data.ngoId));
  if (!ngo) {
    res.status(404).json({ error: "not_found", message: "NGO not found" });
    return;
  }

  const tasks = await db.select().from(tasksTable).where(eq(tasksTable.assignedNgoId, params.data.ngoId));
  const totalFundsReceived = tasks.reduce((s, t) => s + (t.totalFundsAllocated ?? 0), 0);
  const totalFundsUsed = tasks.reduce((s, t) => s + (t.fundsUsed ?? 0), 0);
  const totalPeopleHelped = tasks.reduce((s, t) => s + (t.peopleHelped ?? 0), 0);
  const verifiedTasks = tasks.filter(t => t.verificationStatus === "verified").length;
  const flaggedTasks = tasks.filter(t => t.verificationStatus === "flagged").length;
  const pendingVerificationTasks = tasks.filter(t => t.verificationStatus === "pending").length;

  res.json(GetNgoFundUtilizationResponse.parse({
    ngo: serializeNgo(ngo),
    tasks: tasks.map(serializeTask),
    totalFundsReceived,
    totalFundsUsed,
    totalPeopleHelped,
    fundEfficiencyScore: ngo.fundEfficiencyScore ?? 100,
    suspicionScore: ngo.suspicionScore ?? 0,
    trustScore: ngo.trustScore ?? 100,
    verifiedTasks,
    flaggedTasks,
    pendingVerificationTasks,
  }));
});

export default router;
