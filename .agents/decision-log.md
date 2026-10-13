## Session — 2026-08-10 11:35 IST

### Issue: IDOR Vulnerability in Transaction Update (files: backend/src/routes/transactions.ts)
- **Status**: Implemented
- **Problem**: `PATCH /api/transactions/:id` fetches and returns the updated transaction using `findUnique` by ID only, which allows an attacker to leak data from other agencies by guessing their transaction IDs.
- **Options considered**: A: Add `agencyId: ctx.agencyId` to the query, making it `findFirst`; B: Return the result of the `updateMany` directly; C: Check if the transaction belongs to the agency before the update and store it.
- **Decision**: Option A. It's the most robust and standard Prisma pattern for multi-tenant fetch, perfectly aligning with the codebase's existing `getAgencyContext()` approach.
- **Rejected because**: B lacks relation inclusion capabilities; C complicates the logic unnecessarily when a single `findFirst` suffices.

### Issue: Missing Local JWT Verification (files: backend/src/middleware/auth.ts)
- **Status**: Implemented
- **Problem**: The auth middleware makes a slow network call to `supabase.auth.getUser(token)` on every cache miss instead of verifying the JWT locally with `SUPABASE_JWT_SECRET`, causing high latency.
- **Options considered**: A: Replace completely with `jwt.verify` using the local secret; B: Use local `jwt.verify` for the fast path, but fallback to `getUser`; C: Defer.
- **Decision**: Option A. The system relies on short-lived tokens and Redis caching; local JWT verification is the standard for Supabase backend integrations and drastically reduces latency.
- **Rejected because**: B adds unnecessary complexity for edge cases handled by token expiration; C leaves a severe performance bottleneck.

### Issue: Dynamic SQL Construction / Injection Risk (files: backend/src/routes/statements.ts)
- **Status**: Implemented
- **Problem**: Bulk linking of `StatementRow`s uses `prisma.$executeRawUnsafe` with raw string concatenation. While currently regex-validated, it's highly fragile and risks SQL injection.
- **Options considered**: A: Use parameterized query with `Prisma.sql`; B: Iterate and use `prisma.statementRow.update` wrapped in a `$transaction`; C: Use `pg-format` library.
- **Decision**: Option B. Prisma handles `$transaction` batches efficiently for the typical statement size, and it completely removes raw SQL, making it fundamentally secure and aligned with Prisma idioms.
- **Rejected because**: A is difficult to construct for dynamic multiple value tuples in Prisma; C adds an unnecessary dependency.

### Issue: Reconciliation Engine Ignores Inactive Policies (files: backend/src/lib/reconciliation/engine.ts)
- **Status**: Implemented
- **Problem**: `runReconciliation` compares transactions against `ACTIVE` policies only, meaning tail commissions or chargebacks on termed/lapsed policies are silently ignored.
- **Options considered**: A: Fetch all policies that are `ACTIVE` OR have transactions in the current `statementPeriod`; B: Fetch absolutely ALL policies for the carrier; C: Defer.
- **Decision**: Option A. It correctly captures trailing payments on inactive policies without the performance penalty of loading the entire historical policy table.
- **Rejected because**: B scales poorly as the database grows; C leaves a gap in financial tracking.

### Issue: Flawed Missing Payment Status Resolution (files: backend/src/lib/reconciliation/engine.ts)
- **Status**: Implemented
- **Problem**: When variance drops to zero, the engine updates the status to `RESOLVED_PAID` only if the previous status was `OPEN`. If it was manually marked `FALSE_POSITIVE`, it skips updating the `actualAmount` entirely, leaving stale data.
- **Options considered**: A: Unconditionally update `actualAmount` and `variance` when variance <= 1, and only update the status if it was `OPEN`; B: Unconditionally update both amounts and status to `RESOLVED_PAID`.
- **Decision**: Option A. It ensures the ledger is mathematically accurate while respecting the user's manual classification of the missing payment.
- **Rejected because**: B overrides a human decision (e.g., manually marked as `FALSE_POSITIVE`), which degrades UX.

### Issue: Incomplete Frontend Cache Invalidation (files: frontend/src/hooks/useStatements.ts)
- **Status**: Implemented
- **Problem**: After a statement is confirmed, the UI invalidates statements and transactions, but fails to invalidate `dashboard` and `missingPayments`, leaving those views stale until a refresh.
- **Options considered**: A: Add explicit `queryClient.invalidateQueries` for `dashboard` and `missingPayments` to `onSuccess`; B: Implement global polling.
- **Decision**: Option A. It directly and efficiently targets the affected domains, matching React Query best practices.
- **Rejected because**: B causes unnecessary refetches of unaffected data.

### Issue: Floating-Point Drift in AI Parser Totals (files: backend/src/routes/statements.ts)
- **Status**: Implemented
- **Problem**: The fallback `totalAmount` calculation relies on floating-point multiplication (`amount * 100`) before rounding, which is susceptible to drift.
- **Options considered**: A: Use `Math.round(Number((amount * 100).toFixed(4)))` or similar string-based protection; B: Use `decimal.js`; C: Defer.
- **Decision**: Option A. A simple string-based precision constraint before rounding fixes IEEE 754 precision issues during the sum without adding a heavy library.
- **Rejected because**: B adds unnecessary weight for a single fallback calculation; C leaves occasional off-by-a-cent bugs.

