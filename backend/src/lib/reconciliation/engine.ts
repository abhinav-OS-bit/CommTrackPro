import prisma from '../prisma';
import { sendMissingPaymentDetected } from '../email';
import { calculatePolicyYear } from '../policyYear';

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

  // Step 3: Get all existing missing payment records for this carrier + period to avoid N+1 findFirst
  const existingMissingPayments = await prisma.missingPayment.findMany({
    where: { agencyId, carrierId, statementPeriod },
  });
  const missingPaymentMap = new Map(existingMissingPayments.map((mp) => [mp.policyId, mp]));

  let created = 0;
  let updated = 0;

  const updates: any[] = [];
  const creates: any[] = [];

  // Step 4: For each active policy, compare expected vs actual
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
    const existing = missingPaymentMap.get(policy.id);

    // Case A: Variance is negligible (<= $1)
    if (variance <= 1) {
      if (existing && existing.status === 'OPEN') {
        updates.push(
          prisma.missingPayment.update({
            where: { id: existing.id },
            data: {
              actualAmount,
              variance: 0,
              status: 'RESOLVED_PAID',
              resolvedAt: new Date(),
            },
          })
        );
        updated++;
      }
      continue;
    }

    // Case B: Missing payment or underpayment detected
    const reason = actualAmount === 0 ? 'NO_PAYMENT_RECEIVED' : 'UNDERPAYMENT';

    if (existing) {
      // Only update if something changed
      if (
        Number(existing.expectedAmount) !== expectedAmount ||
        Number(existing.actualAmount) !== actualAmount ||
        existing.reason !== reason
      ) {
        updates.push(
          prisma.missingPayment.update({
            where: { id: existing.id },
            data: { expectedAmount, actualAmount, variance, reason },
          })
        );
        updated++;
      }
    } else {
      creates.push({
        agencyId,
        carrierId,
        policyId: policy.id,
        statementPeriod,
        expectedAmount,
        actualAmount,
        variance,
        reason,
        status: 'OPEN',
      });
      created++;
    }
  }

  // Step 5: Execute all updates and creates in a single transaction (or batches)
  if (creates.length > 0) {
    await prisma.missingPayment.createMany({ data: creates });
    
    // Fire off emails for newly detected missing payments (fire-and-forget)
    const admins = await prisma.user.findMany({ where: { agencyId, role: 'ADMIN' } });
    if (admins.length > 0) {
      const activePoliciesMap = new Map(activePolicies.map(p => [p.id, p]));
      Promise.all(creates.map(async (c) => {
        const policy = activePoliciesMap.get(c.policyId);
        if (policy) {
          const emailData = {
            policyNumber: policy.policyNumber,
            insuredName: policy.insuredName,
            expectedAmount: c.expectedAmount,
            carrierName: policy.carrier.name,
          };
          for (const admin of admins) {
            const prefs = admin.notificationPrefs as any;
            if (!prefs || prefs.paymentAlerts !== false) {
              await sendMissingPaymentDetected(admin.email, emailData).catch(() => {});
            }
          }
        }
      })).catch((err) => console.error('[Reconciliation] Email sending error:', err));
    }
  }

  if (updates.length > 0) {
    // Prisma doesn't have updateMany with individual values, so we use $transaction
    // Batching to avoid hitting query limits if there are many updates
    const batchSize = 50;
    for (let i = 0; i < updates.length; i += batchSize) {
      await prisma.$transaction(updates.slice(i, i + batchSize));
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

  // Compute policy year from effectiveDate rather than relying on the DB
  // column, which is only updated by a daily cron job and may be stale.
  const policyYear = calculatePolicyYear(policy.effectiveDate);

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
