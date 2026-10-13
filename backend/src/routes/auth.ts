import { Router, Request, Response } from "express";
import { requireAuth } from "../middleware/auth";
import prisma from "../lib/prisma";
import { z } from "zod";
import { validateRequest } from "../middleware/validate";
import { sendWelcomeEmail } from "../lib/email";

const router = Router();

// ── In-memory cache for /me responses (60s TTL) ───────────────────────────
const meCache = new Map<string, { data: any; expires: number }>();
const ME_CACHE_TTL = 60 * 1000; // 60 seconds

/**
 * GET /api/auth/me
 * Returns the authenticated user's DB record plus their agency's missing-payment badge count,
 * onboarding state, plan info, and upcoming renewal count.
 * Used by the frontend dashboard layout to populate the header, sidebar, and banners.
 */
router.get(
  "/me",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      // Check cache first
      const cacheKey = req.user.id;
      const cached = meCache.get(cacheKey);
      if (cached && cached.expires > Date.now()) {
        res.json(cached.data);
        return;
      }

      let dbUser = await prisma.user.findUnique({
        where: { authId: req.user.id },
        select: {
          name: true,
          email: true,
          agencyId: true,
          role: true,
          notificationPrefs: true,
          agency: {
            select: {
              onboardingCompleted: true,
              planTier: true,
              trialEndsAt: true,
            },
          },
        },
      });

      if (!dbUser) {
        console.error("[auth/me] No dbUser. Metadata:", req.user.user_metadata);
        // Even if metadata is missing, we must create the user to avoid being trapped in a 404 loop
        // which redirects to /onboarding continuously if metadata wasn't passed by the OAuth provider.
        const agencyName = req.user.user_metadata?.agencyName || "My Agency";
        const userName =
          req.user.user_metadata?.userName ||
          req.user.email?.split("@")[0] ||
          "Admin User";

        const trialEndsAt = new Date();
        trialEndsAt.setDate(trialEndsAt.getDate() + 14);

        try {
          const agency = await prisma.agency.create({
            data: {
              name: agencyName,
              planTier: "TRIAL",
              trialEndsAt,
              isActive: true,
            },
          });

          const newUser = await prisma.user.create({
            data: {
              authId: req.user.id,
              agencyId: agency.id,
              email: req.user.email!,
              name: userName,
              role: "ADMIN",
            },
          });

          dbUser = {
            name: newUser.name,
            email: newUser.email,
            agencyId: newUser.agencyId,
            role: newUser.role,
            notificationPrefs: newUser.notificationPrefs,
            agency: {
              onboardingCompleted: false,
              planTier: agency.planTier,
              trialEndsAt: agency.trialEndsAt,
            },
          } as any;

          // Don't await email so it doesn't block the request
          sendWelcomeEmail(newUser.email, newUser.name).catch(console.error);
        } catch (err: any) {
          if (err.code === "P2002") {
            // Race condition: another request created the user
            dbUser = await prisma.user.findUnique({
              where: { authId: req.user.id },
              select: {
                name: true,
                email: true,
                agencyId: true,
                role: true,
                notificationPrefs: true,
                agency: {
                  select: {
                    onboardingCompleted: true,
                    planTier: true,
                    trialEndsAt: true,
                  },
                },
              },
            });
            if (!dbUser) throw err;
          } else {
            throw err;
          }
        }
      }

      const user = dbUser!;

      // Fan out badge counts in a single efficient SQL query
      const now = new Date();
      const in7Days = new Date();
      in7Days.setDate(in7Days.getDate() + 7);

      const counts = await prisma.$queryRaw<
        Array<{ missing_count: string; renewal_count: string }>
      >`
      SELECT 
        (SELECT COUNT(*)::text FROM "MissingPayment" WHERE "agencyId" = ${user.agencyId} AND "status" = 'OPEN') as missing_count,
        (SELECT COUNT(*)::text FROM "Policy" WHERE "agencyId" = ${user.agencyId} AND "status" = 'ACTIVE' AND "renewalDate" >= ${now} AND "renewalDate" <= ${in7Days}) as renewal_count
    `;

      const missingCount = Number(counts[0]?.missing_count ?? 0);
      const upcomingRenewals7d = Number(counts[0]?.renewal_count ?? 0);

      const responseData = {
        name: user.name,
        email: user.email,
        agencyId: user.agencyId,
        role: user.role,
        missingCount,
        notificationPrefs: user.notificationPrefs || {
          weeklySummary: true,
          renewalAlerts: true,
          paymentAlerts: true,
        },
        onboardingCompleted: user.agency.onboardingCompleted,
        planTier: user.agency.planTier,
        trialEndsAt: user.agency.trialEndsAt?.toISOString() ?? null,
        upcomingRenewals7d,
      };

      // Cache the result
      meCache.set(cacheKey, {
        data: responseData,
        expires: Date.now() + ME_CACHE_TTL,
      });

      res.json(responseData);
    } catch (err) {
      console.error("[GET /api/auth/me]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

// ─── PATCH /api/auth/profile ──────────────────────────────────────────────────
const updateProfileSchema = z.object({
  body: z.object({
    name: z.string().min(1).optional(),
    notificationPrefs: z.any().optional(),
  }),
});

router.patch(
  "/profile",
  requireAuth,
  validateRequest(updateProfileSchema),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { name, notificationPrefs } = req.body;

      const dbUser = await prisma.user.findUnique({
        where: { authId: req.user.id },
      });

      if (!dbUser) {
        res.status(404).json({ error: "User not found" });
        return;
      }

      const updated = await prisma.user.update({
        where: { id: dbUser.id },
        data: {
          ...(name ? { name } : {}),
          ...(notificationPrefs ? { notificationPrefs } : {}),
        },
        select: {
          name: true,
          notificationPrefs: true,
        },
      });

      res.json(updated);
    } catch (err) {
      console.error("[PATCH /api/auth/profile]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  },
);

export default router;
