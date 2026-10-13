import { describe, expect, it, vi } from "vitest";

// Replace auth middleware with identifiable markers so we can inspect chains
vi.mock("../middleware/auth", () => {
  const requireAuth = () => {};
  return {
    requireAuth,
    requireRole: (...roles: string[]) => Object.assign(() => {}, { roles }),
  };
});
vi.mock("../env", () => ({ env: {} }));
vi.mock("../lib/prisma", () => ({ default: {} }));
vi.mock("../lib/supabase", () => ({ supabaseAdmin: {} }));
vi.mock("../lib/email", () => ({}));
vi.mock("../lib/openai/parser", () => ({}));
vi.mock("../middleware/requireActivePlan", () => ({
  requireActivePlan: () => {},
}));

import statements from "./statements";
import transactions from "./transactions";
import missingPayments from "./missing-payments";
import producers from "./producers";
import carriers from "./carriers";

function rolesFor(router: any, method: string, path: string): string[] | null {
  const layer = router.stack.find(
    (l: any) => l.route?.path === path && l.route.methods[method],
  );
  if (!layer) throw new Error(`route not found: ${method} ${path}`);
  const handlers = layer.route.stack.map((s: any) => s.handle);
  const guard = handlers.find((h: any) => h.roles);
  // role guard must come right after requireAuth, before plan check/handler
  if (guard) {
    expect(handlers.indexOf(guard)).toBeLessThan(handlers.length - 1);
    const active = handlers.findIndex((h: any) => h.name === "requireActivePlan");
    if (active !== -1) expect(handlers.indexOf(guard)).toBeLessThan(active);
  }
  return guard ? guard.roles : null;
}

const AP = ["ADMIN", "PRODUCER"];
const A = ["ADMIN"];

describe("ADR-002 route role guards", () => {
  it.each([
    [statements, "post", "/upload", AP],
    [statements, "patch", "/:id/rows/:rowId", AP],
    [statements, "patch", "/:id/rows-batch", AP],
    [statements, "post", "/:id/confirm", AP],
    [transactions, "patch", "/:id", AP],
    [missingPayments, "patch", "/:id", AP],
    [producers, "post", "/:id/split-rules", A],
    [producers, "delete", "/:id/split-rules/:ruleId", A],
    [producers, "post", "/:id/statement/send", A],
    [carriers, "delete", "/:id/schedule/:scheduleId", A],
  ])("%#", (router, method, path, roles) => {
    expect(rolesFor(router, method, path)).toEqual(roles);
  });
});
