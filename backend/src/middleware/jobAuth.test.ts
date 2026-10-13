import { beforeEach, describe, expect, it, vi } from "vitest";

const mockEnv = vi.hoisted(() => ({}) as { JOB_SECRET?: string });
vi.mock("../env", () => ({ env: mockEnv }));
vi.mock("../lib/prisma", () => ({ default: {} }));
vi.mock("../lib/email", () => ({
  sendRenewalReminder: vi.fn(),
  sendWeeklySummary: vi.fn(),
}));
vi.mock("@upstash/redis", () => ({ Redis: vi.fn() }));

import { requireJobSecret } from "./jobAuth";
import jobsRouter from "../routes/jobs";

function run(headers: Record<string, string> = {}) {
  const req: any = { headers };
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  const next = vi.fn();
  requireJobSecret(req, res, next);
  return { res, next };
}

describe("requireJobSecret", () => {
  beforeEach(() => {
    mockEnv.JOB_SECRET = "s3cret-value";
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  it("returns 503 when JOB_SECRET is unset", () => {
    delete mockEnv.JOB_SECRET;
    const { res, next } = run({ "x-job-secret": "anything" });
    expect(res.status).toHaveBeenCalledWith(503);
    expect(res.json).toHaveBeenCalledWith({
      error: "Job endpoints are not configured",
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("returns 503 when JOB_SECRET is empty", () => {
    mockEnv.JOB_SECRET = "";
    const { res, next } = run();
    expect(res.status).toHaveBeenCalledWith(503);
    expect(next).not.toHaveBeenCalled();
  });

  it("returns 401 for a wrong secret", () => {
    const { res, next } = run({ "x-job-secret": "nope" });
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: "Unauthorized" });
    expect(next).not.toHaveBeenCalled();
  });

  it("returns 401 when no secret is supplied", () => {
    const { res, next } = run();
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("returns 401 for wrong bearer and non-bearer authorization", () => {
    expect(run({ authorization: "Bearer wrong" }).res.status).toHaveBeenCalledWith(401);
    expect(run({ authorization: "s3cret-value" }).res.status).toHaveBeenCalledWith(401);
  });

  it("accepts x-job-secret header", () => {
    const { res, next } = run({ "x-job-secret": "s3cret-value" });
    expect(next).toHaveBeenCalledOnce();
    expect(res.status).not.toHaveBeenCalled();
  });

  it("accepts Authorization: Bearer header", () => {
    const { res, next } = run({ authorization: "Bearer s3cret-value" });
    expect(next).toHaveBeenCalledOnce();
    expect(res.status).not.toHaveBeenCalled();
  });

  it("does not throw on mismatched lengths", () => {
    expect(() => run({ "x-job-secret": "x" })).not.toThrow();
    expect(() => run({ "x-job-secret": "x".repeat(500) })).not.toThrow();
  });
});

describe("jobs router coverage", () => {
  it("applies requireJobSecret on every registered route", () => {
    const routes = (jobsRouter as any).stack.filter((l: any) => l.route);
    expect(routes.length).toBeGreaterThanOrEqual(4);
    for (const layer of routes) {
      const handlers = layer.route.stack.map((s: any) => s.handle);
      expect(handlers, layer.route.path).toContain(requireJobSecret);
      expect(handlers[0], layer.route.path).toBe(requireJobSecret);
    }
  });
});
