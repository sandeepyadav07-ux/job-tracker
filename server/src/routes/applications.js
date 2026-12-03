import { Router } from "express";
import { z } from "zod";
import prisma from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.use(requireAuth);

const STATUSES = ["WISHLIST", "APPLIED", "INTERVIEW", "OFFER", "REJECTED"];

const applicationSchema = z.object({
  company: z.string().min(1, "Company is required"),
  role: z.string().min(1, "Role is required"),
  status: z.enum(STATUSES).optional(),
  jobUrl: z.string().url("Enter a valid URL").nullable().optional(),
  location: z.string().nullable().optional(),
  salary: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  appliedDate: z.coerce.date().nullable().optional(),
});

// Status is changed only through the move route, so history stays accurate
const updateSchema = applicationSchema.omit({ status: true }).partial();

const moveSchema = z.object({
  status: z.enum(STATUSES),
  position: z.number().int().min(0),
});

function validationError(res, parsed) {
  return res.status(400).json({
    error: parsed.error.issues.map((i) => i.message).join(", "),
  });
}

function getId(req) {
  const id = Number(req.params.id);
  return Number.isInteger(id) ? id : null;
}

router.get("/", async (req, res) => {
  const { status, search } = req.query;
  const where = { userId: req.userId };

  if (typeof status === "string" && STATUSES.includes(status)) {
    where.status = status;
  }

  if (typeof search === "string" && search.trim()) {
    where.OR = [
      { company: { contains: search.trim(), mode: "insensitive" } },
      { role: { contains: search.trim(), mode: "insensitive" } },
    ];
  }

  const applications = await prisma.application.findMany({
    where,
    orderBy: { position: "asc" },
  });

  res.json({ applications });
});

router.get("/:id/history", async (req, res) => {
  const id = getId(req);
  if (id === null) return res.status(400).json({ error: "Invalid id" });

  const existing = await prisma.application.findFirst({
    where: { id, userId: req.userId },
  });
  if (!existing) {
    return res.status(404).json({ error: "Application not found" });
  }

  const history = await prisma.statusHistory.findMany({
    where: { applicationId: id },
    orderBy: { changedAt: "desc" },
  });

  res.json({ history });
});

router.post("/", async (req, res) => {
  const parsed = applicationSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed);

  const { status = "WISHLIST", ...rest } = parsed.data;

  const last = await prisma.application.aggregate({
    where: { userId: req.userId, status },
    _max: { position: true },
  });
  const position = (last._max.position ?? -1) + 1;

  const application = await prisma.application.create({
    data: {
      ...rest,
      status,
      position,
      userId: req.userId,
      history: { create: { oldStatus: null, newStatus: status } },
    },
  });

  res.status(201).json({ application });
});

router.put("/:id", async (req, res) => {
  const id = getId(req);
  if (id === null) return res.status(400).json({ error: "Invalid id" });

  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed);

  const existing = await prisma.application.findFirst({
    where: { id, userId: req.userId },
  });
  if (!existing) {
    return res.status(404).json({ error: "Application not found" });
  }

  const application = await prisma.application.update({
    where: { id },
    data: parsed.data,
  });

  res.json({ application });
});

router.patch("/:id/status", async (req, res) => {
  const id = getId(req);
  if (id === null) return res.status(400).json({ error: "Invalid id" });

  const parsed = moveSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed);

  const existing = await prisma.application.findFirst({
    where: { id, userId: req.userId },
  });
  if (!existing) {
    return res.status(404).json({ error: "Application not found" });
  }

  const { status, position } = parsed.data;

  const application = await prisma.$transaction(async (tx) => {
    const column = await tx.application.findMany({
      where: { userId: req.userId, status, id: { not: id } },
      orderBy: { position: "asc" },
      select: { id: true, position: true },
    });

    const index = Math.min(position, column.length);
    const ordered = [
      ...column.slice(0, index),
      { id },
      ...column.slice(index),
    ];

    for (let i = 0; i < ordered.length; i++) {
      const item = ordered[i];
      if (item.id === id) {
        await tx.application.update({
          where: { id },
          data: { status, position: i },
        });
      } else if (item.position !== i) {
        await tx.application.update({
          where: { id: item.id },
          data: { position: i },
        });
      }
    }

    // Record the move only when the column actually changed
    if (existing.status !== status) {
      await tx.statusHistory.create({
        data: {
          applicationId: id,
          oldStatus: existing.status,
          newStatus: status,
        },
      });
    }

    return tx.application.findUnique({ where: { id } });
  });

  res.json({ application });
});

router.delete("/:id", async (req, res) => {
  const id = getId(req);
  if (id === null) return res.status(400).json({ error: "Invalid id" });

  const existing = await prisma.application.findFirst({
    where: { id, userId: req.userId },
  });
  if (!existing) {
    return res.status(404).json({ error: "Application not found" });
  }

  await prisma.application.delete({ where: { id } });

  res.json({ message: "Application deleted" });
});

export default router;
