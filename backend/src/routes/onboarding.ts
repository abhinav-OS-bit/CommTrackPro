import { Router, Request, Response } from "express";
import { requireAuth } from "../middleware/auth";
import prisma from "../lib/prisma";
import { sendWelcomeEmail } from "../lib/email";
import { z } from "zod";
import { validateRequest } from "../middleware/validate";
import { strictApiRateLimiter } from "../middleware/rateLimiter";

const router = Router();

// ─── POST /api/onboarding ─────────────────────────────────────────────────────
const onboardingSchema = z.object({
  body: z.object({
    agencyName: z.string().min(1, "Required"),
    userName: z.string().min(1, "Required"),
  }),
});

router.post(
  "/",
  strictApiRateLimiter,
  requireAuth,
  validateRequest(onboardingSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { agencyName, userName } = req.body;

      // Prevent duplicates
      const existing = await prisma.user.findUnique({
        where: { authId: req.user.id },
      });
      if (existing) {
        res.status(409).json({ error: "User record already exists" });
        return;
      }

      // 14-day trial
      const trialEndsAt = new Date();
      trialEndsAt.setDate(trialEndsAt.getDate() + 14);

      const agency = await prisma.agency.create({
        data: {
          name: agencyName,
          planTier: "TRIAL",
          trialEndsAt,
          isActive: true,
        },
      });

      await prisma.user.create({
        data: {
          authId: req.user.id,
          agencyId: agency.id,
          email: req.user.email!,
          name: userName,
          role: "ADMIN",
        },
      });

      await sendWelcomeEmail(req.user.email!, userName);

      res.status(201).json({ agencyId: agency.id });
    } catch (err) {
      console.error("[POST /api/onboarding]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

/**
 * GET /api/onboarding
 * Returns the onboarding checklist steps with completion status.
 */
router.get(
  "/",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const dbUser = await prisma.user.findUnique({
        where: { authId: req.user.id },
      });
      if (!dbUser) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      const agencyId = dbUser.agencyId;

      const [carrierCount, statementCount, confirmedStatement, scheduleCount] =
        await Promise.all([
          prisma.carrier.count({ where: { agencyId } }),
          prisma.statement.count({ where: { agencyId } }),
          prisma.statement.count({
            where: { agencyId, parseStatus: "CONFIRMED" },
          }),
          prisma.commissionSchedule.count({ where: { carrier: { agencyId } } }),
        ]);

      const steps = [
        {
          id: "add_carrier",
          label: "Add your first carrier",
          completed: carrierCount > 0,
          href: "/carriers/new",
        },
        {
          id: "add_schedule",
          label: "Add your commission schedule",
          completed: scheduleCount > 0,
          href: "/carriers",
        },
        {
          id: "upload_statement",
          label: "Upload your first statement",
          completed: statementCount > 0,
          href: "/statements/upload",
        },
        {
          id: "confirm_statement",
          label: "Confirm your first statement",
          completed: confirmedStatement > 0,
          href: "/statements",
        },
      ];

      res.json({ steps });
    } catch (err) {
      console.error("[GET /api/onboarding]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

/**
 * PATCH /api/onboarding/complete
 * Marks the agency onboarding as completed.
 */
router.patch(
  "/complete",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const dbUser = await prisma.user.findUnique({
        where: { authId: req.user.id },
      });
      if (!dbUser) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      await prisma.agency.update({
        where: { id: dbUser.agencyId },
        data: { onboardingCompleted: true },
      });

      res.json({ success: true });
    } catch (err) {
      console.error("[PATCH /api/onboarding/complete]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

export default router;
