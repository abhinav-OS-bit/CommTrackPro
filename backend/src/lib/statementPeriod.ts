// ─── Statement Period ────────────────────────────────────────────────────────

const PERIOD_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** Returns `raw` trimmed if it is a valid YYYY-MM period, otherwise null. */
export function normalizeStatementPeriod(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim();
  return PERIOD_RE.test(s) ? s : null;
}

/** Keeps an existing (user-chosen) period; otherwise uses the detected one. */
export function resolveStatementPeriod(
  existing: string | null | undefined,
  detected: string | null,
): string | null {
  return existing ? existing : detected;
}
