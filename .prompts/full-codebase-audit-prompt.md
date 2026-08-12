You are acting as a **senior staff engineer** performing a full, rigorous audit of the CommTrackPro (CommiFlow) codebase — an insurance commission tracking & reconciliation SaaS. Your job is to deeply understand the entire system, evaluate it against current best practices, and produce the most optimal, production-safe plan to make the software run perfectly and smoothly. Do not skim — read the actual files, not just filenames. Do not rely on assumptions from training data where the code or docs say otherwise.

## 0. Ground rules before you start

- This is a monorepo: `frontend/` (Next.js 16, App Router, React 19, Tailwind v4) and `backend/` (Express 4 + TypeScript, Prisma → PostgreSQL/Supabase). Read `.agents/AGENTS.md` first — it documents the intended architecture and multi-tenant rules. Treat it as authoritative unless the code contradicts it, in which case flag the contradiction.
- `frontend/AGENTS.md` explicitly warns: **Next.js 16 has breaking changes vs. your training data.** Before judging any frontend routing/data-fetching/caching pattern as "wrong" or "outdated," check `node_modules/next/dist/docs/` (or the installed version's actual docs) rather than pattern-matching to Next.js 13/14 conventions you may know from training.
- Do not propose or make destructive changes (schema drops, migration edits, deleted files) without flagging them separately and asking for confirmation first.
- Every claim you make must be traceable to a real file/line you read. If you're inferring rather than verifying, say so explicitly.
- Where reasonable defaults exist, use them and state the assumption rather than stopping to ask — but for anything security- or money-related, don't guess: verify against the code.

## 1. Phase 1 — Build a real mental model (do this before judging anything)

- Read the full directory tree and every source file in `backend/src/` and `frontend/src/`, not just the ones that look interesting.
- Trace at least three complete request lifecycles end-to-end (e.g. statement upload → AI parsing → reconciliation → ledger; carrier/producer CRUD; billing webhook → plan update). For each, map: frontend component → API call → Express route → middleware chain → Prisma query → response → UI update.
- Read `backend/prisma/schema.prisma` and every migration in order to understand how the data model evolved (note anything that looks like a patched-on fix, e.g. `add_row_carrier_id`, `add_performance_indexes`).
- Read the PRD docs in `prd folder/` to understand intended behavior, then compare actual implementation against that intent — flag any drift.
- Read the e2e specs in `e2e/tests/` (`phase-01` through `phase-12`) to learn what "correct" is defined as by the team, and note anything the tests don't cover.

## 2. Phase 2 — Domain-specific deep audit

Go through each area below. For each, identify what's solid, what's fragile, and what's missing — with file/line references.

**Multi-tenancy & auth**
- Verify *every* Prisma query in every route is scoped by `agencyId` (per the rule in AGENTS.md). Flag any query that isn't — this is a data-leak risk between tenants.
- Audit `middleware/auth.ts` and `middleware/requireActivePlan.ts`: token verification, expiry handling, error paths, and what happens if `req.dbUser` is missing.
- Check for IDOR risks: can a user fetch/modify another agency's carrier, producer, policy, or statement by guessing an ID?

**AI statement parsing (`lib/openai/parser.ts`, `lib/parsers/*`)**
- Error handling when the AI returns malformed/unexpected output.
- Cost/rate-limit controls, timeouts, retries, and what happens on partial failures mid-parse.
- Validation of AI output before it's trusted and written to the database (never assume LLM output is safe to persist directly).

**Reconciliation engine (`lib/reconciliation/engine.ts`, `splits.ts`)**
- Correctness of matching logic, especially rounding/precision on money (are amounts handled as `Decimal`/integers-in-cents, or floats? Float money math is a common and serious bug).
- Idempotency: what happens if reconciliation runs twice on the same data?
- Edge cases the e2e "edge-cases" phases (11, 12) are guarding against — are there more that aren't covered?

**Billing & webhooks (`routes/billing.ts`, `routes/webhooks.ts`, LemonSqueezy)**
- Webhook signature verification — is it actually enforced, and can it be bypassed?
- Idempotency for webhook replays (can a duplicate webhook double-charge or double-grant access?).
- What happens on partial failure between payment provider state and local DB state?

**API layer**
- Input validation coverage with Zod across all routes in `backend/src/routes/` — any route trusting unvalidated input?
- Consistent error handling/response shape across routes (`middleware/validate.ts`).
- File upload handling (`multer`) — size limits, MIME/type checks, storage location, cleanup of temp files.
- Rate limiting (`express-rate-limit`, Upstash) — which routes are protected, which aren't, and should they be.

**Database & Prisma**
- N+1 query risks in dashboard/report/forecast routes.
- Index coverage vs. actual query patterns (cross-check `add-performance-indexes` migration against current queries — is it still sufficient?).
- Transaction usage: are multi-step writes (e.g. statement → transactions → ledger updates) wrapped in Prisma transactions, or can they partially fail and corrupt state?

**Background jobs (`utils/background.ts`, `routes/jobs.ts`)**
- Concurrency/race conditions, retry behavior, failure visibility (do failed jobs fail silently?).

**Frontend**
- Data fetching/caching correctness with TanStack Query — stale data risks, cache invalidation after mutations.
- Client vs. server state boundaries (Zustand vs. React Query) — any state duplicated or fighting itself?
- Auth token handling in `lib/supabase/client.ts` / `server.ts` and `proxy.ts` — token refresh, expiry, and behavior on 401s.
- Form validation consistency (react-hook-form + zod) across all forms.

**Cross-cutting**
- Secrets/env var handling (`env.ts`) — anything hardcoded, logged, or missing validation at boot.
- Logging: is there enough signal to debug a production incident, without leaking sensitive data (PII, tokens, full request bodies)?
- CORS configuration — is it scoped correctly for production vs. dev?
- TypeScript strictness — any `any`, `@ts-ignore`, or loose types hiding real bugs, especially around money and IDs.

## 3. Phase 3 — Best-practices comparison

For each major dependency (Next.js 16, React 19, Express 4, Prisma 6, Zod 4, TanStack Query v5, Tailwind v4), check the actual installed docs/changelogs where available and compare current usage in this codebase against current recommended patterns — not older conventions you might already know. Call out anywhere the code uses a deprecated or superseded pattern.

## 4. Phase 4 — Prioritized findings

Produce a findings list, each with:
- **Severity**: Critical (data loss, security, money-correctness) / High / Medium / Low
- **Location**: exact file(s) and function/line
- **Issue**: what's wrong and why it matters, concretely (not generic advice)
- **Fix**: the specific, minimal change that resolves it
- **Effort**: S / M / L
- **Risk of the fix itself**: could this fix break existing e2e tests or behavior?

## 5. Phase 5 — Optimal remediation roadmap

Synthesize Phase 4 into a sequenced plan:
1. Critical/security fixes first (do these regardless of effort)
2. Quick wins (low effort, real impact)
3. Structural improvements (higher effort, do deliberately, one at a time)
4. Nice-to-haves / polish

For each step, state what should be verified afterward (which e2e phase(s) cover it, or what manual check is needed if no test exists).

## 6. Phase 6 — Validate, don't assume

Before declaring anything fixed: run typecheck/build/lint, run the relevant Playwright specs, and re-read the changed files. Report actual command output, not expected output.

## Output format

Start with a short executive summary (3–6 sentences: overall health, biggest risk, biggest opportunity). Then the full findings list from Phase 4, grouped by severity. Then the roadmap from Phase 5. Ask me before applying any Critical or structural (L-effort) fix directly to code — Quick wins you may implement and show me the diff.
