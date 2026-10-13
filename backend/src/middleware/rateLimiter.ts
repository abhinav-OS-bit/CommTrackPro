import { Request, Response, NextFunction } from "express";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { env } from "../env";

let globalRateLimit: Ratelimit | null = null;

let strictRateLimit: Ratelimit | null = null;

if (
  process.env.UPSTASH_REDIS_REST_URL &&
  process.env.UPSTASH_REDIS_REST_TOKEN
) {
  globalRateLimit = new Ratelimit({
    redis: Redis.fromEnv(),
    // Standard API limits: 200 requests per minute per IP
    limiter: Ratelimit.slidingWindow(200, "1 m"),
    analytics: true,
  });

  strictRateLimit = new Ratelimit({
    redis: Redis.fromEnv(),
    // Strict limits: 10 requests per minute per IP
    limiter: Ratelimit.slidingWindow(10, "1 m"),
    analytics: true,
  });
}

/**
 * Global API rate limiter middleware using Upstash Redis.
 * Falls back to allowing requests if Redis is unconfigured or fails.
 */
export async function apiRateLimiter(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!globalRateLimit) {
    next();
    return;
  }

  try {
    const ip = req.ip || req.headers["x-forwarded-for"] || "anonymous";
    const identifier = Array.isArray(ip) ? ip[0] : ip;

    const { success, limit, remaining, reset } = await globalRateLimit.limit(
      `global_${identifier}`,
    );

    res.setHeader("X-RateLimit-Limit", limit);
    res.setHeader("X-RateLimit-Remaining", remaining);
    res.setHeader("X-RateLimit-Reset", reset);

    if (!success) {
      res
        .status(429)
        .json({ error: "Too many requests, please try again later." });
      return;
    }

    next();
  } catch (err) {
    console.error("[RateLimiter] Error:", err);
    // Fail open if Redis is down, we don't want to bring down the whole API
    next();
  }
}

/**
 * Strict API rate limiter middleware using Upstash Redis.
 * Intended for sensitive endpoints like auth, onboarding, and file uploads.
 */
export async function strictApiRateLimiter(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!strictRateLimit) {
    next();
    return;
  }

  try {
    const ip = req.ip || req.headers["x-forwarded-for"] || "anonymous";
    const identifier = Array.isArray(ip) ? ip[0] : ip;

    const { success, limit, remaining, reset } = await strictRateLimit.limit(
      `strict_${identifier}`,
    );

    res.setHeader("X-RateLimit-Limit", limit);
    res.setHeader("X-RateLimit-Remaining", remaining);
    res.setHeader("X-RateLimit-Reset", reset);

    if (!success) {
      res
        .status(429)
        .json({ error: "Too many requests, please try again later." });
      return;
    }

    next();
  } catch (err) {
    console.error("[RateLimiter] Error:", err);
    next();
  }
}
