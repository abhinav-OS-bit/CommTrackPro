// ─── ID input classification ─────────────────────────────────────────────────

export type IdInput =
  | { kind: "clear" }
  | { kind: "check"; id: string }
  | { kind: "invalid" };

/** Classifies a client-supplied ID (producerId, carrierId, …) before any DB lookup. */
export function resolveIdInput(raw: unknown): IdInput {
  if (raw === undefined || raw === null || raw === "") return { kind: "clear" };
  if (typeof raw === "string") return { kind: "check", id: raw };
  return { kind: "invalid" };
}

// Aliases kept for CT-003 producerId call sites
export type ProducerIdInput = IdInput;
export const resolveProducerIdInput = resolveIdInput;
