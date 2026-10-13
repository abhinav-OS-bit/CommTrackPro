import { describe, expect, it, vi } from "vitest";

vi.mock("../../env", () => ({ env: {} }));

import {
  normalizeDate,
  parseNumber,
  parsedStatementRowSchema,
  parsedStatementSchema,
} from "./parser";

describe("parseNumber", () => {
  it("parses plain numbers", () => {
    expect(parseNumber("123.45")).toBe(123.45);
  });

  it("strips currency symbols, commas and whitespace", () => {
    expect(parseNumber("$1,234.56")).toBe(1234.56);
    expect(parseNumber(" 1 000 ")).toBe(1000);
  });

  it("parses negative numbers with a leading minus", () => {
    expect(parseNumber("-50.25")).toBe(-50.25);
  });

  it("returns null for empty / placeholder / non-numeric input", () => {
    expect(parseNumber(null)).toBeNull();
    expect(parseNumber(undefined)).toBeNull();
    expect(parseNumber("")).toBeNull();
    expect(parseNumber("-")).toBeNull();
    expect(parseNumber("N/A")).toBeNull();
    expect(parseNumber("abc")).toBeNull();
  });

  it.each([
    ["(1,234.56)", -1234.56],
    ["12.00-", -12],
    ["-12", -12],
    ["$(5.00)", -5],
    ["($5.00)", -5],
    ["$1,234.56", 1234.56],
    ["1,234.56", 1234.56],
    ["", null],
    ["garbage", null],
    ["1,234.56-", -1234.56],
    ["+5", 5],
    [" -5 ", -5],
    ["-0", 0],
    ["0-", 0],
    ["--5", null],
    ["12-34", null],
    ["2026-01-15", null],
    // Documented: sign plus parentheses is still negative
    ["-(5)", -5],
    ["(5)-", -5],
  ])("preserves sign: %j -> %j", (input, expected) => {
    expect(parseNumber(input)).toBe(expected);
  });
});

describe("parseNumber known limitations", () => {
  // KNOWN LIMITATION: European "1.234,56" is not supported; commas are
  // stripped as thousands separators, so it parses as 1.23456.
  it("pins European 1.234,56 current behaviour", () => {
    expect(parseNumber("1.234,56")).toBe(1.23456);
  });
});

describe("normalizeDate", () => {
  it("passes through YYYY-MM-DD", () => {
    expect(normalizeDate("2026-01-31")).toBe("2026-01-31");
  });

  it("converts MM/DD/YYYY and pads single digits", () => {
    expect(normalizeDate("1/5/2026")).toBe("2026-01-05");
    expect(normalizeDate("12/31/2025")).toBe("2025-12-31");
  });

  it("converts YYYY/MM/DD", () => {
    expect(normalizeDate("2026/3/7")).toBe("2026-03-07");
  });

  it("trims whitespace", () => {
    expect(normalizeDate("  2026-01-31 ")).toBe("2026-01-31");
  });

  it("returns null for empty or unrecognised input", () => {
    expect(normalizeDate(null)).toBeNull();
    expect(normalizeDate("")).toBeNull();
    expect(normalizeDate("Jan 5 2026")).toBeNull();
  });
});

describe("Zod amount transforms", () => {
  const baseRow = {
    rowIndex: 0,
    policyNumber: "P1",
    insuredName: null,
    productType: null,
    paymentType: null,
    effectiveDate: null,
    confidenceScore: 0.9,
  };

  it.each([
    ["(1,234.56)", -1234.56],
    ["12.00-", -12],
    ["-12", -12],
    ["$(5.00)", -5],
    ["$1,234.56", 1234.56],
    ["1,234.56", 1234.56],
    [-7.5, -7.5],
    [null, null],
    ["garbage", null],
  ])("row premium/commissionAmount %j -> %j", (input, expected) => {
    const r = parsedStatementRowSchema.parse({
      ...baseRow,
      premium: input,
      commissionAmount: input,
    });
    expect(r.premium).toBe(expected);
    expect(r.commissionAmount).toBe(expected);
  });

  it("statement totalAmount keeps sign", () => {
    const s = parsedStatementSchema.parse({
      carrierName: null,
      statementPeriod: null,
      totalAmount: "(100.00)",
      rows: [],
    });
    expect(s.totalAmount).toBe(-100);
  });

  it.each([
    [0.5, 0.5],
    [1.7, 1],
    [-0.2, 0],
    ["0.8", 0.8],
    ["95", 1],
    ["abc", 0],
  ])("confidenceScore %j clamps to %j", (input, expected) => {
    const r = parsedStatementRowSchema.parse({
      ...baseRow,
      premium: 1,
      commissionAmount: 1,
      confidenceScore: input,
    });
    expect(r.confidenceScore).toBe(expected);
  });
});
