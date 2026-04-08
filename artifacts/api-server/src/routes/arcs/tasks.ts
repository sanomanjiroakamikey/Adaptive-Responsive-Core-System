import { Router } from "express";
import { db, tasksTable, ngosTable, alertsTable } from "@workspace/db";
import { eq, and, SQL } from "drizzle-orm";
import { randomUUID } from "crypto";
import {
  CreateTaskBody,
  UpdateTaskBody,
  GetTasksQueryParams,
  GetTaskParams,
  UpdateTaskParams,
  ReallocateTaskParams,
  GenerateTasksBody,
  VerifyTaskParams,
  VerifyTaskBody,
  GetTasksResponse,
  GetTaskResponse,
  UpdateTaskResponse,
  ReallocateTaskResponse,
  VerifyTaskResponse,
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

router.get("/tasks", async (req, res): Promise<void> => {
  const parsed = GetTasksQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", message: parsed.error.message });
    return;
  }

  const { status, priority, area } = parsed.data;
  const conditions: SQL[] = [];
  if (status) conditions.push(eq(tasksTable.status, status));
  if (priority) conditions.push(eq(tasksTable.priority, priority));
  if (area) conditions.push(eq(tasksTable.area, area));

  const tasks = conditions.length > 0
    ? await db.select().from(tasksTable).where(and(...conditions)).orderBy(tasksTable.createdAt)
    : await db.select().from(tasksTable).orderBy(tasksTable.createdAt);

  res.json(GetTasksResponse.parse(tasks.map(serializeTask)));
});

router.post("/tasks", async (req, res): Promise<void> => {
  const parsed = CreateTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", message: parsed.error.message });
    return;
  }

  const existing = await db.select().from(tasksTable).where(
    and(
      eq(tasksTable.title, parsed.data.title),
      eq(tasksTable.area, parsed.data.area)
    )
  );

  if (existing.length > 0) {
    res.status(409).json({ error: "duplicate", message: "A similar task already exists in this area" });
    return;
  }

  const totalFundsAllocated = parsed.data.totalFundsAllocated ?? 0;
  const id = randomUUID();
  const [task] = await db.insert(tasksTable).values({
    id,
    title: parsed.data.title,
    description: parsed.data.description,
    area: parsed.data.area,
    priority: parsed.data.priority,
    impactScore: parsed.data.impactScore,
    status: "pending",
    dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
    totalFundsAllocated,
    fundsUsed: 0,
    fundsRemaining: totalFundsAllocated,
    peopleHelped: parsed.data.peopleHelped ?? 0,
    workCompletionPercentage: 0,
    verificationStatus: "unverified",
  }).returning();

  res.status(201).json(GetTaskResponse.parse(serializeTask(task)));
});

