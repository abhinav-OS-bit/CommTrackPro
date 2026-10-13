import { beforeEach, describe, expect, it, vi } from "vitest";

// BUG-011 / CT-036: validateRequest parses { body, query, params }, so every
// schema passed to it must be wrapped that way. These tests run the real
// validateRequest middleware + handler (auth/plan guards stubbed, Prisma mocked)
// with the payloads the frontend actually sends.

const { db } = vi.hoisted(() => ({
  db: {
    statement: { findFirst: vi.fn() },
    statementRow: { findFirst: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    policy: { findMany: vi.fn() },
    carrier: { findMany: vi.fn() },
    producer: { findFirst: vi.fn() },
    commissionTransaction: { findFirst: vi.fn(), updateMany: vi.fn() },
  },
}));

vi.mock("../middleware/auth", () => ({
  requireAuth: (_req: unknown, _res: unknown, next: () => void) => next(),
  requireRole: () => (_req: unknown, _res: unknown, next: () => void) => next(),
  invalidateUserCache: () => {},
}));
vi.mock("../middleware/requireActivePlan", () => ({
  requireActivePlan: (_req: unknown, _res: unknown, next: () => void) => next(),
}));
vi.mock("../middleware/rateLimiter", () => ({
  strictApiRateLimiter: (_req: unknown, _res: unknown, next: () => void) =>
    next(),
}));
vi.mock("../env", () => ({ env: {} }));
vi.mock("../lib/prisma", () => ({ default: db }));
vi.mock("../lib/supabase", () => ({ supabaseAdmin: {} }));
vi.mock("../lib/email", () => ({}));
vi.mock("../lib/openai/parser", () => ({}));
vi.mock("../lib/pdf-generator/producer-statement", () => ({}));
vi.mock("../utils/plan-limits", () => ({ PLAN_LIMITS: {} }));
vi.mock("../utils/get-agency", () => ({
  getAgencyContext: async () => ({ agencyId: "a1", userId: "u1" }),
}));
vi.mock("../lib/reconciliation/engine", () => ({ runReconciliation: vi.fn() }));
vi.mock("../lib/reconciliation/splits", () => ({
  calculateSplit: vi.fn().mockResolvedValue({ producerAmount: 0, agencyNet: 0 }),
  calculateSplitSync: vi.fn(),
}));
vi.mock("../utils/background", () => ({ runBackground: vi.fn() }));
vi.mock("@lemonsqueezy/lemonsqueezy.js", () => ({
  lemonSqueezySetup: () => {},
}));

import apiRouter from "./index";
import statements from "./statements";
import transactions from "./transactions";
import { assertRequestSchemaShape } from "../middleware/validate";

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function run(
  router: any,
  method: string,
  path: string,
  { params = {}, body = {}, query = {} }: any = {},
) {
  const layer = router.stack.find(
    (l: any) => l.route?.path === path && l.route.methods[method],
  );
  if (!layer) throw new Error(`route not found: ${method} ${path}`);
  const req: any = { params, body, query, user: {} };
  const res: any = { statusCode: 200, body: undefined };
  res.status = vi.fn((c: number) => ((res.statusCode = c), res));
  res.json = vi.fn((b: unknown) => ((res.body = b), res));
  for (const { handle } of layer.route.stack) {
    let proceed = false;
    await handle(req, res, (err?: unknown) => {
      if (err) throw err;
      proceed = true;
    });
    if (!proceed) break;
  }
  return res;
}

function expectValidationFailed(res: any, path: string) {
  expect(res.statusCode).toBe(400);
  expect(res.body).toEqual({
    error: "Validation failed",
    issues: expect.arrayContaining([
      expect.objectContaining({ path, message: expect.any(String) }),
    ]),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  db.statement.findFirst.mockResolvedValue({
    id: "s1",
    agencyId: "a1",
    carrierId: "c1",
    parseStatus: "NEEDS_REVIEW",
    statementPeriod: null,
  });
  db.statementRow.findFirst.mockResolvedValue({ id: "r1", statementId: "s1" });
  db.statementRow.update.mockResolvedValue({ id: "r1" });
  db.statementRow.updateMany.mockResolvedValue({ count: 2 });
  db.policy.findMany.mockImplementation(async ({ where }: any) =>
    where.id.in.map((id: string) => ({ id })),
  );
  db.carrier.findMany.mockImplementation(async ({ where }: any) =>
    where.id.in.map((id: string) => ({ id })),
  );
  db.producer.findFirst.mockResolvedValue({ id: "p1" });
  db.commissionTransaction.findFirst.mockResolvedValue({
    id: "t1",
    carrierId: "c1",
    policyId: null,
    producerId: null,
    agencyCommission: 100,
  });
  db.commissionTransaction.updateMany.mockResolvedValue({ count: 1 });
});

// ─── PATCH /api/statements/:id/rows-batch ────────────────────────────────────

describe("PATCH /statements/:id/rows-batch validation", () => {
  const params = { id: "s1" };

  it("accepts the ReviewTable skip-all payload and updates rows", async () => {
    const res = await run(statements, "patch", "/:id/rows-batch", {
      params,
      body: { rowIds: ["r1", "r2"], data: { reviewStatus: "SKIPPED" } },
    });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ success: true, count: 2 });
    expect(db.statementRow.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["r1", "r2"] }, statementId: "s1" },
      data: { reviewStatus: "SKIPPED" },
    });
  });

  it("normalizes empty carrierId/matchedPolicyId to null like the single-row PATCH", async () => {
    const res = await run(statements, "patch", "/:id/rows-batch", {
      params,
      body: { rowIds: ["r1", "r2"], data: { carrierId: "", matchedPolicyId: "" } },
    });
    expect(res.statusCode).toBe(200);
    expect(db.statementRow.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["r1", "r2"] }, statementId: "s1" },
      data: { carrierId: null, matchedPolicyId: null },
    });
  });

  it.each([
    ["missing rowIds", { data: { reviewStatus: "SKIPPED" } }, "body.rowIds"],
    ["empty rowIds", { rowIds: [], data: {} }, "body.rowIds"],
    ["non-string rowIds", { rowIds: [1], data: {} }, "body.rowIds.0"],
    ["missing data", { rowIds: ["r1"] }, "body.data"],
    [
      "bad reviewStatus",
      { rowIds: ["r1"], data: { reviewStatus: "DONE" } },
      "body.data.reviewStatus",
    ],
  ])("rejects %s with 400", async (_name, body, path) => {
    const res = await run(statements, "patch", "/:id/rows-batch", {
      params,
      body,
    });
    expectValidationFailed(res, path);
    expect(db.statementRow.updateMany).not.toHaveBeenCalled();
  });
});

