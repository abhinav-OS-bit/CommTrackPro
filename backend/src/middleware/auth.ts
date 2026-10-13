import jwt from "jsonwebtoken";
import { Request, Response, NextFunction } from "express";
import prisma from "../lib/prisma";

// Augment Express Request to carry the authenticated user
declare global {
  namespace Express {
    interface Request {
      user: {
        id: string;
        email: string | undefined;
        user_metadata?: Record<string, any>;
      };
      /** Set by requireAuth — avoids redundant DB lookups downstream */
      dbUser?: {
        userId: string;
        agencyId: string;
        role: string;
        planTier: string;
        isActive: boolean;
      };
    }
  }
}

import { env } from "../env";

const SUPABASE_URL = env.SUPABASE_URL;
const SUPABASE_ANON_KEY = env.SUPABASE_ANON_KEY;
if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error("❌ SUPABASE_URL or SUPABASE_ANON_KEY is not set.");
}
import { createClient } from "@supabase/supabase-js";
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

import { Redis } from "@upstash/redis";

// ── Redis Cache Initialization ──────────────────────────────────────────────
let redis: Redis | null = null;
if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
  redis = new Redis({
    url: env.UPSTASH_REDIS_REST_URL,
    token: env.UPSTASH_REDIS_REST_TOKEN,
  });
} else {
  console.warn(
    "⚠️ UPSTASH_REDIS_REST_URL or UPSTASH_REDIS_REST_TOKEN not set. Redis caching is disabled.",
  );
}

const TOKEN_CACHE_TTL_SEC = 10 * 60; // 10 minutes
const DB_USER_CACHE_TTL_SEC = 5 * 60; // 5 minutes

/**
 * Middleware: verify Supabase JWT signature (HS256) and extract user info.
 *
 * Security: jwt.verify() checks the HMAC-SHA256 signature against the
 * Supabase JWT secret. A forged token with a fake `sub` will be rejected
 * because the attacker cannot produce a valid signature without the secret.
 *
 * Performance: Verified payloads are cached in memory keyed by the raw
 * token string. Repeat requests with the same token hit the cache (O(1))
 * and skip re-verification entirely. Only the first request with a new
 * token pays the HMAC cost (~microseconds, no network call).
 */
export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!SUPABASE_URL) {
    res
      .status(500)
      .json({ error: "Server misconfigured: Supabase URL not set" });
    return;
  }

  const header = req.headers["authorization"];
  if (!header || !header.startsWith("Bearer ")) {
    res
      .status(401)
      .json({ error: "Missing or malformed Authorization header" });
    return;
  }

  const token = header.slice(7);

  // 1. Verify the JWT — check cache first, then cryptographically verify
  let payload: any;

  try {
    if (redis) {
      const cached = await redis.get(`token_v2:${token}`);
      if (cached) {
        payload = cached;
      }
    }
  } catch (err) {
    console.error("[requireAuth] Redis token cache error:", err);
  }

  if (!payload) {
    try {
      const { data, error } = await supabase.auth.getUser(token);
      if (error || !data.user) {
        throw new Error(error?.message || "Invalid token");
      }

      payload = {
        sub: data.user.id,
        email: data.user.email,
        user_metadata: data.user.user_metadata,
      };

      // Cache the verified payload so we don't re-verify on every request
      if (redis) {
        redis
          .set(`token_v2:${token}`, payload, { ex: TOKEN_CACHE_TTL_SEC })
          .catch((err) => {
            console.error("[requireAuth] Redis set token error:", err);
          });
      }
    } catch (err: any) {
      console.error("[requireAuth] Invalid token:", err.message);
      res.status(401).json({ error: "Invalid token" });
      return;
    }
  }

  req.user = {
    id: payload.sub,
    email: payload.email,
    user_metadata: payload.user_metadata,
  };

  // 2. Pre-fetch and cache DB user (agencyId, role, planTier) to avoid
  //    getAgencyContext() and requireRole() making separate DB queries.
  const authId = payload.sub;

  try {
    if (redis) {
      const cachedDbUser = await redis.get(`dbUser:${authId}`);
      // Entries cached before isActive existed are ignored and re-fetched
      if (
        cachedDbUser &&
        typeof (cachedDbUser as any).isActive === "boolean"
      ) {
        req.dbUser = cachedDbUser as any;
      }
    }
  } catch (err) {
    console.error("[requireAuth] Redis dbUser cache error:", err);
  }

  if (!req.dbUser) {
    try {
      const dbUser = await prisma.user.findUnique({
        where: { authId },
        select: {
          id: true,
          agencyId: true,
          role: true,
          isActive: true,
          agency: { select: { planTier: true } },
        },
      });

      if (dbUser) {
        const userData = {
          userId: dbUser.id,
          agencyId: dbUser.agencyId,
          role: dbUser.role,
          planTier: dbUser.agency.planTier,
          isActive: dbUser.isActive,
        };
        if (redis) {
          redis
            .set(`dbUser:${authId}`, userData, { ex: DB_USER_CACHE_TTL_SEC })
            .catch((err) => {
              console.error("[requireAuth] Redis set dbUser error:", err);
            });
        }
        req.dbUser = userData;
      }
      // If user not found in DB, don't block — let individual routes handle it
    } catch (err) {
      // Non-fatal: log and continue, routes will handle missing dbUser
      console.error("[requireAuth] DB lookup failed:", err);
    }
  }

  if (req.dbUser && !req.dbUser.isActive) {
    res.status(403).json({ error: "Account is deactivated" });
    return;
  }

  next();
}

/**
 * Middleware factory: checks that the authenticated user has one of the
 * allowed roles. Must be placed AFTER requireAuth in the middleware chain.
 * Also attaches req.dbUser for downstream convenience.
 */
export function requireRole(...allowedRoles: string[]) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      // dbUser is already set by requireAuth — no DB query needed
      if (!req.dbUser) {
        // Fallback: query DB if requireAuth didn't cache it (e.g., new user)
        const dbUser = await prisma.user.findUnique({
          where: { authId: req.user.id },
          select: {
            id: true,
            agencyId: true,
            role: true,
            isActive: true,
            agency: { select: { planTier: true } },
          },
        });

        if (!dbUser) {
          res.status(404).json({ error: "User not found" });
          return;
        }

        req.dbUser = {
          userId: dbUser.id,
          agencyId: dbUser.agencyId,
          role: dbUser.role,
          planTier: dbUser.agency.planTier,
          isActive: dbUser.isActive,
        };
      }

      if (!req.dbUser.isActive) {
        res.status(403).json({ error: "Account is deactivated" });
        return;
      }

      if (!allowedRoles.includes(req.dbUser.role)) {
        res.status(403).json({ error: "Insufficient permissions" });
        return;
      }

      next();
    } catch (err) {
      console.error("[requireRole]", err);
      res.status(500).json({ error: "Internal server error" });
    }
  };
}

/**
 * Invalidates the cached DB user data for a given authId.
 * Used when a user's role or status changes so they don't keep old permissions.
 */
export async function invalidateUserCache(authId: string): Promise<void> {
  if (redis) {
    try {
      await redis.del(`dbUser:${authId}`);
    } catch (err) {
      console.error(
        `[invalidateUserCache] Failed to invalidate cache for ${authId}:`,
        err,
      );
    }
  }
}
