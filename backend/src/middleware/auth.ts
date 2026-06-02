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

// ── In-memory cache for decoded tokens ─────────────────────────────────────
// Caches JWT payload to avoid re-decoding the same token
const tokenCache = new Map<string, { payload: any; expires: number }>();
const TOKEN_CACHE_TTL = 10 * 60 * 1000; // 10 minutes

// ── In-memory cache for DB user lookups ────────────────────────────────────
// Caches authId → dbUser to avoid hitting Prisma on every request
const dbUserCache = new Map<string, { data: any; expires: number }>();
const DB_USER_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// Cleanup expired entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, data] of tokenCache.entries()) {
    if (data.expires <= now) tokenCache.delete(key);
  }
  for (const [key, data] of dbUserCache.entries()) {
    if (data.expires <= now) dbUserCache.delete(key);
  }
}, 5 * 60 * 1000).unref();

/**
 * Middleware: decode Supabase JWT from Authorization header (NO network call).
 * Also pre-fetches the DB user and caches it on req.dbUser for downstream use.
 */
export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const header = req.headers['authorization'];
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or malformed Authorization header' });
    return;
  }

  const token = header.slice(7);

  // 1. Decode the JWT (no verification — speed over security per user request)
  let payload: any;

  const cached = tokenCache.get(token);
  if (cached && cached.expires > Date.now()) {
    payload = cached.payload;
  } else {
    try {
      payload = jwt.decode(token);
      if (!payload || !payload.sub) {
        res.status(401).json({ error: 'Invalid token' });
        return;
      }
      // Check expiration from the JWT itself
      if (payload.exp && payload.exp * 1000 < Date.now()) {
        res.status(401).json({ error: 'Token expired' });
        return;
      }
      tokenCache.set(token, { payload, expires: Date.now() + TOKEN_CACHE_TTL });
    } catch {
      res.status(401).json({ error: 'Invalid token' });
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
  const cachedDbUser = dbUserCache.get(authId);
  if (cachedDbUser && cachedDbUser.expires > Date.now()) {
    req.dbUser = cachedDbUser.data;
  } else {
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
        dbUserCache.set(authId, { data: userData, expires: Date.now() + DB_USER_CACHE_TTL });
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
