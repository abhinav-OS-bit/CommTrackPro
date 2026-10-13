import prisma from "../prisma";
import { Prisma } from "@prisma/client";

/**
 * Synchronous split calculation when rules are already loaded in memory.
 * Use this in hot loops (e.g. statement confirm) to avoid microtask overhead.
 */
export function calculateSplitSync(
  carrierId: string,
  policyId: string | null,
  producerId: string | null,
  agencyCommission: number,
  preloadedRules: any[],
): { producerAmount: number; agencyNet: number } {
  if (!producerId) {
    return { producerAmount: 0, agencyNet: agencyCommission };
  }

  // Find all rules that match the criteria.
  const matches = preloadedRules.filter((r) => {
    // Enforce producer match as a fallback in case the caller didn't pre-filter
    if (r.producerId !== producerId) return false;

    const matchesPolicy =
      policyId && r.carrierId === carrierId && r.policyId === policyId;
    const matchesCarrier = r.carrierId === carrierId && !r.policyId;
    const matchesGlobal = !r.carrierId && !r.policyId;

    return matchesPolicy || matchesCarrier || matchesGlobal;
  });

  // If the caller failed to pre-sort the rules by specificity, we MUST sort them here
  // to ensure we don't accidentally pick a generic rule over a highly specific one.
  // Because `matches` only contains rules for this producer, sorting is extremely fast O(1).
  if (matches.length > 1) {
    matches.sort((a, b) => {
      if (a.policyId && !b.policyId) return -1;
      if (!a.policyId && b.policyId) return 1;
      if (a.carrierId && !b.carrierId) return -1;
      if (!a.carrierId && b.carrierId) return 1;
      return (b.priority || 0) - (a.priority || 0);
    });
  }

  return applyRule(matches, agencyCommission);
}

/**
 * Calculate the producer vs agency split for a commission transaction.
 *
 * Priority: (carrierId + policyId) > (carrierId only) > (global = null carrierId).
 * Tie-break within the same specificity: higher `priority` number wins.
 *
 * Use `calculateSplitSync` instead when rules are preloaded to avoid async overhead.
 */
export async function calculateSplit(
  agencyId: string,
  carrierId: string,
  policyId: string | null,
  producerId: string | null,
  agencyCommission: number,
  preloadedRules?: any[],
): Promise<{ producerAmount: number; agencyNet: number }> {
  // If no producer, agency keeps everything
  if (!producerId) {
    return { producerAmount: 0, agencyNet: agencyCommission };
  }

  // Fast path: delegate to sync variant when rules are preloaded
  if (preloadedRules) {
    return calculateSplitSync(
      carrierId,
      policyId,
      producerId,
      agencyCommission,
      preloadedRules,
    );
  }

  const rules = await prisma.splitRule.findMany({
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
      { policyId: "asc" }, // non-null (specific) sorts before null (general)
      { carrierId: "asc" },
      { priority: "desc" },
    ],
  });

  return applyRule(rules, agencyCommission);
}

/** Shared logic: pick the best-matching rule and compute the split amounts. */
export function applyRule(
  rules: any[],
  agencyCommission: number,
): { producerAmount: number; agencyNet: number } {
  if (!rules.length) {
    return { producerAmount: 0, agencyNet: agencyCommission };
  }

  const rule = rules[0];
  const total = new Prisma.Decimal(agencyCommission);
  let producerAmount: Prisma.Decimal;

  // Work on the magnitude so rounding is symmetric for chargebacks (negative totals).
  const sign = total.isNegative() ? -1 : 1;
  const magnitude = total.abs();

  if (rule.splitType === "PERCENTAGE") {
    producerAmount = magnitude
      .times(new Prisma.Decimal(rule.splitValue).dividedBy(100))
      .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  } else {
    // FLAT: producer bears at most the flat amount of a chargeback too
    producerAmount = new Prisma.Decimal(rule.splitValue).toDecimalPlaces(
      2,
      Prisma.Decimal.ROUND_HALF_UP,
    );
  }

  // Cap at total commission — producer can't receive more than agency got
  if (producerAmount.greaterThan(magnitude)) {
    producerAmount = magnitude;
  }

  producerAmount = producerAmount.times(sign);
  if (producerAmount.isZero()) producerAmount = new Prisma.Decimal(0); // avoid -0

  // Remainder goes to the agency so producer + agency === total exactly
  const agencyNet = total.minus(producerAmount);

  return {
    producerAmount: producerAmount.toDecimalPlaces(2).toNumber(),
    agencyNet: agencyNet.toDecimalPlaces(2).toNumber(),
  };
}
