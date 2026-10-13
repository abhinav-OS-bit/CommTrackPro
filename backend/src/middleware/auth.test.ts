import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  redisGet: vi.fn(),
  redisSet: vi.fn(),
  findUnique: vi.fn(),
}));

vi.mock("../env", () => ({
  env: {
    SUPABASE_URL: "http://supabase.test",
    SUPABASE_ANON_KEY: "anon",
    UPSTASH_REDIS_REST_URL: "http://redis.test",
    UPSTASH_REDIS_REST_TOKEN: "tok",
  },
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { getUser: vi.fn() } }),
}));
vi.mock("@upstash/redis", () => ({
  Redis: class {
    get = h.redisGet;
    set = h.redisSet;
    del = vi.fn();
  },
}));
vi.mock("../lib/prisma", () => ({
  default: { user: { findUnique: h.findUnique } },
}));

import { requireAuth, requireRole } from "./auth";

const mkRes = () => {
  const res: any = {};
  res.status = vi.fn(() => res);
  res.json = vi.fn(() => res);
  return res;
};
const mkReq = (): any => ({ headers: { authorization: "Bearer tok123" } });

const payload = { sub: "auth-1", email: "a@b.c" };
const cachedUser = (over: any = {}) => ({
  userId: "u1",
  agencyId: "ag1",
  role: "ADMIN",
  planTier: "PRO",
  isActive: true,
  ...over,
});
const dbRow = (over: any = {}) => ({
  id: "u1",
  agencyId: "ag1",
  role: "ADMIN",
  isActive: true,
  agency: { planTier: "PRO" },
  ...over,
});

// token cache returns payload; dbUser cache returns `cached`
function setupRedis(cached: any) {
  h.redisGet.mockImplementation(async (key: string) =>
    key.startsWith("token_v2:") ? payload : cached,
  );
  h.redisSet.mockResolvedValue("OK");
}

describe("requireAuth isActive enforcement", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects inactive user on cache hit (403)", async () => {
    setupRedis(cachedUser({ isActive: false }));
    const res = mkRes();
    const next = vi.fn();
    await requireAuth(mkReq(), res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ error: expect.any(String) });
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects inactive user on DB path (403)", async () => {
    setupRedis(null);
    h.findUnique.mockResolvedValue(dbRow({ isActive: false }));
    const res = mkRes();
    const next = vi.fn();
    await requireAuth(mkReq(), res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("selects isActive and caches it on the DB path", async () => {
    setupRedis(null);
    h.findUnique.mockResolvedValue(dbRow());
    const req = mkReq();
    const next = vi.fn();
    await requireAuth(req, mkRes(), next);
    expect(h.findUnique.mock.calls[0][0].select.isActive).toBe(true);
    expect(h.redisSet).toHaveBeenCalledWith(
      "dbUser:auth-1",
      expect.objectContaining({ isActive: true }),
      expect.anything(),
    );
    expect(next).toHaveBeenCalled();
    expect(req.dbUser.userId).toBe("u1");
  });

  it("passes active user on cache hit without DB lookup", async () => {
    setupRedis(cachedUser());
    const next = vi.fn();
    await requireAuth(mkReq(), mkRes(), next);
    expect(next).toHaveBeenCalled();
    expect(h.findUnique).not.toHaveBeenCalled();
  });

  it("re-fetches when cached entry lacks isActive (legacy cache)", async () => {
    const { isActive, ...legacy } = cachedUser();
    setupRedis(legacy);
    h.findUnique.mockResolvedValue(dbRow({ isActive: false }));
    const res = mkRes();
    const next = vi.fn();
    await requireAuth(mkReq(), res, next);
    expect(h.findUnique).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });
});

describe("requireRole", () => {
  const run = async (role: string, ...allowed: string[]) => {
    const req: any = { user: { id: "x" }, dbUser: cachedUser({ role }) };
    const res = mkRes();
    const next = vi.fn();
    await requireRole(...allowed)(req, res, next);
    return { res, next };
  };

  it("allows each listed role", async () => {
    for (const r of ["ADMIN", "PRODUCER"]) {
      const { next, res } = await run(r, "ADMIN", "PRODUCER");
      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    }
  });

  it("blocks VIEWER with 403 and does not leak role info", async () => {
    const { res, next } = await run("VIEWER", "ADMIN", "PRODUCER");
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
    const body = res.json.mock.calls[0][0];
    expect(body).toEqual({ error: expect.any(String) });
    expect(JSON.stringify(body)).not.toContain("VIEWER");
    expect(body).not.toHaveProperty("current");
    expect(body).not.toHaveProperty("required");
  });
});
