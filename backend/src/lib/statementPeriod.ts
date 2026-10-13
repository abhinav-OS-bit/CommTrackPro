// ─── Statement Period ────────────────────────────────────────────────────────

const PERIOD_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** Returns `raw` trimmed if it is a valid YYYY-MM period, otherwise null. */
export function normalizeStatementPeriod(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  return PERIOD_RE.test(s) ? s : null;
}
