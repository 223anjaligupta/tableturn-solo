import { Router } from "express";
import { Prisma, PrismaClient } from "@prisma/client";

const router = Router();
const prisma = new PrismaClient();

router.post("/", async (req, res) => {
  try {
    const { outletId, menuItemId, dishCode, portion, qty, channel, tableRef } =
      req.body ?? {};
    const plates = Number(qty);

    if (
      !outletId ||
      (!menuItemId && !dishCode) ||
      !Number.isFinite(plates) ||
      plates <= 0
    ) {
      return res.status(400).json({
        error: "outletId, menuItemId (or dishCode), and positive qty are required",
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const outlet = await tx.outlet.findUnique({
        where: { id: outletId },
        select: { id: true, companyId: true },
      });

      if (!outlet) {
        return { error: "Outlet not found", status: 404 as const };
      }

      const authUser = (req as any).user;
      let staffId: string | undefined =
        authUser?.userId ?? authUser?.id ?? authUser?.sub;

      if (!staffId) {
        const staffUser = await tx.user.findFirst({
          where: { companyId: outlet.companyId },
          select: { id: true },
        });
        staffId = staffUser?.id;
      }

      if (!staffId) {
        return { error: "Staff user not found for order", status: 400 as const };
      }

      const menuItem = menuItemId
        ? await tx.menuItem.findFirst({
            where: { id: menuItemId, outletId },
          })
        : await tx.menuItem.findFirst({
            where: {
              outletId,
              dishCode,
              ...(portion ? { portion } : {}),
            },
          });

      if (!menuItem) {
        return { error: "MenuItem not found", status: 404 as const };
      }

      const batch = await tx.dumBatch.findFirst({
        where: {
          outletId,
          dishName: menuItem.dishName,
          isClosed: false,
        },
        orderBy: { batchDate: "asc" },
      });

      if (!batch) {
        return { error: "No open DumBatch found", status: 404 as const };
      }

      const remainingBefore = Number(batch.remainingPlates);
      if (remainingBefore < plates) {
        return { error: "Insufficient dum batch stock", status: 409 as const };
      }

      const remainingAfter = remainingBefore - plates;

      const updatedBatch = await tx.dumBatch.update({
        where: { id: batch.id },
        data: {
          remainingPlates: remainingAfter,
          isClosed: remainingAfter === 0,
        },
      });

      const unitPrice = Number(menuItem.price);
      const total = new Prisma.Decimal((unitPrice * plates).toFixed(2));

      const order = await tx.order.create({
        data: {
          outletId,
          staffId,
          channel:
            typeof channel === "string" && channel.trim()
              ? channel.trim()
              : "POS",
          tableRef:
            typeof tableRef === "string" && tableRef.trim()
              ? tableRef.trim()
              : null,
          total,
          items: {
            create: {
              menuItemId: menuItem.id,
              batchId: batch.id,
              portion: menuItem.portion,
              quantity: plates,
              priceAtSale: menuItem.price,
            },
          },
        },
        include: { items: true },
      });

      return { status: 201 as const, order, batch: updatedBatch };
    });

    if ("error" in result) {
      return res.status(result.status).json({ error: result.error });
    }

    return res.status(201).json(result);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Failed to create order" });
  }
});

export default router;