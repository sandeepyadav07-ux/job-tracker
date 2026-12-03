import { Router } from "express";
import { z } from "zod";
import prisma from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

const TYPES = ["HR", "TECHNICAL", "MANAGERIAL", "ASSIGNMENT", "OTHER"];

const interviewSchema = z.object({
  round: z.number().int().min(1, "Round must be 1 or more"),
  type: z.enum(TYPES),
  date: z.coerce.date().nullable().optional(),
  feedback: z.string().nullable().optional(),
});

function getId(value) {
  const id = Number(value);
  return Number.isInteger(id) ? id : null;
}

// GET /api/applications/:applicationId/interviews
router.get("/applications/:applicationId/interviews", requireAuth, async (req, res) => {
  const applicationId = getId(req.params.applicationId);
  if (applicationId === null) return res.status(400).json({ error: "Invalid id" });

  const app = await prisma.application.findFirst({
    where: { id: applicationId, userId: req.userId },
  });
  if (!app) return res.status(404).json({ error: "Application not found" });

  const interviews = await prisma.interview.findMany({
    where: { applicationId },
    orderBy: { round: "asc" },
  });
  res.json({ interviews });
});

// POST /api/applications/:applicationId/interviews
router.post("/applications/:applicationId/interviews", requireAuth, async (req, res) => {
  const applicationId = getId(req.params.applicationId);
  if (applicationId === null) return res.status(400).json({ error: "Invalid id" });

  const parsed = interviewSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues.map((i) => i.message).join(", "),
    });
  }

  const app = await prisma.application.findFirst({
    where: { id: applicationId, userId: req.userId },
  });
  if (!app) return res.status(404).json({ error: "Application not found" });

  const interview = await prisma.interview.create({
    data: { ...parsed.data, applicationId },
  });
  res.status(201).json({ interview });
});

// DELETE /api/interviews/:id
router.delete("/interviews/:id", requireAuth, async (req, res) => {
  const id = getId(req.params.id);
  if (id === null) return res.status(400).json({ error: "Invalid id" });

  // Only delete it if the parent application belongs to this user
  const interview = await prisma.interview.findFirst({
    where: { id, application: { userId: req.userId } },
  });
  if (!interview) return res.status(404).json({ error: "Interview not found" });

  await prisma.interview.delete({ where: { id } });
  res.json({ message: "Interview deleted" });
});

export default router;