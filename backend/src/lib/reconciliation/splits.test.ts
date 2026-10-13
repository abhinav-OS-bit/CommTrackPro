import { describe, expect, it, vi } from "vitest";

vi.mock("../prisma", () => ({ default: {}, prisma: {} }));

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

  it.todo("BUG-008: split rounding should not lose or gain a cent (producer + agency === total)");
});
