import type { Request, Response } from "express";
import type { PlanTier } from "@prisma/client";

/**
 * Shared helper: returns { agencyId, userId, planTier } from req.dbUser.
 * requireAuth now pre-fetches this data, so no DB query is needed.
 * Sends a 404 response and returns null if the user is not found.
 */
export async function getAgencyContext(req: Request, res: Response) {
  // requireAuth always sets req.dbUser (cached in-memory)
  if (req.dbUser) {
    return {
      userId: req.dbUser.userId,
      agencyId: req.dbUser.agencyId,
      planTier: req.dbUser.planTier as PlanTier,
    };
  }

  // Fallback: should never reach here if requireAuth ran correctly
  res.status(404).json({ error: "User not found" });
  return null;
}
