# Run Log

One entry per cycle, newest last.

## Cycle 0 — Bootstrap & discovery (2026-10-14)
- **Done:** Phase A discovery (3 parallel read-only explorers: backend, frontend/e2e/CI, security). Baseline branch `ai/chore-baseline-wip` with 4 commits (ADR-000). Agent roster + docs/ai + CLAUDE.md created.
- **Baseline gates (on WIP, before commit 2):** backend tsc PASS · frontend tsc PASS · backend build PASS · frontend build PASS (24 routes) · unit tests N/A (none) · lint N/A (none) · e2e not run (destructive).
- **Bugs:** 10 logged as SUSPECTED (BUG-001..010); 0 proven, 0 fixed.
- **User decisions:** vitest approved (ADR-001); role matrix ADMIN+PRODUCER for statements/ledger (ADR-002, PRODUCER-confirm risk accepted); confirm claim via conditional `updateMany`, no migration (ADR-003); user revokes leaked Supabase session.
- **Caveat for cycle 1:** CT-001 and CT-003 tests use mocked Prisma — they prove guard logic, not real concurrency.
- **Lessons:** WIP on `main` and a destructive e2e setup were the two biggest blockers to safe autonomy; both now handled.
- **Next (cycle 1):** CT-000 → CT-003 ∥ CT-002 → CT-001.