### Issue: Naive String Chunking in Fallback AI Parser (files: backend/src/lib/openai/parser.ts)
- **Status**: Implemented
- **Problem**: `fallbackChunkParse` slices raw text blindly by a 3000-character limit, splitting names, numbers, or policy IDs straight down the middle and corrupting rows.
- **Options considered**: A: Split the text by `\n` and group lines into chunks (e.g., 50 lines per chunk); B: Use a sentence-aware tokenizer.
- **Decision**: Option A. Line-based chunking is the standard, safest way to handle delimited/tabular text extraction, ensuring no data row is bifurcated.
- **Rejected because**: B is overkill and slower for newline-delimited text.

## Session — 2026-08-10 12:02 IST

### Issue: Floating-Point Math in Financial Calculations (files: backend/src/lib/reconciliation/engine.ts)
- **Status**: Decided, not yet implemented
- **Problem**: The reconciliation engine casts Prisma's `Decimal` types to native Javascript `Number` (IEEE 754 floats) to perform subtraction for `actualAmount` and `expectedAmount`, which introduces precision drift.
- **Options considered**: A: Refactor calculations to use `Prisma.Decimal` directly for absolute precision; B: Convert values to integer cents before math and divide afterward; C: Defer and let small drift happen.
- **Decision**: Option A. Prisma naturally returns `Decimal` for these fields, so keeping them as `Decimal` avoids conversion loss and is perfectly consistent with the rest of the backend data model.
- **Rejected because**: B requires unnecessary manual conversions making the code harder to read; C is unacceptable for financial software.
- **Notes**: Must also update `calculateExpectedCommission` to return `Prisma.Decimal` instead of a JS `number`.

### Issue: AI Parser Schema Mapping Edge Case (files: backend/src/lib/openai/parser.ts)
- **Status**: Decided, not yet implemented
- **Problem**: When computing `expectedCols`, filtering with `v !== undefined` allows `null` values to pass, which evaluates to `0` in `Math.max()` and can incorrectly result in an expected column count of 1.
- **Options considered**: A: Change filter to `v != null` to strip both `undefined` and `null`, then handle empty arrays correctly; B: Keep the behavior and rely on the AI chunk fallback when this fails.
- **Decision**: Option A. It's a precise, simple correctness fix that removes a subtle bug without any negative blast radius.
- **Rejected because**: B relies on an expensive LLM fallback for something that can be handled locally with zero cost.
- **Notes**: Empty array to `Math.max()` returns `-Infinity`, so must add a check `validIndices.length > 0`.

### Issue: Background Job Failure Visibility (files: backend/src/routes/jobs.ts)
- **Status**: Decided, not yet implemented
- **Problem**: Cron jobs use `Promise.allSettled` but silently ignore any rejected promises, meaning email failures or batch errors are completely hidden from logs.
- **Options considered**: A: Iterate over results and `console.error` any rejected promises; B: Introduce a `JobLog` database table for persistence; C: Defer, assuming the environment captures unhandled rejections.
- **Decision**: Option A. It's low effort, perfectly matches the current logging paradigm, and restores visibility without adding structural weight.
- **Rejected because**: B is overkill for the current size of the application; C is factually incorrect as `allSettled` explicitly catches rejections and swallows them.
- **Notes**: Apply this to both `check-renewals` and `weekly-summary` jobs.

### Issue: Missing Database Index on ReviewStatus (files: backend/prisma/schema.prisma)
- **Status**: Deferred
- **Problem**: `StatementRow` queries filter by `reviewStatus`, but there is only an index on `statementId`.
- **Options considered**: A: Add composite index `@@index([statementId, reviewStatus])`; B: Defer.
- **Decision**: Option B (Defer). The existing `statementId` index reduces the search space to a single statement (typically hundreds of rows). Filtering the remaining rows by `reviewStatus` in Postgres is practically instantaneous, so the composite index wastes space for negligible gain.
- **Rejected because**: A adds unnecessary schema complexity and write overhead without a proven performance need.
- **Notes**: Revisit if statements start containing hundreds of thousands of rows.

### Issue: Prisma Update Pattern (IDOR safety) (files: backend/src/routes/producers.ts)
- **Status**: Decided, not yet implemented
- **Problem**: Routes use a two-step `findFirst` (with `agencyId`) followed by an `update` (with only `id`), which is currently safe but fragile to future refactors if the `findFirst` is ever removed or modified.
- **Options considered**: A: Refactor to `updateMany` which accepts `agencyId` in the `where` clause; B: Defer, as it is not actively vulnerable.
- **Decision**: Option A. Structurally enforcing the tenant check at the database level during the update query is the safest long-term pattern, eliminating the IDOR risk entirely by design.
- **Rejected because**: B leaves a fragile pattern that relies entirely on developer diligence during future PRs.
- **Notes**: Will require updating multiple routes where this pattern exists (e.g., producers, maybe policies).

### Issue: TanStack Query Placeholder Data Syntax (files: frontend/src/hooks/useCarriers.ts)
- **Status**: Deferred
- **Problem**: Uses `placeholderData: (prev: any) => prev` instead of the semantic `keepPreviousData` function from `@tanstack/react-query`.
- **Options considered**: A: Import and use `keepPreviousData`; B: Defer.
- **Decision**: Option B (Defer). The current syntax is functionally identical to what `keepPreviousData` does internally in React Query v5. The benefit is purely cosmetic and doesn't justify the code churn.
- **Rejected because**: A introduces unnecessary file edits for no behavioral change.
- **Notes**: Can be fixed passively next time these files are touched for a feature.

