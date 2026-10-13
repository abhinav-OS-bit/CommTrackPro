import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Prisma } from "@prisma/client";

const db = vi.hoisted(() => ({
  commissionTransaction: { findMany: vi.fn() },
  policy: { findMany: vi.fn() },
  missingPayment: { findMany: vi.fn(), createManyAndReturn: vi.fn(), update: vi.fn() },
  user: { findMany: vi.fn() },
  $transaction: vi.fn(),
}));

vi.mock("../prisma", () => ({ default: db, prisma: db }));
vi.mock("../email", () => ({ sendMissingPaymentDetected: vi.fn() }));

import { sendMissingPaymentDetected } from "../email";

import {
  calculateExpectedCommission,
  periodEndDate,
  runReconciliation,
} from "./engine";

const policy = (over: any = {}, schedules: any[] = []) => ({
  annualPremium: 1200,
  productType: "AUTO",
  effectiveDate: new Date(Date.UTC(2026, 5, 1)),
  carrier: { schedules },
  ...over,
});

describe("calculateExpectedCommission", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.UTC(2026, 5, 15)));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns null when the carrier has no schedules", () => {
    expect(calculateExpectedCommission(policy())).toBeNull();
  });

  it("returns null when annual premium is not positive", () => {
    const s = [{ productType: "AUTO", policyYear: 1, rateType: "PERCENTAGE", rateValue: 10 }];
    expect(calculateExpectedCommission(policy({ annualPremium: 0 }, s))).toBeNull();
  });

  it("computes monthly PERCENTAGE commission", () => {
    const s = [{ productType: "AUTO", policyYear: 1, rateType: "PERCENTAGE", rateValue: 10 }];
    expect(calculateExpectedCommission(policy({}, s))!.toNumber()).toBe(10);
  });

  it("returns the FLAT rate value", () => {
    const s = [{ productType: "AUTO", policyYear: 1, rateType: "FLAT", rateValue: 15 }];
    expect(calculateExpectedCommission(policy({}, s))!.toNumber()).toBe(15);
  });

  it("falls back to any product type for the policy year", () => {
    const s = [{ productType: "HOME", policyYear: 1, rateType: "FLAT", rateValue: 7 }];
    expect(calculateExpectedCommission(policy({}, s))!.toNumber()).toBe(7);
  });

  it("returns null when no schedule matches the policy year", () => {
    const s = [{ productType: "AUTO", policyYear: 2, rateType: "FLAT", rateValue: 7 }];
    expect(calculateExpectedCommission(policy({}, s))).toBeNull();
  });
});

// ─── Rounding & historical policy year ─────────────────────────────────────

describe("calculateExpectedCommission (rounding & asOf)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.UTC(2026, 9, 14)));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("rounds PERCENTAGE commission to 2 dp (ROUND_HALF_UP)", () => {
    // 1000 / 12 × 10% = 8.3333…
    const s = [{ productType: "AUTO", policyYear: 1, rateType: "PERCENTAGE", rateValue: 10 }];
    const p = policy({ annualPremium: 1000, effectiveDate: new Date(Date.UTC(2026, 5, 1)) }, s);
    expect(calculateExpectedCommission(p)!.toString()).toBe("8.33");
  });

  it("rounds half up at the third decimal", () => {
    // 1203 / 12 × 5% = 5.0125 → 5.01; 1206 / 12 × 5% = 5.025 → 5.03
    const s = [{ productType: "AUTO", policyYear: 1, rateType: "PERCENTAGE", rateValue: 5 }];
    const eff = new Date(Date.UTC(2026, 5, 1));
    expect(calculateExpectedCommission(policy({ annualPremium: 1203, effectiveDate: eff }, s))!.toString()).toBe("5.01");
    expect(calculateExpectedCommission(policy({ annualPremium: 1206, effectiveDate: eff }, s))!.toString()).toBe("5.03");
  });

  it("uses the policy year as of the given date, not today", () => {
    // Effective 2025-03-01: today (2026-10) is year 2, but period 2026-01 is year 1
    const s = [
      { productType: "AUTO", policyYear: 1, rateType: "FLAT", rateValue: 50 },
      { productType: "AUTO", policyYear: 2, rateType: "FLAT", rateValue: 5 },
    ];
    const p = policy({ effectiveDate: new Date(Date.UTC(2025, 2, 1)) }, s);
    expect(calculateExpectedCommission(p)!.toNumber()).toBe(5);
    expect(calculateExpectedCommission(p, periodEndDate("2026-01")!)!.toNumber()).toBe(50);
    expect(calculateExpectedCommission(p, periodEndDate("2026-03")!)!.toNumber()).toBe(5);
  });
});

