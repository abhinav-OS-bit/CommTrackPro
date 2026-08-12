You are auditing one layer of the CommTrackPro (CommiFlow) frontend in depth: **how server state, client state, and Next.js 16's App Router interact.** Read the actual code — don't infer behavior from filenames — and verify anything Next.js 16-specific against the installed docs in `node_modules/next/dist/docs/`, since this codebase's own `frontend/AGENTS.md` warns that Next 16 changed conventions you may know from training (e.g. dynamic route params, route handler signatures, caching defaults).

## Scope — the files that matter here

- `frontend/src/components/providers/QueryProvider.tsx` — the TanStack Query client config
- Every hook in `frontend/src/hooks/`: `useCarriers.ts`, `useDashboard.ts`, `useDebounce.ts`, `useForecast.ts`, `useMissingPayments.ts`, `usePolicies.ts`, `useProducers.ts`, `useReports.ts`, `useStatements.ts`, `useTransactions.ts`, `useUser.ts`
- `frontend/src/store/ui.ts` — the Zustand store
- `frontend/src/lib/api.ts`, `lib/api-server.ts`, `proxy.ts`, `lib/supabase/client.ts`, `lib/supabase/server.ts`
- The full `frontend/src/app/` tree: route groups `(auth)/`, `(dashboard)/`, `(marketing)/`, `legal/`, `onboarding/`, and `api/auth/callback/route.ts`, plus every `layout.tsx` / `loading.tsx` in it

## 1. TanStack Query — caching correctness

- **Client config**: what are `staleTime`/`gcTime`/`refetchOnWindowFocus`/`retry` set to in `QueryProvider.tsx`? Judge whether they're appropriate for financial data (commissions, ledger, statements) where showing stale numbers is worse than an extra request — flag if the defaults favor speed over correctness here.
- **Query key design**: for every hook, is the query key hierarchical and does it actually include everything the result depends on (agency/tenant scope, filters, pagination, IDs)? A query key missing a filter or the agency scope is a cache-collision bug — trace at least one example end-to-end to confirm keys are correct, don't just eyeball them.
- **Invalidation after mutations**: for every create/update/delete (carriers, producers, policies, statements, transactions, team, onboarding), confirm the mutation actually invalidates or updates the right query keys afterward. Flag any mutation where the UI would show stale data until a manual refresh.
- **Optimistic updates**: if any hook does optimistic updates, verify rollback-on-error is implemented, not just the happy path.
- **Race conditions**: for hooks driven by fast-changing filters/search (e.g. reports, missing-payments, dashboard), check whether out-of-order responses can overwrite newer data — does the query key include the filter state so stale in-flight requests can't clobber fresh ones?
- **Bypassed cache**: search for any direct `fetch`/`api.ts` calls in components that skip TanStack Query entirely — these won't get caching, dedup, or invalidation benefits and are a likely source of stale-data bugs.
- **Server vs. client fetching**: for pages that don't need interactivity, is data being fetched client-side via a hook when it could be fetched in a Server Component instead (better for correctness + performance + less client JS)? Flag candidates.

## 2. Zustand — state boundaries

- Read `store/ui.ts` in full: what actually lives here? Confirm it's genuinely client/UI state (modals, sidebar, wizard steps, etc.) and not server data that should live in TanStack Query's cache instead — duplicated server state between Zustand and React Query is a real source-of-truth bug (one updates, the other doesn't, UI shows inconsistent data).
- Check for any auth/session/user data stored in Zustand — this should come from Supabase session state, not a client store that can go stale after logout/login/token refresh.
- If `persist` middleware is used, confirm nothing sensitive (tokens, PII) is being written to `localStorage`.
- Check selector usage in consuming components — are components subscribing to the whole store (causing unnecessary re-renders on unrelated state changes) instead of selecting only the slice they need?

## 3. App Router compliance (Next.js 16)

- **Server/Client boundary**: for each `page.tsx`/`layout.tsx`, is `'use client'` used only where actually needed (state, effects, event handlers, browser APIs)? Flag components marked client that don't need to be, and any missing `'use client'` that would actually break.
- **Dynamic route params**: `[carrierId]`, `[policyId]`, `[producerId]` — confirm the params-handling pattern matches what Next 16 actually requires (verify against installed docs, don't assume from older Next.js knowledge — this is exactly the kind of thing that silently breaks or triggers deprecation warnings).
- **Route Handler**: `app/api/auth/callback/route.ts` — verify its signature and any dynamic API usage matches Next 16's current contract.
- **Layout nesting & waterfalls**: across `(auth)/layout.tsx`, `(dashboard)/layout.tsx`, `(marketing)/layout.tsx`, and nested page layouts — is the same data being fetched redundantly at multiple levels, creating request waterfalls instead of parallel fetches?
- **loading.tsx / error.tsx / not-found.tsx coverage**: which route segments have them and which don't? Flag segments doing slow data fetches with no `loading.tsx`.
- **Caching directives**: check `fetch` calls and route segment config (`revalidate`, `dynamic`) — anywhere unnecessarily forcing `dynamic = 'force-dynamic'` (killing caching/perf for no reason), or conversely caching something that should always be fresh (billing/plan status, ledger balances)?
- **Middleware/proxy interaction**: how does `proxy.ts` interact with Supabase session refresh and route protection — can an expired/invalid session still render a protected page before redirecting, even briefly?

## Output format

Same as the full audit: short executive summary, then findings grouped by severity (Critical/High/Medium/Low) with exact file/function, the issue, why it matters concretely (not generic advice), and a suggested fix direction. Don't propose the final implementation yet — once this findings list exists, it goes through the separate solution-exploration prompt (with the persistent decision log) before anything gets built.
