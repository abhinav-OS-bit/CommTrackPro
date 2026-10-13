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
  const auth = handlers.findIndex((h: any) => h.name === "requireAuth");
  // role guard must come right after requireAuth, before plan check/handler
  if (guard) {
    expect(auth).toBeGreaterThanOrEqual(0);
    expect(auth).toBeLessThan(handlers.indexOf(guard));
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
    ["post", "/upload", statements, AP],
    ["patch", "/:id/rows/:rowId", statements, AP],
    ["patch", "/:id/rows-batch", statements, AP],
    ["post", "/:id/confirm", statements, AP],
    ["patch", "/:id", transactions, AP],
    ["patch", "/:id", missingPayments, AP],
    ["post", "/:id/split-rules", producers, A],
    ["delete", "/:id/split-rules/:ruleId", producers, A],
    ["post", "/:id/statement/send", producers, A],
    ["delete", "/:id/schedule/:scheduleId", carriers, A],
  ])("%s %s", (method, path, router, roles) => {
    expect(rolesFor(router, method, path)).toEqual(roles);
  });
});
