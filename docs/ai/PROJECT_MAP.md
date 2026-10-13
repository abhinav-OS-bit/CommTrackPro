# Project Map — CommTrackPro

> Last refreshed: 2026-10-14 (cycle 0 discovery, baseline `ai/chore-baseline-wip`; updated at end of cycle 1 for `ai/integration-cycle1`; cycle 2 for `ai/integration-cycle2`; cycle 3 for `ai/integration-cycle3`).
> Authoritative architecture & conventions live in [`.agents/AGENTS.md`](../../.agents/AGENTS.md) — this file records only what that doc doesn't: tooling reality, risks, and deltas.

## Purpose
Insurance commission tracking & reconciliation SaaS for independent agencies ("CommiFlow" in code). Upload carrier statements (CSV/Excel/PDF) → AI parses rows → human review → confirm posts `CommissionTransaction`s → reconciliation engine flags `MissingPayment`s → producer splits, reports, forecast.

## Layout (summary — see AGENTS.md §3 for detail)
| Path | What |
|---|---|
| `backend/` | Express 4 + TS, Prisma 6 (`prisma/schema.prisma`), entry `src/index.ts`, routes in `src/routes/*.ts` |
| `frontend/` | Next.js 16 App Router, React 19, Tailwind v4, React Query; API client `src/lib/api.ts`; route guard `src/proxy.ts` |
| `e2e/` | 13 Playwright specs — **DESTRUCTIVE: global setup runs `backend/wipe_db.js` (TRUNCATE all tables)**. Not run by the AI team. |
| `prd folder/` | PRDs 00–06 + `CommTrackPro_FeatureSpec.md` (status table outdated) |
| `.agents/` | `AGENTS.md` (conventions), `decision-log.md` (pre-2026-10 decisions) |
| `.github/workflows/deploy.yml` | On push to main: SSH to Oracle VPS, `git pull`, `npm install`, `db:migrate`, backend build, `pm2 restart`. **No checks.** |
| `backend/vercel.json` | 4 Vercel crons — not triggered on the VPS deployment |

## Commands / quality gates
| Gate | Command | Baseline (2026-10-14) |
|---|---|---|
| Backend unit tests | `npm test -w backend` | 262 pass, 0 todo on `ai/integration-cycle3` (136 at cycle 1, 186 at cycle 2). Identical under TZ=UTC, America/New_York, Asia/Kolkata. Mocked Prisma/Redis only. No coverage tool installed |
| Backend types | `cd backend && npx tsc --noEmit -p .` | PASS |
| Frontend types | `cd frontend && npx tsc --noEmit -p .` | PASS |
| Backend build | `npm run build -w backend` | PASS |
| Frontend build | `npm run build -w frontend` | PASS (24 routes) |
| Lint | — | none configured (CT-020) |
| e2e | `cd e2e && npx playwright test` | **forbidden for AI team** (wipes DB). Never run, including in cycle 1 |

## Tooling facts
- Backend `tsconfig`: `strict` on; `noUncheckedIndexedAccess`/`noImplicitReturns` off. Heavy `any` in money paths (`engine.ts`, `splits.ts`, `statements.ts` confirm).
- Frontend `tsconfig`: `strict`, `allowJs`. No ESLint, no unit tests.
- Style: backend reformatted to double quotes in the 2026-08-25 session; no Prettier config enforces it.

## Pure functions — unit-test candidates
Exported in CT-000 and covered by tests: `parseNumber`, `normalizeDate` (`lib/openai/parser.ts`), `applyRule` (`lib/reconciliation/splits.ts`), `calculateExpectedCommission` (`lib/reconciliation/engine.ts`).

Also tested since cycle 2: `calculatePolicyYear` (`lib/policyYear.ts`, takes `asOf`), split edge cases (`lib/reconciliation/splits.test.ts`), reconciliation engine (`engine.test.ts`), `requireJobSecret` (`middleware/jobAuth.test.ts`).

Also tested since cycle 3: `escapeCsvCell` and the export bypass cases (`utils/export.test.ts`); request schema wrapping and the shape guard, loading `routes/index.ts` (`routes/validation.test.ts`); `statements.confirm.test.ts` (carrierId validation). Reconciliation email gate for newly inserted rows (`engine.test.ts`).

