import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../prisma", () => ({ default: {}, prisma: {} }));
vi.mock("../email", () => ({ sendMissingPaymentDetected: vi.fn() }));

import { calculateExpectedCommission } from "./engine";

const policy = (over: any = {}, schedules: any[] = []) => ({
  annualPremium: 1200,
  productType: "AUTO",
  effectiveDate: new Date(2026, 5, 1),
  carrier: { schedules },
  ...over,
});

describe("calculateExpectedCommission", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 15));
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
