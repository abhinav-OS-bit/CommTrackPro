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
  agencyCommission: number
): Promise<{ producerAmount: number; agencyNet: number }> {
  // If no producer, agency keeps everything
  if (!producerId) {
    return { producerAmount: 0, agencyNet: agencyCommission };
  }

  // Find the most specific applicable split rule
  const rules = await prisma.splitRule.findMany({
    where: {
      agencyId,
      producerId,
      OR: [
        ...(policyId
          ? [{ carrierId, policyId }]
          : []),
        { carrierId, policyId: null },
        { carrierId: null, policyId: null },
      ],
    },
    orderBy: [
      { policyId: 'asc' },   // non-null (specific) sorts before null (general)
      { carrierId: 'asc' },
      { priority: 'desc' },
    ],
  });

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
