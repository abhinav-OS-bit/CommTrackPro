import { MissingReason, Prisma } from "@prisma/client";
import prisma from "../prisma";
import { sendMissingPaymentDetected } from "../email";
import { calculatePolicyYear } from "../policyYear";

/**
 * Run reconciliation for a given carrier + statement period.
 *
 * Compares active policies against confirmed transactions for the period
 * and creates/updates MissingPayment records for any gaps or underpayments.
 */
export async function runReconciliation(
  agencyId: string,
  carrierId: string,
  statementPeriod: string, // YYYY-MM
): Promise<{ created: number; updated: number }> {
  // Step 1: Get all transactions for this carrier + period
  const transactions = await prisma.commissionTransaction.findMany({
    where: { agencyId, carrierId, statementPeriod },
  });

  const transactionPolicyIds = Array.from(
    new Set(transactions.map((tx) => tx.policyId).filter(Boolean)),
  ) as string[];

  // Step 2: Get all ACTIVE policies OR policies that have transactions this period
  const activePolicies = await prisma.policy.findMany({
    where: {
      agencyId,
      carrierId,
      OR: [{ status: "ACTIVE" }, { id: { in: transactionPolicyIds } }],
    },
    include: {
      carrier: { include: { schedules: true } },
    },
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
  const missingPaymentMap = new Map(
    existingMissingPayments.map((mp) => [mp.policyId, mp]),
  );

  let created = 0;
  let updated = 0;

  const updates: any[] = [];
  const creates: any[] = [];

  // Step 4: For each active policy, compare expected vs actual
  for (const policy of activePolicies) {
    const policyTxs = txByPolicy.get(policy.id) ?? [];
    const nonChargeback = policyTxs.filter(
      (t) => t.paymentType !== "CHARGEBACK",
    );

    const expectedAmount = calculateExpectedCommission(policy);
    if (expectedAmount === null) continue; // no matching schedule

    const actualAmount = nonChargeback.reduce(
      (sum, tx) => sum.plus(new Prisma.Decimal(tx.agencyCommission)),
      new Prisma.Decimal(0),
    );

    // Fix floating point precision drift by using Decimal arithmetic
    const variance = expectedAmount.minus(actualAmount);
    const existing = missingPaymentMap.get(policy.id);

    // Case A: Variance is negligible (<= $1)
    if (variance.abs().lessThanOrEqualTo(1)) {
      if (existing) {
        const data: any = { actualAmount, variance: new Prisma.Decimal(0) };
        if (existing.status === "OPEN") {
          data.status = "RESOLVED_PAID";
          data.resolvedAt = new Date();
        }

        if (
          !new Prisma.Decimal(existing.actualAmount).equals(actualAmount) ||
          !new Prisma.Decimal(existing.variance).equals(0) ||
          existing.status === "OPEN"
        ) {
          updates.push(
            prisma.missingPayment.update({
              where: { id: existing.id },
              data,
            }),
          );
          updated++;
        }
      }
      continue;
    }

    // Case B: Missing payment or underpayment detected
    const reason = actualAmount.equals(0)
      ? MissingReason.NO_PAYMENT_RECEIVED
      : variance.isNegative()
        ? MissingReason.OVERPAYMENT
        : MissingReason.UNDERPAYMENT;

    if (existing) {
      // Only update if something changed
      if (
        !new Prisma.Decimal(existing.expectedAmount).equals(expectedAmount) ||
        !new Prisma.Decimal(existing.actualAmount).equals(actualAmount) ||
        existing.reason !== reason
      ) {
        updates.push(
          prisma.missingPayment.update({
            where: { id: existing.id },
            data: { expectedAmount, actualAmount, variance, reason },
          }),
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
        status: "OPEN",
      });
      created++;
    }
  }

  // Step 5: Execute all updates and creates in a single transaction (or batches)
  if (creates.length > 0) {
    let createdSuccessfully = true;
    try {
      await prisma.missingPayment.createMany({ data: creates });
    } catch (err: any) {
      if (err.code === "P2002") {
        console.warn(
          `[Reconciliation] Concurrent run detected for period ${statementPeriod} (P2002). Skipping creates.`,
        );
        createdSuccessfully = false;
      } else {
        throw err;
      }
    }

    // Fire off emails for newly detected missing payments (fire-and-forget)
    if (createdSuccessfully) {
      const admins = await prisma.user.findMany({
        where: { agencyId, role: "ADMIN" },
      });
      if (admins.length > 0) {
        const activePoliciesMap = new Map(activePolicies.map((p) => [p.id, p]));
        Promise.all(
          creates.map(async (c) => {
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
                  await sendMissingPaymentDetected(
                    admin.email,
                    emailData,
                  ).catch(() => {});
                }
              }
            }
          }),
        ).catch((err) =>
          console.error("[Reconciliation] Email sending error:", err),
        );
      }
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
export function calculateExpectedCommission(policy: any): Prisma.Decimal | null {
  const schedules = policy.carrier.schedules as any[];
  if (!schedules.length) return null;

  if (policy.annualPremium <= 0) return null;

  // Compute policy year from effectiveDate rather than relying on the DB
  // column, which is only updated by a daily cron job and may be stale.
  const policyYear = calculatePolicyYear(policy.effectiveDate);

  // Find schedule: exact product type match first, then any match for policyYear
  let schedule = schedules.find(
    (s: any) =>
      s.productType === policy.productType && s.policyYear === policyYear,
  );
  if (!schedule) {
    schedule = schedules.find((s: any) => s.policyYear === policyYear);
  }
  if (!schedule) return null;

  if (schedule.rateType === "PERCENTAGE") {
    // Monthly expected = (annualPremium / 12) × (rate / 100)
    const annualPremium = new Prisma.Decimal(policy.annualPremium);
    const rateValue = new Prisma.Decimal(schedule.rateValue);
    return annualPremium.dividedBy(12).times(rateValue.dividedBy(100));
  } else {
    // FLAT
    return new Prisma.Decimal(schedule.rateValue);
  }
}