describe("periodEndDate", () => {
  it("returns the last instant of the period month", () => {
    const d = periodEndDate("2026-01")!;
    expect(d.toISOString()).toBe("2026-01-31T23:59:59.999Z");
  });

  it("handles February in leap and non-leap years", () => {
    expect(periodEndDate("2028-02")!.toISOString()).toBe("2028-02-29T23:59:59.999Z");
    expect(periodEndDate("2026-02")!.toISOString()).toBe("2026-02-28T23:59:59.999Z");
  });

  it("handles December rollover", () => {
    expect(periodEndDate("2026-12")!.toISOString()).toBe("2026-12-31T23:59:59.999Z");
  });

  it("returns null for malformed periods", () => {
    expect(periodEndDate("2026-13")).toBeNull();
    expect(periodEndDate("2026-1")).toBeNull();
    expect(periodEndDate("garbage")).toBeNull();
  });
});

// ─── runReconciliation (mocked prisma) ─────────────────────────────────────

const flat = (rateValue: number, policyYear = 1) => ({
  productType: "AUTO",
  policyYear,
  rateType: "FLAT",
  rateValue,
});

// createManyAndReturn mock: echoes back the rows Postgres would return
const returned = (data: any[]) =>
  data.map((d: any) => ({ id: `mp-${d.policyId}`, policyId: d.policyId, expectedAmount: d.expectedAmount }));

const dbPolicy = (id: string, over: any = {}, schedules: any[] = [flat(100)]) => ({
  id,
  policyNumber: `PN-${id}`,
  insuredName: `Insured ${id}`,
  annualPremium: new Prisma.Decimal(1200),
  productType: "AUTO",
  effectiveDate: new Date(Date.UTC(2025, 5, 1)),
  carrier: { name: "Carrier", schedules },
  ...over,
});

