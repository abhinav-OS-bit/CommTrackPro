# Backlog

> Owner: product-manager. IDs `CT-###` are never reused. Status: TODO · IN PROGRESS · REVIEW · DONE · BLOCKED.
> `NEEDS APPROVAL` = adds dependency / migration / public API change / `.github` or prod config — pause for user.

## Cycle 1 (approved 2026-10-14)
| ID | Type | Sev | Effort | Status | Branch | Summary |
|---|---|---|---|---|---|---|
| CT-000 | chore | — | S | DONE (merged into baseline) | `ai/chore-000-test-harness` | Backend vitest harness (dep approved, ADR-001) |
| CT-003 | security | High | M | DONE | `ai/fix-003-authz-hardening` | Reject inactive users; role guards per ADR-002; validate `producerId` ownership |
| CT-001 | bug | Critical | M | DONE | `ai/fix-001-confirm-integrity` | Atomic, status-guarded statement confirm; agency-check client IDs |
| CT-002 | bug | Critical | S | DONE | `ai/fix-002-negative-amounts-period` | Keep sign on chargebacks; persist statement period; clamp confidence |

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

## Cycle 2 (approved 2026-10-14)
| ID | Type | Sev | Effort | Status | Branch | Summary |
|---|---|---|---|---|---|---|
| CT-004 | bug | High | M | DONE | `ai/fix-004-reconciliation-engine` (c877901, fdd0bef) | Reconciliation: 2dp compare; `createMany({ skipDuplicates })`; policy year as of statement period end; UTC period math (BUG-007) |
| CT-005 | bug | High | S | DONE | `ai/fix-005-split-rounding` (8fe581a, 3a3c831) | Split rounding sums exactly to total; sign-aware FLAT split on chargebacks (BUG-008) |
| CT-006 | security | Medium | S | DONE | `ai/fix-006-cron-auth` (b9f1ec0) | Job endpoints fail closed (503 without `JOB_SECRET`); timing-safe check; accepts `Authorization: Bearer` (BUG-009) |

Order: CT-004 ∥ CT-005 ∥ CT-006 (all based on `ai/chore-baseline-wip`, independent of the cycle-1 fix branches). Rehearsal merge: `ai/integration-cycle2` = `ai/integration-cycle1` + the three branches, no conflicts. Not intended to be merged as-is; user decides.

**Deployment action (CT-006):** set `JOB_SECRET` in every environment, and set Vercel `CRON_SECRET` to the same value (Vercel Cron sends `Authorization: Bearer $CRON_SECRET`). Without this, all job endpoints return 503/401.

### CT-004 — Reconciliation engine (BUG-007)
- AC: expected commission rounded to 2dp (ROUND_HALF_UP) before compare; unchanged records not rewritten; `createMany({ skipDuplicates: true })` with `created = result.count`; policy year computed as of the end of the statement period; policies effective after the period skipped; malformed period logs a warning and falls back to today; period/policy-year math in UTC. Reopen/resolve logic and emails unchanged.
- Known gaps (see CT-044; the duplicate-email gap was fixed by CT-043): stale `MissingPayment` rows from earlier runs not cleaned up; Case B updates amounts on RESOLVED records but does not reopen them; `statementPeriod` is still an unvalidated `z.string()` upstream (CT-035).
- Files: `backend/src/lib/reconciliation/engine.ts`, `backend/src/lib/policyYear.ts` (`calculatePolicyYear` gains `asOf`).
- Note: tests are mocked. `skipDuplicates` relies on `@@unique([policyId, statementPeriod])` and is not verified against real Postgres (CT-040).

### CT-005 — Split rounding (BUG-008)
- AC: producer + agency net === total exactly at 2dp; half-up applied once to the producer share (magnitude); remainder to agency; chargebacks symmetric; FLAT split on a negative total = sign × min(flat, |total|); FLAT value rounded to 2dp; `-0` normalised to 0.
- **Behaviour change (ADR-007):** producer chargeback totals on statements, PDFs and reports become smaller than before (the producer used to absorb the entire chargeback).
- Remaining float upstream (CT-038, CT-042): `statements.ts` `totalAmount` float sum; `producers.ts` PDF total float reduce.
- Files: `backend/src/lib/reconciliation/splits.ts`.

### CT-006 — Cron auth (BUG-009)
- AC: new `backend/src/middleware/jobAuth.ts` `requireJobSecret` on `check-renewals`, `weekly-summary`, `update-policy-years`, `keep-alive`; 503 when `JOB_SECRET` unset/empty (fails closed; `JOB_SECRET` stays optional in `env.ts` to avoid boot failure, ADR-009); accepts `x-job-secret` or `Authorization: Bearer`; sha256 + `timingSafeEqual`; 401 otherwise.
- Files: `backend/src/middleware/jobAuth.ts`, `backend/src/routes/jobs.ts`.