## Session — 2026-08-10 12:24 IST

### Issue: IDOR Vulnerability in Carrier Fetching (files: backend/src/routes/statements.ts)
- **Status**: Implemented
- **Problem**: `processStatementAsync` fetches a carrier by ID for AI hinting without verifying if the carrier belongs to the requesting `agencyId`, allowing cross-tenant name leaks via LLM prompt.
- **Options considered**: A: Add `agencyId` to the query via `findFirst`; B: Pass the carrier name directly from the frontend request; C: Defer.
- **Decision**: Option A. It fully closes the IDOR risk at the database level and adheres to the project's multi-tenant scoping rules.
- **Rejected because**: B relies on client trust for the carrier name, which could still be manipulated; C leaves a security vulnerability open.
- **Notes**: Must ensure we handle the case where `findFirst` returns null gracefully.

### Issue: CUID Standard Violation (files: backend/src/routes/statements.ts)
- **Status**: Implemented
- **Problem**: The statement confirmation route manually generates `crypto.randomUUID()` for `CommissionTransaction` IDs before a bulk `createMany` insert, violating the AGENTS.md rule that all IDs must be CUIDs.
- **Options considered**: A: Install `@paralleldrive/cuid2` and generate CUIDs manually; B: Omit the ID and let Prisma generate it; C: Keep using UUIDs.
- **Decision**: Option A. It restores adherence to the core architectural rules and ensures consistent database state.
- **Rejected because**: B is impossible because `createMany` doesn't return generated IDs and we need the `txId` immediately to link `StatementRow`s; C violates strict project conventions.

### Issue: Concurrent Reconciliation Race Condition (files: backend/src/lib/reconciliation/engine.ts, backend/prisma/schema.prisma)
- **Status**: Implemented
- **Problem**: `runReconciliation` lacks concurrency protection. If triggered twice simultaneously for the same statement period, it will create duplicate `MissingPayment` records because there is no DB-level uniqueness guarantee.
- **Options considered**: A: Add `@@unique([policyId, statementPeriod])` constraint to `MissingPayment`; B: Use Upstash Redis distributed locks; C: Defer.
- **Decision**: Option A. It enforces absolute idempotency at the database layer and eliminates the race condition permanently without relying on optional caching infrastructure.
- **Rejected because**: B is fragile since Redis is documented as an optional dependency (disabled if env vars are missing); C risks data corruption and duplicate ledger entries.

### Issue: OOM Risk in Policy Year Job (files: backend/src/routes/jobs.ts)
- **Status**: Implemented
- **Problem**: The `update-policy-years` cron job fetches all `ACTIVE` policies on the platform into memory using an unbounded `findMany`, creating a severe out-of-memory risk at scale.
- **Options considered**: A: Implement cursor-based pagination; B: Use `skip`/`take` offset pagination; C: Defer.
- **Decision**: Option A. Cursor-based pagination scales infinitely and keeps memory footprint small and constant, regardless of platform growth.
- **Rejected because**: B becomes unacceptably slow as offset size grows; C is a ticking time bomb for production stability.

### Issue: Incomplete Agency Scoping on Post-Update Read (files: backend/src/routes/producers.ts)
- **Status**: Implemented
- **Problem**: Following a previous session's fix to use `updateMany` with `agencyId`, the route fetches the updated producer using an unscoped `findUnique`. 
- **Options considered**: A: Replace with `findFirst({ where: { id: producerId, agencyId: ctx.agencyId } })`; B: Defer.
- **Decision**: Option A. Even though the preceding `updateMany` guarantees the record belongs to the agency, using a fully scoped read adheres to defense-in-depth principles and keeps query patterns consistent.
- **Rejected because**: B leaves a pattern that looks like an IDOR during security audits and could become vulnerable if refactored.
- **Notes**: This complements the "Prisma Update Pattern (IDOR safety)" decision from 2026-08-10 12:02 IST.

### Issue: AI Parser Rate-Limit Vulnerability (files: backend/src/lib/openai/parser.ts)
- **Status**: Implemented
- **Problem**: `callLLM` does not have retry logic for `429 Too Many Requests`. Since the fallback parser fires multiple chunks in parallel, it easily hits rate limits and fails the entire statement parse.
- **Options considered**: A: Add an exponential backoff loop inside `callLLM`; B: Add a heavy retry library like `async-retry`; C: Force chunk parsing to be sequential instead of parallel.
- **Decision**: Option A. A lightweight, native while-loop with exponential backoff specifically handling rate limit codes is sufficient and avoids adding external dependencies.
- **Rejected because**: B adds unnecessary weight; C heavily degrades performance for all users, penalizing normal workloads to avoid edge-case rate limits.

## Session — 2026-08-12 15:52 IST

### Issue: Middleware / Route Protection is Ignored (files: frontend/src/proxy.ts)
- **Status**: Decided, not yet implemented
- **Problem**: Edge route protection and token refreshing logic is placed in `frontend/src/proxy.ts`, which Next.js ignores, allowing unauthenticated client-side navigation.
- **Options considered**: A: Rename `proxy.ts` to `middleware.ts`; B: Import `proxy.ts` into a new `middleware.ts`; C: Move route protection to individual layouts.
- **Decision**: Option A. Renaming is the idiomatic Next.js way to activate edge middleware and involves zero additional complex logic.
- **Rejected because**: B adds unnecessary indirection; C removes edge protection entirely, missing the point of Next.js middleware.

