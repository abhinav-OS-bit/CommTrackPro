import { describe, expect, it } from "vitest";
import { resolveProducerIdInput } from "./producer-id";

describe("resolveProducerIdInput", () => {
  it("treats undefined, null and empty string as clear", () => {
    for (const v of [undefined, null, ""]) {
      expect(resolveProducerIdInput(v)).toEqual({ kind: "clear" });
    }
  });
  it("checks non-empty strings", () => {
    expect(resolveProducerIdInput("p1")).toEqual({ kind: "check", id: "p1" });
  });
  it("rejects non-string values", () => {
    for (const v of [123, {}, [], true, 0]) {
      expect(resolveProducerIdInput(v)).toEqual({ kind: "invalid" });
    }
  });
});
