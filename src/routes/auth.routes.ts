import { Router } from "express";
import * as bcrypt from "bcryptjs";
import * as jwt from "jsonwebtoken";
import { PrismaClient } from "@prisma/client";
import { requireAuth, revokeTokenJti } from "../middleware/auth";

const prisma = new PrismaClient();
const router = Router();

router.post("/login", async (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }

  const user = await prisma.user.findUnique({
    where: { email: String(email).toLowerCase().trim() },
    include: { company: true, outlet: true },
  });

  if (!user || !user.isActive || !user.company.isActive || !user.outlet.isActive) {
    return res.status(401).json({ error: "Invalid credentials or inactive tenant" });
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const jti = `${user.id}-${Date.now()}`;
  const token = jwt.sign(
    {
      id: user.id,
      companyId: user.companyId,
      outletId: user.outletId,
      role: user.role,
      jti,
    },
    process.env.JWT_SECRET || "dev-secret",
    { expiresIn: "12h" }
  );

  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      companyId: user.companyId,
      outletId: user.outletId,
    },
  });
});

router.post("/logout", requireAuth, (req, res) => {
  if (req.authUser?.jti) {
    revokeTokenJti(req.authUser.jti);
  }
  res.json({ message: "Logged out" });
});

export default router;