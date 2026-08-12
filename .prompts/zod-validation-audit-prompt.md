You are auditing **input validation coverage across every Express route** in the CommTrackPro (CommiFlow) backend. The goal is a complete, verified inventory — not a sample — of which endpoints validate their input with Zod and which don't, plus how consistently validation is applied. Read every route file in full; do not extrapolate from a few examples.

## Scope — every file that matters here

- `backend/src/middleware/validate.ts` — understand exactly how the shared validation middleware works (what it wraps, what it does on failure, what error shape it returns)
- Every route file in `backend/src/routes/`: `auth.ts`, `billing.ts`, `carriers.ts`, `dashboard.ts`, `forecast.ts`, `index.ts`, `jobs.ts`, `missing-payments.ts`, `onboarding.ts`, `policies.ts`, `producers.ts`, `reports.ts`, `statements.ts`, `team.ts`, `transactions.ts`, `webhooks.ts`
- `backend/prisma/schema.prisma` — the source of truth for what's actually required, optional, and what type/enum each field is, so you can catch drift between what Zod allows and what the DB actually expects

## 1. Build the full inventory first

For **every single endpoint** (method + path) in every route file, record:
- Is the request body validated with a Zod schema through `validate.ts` (or inline), yes/no?
- Are query params validated (not just body)? Are route params (`:id` etc.) validated as the correct format (uuid/cuid), not just used raw?
- If validated, is the schema imported/shared or defined inline in the route file (inline schemas duplicated across files are a drift risk)?

Produce this as an explicit table — route file | method+path | body validated? | query validated? | params validated? | notes — before doing anything else. This table is the evidence base for everything that follows; don't skip straight to opinions.

## 2. For everything unvalidated or partially validated

- What's the actual risk? Trace what happens if a malformed/malicious payload hits that handler unvalidated — does it crash (500, unhandled exception), silently store bad data, or does Prisma happen to catch it at the DB layer (schema constraint) as an accidental safety net? "Prisma will reject it anyway" is not the same as proper validation — say so if that's the only protection.
- For numeric/money fields specifically (commission amounts, split percentages, statement totals) — is there any bound/range/precision check, or can negative numbers, absurd magnitudes, or floating-point garbage get through?
- For enum-like fields (status, plan tier, policy status, etc.) — does the Zod schema's allowed values actually match the Prisma enum, or could they drift apart over time and let an invalid status get written?
- For date fields — is format/range validated (e.g. can a garbage or wildly-out-of-range date get into policy/statement records)?

## 3. Special cases to check specifically

- **`statements.ts`** (and bulk upload paths): file upload handling — are accompanying form fields (not just the file itself) validated? Is the file's MIME/type/size checked before it reaches parsing?
- **`webhooks.ts`**: webhook payloads come from LemonSqueezy, not the user — after signature verification, is the payload shape still validated before being trusted, or does the handler assume the shape is correct just because the signature matched? A valid signature doesn't guarantee the payload matches what the handler expects to destructure.
- **`auth.ts` / `onboarding.ts`**: anywhere user-controlled strings (agency name, email, etc.) flow into places that matter for security or uniqueness — confirmed validated and normalized (trimmed, case-handled) consistently?
- **`team.ts`**: role/permission fields — validated against an actual allowed set, not just "any string"?

## 4. Consistency check

- Do all routes that fail validation return the same error shape and status code (so the frontend doesn't need per-route special-casing)? Point to `validate.ts` and confirm every route actually goes through it rather than some routes hand-rolling their own checks.
- Is there duplicated schema logic across route files that should be extracted into a shared schema module to prevent drift (e.g. the same "money amount" or "date range" shape redefined slightly differently in multiple places)?

## Output format

1. The full inventory table from step 1.
2. Findings grouped by severity (Critical/High/Medium/Low) — Critical for anything that lets malformed/malicious data reach the database or crash a route unhandled, especially on money fields or multi-tenant-scoped IDs; each with exact file/route, the concrete risk, and a suggested fix direction.
3. A short note on any duplicated/inconsistent schema patterns worth consolidating.

Don't propose the final implementation yet — once this findings list exists, it goes through the separate solution-exploration prompt (with the persistent decision log) before anything gets built.