// ─── PATCH /api/statements/:id/rows/:rowId ───────────────────────────────────

describe("PATCH /statements/:id/rows/:rowId validation", () => {
  const params = { id: "s1", rowId: "r1" };

  // Every shape ReviewTable sends (handleCellBlur / skip toggle / carrier select)
  it.each([
    [{ parsedPolicyNumber: "PN-9" }],
    [{ parsedInsuredName: "" }],
    [{ parsedProductType: "Auto" }],
    [{ parsedPremium: 1200.5 }],
    [{ parsedPremium: null }],
    [{ parsedCommission: 0 }],
    [{ parsedCommission: null }],
    [{ parsedPaymentType: "RENEWAL" }],
    [{ parsedPaymentType: null }],
    [{ reviewStatus: "SKIPPED" }],
    [{ reviewStatus: "PENDING" }],
    [{ carrierId: "c2" }],
    [{ carrierId: null }],
    [{ matchedPolicyId: null }],
  ])("accepts %j and reaches the handler", async (body) => {
    const res = await run(statements, "patch", "/:id/rows/:rowId", {
      params,
      body,
    });
    expect(res.statusCode).toBe(200);
    expect(db.statementRow.update).toHaveBeenCalledTimes(1);
  });

  it.each([
    [{ parsedPremium: "abc" }, "body.parsedPremium"],
    [{ parsedCommission: "10" }, "body.parsedCommission"],
    [{ parsedPolicyNumber: 5 }, "body.parsedPolicyNumber"],
    [{ parsedPaymentType: "FOO" }, "body.parsedPaymentType"],
    [{ reviewStatus: "DONE" }, "body.reviewStatus"],
    [{ carrierId: 123 }, "body.carrierId"],
    [{ matchedPolicyId: ["p1"] }, "body.matchedPolicyId"],
  ])("rejects %j with 400", async (body, path) => {
    const res = await run(statements, "patch", "/:id/rows/:rowId", {
      params,
      body,
    });
    expectValidationFailed(res, path);
    expect(db.statementRow.update).not.toHaveBeenCalled();
  });
});

