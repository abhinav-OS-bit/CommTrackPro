# Project Map — CommTrackPro

> Last refreshed: 2026-10-14 (cycle 0 discovery, baseline `ai/chore-baseline-wip`).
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
| Backend unit tests | `npm test -w backend` | **none exist** (vitest added in CT-000) |
| Backend types | `cd backend && npx tsc --noEmit -p .` | PASS |
| Frontend types | `cd frontend && npx tsc --noEmit -p .` | PASS |
| Backend build | `npm run build -w backend` | PASS |
| Frontend build | `npm run build -w frontend` | PASS (24 routes) |
| Lint | — | none configured (CT-020) |
| e2e | `cd e2e && npx playwright test` | **forbidden for AI team** (wipes DB) |

## Tooling facts
- Backend `tsconfig`: `strict` on; `noUncheckedIndexedAccess`/`noImplicitReturns` off. Heavy `any` in money paths (`engine.ts`, `splits.ts`, `statements.ts` confirm).
- Frontend `tsconfig`: `strict`, `allowJs`. No ESLint, no unit tests.
- Style: backend reformatted to double quotes in the 2026-08-25 session; no Prettier config enforces it.

## Pure functions — unit-test candidates
`calculateSplitSync` / `applyRule` (`lib/reconciliation/splits.ts`), `calculateExpectedCommission` (`lib/reconciliation/engine.ts`, unexported), `calculatePolicyYear` (`lib/policyYear.ts`, needs injectable `now`), parser helpers `parseNumber`, `classifyPaymentType`, `normalizeDate`, `cleanJsonResponse`, `extractRowsLocally` (`lib/openai/parser.ts`, unexported), exported Zod schemas in `parser.ts`, `validateMagicBytes` (`routes/statements.ts`).

## Risk register (severity-ranked; details in BUGS.md / BACKLOG.md)
- **Critical — money:** confirm double-post & any-status confirm (`routes/statements.ts` confirm); chargebacks become positive in Zod transforms (`lib/openai/parser.ts`); AI statement period dropped.
- **High — security:** deactivated users keep access (`middleware/auth.ts`); ~10 mutating routes lack `requireRole`; client-supplied `carrierId`/`matchedPolicyId`/`producerId` not agency-checked; `next` critical advisory; `xlsx@0.18.5` vulnerable; live session cookie was committed (`e2e/storageState.json`, untracked 2026-10-14 — revocation pending by owner, still in history).
- **High — reconciliation:** unrounded Decimal compare rewrites every run; one P2002 aborts batch; today's policy year used for historical periods; split rounding can overpay a cent.
- **Medium — ops:** cron auth fails open without `JOB_SECRET`, header mismatch with Vercel cron; no cron on VPS; CI deploys without checks; rate limiters fail open without Redis; no helmet/CSP.
- **Medium — frontend:** "Review" link doesn't resume review; `ParseProgress` polls forever; no `isError` states; no role-aware UI.
