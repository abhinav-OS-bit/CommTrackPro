import { Request, Response, NextFunction } from "express";
import prisma from "../lib/prisma";

/**
 * Middleware: blocks write operations for agencies whose trial has expired.
 * Place AFTER requireAuth in the middleware chain.
 *
 * - If planTier is TRIAL and trialEndsAt is in the past → 403
 * - All other plan tiers pass through
 * - Read-only routes should NOT use this middleware
 */
export async function requireActivePlan(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    // If requireRole already ran, use cached dbUser
    let agencyId: string;

    if (req.dbUser) {
      agencyId = req.dbUser.agencyId;
    } else {
      const dbUser = await prisma.user.findUnique({
        where: { authId: req.user.id },
        select: { agencyId: true },
      });
      if (!dbUser) {
        res.status(404).json({ error: "User not found" });
        return;
      }
      agencyId = dbUser.agencyId;
    }

    const agency = await prisma.agency.findUnique({
      where: { id: agencyId },
      select: { planTier: true, trialEndsAt: true },
    });

    if (!agency) {
      res.status(404).json({ error: "Agency not found" });
      return;
    }

    if (agency.planTier === "TRIAL" && agency.trialEndsAt) {
      const now = new Date();
      if (now > agency.trialEndsAt) {
        res.status(403).json({
          error: "Trial expired",
          message: "Your free trial has ended. Please upgrade to continue.",
          upgradeUrl: "/settings/billing",
        });
        return;
      }
    }

    next();
  } catch (err) {
    console.error("[requireActivePlan]", err);
    res.status(500).json({ error: "Internal server error" });
  }
}
