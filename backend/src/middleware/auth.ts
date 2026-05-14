import { createClient } from '@supabase/supabase-js';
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
      /** Set by requireRole() — avoids redundant DB lookups downstream */
      dbUser?: {
        userId: string;
        agencyId: string;
        role: string;
        planTier: string;
      };
    }
  }
}

/**
 * Middleware: verify Supabase JWT from Authorization header.
 * Attaches req.user = { id, email } on success; returns 401 on failure.
 */
// Simple in-memory cache for auth sessions to avoid redundant Supabase network calls
const authCache = new Map<string, { user: any; expires: number }>();
const CACHE_TTL = 60 * 1000; // 1 minute

// Cleanup expired entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [token, data] of authCache.entries()) {
    if (data.expires <= now) {
      authCache.delete(token);
    }
  }
}, 5 * 60 * 1000).unref();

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

  // Check cache first
  const cached = authCache.get(token);
  if (cached && cached.expires > Date.now()) {
    req.user = cached.user;
    return next();
  }

  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_ANON_KEY!
  );

  const { data, error } = await supabase.auth.getUser(token);

  if (error || !data.user) {
    res.status(401).json({ error: 'Invalid or expired token' });
    return;
  }

  const user = {
    id: data.user.id,
    email: data.user.email,
  };

  // Cache the result
  authCache.set(token, { user, expires: Date.now() + CACHE_TTL });

  req.user = user;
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

      if (!allowedRoles.includes(dbUser.role)) {
        res.status(403).json({
          error: 'Insufficient permissions',
          required: allowedRoles,
          current: dbUser.role,
        });
        return;
      }

      // Attach for downstream handlers to avoid another DB hit
      req.dbUser = {
        userId: dbUser.id,
        agencyId: dbUser.agencyId,
        role: dbUser.role,
        planTier: dbUser.agency.planTier,
      };

      next();
    } catch (err) {
      console.error('[requireRole]', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  };
}

