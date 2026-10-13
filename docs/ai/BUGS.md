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
- Severity: High · Status: FIXED in `ai/fix-004-reconciliation-engine` (pending merge) · Backlog: CT-004 (DONE)
- Location: `backend/src/lib/reconciliation/engine.ts` (unrounded compare, P2002 aborts batch, today's policy year)
- Fixed: expected commission rounded to 2dp (ROUND_HALF_UP), so unchanged records are not rewritten each run; `createMany({ skipDuplicates: true })` with `created = result.count`; policy year computed as of the end of the statement period; policies effective after the period are skipped; period and policy-year math in UTC; malformed period logs a warning and falls back to today.
- Known gaps (not fixed): when duplicates were skipped, no alert emails went out for that batch (fixed by CT-043 in `ai/fix-043-email-new-alerts`; emails now go only to rows actually inserted). `MissingPayment` rows created by earlier buggy runs for pre-effective periods are not cleaned up (CT-044, needs approval). Case B updates amounts on RESOLVED records but does not reopen them. `statementPeriod` is still an unvalidated `z.string()` upstream (CT-035).
- Verification: mocked Prisma only. The `skipDuplicates` path relies on `@@unique([policyId, statementPeriod])` and is unverified against a real Postgres (CT-040).

### BUG-008 — Split rounding can overpay; negative FLAT split
- Severity: High · Status: FIXED in `ai/fix-005-split-rounding` (pending merge) · Backlog: CT-005 (DONE)
- Location: `backend/src/lib/reconciliation/splits.ts`
- Repro: total 0.01 at 50% → producer 0.01 + agency 0.01 = 0.02.
- Fixed: producer + agency equals the total exactly at 2dp (half-up applied once to the producer share; remainder to agency). Chargebacks are symmetric. FLAT split on a negative total is `sign × min(flat, |total|)`; previously the producer absorbed the whole chargeback (ADR-007, deliberate behaviour change). `-0` normalised to 0.
- Remaining float upstream (not fixed): `statements.ts` `totalAmount` float sum (BUG-014, CT-038); `producers.ts` PDF total float reduce (CT-042).

### BUG-009 — Cron endpoints public when JOB_SECRET unset
- Severity: Medium · Status: FIXED in `ai/fix-006-cron-auth` (pending merge) · Backlog: CT-006 (DONE)
- Location: `backend/src/routes/jobs.ts`, `backend/src/middleware/jobAuth.ts` (new), `env.ts` (JOB_SECRET still optional)
- Fixed: `requireJobSecret` on all four job routes. Fails closed with 503 when `JOB_SECRET` is unset or empty. Accepts `x-job-secret` or `Authorization: Bearer <secret>`; sha256 + `timingSafeEqual`; 401 otherwise (ADR-009).
- Deployment action: set `JOB_SECRET` in every environment and Vercel `CRON_SECRET` to the same value. Until then the cron endpoints return 503/401. The VPS has no cron trigger (CT-024).

### BUG-010 — "Review" link on statements list doesn't resume review
- Severity: Medium · Status: SUSPECTED · Backlog: CT-010
- Location: `frontend/src/app/(dashboard)/statements/page.tsx` (~L201) links `?review=<id>`; `statements/upload/page.tsx` ignores it.

### BUG-011 — `validateRequest` validates nothing for four statement/transaction schemas
- Severity: Medium · Status: FIXED in `ai/fix-036-request-validation` (f783edb, 5d947ad) · Backlog: CT-036 (DONE), CT-027 (DONE)
- Location: `backend/src/routes/statements.ts` (`statementRowUpdateSchema`, `batchUpdateStatementRowsSchema`, `confirmStatementSchema`); `backend/src/routes/transactions.ts` (`updateTransactionSchema`)
- Confirmed by test: `validateRequest` parses `{ body, query, params }`, but these schemas were not wrapped in `body:`, so validation was skipped. The rows-batch PATCH (bulk skip-all / un-skip-all in `ReviewTable`) returned 400 for every request because `rowIds` was validated at the top level. This was a user-visible bug.
- Fixed: the four schemas are wrapped in `body:`; invalid bodies return 400 `{ error: "Validation failed", issues }`. Row fields accept `null` for cleared cells. Batch PATCH normalizes `""` to null for `carrierId` and `matchedPolicyId`. `validateRequest` throws at route build if a schema is mis-shaped (ADR-010).
- Known gaps (not fixed): batch PATCH does not set `reviewStatus` CORRECTED when financial fields change, unlike single-row PATCH (CT-045). `updateTransactionSchema` rejects `notes: null` (no frontend caller).
- Expected (now met): schemas validate the request body; invalid bodies get 400.

### BUG-016 — CSV/Excel export formula injection
- Severity: Medium · Status: FIXED in `ai/fix-007-csv-injection` (328650c, 974e5bb) · Backlog: CT-007 (DONE)
- Location: `backend/src/utils/export.ts` (`transactionToCSVRow`, `transactionsToCSV`, `transactionsToExcel`, `reportToCSV`, `reportToExcel`); transaction export route `backend/src/routes/transactions.ts`; report export route `backend/src/routes/reports.ts`.
- Repro (found by code reading): a text cell (e.g. insured name, notes, carrier) starting with `=`, `+`, `-`, `@`, TAB or CR was written unescaped to CSV and xlsx, so spreadsheet apps could evaluate it as a formula. The xlsx cells were not neutralized.
- Fixed: new exported `escapeCsvCell` prefixes a single `'` to such strings and doubles embedded `"`. Numeric-looking strings (`^-?\d+(\.\d+)?$`) are not prefixed (ADR-011). xlsx string cells are neutralized cell by cell. Pinned by bypass-case tests in `utils/export.test.ts`.
- Known gaps: the vulnerable `xlsx@0.18.5` package itself is still present (CT-008, needs approval). A text cell such as insured name `-5` is not prefixed (accepted trade-off).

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