## Cycle 3 (approved 2026-10-14)
| ID | Type | Sev | Effort | Status | Branch | Summary |
|---|---|---|---|---|---|---|
| CT-007 | security | Medium | S | DONE | `ai/fix-007-csv-injection` (328650c, 974e5bb) | CSV/Excel export formula injection: `escapeCsvCell` for transaction and report exports; xlsx string cells neutralized (BUG-016, ADR-011) |
| CT-036 | bug | Medium | S | DONE | `ai/fix-036-request-validation` (f783edb, 5d947ad) | Wrap `statementRowUpdateSchema`, `batchUpdateStatementRowsSchema`, `confirmStatementSchema`, `updateTransactionSchema` in `body:` so `validateRequest` validates (BUG-011, ADR-005 superseded by ADR-010). Batch PATCH normalizes `""` to null |
| CT-027 | bug | Medium | S | DONE | `ai/fix-036-request-validation` (f783edb) | `updateTransactionSchema` not wrapped in `body:` (`transactions.ts`); delivered with CT-036 |
| CT-043 | bug | Medium | S | DONE | `ai/fix-043-email-new-alerts` (5a983cd; stacked on `ai/fix-004-reconciliation-engine`) | Reconciliation emails only rows actually inserted: `createManyAndReturn({ skipDuplicates: true })` (follow-up to CT-004) |
| CT-045 | bug | Low | S | TODO | — | Batch row PATCH (`rows-batch`) does not set `reviewStatus` CORRECTED when financial fields change; single-row PATCH does. Found in CT-036 review (`statements.ts`) |

Order: CT-007 (on baseline) ∥ CT-036 (on `ai/integration-cycle1`) ∥ CT-043 (on `ai/fix-004-reconciliation-engine`). Merge order: CT-004 before CT-043; CT-001/002/003 before CT-036.
Rehearsal merge: `ai/integration-cycle3` = `ai/integration-cycle2` + CT-007 + CT-043 + CT-036, no conflicts. Not intended to be merged as-is; user decides.

Known gaps after cycle 3: `updateTransactionSchema` rejects `notes: null` (no frontend caller). The upload metadata schema is still parsed inside its handler (unchanged). Export escaping does not fix the vulnerable `xlsx@0.18.5` itself (CT-008).

### CT-036 — Request schema wrapping (BUG-011, CT-027)
- AC: `validateRequest` schemas wrap fields in `body:` (`statements.ts`, `transactions.ts`); invalid bodies return 400 `{ error: "Validation failed", issues }`; the rows-batch PATCH (`rows-batch`) accepts a valid body; row fields accept `null` for cleared cells; `validateRequest` throws at route build for a mis-shaped schema (ADR-010); shape test loads `routes/index.ts` so every mounted router is checked.
- Verified by test: rows-batch PATCH returned 400 for every request before the fix.

### CT-043 — Alerts for newly inserted rows only
- AC: `createManyAndReturn({ skipDuplicates: true, select: { policyId, expectedAmount } })`; emails sent only for returned rows; `created` = returned count; duplicate warning when fewer rows return; no new queries for email data.
- Note: relies on `@@unique([policyId, statementPeriod])` (CT-040 for a real Postgres check).

## Later cycles (prioritized)
| ID | Type | Sev | Effort | Summary | Notes |
|---|---|---|---|---|---|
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
| CT-028 | security | Medium | S | `requireAuth` calls `next()` without `dbUser` on DB error; inactive users may reach routes with own lookups (`/me`, `/profile`, onboarding). Return 503 | `middleware/auth.ts:186-189` |
| CT-029 | security | Low | S | `PATCH /onboarding/complete` lets VIEWER flip `onboardingCompleted` (ADR-002 "never VIEWER") | `onboarding.ts:138` |
| CT-030 | bug | Medium | S | Frontend: deactivated user gets 403 on `/me` and sees broken dashboard instead of sign-out; `useUser.ts:31`, `api.ts:63` | |
| CT-031 | chore | Low | S | `settings/page.tsx:453` says PRODUCER "Cannot modify agency data" — contradicts ADR-002; update copy | |
| CT-032 | bug | Low | S | Deactivated producers can still be assigned (`policies.ts`, `transactions.ts`) | |
| CT-033 | security | Low | S | Cache race: in-flight `requireAuth` can re-cache `isActive:true` after `invalidateUserCache` (≤5 min) | `auth.ts:177`, `team.ts:247` |
| CT-034 | test | Low | S | Tests for producerId 400 paths and inactive user on `requireRole` fallback path | |
| CT-035 | bug | Medium | S | Upload `statementPeriod` validated only as `z.string()`; a bad value now 400s at confirm (CT-002) with no way to correct. Validate with YYYY-MM regex at upload | `statements.ts:66,480` — unblocked: CT-002 added `lib/statementPeriod.ts` |
| CT-037 | bug | Medium | S | Row PATCH checks status then writes non-atomically vs confirm; make the write conditional on status (BUG-013) | `statements.ts` |
| CT-038 | bug | Medium | S | `totalAmount` computed as float sum; use Decimal (BUG-014) | `statements.ts` |
| CT-039 | bug | Low | S | Frontend: confirm 409 shown as error toast with no refresh/redirect (BUG-015) | `statements/upload/page.tsx:83-84` |
| CT-040 | test | Medium | M | Integration test of confirm + raw-SQL row→transaction link against a disposable Postgres (ADR-004). **NEEDS APPROVAL** (test DB — never the real one) | `lib/statements/confirm.ts` |
| CT-041 | chore | Low | S | Rename leftover producer-flavoured names in confirm; dedupe carrier checks | `lib/statements/confirm.ts` |
| CT-042 | bug | Low | S | `producers.ts` PDF totals use a float `reduce` over `producerAmount` (Decimal values after CT-005); sum with Decimal (follow-up to BUG-014) | `routes/producers.ts` |
| CT-044 | chore | Low | S | One-time cleanup script/report for `MissingPayment` rows created by earlier buggy runs for periods before the policy's effective date. **NEEDS APPROVAL** (data change; never run without user sign-off) | `lib/reconciliation/engine.ts`, data |
