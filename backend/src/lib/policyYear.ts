/**
 * Calculate the current policy year from the effective date.
 *
 * Year 1 = first 12 months, Year 2 = months 12–23, etc.
 * This mirrors the logic in the `update-policy-years` cron job but can be
 * called inline so that callers are correct even when the cron hasn't run.
 *
 * `asOf` defaults to now; pass a date (e.g. the end of a statement period) to
 * get the policy year in force at that point in time.
 */
export function calculatePolicyYear(
  effectiveDate: Date | string,
  asOf: Date = new Date(),
): number {
  const eff = new Date(effectiveDate);
  const now = asOf;
  // UTC getters: effective dates are stored as UTC midnight ("YYYY-MM-DD"),
  // so local getters would shift them a day/month on non-UTC servers.
  const monthsSince =
    (now.getUTCFullYear() - eff.getUTCFullYear()) * 12 +
    (now.getUTCMonth() - eff.getUTCMonth());
  if (monthsSince < 12) return 1;
  return Math.floor(monthsSince / 12) + 1;
}
