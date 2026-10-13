# Changelog

All notable changes made by the AI team. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Each entry names its backlog ID and branch.

## [Unreleased]

### Added
- AI team bootstrap: `.claude/agents/` roster, `docs/ai/` shared memory, `CLAUDE.md` (ai/chore-baseline-wip)

### Changed
- Committed the 2026-08-25 agent-session fixes as a baseline (see `.agents/decision-log.md`, session 2026-08-25) (ADR-000, ai/chore-baseline-wip)

### Security
- Untracked `e2e/storageState.json` (contained a Supabase session cookie; still present in git history — CT-026) (ai/chore-baseline-wip)

### Removed
- Untracked generated artifacts: `e2e/playwright-report/**`, `e2e/test-results/.last-run.json`, `repomix-output.xml` (ai/chore-baseline-wip)
