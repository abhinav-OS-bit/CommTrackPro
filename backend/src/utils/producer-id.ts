// ─── Producer ID input classification ────────────────────────────────────────

export type ProducerIdInput =
  | { kind: "clear" }
  | { kind: "check"; id: string }
  | { kind: "invalid" };

/** Classifies a client-supplied producerId before any DB lookup. */
export function resolveProducerIdInput(raw: unknown): ProducerIdInput {
  if (raw === undefined || raw === null || raw === "") return { kind: "clear" };
  if (typeof raw === "string") return { kind: "check", id: raw };
  return { kind: "invalid" };
}
