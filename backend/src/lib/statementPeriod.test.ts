import { describe, expect, it } from "vitest";
import { normalizeStatementPeriod, resolveStatementPeriod } from "./statementPeriod";

describe("normalizeStatementPeriod", () => {
  it.each([
    ["2026-01", "2026-01"],
    ["2025-12", "2025-12"],
    [" 2026-03 ", "2026-03"],
    ["2026-00", null],
    ["2026-13", null],
    ["2026-1", null],
    ["2026-01-15", null],
    ["January 2026", null],
    ["", null],
    [null, null],
    [undefined, null],
    [202601, null],
  ])("%j -> %j", (input, expected) => {
    expect(normalizeStatementPeriod(input)).toBe(expected);
  });
});

describe("resolveStatementPeriod", () => {
  it.each([
    [null, "2026-02", "2026-02"],
    ["", "2026-02", "2026-02"],
    [undefined, "2026-02", "2026-02"],
    ["2025-11", "2026-02", "2025-11"],
    [null, null, null],
    ["2025-11", null, "2025-11"],
  ])("existing %j detected %j -> %j", (existing, detected, expected) => {
    expect(resolveStatementPeriod(existing, detected)).toBe(expected);
  });
});
