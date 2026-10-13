# Changelog

All notable changes made by the AI team. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Each entry names its backlog ID and branch.

## [Unreleased]

### Added
- AI team bootstrap: `.claude/agents/` roster, `docs/ai/` shared memory, `CLAUDE.md` (ai/chore-baseline-wip)
- Backend Vitest harness; `npm test -w backend` runs 136 tests (1 todo). Pure helpers `parseNumber`, `normalizeDate`, `applyRule`, `calculateExpectedCommission` exported with no behaviour change (CT-000, ai/chore-000-test-harness)
- `parseSignedAmount` in `lib/openai/parser.ts`: keeps the sign for `(1,234.56)`, `$(5.00)`, `12.00-`, `-12`; garbage or embedded hyphen returns null (CT-002, ai/fix-002-negative-amounts-period)
- `lib/statementPeriod.ts` (`normalizeStatementPeriod`, `resolveStatementPeriod`) for `YYYY-MM` statement periods (CT-002, ai/fix-002-negative-amounts-period)
- `lib/statements/confirm.ts`: confirm posting helper with an atomic status claim and bulk row-to-transaction linking (CT-001, ai/fix-001-confirm-integrity)
- `utils/id-input.ts`: validates client-supplied ID input (CT-003, ai/fix-003-authz-hardening)
- `middleware/jobAuth.ts` `requireJobSecret`: guards all `/api/jobs/*` routes (CT-006, ai/fix-006-cron-auth)
- `calculatePolicyYear(effectiveDate, asOf?)` and exported `periodEndDate("YYYY-MM")` (CT-004, ai/fix-004-reconciliation-engine)
- `escapeCsvCell` in `utils/export.ts`: the shared CSV cell escaper for transaction and report exports; it also neutralizes formula-like text (CT-007, ai/fix-007-csv-injection)
- `assertRequestSchemaShape` in `middleware/validate.ts`: `validateRequest` throws at route build if a schema has top-level keys other than `body`, `query` or `params` (CT-036, ai/fix-036-request-validation)
- `routes/validation.test.ts`: request schema tests; the shape check loads `routes/index.ts`, so every mounted router is checked (CT-036, ai/fix-036-request-validation)

### Changed
- Statement confirm is accepted only from `NEEDS_REVIEW`; any other status returns 409 (CT-001, ai/fix-001-confirm-integrity)
- Statement confirm runs all posting inside one transaction; a failure rolls back the status claim (CT-001, ai/fix-001-confirm-integrity)
- Row-to-transaction linking on confirm uses bulk raw SQL in 5000-row chunks. Not yet run against a real Postgres; see ADR-004 and CT-040 (CT-001, ai/fix-001-confirm-integrity)
- Statement confirm returns 400 `Invalid statement period` when the stored period is not a valid `YYYY-MM` (CT-002, ai/fix-002-negative-amounts-period)
- AI-detected statement period is saved only when the statement has none; a user-chosen period is kept (CT-002, ai/fix-002-negative-amounts-period)
- AI `confidenceScore` is clamped to [0, 1] (CT-002, ai/fix-002-negative-amounts-period)
- Inactive users receive 403 on every authenticated route, including cached sessions (CT-003, ai/fix-003-authz-hardening)
- Behaviour change: VIEWER and PRODUCER now receive 403 on newly guarded routes per ADR-002. VIEWER: all of the listed mutating routes. PRODUCER: split-rule create/delete, commission schedule delete, producer statement send. (CT-003, ai/fix-003-authz-hardening)
- Role guards added: statement upload, row PATCH, batch PATCH and confirm (ADMIN, PRODUCER); transaction PATCH and missing-payment PATCH (ADMIN, PRODUCER); split-rule create/delete, schedule delete and producer statement send (ADMIN) (CT-003, ai/fix-003-authz-hardening)
- The 403 response body no longer includes the caller's current role (CT-003, ai/fix-003-authz-hardening)
- `producerId` on policy create/update and transaction PATCH must belong to the caller's agency; otherwise 400 `{ error: "Invalid producerId" }`. Non-string values also return 400 (CT-003, ai/fix-003-authz-hardening)
- Reconciliation: expected commission is rounded to 2dp (ROUND_HALF_UP) before comparison, so unchanged records are no longer rewritten on every run (CT-004, ai/fix-004-reconciliation-engine)
- Reconciliation: policy year is computed as of the end of the statement period; policies effective after the period are skipped (CT-004, ai/fix-004-reconciliation-engine)
- Reconciliation: all period and policy-year date math is UTC (effective dates are stored as UTC midnight). `calculatePolicyYear` defaults to UTC getters. A malformed statement period logs a warning and falls back to today (CT-004, ai/fix-004-reconciliation-engine)
- Splits: producer and agency amounts sum to the total exactly at 2dp; the rounding remainder goes to the agency. Chargebacks are rounded symmetrically. FLAT values are rounded to 2dp (CT-005, ai/fix-005-split-rounding)
- Behaviour change: a FLAT split on a negative (chargeback) total is now `sign × min(flat, |total|)`. The producer no longer absorbs the whole chargeback, so producer chargeback totals on statements, PDFs and reports are smaller than before (ADR-007) (CT-005, ai/fix-005-split-rounding)
- Behaviour change: transaction and report CSV/Excel text cells that start with `=`, `+`, `-`, `@`, TAB or CR get a leading `'`. Legitimate text such as `+1 555…`, `-Smith` or `@home` now shows the `'` in exports. Numeric-looking values such as `-12.50` are not prefixed (CT-007, ai/fix-007-csv-injection; ADR-011)
- Behaviour change: `PATCH /api/statements/:id/rows/:rowId`, `PATCH /api/statements/:id/rows-batch`, `POST /api/statements/:id/confirm` and `PATCH /api/transactions/:id` now validate the request body. Invalid bodies return 400 `{ error: "Validation failed", issues }` (CT-036, CT-027, ai/fix-036-request-validation; ADR-010)
- Statement row PATCH and batch PATCH accept `null` for cleared fields (`parsed*` fields, `parsedPaymentType`, `matchedPolicyId`, `carrierId`); confirm accepts `carrierId: null` (CT-036, ai/fix-036-request-validation)
- Transaction PATCH: a non-string `producerId` now returns 400 `Validation failed`. Foreign or unknown IDs still return 400 `Invalid producerId` (CT-036, ai/fix-036-request-validation)
- Batch row PATCH converts `""` to null for `carrierId` and `matchedPolicyId`, as the single-row PATCH does (CT-036, ai/fix-036-request-validation)
- Reconciliation: `created` counts the rows returned by `createManyAndReturn({ skipDuplicates: true })`. A warning is logged when some rows were skipped as duplicates (CT-043, ai/fix-043-email-new-alerts)

