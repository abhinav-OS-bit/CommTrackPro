# Decisions (ADR log)

> Owner: architect. Decisions before 2026-10 are in [`.agents/decision-log.md`](../../.agents/decision-log.md).
> Status: PROPOSED (awaiting user) · ACCEPTED · SUPERSEDED.

## ADR-000 — Baseline branch for uncommitted 2026-08-25 work
- Date: 2026-10-14 · Status: ACCEPTED (user)
- Context: `main` had 65 uncommitted changes (session fixes + reformat + generated artifacts). AI team may not commit to `main`.
- Decision: commit them on `ai/chore-baseline-wip` in four commits (untrack session file → WIP fixes → untrack generated artifacts → bootstrap). All cycle branches derive from it. User merges to `main` when ready.
- Consequences: `main` working tree is clean at 2a8b99c; every AI branch includes the WIP.

## ADR-001 — vitest as backend unit test runner
- Date: 2026-10-14 · Status: ACCEPTED (user)
- Context: no unit tests exist; e2e is destructive (truncates DB) and needs real Supabase.
- Decision: add `vitest` as a backend devDependency; tests in `backend/src/**/*.test.ts`; external services (Prisma, Redis, Supabase, AI) are mocked.
- Consequences: fast, safe gate. Mocked Prisma cannot prove real DB concurrency/transaction semantics — tests prove guard logic only.
- Alternatives rejected: `node:test` (weaker mocking), no tests (violates quality gates).

## ADR-002 — Role matrix for mutating endpoints
- Date: 2026-10-14 · Status: ACCEPTED (user)
- Decision:
  | Action | Roles |
  |---|---|
  | Statement upload, row PATCH, batch PATCH, confirm | ADMIN, PRODUCER |
  | Transaction PATCH, missing-payment PATCH | ADMIN, PRODUCER |
  | Split rules, commission schedules, carriers, team, billing | ADMIN |
  | Everything mutating | never VIEWER |
- **Known risk (accepted by user):** a PRODUCER can confirm statements and edit transactions, i.e. post ledger entries that feed their own split calculations. Mitigation later: audit trail / ADMIN approval (not in cycle 1).
- Consequences: behaviour change for VIEWER/PRODUCER on previously unguarded routes (403 where they used to succeed).

## ADR-003 — Confirm idempotency without schema change
- Date: 2026-10-14 · Status: ACCEPTED (user)
- Context: confirm double-posts; `ParseStatus` enum has no intermediate state; cycle 1 forbids migrations.
- Decision: claim inside the confirm `$transaction` via `updateMany({ where: { id, agencyId, parseStatus: "NEEDS_REVIEW" }, data: { parseStatus: "CONFIRMED" } })`; `count !== 1` → 409; all posting in the same transaction so failure rolls back the claim.
- Consequences: relies on Postgres row-level locking of the conditional update; no new enum value. If a DB unique key is later judged necessary, a new ADR goes to the user first.

## ADR-004 — Bulk raw-SQL row linking in confirm
- Date: 2026-10-14 · Status: ACCEPTED (orchestrator)
- Context: confirm must link many statement rows to the transactions it creates. Per-row updates are slow for large statements. Prisma's typed API has no bulk "update each row to its matching transaction" call.
- Decision: link rows to transactions in one tagged `$executeRaw` per chunk, using `unnest` over the id arrays. Chunks are 5000 rows. Runs inside the confirm `$transaction`. Rows are updated only by `id IN` the rows posted in that confirm.
- Consequences: **the raw SQL has not been run against a real Postgres.** Mocked-Prisma tests (ADR-001) cannot check SQL semantics, parameter types or the `unnest` join. Until CT-040 exists and passes, treat the bulk link as unverified. Mitigation: CT-040 (integration test against a disposable Postgres, never the real database). CT-040 needs user approval because it needs a test database.

## ADR-005 — validateRequest schema wrapping deferred (CT-036); handlers type-check ids themselves
- Date: 2026-10-14 · Status: SUPERSEDED by ADR-010 (orchestrator)
- Context: `validateRequest` parses `{ body, query, params }`, but four schemas (`statementRowUpdateSchema`, `batchUpdateStatementRowsSchema`, `confirmStatementSchema`, `updateTransactionSchema`) are not wrapped in `body:`, so their validation is a no-op (BUG-011, CT-027/CT-036). Fixing the wrapping changes which requests are accepted, which is outside cycle 1 scope.
- Decision: defer the fix to CT-036. In the meantime, ID and producer/carrier fields are type-checked and agency-scoped inside the handlers (`utils/id-input.ts`, CT-001 and CT-003 checks).
- Consequences: other body fields on those four routes are not schema-validated until CT-036. Rows-batch PATCH may already always return 400 because `rowIds` is required at top level; this must be verified in CT-036.
- Superseded: CT-036 wrapped all four schemas in `body:` and the deferral is over. See ADR-010.

