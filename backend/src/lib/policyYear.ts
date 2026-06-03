/**
 * Calculate the current policy year from the effective date.
 *
 * Year 1 = first 12 months, Year 2 = months 12–23, etc.
 * This mirrors the logic in the `update-policy-years` cron job but can be
 * called inline so that callers are correct even when the cron hasn't run.
 */
export function calculatePolicyYear(effectiveDate: Date | string): number {
  const eff = new Date(effectiveDate);
  const now = new Date();
  const monthsSince =
    (now.getFullYear() - eff.getFullYear()) * 12 +
    (now.getMonth() - eff.getMonth());
  if (monthsSince < 12) return 1;
  return Math.floor(monthsSince / 12) + 1;
}
