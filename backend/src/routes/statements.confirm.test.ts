import { beforeEach, describe, expect, it, vi } from "vitest";

// NOTE: Prisma is mocked. These tests prove the handler wiring (status guard,
// atomic claim before posting, agency-scoped ID checks) — NOT real database
// concurrency, which relies on Postgres row-locking of the conditional UPDATE.

const { db, tx } = vi.hoisted(() => {
  const tx = {
    statement: { updateMany: vi.fn() },
    commissionTransaction: { createMany: vi.fn() },
    statementRow: { update: vi.fn(), updateMany: vi.fn() },
    $executeRaw: vi.fn(),
  };
  const db = {
    statement: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
    statementRow: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    policy: { findMany: vi.fn() },
    carrier: { findMany: vi.fn() },
    splitRule: { findMany: vi.fn() },
    commissionTransaction: { createMany: vi.fn() },
    $transaction: vi.fn(),
  };
  return { db, tx };
});

vi.mock("../middleware/auth", () => ({
  requireAuth: () => {},
  requireRole: () => () => {},
}));
vi.mock("../env", () => ({ env: {} }));
vi.mock("../lib/prisma", () => ({ default: db }));
vi.mock("../lib/supabase", () => ({ supabaseAdmin: {} }));
vi.mock("../lib/email", () => ({}));
vi.mock("../lib/openai/parser", () => ({}));
vi.mock("../middleware/requireActivePlan", () => ({
  requireActivePlan: () => {},
}));
vi.mock("../utils/get-agency", () => ({
  getAgencyContext: async () => ({ agencyId: "a1", userId: "u1" }),
}));
vi.mock("../lib/reconciliation/engine", () => ({
  runReconciliation: vi.fn().mockResolvedValue({ created: 0 }),
}));
vi.mock("../utils/background", () => ({ runBackground: vi.fn() }));

import statements from "./statements";

function handlerFor(method: string, path: string) {
  const layer = (statements as any).stack.find(
    (l: any) => l.route?.path === path && l.route.methods[method],
  );
  const stack = layer.route.stack;
  return stack[stack.length - 1].handle;
}

async function call(
  method: string,
  path: string,
  { params = {}, body = {}, query = {}, file }: any = {},
) {
  const res: any = { statusCode: 200, body: undefined };
  res.status = vi.fn((c: number) => ((res.statusCode = c), res));
  res.json = vi.fn((b: unknown) => ((res.body = b), res));
  await handlerFor(method, path)({ params, body, query, file, user: {} }, res);
  return res;
}

const row = (over: Record<string, unknown> = {}) => ({
  id: "r1",
  rowIndex: 0,
  matchedPolicyId: "p1",
  carrierId: null,
  parsedCommission: 100,
  parsedPremium: 1000,
  parsedPaymentType: "RENEWAL",
  parsedPolicyNumber: "PN1",
  parsedInsuredName: "Jane",
  parsedProductType: "Auto",
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  db.statement.findFirst.mockResolvedValue({
    id: "s1",
    agencyId: "a1",
    carrierId: null,
    parseStatus: "NEEDS_REVIEW",
    statementPeriod: "2026-09",
  });
  db.statementRow.findMany.mockResolvedValue([row()]);
  db.statementRow.count.mockResolvedValue(0);
  db.policy.findMany.mockResolvedValue([
    { id: "p1", carrierId: "c1", producerId: null },
  ]);
  db.carrier.findMany.mockImplementation(async ({ where }: any) =>
    where.id.in.filter((id: string) => id.startsWith("c")).map((id: string) => ({ id })),
  );
  db.splitRule.findMany.mockResolvedValue([]);
  db.$transaction.mockImplementation(async (fn: any) => fn(tx));
  tx.statement.updateMany.mockResolvedValue({ count: 1 });
  tx.commissionTransaction.createMany.mockResolvedValue({ count: 1 });
  tx.statementRow.update.mockResolvedValue({});
  tx.$executeRaw.mockResolvedValue(1);
  tx.statementRow.updateMany.mockResolvedValue({ count: 1 });
});

// ─── Confirm ────────────────────────────────────────────────────────────────

