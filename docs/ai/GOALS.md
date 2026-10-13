# Goals (OKRs)

> Owner: product-manager. Approved by user 2026-10-14. Review each cycle in RUN_LOG.md.

## O1 — Money is never wrong
| KR | Target | Current |
|---|---|---|
| Known double-post / sign-flip / wrong-period bugs open | 0 | 0 open. BUG-001, BUG-002, BUG-003 fixed on branches (CT-001/002), pending merge. Also BUG-007 (CT-004) and BUG-008 (CT-005) fixed on branches in cycle 2. Verified with mocked Prisma and unit tests only |
| Unit-test line coverage of pure helpers in `lib/reconciliation/*` and `lib/openai/parser.ts` | ≥ 80% | Not measured. No coverage tool is installed, so coverage is unknown. 186 tests exist (1 todo) on `ai/integration-cycle2` |

## O2 — Tenants and roles are airtight
| KR | Target | Current |
|---|---|---|
| Routes accepting foreign-agency IDs | 0 | Fixed on branches for `producerId` (CT-003) and statement/policy/carrier IDs (CT-001). Pending merge. Legacy rows already stored with foreign IDs are not repaired |
| Mutating routes with explicit role guard (per ADR-002) | 100% | ADR-002 guards applied on `ai/fix-003-authz-hardening` (pending merge). Known exception: `PATCH /api/onboarding/complete` (CT-029) |
| Deactivated users rejected by API | yes | yes on `ai/fix-003-authz-hardening` (BUG-006), pending merge. Frontend still shows a broken dashboard instead of signing out (CT-030) |

## O3 — A safety net exists
| KR | Target | Current |
|---|---|---|
| Backend unit suite exists and runs | < 10 s | Yes. 186 tests (1 todo) on `ai/integration-cycle2`, identical under TZ=UTC, America/New_York and Asia/Kolkata. Not re-timed in cycle 2. Mocked Prisma and Redis only; no real DB |
| CI check workflow (typecheck + test + build) proposed | proposed & approved | Not started. **Needs approval** (touches `.github/`, CT-021) |

## O4 — Core workflows complete
| KR | Target | Current |
|---|---|---|
| Statement in NEEDS_REVIEW can be resumed from list | yes | no (BUG-010, CT-010) |
| Parse polling has timeout + error state | yes | no (CT-011) |
| Cron jobs fire in production | yes | not triggered on VPS (CT-024). Job endpoints now fail closed (CT-006, `ai/fix-006-cron-auth`, pending merge). Production needs `JOB_SECRET` and Vercel `CRON_SECRET` set to the same value |