### Issue: Missing Tenant Scope in Query Keys (files: frontend/src/lib/api.ts, frontend/src/hooks/*)
- **Status**: Implemented
- **Problem**: TanStack Query keys lack the `agencyId`, meaning the cache could erroneously serve data from a previously logged-in tenant if a user switches accounts in the same browser.
- **Options considered**: A: Explicitly wipe the JS memory state via `window.location.href = '/?auth=login'` on 401s and during `signOut()`; B: Prepend `agencyId` to every query key across all hooks.
- **Decision**: Option A. In a single-tenant-per-user architecture, explicitly forcing a hard navigation on logout/401 clears the global QueryClient robustly. This avoids the massive boilerplate and async complexity of threading `agencyId` into every single hook and server prefetch.
- **Rejected because**: B requires widespread refactoring of every hook and prefetch call for a multi-tenant feature that doesn't exist in the data model.
- **Notes**: Must ensure we forcefully redirect to `/?auth=login` in the `api.ts` 401 handler so the memory is completely cleared.

### Issue: Redundant Client-Side Prefetching (files: frontend/src/components/providers/QueryProvider.tsx)
- **Status**: Implemented
- **Problem**: `QueryProvider.tsx` runs client-side `prefetchQuery` for data already being securely prefetched and hydrated by the Server Component in `(dashboard)/layout.tsx`, causing redundant network requests.
- **Options considered**: A: Delete `PrefetchManager` entirely; B: Keep it but only prefetch data not hydrated by the server.
- **Decision**: Option A. The core dashboard routes are hydrated by the server. Background client prefetching blindly on mount for leaf nodes wastes bandwidth; prefetching should rely on the server hydration.
- **Rejected because**: B still performs unprompted client fetching for routes the user might not even visit.

### Issue: Overly Aggressive Caching for Financial Data (files: frontend/src/hooks/useTransactions.ts, useDashboard.ts, useMissingPayments.ts)
- **Status**: Implemented
- **Problem**: Financial hooks use a 2-5 minute `staleTime`, which can display outdated ledger data if a user switches tabs after a mutation in another session.
- **Options considered**: A: Reduce `staleTime` to `0`; B: Reduce `staleTime` to `30 * 1000` (30s); C: Leave as is.
- **Decision**: Option B. A 30-second stale time strikes the right balance: it prevents rapid re-fetching during quick UI toggles but ensures financial data doesn't stay dangerously stale for minutes.
- **Rejected because**: A degrades UX by causing loading spinners on every single back/forward navigation; C prioritizes network savings over financial correctness.

### Issue: Optimistic Update Rollback Risk (files: frontend/src/hooks/useStatements.ts)
- **Status**: Implemented
- **Problem**: The optimistic update for statement rows rolls back failures by invalidating the query instead of reverting to the exact snapshot, which can cause race conditions during rapid consecutive row approvals.
- **Options considered**: A: Return `previousData` in `onMutate` and restore it in `onError` using `setQueryData`; B: Remove optimistic updates entirely.
- **Decision**: Option A. It's the standard TanStack Query pattern for optimistic updates and guarantees state consistency if a network error occurs.
- **Rejected because**: B severely degrades the perceived performance of the review workflow, which needs to be snappy.

### Issue: Client vs. Server Data Fetching Missed Opportunities (files: frontend/src/app/(dashboard)/policies/[policyId]/page.tsx, carriers/[carrierId]/page.tsx)
- **Status**: Deferred
- **Problem**: Detail pages fetch their initial data entirely on the client, resulting in skeleton loaders on every navigation despite being prime candidates for SSR.
- **Options considered**: A: Convert page shells to Server Components; B: Dehydrate query state in a `loading.tsx`; C: Defer this optimization.
- **Decision**: Option C (Defer). While SSR is better, the current client-side fetching works reliably and uses skeleton loaders properly. Converting them is a cosmetic optimization that doesn't fix a functional bug.
- **Rejected because**: A and B introduce structural churn for marginal perceived performance gains on leaf pages.

## Session — 2026-08-12 15:58 IST (Correction)

### Issue: Middleware / Route Protection is Ignored (files: frontend/src/proxy.ts)
- **Status**: Not reproduced / Invalid finding
- **Problem**: Previously decided to rename `proxy.ts` to `middleware.ts` because Next.js ignored it.
- **Decision**: Overriding previous decision from 2026-08-12 15:52 IST because of a newly discovered flaw. Next.js 16.2.4 (Turbopack) actually explicitly deprecated the `middleware.ts` convention in favor of `proxy.ts` and exporting `async function proxy(...)`. Our earlier attempt to rename it to `middleware.ts` caused a build failure (`Middleware is missing expected function export name`). The `proxy.ts` file was completely correct all along.
- **Action**: Reverted the rename. No further action needed for route protection.

