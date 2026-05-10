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

    // Fan out badge counts in parallel
    const now = new Date();
    const in7Days = new Date();
    in7Days.setDate(in7Days.getDate() + 7);

    const [missingCount, upcomingRenewals7d] = await Promise.all([
      prisma.missingPayment.count({
        where: { agencyId: dbUser.agencyId, status: 'OPEN' },
      }),
      prisma.policy.count({
        where: {
          agencyId: dbUser.agencyId,
          status: 'ACTIVE',
          renewalDate: { gte: now, lte: in7Days },
        },
      }),
    ]);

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

