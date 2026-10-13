import { describe, expect, it, vi } from "vitest";

vi.mock("../prisma", () => ({ default: {}, prisma: {} }));

import { Prisma } from "@prisma/client";
import { applyRule } from "./splits";

describe("applyRule", () => {
  it("gives the agency everything when there are no rules", () => {
    expect(applyRule([], 100)).toEqual({ producerAmount: 0, agencyNet: 100 });
  });

  it("applies a PERCENTAGE split", () => {
    const r = applyRule([{ splitType: "PERCENTAGE", splitValue: 40 }], 200);
    expect(r).toEqual({ producerAmount: 80, agencyNet: 120 });
  });

  it("applies a FLAT split", () => {
    const r = applyRule([{ splitType: "FLAT", splitValue: 25 }], 100);
    expect(r).toEqual({ producerAmount: 25, agencyNet: 75 });
  });

  it("caps the producer amount at the total commission", () => {
    const r = applyRule([{ splitType: "FLAT", splitValue: 500 }], 100);
    expect(r).toEqual({ producerAmount: 100, agencyNet: 0 });
  });

  it("uses only the first rule", () => {
    const r = applyRule(
      [
        { splitType: "PERCENTAGE", splitValue: 10 },
        { splitType: "PERCENTAGE", splitValue: 90 },
      ],
      100,
    );
    expect(r).toEqual({ producerAmount: 10, agencyNet: 90 });
  });

});

// ─── BUG-008 / CT-005: rounding + sign-aware splits ───

const pct = (v: number) => [{ splitType: "PERCENTAGE", splitValue: v }];
const flat = (v: number) => [{ splitType: "FLAT", splitValue: v }];

describe("applyRule rounding and signs (BUG-008)", () => {
  const cases: Array<[string, any[], number, number, number]> = [
    // name, rules, total, producer, agency
    ["0.01 @ 50% (no cent created)", pct(50), 0.01, 0.01, 0],
    ["0.03 @ 33.33%", pct(33.33), 0.03, 0.01, 0.02],
    ["100.00 @ 12.5%", pct(12.5), 100, 12.5, 87.5],
    ["zero total, percentage", pct(50), 0, 0, 0],
    ["zero total, flat", flat(25), 0, 0, 0],
    ["100% rate", pct(100), 33.33, 33.33, 0],
    ["0% rate", pct(0), 33.33, 0, 33.33],
    ["flat > total", flat(500), 100, 100, 0],
    ["flat < total", flat(25), 100, 25, 75],
    ["negative 0.01 @ 50% mirrors positive", pct(50), -0.01, -0.01, 0],
    ["negative percentage", pct(40), -200, -80, -120],
    ["negative 100% rate", pct(100), -50, -50, 0],
    ["negative flat < |total|: producer bears flat only", flat(25), -100, -25, -75],
    ["negative flat > |total|: capped at chargeback", flat(500), -100, -100, 0],
  ];

  it.each(cases)("%s", (_n, rules, total, producer, agency) => {
    const r = applyRule(rules, total);
    expect(r.producerAmount).toBe(producer);
    expect(r.agencyNet).toBe(agency);
  });

  it("does not return negative zero for a 0% rate on a negative total", () => {
    const r = applyRule(pct(0), -33.33);
    expect(Object.is(r.producerAmount, 0)).toBe(true);
    expect(r.agencyNet).toBe(-33.33);
  });

  it("rounds a sub-cent FLAT value half-up and keeps the sum exact", () => {
    const r = applyRule(flat(25.005), 100);
    expect(r.producerAmount).toBe(25.01);
    expect(r.agencyNet).toBe(74.99);
  });

  it("keeps producer + agency === total for many totals x rates", () => {
    const rates = [0, 0.01, 1, 12.5, 25, 33.33, 33.333, 50, 66.67, 99.99, 100];
    for (let cents = -2500; cents <= 2500; cents += 7) {
      const total = cents / 100;
      for (const rate of rates) {
        for (const rules of [pct(rate), flat(rate)]) {
          const r = applyRule(rules, total);
          const sum = new Prisma.Decimal(r.producerAmount).plus(r.agencyNet);
          expect(sum.equals(new Prisma.Decimal(total))).toBe(true);
        }
      }
    }
  });
});
