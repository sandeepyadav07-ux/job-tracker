import { Router } from "express";
import { z } from "zod";
import prisma from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// Every route in this file needs a logged-in user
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

// For updates, every field becomes optional
const updateSchema = applicationSchema.partial();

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

// GET /api/applications?status=APPLIED&search=google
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

// POST /api/applications
router.post("/", async (req, res) => {
  const parsed = applicationSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed);

  const { status = "WISHLIST", ...rest } = parsed.data;

  // Put the new card at the bottom of its column
  const last = await prisma.application.aggregate({
    where: { userId: req.userId, status },
    _max: { position: true },
  });
  const position = (last._max.position ?? -1) + 1;

  const application = await prisma.application.create({
    data: { ...rest, status, position, userId: req.userId },
  });

  res.status(201).json({ application });
});

// PUT /api/applications/:id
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

// PATCH /api/applications/:id/status  (used by drag and drop)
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

  // Two database steps that succeed or fail together:
  // 1) make room by pushing down cards at or below the new spot
  // 2) place the moved card there
    const { status, position } = parsed.data;

  const application = await prisma.$transaction(async (tx) => {
    // All other cards in the target column, in order
    const column = await tx.application.findMany({
      where: { userId: req.userId, status, id: { not: id } },
      orderBy: { position: "asc" },
      select: { id: true, position: true },
    });

    // Insert the moved card at the requested spot
    const index = Math.min(position, column.length);
    const ordered = [
      ...column.slice(0, index),
      { id },
      ...column.slice(index),
    ];

    // Re-number the column so positions are always 0, 1, 2, ...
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

    return tx.application.findUnique({ where: { id } });
  });

  res.json({ application });
});

// DELETE /api/applications/:id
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