### Issue: Missing Local JWT Verification (files: backend/src/middleware/auth.ts)
- **Status**: Not reproduced / Invalid finding
- **Problem**: Previously decided to replace `supabase.auth.getUser(token)` with local `jwt.verify(token, SUPABASE_JWT_SECRET)` to reduce latency.
- **Decision**: Overriding previous decision from 2026-08-10 11:35 IST. Supabase Auth v2 now uses asymmetric algorithms like ES256 or RS256 by default for JWTs, which cannot be verified using a simple symmetric `SUPABASE_JWT_SECRET` via `jsonwebtoken` without fetching the public JWKS. This caused complete authentication failure (`invalid algorithm`). Since we already implemented Redis caching for tokens in this middleware, the network call to `getUser(token)` only happens once per token anyway, making the latency negligible.
- **Action**: Reverted back to using `supabase.auth.getUser(token)`.

## Session — 2026-08-12 16:15 IST

### Issue: Cross-Tenant Data Leak via Forced Fetch Caching (files: frontend/src/lib/api-server.ts)
- **Status**: Decided, not yet implemented
- **Problem**: `getMeServer`, `getDashboardServer`, and `getCarriersServer` force Next.js fetch caching using `next: { revalidate: 60 }`, which caches responses globally based on URL, leaking tenant data across users.
- **Options considered**: A: Change `revalidate: 60` to `cache: 'no-store'`; B: Use React `cache()` for deduplication instead of Next.js fetch cache; C: Append `agencyId` to the fetch URL.
- **Decision**: Option A. Setting `cache: 'no-store'` ensures no cross-tenant data is ever cached globally. Next.js 13+ automatically deduplicates identical `fetch` requests within the same render pass, so we don't need additional caching mechanisms.
- **Rejected because**: B is unnecessary because `fetch` is automatically deduplicated per-request; C is a hacky workaround that pollutes API route signatures.

### Issue: Missing Payments Cache Key Mismatch (files: frontend/src/hooks/useStatements.ts)
- **Status**: Decided, not yet implemented
- **Problem**: `useConfirmStatement` attempts to invalidate `['missingPayments']`, but the actual query key used by the missing payments hook is `['missing-payments']`.
- **Options considered**: A: Change the invalidation string to `['missing-payments']`; B: Extract query keys into a shared constant file.
- **Decision**: Option A. It directly fixes the bug and matches the existing codebase convention of using inline string arrays for query keys.
- **Rejected because**: B requires widespread refactoring for a minor typo fix, violating the principle of minimal churn.

### Issue: Bypassed TanStack Query Cache on Statement Upload (files: frontend/src/app/(dashboard)/statements/upload/page.tsx)
- **Status**: Decided, not yet implemented
- **Problem**: `StatementUploadPage` calls the raw `uploadStatement(formData)` API function instead of using the `useUploadStatement` mutation hook, failing to invalidate the `['statements']` query cache on success.
- **Options considered**: A: Replace raw API call with `useUploadStatement().mutateAsync`; B: Manually call `queryClient.invalidateQueries(['statements'])` in the page.
- **Decision**: Option A. The hook already encapsulates the invalidation logic. Reusing it ensures consistency and keeps the page component focused on UI.
- **Rejected because**: B duplicates invalidation logic that already exists in the hook layer.

### Issue: Zustand Store Polluting Server Boundaries (files: frontend/src/store/ui.ts)
- **Status**: Not reproduced
- **Problem**: `useUIStore` accesses `localStorage` directly in its actions (e.g., `checkFirstVisit`), which was flagged as a potential SSR risk.
- **Decision**: The action `checkFirstVisit` is only invoked inside a `useEffect` hook in `WalkthroughWelcome.tsx`, meaning it strictly runs on the client after hydration. Furthermore, the `localStorage` access is wrapped in a `try/catch` block. There is no actual SSR hydration mismatch or crash risk here.

### Issue: Potential Optimistic Update Race Condition (files: frontend/src/hooks/useStatements.ts)
- **Status**: Not reproduced
- **Problem**: Optimistic updates manually adjust pagination and status counts, which could drift if multiple concurrent updates occur before settling.
- **Decision**: The hook correctly uses `queryClient.invalidateQueries` inside `onSettled`, which forces a fresh refetch from the server once the mutations complete. This perfectly repairs any temporary drift in the UI counts. The implementation is robust as-is.

### Issue: Layout Waterfalls (files: frontend/src/app/(dashboard)/layout.tsx)
- **Status**: Not reproduced
- **Problem**: The dashboard layout waits for `supabase.auth.getSession()` to complete before initiating `Promise.all` data prefetches, seemingly causing a sequential network delay.
- **Decision**: `supabase.auth.getSession()` on the server parses the JWT from the cookie locally and does not make a network call. The latency is sub-millisecond, so executing it sequentially before the prefetches does not create a meaningful waterfall or performance degradation.

## Session — 2026-08-12 21:50 IST

### Issue: Insecure Route Protection via getSession (files: frontend/src/proxy.ts, frontend/src/app/(dashboard)/layout.tsx)
- **Status**: Deferred
- **Problem**: `proxy.ts` and `layout.tsx` use `getSession()` for route protection, which only checks the local cookie's expiry and does not verify if the session has been revoked on the server.
- **Options considered**: A: Replace `getSession()` with `getUser()` everywhere; B: Keep `getSession()` in middleware but use `getUser()` in `layout.tsx`; C: Defer / keep as is.
- **Decision**: Option C (Defer). Given that the backend API strictly validates tokens on every request using Redis caching, a revoked user will immediately receive 401s on any API call, triggering the global frontend 401 handler to force a logout and hard refresh.
- **Rejected because**: A degrades perceived performance unacceptably (adds ~500ms to every navigation); B adds latency to initial loads without fully solving the issue for SPA navigations.

