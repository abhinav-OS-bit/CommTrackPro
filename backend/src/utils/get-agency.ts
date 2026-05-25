import prisma from '../lib/prisma';
import type { Request, Response } from 'express';
import type { PlanTier } from '@prisma/client';

/**
 * Shared helper: look up the DB User from req.user.id (Supabase auth ID)
 * and return { agencyId, userId, planTier }.
 * Sends a 404 response and returns null if the user is not found.
 */
export async function getAgencyContext(req: Request, res: Response) {
  // If requireRole() was used upstream, we already have the context.
  if (req.dbUser) {
    return {
      userId: req.dbUser.userId,
      agencyId: req.dbUser.agencyId,
      planTier: req.dbUser.planTier as PlanTier,
    };
  }

  const dbUser = await prisma.user.findUnique({
    where: { authId: req.user.id },
    select: {
      id: true,
      agencyId: true,
      agency: { select: { planTier: true } },
    },
  });

  if (!dbUser) {
    res.status(404).json({ error: 'User not found' });
    return null;
  }

  return {
    userId: dbUser.id,
    agencyId: dbUser.agencyId,
    planTier: dbUser.agency.planTier as PlanTier,
  };
}
