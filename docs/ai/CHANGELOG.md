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

### Fixed
- Statement confirm can no longer double-post: a repeated confirm returns 409 and the claim is atomic. Verified with mocked Prisma only; real concurrency not yet tested (CT-001, ai/fix-001-confirm-integrity) — BUG-001
- Chargeback and negative amounts keep their sign, e.g. `(1,234.56)` becomes -1234.56 (CT-002, ai/fix-002-negative-amounts-period) — BUG-002
- AI-detected statement period is persisted on confirm instead of defaulting to the current month (CT-002, ai/fix-002-negative-amounts-period) — BUG-003
- Mutating routes listed in ADR-002 enforce a role guard; a VIEWER token no longer gets 200 on `PATCH /api/transactions/:id` (CT-003, ai/fix-003-authz-hardening) — BUG-004
- Deactivated users are rejected by the API, including cache hits; legacy cache entries are re-fetched (CT-003, ai/fix-003-authz-hardening) — BUG-006

### Security
- Untracked `e2e/storageState.json` (contained a Supabase session cookie; still present in git history — CT-026) (ai/chore-baseline-wip)
- Client-supplied `producerId` (CT-003, ai/fix-003-authz-hardening), statement `carrierId`/`matchedPolicyId` on upload, row PATCH, batch PATCH and confirm, and unscoped policy lookups (CT-001, ai/fix-001-confirm-integrity) must belong to the caller's agency. Foreign IDs are rejected. Existing rows saved before this change are not re-checked. — BUG-005

### Removed
- Untracked generated artifacts: `e2e/playwright-report/**`, `e2e/test-results/.last-run.json`, `repomix-output.xml` (ai/chore-baseline-wip)
