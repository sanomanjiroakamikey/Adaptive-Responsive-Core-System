import { Router } from "express";
import { db, ngosTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";
import {
  CreateNgoBody,
  GetNgoParams,
  GetNgosResponse,
  GetNgoResponse,
} from "@workspace/api-zod";

const router = Router();

router.get("/ngos", async (req, res): Promise<void> => {
  const ngos = await db.select().from(ngosTable).orderBy(ngosTable.name);
  res.json(GetNgosResponse.parse(ngos.map(n => ({
    ...n,
    performanceScore: n.performanceScore ?? 100,
    successRate: n.successRate ?? 100,
  }))));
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
  }).returning();

  res.status(201).json(GetNgoResponse.parse(ngo));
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

  res.json(GetNgoResponse.parse(ngo));
});

export default router;
