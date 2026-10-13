# Backlog

> Owner: product-manager. IDs `CT-###` are never reused. Status: TODO · IN PROGRESS · REVIEW · DONE · BLOCKED.
> `NEEDS APPROVAL` = adds dependency / migration / public API change / `.github` or prod config — pause for user.

## Cycle 1 (approved 2026-10-14)
| ID | Type | Sev | Effort | Status | Branch | Summary |
|---|---|---|---|---|---|---|
| CT-000 | chore | — | S | TODO | `ai/chore-000-test-harness` | Backend vitest harness (dep approved, ADR-001) |
| CT-003 | security | High | M | TODO | `ai/fix-003-authz-hardening` | Reject inactive users; role guards per ADR-002; validate `producerId` ownership |
| CT-001 | bug | Critical | M | TODO | `ai/fix-001-confirm-integrity` | Atomic, status-guarded statement confirm; agency-check client IDs |
| CT-002 | bug | Critical | S | TODO | `ai/fix-002-negative-amounts-period` | Keep sign on chargebacks; persist statement period; clamp confidence |

Order: CT-000 → merged into baseline → CT-003 ∥ CT-002 → CT-001 (branches from reviewed CT-003; both touch `statements.ts`).

### CT-000 — Backend test harness
- AC: `npm test -w backend` runs vitest and exits 0; `backend/vitest.config.ts`; pure helpers (`parseNumber`, `normalizeDate`, `applyRule`, `calculateExpectedCommission`) exported or moved to small `*-utils.ts` modules with no behaviour change; at least one smoke test per helper documenting **current** behaviour; tsc + builds pass.
- Files: `backend/package.json`, `backend/vitest.config.ts`, `backend/src/lib/openai/parser.ts`, `backend/src/lib/reconciliation/{splits,engine}.ts`.

### CT-003 — Authorization hardening (BUG-004, BUG-006, part of BUG-005)
- AC: `requireAuth` selects `isActive` and returns 403 for inactive users (cache path too); `requireRole("ADMIN","PRODUCER")` on statement upload/row PATCH/batch PATCH/confirm, transaction PATCH, missing-payment PATCH; `requireRole("ADMIN")` on split-rule create/delete and schedule delete; `producerId` validated against agency in `policies.ts` create/update and `transactions.ts` PATCH (400 if foreign); 403 body no longer includes caller's current role; unit tests for middleware with mocked prisma/redis.
- Files: `backend/src/middleware/auth.ts`, `routes/{statements,transactions,missing-payments,producers,carriers,policies}.ts`.
- Note: tests are mocked — they prove guard logic, not real concurrency.

### CT-001 — Statement confirm integrity (BUG-001, rest of BUG-005)
- AC: confirm only from `NEEDS_REVIEW`; inside the confirm `$transaction`, `tx.statement.updateMany({ where: { id, agencyId, parseStatus: "NEEDS_REVIEW" }, data: { parseStatus: "CONFIRMED" } })` must return `count === 1`, else 409; all posting in the same transaction (failure rolls back the claim); body `carrierId` agency-checked and used in-transaction; `matchedPolicyId`/`carrierId` validated on row PATCH + batch PATCH; `policy.findMany` lookups scoped by `agencyId`; mocked-prisma test proves 2nd confirm → 409. **No schema migration** — if a unique key is needed, write ADR and ask user.
- Files: `backend/src/routes/statements.ts` (+ extracted helper module if needed).

### CT-002 — Chargebacks & statement period (BUG-002, BUG-003)
- AC: Zod transforms and `parseNumber` preserve sign for `(1,234.56)`, `-12`, `12.00-`, `$(5.00)`; AI `statementPeriod` validated as `YYYY-MM` and persisted in `processStatementAsync`; confirm rejects invalid period with 400; `confidenceScore` clamped to [0,1]; table-driven tests written first and shown failing.
- Files: `backend/src/lib/openai/parser.ts`, `backend/src/routes/statements.ts` (`processStatementAsync` only — coordinate with CT-001/003 on merge).

## Later cycles (prioritized)
| ID | Type | Sev | Effort | Summary | Notes |
|---|---|---|---|---|---|
| CT-004 | bug | High | M | Reconciliation: round expected to 2dp before compare; `createMany({ skipDuplicates })`; historical policy year; reopen resolved on Case B | `lib/reconciliation/engine.ts` |
| CT-005 | bug | High | S | Split rounding drift (allocate remainder) and negative FLAT split | `splits.ts` |
| CT-006 | security | Medium | S | Cron auth: fail closed, `timingSafeEqual`, accept `Authorization: Bearer` (Vercel) | `routes/jobs.ts`, `env.ts` |
| CT-007 | security | Medium | S | CSV export: escape `"`, neutralize leading `= + - @` | `utils/export.ts` |
| CT-008 | security | High | M | Replace `xlsx@0.18.5` | NEEDS APPROVAL (dep) |
| CT-009 | security | Critical | S | Upgrade `next` past advisory; `multer` > 2.2.0; `npm audit fix` | NEEDS APPROVAL (dep versions) |
| CT-010 | bug | Medium | M | Frontend: resume review via `/statements/upload?review=<id>` | BUG-010 |
| CT-011 | bug | Medium | S | `ParseProgress` timeout + error state; `ReviewTable` `isError` | frontend |
| CT-012 | bug | Medium | S | `requireActivePlan` checks `agency.isActive`; apply to upload/producers/team | |
| CT-013 | security | Medium | M | Parser: cap/validate LLM-supplied regexes (ReDoS) | `parser.ts:238,247` |
| CT-014 | bug | High | M | Parser: quoted CSV fields; preserve chunk order; flag dropped chunks | `parser.ts` |
| CT-015 | security | Medium | S | Sanitize upload filename in storage path | `statements.ts` |
| CT-016 | security | Medium | S | Rate limiters fail closed in prod / in-memory fallback | `rateLimiter.ts` |
| CT-017 | security | Low | S | Guard `wipe_db.js` against non-local DBs | |
| CT-018 | bug | Medium | S | Webhook: event-id idempotency; unknown variant ≠ TRIAL | `webhooks.ts` |
| CT-019 | chore | — | S | Frontend: uploads via `apiFetch`; remove direct `fetch` in `ProducerStatement.tsx`/`exportReport` | |
| CT-020 | chore | — | M | ESLint for backend + frontend | NEEDS APPROVAL (deps) |
| CT-021 | chore | — | S | CI check workflow (tsc + test + build) before deploy | NEEDS APPROVAL (`.github/`) |
| CT-022 | security | Medium | S | helmet + Next security headers | NEEDS APPROVAL (dep) |
| CT-023 | feat | Medium | M | Role-aware frontend UI (hide admin actions for PRODUCER/VIEWER) | |
| CT-024 | ops | Medium | S | Trigger cron jobs on VPS deployment | NEEDS APPROVAL (prod config) |
| CT-025 | chore | Low | S | Fix `e2e` `test` script; refresh PRD status table | |
| CT-026 | security | High | — | Purge `e2e/storageState.json` from git history | **User action** (history rewrite); revoke done by user |
