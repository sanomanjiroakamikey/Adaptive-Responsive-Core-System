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
  GetTasksResponse,
  GetTaskResponse,
  UpdateTaskResponse,
  ReallocateTaskResponse,
} from "@workspace/api-zod";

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

  res.json(GetTasksResponse.parse(tasks.map(t => ({
    ...t,
    dueDate: t.dueDate ? t.dueDate.toISOString() : null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  }))));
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
  }).returning();

  res.status(201).json(GetTaskResponse.parse({
    ...task,
    dueDate: task.dueDate ? task.dueDate.toISOString() : null,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  }));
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

  const templates: { title: string; description: string; priority: "high" | "medium" | "low"; impact: number }[] = [];

  if (damageLevel === "critical" || damageLevel === "severe") {
    templates.push({
      title: `Emergency Medical Aid in ${areaName}`,
      description: `Deploy medical teams and emergency supplies to ${areaName}. Population affected: ~${Math.round(population * 0.3).toLocaleString()}.`,
      priority: "high",
      impact: Math.min(100, baseImpact + 10),
    });
    templates.push({
      title: `Search and Rescue Operations in ${areaName}`,
      description: `Coordinate search and rescue operations for missing persons in ${areaName}. Priority zones identified.`,
      priority: "high",
      impact: Math.min(100, baseImpact + 5),
    });
  }

  templates.push({
    title: `Distribute ${Math.round(population * 0.2)} Food Kits in ${areaName}`,
    description: `Emergency food distribution for displaced residents in ${areaName}. Target: ${Math.round(population * 0.2).toLocaleString()} kits.`,
    priority: damageLevel === "critical" ? "high" : "medium",
    impact: baseImpact,
  });

  templates.push({
    title: `Emergency Shelter Setup in ${areaName}`,
    description: `Establish temporary shelter for approximately ${Math.round(population * 0.15).toLocaleString()} displaced individuals in ${areaName}.`,
    priority: damageLevel === "critical" ? "high" : "medium",
    impact: Math.max(40, baseImpact - 5),
  });

  templates.push({
    title: `Water Purification and Distribution in ${areaName}`,
    description: `Deploy water purification units and distribute clean water to ${areaName}. Expected beneficiaries: ${Math.round(population * 0.5).toLocaleString()}.`,
    priority: "medium",
    impact: Math.max(50, baseImpact - 10),
  });

  if (damageLevel !== "minor") {
    templates.push({
      title: `Debris Clearance in ${areaName}`,
      description: `Clear debris from main roads and access points in ${areaName} to enable aid delivery.`,
      priority: "medium",
      impact: Math.max(30, baseImpact - 20),
    });
  }

  templates.push({
    title: `Psychosocial Support in ${areaName}`,
    description: `Deploy mental health and psychosocial support teams for affected families in ${areaName}.`,
    priority: "low",
    impact: Math.max(20, baseImpact - 30),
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
    }).returning();
    createdTasks.push({
      ...task,
      dueDate: task.dueDate ? task.dueDate.toISOString() : null,
      createdAt: task.createdAt.toISOString(),
      updatedAt: task.updatedAt.toISOString(),
    });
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

  res.json(GetTaskResponse.parse({
    ...task,
    dueDate: task.dueDate ? task.dueDate.toISOString() : null,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  }));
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

  const [task] = await db.update(tasksTable)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(tasksTable.id, params.data.taskId))
    .returning();

  if (!task) {
    res.status(404).json({ error: "not_found", message: "Task not found" });
    return;
  }

  res.json(UpdateTaskResponse.parse({
    ...task,
    dueDate: task.dueDate ? task.dueDate.toISOString() : null,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  }));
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
    .filter(n => n.id !== previousNgoId && n.currentLoad < n.capacity)
    .sort((a, b) => b.performanceScore - a.performanceScore);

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

    res.json(ReallocateTaskResponse.parse({
      ...updated,
      dueDate: updated.dueDate ? updated.dueDate.toISOString() : null,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    }));
    return;
  }

  const newNgo = eligible[0];

  if (previousNgoId) {
    await db.update(ngosTable)
      .set({ currentLoad: Math.max(0, ngosTable.currentLoad as unknown as number - 1) })
      .where(eq(ngosTable.id, previousNgoId));
  }

  await db.update(ngosTable)
    .set({ currentLoad: newNgo.currentLoad + 1 })
    .where(eq(ngosTable.id, newNgo.id));

  const [updated] = await db.update(tasksTable)
    .set({
      assignedNgoId: newNgo.id,
      assignedNgoName: newNgo.name,
      status: "assigned",
      updatedAt: new Date(),
    })
    .where(eq(tasksTable.id, params.data.taskId))
    .returning();

  res.json(ReallocateTaskResponse.parse({
    ...updated,
    dueDate: updated.dueDate ? updated.dueDate.toISOString() : null,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
  }));
});

export default router;