### Fixed
- Statement confirm can no longer double-post: a repeated confirm returns 409 and the claim is atomic. Verified with mocked Prisma only; real concurrency not yet tested (CT-001, ai/fix-001-confirm-integrity) — BUG-001
- Chargeback and negative amounts keep their sign, e.g. `(1,234.56)` becomes -1234.56 (CT-002, ai/fix-002-negative-amounts-period) — BUG-002
- AI-detected statement period is persisted on confirm instead of defaulting to the current month (CT-002, ai/fix-002-negative-amounts-period) — BUG-003
- Mutating routes listed in ADR-002 enforce a role guard; a VIEWER token no longer gets 200 on `PATCH /api/transactions/:id` (CT-003, ai/fix-003-authz-hardening) — BUG-004
- Deactivated users are rejected by the API, including cache hits; legacy cache entries are re-fetched (CT-003, ai/fix-003-authz-hardening) — BUG-006
- Reconciliation no longer rewrites unchanged `MissingPayment` records on every run (2dp compare) (CT-004, ai/fix-004-reconciliation-engine) — BUG-007
- Reconciliation uses `createMany({ skipDuplicates: true })` and counts `created` from the result, so a duplicate no longer aborts the batch with P2002. Relies on `@@unique([policyId, statementPeriod])`; not yet verified against a real Postgres (CT-004, ai/fix-004-reconciliation-engine) — BUG-007
- Split rounding can no longer overpay a cent; e.g. total 0.01 at 50% gives 0.01 producer + 0.00 agency (CT-005, ai/fix-005-split-rounding) — BUG-008
- Bulk statement row PATCH (`rows-batch`, used by skip-all and un-skip-all in `ReviewTable`) returned 400 for every request because `rowIds` was validated at the top level. It now works, and the four unvalidated request schemas are validated (CT-036, ai/fix-036-request-validation) — BUG-011
- Reconciliation: a batch with a skipped duplicate sent no alert emails, so its genuinely new missing payments were never emailed. Emails now go only to rows actually inserted (CT-043, ai/fix-043-email-new-alerts) — follow-up to BUG-007
- Report CSV showed the literal text `null` or `undefined` for empty fields; empty fields now export as `""` (CT-007, ai/fix-007-csv-injection)

### Security
- CSV/Excel formula injection: transaction and report exports neutralize text cells that start with `= + - @`, TAB or CR, and double embedded `"` (CT-007, ai/fix-007-csv-injection) — BUG-016. The vulnerable `xlsx@0.18.5` package is still present (CT-008)
- Untracked `e2e/storageState.json` (contained a Supabase session cookie; still present in git history — CT-026) (ai/chore-baseline-wip)
- Client-supplied `producerId` (CT-003, ai/fix-003-authz-hardening), statement `carrierId`/`matchedPolicyId` on upload, row PATCH, batch PATCH and confirm, and unscoped policy lookups (CT-001, ai/fix-001-confirm-integrity) must belong to the caller's agency. Foreign IDs are rejected. Existing rows saved before this change are not re-checked. — BUG-005
- Job endpoints (`/api/jobs/check-renewals`, `weekly-summary`, `update-policy-years`, `keep-alive`) fail closed: 503 when `JOB_SECRET` is unset, 401 on a wrong secret. The secret is compared with `timingSafeEqual`; `Authorization: Bearer <secret>` (Vercel Cron) is accepted as well as `x-job-secret` (CT-006, ai/fix-006-cron-auth) — BUG-009 (ADR-009)
- **Deployment action required:** set `JOB_SECRET` in every environment and Vercel `CRON_SECRET` to the same value. Until this is done, every cron endpoint (including keep-alive) returns 503 or 401. The VPS still has no cron trigger (CT-024).

### Removed
- Untracked generated artifacts: `e2e/playwright-report/**`, `e2e/test-results/.last-run.json`, `repomix-output.xml` (ai/chore-baseline-wip)
