import { createHash, timingSafeEqual } from "crypto";
import { Request, Response, NextFunction } from "express";
import { env } from "../env";

// ─── Helpers ───

let warnedUnconfigured = false;

function sha256(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/** Constant-time compare; hashing first gives equal-length buffers. */
function safeEqual(a: string, b: string): boolean {
  return timingSafeEqual(sha256(a), sha256(b));
}

function extractSecret(req: Request): string | undefined {
  const header = req.headers["x-job-secret"];
  if (typeof header === "string" && header) return header;
  const auth = req.headers["authorization"];
  if (typeof auth === "string" && auth.startsWith("Bearer ")) {
    return auth.slice("Bearer ".length);
  }
  return undefined;
}

// ─── Middleware ───

/**
 * Guards cron/job endpoints. Fails closed: if JOB_SECRET is not configured
 * the endpoints are disabled (503). Accepts `x-job-secret: <s>` or
 * `Authorization: Bearer <s>` (Vercel Cron sends the bearer form).
 */
export function requireJobSecret(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const secret = env.JOB_SECRET;
  if (!secret) {
    if (!warnedUnconfigured) {
      warnedUnconfigured = true;
      console.warn("⚠️ JOB_SECRET is not set — job endpoints are disabled");
    }
    res.status(503).json({ error: "Job endpoints are not configured" });
    return;
  }

  const provided = extractSecret(req);
  if (provided === undefined || !safeEqual(provided, secret)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}
