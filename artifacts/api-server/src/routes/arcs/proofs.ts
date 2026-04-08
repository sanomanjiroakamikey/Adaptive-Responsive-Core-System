import { Router } from "express";
import { db, tasksTable, ngosTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  SubmitProofBody,
  SubmitProofResponse,
} from "@workspace/api-zod";

const router = Router();

router.post("/proof", async (req, res): Promise<void> => {
  const parsed = SubmitProofBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", message: parsed.error.message });
    return;
  }

  const { taskId, ngoId, proofText } = parsed.data;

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

  const proofStatus = "pending";
  const [updated] = await db.update(tasksTable)
    .set({
      proofText,
      proofStatus,
      status: "completed",
      updatedAt: new Date(),
    })
    .where(eq(tasksTable.id, taskId))
    .returning();

  const totalAttempts = ngo.completedTasks + ngo.failedTasks + 1;
  const newCompletedTasks = ngo.completedTasks + 1;
  const successRate = Math.round((newCompletedTasks / totalAttempts) * 100);
  const performanceScore = Math.round(
    successRate * 0.6 +
    Math.max(0, 100 - ngo.delayedTasks * 5) * 0.4
  );

  await db.update(ngosTable)
    .set({
      completedTasks: newCompletedTasks,
      currentLoad: Math.max(0, ngo.currentLoad - 1),
      successRate,
      performanceScore,
    })
    .where(eq(ngosTable.id, ngoId));

  res.json(SubmitProofResponse.parse({
    task: {
      ...updated,
      dueDate: updated.dueDate ? updated.dueDate.toISOString() : null,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    },
    proofStatus,
    message: "Proof submitted successfully. It is pending verification by coordinators.",
  }));
});

export default router;