describe("POST /:id/confirm", () => {
  it.each(["PENDING", "PROCESSING", "FAILED", "CONFIRMED"])(
    "returns 409 for status %s without posting",
    async (parseStatus) => {
      db.statement.findFirst.mockResolvedValueOnce({
        id: "s1",
        carrierId: "c1",
        parseStatus,
      });
      const res = await call("post", "/:id/confirm", { params: { id: "s1" } });
      expect(res.statusCode).toBe(409);
      expect(res.body.error).toEqual(expect.any(String));
      expect(db.$transaction).not.toHaveBeenCalled();
    },
  );

  it("returns 409 and posts nothing when the atomic claim loses (2nd concurrent confirm)", async () => {
    tx.statement.updateMany.mockResolvedValue({ count: 0 });
    const res = await call("post", "/:id/confirm", { params: { id: "s1" } });
    expect(res.statusCode).toBe(409);
    expect(res.body).toEqual({ error: "Statement already confirmed" });
    expect(tx.commissionTransaction.createMany).not.toHaveBeenCalled();
    expect(tx.statementRow.updateMany).not.toHaveBeenCalled();
    expect(db.commissionTransaction.createMany).not.toHaveBeenCalled();
  });

  it("claims first, then posts everything inside the same transaction", async () => {
    const res = await call("post", "/:id/confirm", { params: { id: "s1" } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({ transactionsCreated: 1, totalAmount: 100 });
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(db.$transaction.mock.calls[0][1]).toMatchObject({
      timeout: expect.any(Number),
    });
    expect(tx.statement.updateMany).toHaveBeenCalledWith({
      where: { id: "s1", agencyId: "a1", parseStatus: "NEEDS_REVIEW" },
      data: { parseStatus: "CONFIRMED", confirmedRows: 1, skippedRows: 0 },
    });
    const claimOrder = tx.statement.updateMany.mock.invocationCallOrder[0];
    expect(claimOrder).toBeLessThan(
      tx.commissionTransaction.createMany.mock.invocationCallOrder[0],
    );
    expect(claimOrder).toBeLessThan(
      tx.statementRow.updateMany.mock.invocationCallOrder[0],
    );
    // nothing posted outside the transaction
    expect(db.commissionTransaction.createMany).not.toHaveBeenCalled();
    expect(db.statement.update).not.toHaveBeenCalled();
  });

  it("links and confirms exactly the posted snapshot rows in one bulk write", async () => {
    db.statementRow.findMany.mockResolvedValue([
      row({ id: "r1" }),
      row({ id: "r2", rowIndex: 1 }),
      row({ id: "r3", rowIndex: 2, reviewStatus: "SKIPPED" }),
    ]);
    const res = await call("post", "/:id/confirm", { params: { id: "s1" } });
    expect(res.statusCode).toBe(200);
    // snapshot read once, no separate live skipped count
    expect(db.statementRow.findMany.mock.calls[0][0].where).toEqual({
      statementId: "s1",
    });
    expect(db.statementRow.count).not.toHaveBeenCalled();
    expect(tx.statement.updateMany.mock.calls[0][0].data).toMatchObject({
      confirmedRows: 2,
      skippedRows: 1,
    });
    const txIds = tx.commissionTransaction.createMany.mock.calls[0][0].data.map(
      (t: any) => t.id,
    );
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    expect(tx.$executeRaw.mock.calls[0].slice(1)).toEqual([
      ["r1", "r2"],
      txIds,
      "s1",
    ]);
    expect(tx.statementRow.update).not.toHaveBeenCalled();
    expect(tx.statementRow.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["r1", "r2"] }, statementId: "s1" },
      data: { reviewStatus: "CONFIRMED" },
    });
  });

  it("returns 500 and stops writing when createMany fails after the claim", async () => {
    tx.commissionTransaction.createMany.mockRejectedValue(new Error("boom"));
    const { runReconciliation } = await import("../lib/reconciliation/engine");
    const res = await call("post", "/:id/confirm", { params: { id: "s1" } });
    expect(res.statusCode).toBe(500);
    expect(tx.statement.updateMany).toHaveBeenCalledTimes(1);
    expect(tx.$executeRaw).not.toHaveBeenCalled();
    expect(tx.statementRow.updateMany).not.toHaveBeenCalled();
    expect(runReconciliation).not.toHaveBeenCalled();
  });

  it("scopes the matched-policy lookup to the agency", async () => {
    await call("post", "/:id/confirm", { params: { id: "s1" } });
    expect(db.policy.findMany.mock.calls[0][0].where).toEqual({
      id: { in: ["p1"] },
      agencyId: "a1",
    });
  });

  it("rejects a row matched to a policy outside the agency", async () => {
    db.policy.findMany.mockResolvedValue([]); // foreign → not found when scoped
    const res = await call("post", "/:id/confirm", { params: { id: "s1" } });
    expect(res.statusCode).toBe(400);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("returns 400 for a foreign body carrierId", async () => {
    const res = await call("post", "/:id/confirm", {
      params: { id: "s1" },
      body: { carrierId: "xForeign" },
    });
    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: "Invalid carrierId" });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("returns 400 for a non-string body carrierId (validateRequest does not type-check it)", async () => {
    const res = await call("post", "/:id/confirm", {
      params: { id: "s1" },
      body: { carrierId: { not: "x" } },
    });
    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: "Invalid carrierId" });
    expect(db.carrier.findMany).not.toHaveBeenCalled();
  });

  it("returns 400 when a stored row carrier is foreign", async () => {
    db.statementRow.findMany.mockResolvedValue([
      row({ matchedPolicyId: null, carrierId: "xForeign" }),
    ]);
    const res = await call("post", "/:id/confirm", { params: { id: "s1" } });
    expect(res.statusCode).toBe(400);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("applies a valid body carrierId inside the claim and uses it for rows", async () => {
    db.statementRow.findMany.mockResolvedValue([
      row({ matchedPolicyId: null, carrierId: null }),
    ]);
    const res = await call("post", "/:id/confirm", {
      params: { id: "s1" },
      body: { carrierId: "c9" },
    });
    expect(res.statusCode).toBe(200);
    expect(tx.statement.updateMany.mock.calls[0][0].data.carrierId).toBe("c9");
    expect(
      tx.commissionTransaction.createMany.mock.calls[0][0].data[0].carrierId,
    ).toBe("c9");
    expect(db.statement.update).not.toHaveBeenCalled();
  });
});

// ─── Row edits ──────────────────────────────────────────────────────────────

describe("PATCH /:id/rows/:rowId", () => {
  beforeEach(() => {
    db.statementRow.findFirst.mockResolvedValue(row());
    db.statementRow.update.mockResolvedValue(row());
  });

  it("rejects a foreign matchedPolicyId", async () => {
    db.policy.findMany.mockResolvedValue([]);
    const res = await call("patch", "/:id/rows/:rowId", {
      params: { id: "s1", rowId: "r1" },
      body: { matchedPolicyId: "pForeign" },
    });
    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: "Invalid matchedPolicyId" });
    expect(db.statementRow.update).not.toHaveBeenCalled();
  });

  it("rejects a foreign carrierId", async () => {
    const res = await call("patch", "/:id/rows/:rowId", {
      params: { id: "s1", rowId: "r1" },
      body: { carrierId: "xForeign" },
    });
    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: "Invalid carrierId" });
  });

  it("still allows clearing with null", async () => {
    const res = await call("patch", "/:id/rows/:rowId", {
      params: { id: "s1", rowId: "r1" },
      body: { matchedPolicyId: null, carrierId: null },
    });
    expect(res.statusCode).toBe(200);
    expect(db.statementRow.update.mock.calls[0][0].data).toEqual({
      matchedPolicyId: null,
      carrierId: null,
    });
  });
});