router.post("/tasks/generate", async (req, res): Promise<void> => {
  const parsed = GenerateTasksBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", message: parsed.error.message });
    return;
  }

  const { areaName, population, damageLevel } = parsed.data;
  const damageFactor = { critical: 1.0, severe: 0.75, moderate: 0.5, minor: 0.25 }[damageLevel] ?? 0.5;
  const baseImpact = Math.round(damageFactor * 100);

  const templates: {
    title: string; description: string; priority: "high" | "medium" | "low";
    impact: number; funds: number; people: number;
  }[] = [];

  if (damageLevel === "critical" || damageLevel === "severe") {
    templates.push({
      title: `Emergency Medical Aid in ${areaName}`,
      description: `Deploy medical teams and emergency supplies to ${areaName}. Population affected: ~${Math.round(population * 0.3).toLocaleString()}.`,
      priority: "high", impact: Math.min(100, baseImpact + 10),
      funds: Math.round(population * 0.3 * 400), people: Math.round(population * 0.3),
    });
    templates.push({
      title: `Search and Rescue Operations in ${areaName}`,
      description: `Coordinate search and rescue operations for missing persons in ${areaName}. Priority zones identified.`,
      priority: "high", impact: Math.min(100, baseImpact + 5),
      funds: Math.round(population * 0.05 * 800), people: Math.round(population * 0.05),
    });
  }

  templates.push({
    title: `Distribute ${Math.round(population * 0.2)} Food Kits in ${areaName}`,
    description: `Emergency food distribution for displaced residents in ${areaName}. Target: ${Math.round(population * 0.2).toLocaleString()} kits.`,
    priority: damageLevel === "critical" ? "high" : "medium",
    impact: baseImpact, funds: Math.round(population * 0.2 * 100), people: Math.round(population * 0.2 * 4),
  });

  templates.push({
    title: `Emergency Shelter Setup in ${areaName}`,
    description: `Establish temporary shelter for approximately ${Math.round(population * 0.15).toLocaleString()} displaced individuals in ${areaName}.`,
    priority: damageLevel === "critical" ? "high" : "medium",
    impact: Math.max(40, baseImpact - 5), funds: Math.round(population * 0.15 * 200), people: Math.round(population * 0.15),
  });

  templates.push({
    title: `Water Purification and Distribution in ${areaName}`,
    description: `Deploy water purification units and distribute clean water to ${areaName}. Expected beneficiaries: ${Math.round(population * 0.5).toLocaleString()}.`,
    priority: "medium", impact: Math.max(50, baseImpact - 10),
    funds: Math.round(population * 0.5 * 80), people: Math.round(population * 0.5),
  });

  if (damageLevel !== "minor") {
    templates.push({
      title: `Debris Clearance in ${areaName}`,
      description: `Clear debris from main roads and access points in ${areaName} to enable aid delivery.`,
      priority: "medium", impact: Math.max(30, baseImpact - 20),
      funds: Math.round(population * 0.01 * 2000), people: 0,
    });
  }

  templates.push({
    title: `Psychosocial Support in ${areaName}`,
    description: `Deploy mental health and psychosocial support teams for affected families in ${areaName}.`,
    priority: "low", impact: Math.max(20, baseImpact - 30),
    funds: Math.round(population * 0.1 * 60), people: Math.round(population * 0.1),
  });

  const createdTasks = [];
  for (const t of templates) {
    const existing = await db.select().from(tasksTable).where(
      and(eq(tasksTable.title, t.title), eq(tasksTable.area, areaName))
    );
    if (existing.length > 0) continue;

    const [task] = await db.insert(tasksTable).values({
      id: randomUUID(),
      title: t.title,
      description: t.description,
      area: areaName,
      priority: t.priority,
      impactScore: t.impact,
      status: "pending",
      totalFundsAllocated: t.funds,
      fundsUsed: 0,
      fundsRemaining: t.funds,
      peopleHelped: 0,
      workCompletionPercentage: 0,
      verificationStatus: "unverified",
    }).returning();
    createdTasks.push(serializeTask(task));
  }

  res.status(201).json(GetTasksResponse.parse(createdTasks));
});

router.get("/tasks/:taskId", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.taskId) ? req.params.taskId[0] : req.params.taskId;
  const params = GetTaskParams.safeParse({ taskId: rawId });
  if (!params.success) {
    res.status(400).json({ error: "validation_error", message: params.error.message });
    return;
  }

  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, params.data.taskId));
  if (!task) {
    res.status(404).json({ error: "not_found", message: "Task not found" });
    return;
  }

  res.json(GetTaskResponse.parse(serializeTask(task)));
});

router.patch("/tasks/:taskId", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.taskId) ? req.params.taskId[0] : req.params.taskId;
  const params = UpdateTaskParams.safeParse({ taskId: rawId });
  if (!params.success) {
    res.status(400).json({ error: "validation_error", message: params.error.message });
    return;
  }

  const parsed = UpdateTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", message: parsed.error.message });
    return;
  }

  const [current] = await db.select().from(tasksTable).where(eq(tasksTable.id, params.data.taskId));
  if (!current) {
    res.status(404).json({ error: "not_found", message: "Task not found" });
    return;
  }

  const updates: Partial<typeof current> = { ...parsed.data, updatedAt: new Date() };

  if (parsed.data.fundsUsed !== undefined) {
    const allocated = parsed.data.totalFundsAllocated ?? current.totalFundsAllocated ?? 0;
    updates.fundsRemaining = Math.max(0, allocated - parsed.data.fundsUsed);

    const workPct = parsed.data.workCompletionPercentage ?? current.workCompletionPercentage ?? 0;
    const fundsUsed = parsed.data.fundsUsed;
    const peopleHelped = parsed.data.peopleHelped ?? current.peopleHelped ?? 0;

    if (fundsUsed > 0 && workPct > 0) {
      updates.fundEfficiency = Math.round((workPct / 100) * (peopleHelped > 0 ? Math.min(100, (peopleHelped * 100) / Math.max(1, fundsUsed / 100)) : workPct));
    }
  }

  const [task] = await db.update(tasksTable)
    .set(updates)
    .where(eq(tasksTable.id, params.data.taskId))
    .returning();

  res.json(UpdateTaskResponse.parse(serializeTask(task)));
});

