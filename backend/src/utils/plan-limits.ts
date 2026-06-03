import prisma from '../lib/prisma';
import type { PlanTier } from '@prisma/client';

export const PLAN_LIMITS: Record<
  PlanTier,
  { maxCarriers: number; maxProducers: number; maxUsers: number }
> = {
  TRIAL:      { maxCarriers: 5,        maxProducers: 1,        maxUsers: 1 },
  SOLO:       { maxCarriers: 20,       maxProducers: 0,        maxUsers: 1 },
  AGENCY:     { maxCarriers: 50,       maxProducers: 5,        maxUsers: 5 },
  AGENCY_PRO: { maxCarriers: Infinity, maxProducers: 15,       maxUsers: 15 },
  ENTERPRISE: { maxCarriers: Infinity, maxProducers: Infinity, maxUsers: Infinity },
};

export async function checkCarrierLimit(
  agencyId: string,
  planTier: PlanTier
): Promise<boolean> {
  const count = await prisma.carrier.count({
    where: { agencyId, isArchived: false },
  });
  return count < PLAN_LIMITS[planTier].maxCarriers;
}

export async function checkProducerLimit(
  agencyId: string,
  planTier: PlanTier
): Promise<boolean> {
  const count = await prisma.producer.count({
    where: { agencyId, isActive: true },
  });
  return count < PLAN_LIMITS[planTier].maxProducers;
}

export async function checkUserLimit(
  agencyId: string,
  planTier: PlanTier
): Promise<boolean> {
  const count = await prisma.user.count({
    where: { agencyId, isActive: true },
  });
  return count < PLAN_LIMITS[planTier].maxUsers;
}
