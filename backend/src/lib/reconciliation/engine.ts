import prisma from '../prisma';

/**
 * Run reconciliation for a given carrier + statement period.
 *
 * Compares active policies against confirmed transactions for the period
 * and creates/updates MissingPayment records for any gaps or underpayments.
 */
export async function runReconciliation(
  agencyId: string,
  carrierId: string,
  statementPeriod: string // YYYY-MM
): Promise<{ created: number; updated: number }> {
  // Step 1: Get all ACTIVE policies for this carrier
  const activePolicies = await prisma.policy.findMany({
    where: { agencyId, carrierId, status: 'ACTIVE' },
    include: {
      carrier: { include: { schedules: true } },
    },
  });

  // Step 2: Get all transactions for this carrier + period
  const transactions = await prisma.commissionTransaction.findMany({
    where: { agencyId, carrierId, statementPeriod },
  });

  // Build lookup: policyId → list of transactions
  const txByPolicy = new Map<string, typeof transactions>();
  for (const tx of transactions) {
    if (!tx.policyId) continue;
    const list = txByPolicy.get(tx.policyId) ?? [];
    list.push(tx);
    txByPolicy.set(tx.policyId, list);
  }

  let created = 0;
  let updated = 0;

  // Step 3: For each active policy, compare expected vs actual
  for (const policy of activePolicies) {
    const policyTxs = txByPolicy.get(policy.id) ?? [];
    const nonChargeback = policyTxs.filter((t) => t.paymentType !== 'CHARGEBACK');

    const expectedAmount = calculateExpectedCommission(policy);
    if (expectedAmount === null) continue; // no matching schedule

    const actualAmount = nonChargeback.reduce(
      (sum, tx) => sum + Number(tx.agencyCommission),
      0
    );

    const variance = Number(expectedAmount) - actualAmount;

    // Only flag if variance > $1 (avoids floating-point noise)
    if (variance <= 1) {
      // If a missing payment existed and is now resolved, mark it
      const existing = await prisma.missingPayment.findFirst({
        where: {
          agencyId,
          carrierId,
          policyId: policy.id,
          statementPeriod,
          status: 'OPEN',
        },
      });
      if (existing) {
        await prisma.missingPayment.update({
          where: { id: existing.id },
          data: {
            actualAmount,
            variance: 0,
            status: 'RESOLVED_PAID',
            resolvedAt: new Date(),
          },
        });
        updated++;
      }
      continue;
    }

    const reason = actualAmount === 0 ? 'NO_PAYMENT_RECEIVED' : 'UNDERPAYMENT';

    const existing = await prisma.missingPayment.findFirst({
      where: { agencyId, carrierId, policyId: policy.id, statementPeriod },
    });

    if (existing) {
      await prisma.missingPayment.update({
        where: { id: existing.id },
        data: { expectedAmount, actualAmount, variance, reason },
      });
      updated++;
    } else {
      await prisma.missingPayment.create({
        data: {
          agencyId,
          carrierId,
          policyId: policy.id,
          statementPeriod,
          expectedAmount,
          actualAmount,
          variance,
          reason,
          status: 'OPEN',
        },
      });
      created++;
    }
  }

  return { created, updated };
}

/**
 * Calculate expected monthly commission for a policy based on its carrier's
 * commission schedule.
 */
function calculateExpectedCommission(policy: any): number | null {
  const schedules = policy.carrier.schedules as any[];
  if (!schedules.length) return null;

  const effectiveDate = new Date(policy.effectiveDate);
  const now = new Date();
  const monthsSince =
    (now.getFullYear() - effectiveDate.getFullYear()) * 12 +
    (now.getMonth() - effectiveDate.getMonth());
  const policyYear = monthsSince < 12 ? 1 : 2;

  // Find schedule: exact product type match first, then any match for policyYear
  let schedule = schedules.find(
    (s: any) => s.productType === policy.productType && s.policyYear === policyYear
  );
  if (!schedule) {
    schedule = schedules.find((s: any) => s.policyYear === policyYear);
  }
  if (!schedule) return null;

  if (schedule.rateType === 'PERCENTAGE') {
    // Monthly expected = (annualPremium / 12) × (rate / 100)
    return (
      (Number(policy.annualPremium) / 12) * (Number(schedule.rateValue) / 100)
    );
  } else {
    // FLAT
    return Number(schedule.rateValue);
  }
}
