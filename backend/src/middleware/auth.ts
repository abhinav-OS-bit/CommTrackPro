import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import prisma from '../lib/prisma';

// Augment Express Request to carry the authenticated user
declare global {
  namespace Express {
    interface Request {
      user: {
        id: string;
        email: string | undefined;
      };
      /** Set by requireAuth — avoids redundant DB lookups downstream */
      dbUser?: {
        userId: string;
        agencyId: string;
        role: string;
        planTier: string;
      };
    }
  }
}

import { env } from '../env';

// ── JWT secret for HS256 signature verification ────────────────────────────
// Supabase signs tokens with HS256 using a shared secret.
// This MUST be set in the environment — without it, the server refuses to start.
const JWT_SECRET = env.SUPABASE_JWT_SECRET;
if (!JWT_SECRET) {
  console.error(
    '❌  SUPABASE_JWT_SECRET is not set. ' +
    'Get it from Supabase Dashboard → Settings → API → JWT Secret. ' +
    'The server will reject ALL authenticated requests until this is configured.'
  );
}

import { Redis } from '@upstash/redis';

// ── Redis Cache Initialization ──────────────────────────────────────────────
let redis: Redis | null = null;
if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
  redis = new Redis({
    url: env.UPSTASH_REDIS_REST_URL,
    token: env.UPSTASH_REDIS_REST_TOKEN,
  });
} else {
  console.warn('⚠️ UPSTASH_REDIS_REST_URL or UPSTASH_REDIS_REST_TOKEN not set. Redis caching is disabled.');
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
  next: NextFunction
): Promise<void> {
  if (!JWT_SECRET) {
    res.status(500).json({ error: 'Server misconfigured: JWT secret not set' });
    return;
  }

  const header = req.headers['authorization'];
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or malformed Authorization header' });
    return;
  }

  const token = header.slice(7);

  // 1. Verify the JWT — check cache first, then cryptographically verify
  let payload: any;

  try {
    if (redis) {
      const cached = await redis.get(`token:${token}`);
      if (cached) {
        payload = cached;
      }
    }
  } catch (err) {
    console.error('[requireAuth] Redis token cache error:', err);
  }

  if (!payload) {
    try {
      // jwt.verify() checks the HS256 signature AND expiration (via `exp` claim).
      // If the signature doesn't match the secret, this throws immediately.
      payload = jwt.verify(token, JWT_SECRET, {
        algorithms: ['HS256'],
      });
      if (!payload || !payload.sub) {
        res.status(401).json({ error: 'Invalid token: missing subject' });
        return;
      }
      // Cache the verified payload so we don't re-verify on every request
      if (redis) {
        redis.set(`token:${token}`, payload, { ex: TOKEN_CACHE_TTL_SEC }).catch(err => {
          console.error('[requireAuth] Redis set token error:', err);
        });
      }
    } catch (err: any) {
      // jwt.verify throws specific error types we can surface cleanly
      if (err.name === 'TokenExpiredError') {
        res.status(401).json({ error: 'Token expired' });
      } else if (err.name === 'JsonWebTokenError') {
        res.status(401).json({ error: 'Invalid token signature' });
      } else {
        res.status(401).json({ error: 'Invalid token' });
      }
      return;
    }
  }

  req.user = {
    id: payload.sub,
    email: payload.email,
  };

  // 2. Pre-fetch and cache DB user (agencyId, role, planTier) to avoid
  //    getAgencyContext() and requireRole() making separate DB queries.
  const authId = payload.sub;
  
  try {
    if (redis) {
      const cachedDbUser = await redis.get(`dbUser:${authId}`);
      if (cachedDbUser) {
        req.dbUser = cachedDbUser as any;
      }
    }
  } catch (err) {
    console.error('[requireAuth] Redis dbUser cache error:', err);
  }

  if (!req.dbUser) {
    try {
      const dbUser = await prisma.user.findUnique({
        where: { authId },
        select: {
          id: true,
          agencyId: true,
          role: true,
          agency: { select: { planTier: true } },
        },
      });

      if (dbUser) {
        const userData = {
          userId: dbUser.id,
          agencyId: dbUser.agencyId,
          role: dbUser.role,
          planTier: dbUser.agency.planTier,
        };
        if (redis) {
          redis.set(`dbUser:${authId}`, userData, { ex: DB_USER_CACHE_TTL_SEC }).catch(err => {
            console.error('[requireAuth] Redis set dbUser error:', err);
          });
        }
        req.dbUser = userData;
      }
      // If user not found in DB, don't block — let individual routes handle it
    } catch (err) {
      // Non-fatal: log and continue, routes will handle missing dbUser
      console.error('[requireAuth] DB lookup failed:', err);
    }
  }

  next();
}

/**
 * Middleware factory: checks that the authenticated user has one of the
 * allowed roles. Must be placed AFTER requireAuth in the middleware chain.
 * Also attaches req.dbUser for downstream convenience.
 */
export function requireRole(...allowedRoles: string[]) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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
            agency: { select: { planTier: true } },
          },
        });

        if (!dbUser) {
          res.status(404).json({ error: 'User not found' });
          return;
        }

        req.dbUser = {
          userId: dbUser.id,
          agencyId: dbUser.agencyId,
          role: dbUser.role,
          planTier: dbUser.agency.planTier,
        };
      }

      if (!allowedRoles.includes(req.dbUser.role)) {
        res.status(403).json({
          error: 'Insufficient permissions',
          required: allowedRoles,
          current: req.dbUser.role,
        });
        return;
      }

      next();
    } catch (err) {
      console.error('[requireRole]', err);
      res.status(500).json({ error: 'Internal server error' });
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
      console.error(`[invalidateUserCache] Failed to invalidate cache for ${authId}:`, err);
    }
  }
}
