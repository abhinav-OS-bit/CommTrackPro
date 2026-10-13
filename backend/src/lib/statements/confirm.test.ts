import { describe, expect, it, vi } from "vitest";
import {
  ConfirmConflictError,
  assertConfirmable,
  claimStatementForConfirm,
  findForeignCarrierIds,
  findForeignPolicyIds,
  findInvalidRowReference,
  markRowsPosted,
  ROW_LINK_CHUNK_SIZE,
} from "./confirm";

// NOTE: these tests drive the helpers with a mocked Prisma client. They prove
// the guard logic only — real concurrency safety relies on Postgres row-level
// locking of the conditional UPDATE (ADR-003) and is not exercised here.

describe("assertConfirmable", () => {
  it("allows NEEDS_REVIEW", () => {
    expect(() => assertConfirmable("NEEDS_REVIEW")).not.toThrow();
  });

  it("rejects CONFIRMED as already confirmed", () => {
    expect(() => assertConfirmable("CONFIRMED")).toThrow(ConfirmConflictError);
    expect(() => assertConfirmable("CONFIRMED")).toThrow(/already confirmed/);
  });

  it.each(["PENDING", "PROCESSING", "FAILED"])(
    "rejects %s as not ready",
    (status) => {
      expect(() => assertConfirmable(status)).toThrow(ConfirmConflictError);
      expect(() => assertConfirmable(status)).toThrow(/not ready/);
    },
  );
});

describe("claimStatementForConfirm", () => {
  function mockTx(count: number) {
    return { statement: { updateMany: vi.fn().mockResolvedValue({ count }) } };
  }

  it("conditionally claims NEEDS_REVIEW → CONFIRMED scoped to agency", async () => {
    const tx = mockTx(1);
    await claimStatementForConfirm(tx as any, {
      id: "s1",
      agencyId: "a1",
      data: { confirmedRows: 3, skippedRows: 1, carrierId: "c1" },
    });
    expect(tx.statement.updateMany).toHaveBeenCalledWith({
      where: { id: "s1", agencyId: "a1", parseStatus: "NEEDS_REVIEW" },
      data: {
        confirmedRows: 3,
        skippedRows: 1,
        carrierId: "c1",
        parseStatus: "CONFIRMED",
      },
    });
  });

  it("throws ConfirmConflictError when the claim matches no row (concurrent 2nd confirm)", async () => {
    const tx = mockTx(0);
    await expect(
      claimStatementForConfirm(tx as any, { id: "s1", agencyId: "a1" }),
    ).rejects.toBeInstanceOf(ConfirmConflictError);
  });

  it("cannot be overridden to a different target status via data", async () => {
    const tx = mockTx(1);
    await claimStatementForConfirm(tx as any, {
      id: "s1",
      agencyId: "a1",
      data: { parseStatus: "FAILED" } as any,
    });
    expect(tx.statement.updateMany.mock.calls[0][0].data.parseStatus).toBe(
      "CONFIRMED",
    );
  });
});

describe("findForeign*Ids", () => {
  it("returns ids not owned by the agency, querying the distinct set once", async () => {
    const db = {
      carrier: { findMany: vi.fn().mockResolvedValue([{ id: "c1" }]) },
    };
    const foreign = await findForeignCarrierIds(db as any, "a1", [
      "c1",
      "cX",
      "c1",
      null,
      "",
    ]);
    expect(foreign).toEqual(["cX"]);
    expect(db.carrier.findMany).toHaveBeenCalledTimes(1);
    expect(db.carrier.findMany).toHaveBeenCalledWith({
      where: { id: { in: ["c1", "cX"] }, agencyId: "a1" },
      select: { id: true },
    });
  });

  it("rejects a foreign policy id", async () => {
    const db = { policy: { findMany: vi.fn().mockResolvedValue([]) } };
    expect(await findForeignPolicyIds(db as any, "a1", ["pForeign"])).toEqual([
      "pForeign",
    ]);
    expect(db.policy.findMany).toHaveBeenCalledWith({
      where: { id: { in: ["pForeign"] }, agencyId: "a1" },
      select: { id: true },
    });
  });

  it("skips the query when there is nothing to check", async () => {
    const db = { policy: { findMany: vi.fn() } };
    expect(await findForeignPolicyIds(db as any, "a1", [null, undefined])).toEqual(
      [],
    );
    expect(db.policy.findMany).not.toHaveBeenCalled();
  });
});

describe("findInvalidRowReference", () => {
  const db = () => ({
    policy: { findMany: vi.fn().mockResolvedValue([{ id: "p1" }]) },
    carrier: { findMany: vi.fn().mockResolvedValue([{ id: "c1" }]) },
  });

  it("accepts own ids and clears", async () => {
    const d = db();
    expect(
      await findInvalidRowReference(d as any, "a1", {
        matchedPolicyId: "p1",
        carrierId: "c1",
      }),
    ).toBeNull();
    expect(
      await findInvalidRowReference(d as any, "a1", {
        matchedPolicyId: null,
        carrierId: "",
      }),
    ).toBeNull();
  });

  it("rejects foreign or non-string ids", async () => {
    const d = db();
    expect(
      await findInvalidRowReference(d as any, "a1", { matchedPolicyId: "pX" }),
    ).toBe("Invalid matchedPolicyId");
    expect(
      await findInvalidRowReference(d as any, "a1", { carrierId: "cX" }),
    ).toBe("Invalid carrierId");
    expect(
      await findInvalidRowReference(d as any, "a1", {
        carrierId: { not: "x" },
      }),
    ).toBe("Invalid carrierId");
  });
});

describe("markRowsPosted", () => {
  function mockTx() {
    return {
      $executeRaw: vi.fn().mockResolvedValue(0),
      statementRow: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) },
    };
  }

  it("links all rows with ONE bulk statement and confirms exactly those rows", async () => {
    const tx = mockTx();
    await markRowsPosted(tx as any, "s1", [
      { rowId: "r1", txId: "t1" },
      { rowId: "r2", txId: "t2" },
    ]);
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    const [strings, ...values] = tx.$executeRaw.mock.calls[0];
    expect(strings.join("?")).toMatch(/UPDATE "StatementRow"/);
    expect(strings.join("?")).toMatch(/unnest/);
    expect(values).toEqual([["r1", "r2"], ["t1", "t2"], "s1"]);
    expect(tx.statementRow.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["r1", "r2"] }, statementId: "s1" },
      data: { reviewStatus: "CONFIRMED" },
    });
  });

  it("chunks very large statements", async () => {
    const tx = mockTx();
    const mapping = Array.from({ length: ROW_LINK_CHUNK_SIZE + 1 }, (_, i) => ({
      rowId: `r${i}`,
      txId: `t${i}`,
    }));
    await markRowsPosted(tx as any, "s1", mapping);
    expect(tx.$executeRaw).toHaveBeenCalledTimes(2);
    expect(tx.$executeRaw.mock.calls[1][1]).toEqual([`r${ROW_LINK_CHUNK_SIZE}`]);
    expect(tx.statementRow.updateMany).toHaveBeenCalledTimes(2);
  });

  it("does nothing for an empty mapping", async () => {
    const tx = mockTx();
    await markRowsPosted(tx as any, "s1", []);
    expect(tx.$executeRaw).not.toHaveBeenCalled();
    expect(tx.statementRow.updateMany).not.toHaveBeenCalled();
  });
});
