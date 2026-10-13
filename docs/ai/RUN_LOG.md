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

## Cycle 1 — Test harness + P0 money/authz fixes (2026-10-14)
- **Done (branches and commits):**
  - CT-000 DONE, merged into `ai/chore-baseline-wip`: vitest harness; pure helpers exported.
  - CT-003 DONE on `ai/fix-003-authz-hardening` (a339f1d, 8cba4b7): inactive users 403; ADR-002 role guards; `producerId` agency check; BUG-004, BUG-006, part of BUG-005.
  - CT-002 DONE on `ai/fix-002-negative-amounts-period` (b062064, 4abd68a): sign-preserving amount parsing; statement period persisted; confidence clamped; BUG-002, BUG-003.
  - CT-001 DONE on `ai/fix-001-confirm-integrity` (f405204, d96eaac): status-guarded atomic confirm (ADR-003); bulk raw-SQL row link (ADR-004); agency-scoped IDs; BUG-001, rest of BUG-005.
  - `ai/integration-cycle1` = CT-001 + CT-002 + CT-003 merged as a rehearsal (bdf6c65). One trivial conflict in `statements.ts`, resolved. **Not intended to be merged as-is**; user decides.
- **Review loops:** CT-002: 1 loop. CT-003: 1 loop. CT-001: 1 loop. First pass of each was APPROVE WITH NITS; nits fixed.
- **Metrics:**
  - Tests: 0 → 136 (1 todo), about 1 s.
  - Gates on `ai/integration-cycle1`: backend and frontend `tsc` clean, backend build clean. Frontend build not rerun (no frontend files changed). e2e never run.
  - Bugs: 6 of 10 cycle-0 bugs fixed on branches (BUG-001 to BUG-006; BUG-005 with a note that legacy rows are not repaired). 4 open (BUG-007 to BUG-010). 5 new suspected bugs (BUG-011 to BUG-015). Backlog: 15 follow-ups added (CT-027 to CT-041), on top of the existing later-cycle list.
- **Failed / surprises:**
  - The first subagent hand-backs for CT-000 were empty placeholders. The orchestrator verified the work through git.
  - Worktrees needed `node_modules` symlinked in.
  - `validateRequest` wrapping bug found during the CT-003 review (BUG-011, ADR-005). Four schemas are not validated at all.
- **Model usage:** sonnet for development of CT-002 and CT-003 and for their reviews. opus for development and review of CT-001, and review of CT-003. haiku for docs.
- **Caveats:**
  - All CT-001 and CT-003 tests use mocked Prisma. They prove guard and claim logic, not real DB concurrency or the raw SQL (ADR-001, ADR-004).
  - e2e never run (destructive; forbidden for the AI team).
  - Frontend not rebuilt this cycle; frontend `tsc` still clean.
- **Lessons:**
  - Mocked tests are enough for guard logic but not for the concurrency claim. The integration test (CT-040) is needed before calling confirm integrity verified.
  - Review found issues outside the scope of the change (BUG-011 to BUG-015). These were logged rather than fixed in this cycle.
- **Proposed cycle 2 priorities:**
  1. CT-040: integration test against a disposable Postgres (needs user approval for the test DB).
  2. CT-036: `validateRequest` schema wrapping (BUG-011).
  3. CT-004: reconciliation rounding, duplicates and policy year.
  4. CT-005: split rounding drift.
  5. CT-006: cron auth fail-closed.
  6. CT-007: CSV injection.
  7. CT-008 and CT-009: dependency upgrades (need user approval).
