import { Request, Response, NextFunction } from "express";
import  * as jwt from "jsonwebtoken";
import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();

export interface AuthUser {
  id: string;
  companyId: string;
  outletId: string;
  role: Role;
  jti?: string;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthUser;
    }
  }
}

const revokedTokens = new Set<string>();
export const revokeTokenJti = (jti: string) => revokedTokens.add(jti);

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const token = header.slice(7);
    const payload = jwt.verify(token, process.env.JWT_SECRET || "dev-secret") as AuthUser;

    if (payload.jti && revokedTokens.has(payload.jti)) {
      return res.status(401).json({ error: "Token revoked" });
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.id },
      include: { company: true, outlet: true },
    });

    if (!user || !user.isActive || !user.company.isActive || !user.outlet.isActive) {
      return res.status(401).json({ error: "Account or tenant inactive" });
    }

    req.authUser = {
      id: user.id,
      companyId: user.companyId,
      outletId: user.outletId,
      role: user.role,
      jti: payload.jti,
    };
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

export function requireRole(...allowed: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.authUser || !allowed.includes(req.authUser.role)) {
      return res.status(403).json({ error: "Forbidden" });
    }
    next();
  };
}