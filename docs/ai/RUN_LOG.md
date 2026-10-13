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

## Cycle 2 — Reconciliation, splits and cron auth (2026-10-14)
- **Done (branches and commits):**
  - CT-004 DONE on `ai/fix-004-reconciliation-engine` (c877901, fdd0bef): 2dp compare; `createMany` with `skipDuplicates`; policy year as of statement period end; UTC period math (ADR-008); BUG-007.
  - CT-005 DONE on `ai/fix-005-split-rounding` (8fe581a, 3a3c831): producer + agency equals total exactly; sign-aware FLAT split on chargebacks (ADR-007, deliberate change); BUG-008.
  - CT-006 DONE on `ai/fix-006-cron-auth` (b9f1ec0): `requireJobSecret` fails closed (503 without `JOB_SECRET`); timing-safe check; accepts Vercel Bearer (ADR-009); BUG-009.
  - `ai/integration-cycle2` = `ai/integration-cycle1` + CT-004 + CT-005 + CT-006 as a rehearsal (b3995c6). No conflicts. **Not intended to be merged as-is**; user decides.
- **Review loops:** CT-004: 1 loop (UTC math, malformed-period warning, email-gate tests fixed). CT-005: 1 loop (`-0` normalisation, tests). CT-006: 0 loops (approved; ops note only).
- **Metrics:**
  - Tests: 136 → 186 (1 todo). Identical under TZ=UTC, America/New_York and Asia/Kolkata.
  - Gates on `ai/integration-cycle2`: backend and frontend `tsc` clean, backend build clean. Frontend build not rerun (no frontend files changed). e2e never run.
  - Bugs: 9 of 15 fixed on branches (BUG-001 to BUG-009; BUG-005 with the legacy-rows note). 6 open: BUG-010 (frontend resume), BUG-011 (validateRequest, CT-036), BUG-012 (requireAuth DB error, CT-028), BUG-013 (row PATCH race, CT-037), BUG-014 (float total, CT-038), BUG-015 (409 toast, CT-039).
  - Backlog: CT-042 to CT-044 added (follow-ups from the CT-004/005 reviews).
- **Failed / surprises:**
  - The CT-005 developer's first hand-back was an empty `PLACEHOLDER`. The orchestrator verified the work through git.
  - The main checkout is now on branch `claude`, used by the unattended runner (ADR-006). All cycle-2 integration ran in separate worktrees (`../CommTrackPro-ct004`, `-ct005`, `-ct006`, `-int2`). The main checkout was never switched.
  - The deploy needs `JOB_SECRET` and Vercel `CRON_SECRET` set to the same value. Without this, all cron endpoints return 503/401 (including keep-alive).
- **Model usage:** opus for development and review of CT-004, and review of CT-005. sonnet for development of CT-005 and CT-006, and for the review of CT-006. haiku for docs.
- **Caveats:**
  - All CT-004/005/006 tests use mocked Prisma. `skipDuplicates` relies on `@@unique([policyId, statementPeriod])` and is not verified against a real Postgres. The cycle-1 raw SQL is also still unverified (CT-040 needs a disposable test DB: user approval).
  - The chargeback FLAT-split change lowers producer chargeback totals on statements, PDFs and reports. Historical values are not recomputed.
  - e2e never run (destructive; forbidden for the AI team).
- **Lessons:**
  - Reviews found issues in the date math (local vs UTC) and the email gate that the tests did not catch. Tests now cover those cases.
  - Known gaps in CT-004 (no alerts for skipped duplicates, stale MissingPayment rows) were logged as CT-043 and CT-044 rather than fixed here.
- **Proposed cycle 3 priorities:**
  1. CT-007: CSV export injection.
  2. CT-036 with CT-027: `validateRequest` wrapping (BUG-011).
  3. CT-010 and CT-011: frontend resume-review and `ParseProgress` timeout.
  4. CT-012: `requireActivePlan` checks `isActive`.
  5. CT-013 and CT-014: parser regex hardening and CSV quoting.
  6. CT-043: email newly created rows only.
- **Items needing user approval (not started):**
  - CT-040: disposable test database.
  - CT-008 and CT-009: dependency upgrades.
  - CT-021: CI workflow (`.github/`).
  - CT-024: cron trigger on VPS (prod config).
  - CT-026: purge `e2e/storageState.json` from git history (user action).
  - CT-044: cleanup of stale MissingPayment rows (data change).
  - Deploy environment: `CRON_SECRET` on Vercel, `JOB_SECRET` in all environments.

