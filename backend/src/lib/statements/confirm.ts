import type { Prisma } from "@prisma/client";
import { resolveIdInput } from "../../utils/id-input";

// ─── Errors ──────────────────────────────────────────────────────────────────

/** Statement cannot be confirmed in its current state → HTTP 409. */
export class ConfirmConflictError extends Error {
  readonly status = 409;
  constructor(message: string) {
    super(message);
    this.name = "ConfirmConflictError";
  }
}

// ─── Status guard ────────────────────────────────────────────────────────────

/** Only NEEDS_REVIEW statements may be confirmed (BUG-001). */
export function assertConfirmable(parseStatus: string): void {
  if (parseStatus === "NEEDS_REVIEW") return;
  if (parseStatus === "CONFIRMED") {
    throw new ConfirmConflictError("Statement already confirmed");
  }
  throw new ConfirmConflictError("Statement is not ready for confirmation");
}

// ─── Atomic claim (ADR-003) ──────────────────────────────────────────────────

/**
 * Must be the FIRST write inside the confirm `$transaction`. The conditional
 * UPDATE only matches while the statement is still NEEDS_REVIEW, so of two
 * concurrent confirms exactly one gets `count === 1`; the other throws and its
 * transaction rolls back before anything is posted.
 */
export async function claimStatementForConfirm(
  tx: Pick<Prisma.TransactionClient, "statement">,
  params: {
    id: string;
    agencyId: string;
    data?: Prisma.StatementUncheckedUpdateManyInput;
  },
): Promise<void> {
  const { count } = await tx.statement.updateMany({
    where: {
      id: params.id,
      agencyId: params.agencyId,
      parseStatus: "NEEDS_REVIEW",
    },
    data: { ...params.data, parseStatus: "CONFIRMED" },
  });
  if (count !== 1) {
    throw new ConfirmConflictError("Statement already confirmed");
  }
}

// ─── Bulk row posting ────────────────────────────────────────────────────────

/** Rows per bulk statement — keeps bind params well under Postgres' 65535. */
export const ROW_LINK_CHUNK_SIZE = 5000;

/**
 * Inside the confirm transaction: links each posted row to its transaction and
 * marks exactly those rows CONFIRMED (not a live status re-evaluation, so a row
 * edited after the snapshot can't be confirmed without a transaction).
 * One bulk UPDATE per chunk instead of one UPDATE per row.
 */
export async function markRowsPosted(
  tx: Pick<Prisma.TransactionClient, "$executeRaw" | "statementRow">,
  statementId: string,
  mapping: Array<{ rowId: string; txId: string }>,
): Promise<void> {
  for (let i = 0; i < mapping.length; i += ROW_LINK_CHUNK_SIZE) {
    const chunk = mapping.slice(i, i + ROW_LINK_CHUNK_SIZE);
    const rowIds = chunk.map((m) => m.rowId);
    const txIds = chunk.map((m) => m.txId);
    await tx.$executeRaw`
      UPDATE "StatementRow" AS r
      SET "transactionId" = v.tid
      FROM unnest(${rowIds}::text[], ${txIds}::text[]) AS v(rid, tid)
      WHERE r."id" = v.rid AND r."statementId" = ${statementId}`;
    await tx.statementRow.updateMany({
      where: { id: { in: rowIds }, statementId },
      data: { reviewStatus: "CONFIRMED" },
    });
  }
}

// ─── Agency ownership checks (BUG-005) ───────────────────────────────────────

function distinctIds(ids: Array<string | null | undefined>): string[] {
  return [...new Set(ids.filter((id): id is string => !!id))];
}

function missing(wanted: string[], found: Array<{ id: string }>): string[] {
  const owned = new Set(found.map((r) => r.id));
  return wanted.filter((id) => !owned.has(id));
}

/** Returns the given carrier IDs that do not belong to the agency (one query). */
export async function findForeignCarrierIds(
  db: Pick<Prisma.TransactionClient, "carrier">,
  agencyId: string,
  ids: Array<string | null | undefined>,
): Promise<string[]> {
  const wanted = distinctIds(ids);
  if (wanted.length === 0) return [];
  const found = await db.carrier.findMany({
    where: { id: { in: wanted }, agencyId },
    select: { id: true },
  });
  return missing(wanted, found);
}

/** Returns the given policy IDs that do not belong to the agency (one query). */
export async function findForeignPolicyIds(
  db: Pick<Prisma.TransactionClient, "policy">,
  agencyId: string,
  ids: Array<string | null | undefined>,
): Promise<string[]> {
  const wanted = distinctIds(ids);
  if (wanted.length === 0) return [];
  const found = await db.policy.findMany({
    where: { id: { in: wanted }, agencyId },
    select: { id: true },
  });
  return missing(wanted, found);
}

/**
 * Validates client-supplied row references (row PATCH / batch PATCH).
 * `null`/`""`/omitted are clears and always allowed. Returns the 400 error
 * message, or null when every supplied ID belongs to the agency.
 */
export async function findInvalidRowReference(
  db: Pick<Prisma.TransactionClient, "carrier" | "policy">,
  agencyId: string,
  refs: { matchedPolicyId?: unknown; carrierId?: unknown },
): Promise<string | null> {
  const policy = resolveIdInput(refs.matchedPolicyId);
  if (
    policy.kind === "invalid" ||
    (policy.kind === "check" &&
      (await findForeignPolicyIds(db, agencyId, [policy.id])).length > 0)
  ) {
    return "Invalid matchedPolicyId";
  }
  const carrier = resolveIdInput(refs.carrierId);
  if (
    carrier.kind === "invalid" ||
    (carrier.kind === "check" &&
      (await findForeignCarrierIds(db, agencyId, [carrier.id])).length > 0)
  ) {
    return "Invalid carrierId";
  }
  return null;
}
