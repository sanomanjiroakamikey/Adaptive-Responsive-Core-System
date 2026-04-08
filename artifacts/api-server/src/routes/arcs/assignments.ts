import { Router } from "express";
import { db, tasksTable, ngosTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  AssignTaskBody,
  AssignTaskResponse,
} from "@workspace/api-zod";

const router = Router();

router.post("/assign", async (req, res): Promise<void> => {
  const parsed = AssignTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", message: parsed.error.message });
    return;
  }

  const { taskId, ngoId } = parsed.data;

  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, taskId));
  if (!task) {
    res.status(400).json({ error: "not_found", message: "Task not found" });
    return;
  }

  let selectedNgo;
  let method: "smart" | "manual" = "smart";
  let reason = "";

  if (ngoId) {
    const [ngo] = await db.select().from(ngosTable).where(eq(ngosTable.id, ngoId));
    if (!ngo) {
      res.status(400).json({ error: "not_found", message: "NGO not found" });
      return;
    }
    selectedNgo = ngo;
    method = "manual";
    reason = `Manually assigned to ${ngo.name}`;
  } else {
    const ngos = await db.select().from(ngosTable).where(eq(ngosTable.available, true));
    const eligible = ngos
      .filter(n => n.currentLoad < n.capacity)
      .sort((a, b) => {
        const scoreA = a.performanceScore * 0.6 + (1 - a.currentLoad / a.capacity) * 40;
        const scoreB = b.performanceScore * 0.6 + (1 - b.currentLoad / b.capacity) * 40;
        return scoreB - scoreA;
      });

    if (eligible.length === 0) {
      res.status(400).json({ error: "no_ngo_available", message: "No eligible NGOs available for assignment" });
      return;
    }

    selectedNgo = eligible[0];
    method = "smart";
    reason = `Smart assignment: highest performance score (${selectedNgo.performanceScore.toFixed(0)}) with available capacity (${selectedNgo.currentLoad}/${selectedNgo.capacity})`;
  }

  await db.update(ngosTable)
    .set({ currentLoad: selectedNgo.currentLoad + 1 })
    .where(eq(ngosTable.id, selectedNgo.id));

  const [updatedTask] = await db.update(tasksTable)
    .set({
      assignedNgoId: selectedNgo.id,
      assignedNgoName: selectedNgo.name,
      status: "assigned",
      updatedAt: new Date(),
    })
    .where(eq(tasksTable.id, taskId))
    .returning();

  const [updatedNgo] = await db.select().from(ngosTable).where(eq(ngosTable.id, selectedNgo.id));

  res.json(AssignTaskResponse.parse({
    task: {
      ...updatedTask,
      dueDate: updatedTask.dueDate ? updatedTask.dueDate.toISOString() : null,
      createdAt: updatedTask.createdAt.toISOString(),
      updatedAt: updatedTask.updatedAt.toISOString(),
    },
    ngo: updatedNgo,
    method,
    reason,
  }));
});

export default router;
