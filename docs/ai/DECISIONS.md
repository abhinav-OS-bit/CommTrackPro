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
- Date: 2026-10-14 · Status: ACCEPTED (orchestrator)
- Context: `validateRequest` parses `{ body, query, params }`, but four schemas (`statementRowUpdateSchema`, `batchUpdateStatementRowsSchema`, `confirmStatementSchema`, `updateTransactionSchema`) are not wrapped in `body:`, so their validation is a no-op (BUG-011, CT-027/CT-036). Fixing the wrapping changes which requests are accepted, which is outside cycle 1 scope.
- Decision: defer the fix to CT-036. In the meantime, ID and producer/carrier fields are type-checked and agency-scoped inside the handlers (`utils/id-input.ts`, CT-001 and CT-003 checks).
- Consequences: other body fields on those four routes are not schema-validated until CT-036. Rows-batch PATCH may already always return 400 because `rowIds` is required at top level; this must be verified in CT-036.

## ADR-006 — Unattended daily runner; all autonomous work on branch `claude`
- Date: 2026-10-14 · Status: ACCEPTED (user)
- Context: the user wants the agent flow to run 9am-5pm daily on their Mac, with updates and approvals through the Claude mobile app (Remote Control + push), and full in-repo permission on one branch.
- Decision: autonomous work commits only to branch `claude` (cut from `ai/fix-001-confirm-integrity`), one commit per backlog item, replacing the per-item `ai/<type>-<id>-<slug>` rule for runner work. Still forbidden: commits to `main`, push, PRs, e2e runs, DB wipe, migrations, secrets. `.claude/hooks/guard.sh` enforces these; `permissions.deny` backs it up. The pause list in CLAUDE.md still applies: the runner parks the item and push-notifies instead of guessing.
- Consequences: `claude` accumulates all runner commits; the user reviews and merges or cherry-picks. Runner files live in `ops/runner/`; the Mac must stay on and logged in. WhatsApp was declined for now (possible later via a Twilio bridge).
