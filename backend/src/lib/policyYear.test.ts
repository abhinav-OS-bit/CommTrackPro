import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { calculatePolicyYear } from "./policyYear";

describe("calculatePolicyYear", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.UTC(2026, 5, 15)));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns 1 for a policy effective this month", () => {
    expect(calculatePolicyYear(new Date(Date.UTC(2026, 5, 1)))).toBe(1);
  });

  it("returns 1 for 11 months elapsed", () => {
    expect(calculatePolicyYear(new Date(Date.UTC(2025, 6, 1)))).toBe(1);
  });

  it("returns 2 at 12 months elapsed", () => {
    expect(calculatePolicyYear(new Date(Date.UTC(2025, 5, 1)))).toBe(2);
  });

  it("returns 3 at 24 months elapsed", () => {
    expect(calculatePolicyYear(new Date(Date.UTC(2024, 5, 1)))).toBe(3);
  });

  it("returns 1 for a future effective date", () => {
    expect(calculatePolicyYear(new Date(Date.UTC(2027, 0, 1)))).toBe(1);
  });

  it("uses an injected asOf date instead of now", () => {
    const eff = new Date(Date.UTC(2025, 2, 1));
    expect(calculatePolicyYear(eff, new Date(Date.UTC(2026, 0, 31)))).toBe(1);
    expect(calculatePolicyYear(eff, new Date(Date.UTC(2026, 1, 28)))).toBe(1);
    expect(calculatePolicyYear(eff, new Date(Date.UTC(2026, 2, 1)))).toBe(2);
  });

  it("treats a Jan 31 → Feb 1 boundary as a month change", () => {
    const eff = new Date(Date.UTC(2025, 1, 1));
    expect(calculatePolicyYear(eff, new Date(Date.UTC(2026, 0, 31, 23, 59, 59, 999)))).toBe(1);
    expect(calculatePolicyYear(eff, new Date(Date.UTC(2026, 1, 1)))).toBe(2);
  });

  it("reads UTC-midnight ISO dates by their UTC month (any server TZ)", () => {
    const eff = new Date("2025-03-01");
    expect(calculatePolicyYear(eff, new Date("2026-02-28T23:59:59.999Z"))).toBe(1);
    expect(calculatePolicyYear(eff, new Date("2026-03-01"))).toBe(2);
  });

  it("uses UTC for the default asOf (now)", () => {
    vi.setSystemTime(new Date("2026-03-01T00:00:00.000Z"));
    expect(calculatePolicyYear(new Date("2025-03-01"))).toBe(2);
  });
});
