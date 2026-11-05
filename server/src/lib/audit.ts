import type { Request } from "express";
import { prisma } from "../db.js";
import { clientIp } from "./http.js";

export async function audit(
  req: Request,
  action: string,
  entity: string,
  entityId?: string | null,
  summary?: string,
  userIdOverride?: string,
) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: userIdOverride ?? req.user?.id ?? null,
        action,
        entity,
        entityId: entityId ?? null,
        summary: summary?.slice(0, 300),
        ip: clientIp(req),
      },
    });
  } catch (e) {
    console.error("audit log failed", e);
  }
}