### Issue: Tenant Data Leakage in Query Cache (files: frontend/src/hooks/*)
- **Status**: Not reproduced / Already Implemented
- **Problem**: TanStack Query keys are global to the entity type and do not include `agencyId`.
- **Decision**: A previous decision (2026-08-12 15:52 IST) already implemented a robust fix by forcefully wiping the JS memory state via a hard navigation (`window.location.href = '/?auth=login'`) on logout/401, completely clearing the global QueryClient without needing massive refactoring.
- **Action**: No further action needed.

### Issue: Bypassed Cache Invalidation on Mutations (files: frontend/src/app/onboarding/page.tsx)
- **Status**: Decided, not yet implemented
- **Problem**: `frontend/src/app/onboarding/page.tsx` calls `await createOnboarding(data)` directly in the form handler instead of using a `useMutation` hook, failing to properly invalidate `['me']`.
- **Options considered**: A: Create a `useCreateOnboarding` hook in `useUser.ts` that wraps the mutation; B: Manually call `queryClient.invalidateQueries` in the `onSubmit` handler.
- **Decision**: Option A. It correctly encapsulates the mutation and cache invalidation logic inside the hook layer, ensuring the component only worries about UI.
- **Rejected because**: B leaks cache management logic into the view layer.

### Issue: Excessive Layout Prefetching / Waterfalls (files: frontend/src/app/(dashboard)/layout.tsx)
- **Status**: Decided, not yet implemented
- **Problem**: `(dashboard)/layout.tsx` prefetches `getDashboardServer` and `getCarriersServer` globally. If a user lands directly on `/settings`, they pay the SSR cost of fetching dashboard metrics they don't need.
- **Options considered**: A: Remove these prefetches from `layout.tsx` and move them to `(dashboard)/dashboard/page.tsx` and `carriers/page.tsx`; B: Wrap them in Suspense boundaries in `layout.tsx`.
- **Decision**: Option A. Prefetching data in a global layout for a specific leaf page is an anti-pattern. Moving the prefetch to the specific page eliminates over-fetching and speeds up initial load for all other pages.
- **Rejected because**: B still executes unnecessary database queries for metrics on pages that will never display them.

### Issue: Stale Data Defaults for Financial Metrics (files: frontend/src/components/providers/QueryProvider.tsx)
- **Status**: Not reproduced / Already Implemented
- **Problem**: Global `staleTime` is set to 5 minutes, which was flagged as dangerously stale for financial data.
- **Decision**: A previous decision (2026-08-12 15:52 IST) already reduced the `staleTime` for financial hooks (`useTransactions.ts`, `useDashboard.ts`, `useMissingPayments.ts`) to 30 seconds. The global default is now safely overridden by these specific hooks.
- **Action**: No further action needed.

### Issue: Missing Granular Loading & Error Boundaries (files: frontend/src/app/(dashboard)/*)
- **Status**: Decided, not yet implemented
- **Problem**: The `(dashboard)` route only has a single root `loading.tsx` and lacks any `error.tsx` files. A fetch error anywhere crashes the whole dashboard, and page transitions rely on a global loader.
- **Options considered**: A: Add `loading.tsx` and `error.tsx` to major sub-routes (`/policies`, `/statements`, `/ledger`, `/carriers`); B: Add a global `error.tsx` at the root and keep the global loader.
- **Decision**: Option A. The App Router's primary strength is nested boundaries. Adding localized loading/error states prevents full-page crashes and provides a smoother experience.
- **Rejected because**: B leaves UX fragile and disruptive when minor errors occur.

### Issue: Fragmented Data Access via Direct API Hooks (files: frontend/src/app/(dashboard)/settings/page.tsx)
- **Status**: Decided, not yet implemented
- **Problem**: `(dashboard)/settings/page.tsx` imports raw API functions (`getTeam`, `updateProfile`) and uses inline `useQuery`/`useMutation` instead of relying on centralized hooks in `src/hooks/`.
- **Options considered**: A: Extract these into `useUser.ts` (or `useTeam.ts`) and use them in the settings page; B: Defer.
- **Decision**: Option A. Maintaining a single source of truth for query keys is essential to avoid subtle cache collision or stale data bugs.
- **Rejected because**: B allows tech debt to accumulate in a core architectural pattern.

### Issue: Brittle Optimistic Update Logic (files: frontend/src/hooks/useStatements.ts)
- **Status**: Deferred
- **Problem**: `useUpdateStatementRow` manually iterates through all `['statementRows']` queries in the cache to update counts and filter out rows during an optimistic update.
- **Options considered**: A: Refactor to only apply to `['statement', statementId]` and drop pagination sync; B: Defer.
- **Decision**: Option B (Defer). As noted in a previous decision log entry ("Potential Optimistic Update Race Condition"), the `onSettled` invalidation correctly repairs any temporary drift. The complex logic currently works and provides an instant snappy feel for the reviewer.
- **Rejected because**: A degrades perceived performance of the review UI.

## Session — 2026-08-25 16:15 IST

### Issue: JWT Token logged to stderr (files: backend/src/middleware/auth.ts)
- **Status**: Implemented
- **Problem**: The auth middleware logs the incoming token string to stderr, leaking it to production logs.
- **Options considered**: A: Remove the line completely; B: Mask the token (e.g., `token.substring(0,5) + '...'`).
- **Decision**: Option A. The log is purely debug noise and should not be in production at all.
- **Rejected because**: B still logs unnecessary debug info in a hot path.