## ADR-007 — FLAT split on negative totals: producer bears at most the flat amount, sign-aware
- Date: 2026-10-14 · Status: ACCEPTED (orchestrator)
- Context: for a chargeback (negative total), the FLAT branch of `applyRule` set the producer share to the flat amount with the sign dropped, so the producer absorbed the entire chargeback regardless of its size (CT-005, BUG-008).
- Decision: for a negative total, producer = sign × min(flat, |total|), with the flat value rounded to 2dp. The same cap as the positive case applies.
- Consequences: **deliberate behaviour change.** Producer chargeback totals on statements, PDFs and reports are smaller than before. The agency's share of chargebacks increases correspondingly. Historical stored `producerAmount` values are not recomputed.

## ADR-008 — UTC for all period and policy-year date math
- Date: 2026-10-14 · Status: ACCEPTED (orchestrator)
- Context: effective dates are stored as UTC midnight. Local-time getters shift a date by a day or a month on servers east or west of UTC, so a policy can land in the wrong month or policy year (BUG-007, CT-004). Tests passed under TZ=UTC, America/New_York and Asia/Kolkata.
- Decision: period and policy-year math in the reconciliation engine and `calculatePolicyYear` use UTC getters. `periodEndDate("YYYY-MM")` returns the UTC end of the period. `calculatePolicyYear(effectiveDate, asOf = now)` gets the policy year as of a given date. The default `now` reads use UTC getters too.
- Consequences: callers that rely on the default (`forecast.ts`, `jobs.ts`) pick up UTC behaviour without code changes there. Other local-time period code is **not** changed by this decision and still needs review (for example `routes/missing-payments.ts` ~L247, `routes/statements.ts` ~L1073 and ~L1199, `routes/dashboard.ts`, `routes/producers.ts`, `routes/reports.ts`, `routes/forecast.ts` current-period string). A malformed statement period logs a warning and falls back to today.

## ADR-009 — Job endpoints fail closed; JOB_SECRET stays optional in env.ts; Bearer accepted for Vercel
- Date: 2026-10-14 · Status: ACCEPTED (orchestrator)
- Context: `/api/jobs/*` was public when `JOB_SECRET` was unset, and the check compared only `x-job-secret` with `!==` (BUG-009, CT-006). Vercel Cron sends `Authorization: Bearer $CRON_SECRET`, not a custom header.
- Decision: `requireJobSecret` returns 503 when `JOB_SECRET` is unset or empty. It accepts `x-job-secret` or `Authorization: Bearer`, compares sha256 digests with `timingSafeEqual`, and returns 401 otherwise. `JOB_SECRET` stays `optional()` in `env.ts`, so the server still boots without it; only the job endpoints are disabled.
- Consequences: deployment action required. Set `JOB_SECRET` in every environment and Vercel `CRON_SECRET` to the same value, or every cron endpoint returns 503/401. The VPS has no cron trigger (CT-024), so no job runs there. Making `JOB_SECRET` required at boot would be a separate decision.

## ADR-010 — validateRequest shape guard throws at route build
- Date: 2026-10-14 · Status: ACCEPTED (orchestrator)
- Context: `validateRequest` parses `{ body, query, params }`. A schema with any other top-level key validates nothing, and the four affected schemas were silently skipped (BUG-011, CT-036, CT-027). ADR-005 deferred the wrapping fix. Wrapping alone does not stop a future schema from repeating the mistake.
- Decision: `assertRequestSchemaShape` runs when `validateRequest(schema)` is called, which is at route build (module import, server start). It throws if the schema has no keys or any key other than `body`, `query` or `params`. The four schemas are wrapped in `body:`. The shape test in `routes/validation.test.ts` loads `routes/index.ts`, so every mounted router is checked.
- Consequences: a mis-shaped schema now stops the server from starting instead of silently passing requests. This is deliberate. Invalid bodies on the four routes now return 400 `{ error: "Validation failed", issues }`, so requests that were accepted before can now be rejected (for example a row PATCH with an unknown `parsedPaymentType` or a string `parsedPremium`). Supersedes the deferral in ADR-005.

## ADR-011 — Export cells: numeric-looking strings are not prefixed; others starting with = + - @ TAB CR get a leading apostrophe
- Date: 2026-10-14 · Status: ACCEPTED (orchestrator)
- Context: transaction and report CSV/Excel exports wrote cell text unescaped, so text starting with `=`, `+`, `-`, `@`, TAB or CR can run as a formula in Excel or Sheets (BUG-016, CT-007). Amounts exported as numbers (for example `-12.50`) must stay numeric and readable.
- Decision: `escapeCsvCell` (CSV) and `neutralizeSheet` (xlsx string cells) prefix a single `'` to strings that start with `= + - @`, TAB or CR, unless the string matches `^-?\d+(\.\d+)?$`. CSV cells are wrapped in `"` with embedded `"` doubled. null and undefined export as `""`.
- Consequences: legitimate text starting with `+`, `-` or `@` (for example `+1 555…`, `-Smith`, `@home`) now shows the leading `'`. A text cell whose whole value looks numeric (for example insured name `-5`) is not prefixed. This is an accepted trade-off. The xlsx package itself is still vulnerable (CT-008); this decision does not replace it.
