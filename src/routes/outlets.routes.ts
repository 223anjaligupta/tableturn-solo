import { Router } from "express";
import { PrismaClient } from "@prisma/client";
import { requireAuth, requireRole } from "../middleware/auth";

const prisma = new PrismaClient();
const router = Router();

router.get("/", requireAuth, async (req, res) => {
  const outlets = await prisma.outlet.findMany({
    where: {
      id: req.authUser!.outletId,
      companyId: req.authUser!.companyId,
    },
    select: {
      id: true,
      name: true,
      isActive: true,
      companyId: true,
    },
  });
  res.json({ outlets });
});

router.get("/:outletId/batches", requireAuth, async (req, res) => {
  const { outletId } = req.params;
  if (outletId !== req.authUser!.outletId) {
    return res.status(403).json({ error: "Outlet access denied" });
  }

  const batches = await prisma.dumBatch.findMany({
    where: {
      outletId,
      outlet: { companyId: req.authUser!.companyId },
    },
    orderBy: { startTime: "desc" },
  });

  res.json({ batches });
});

router.post(
  "/:outletId/batches",
  requireAuth,
  requireRole("ADMINISTRATOR", "OUTLET_MANAGER", "KITCHEN"),
  async (req, res) => {
    const { outletId } = req.params;
    if (outletId !== req.authUser!.outletId) {
      return res.status(403).json({ error: "Outlet access denied" });
    }

    const { dishName, batchDate, startTime, totalPlates } = req.body ?? {};
    if (!dishName || !totalPlates || Number(totalPlates) <= 0) {
      return res.status(400).json({ error: "dishName and positive totalPlates are required" });
    }

    const plates = Number(totalPlates);
    const batch = await prisma.dumBatch.create({
      data: {
        outletId,
        dishName: String(dishName),
        batchDate: batchDate ? new Date(batchDate) : new Date(),
        startTime: startTime ? new Date(startTime) : new Date(),
        totalPlates: plates.toFixed(2),
        remainingPlates: plates.toFixed(2),
      },
    });

    res.status(201).json({ batch });
  }
);

export default router;