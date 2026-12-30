import { PrismaClient, PortionType } from "@prisma/client";

const prisma = new PrismaClient();

const PORTION_PLATES: Record<PortionType, number> = {
  FULL: 1,
  HALF: 0.6,
  HANDI_2KG: 6,
  HANDI_5KG: 15,
};

interface OrderInputItem {
  menuItemId: string;
  batchId: string;
  portion: PortionType;
  quantity: number;
}

export async function createFirstSliceOrder(params: {
  companyId: string;
  userOutletId: string;
  staffId: string;
  outletId: string;
  channel: string;
  tableRef?: string;
  items: OrderInputItem[];
}) {
  if (params.outletId !== params.userOutletId) {
    return { status: 403 as const, error: "Outlet access denied" };
  }

  return prisma
    .$transaction(async (tx) => {
      let computedTotal = 0;
      const preparedItems: Array<{
        menuItemId: string;
        batchId: string;
        portion: PortionType;
        quantity: number;
        priceAtSale: number;
      }> = [];

      for (const item of params.items) {
        if (!item.quantity || item.quantity <= 0) {
          return { status: 400 as const, error: "Invalid quantity" };
        }

        const menuItem = await tx.menuItem.findUnique({
          where: { id: item.menuItemId },
          include: { outlet: true },
        });
        if (!menuItem || !menuItem.isAvailable || menuItem.outlet.companyId !== params.companyId) {
          return { status: 404 as const, error: "Menu item not found" };
        }
        if (menuItem.outletId !== params.outletId) {
          return { status: 403 as const, error: "Cross-outlet menu item" };
        }

        const batch = await tx.dumBatch.findUnique({
          where: { id: item.batchId },
          include: { outlet: true },
        });
        if (!batch || batch.outlet.companyId !== params.companyId) {
          return { status: 404 as const, error: "Batch not found" };
        }
        if (batch.outletId !== params.outletId) {
          return { status: 403 as const, error: "Cross-outlet batch" };
        }

        const platesNeeded = Number((PORTION_PLATES[item.portion] * item.quantity).toFixed(2));

        const updated = await tx.dumBatch.updateMany({
          where: {
            id: batch.id,
            isClosed: false,
            remainingPlates: { gte: platesNeeded },
          },
          data: {
            remainingPlates: { decrement: platesNeeded },
          },
        });

        if (updated.count === 0) {
          throw new Error("INSUFFICIENT_STOCK");
        }

        const unitPrice = Number(menuItem.price);
        computedTotal += unitPrice * item.quantity;

        preparedItems.push({
          menuItemId: menuItem.id,
          batchId: batch.id,
          portion: item.portion,
          quantity: item.quantity,
          priceAtSale: unitPrice,
        });
      }

      const order = await tx.order.create({
        data: {
          outletId: params.outletId,
          staffId: params.staffId,
          channel: params.channel,
          tableRef: params.tableRef,
          total: computedTotal.toFixed(2),
          items: { create: preparedItems },
        },
        include: { items: true },
      });

      return { status: 201 as const, data: order };
    })
    .catch((err: Error) => {
      if (err.message === "INSUFFICIENT_STOCK") {
        return { status: 409 as const, error: "Not enough plates left in batch" };
      }
      throw err;
    });
}