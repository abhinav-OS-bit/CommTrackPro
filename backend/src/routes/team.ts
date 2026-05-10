import { Router, Request, Response } from 'express';
import { requireAuth, requireRole } from '../middleware/auth';
import prisma from '../lib/prisma';
import { getAgencyContext } from '../utils/get-agency';
import { PLAN_LIMITS } from '../utils/plan-limits';
import type { PlanTier } from '@prisma/client';

const router = Router();

/**
 * GET /api/team
 * List all users in the authenticated user's agency.
 */
router.get('/', requireAuth, requireRole('ADMIN'), async (req: Request, res: Response): Promise<void> => {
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
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
    });

    res.json(users);
  } catch (err) {
    console.error('[GET /api/team]', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/team/invite
 * Create a new team member (pre-registration).
 * Body: { name, email, role }
 *
 * NOTE: This creates a placeholder User record. When the invited user signs up
 * with Supabase using this email, the onboarding flow should detect the
 * existing record and link the authId.
 */
router.post('/invite', requireAuth, requireRole('ADMIN'), async (req: Request, res: Response): Promise<void> => {
  try {
    const agencyId = req.dbUser!.agencyId;
    const planTier = req.dbUser!.planTier as PlanTier;

    const { name, email, role } = req.body as {
      name?: string;
      email?: string;
      role?: string;
    };

    if (!name || !email) {
      res.status(400).json({
        error: 'Validation failed',
        details: { name: 'Required', email: 'Required' },
      });
      return;
    }

    const validRoles = ['ADMIN', 'PRODUCER', 'VIEWER'];
    if (role && !validRoles.includes(role)) {
      res.status(400).json({ error: `Invalid role. Must be one of: ${validRoles.join(', ')}` });
      return;
    }

    // Check plan limit
    const currentCount = await prisma.user.count({
      where: { agencyId, isActive: true },
    });
    if (currentCount >= PLAN_LIMITS[planTier].maxUsers) {
      res.status(403).json({
        error: `Your ${planTier} plan allows a maximum of ${PLAN_LIMITS[planTier].maxUsers} team members. Please upgrade.`,
        upgradeUrl: '/settings/billing',
      });
      return;
    }

    // Check duplicate email within agency
    const existing = await prisma.user.findFirst({
      where: { agencyId, email: email.toLowerCase() },
    });
    if (existing) {
      res.status(409).json({ error: 'A team member with this email already exists' });
      return;
    }

    const user = await prisma.user.create({
      data: {
        authId: `pending_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        agencyId,
        email: email.toLowerCase().trim(),
        name: name.trim(),
        role: (role as any) ?? 'VIEWER',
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
    console.error('[POST /api/team/invite]', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * PATCH /api/team/:userId
 * Update a team member's role.
 */
router.patch('/:userId', requireAuth, requireRole('ADMIN'), async (req: Request, res: Response): Promise<void> => {
  try {
    const agencyId = req.dbUser!.agencyId;
    const targetId = req.params.userId as string;
    const { role } = req.body as { role?: string };

    const validRoles = ['ADMIN', 'PRODUCER', 'VIEWER'];
    if (role && !validRoles.includes(role)) {
      res.status(400).json({ error: `Invalid role. Must be one of: ${validRoles.join(', ')}` });
      return;
    }

    // Verify target user is in same agency
    const target = await prisma.user.findFirst({
      where: { id: targetId, agencyId },
    });
    if (!target) {
      res.status(404).json({ error: 'Team member not found' });
      return;
    }

    // Prevent removing the last admin
    if (target.role === 'ADMIN' && role !== 'ADMIN') {
      const adminCount = await prisma.user.count({
        where: { agencyId, role: 'ADMIN', isActive: true },
      });
      if (adminCount <= 1) {
        res.status(409).json({ error: 'Cannot remove the last admin. Promote another user first.' });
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

    res.json(updated);
  } catch (err) {
    console.error('[PATCH /api/team/:userId]', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * DELETE /api/team/:userId
 * Soft-deactivate a team member.
 */
router.delete('/:userId', requireAuth, requireRole('ADMIN'), async (req: Request, res: Response): Promise<void> => {
  try {
    const agencyId = req.dbUser!.agencyId;
    const targetId = req.params.userId as string;

    // Can't remove yourself
    if (targetId === req.dbUser!.userId) {
      res.status(409).json({ error: 'You cannot remove yourself' });
      return;
    }

    // Verify in same agency
    const target = await prisma.user.findFirst({
      where: { id: targetId, agencyId },
    });
    if (!target) {
      res.status(404).json({ error: 'Team member not found' });
      return;
    }

    // Prevent removing the last admin
    if (target.role === 'ADMIN') {
      const adminCount = await prisma.user.count({
        where: { agencyId, role: 'ADMIN', isActive: true },
      });
      if (adminCount <= 1) {
        res.status(409).json({ error: 'Cannot remove the last admin' });
        return;
      }
    }

    await prisma.user.update({
      where: { id: targetId },
      data: { isActive: false },
    });

    res.json({ success: true });
  } catch (err) {
    console.error('[DELETE /api/team/:userId]', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
