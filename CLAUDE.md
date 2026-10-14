# CLAUDE.md

CommTrackPro — insurance commission reconciliation SaaS (npm workspaces: `frontend/` Next.js 16, `backend/` Express + Prisma).

## Read first
- Conventions & architecture: [`.agents/AGENTS.md`](.agents/AGENTS.md) (authoritative — follow it)
- AI team shared memory: [`docs/ai/`](docs/ai/) — `PROJECT_MAP.md`, `GOALS.md`, `BACKLOG.md`, `BUGS.md`, `DECISIONS.md`, `CHANGELOG.md`, `RUN_LOG.md`. Read before working, update after. Don't rely on conversation memory.
- Agent roster: `.claude/agents/`

## Quality gates (all must pass)
```bash
npm test -w backend                       # vitest unit tests
cd backend && npx tsc --noEmit -p .
cd frontend && npx tsc --noEmit -p .
npm run build -w backend
npm run build -w frontend
```
No linter yet (CT-020).

## Safety rules (non-negotiable)
- Interactive work: only on `ai/<type>-<id>-<slug>` branches derived from `ai/chore-baseline-wip`. The unattended runner (`ops/runner/`, ADR-006) works only on branch `claude`. Never commit to or force-push `main`. Never push or open PRs without user approval.
- **Never run e2e tests or `backend/wipe_db.js`** — e2e global setup TRUNCATEs every table in `DATABASE_URL`. Never run `prisma migrate`/`db push` or touch a real database.
- Never read, print, or commit secrets (`.env*`, keys, `e2e/storageState.json`).
- No destructive commands (`rm -rf`, `git reset --hard` on shared work, DROP/TRUNCATE).
- New dependencies, license changes, public API changes, schema migrations, `.github/` or production config changes, or large rewrites: record in `docs/ai/DECISIONS.md` and pause for user approval.
- Ambiguous or high-impact/irreversible decisions: stop and ask.
- Stay in scope; log extra ideas in `docs/ai/BACKLOG.md`.
