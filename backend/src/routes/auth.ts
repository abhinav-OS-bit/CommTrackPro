import { Router, Request, Response } from 'express';
import { requireAuth } from '../middleware/auth';
import prisma from '../lib/prisma';

const router = Router();

/**
 * GET /api/auth/me
 * Returns the authenticated user's DB record plus their agency's missing-payment badge count,
 * onboarding state, plan info, and upcoming renewal count.
 * Used by the frontend dashboard layout to populate the header, sidebar, and banners.
 */
router.get('/me', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const dbUser = await prisma.user.findUnique({
      where: { authId: req.user.id },
      select: {
        name: true,
        email: true,
        agencyId: true,
        role: true,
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
      res.status(404).json({ error: 'User not found' });
      return;
    }

    // Fan out badge counts in a single efficient SQL query
    const now = new Date();
    const in7Days = new Date();
    in7Days.setDate(in7Days.getDate() + 7);

    const counts = await prisma.$queryRawUnsafe<Array<{ missing_count: string; renewal_count: string }>>(
      `SELECT 
        (SELECT COUNT(*)::text FROM "MissingPayment" WHERE "agencyId" = $1 AND "status" = 'OPEN') as missing_count,
        (SELECT COUNT(*)::text FROM "Policy" WHERE "agencyId" = $1 AND "status" = 'ACTIVE' AND "renewalDate" >= $2 AND "renewalDate" <= $3) as renewal_count`,
      dbUser.agencyId,
      now,
      in7Days
    );

    const missingCount = Number(counts[0]?.missing_count ?? 0);
    const upcomingRenewals7d = Number(counts[0]?.renewal_count ?? 0);

    res.json({
      name: dbUser.name,
      email: dbUser.email,
      agencyId: dbUser.agencyId,
      role: dbUser.role,
      missingCount,
      onboardingCompleted: dbUser.agency.onboardingCompleted,
      planTier: dbUser.agency.planTier,
      trialEndsAt: dbUser.agency.trialEndsAt?.toISOString() ?? null,
      upcomingRenewals7d,
    });
  } catch (err) {
    console.error('[GET /api/auth/me]', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