Still candidates (not yet tested unless noted): `calculateSplitSync` (`lib/reconciliation/splits.ts`), `classifyPaymentType`, `cleanJsonResponse`, `extractRowsLocally` (`lib/openai/parser.ts`, unexported), exported Zod schemas in `parser.ts`, `validateMagicBytes` (`routes/statements.ts`). Also tested since cycle 1: `parseSignedAmount` and `normalizeStatementPeriod`/`resolveStatementPeriod` (`lib/statementPeriod.ts`), `utils/id-input.ts`.

## Risk register (severity-ranked; details in BUGS.md / BACKLOG.md)
- **Fixed on branch, pending merge (cycle 1):**
  - Money: confirm double-post and any-status confirm (BUG-001, `ai/fix-001-confirm-integrity`); chargebacks became positive (BUG-002) and AI statement period dropped (BUG-003), both on `ai/fix-002-negative-amounts-period`.
  - Security: deactivated users kept access (BUG-006), missing role guards (BUG-004), `producerId` not agency-checked (BUG-005 part), on `ai/fix-003-authz-hardening`. Statement, policy and carrier IDs agency-checked on `ai/fix-001-confirm-integrity` (BUG-005 part). Legacy rows not repaired.
  - Caveat: all of the above is verified with mocked Prisma only. The confirm concurrency claim and the raw-SQL row link are not yet verified against a real Postgres (ADR-004, CT-040).
- **Critical — money (open):** none open in the register on the branch. Known open risk: concurrent confirm not proven against real DB (CT-040).
- **Fixed on branch, pending merge (cycle 2):**
  - Reconciliation: unrounded compare rewrote every run; one P2002 aborted the batch; today's policy year used for historical periods (BUG-007, `ai/fix-004-reconciliation-engine`). Local-time period math in other routes is still not UTC (ADR-008).
  - Money: split rounding could overpay a cent; FLAT split on chargebacks let the producer absorb the whole chargeback (BUG-008, `ai/fix-005-split-rounding`). The chargeback change is deliberate (ADR-007).
  - Security: cron auth failed open without `JOB_SECRET`, and the header did not match Vercel Cron (BUG-009, `ai/fix-006-cron-auth`). Needs `JOB_SECRET` and `CRON_SECRET` set in deploy environments (ADR-009).
  - Caveat: all of the above is mocked-Prisma/unit-test verified only. `skipDuplicates` and the cycle-1 raw SQL are not verified against a real Postgres (CT-040).
- **Fixed on branch, pending merge (cycle 3):**
  - Security: CSV/Excel formula injection in transaction and report exports (BUG-016, `ai/fix-007-csv-injection`, ADR-011). The `xlsx` package is still vulnerable (CT-008).
  - Correctness: four request schemas were not validated; the bulk row PATCH returned 400 for every request (BUG-011, `ai/fix-036-request-validation`). A mis-shaped schema now throws at startup (ADR-010).
  - Reconciliation: a batch with a skipped duplicate sent no alert emails for its new rows (CT-043, `ai/fix-043-email-new-alerts`, stacked on `ai/fix-004-reconciliation-engine`).
  - Caveat: all of the above is mocked-Prisma/unit-test verified only. `createManyAndReturn` with `skipDuplicates` is not verified against a real Postgres (CT-040).
- **High — security:** `next` critical advisory (CT-009); `xlsx@0.18.5` vulnerable (CT-008); live session cookie was committed (`e2e/storageState.json`, untracked 2026-10-14 — revocation by owner done, still in history, CT-026). PRODUCER can confirm statements and edit transactions (accepted risk, ADR-002).
- **Medium — reconciliation (open follow-ups from CT-004/005):** stale `MissingPayment` rows from earlier runs not cleaned up (CT-044, needs approval); Case B does not reopen RESOLVED records; `totalAmount` and PDF totals still float sums (CT-038, CT-042).
- **Medium — ops:** no cron on VPS (CT-024); CI deploys without checks (CT-021); rate limiters fail open without Redis (CT-016); no helmet/CSP (CT-022).
- **Medium — correctness (new, SUSPECTED):** batch row PATCH does not set CORRECTED on financial changes (CT-045); `requireAuth` continues without a user on DB error (BUG-012, CT-028); row PATCH non-atomic vs confirm (BUG-013, CT-037); `totalAmount` is a float sum (BUG-014, CT-038).
- **Medium — frontend:** "Review" link doesn't resume review (BUG-010); `ParseProgress` polls forever (CT-011); confirm 409 shown as generic error (BUG-015, CT-039); no `isError` states; no role-aware UI (CT-023).
