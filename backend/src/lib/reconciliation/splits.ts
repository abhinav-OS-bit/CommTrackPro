import prisma from '../prisma';

/**
 * Calculate the producer vs agency split for a commission transaction.
 *
 * Priority: (carrierId + policyId) > (carrierId only) > (global = null carrierId).
 * Tie-break within the same specificity: higher `priority` number wins.
 */
export async function calculateSplit(
  agencyId: string,
  carrierId: string,
  policyId: string | null,
  producerId: string | null,
  agencyCommission: number,
  preloadedRules?: any[]
): Promise<{ producerAmount: number; agencyNet: number }> {
  // If no producer, agency keeps everything
  if (!producerId) {
    return { producerAmount: 0, agencyNet: agencyCommission };
  }

  // Use preloaded rules if provided, otherwise fetch
  let rules: any[];
  if (preloadedRules) {
    rules = preloadedRules
      .filter((r) => r.producerId === producerId)
      .filter((r) => {
        const matchesPolicy = policyId && r.carrierId === carrierId && r.policyId === policyId;
        const matchesCarrier = r.carrierId === carrierId && !r.policyId;
        const matchesGlobal = !r.carrierId && !r.policyId;
        return matchesPolicy || matchesCarrier || matchesGlobal;
      })
      .sort((a, b) => {
        // specificity sort: non-null policyId first, then non-null carrierId, then priority
        if (a.policyId && !b.policyId) return -1;
        if (!a.policyId && b.policyId) return 1;
        if (a.carrierId && !b.carrierId) return -1;
        if (!a.carrierId && b.carrierId) return 1;
        return (b.priority || 0) - (a.priority || 0);
      });
  } else {
    rules = await prisma.splitRule.findMany({
      where: {
        agencyId,
        producerId,
        OR: [
          ...(policyId ? [{ carrierId, policyId }] : []),
          { carrierId, policyId: null },
          { carrierId: null, policyId: null },
        ],
      },
      orderBy: [
        { policyId: 'asc' }, // non-null (specific) sorts before null (general)
        { carrierId: 'asc' },
        { priority: 'desc' },
      ],
    });
  }

  if (!rules.length) {
    return { producerAmount: 0, agencyNet: agencyCommission };
  }

  const rule = rules[0];

  let producerAmount: number;
  if (rule.splitType === 'PERCENTAGE') {
    producerAmount = agencyCommission * (Number(rule.splitValue) / 100);
  } else {
    // FLAT
    producerAmount = Number(rule.splitValue);
  }

  // Cap at total commission — producer can't receive more than agency got
  producerAmount = Math.min(producerAmount, agencyCommission);

  return {
    producerAmount: Math.round(producerAmount * 100) / 100,
    agencyNet: Math.round((agencyCommission - producerAmount) * 100) / 100,
  };
}
