import { Router, Request, Response } from 'express';
import { requireAuth } from '../middleware/auth';
import prisma from '../lib/prisma';

const router = Router();

/**
 * GET /api/auth/me
 * Returns the authenticated user's DB record plus their agency's missing-payment badge count.
 * Used by the frontend dashboard layout to populate the header and sidebar.
 */
router.get('/me', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const dbUser = await prisma.user.findUnique({
      where: { authId: req.user.id },
      select: { name: true, email: true, agencyId: true, role: true },
    });

    if (!dbUser) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const missingCount = await prisma.missingPayment.count({
      where: { agencyId: dbUser.agencyId, status: 'OPEN' },
    });

    res.json({
      name: dbUser.name,
      email: dbUser.email,
      agencyId: dbUser.agencyId,
      role: dbUser.role,
      missingCount,
    });
  } catch (err) {
    console.error('[GET /api/auth/me]', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
