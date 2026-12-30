import "dotenv/config";
import { PrismaClient, Role, PortionType } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("Admin@123", 10);

  let company = await prisma.company.findFirst({
    where: { name: "TableTurn Demo Co" },
  });
  if (!company) {
    company = await prisma.company.create({
      data: { name: "TableTurn Demo Co" },
    });
  }

  let outlet = await prisma.outlet.findFirst({
    where: { companyId: company.id, name: "Main Kitchen" },
  });
  if (!outlet) {
    outlet = await prisma.outlet.create({
      data: { companyId: company.id, name: "Main Kitchen" },
    });
  }

  const roleValue = Object.values(Role)[0];
  const portionValue = Object.values(PortionType)[0];

  await prisma.user.upsert({
    where: { email: "admin@tableturn.local" },
    update: {},
    create: {
      companyId: company.id,
      outletId: outlet.id,
      email: "admin@tableturn.local",
      name: "Admin Staff",
      role: roleValue,
      passwordHash,
    },
  });

  const dishName = "Hyderabadi Dum Biryani";

  let menuItem = await prisma.menuItem.findFirst({
    where: {
      outletId: outlet.id,
      dishCode: "HDB-01",
      portion: portionValue,
    },
  });
  if (!menuItem) {
    menuItem = await prisma.menuItem.create({
      data: {
        outletId: outlet.id,
        dishCode: "HDB-01",
        dishName,
        portion: portionValue,
        price: 250,
        isAvailable: true,
      },
    });
  }

  const existingBatch = await prisma.dumBatch.findFirst({
    where: { outletId: outlet.id, dishName },
  });
  if (!existingBatch) {
    const now = new Date();
    await prisma.dumBatch.create({
      data: {
        outletId: outlet.id,
        dishName,
        batchDate: now,
        startTime: now,
        totalPlates: 50,
        remainingPlates: 50,
        isClosed: false,
      },
    });
  }

  console.log("Seed complete:", {
    email: "admin@tableturn.local",
    outletId: outlet.id,
    menuItemId: menuItem.id,
  });
}

main()
  .catch((err) => {
    console.error(err);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });