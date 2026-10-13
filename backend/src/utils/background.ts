/**
 * Executes a task in the background without blocking the HTTP response.
 *
 * - On Vercel: uses `waitUntil` so the serverless function stays alive until
 *   the task completes (prevents cold-kill of in-flight async work).
 * - Everywhere else: fires the promise and attaches an error handler so
 *   unhandled rejections don't crash the process.
 *
 * Always catches errors on the promise itself — the try/catch around
 * waitUntil() is intentionally kept shallow so a waitUntil availability
 * error still logs clearly.
 */

let _waitUntil: ((p: Promise<unknown>) => void) | null = null;

// Lazily import @vercel/functions so the module is never required in
// non-Vercel environments (avoids the module-not-found crash on Oracle/bare Node).
async function getWaitUntil() {
  if (_waitUntil !== null) return _waitUntil;
  try {
    const mod = await import("@vercel/functions");
    _waitUntil = mod.waitUntil;
  } catch {
    _waitUntil = null;
  }
  return _waitUntil;
}

import { env } from "../env";

export function runBackground(
  task: Promise<unknown> | (() => Promise<unknown>),
): void {
  const promise = typeof task === "function" ? task() : task;

  // Always attach an error handler so the rejection is never "unhandled"
  const guarded = promise.catch((err) => {
    console.error("[Background Task Error]", err);
  });

  if (env.VERCEL) {
    // Fire-and-forget the lazy import; it resolves quickly on subsequent calls
    getWaitUntil().then((waitUntil) => {
      if (waitUntil) {
        waitUntil(guarded);
      }
      // If waitUntil isn't available the promise is already running with its
      // error handler attached above — nothing more to do.
    });
  }
  // Non-Vercel: promise is already running, error handler already attached.
}
