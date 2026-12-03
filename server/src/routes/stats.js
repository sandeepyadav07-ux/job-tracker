import { Router } from "express";
import prisma from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.use(requireAuth);

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const WEEKS_SHOWN = 8;

// Monday 00:00 of the week the date falls in
function startOfWeek(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const daysSinceMonday = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - daysSinceMonday);
  return d;
}

// GET /api/stats
router.get("/", async (req, res) => {
  const apps = await prisma.application.findMany({
    where: { userId: req.userId },
    select: {
      status: true,
      appliedDate: true,
      createdAt: true,
      history: { select: { newStatus: true } },
    },
  });

  const byStatus = {
    WISHLIST: 0,
    APPLIED: 0,
    INTERVIEW: 0,
    OFFER: 0,
    REJECTED: 0,
  };
  for (const a of apps) byStatus[a.status] += 1;

  // Exact interview rate: look at every status a card has ever had
  let everApplied = 0;
  let everInterviewed = 0;
  for (const a of apps) {
    const reached = new Set(a.history.map((h) => h.newStatus));
    reached.add(a.status);

    if (reached.has("INTERVIEW") || reached.has("OFFER")) {
      everInterviewed += 1;
      everApplied += 1;
    } else if (reached.has("APPLIED") || reached.has("REJECTED")) {
      everApplied += 1;
    }
  }
  const interviewRate = everApplied
    ? Math.round((everInterviewed / everApplied) * 100)
    : 0;

  // Applications per week for the last 8 weeks (Wishlist cards are not counted)
  const thisWeek = startOfWeek(new Date());
  const weekly = [];
  for (let i = WEEKS_SHOWN - 1; i >= 0; i--) {
    const start = new Date(thisWeek);
    start.setDate(start.getDate() - 7 * i);
    weekly.push({
      week: start.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      count: 0,
    });
  }

  for (const a of apps) {
    if (a.status === "WISHLIST") continue;
    const date = a.appliedDate ?? a.createdAt;
    const weeksAgo = Math.round((thisWeek - startOfWeek(date)) / WEEK_MS);
    const index = WEEKS_SHOWN - 1 - weeksAgo;
    if (index >= 0 && index < WEEKS_SHOWN) weekly[index].count += 1;
  }

  res.json({
    total: apps.length,
    active: byStatus.APPLIED + byStatus.INTERVIEW,
    offers: byStatus.OFFER,
    interviewRate,
    byStatus,
    weekly,
  });
});

export default router;
