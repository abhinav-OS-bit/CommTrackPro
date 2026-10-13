import { describe, expect, it, vi } from "vitest";

vi.mock("../../env", () => ({ env: {} }));

import { normalizeDate, parseNumber } from "./parser";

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

  it.todo("BUG-002: parenthesised negatives like (1,234.56) should parse as -1234.56");
  it.todo("BUG-002: trailing-minus negatives like 12.00- should parse as -12");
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