router.post("/tasks/:taskId/reallocate", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.taskId) ? req.params.taskId[0] : req.params.taskId;
  const params = ReallocateTaskParams.safeParse({ taskId: rawId });
  if (!params.success) {
    res.status(400).json({ error: "validation_error", message: params.error.message });
    return;
  }

  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, params.data.taskId));
  if (!task) {
    res.status(404).json({ error: "not_found", message: "Task not found" });
    return;
  }

  const previousNgoId = task.assignedNgoId;
  const ngos = await db.select().from(ngosTable).where(eq(ngosTable.available, true));
  const eligible = ngos
    .filter(n => n.id !== previousNgoId && n.currentLoad < n.capacity && n.suspicionScore < 50)
    .sort((a, b) => b.trustScore - a.trustScore);

  if (eligible.length === 0) {
    const [updated] = await db.update(tasksTable)
      .set({ status: "pending", assignedNgoId: null, assignedNgoName: null, updatedAt: new Date() })
      .where(eq(tasksTable.id, params.data.taskId))
      .returning();

    await db.insert(alertsTable).values({
      id: randomUUID(),
      type: "no_ngo",
      severity: "critical",
      title: "No NGO Available for Reallocation",
      message: `Task "${task.title}" could not be reallocated — no eligible NGOs available.`,
      area: task.area,
      taskId: task.id,
      resolved: false,
    });

    res.json(ReallocateTaskResponse.parse(serializeTask(updated)));
    return;
  }

  const newNgo = eligible[0];

  if (previousNgoId) {
    const [prevNgo] = await db.select().from(ngosTable).where(eq(ngosTable.id, previousNgoId));
    if (prevNgo) {
      await db.update(ngosTable)
        .set({ currentLoad: Math.max(0, prevNgo.currentLoad - 1) })
        .where(eq(ngosTable.id, previousNgoId));
    }
  }

  await db.update(ngosTable)
    .set({ currentLoad: newNgo.currentLoad + 1 })
    .where(eq(ngosTable.id, newNgo.id));

  const [updated] = await db.update(tasksTable)
    .set({ assignedNgoId: newNgo.id, assignedNgoName: newNgo.name, status: "assigned", updatedAt: new Date() })
    .where(eq(tasksTable.id, params.data.taskId))
    .returning();

  res.json(ReallocateTaskResponse.parse(serializeTask(updated)));
});

router.post("/tasks/:taskId/verify", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.taskId) ? req.params.taskId[0] : req.params.taskId;
  const params = VerifyTaskParams.safeParse({ taskId: rawId });
  if (!params.success) {
    res.status(400).json({ error: "validation_error", message: params.error.message });
    return;
  }

  const parsed = VerifyTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", message: parsed.error.message });
    return;
  }

  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, params.data.taskId));
  if (!task) {
    res.status(404).json({ error: "not_found", message: "Task not found" });
    return;
  }

  const { verificationStatus, verificationNote } = parsed.data;

  const [updated] = await db.update(tasksTable)
    .set({ verificationStatus, verificationNote: verificationNote ?? null, proofStatus: verificationStatus === "verified" ? "verified" : "failed", updatedAt: new Date() })
    .where(eq(tasksTable.id, params.data.taskId))
    .returning();

  if (verificationStatus === "flagged" && task.assignedNgoId) {
    const [ngo] = await db.select().from(ngosTable).where(eq(ngosTable.id, task.assignedNgoId));
    if (ngo) {
      const newSuspicion = Math.min(100, ngo.suspicionScore + 20);
      const newTrust = Math.max(0, ngo.trustScore - 15);
      await db.update(ngosTable)
        .set({ suspicionScore: newSuspicion, trustScore: newTrust })
        .where(eq(ngosTable.id, task.assignedNgoId));

      await db.insert(alertsTable).values({
        id: randomUUID(),
        type: "fund_misuse",
        severity: "critical",
        title: `Flagged Task: ${task.title}`,
        message: `Task "${task.title}" was flagged during verification. ${verificationNote ?? "Suspicious fund-to-work ratio detected."}`,
        area: task.area,
        taskId: task.id,
        ngoId: task.assignedNgoId,
        resolved: false,
      });
    }
  }

  res.json(VerifyTaskResponse.parse(serializeTask(updated)));
});

export default router;