describe("runReconciliation", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.UTC(2026, 9, 14)));
    vi.clearAllMocks();
    db.commissionTransaction.findMany.mockResolvedValue([]);
    db.policy.findMany.mockResolvedValue([]);
    db.missingPayment.findMany.mockResolvedValue([]);
    db.missingPayment.createManyAndReturn.mockImplementation(async ({ data }: any) => returned(data));
    db.missingPayment.update.mockImplementation((args: any) => args);
    db.user.findMany.mockResolvedValue([]);
    db.$transaction.mockResolvedValue([]);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("does not update an unchanged record on re-run (rounded compare)", async () => {
    // 1000 / 12 × 10% = 8.333… → stored as 8.33 in Decimal(10,2)
    const p = dbPolicy("p1", { annualPremium: new Prisma.Decimal(1000), effectiveDate: new Date(Date.UTC(2025, 0, 1)) }, [
      { productType: "AUTO", policyYear: 2, rateType: "PERCENTAGE", rateValue: 10 },
    ]);
    db.policy.findMany.mockResolvedValue([p]);
    db.missingPayment.findMany.mockResolvedValue([
      {
        id: "mp1",
        policyId: "p1",
        expectedAmount: new Prisma.Decimal("8.33"),
        actualAmount: new Prisma.Decimal(0),
        variance: new Prisma.Decimal("8.33"),
        reason: "NO_PAYMENT_RECEIVED",
        status: "OPEN",
      },
    ]);
    const res = await runReconciliation("a1", "c1", "2026-01");
    expect(res).toEqual({ created: 0, updated: 0 });
    expect(db.missingPayment.update).not.toHaveBeenCalled();
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("creates records with expected amounts rounded to 2 dp", async () => {
    // Policy year 2 in Jan 2026 (effective Jan 2025) → 10% schedule
    const p = dbPolicy("p1", { annualPremium: new Prisma.Decimal(1000), effectiveDate: new Date(Date.UTC(2025, 0, 1)) }, [
      { productType: "AUTO", policyYear: 2, rateType: "PERCENTAGE", rateValue: 10 },
    ]);
    db.policy.findMany.mockResolvedValue([p]);
    await runReconciliation("a1", "c1", "2026-01");
    const { data } = db.missingPayment.createManyAndReturn.mock.calls[0][0];
    expect(data[0].expectedAmount.toString()).toBe("8.33");
    expect(data[0].variance.toString()).toBe("8.33");
  });

  it("tolerates duplicates and reports the true created count", async () => {
    db.policy.findMany.mockResolvedValue([dbPolicy("p1"), dbPolicy("p2"), dbPolicy("p3")]);
    // Simulate a concurrent run having already inserted one row (p2 skipped)
    db.missingPayment.createManyAndReturn.mockImplementation(async ({ data }: any) =>
      returned(data.filter((d: any) => d.policyId !== "p2")),
    );
    const res = await runReconciliation("a1", "c1", "2026-01");
    expect(db.missingPayment.createManyAndReturn).toHaveBeenCalledTimes(1);
    const args = db.missingPayment.createManyAndReturn.mock.calls[0][0];
    expect(args.skipDuplicates).toBe(true);
    expect(args.data).toHaveLength(3);
    expect(res.created).toBe(2);
  });

  it("reports all creates when no duplicates are skipped", async () => {
    db.policy.findMany.mockResolvedValue([dbPolicy("p1"), dbPolicy("p2")]);
    const res = await runReconciliation("a1", "c1", "2026-01");
    expect(res).toEqual({ created: 2, updated: 0 });
  });

  it("uses the policy year as of the statement period, not today", async () => {
    // Effective 2025-03-01: anniversary (2026-03) falls between period 2026-01 and today
    const p = dbPolicy("p1", { effectiveDate: new Date(Date.UTC(2025, 2, 1)) }, [flat(50, 1), flat(5, 2)]);
    db.policy.findMany.mockResolvedValue([p]);
    await runReconciliation("a1", "c1", "2026-01");
    const { data } = db.missingPayment.createManyAndReturn.mock.calls[0][0];
    expect(data[0].expectedAmount.toNumber()).toBe(50);
  });

  it("switches policy year exactly at the anniversary month", async () => {
    const p = dbPolicy("p1", { effectiveDate: new Date(Date.UTC(2025, 1, 1)) }, [flat(50, 1), flat(5, 2)]);
    db.policy.findMany.mockResolvedValue([p]);
    await runReconciliation("a1", "c1", "2026-01");
    await runReconciliation("a1", "c1", "2026-02");
    expect(db.missingPayment.createManyAndReturn.mock.calls[0][0].data[0].expectedAmount.toNumber()).toBe(50);
    expect(db.missingPayment.createManyAndReturn.mock.calls[1][0].data[0].expectedAmount.toNumber()).toBe(5);
  });

  it("skips policies whose effective date is after the period end", async () => {
    db.policy.findMany.mockResolvedValue([
      dbPolicy("feb1", { effectiveDate: new Date(Date.UTC(2026, 1, 1)) }),
      dbPolicy("jan31", { effectiveDate: new Date(Date.UTC(2026, 0, 31, 12)) }),
    ]);
    const res = await runReconciliation("a1", "c1", "2026-01");
    const { data } = db.missingPayment.createManyAndReturn.mock.calls[0][0];
    expect(data.map((d: any) => d.policyId)).toEqual(["jan31"]);
    expect(res.created).toBe(1);
  });

  it("includes a policy effective Feb 29 in a leap-year February period", async () => {
    db.policy.findMany.mockResolvedValue([
      dbPolicy("leap", { effectiveDate: new Date(Date.UTC(2028, 1, 29)) }),
      dbPolicy("mar1", { effectiveDate: new Date(Date.UTC(2028, 2, 1)) }),
    ]);
    await runReconciliation("a1", "c1", "2028-02");
    const { data } = db.missingPayment.createManyAndReturn.mock.calls[0][0];
    expect(data.map((d: any) => d.policyId)).toEqual(["leap"]);
  });

  // ─── UTC-stored effective dates (policies.ts: new Date("YYYY-MM-DD")) ───

  it("skips a policy effective on the 1st of the month after the period", async () => {
    db.policy.findMany.mockResolvedValue([
      dbPolicy("mar1", { effectiveDate: new Date("2026-03-01") }),
      dbPolicy("feb28", { effectiveDate: new Date("2026-02-28") }),
    ]);
    await runReconciliation("a1", "c1", "2026-02");
    const { data } = db.missingPayment.createManyAndReturn.mock.calls[0][0];
    expect(data.map((d: any) => d.policyId)).toEqual(["feb28"]);
  });

  it("switches policy year in the anniversary month for ISO dates", async () => {
    const p = dbPolicy("p1", { effectiveDate: new Date("2025-03-01") }, [flat(50, 1), flat(5, 2)]);
    db.policy.findMany.mockResolvedValue([p]);
    await runReconciliation("a1", "c1", "2026-02");
    await runReconciliation("a1", "c1", "2026-03");
    expect(db.missingPayment.createManyAndReturn.mock.calls[0][0].data[0].expectedAmount.toNumber()).toBe(50);
    expect(db.missingPayment.createManyAndReturn.mock.calls[1][0].data[0].expectedAmount.toNumber()).toBe(5);
  });

  // ─── Logging & email gate ───

  it("warns once and falls back to today for a malformed period", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    db.policy.findMany.mockResolvedValue([dbPolicy("p1"), dbPolicy("p2")]);
    await runReconciliation("a1", "c1", "garbage");
    const malformed = warn.mock.calls.filter((c) => String(c[0]).includes("Malformed statementPeriod"));
    expect(malformed).toHaveLength(1);
    expect(String(malformed[0][0]).startsWith("⚠️ [Reconciliation]")).toBe(true);
    warn.mockRestore();
  });

  it("emails only the rows actually created when some were duplicates", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(sendMissingPaymentDetected).mockResolvedValue(undefined as any);
    db.user.findMany.mockResolvedValue([{ email: "admin@x.test", notificationPrefs: null }]);
    db.policy.findMany.mockResolvedValue([dbPolicy("p1"), dbPolicy("p2"), dbPolicy("p3")]);
    // A concurrent run already inserted p2 → only p1 and p3 come back
    db.missingPayment.createManyAndReturn.mockImplementation(async ({ data }: any) =>
      returned(data.filter((d: any) => d.policyId !== "p2")),
    );
    const res = await runReconciliation("a1", "c1", "2026-01");
    expect(res.created).toBe(2);
    const emailed = vi.mocked(sendMissingPaymentDetected).mock.calls.map((c: any) => c[1].policyNumber);
    expect(emailed.sort()).toEqual(["PN-p1", "PN-p3"]);
    const dup = warn.mock.calls.filter((c) => String(c[0]).includes("1 duplicate(s) skipped"));
    expect(dup).toHaveLength(1);
    expect(String(dup[0][0]).startsWith("⚠️ [Reconciliation]")).toBe(true);
    warn.mockRestore();
  });

  it("sends no email when every row was a duplicate", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(sendMissingPaymentDetected).mockResolvedValue(undefined as any);
    db.user.findMany.mockResolvedValue([{ email: "admin@x.test", notificationPrefs: null }]);
    db.policy.findMany.mockResolvedValue([dbPolicy("p1"), dbPolicy("p2")]);
    db.missingPayment.createManyAndReturn.mockResolvedValue([]);
    const res = await runReconciliation("a1", "c1", "2026-01");
    expect(res.created).toBe(0);
    expect(sendMissingPaymentDetected).not.toHaveBeenCalled();
    expect(warn.mock.calls.some((c) => String(c[0]).includes("2 duplicate(s) skipped"))).toBe(true);
    warn.mockRestore();
  });

  it("emails admins for every row when all are created", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(sendMissingPaymentDetected).mockResolvedValue(undefined as any);
    db.user.findMany.mockResolvedValue([{ email: "admin@x.test", notificationPrefs: null }]);
    db.policy.findMany.mockResolvedValue([dbPolicy("p1"), dbPolicy("p2")]);
    const res = await runReconciliation("a1", "c1", "2026-01");
    expect(res).toEqual({ created: 2, updated: 0 });
    expect(sendMissingPaymentDetected).toHaveBeenCalledTimes(2);
    expect(sendMissingPaymentDetected).toHaveBeenCalledWith(
      "admin@x.test",
      expect.objectContaining({ policyNumber: "PN-p1", insuredName: "Insured p1", carrierName: "Carrier" }),
    );
    const { expectedAmount } = vi.mocked(sendMissingPaymentDetected).mock.calls[0][1] as any;
    expect(expectedAmount).toBe(100);
    expect(warn.mock.calls.some((c) => String(c[0]).includes("duplicate(s) skipped"))).toBe(false);
    warn.mockRestore();
  });

  it("selects only the scalar fields the email needs from createManyAndReturn", async () => {
    db.policy.findMany.mockResolvedValue([dbPolicy("p1")]);
    await runReconciliation("a1", "c1", "2026-01");
    const args = db.missingPayment.createManyAndReturn.mock.calls[0][0];
    expect(args.skipDuplicates).toBe(true);
    expect(args.select).toEqual({ policyId: true, expectedAmount: true });
  });
});
