# Bugs

> Owner: bug-hunter. Status: SUSPECTED (found by code reading, no proving test yet) · OPEN (proving test exists) · FIXED in `<branch>`.
> Entries below were found in cycle 0 discovery by reading the code (2026-10-14). They become OPEN when a failing test proves them.

### BUG-001 — Statement confirm can double-post and accepts any status
- Severity: Critical · Status: FIXED in `ai/fix-001-confirm-integrity` (pending merge) · Backlog: CT-001 (DONE)
- Location: `backend/src/routes/statements.ts` confirm handler (POST `/:id/confirm`)
- Repro: send two concurrent confirms for the same NEEDS_REVIEW statement → both pass the read-time CONFIRMED check → transactions created twice. Also: confirm a statement in PENDING/PROCESSING/FAILED → accepted.
- Expected: exactly one confirm succeeds; other returns 409; only NEEDS_REVIEW is confirmable.

### BUG-002 — Chargeback amounts become positive
- Severity: Critical · Status: FIXED in `ai/fix-002-negative-amounts-period` (pending merge) · Backlog: CT-002 (DONE)
- Known limitation (pinned by test): European-format `1.234,56` parses as `1.23456`.
- Location: `backend/src/lib/openai/parser.ts` Zod amount transforms (~L24, L30, L54); local `parseNumber` (~L167) also mishandles these forms
- Repro: AI returns `"(1,234.56)"` or `"12.00-"` → transform strips parentheses/trailing minus → value is **positive** (+1234.56 / +12.00).
- Expected: −1234.56 / −12.00.

### BUG-003 — AI-detected statement period is never persisted
- Severity: Critical · Status: FIXED in `ai/fix-002-negative-amounts-period` (pending merge) · Backlog: CT-002 (DONE)
- Location: `backend/src/routes/statements.ts` `processStatementAsync` (~L386-394); confirm fallback (~L988); NaN period not validated (~L1109)
- Repro: upload a statement for an earlier month → confirm → transactions/reconciliation dated to the current month.

### BUG-004 — Mutating routes missing role guards
- Severity: High · Status: FIXED in `ai/fix-003-authz-hardening` (pending merge) · Backlog: CT-003 (DONE)
- Note: the onboarding `PATCH /complete` route is still open as CT-029.
- Location: `carriers.ts` schedule delete; `missing-payments.ts` PATCH; `producers.ts` split-rule create/delete, statement send; `statements.ts` upload, row PATCH, batch PATCH, confirm; `transactions.ts` PATCH
- Repro: VIEWER token → PATCH `/api/transactions/:id` → 200.

### BUG-005 — Client-supplied foreign IDs accepted (cross-tenant)
- Severity: High · Status: FIXED in `ai/fix-003-authz-hardening` (producerId) and `ai/fix-001-confirm-integrity` (statement/policy/carrier IDs) (pending merge) · Backlog: CT-003, CT-001 (DONE)
- Note: existing DB rows written before the fix that already reference a foreign `producerId`/`matchedPolicyId`/`carrierId` are not re-checked or repaired by this change.
- Location: `statements.ts` upload `carrierId`, row PATCH `matchedPolicyId`/`carrierId`, confirm `carrierId`, unscoped `policy.findMany` lookups; `policies.ts` `producerId`; `transactions.ts` `producerId`
- Repro: set `matchedPolicyId` to another agency's policy id → confirm → transaction carries foreign `producerId`; GET rows leaks foreign policy number/insured name.

### BUG-006 — Deactivated users keep full API access
- Severity: High · Status: FIXED in `ai/fix-003-authz-hardening` (pending merge) · Backlog: CT-003 (DONE)
- Location: `backend/src/middleware/auth.ts` DB user lookup (no `isActive` select/check); `team.ts` sets `isActive:false`
- Repro: admin deactivates member → member's token still works for all routes.

### BUG-007 — Reconciliation rewrites every run / batch abort / wrong policy year
- Severity: High · Status: SUSPECTED · Backlog: CT-004
- Location: `backend/src/lib/reconciliation/engine.ts` (~L116 unrounded compare, ~L148 P2002 aborts batch, ~L219 today's policy year)

### BUG-008 — Split rounding can overpay; negative FLAT split
- Severity: High · Status: SUSPECTED · Backlog: CT-005
- Location: `backend/src/lib/reconciliation/splits.ts` (~L123, ~L130)
- Repro: total 0.01 at 50% → producer 0.01 + agency 0.01 = 0.02.

### BUG-009 — Cron endpoints public when JOB_SECRET unset
- Severity: Medium · Status: SUSPECTED · Backlog: CT-006
- Location: `backend/src/routes/jobs.ts` (~L12-19), `env.ts` (JOB_SECRET optional)

### BUG-010 — "Review" link on statements list doesn't resume review
- Severity: Medium · Status: SUSPECTED · Backlog: CT-010
- Location: `frontend/src/app/(dashboard)/statements/page.tsx` (~L201) links `?review=<id>`; `statements/upload/page.tsx` ignores it.

### BUG-011 — `validateRequest` validates nothing for four statement/transaction schemas
- Severity: Medium · Status: SUSPECTED (found in CT-003 review by code reading; not yet proven by a test) · Backlog: CT-036 (also CT-027 for `updateTransactionSchema`)
- Location: `backend/src/routes/statements.ts` (`statementRowUpdateSchema`, `batchUpdateStatementRowsSchema`, `confirmStatementSchema`); `backend/src/routes/transactions.ts` (`updateTransactionSchema`, ~L13-16)
- Repro (to verify): `validateRequest` parses `{ body, query, params }`, but these schemas are not wrapped in `body:`, so the parsed shape does not match and validation is effectively skipped. Rows-batch PATCH probably always 400s because `rowIds` is required at top level — verify before treating as confirmed.
- Expected: schemas validate the request body; invalid bodies get 400.

### BUG-012 — `requireAuth` continues without a user on DB error
- Severity: Medium · Status: SUSPECTED · Backlog: CT-028
- Location: `backend/src/middleware/auth.ts` (~L186-189) calls `next()` without `dbUser` when the DB lookup throws.
- Expected: return 503 instead of passing an unauthenticated-looking request to later handlers.

### BUG-013 — Row PATCH checks status then writes non-atomically vs confirm
- Severity: Medium · Status: SUSPECTED · Backlog: CT-037
- Location: `backend/src/routes/statements.ts` row PATCH handler.
- Repro (to verify): the handler reads the statement status, then writes the row in a separate statement; a confirm can run between the check and the write.
- Expected: the row write is conditional on the statement still being `NEEDS_REVIEW`, so a concurrent confirm causes a 409, not a silent edit after posting.

### BUG-014 — `totalAmount` is a float sum
- Severity: Medium · Status: SUSPECTED · Backlog: CT-038
- Location: `backend/src/routes/statements.ts` (total computed as a JavaScript `number` sum).
- Expected: Decimal arithmetic for money, per AGENTS.md §10 rule 5.

### BUG-015 — Frontend shows confirm 409 as a generic error
- Severity: Low · Status: SUSPECTED · Backlog: CT-039
- Location: `frontend/src/app/(dashboard)/statements/upload/page.tsx` (~L83-84).
- Repro (to verify): confirm returns 409 (already confirmed elsewhere); the page shows an error toast and does not refresh the statement or redirect.
- Expected: treat 409 as "already confirmed": refresh state and redirect or show status.