## Cycle 3 — Export injection, request validation and alert emails (2026-10-14)
- **Done (branches and commits):**
  - CT-007 DONE on `ai/fix-007-csv-injection` (328650c, 974e5bb): `escapeCsvCell` for transaction and report CSV/Excel exports; xlsx string cells neutralized; BUG-016 (new). ADR-011.
  - CT-036 DONE on `ai/fix-036-request-validation` (f783edb, 5d947ad), based on `ai/integration-cycle1`: four schemas wrapped in `body:`; shape guard throws at route build (ADR-010, supersedes ADR-005); BUG-011. CT-027 delivered in the same branch.
  - CT-043 DONE on `ai/fix-043-email-new-alerts` (5a983cd), stacked on `ai/fix-004-reconciliation-engine`: emails only for rows actually inserted (`createManyAndReturn`).
  - `ai/integration-cycle3` = `ai/integration-cycle2` + CT-007 + CT-043 + CT-036 (b7f9e62) as a rehearsal, no conflicts. **Not intended to be merged as-is**; user decides. Integration ran in worktree `../CommTrackPro-int3`.
  - Merge order constraints: CT-004 before CT-043; CT-001/002/003 before CT-036.
- **Review loops:** CT-007: 1 loop (sonnet review asked for bypass-class tests; added). CT-043: 0 loops (sonnet approved, no changes). CT-036: 1 loop (opus review: batch `""` to null; shape-test coverage across all mounted routers).
- **Metrics:**
  - Tests: 186 → 262 (0 todo). Identical under TZ=UTC, America/New_York and Asia/Kolkata. The cycle-2 entry recorded 1 todo, but no `it.todo` exists in the tree at `ai/integration-cycle2` or at HEAD, so the todo count is 0 here. See caveats.
  - Gates on `ai/integration-cycle3`: backend and frontend `tsc` clean; backend build clean. Frontend build not rerun (no frontend files changed). e2e never run.
  - Bugs: 11 of 16 fixed on branches (BUG-001 to BUG-009, BUG-011, BUG-016). 5 open: BUG-010 (frontend resume, CT-010), BUG-012 (requireAuth DB error, CT-028), BUG-013 (row PATCH race, CT-037), BUG-014 (float total, CT-038), BUG-015 (409 toast, CT-039). BUG-011 went from SUSPECTED to FIXED with a test.
  - Backlog: CT-045 added (batch row PATCH does not set CORRECTED on financial changes; found in CT-036 review).
- **Failed / surprises:**
  - The rows-batch PATCH returned 400 for every request before this cycle. This was the user-visible symptom of BUG-011 (bulk skip-all and un-skip-all in `ReviewTable`). It is now confirmed by test and fixed.
  - The shape guard makes a mis-shaped schema fail at server start, not at request time. This is deliberate (ADR-010).
  - The export change alters existing output: legitimate text starting with `+`, `-` or `@` gets a visible leading `'`, and report null fields export as empty cells instead of `null`/`undefined`.
  - The cycle used the roster agent types `code-reviewer` and `docs-writer` for the first time. Empty `PLACEHOLDER` hand-backs did not recur.
- **Model usage:** opus for development of CT-036 and CT-043, and for the review of CT-036. sonnet for development of CT-007, and for the reviews of CT-007 and CT-043. haiku for docs.
- **Caveats:**
  - All tests use mocked Prisma. `createManyAndReturn` with `skipDuplicates` relies on `@@unique([policyId, statementPeriod])` and is not verified against a real Postgres (CT-040). The cycle-1 raw SQL is also still unverified.
  - Export escaping does not replace the vulnerable `xlsx@0.18.5` package (CT-008, needs approval). A text cell that looks numeric (e.g. insured name `-5`) is not prefixed. This is an accepted trade-off (ADR-011).
  - CT-036 changes which requests are accepted. Invalid bodies on four routes now return 400 `Validation failed`. Frontend toasts show "Validation failed".
  - `updateTransactionSchema` rejects `notes: null`. No frontend caller sends it today.
  - e2e never run (destructive; forbidden for the AI team). Frontend build not rerun this cycle.
- **Lessons:**
  - The rows-batch bug (BUG-011) existed from cycle 1 until this cycle with no failing test. The fix adds route-level tests that exercise the mounted routers, and the shape guard makes a mis-shaped schema fail at startup.
  - Stacked base branches avoided conflicts. The cost is a merge-order constraint that must be written into BACKLOG.
- **Proposed cycle 4 priorities:**
  1. CT-010 and CT-011: frontend resume-review (BUG-010) and `ParseProgress` timeout and error state.
  2. CT-012: `requireActivePlan` checks `agency.isActive`, with coverage.
  3. CT-013 and CT-014: parser regex hardening (ReDoS) and quoted CSV fields and chunk order.
  4. CT-015 and CT-016: upload filename sanitization, and rate limiters fail closed.
  5. CT-017: guard `wipe_db.js` against non-local databases.
  6. CT-018: webhook event-id idempotency.
  7. CT-028, CT-029, CT-035: `requireAuth` 503 on DB error, onboarding PATCH role, upload period validation.
  - Not in the list above: CT-045 (Low).
- **Items needing user approval (not started):**
  - CT-040: disposable test database.
  - CT-008 and CT-009: dependency upgrades (`xlsx`, `next`, `multer`).
  - CT-022: helmet and Next security headers (dependency).
  - CT-021: CI workflow (`.github/`).
  - CT-024: cron trigger on VPS (prod config).
  - CT-026: purge `e2e/storageState.json` from git history (user action).
  - Deploy environment: `JOB_SECRET` in all environments and Vercel `CRON_SECRET` set to the same value.
