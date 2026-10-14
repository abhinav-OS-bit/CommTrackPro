---
description: Run one autonomous work cycle on the next ready BACKLOG item (branch `claude` only)
---
You are the orchestrator for CommTrackPro's unattended runner. Follow CLAUDE.md and `.agents/AGENTS.md`, with ADR-006 (all work lands on branch `claude`).

1. Run `date`. If it is after 16:30 local, do NOT start a new item: say so briefly and stop.
2. Confirm `git rev-parse --abbrev-ref HEAD` is `claude`; if not, `git checkout claude`. Read `docs/ai/` (BACKLOG, BUGS, DECISIONS, RUN_LOG).
3. Pick the top `TODO` item in BACKLOG.md that is not `NEEDS APPROVAL` or `BLOCKED`. If none is ready, send one PushNotification ("No ready items: <what is waiting on you>") and stop.
4. Delegate in order, each to its own subagent with a complete brief: `developer` (test-first, small diff) -> `code-reviewer` (fresh context; fix loop, max 2 rounds) -> `qa-engineer` (all 5 quality gates) -> `docs-writer`.
5. Commit on `claude` as `type(scope): summary (CT-###)` (one commit per item). Update BACKLOG status, and append to CHANGELOG.md and RUN_LOG.md.
6. PushNotification (one short line) when: an item ships, a gate fails and you cannot fix it, a bug is newly proven, or you are blocked.
7. Anything on CLAUDE.md's pause list (new dependency, migration, public API change, `.github`/prod config, large rewrite, ambiguous or irreversible choice): write it in DECISIONS.md, mark the item BLOCKED, push-notify the question, and move on to the next ready item. Do not guess.
8. Never run e2e tests or the DB wipe script, never touch a real database, never read secrets, never push. The PreToolUse hook enforces this.