describe("PATCH /:id/rows-batch", () => {
  it("rejects a foreign matchedPolicyId", async () => {
    db.policy.findMany.mockResolvedValue([]);
    const res = await call("patch", "/:id/rows-batch", {
      params: { id: "s1" },
      body: { rowIds: ["r1", "r2"], data: { matchedPolicyId: "pForeign" } },
    });
    expect(res.statusCode).toBe(400);
    expect(db.statementRow.updateMany).not.toHaveBeenCalled();
  });

  it("accepts an own carrierId", async () => {
    const res = await call("patch", "/:id/rows-batch", {
      params: { id: "s1" },
      body: { rowIds: ["r1"], data: { carrierId: "c1" } },
    });
    expect(res.statusCode).toBe(200);
    expect(db.statementRow.updateMany).toHaveBeenCalled();
  });
});

// ─── Rows GET / upload ──────────────────────────────────────────────────────

describe("GET /:id/rows", () => {
  it("scopes the matched-policy enrichment lookup to the agency", async () => {
    db.statementRow.findMany.mockResolvedValue([row()]);
    await call("get", "/:id/rows", { params: { id: "s1" } });
    expect(db.policy.findMany.mock.calls[0][0].where).toEqual({
      id: { in: ["p1"] },
      agencyId: "a1",
    });
  });
});

describe("POST /upload", () => {
  it("rejects a foreign carrierId before creating the statement", async () => {
    const res = await call("post", "/upload", {
      body: { carrierId: "xForeign" },
      file: {
        originalname: "s.csv",
        mimetype: "text/csv",
        size: 10,
        buffer: Buffer.from("a,b,c\n1,2,3"),
      },
    });
    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: "Invalid carrierId" });
    expect(db.statement.create).not.toHaveBeenCalled();
  });
});