### Issue: Billing Cancel Does Not Cancel LemonSqueezy Subscription (files: backend/src/routes/billing.ts)
- **Status**: Implemented
- **Problem**: The cancellation endpoint downgrades the agency locally but does not contact LemonSqueezy to cancel the billing on their end.
- **Options considered**: A: Call LemonSqueezy API to cancel the subscription immediately when the user clicks cancel; B: Wait until the end of the billing period to downgrade.
- **Decision**: Option A. Canceling the subscription via the `cancelSubscription` method from `@lemonsqueezy/lemonsqueezy.js` stops further charges immediately, which is the safest default for a billing bug.
- **Rejected because**: B adds complexity (storing/syncing period end dates) that isn't strictly necessary for a V1 fix.

### Issue: Hardcoded Production Server IP Exposed in Source (files: frontend/next.config.ts)
- **Status**: Implemented
- **Problem**: The production IP is hardcoded as a fallback, risking direct IP access bypassing WAF.
- **Options considered**: A: Remove the fallback and throw an error if `BACKEND_API_URL` is missing; B: Change fallback to `http://localhost:4000`.
- **Decision**: Option B. Changing the fallback to `http://localhost:4000` secures the source code while maintaining local development convenience.
- **Rejected because**: A degrades the developer experience unnecessarily.

### Issue: Frontend `start` Script Runs Dev Server Instead of Production Build (files: frontend/package.json)
- **Status**: Implemented
- **Problem**: `npm run start` launches the slow, unoptimized development server (`next dev`) instead of serving the built artifacts.
- **Options considered**: A: Change to `"start": "next start"`.
- **Decision**: Option A. This is the only correct way to run a Next.js app in production.
- **Rejected because**: N/A

### Issue: `reactStrictMode: false` Disables React Safety Checks (files: frontend/next.config.ts)
- **Status**: Implemented
- **Problem**: Strict mode is disabled in `next.config.ts`, hiding lifecycle bugs that could cause memory leaks.
- **Options considered**: A: Set to `true`; B: Defer.
- **Decision**: Option A. StrictMode is essential for catching bugs early in Next.js App Router applications.
- **Rejected because**: B leaves technical debt that will eventually cause production instability.

### Issue: Floating-Point Math in Financial Calculations (files: backend/src/lib/reconciliation/splits.ts)
- **Status**: Implemented
- **Problem**: `splits.ts` uses native Javascript `Number` multiplication for computing producer splits, causing floating-point precision loss.
- **Options considered**: A: Refactor to use `Prisma.Decimal`; B: Convert to integer cents for math, then back.
- **Decision**: Option A. Prisma natively provides `Decimal` and this perfectly aligns with the previous decision for `engine.ts`.
- **Rejected because**: B requires manual conversion boilerplate everywhere.

### Issue: Reconciliation Engine Email Indentation Bug (files: backend/src/lib/reconciliation/engine.ts)
- **Status**: Implemented
- **Problem**: Misleading indentation makes `if (admins.length > 0)` look like it's outside its actual block.
- **Options considered**: A: Reformat the code.
- **Decision**: Option A. It's a trivial fix that prevents future developer confusion.
- **Rejected because**: N/A

### Issue: Stale `stripe` Dependency (files: backend/package.json)
- **Status**: Implemented
- **Problem**: The backend uses LemonSqueezy but has a stale `stripe` dependency in `package.json`.
- **Options considered**: A: Uninstall `stripe` and remove stale comment; B: Defer.
- **Decision**: Option A. Reduces bundle size and attack surface.
- **Rejected because**: B keeps dead code and confusion.

### Issue: `$queryRawUnsafe` Usage (files: backend/src/routes/auth.ts, dashboard.ts, forecast.ts)
- **Status**: Implemented
- **Problem**: Queries use `$queryRawUnsafe` instead of `$queryRaw`, risking future SQL injection if string interpolation is ever added.
- **Options considered**: A: Migrate to tagged template literals with `$queryRaw`; B: Defer because it's currently parameterized safely.
- **Decision**: Option A. Eliminates future risk at the type level.
- **Rejected because**: B leaves a fragile pattern in place.

### Issue: Producer Statement Email Fire-and-Forget (files: backend/src/routes/producers.ts)
- **Status**: Implemented
- **Problem**: Email is sent via Resend after the HTTP response without `runBackground()`, risking the serverless process being killed before execution.
- **Options considered**: A: Wrap the call in `runBackground()`; B: Send synchronously before returning the response.
- **Decision**: Option A. Avoids latency for the user while ensuring delivery using Vercel's `waitUntil` semantics.
- **Rejected because**: B slows down the API response unnecessarily.

### Issue: Excessive `as any` Type Assertions (files: backend/src/*)
- **Status**: Implemented
- **Problem**: 30+ type casts defeat TypeScript safety (e.g. `req.dbUser as any`).
- **Options considered**: A: Create proper type definitions and augmentations; B: Defer.
- **Decision**: Option A. TypeScript safety is paramount for a financial application.
- **Rejected because**: B allows tech debt to accumulate.

### Issue: Duplicate Code — Producer Statement Data Fetching (files: backend/src/routes/producers.ts)
- **Status**: Implemented
- **Problem**: `GET` and `POST` statement routes duplicate 90 lines of data fetching and formatting logic.
- **Options considered**: A: Extract to a shared helper function; B: Defer.
- **Decision**: Option A. DRY principle.
- **Rejected because**: B makes future modifications to statements error-prone.