// ─── POST /api/statements/:id/confirm ────────────────────────────────────────

describe("POST /statements/:id/confirm validation", () => {
  const params = { id: "s1" };

  it.each([[{}], [undefined], [{ carrierId: "c1" }], [{ carrierId: null }]])(
    "accepts body %j and reaches the handler",
    async (body) => {
      await run(statements, "post", "/:id/confirm", { params, body });
      expect(db.statement.findFirst).toHaveBeenCalled();
    },
  );

  it("rejects a non-string carrierId with 400", async () => {
    const res = await run(statements, "post", "/:id/confirm", {
      params,
      body: { carrierId: 7 },
    });
    expectValidationFailed(res, "body.carrierId");
    expect(db.statement.findFirst).not.toHaveBeenCalled();
  });
});

// ─── PATCH /api/transactions/:id ─────────────────────────────────────────────

describe("PATCH /transactions/:id validation", () => {
  const params = { id: "t1" };

  it.each([
    [{ notes: "checked" }],
    [{ producerId: "p1" }],
    [{ producerId: null }],
    [{ notes: "x", producerId: "p1" }],
  ])("accepts %j and reaches the handler", async (body) => {
    const res = await run(transactions, "patch", "/:id", { params, body });
    expect(res.statusCode).toBe(200);
    expect(db.commissionTransaction.updateMany).toHaveBeenCalledTimes(1);
  });

  it.each([
    [{ notes: 5 }, "body.notes"],
    [{ producerId: 5 }, "body.producerId"],
  ])("rejects %j with 400", async (body, path) => {
    const res = await run(transactions, "patch", "/:id", { params, body });
    expectValidationFailed(res, path);
    expect(db.commissionTransaction.findFirst).not.toHaveBeenCalled();
  });
});

// ─── Schema shape guard (all routers) ────────────────────────────────────────

describe("validateRequest schema shape", () => {
  // Walks the aggregate /api router so every mounted router is loaded and checked
  function collectSchemas(router: any, prefix = "", out: [string, any][] = []) {
    for (const layer of router.stack) {
      if (layer.route) {
        for (const { handle } of layer.route.stack) {
          if (!handle.requestSchema) continue;
          const method = Object.keys(layer.route.methods)[0];
          out.push([`${method} ${prefix}${layer.route.path}`, handle.requestSchema]);
        }
      } else if (layer.handle?.stack) {
        collectSchemas(layer.handle, `${prefix}${layer.regexp?.source ?? ""}`, out);
      }
    }
    return out;
  }

  it("every validateRequest schema only has body/query/params keys", () => {
    const schemas = collectSchemas(apiRouter);
    // At least one per validateRequest( call site in backend/src/routes today
    expect(schemas.length).toBeGreaterThanOrEqual(15);
    for (const [where, schema] of schemas) {
      expect(() => assertRequestSchemaShape(schema), where).not.toThrow();
    }
  });

  it("assertRequestSchemaShape rejects an unwrapped schema", async () => {
    const { z } = await import("zod");
    expect(() => assertRequestSchemaShape(z.object({ rowIds: z.array(z.string()) }))).toThrow(
      /rowIds/,
    );
    expect(() => assertRequestSchemaShape(z.object({}))).toThrow();
    expect(() =>
      assertRequestSchemaShape(z.object({ body: z.object({ a: z.string() }) })),
    ).not.toThrow();
  });
});
