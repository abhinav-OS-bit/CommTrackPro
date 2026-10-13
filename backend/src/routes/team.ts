import { Router, Request, Response } from "express";
import {
  requireAuth,
  requireRole,
  invalidateUserCache,
} from "../middleware/auth";
import prisma from "../lib/prisma";
import { getAgencyContext } from "../utils/get-agency";
import { PLAN_LIMITS, checkUserLimit } from "../utils/plan-limits";
import type { PlanTier } from "@prisma/client";
import { z } from "zod";
import { validateRequest } from "../middleware/validate";
import { strictApiRateLimiter } from "../middleware/rateLimiter";

const router = Router();

/**
 * GET /api/team
 * List all users in the authenticated user's agency.
 */
router.get(
  "/",
  requireAuth,
  requireRole("ADMIN"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const agencyId = req.dbUser!.agencyId;

      const users = await prisma.user.findMany({
        where: { agencyId },
        select: {
          id: true,
          authId: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
        orderBy: [{ role: "asc" }, { name: "asc" }],
      });

      res.json(users);
    } catch (err) {
      console.error("[GET /api/team]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

/**
 * POST /api/team/invite
 * Create a new team member (pre-registration).
 * Body: { name, email, role }
 *
 * NOTE: This creates a placeholder User record. When the invited user signs up
 * with Supabase using this email, the onboarding flow should detect the
 * existing record and link the authId.
 */
const inviteSchema = z.object({
  body: z.object({
    name: z.string().min(1, "Name is required"),
    email: z.string().email("Invalid email"),
    role: z.enum(["ADMIN", "PRODUCER", "VIEWER"]).optional(),
  }),
});

router.post(
  "/invite",
  requireAuth,
  requireRole("ADMIN"),
  strictApiRateLimiter,
  validateRequest(inviteSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const agencyId = req.dbUser!.agencyId;
      const planTier = req.dbUser!.planTier as PlanTier;

      const { name, email, role } = req.body;

      // Check plan limit (centralised check — matches carriers / producers)
      const allowed = await checkUserLimit(agencyId, planTier);
      if (!allowed) {
        res.status(403).json({
          error: `Your ${planTier} plan allows a maximum of ${PLAN_LIMITS[planTier].maxUsers} team members. Please upgrade.`,
          upgradeUrl: "/settings/billing",
        });
        return;
      }

      // Check duplicate email within agency
      const existing = await prisma.user.findFirst({
        where: { agencyId, email: email.toLowerCase() },
      });
      if (existing) {
        res
          .status(409)
          .json({ error: "A team member with this email already exists" });
        return;
      }

      const user = await prisma.user.create({
        data: {
          authId: `pending_${Date.now()}_${Math.random().toString(36).slice(2)}`,
          agencyId,
          email: email.toLowerCase().trim(),
          name: name.trim(),
          role: (role as any) ?? "VIEWER",
          isActive: true,
        },
        select: {
          id: true,
          authId: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
      });

      res.status(201).json(user);
    } catch (err) {
      console.error("[POST /api/team/invite]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

/**
 * PATCH /api/team/:userId
 * Update a team member's role.
 */
const updateRoleSchema = z.object({
  body: z.object({
    role: z.enum(["ADMIN", "PRODUCER", "VIEWER"]).optional(),
  }),
});

router.patch(
  "/:userId",
  requireAuth,
  requireRole("ADMIN"),
  validateRequest(updateRoleSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const agencyId = req.dbUser!.agencyId;
      const targetId = req.params.userId as string;
      const { role } = req.body;

      // Verify target user is in same agency
      const target = await prisma.user.findFirst({
        where: { id: targetId, agencyId },
      });
      if (!target) {
        res.status(404).json({ error: "Team member not found" });
        return;
      }

      // Prevent removing the last admin
      if (target.role === "ADMIN" && role !== "ADMIN") {
        const adminCount = await prisma.user.count({
          where: { agencyId, role: "ADMIN", isActive: true },
        });
        if (adminCount <= 1) {
          res
            .status(409)
            .json({
              error:
                "Cannot remove the last admin. Promote another user first.",
            });
          return;
        }
      }

      const updated = await prisma.user.update({
        where: { id: targetId },
        data: { ...(role ? { role: role as any } : {}) },
        select: {
          id: true,
          authId: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
      });

      if (updated.authId) {
        await invalidateUserCache(updated.authId);
      }

      res.json(updated);
    } catch (err) {
      console.error("[PATCH /api/team/:userId]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

/**
 * DELETE /api/team/:userId
 * Soft-deactivate a team member.
 */
router.delete(
  "/:userId",
  requireAuth,
  requireRole("ADMIN"),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const agencyId = req.dbUser!.agencyId;
      const targetId = req.params.userId as string;

      // Can't remove yourself
      if (targetId === req.dbUser!.userId) {
        res.status(409).json({ error: "You cannot remove yourself" });
        return;
      }

      // Verify in same agency
      const target = await prisma.user.findFirst({
        where: { id: targetId, agencyId },
      });
      if (!target) {
        res.status(404).json({ error: "Team member not found" });
        return;
      }

      // Prevent removing the last admin
      if (target.role === "ADMIN") {
        const adminCount = await prisma.user.count({
          where: { agencyId, role: "ADMIN", isActive: true },
        });
        if (adminCount <= 1) {
          res.status(409).json({ error: "Cannot remove the last admin" });
          return;
        }
      }

      await prisma.user.update({
        where: { id: targetId },
        data: { isActive: false },
      });

      if (target.authId) {
        await invalidateUserCache(target.authId);
      }

      res.json({ success: true });
    } catch (err) {
      console.error("[DELETE /api/team/:userId]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

export default router;