### Issue: Missing Rate Limiting on Sensitive Endpoints (files: backend/src/routes/*)
- **Status**: Implemented
- **Problem**: Endpoints like `/api/onboarding` and `/api/statements/upload` lack rate limiting, risking abuse.
- **Options considered**: A: Apply the existing `rateLimiter` middleware; B: Defer.
- **Decision**: Option A. Reuses existing infrastructure to close a security gap.
- **Rejected because**: B leaves the application vulnerable to spam and cost-overruns.

### Issue: Duplicate PDF Libraries (files: backend/package.json)
- **Status**: Implemented
- **Problem**: `pdfkit` is installed alongside `@react-pdf/renderer` but unused.
- **Options considered**: A: Uninstall `pdfkit`.
- **Decision**: Option A. Removes dead weight.
- **Rejected because**: N/A

### Issue: Forecast Cache Uses In-Memory Map (files: backend/src/routes/forecast.ts)
- **Status**: Implemented
- **Problem**: `new Map()` cache resets on every serverless invocation, making it useless.
- **Options considered**: A: Move to Upstash Redis; B: Defer.
- **Decision**: Option A. Redis is already configured and this fixes the cross-instance cache misses.
- **Rejected because**: B leaves a broken caching mechanism in place.

### Issue: `@ts-ignore` in Entry File (files: backend/src/index.ts)
- **Status**: Implemented
- **Problem**: Unexplained suppression hides a type error.
- **Options considered**: A: Fix the underlying error; B: Change to `@ts-expect-error` with a comment.
- **Decision**: Option A. The best way to handle a type error is to fix it.
- **Rejected because**: B leaves a potential blind spot.

### Issue: Insecure Route Protection via getSession (files: frontend/src/proxy.ts)
- **Status**: Deferred
- **Problem**: Uses unverified `getSession()` for route protection, which can be spoofed by client cookies.
- **Decision**: Deferred. Conforming to a previous decision from 2026-08-12 21:50 IST ("Insecure Route Protection via getSession"). The backend API strictly validates tokens on every request, so any spoofing immediately triggers a 401 and global logout on the first data fetch. No fix needed.

### Issue: Backend `SUPABASE_ANON_KEY` Fallback (files: backend/src/middleware/auth.ts)
- **Status**: Implemented
- **Problem**: `env.ts` doesn't validate `SUPABASE_ANON_KEY`, and `auth.ts` insecurely falls back to the service role key.
- **Options considered**: A: Add to `env.ts` and remove fallback; B: Defer.
- **Decision**: Option A. Prevents accidental exposure and misuse of the service role key.
- **Rejected because**: B leaves a dangerous security fallback.

### Issue: Email Templates Use Raw HTML Strings (files: backend/src/lib/email.ts)
- **Status**: Implemented
- **Problem**: Inline HTML without escaping user input, risking XSS in email clients.
- **Options considered**: A: Use a simple HTML entity escape function for interpolated strings; B: Introduce an entire template engine.
- **Decision**: Option A. A lightweight escape utility secures the templates without the heavy footprint of an engine like Handlebars or MJML.
- **Rejected because**: B is overkill for the small number of transactional emails.

### Issue: Missing Input Validation on Several GET Endpoints (files: backend/src/routes/*)
- **Status**: Implemented
- **Problem**: Query params are read directly from `req.query` without Zod validation.
- **Options considered**: A: Add `validateRequest` schemas; B: Defer.
- **Decision**: Option A. Ensures consistent boundary validation.
- **Rejected because**: B allows malformed inputs to reach business logic.

### Issue: Reconciliation Engine Doesn't Handle Negative Premiums (files: backend/src/lib/reconciliation/engine.ts)
- **Status**: Implemented
- **Problem**: Chargebacks (negative premiums) can lead to negative expected commissions, triggering false positive "Missing Payments".
- **Options considered**: A: Guard against `annualPremium <= 0` and skip calculation; B: Allow negative expectations.
- **Decision**: Option A. Missing Payments should only track positive shortfalls.
- **Rejected because**: B clutters the UI with mathematically true but operationally useless "overpayments" that confuse agents.

### Issue: `policyYear` Calculation Mismatch (files: backend/src/routes/jobs.ts, backend/src/lib/policyYear.ts)
- **Status**: Implemented
- **Problem**: Duplicated logic between the cron job and the utility file.
- **Options considered**: A: Import and use `calculatePolicyYear` in `jobs.ts`.
- **Decision**: Option A. Single source of truth.
- **Rejected because**: N/A

### Issue: Unused `cuid2` Package (files: backend/package.json)
- **Status**: Not reproduced / Invalid finding
- **Problem**: Unused dependency.
- **Options considered**: A: Uninstall.
- **Decision**: Initially uninstalled, but reverted because it is actively used in `statements.ts` to generate proper CUIDs.
- **Rejected because**: N/A

### Issue: `repomix-output.xml` Committed to Repo (files: repomix-output.xml)
- **Status**: Implemented
- **Problem**: 23K line file bloats the repo.
- **Options considered**: A: Delete and gitignore; B: Just gitignore.
- **Decision**: Option A. It serves no runtime purpose and shouldn't be in the repo.
- **Rejected because**: B leaves a massive file on disk.
