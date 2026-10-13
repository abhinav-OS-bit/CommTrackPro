# Goals (OKRs)

> Owner: product-manager. Approved by user 2026-10-14. Review each cycle in RUN_LOG.md.

## O1 — Money is never wrong
| KR | Target | Current |
|---|---|---|
| Known double-post / sign-flip / wrong-period bugs open | 0 | 3 (BUG-001, BUG-002, BUG-003) |
| Unit-test line coverage of pure helpers in `lib/reconciliation/*` and `lib/openai/parser.ts` | ≥ 80% | 0% (no harness) |

## O2 — Tenants and roles are airtight
| KR | Target | Current |
|---|---|---|
| Routes accepting foreign-agency IDs | 0 | ≥ 6 call sites (BUG-005) |
| Mutating routes with explicit role guard (per ADR-002) | 100% | ~10 unguarded (BUG-004) |
| Deactivated users rejected by API | yes | no (BUG-006) |

## O3 — A safety net exists
| KR | Target | Current |
|---|---|---|
| Backend unit suite exists and runs | < 10 s | none |
| CI check workflow (typecheck + test + build) proposed | proposed & approved | not started — **needs approval** (touches `.github/`) |

## O4 — Core workflows complete
| KR | Target | Current |
|---|---|---|
| Statement in NEEDS_REVIEW can be resumed from list | yes | no (BUG-010) |
| Parse polling has timeout + error state | yes | no |
| Cron jobs fire in production | yes | not triggered on VPS |
