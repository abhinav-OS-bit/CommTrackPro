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

  // Evaluate policy years as of the end of the statement period (not today) so
  // historical periods use the schedule that was in force at the time.
  const periodEnd = periodEndDate(statementPeriod);
  if (!periodEnd) {
    console.warn(
      `⚠️ [Reconciliation] Malformed statementPeriod "${statementPeriod}" (expected YYYY-MM); falling back to today for policy year.`,
    );
  }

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

    // Policies that only became effective after this period owed nothing in it
    if (periodEnd && new Date(policy.effectiveDate) > periodEnd) continue;

    const expectedAmount = calculateExpectedCommission(
      policy,
      periodEnd ?? undefined,
    );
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
    }
  }

  // Step 5: Execute all updates and creates in a single transaction (or batches)
  if (creates.length > 0) {
    // skipDuplicates relies on @@unique([policyId, statementPeriod]): rows a
    // concurrent run already inserted are skipped instead of aborting the batch.
    // createManyAndReturn returns only the rows actually inserted, so we know
    // exactly which alerts this run owns.
    const inserted = await prisma.missingPayment.createManyAndReturn({
      data: creates,
      skipDuplicates: true,
      select: { policyId: true, expectedAmount: true },
    });
    created = inserted.length;

    // Some rows already existed → a concurrent run owns (and emails) those alerts.
    if (inserted.length < creates.length) {
      console.warn(
        `⚠️ [Reconciliation] Concurrent run detected for period ${statementPeriod}: ${creates.length - inserted.length} duplicate(s) skipped.`,
      );
    }

    // Fire off emails for newly detected missing payments only (fire-and-forget)
    if (inserted.length > 0) {
      const admins = await prisma.user.findMany({
        where: { agencyId, role: "ADMIN" },
      });
      if (admins.length > 0) {
        const activePoliciesMap = new Map(activePolicies.map((p) => [p.id, p]));
        Promise.all(
          inserted.map(async (c) => {
            const policy = activePoliciesMap.get(c.policyId);
            if (policy) {
              const emailData = {
                policyNumber: policy.policyNumber,
                insuredName: policy.insuredName,
                expectedAmount: c.expectedAmount.toNumber(),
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
export function calculateExpectedCommission(
  policy: any,
  asOf?: Date,
): Prisma.Decimal | null {
  const schedules = policy.carrier.schedules as any[];
  if (!schedules.length) return null;

  if (policy.annualPremium <= 0) return null;

  // Compute policy year from effectiveDate rather than relying on the DB
  // column, which is only updated by a daily cron job and may be stale.
  const policyYear = calculatePolicyYear(policy.effectiveDate, asOf);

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
    return roundMoney(
      annualPremium.dividedBy(12).times(rateValue.dividedBy(100)),
    );
  } else {
    // FLAT
    return roundMoney(new Prisma.Decimal(schedule.rateValue));
  }
}

// ─── Helpers ────────────────────────────────────────────────────────────────

/**
 * Round a money amount to 2 dp (ROUND_HALF_UP) to match the Decimal(10, 2)
 * columns it is compared against and stored in.
 */
function roundMoney(value: Prisma.Decimal): Prisma.Decimal {
  return value.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

/**
 * Last instant (UTC) of a `YYYY-MM` statement period, or null if the period is
 * malformed. UTC matches how effective dates are stored ("YYYY-MM-DD" → UTC
 * midnight) and the UTC getters in `calculatePolicyYear`.
 */
export function periodEndDate(statementPeriod: string): Date | null {
  const match = /^(\d{4})-(\d{2})$/.exec(statementPeriod);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  // Day 1 of the following month minus 1 ms (Date.UTC handles Dec → Jan rollover)
  return new Date(Date.UTC(year, month, 1) - 1);
}
