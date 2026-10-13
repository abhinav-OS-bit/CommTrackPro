# CommTrackPro — Agent Rules & Project Context

> **Product**: CommTrackPro (branded "CommiFlow" in code)
> **Purpose**: Insurance commission tracking & reconciliation SaaS for independent agencies.
> **Monorepo**: npm workspaces — `frontend/` and `backend/` are the two workspace packages.

---

## 1. Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                          MONOREPO ROOT                              │
│  package.json  (npm workspaces: frontend, backend)                  │
│  `npm run dev` → concurrently runs both                             │
├────────────────────────────┬────────────────────────────────────────┤
│        frontend/           │           backend/                     │
│  Next.js 16 (App Router)   │  Express 4 + TypeScript                │
│  React 19, TailwindCSS v4  │  Prisma ORM → PostgreSQL (Supabase)    │
│  shadcn/ui (Radix + CVA)   │  Supabase Auth (JWT)                   │
│  TanStack React Query v5   │  AI: Gemini / OpenAI (configurable)    │
│  Zustand (client state)    │  Resend (email), LemonSqueezy (billing)│
│  Recharts (charts)         │  Upstash Redis (token/session cache)   │
│  Turbopack (dev server)    │  Vercel (deployment + crons)           │
└────────────────────────────┴────────────────────────────────────────┘
```

### Key Principles
- **Separation of concerns**: The frontend NEVER touches the database directly. All data flows through the Express REST API.
- **Multi-tenant by design**: Every database query MUST be scoped to `agencyId`. Never query without tenant isolation.
- **Auth token flow**: Frontend stores Supabase session → sends `Authorization: Bearer <access_token>` → backend verifies via `requireAuth` middleware → sets `req.user` and `req.dbUser`.

---

## 2. Technology Stack — Exact Versions

| Layer | Tech | Version | Notes |
|-------|------|---------|-------|
| Runtime | Node.js | ≥ 24.0.0 | Required in root `engines` |
| Frontend framework | Next.js | 16.2.4 | **App Router only**, no Pages Router |
| React | React | 19.2.4 | Uses React 19 features |
| Styling | TailwindCSS | v4 | Uses `@tailwindcss/postcss`, NOT the older config-based setup |
| UI primitives | shadcn/ui | default style | Radix + CVA, path alias `@/components/ui` |
| State (server) | TanStack React Query | v5 | All API data fetched via hooks in `src/hooks/` |
| State (client) | Zustand | v5 | Single store at `src/store/ui.ts` |
| Backend framework | Express | 4.x | TypeScript, `tsx watch` for dev |
| ORM | Prisma | 6.19.x | Schema at `backend/prisma/schema.prisma`, config at `backend/prisma.config.ts` |
| Database | PostgreSQL | (Supabase-hosted) | `DATABASE_URL` + `DIRECT_URL` |
| Auth | Supabase Auth | v2 | JWT verified server-side, tokens cached in Redis |
| Validation | Zod | v4 | Both frontend forms and backend request validation |
| AI parsing | Gemini / OpenAI | Configurable via `AI_PROVIDER` env | Used for statement CSV/PDF parsing |
| Email | Resend | v6 | Transactional emails (renewal alerts, weekly summaries, producer statements) |
| Billing | LemonSqueezy | v4 | Subscription management, webhook-driven |
| Caching | Upstash Redis | REST-based | Token cache (10min TTL), DB user cache (5min TTL) |
| E2E tests | Playwright | — | Tests in `e2e/tests/` |
| Charts | Recharts | v3 | Dashboard visualizations |
| Icons | lucide-react | v1.8 | Tree-shaken via `optimizePackageImports` |
| Date utils | date-fns | v4 | Preferred over raw Date manipulation |

---

## 3. File Structure & Conventions

### 3.1 Backend (`backend/src/`)

```
backend/src/
├── index.ts                  # Express app entry — middleware setup, routes mount
├── env.ts                    # Zod-validated environment variables (single source of truth)
├── routes/
│   ├── index.ts              # Router aggregator — mounts all sub-routers at /api/*
│   ├── auth.ts               # /api/auth/* — login/me/profile
│   ├── carriers.ts           # /api/carriers/* — CRUD + commission schedules
│   ├── policies.ts           # /api/policies/* — CRUD + renewal tracking
│   ├── statements.ts         # /api/statements/* — upload, AI parse, review, confirm
│   ├── transactions.ts       # /api/transactions/* — ledger + export
│   ├── missing-payments.ts   # /api/missing-payments/* — reconciliation gaps
│   ├── producers.ts          # /api/producers/* — CRUD + split rules + statements
│   ├── reports.ts            # /api/reports/* — generate + export
│   ├── dashboard.ts          # /api/dashboard — aggregated metrics
│   ├── forecast.ts           # /api/forecast — 90-day projections
│   ├── jobs.ts               # /api/jobs/* — cron-triggered (renewals, weekly, policy years)
│   ├── team.ts               # /api/team/* — invite/manage users
│   ├── billing.ts            # /api/billing/* — plans, upgrade/downgrade
│   └── webhooks.ts           # /api/webhooks — LemonSqueezy webhook (raw body)
├── middleware/
│   ├── auth.ts               # requireAuth (JWT verify + Redis cache), requireRole
│   ├── validate.ts           # validateRequest(zodSchema) — validates body/query/params; schema must be wrapped in those keys (ADR-010)
│   └── requireActivePlan.ts  # Blocks writes for expired trials
├── lib/
│   ├── prisma.ts             # PrismaClient singleton (cached in globalThis for dev HMR)
│   ├── supabase.ts           # Supabase admin client
│   ├── email.ts              # Resend email helpers
│   ├── policyYear.ts         # Policy year calculation logic
│   ├── openai/parser.ts      # AI-powered statement parsing (Gemini/OpenAI)
│   ├── parsers/              # File parsers: csv.ts, excel.ts, pdf.ts
│   ├── reconciliation/       # engine.ts (missing payment detection), splits.ts
│   └── pdf-generator/        # producer-statement.tsx (React PDF)
└── utils/
    ├── get-agency.ts          # getAgencyContext(req, res) → { agencyId, userId, planTier }
    ├── plan-limits.ts         # PLAN_LIMITS map + check functions
    ├── background.ts          # Background task helpers
    └── export.ts              # CSV/Excel export utilities; escapeCsvCell for formula-safe cells (ADR-011)
```

### 3.2 Frontend (`frontend/src/`)

```
frontend/src/
├── app/
│   ├── layout.tsx            # Root layout (fonts, providers, Toaster)
│   ├── globals.css           # TailwindCSS v4 theme + custom styles
│   ├── (marketing)/          # Landing page (public)
│   ├── (auth)/               # Auth layout (forgot-password page)
│   ├── (dashboard)/          # Protected dashboard layout
│   │   ├── layout.tsx        # Sidebar + Header + auth check
│   │   ├── dashboard/        # /dashboard — metrics overview
│   │   ├── carriers/         # /carriers — carrier management
│   │   ├── policies/         # /policies — policy management
│   │   ├── statements/       # /statements — upload & review
│   │   ├── ledger/           # /ledger — transaction history
│   │   ├── missing/          # /missing — missing payment tracking
│   │   ├── producers/        # /producers — producer management
│   │   ├── reports/          # /reports — analytics
│   │   └── settings/         # /settings — billing, team, profile
│   ├── onboarding/           # /onboarding — setup wizard
│   ├── legal/                # /legal — terms, privacy
│   └── api/                  # Next.js API routes (auth callbacks)
├── components/
│   ├── ui/                   # shadcn/ui primitives (button, card, dialog, etc.)
│   ├── layout/               # Header, Sidebar, MobileNav
│   ├── shared/               # DataTable, ConfirmDialog, StatusBadge, ExportButton
│   ├── dashboard/            # TrialBanner
│   ├── statements/           # UploadDropzone, ReviewTable, ParseProgress
│   ├── carriers/             # Carrier-specific components
│   ├── producers/            # Producer-specific components
│   ├── reports/              # Report-specific components
│   ├── missing/              # Missing payment components
│   ├── providers/            # QueryProvider (React Query)
│   └── walkthrough/          # Guided tour components
├── hooks/                    # React Query hooks — one per domain
│   ├── useCarriers.ts
│   ├── usePolicies.ts
│   ├── useStatements.ts
│   ├── useTransactions.ts
│   ├── useMissingPayments.ts
│   ├── useProducers.ts
│   ├── useReports.ts
│   ├── useDashboard.ts
│   ├── useForecast.ts
│   └── useUser.ts
├── lib/
│   ├── api.ts                # Typed API client (ALL backend calls go through here)
│   ├── api-server.ts         # Server-side API helpers (for SSR/RSC)
│   ├── utils.ts              # cn() utility (clsx + twMerge)
│   └── supabase/
│       ├── client.ts         # Browser Supabase client
│       └── server.ts         # Server-side Supabase client (cookies-based)
├── store/
│   └── ui.ts                 # Zustand store: sidebar, auth modal, walkthrough state
├── types/
│   └── index.ts              # Shared TypeScript types mirroring Prisma schema
└── proxy.ts                  # Next.js middleware (auth redirects, route protection)
```

---

## 4. Coding Conventions — MUST FOLLOW

### 4.1 General
- **TypeScript everywhere** — no `.js` files. Use strict types, avoid `any`.
- **Zod v4** for all validation (env vars, API request bodies, form schemas).
- **IDs use CUID** — `@default(cuid())` in Prisma, never UUID or auto-increment.
- **Decimal fields** — use `Decimal(10, 2)` for money, `Decimal(10, 4)` for rates/percentages.
- **Date handling** — use `date-fns` for formatting/manipulation, never `moment`.
- **Comments** — use section separators: `// ─── Section Name ───────────────` (box-drawing characters).
- **Console output** — use emoji prefixes: `✅` success, `❌` error, `⚠️` warning.

### 4.2 Backend Patterns
- **Route structure**: Every route file exports a `Router()`. Routes are mounted in `routes/index.ts`.
- **Middleware chain**: `requireAuth → requireRole('ADMIN') → requireActivePlan → handler`
- **Agency scoping**: Always call `getAgencyContext(req, res)` at the start of every route handler. If it returns `null`, the response has already been sent — just `return`.
- **Error responses**: `{ error: string, details?: Record, upgradeUrl?: string }`
- **Prisma imports**: Always `import prisma from '../lib/prisma'` (default export singleton).
- **New env vars**: Add to `backend/src/env.ts` Zod schema first, then to `.env`.
- **Webhooks**: The `/api/webhooks` route is mounted BEFORE `express.json()` because it needs raw body for signature verification.
- **File uploads**: Use `multer` middleware for multipart uploads (statements).
- **Request validation (CT-036, ADR-010)**: Every schema passed to `validateRequest` MUST wrap its fields in `body`, `query` or `params`. A schema with any other top-level key validates nothing. `assertRequestSchemaShape` runs when `validateRequest(schema)` is called, so a mis-shaped schema throws at route build and the server fails to start. Invalid input returns 400 `{ error: "Validation failed", issues }`.
- **CSV/Excel output (CT-007, ADR-011)**: Any new CSV or Excel output MUST escape cells with `escapeCsvCell` from `utils/export.ts`, and neutralize xlsx string cells the same way (`neutralizeSheet`). Do not interpolate raw cell text into CSV (`"${c}"`).

### 4.3 Frontend Patterns
- **Data fetching**: ALL API calls go through `src/lib/api.ts` (typed `apiFetch<T>` wrapper). NEVER use `fetch()` directly in components.
- **React Query hooks**: Each domain has a dedicated hook file in `src/hooks/`. Hooks wrap `api.ts` functions with `useQuery`/`useMutation`. Components use these hooks.
- **Component imports**: Use `@/` path aliases (`@/components/...`, `@/lib/...`, `@/hooks/...`).
- **UI components**: Use existing shadcn/ui components from `@/components/ui/`. Add new ones with `npx shadcn@latest add <component>`.
- **Styling**: TailwindCSS v4 utility classes. Use `cn()` from `@/lib/utils` for conditional classes.
- **State management**: Server state via React Query (NOT Zustand). Client-only UI state via Zustand (`useUIStore`).
- **Forms**: Use `react-hook-form` + `@hookform/resolvers/zod` for form validation.
- **Toast notifications**: Use `sonner` (`toast.success()`, `toast.error()`), NOT Radix Toast directly.
- **Auth headers**: Automatically injected by `api.ts`. Auth header is cached for 30s. Call `clearAuthCache()` after login/signup.
- **Server Components**: Pages in `app/` are Server Components by default. Client components must have `'use client'` directive.
- **Loading states**: Use `loading.tsx` files in route directories for Suspense boundaries.

### 4.4 Database / Prisma
- **Schema location**: `backend/prisma/schema.prisma`
- **Config**: `backend/prisma.config.ts` (needed for `prisma generate` and `prisma migrate`)
- **Generate client**: `cd backend && npm run db:generate` (or `npx prisma generate --config prisma.config.ts`)
- **Deploy migrations**: `cd backend && npm run db:migrate`
- **Create migration**: `cd backend && npx prisma migrate dev --config prisma.config.ts --name <name>`
- **NEVER** use `prisma db push` in production. Always create proper migrations.
- **Every model** that belongs to a tenant has an `agencyId` field with a relation to `Agency`.
- **Indexes**: Add composite indexes for frequent query patterns (see existing `@@index` directives).

---

## 5. Data Model — Key Entities & Relationships

```
Agency (tenant root)
├── User (auth, roles: ADMIN/PRODUCER/VIEWER)
├── Carrier (insurance company)
│   ├── CommissionSchedule (expected commission rates by product+year)
│   └── StatementRow (parsed rows linked to carrier)
├── Policy (insurance policy, linked to Carrier + optional Producer)
├── Producer (agent/broker, has SplitRules for commission splits)
│   └── SplitRule (percentage/flat split per carrier or policy)
├── Statement (uploaded commission statement file)
│   └── StatementRow (AI-parsed line items, review status)
├── CommissionTransaction (confirmed commission ledger entry)
└── MissingPayment (reconciliation gap: expected vs. actual)
```

### Business Flow
1. **Onboarding**: User signs up (Supabase Auth) → creates Agency + User via `/api/onboarding`
2. **Setup**: Add Carriers (with commission schedules) → Add Policies → Optionally add Producers
3. **Statement Processing**: Upload CSV/Excel/PDF → AI parses into `StatementRow`s → User reviews & corrects → Confirm creates `CommissionTransaction`s
4. **Reconciliation**: On confirm, engine compares transactions against expected amounts (from `CommissionSchedule`) → creates `MissingPayment` records for gaps
5. **Split Calculation**: On confirm, producer split rules are applied → `producerAmount` and `agencyNet` computed
6. **Reports & Forecast**: Aggregate data for analytics, carrier reports, producer statements

### Plan Tiers & Limits
| Tier | Carriers | Producers | Users |
|------|----------|-----------|-------|
| TRIAL | 5 | 1 | 1 |
| SOLO | 20 | 0 | 1 |
| AGENCY | 50 | 5 | 5 |
| AGENCY_PRO | ∞ | 15 | 15 |
| ENTERPRISE | ∞ | ∞ | ∞ |

---

## 6. API Design — Request/Response Patterns

### Standard Patterns
- **List endpoints**: Return `{ data: T[], total: number, page: number, pageSize: number }`
- **Single resource**: Return the entity directly
- **Create/Update**: Return the created/updated entity
- **Delete**: Return `{ success: boolean }`
- **Errors**: `{ error: string }` with appropriate HTTP status code
- **Pagination**: Query params `page` (1-indexed) and `pageSize` (default: 20)
- **Filtering**: Query params specific to each resource (e.g., `carrierId`, `status`, `search`)

### Auth Headers
```
Authorization: Bearer <supabase_access_token>
Content-Type: application/json
```

### All API Endpoints
| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/auth/me` | Current user profile + agency info |
| PATCH | `/api/auth/profile` | Update user name/notification prefs |
| POST | `/api/onboarding` | Create agency + user |
| GET | `/api/onboarding` | Onboarding checklist status |
| PATCH | `/api/onboarding/complete` | Mark onboarding done |
| GET/POST | `/api/carriers` | List / Create carrier |
| GET/PATCH/DELETE | `/api/carriers/:id` | Get / Update / Archive carrier |
| POST/DELETE | `/api/carriers/:id/schedule` | Manage commission schedules |
| GET/POST | `/api/policies` | List / Create policy |
| GET/PATCH/DELETE | `/api/policies/:id` | Get / Update / Delete policy |
| GET | `/api/dashboard` | Dashboard metrics |
| POST | `/api/statements/upload` | Upload statement file (multipart) |
| GET | `/api/statements` | List statements |
| GET | `/api/statements/:id` | Get statement + rows |
| GET | `/api/statements/:id/rows` | Paginated rows with filters |
| PATCH | `/api/statements/:id/rows/:rowId` | Update single row |
| PATCH | `/api/statements/:id/rows-batch` | Batch update rows |
| POST | `/api/statements/:id/confirm` | Confirm & create transactions |
| GET | `/api/transactions` | List transactions (with totals) |
| GET/PATCH | `/api/transactions/:id` | Get / Update transaction |
| GET | `/api/transactions/export` | Export CSV/Excel |
| GET | `/api/missing-payments` | List missing payments (with summary) |
| PATCH | `/api/missing-payments/:id` | Update status/notes |
| GET | `/api/missing-payments/:id/dispute-export` | Dispute letter data |
| GET | `/api/missing-payments/count` | Open count (for sidebar badge) |
| GET/POST | `/api/producers` | List / Create producer |
| GET/PATCH/DELETE | `/api/producers/:id` | Get / Update / Delete producer |
| POST/DELETE | `/api/producers/:id/split-rules` | Manage split rules |
| GET | `/api/producers/:id/statement` | Producer commission statement |
| POST | `/api/producers/:id/statement/send` | Email/generate PDF statement |
| GET | `/api/reports` | Generate report by type |
| GET | `/api/reports/export` | Export report CSV/Excel |
| GET | `/api/forecast` | 90-day commission forecast |
| GET | `/api/team` | List team members |
| POST | `/api/team/invite` | Invite team member |
| PATCH/DELETE | `/api/team/:userId` | Update role / Remove member |
| GET | `/api/billing` | Current plan + usage + available plans |
| POST | `/api/billing/change-plan` | Change plan tier |
| POST | `/api/billing/cancel` | Cancel subscription |
| POST | `/api/webhooks/lemonsqueezy` | LemonSqueezy webhook |
| GET | `/api/jobs/check-renewals` | Cron: renewal alerts |
| GET | `/api/jobs/weekly-summary` | Cron: weekly email summary |
| GET | `/api/jobs/update-policy-years` | Cron: auto-increment policy years |
| GET | `/api/jobs/keep-alive` | Cron: DB ping |

**Job endpoint auth (CT-006, ADR-009):** all four `/api/jobs/*` routes use `requireJobSecret` (`middleware/jobAuth.ts`). It returns 503 when `JOB_SECRET` is unset or empty, 401 for a missing or wrong secret, and checks with `timingSafeEqual` on sha256 digests. Accepts `x-job-secret: <secret>` or `Authorization: Bearer <secret>`.

**Role requirements (ADR-002, enforced with `requireRole`):**
- ADMIN or PRODUCER: `POST /api/statements/upload`, `PATCH /api/statements/:id/rows/:rowId`, `PATCH /api/statements/:id/rows-batch`, `POST /api/statements/:id/confirm`, `PATCH /api/transactions/:id`, `PATCH /api/missing-payments/:id`.
- ADMIN only: `POST/DELETE /api/producers/:id/split-rules`, `POST /api/producers/:id/statement/send`, `DELETE /api/carriers/:id/schedule`.
- No mutating route accepts VIEWER. Known exception: `PATCH /api/onboarding/complete` (CT-029).
- Requests from users with `isActive = false` get 403 (see §10).

---

## 7. Environment Variables

### Backend (`backend/.env`)
| Variable | Required | Description |
|----------|----------|-------------|
| `PORT` | No (default: 4000) | Express server port |
| `FRONTEND_URL` | Yes | CORS origin (e.g., `http://localhost:3000`) |
| `NODE_ENV` | No (default: development) | `development` / `production` / `test` |
| `DATABASE_URL` | Yes | Prisma connection string (pooled) |
| `DIRECT_URL` | Yes | Prisma direct connection (for migrations) |
| `SUPABASE_URL` | Yes | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase service role key |
| `SUPABASE_JWT_SECRET` | Yes | For JWT verification |
| `AI_PROVIDER` | No (default: gemini) | `openai` or `gemini` |
| `GEMINI_API_KEY` | Conditional | Required if `AI_PROVIDER=gemini` |
| `OPENAI_API_KEY` | Conditional | Required if `AI_PROVIDER=openai` |
| `RESEND_API_KEY` | Yes | Resend email API key |
| `RESEND_FROM_EMAIL` | No | Sender email address |
| `LEMON_SQUEEZY_API_KEY` | Yes | LemonSqueezy API key |
| `LEMON_SQUEEZY_WEBHOOK_SECRET` | Optional | Webhook signature verification |
| `UPSTASH_REDIS_REST_URL` | Optional | Redis cache URL |
| `UPSTASH_REDIS_REST_TOKEN` | Optional | Redis cache token |
| `JOB_SECRET` | Optional in `env.ts`, but **required for job endpoints**: `/api/jobs/*` return 503 when unset or empty (CT-006, ADR-009). Sent as `x-job-secret` or `Authorization: Bearer` |
| `CRON_SECRET` | Vercel project env only (not read by `env.ts`). Vercel Cron sends `Authorization: Bearer $CRON_SECRET`, so set it equal to `JOB_SECRET` |

### Frontend (`frontend/.env.local`)
| Variable | Required | Description |
|----------|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase anon/public key |
| `NEXT_PUBLIC_API_URL` | Yes | Backend API URL (e.g., `http://localhost:4000`) |
| `BACKEND_API_URL` | Optional | For Next.js rewrites proxy |

---

## 8. Development Commands

```bash
# From root — start both frontend & backend
npm run dev

# Backend only
cd backend && npm run dev          # tsx watch (hot reload)
cd backend && npm run build        # tsc compile
cd backend && npm run start        # run compiled JS

# Frontend only
cd frontend && npm run dev         # Next.js dev with Turbopack
cd frontend && npm run build       # production build

# Prisma
cd backend && npm run db:generate  # Generate Prisma client
cd backend && npm run db:migrate   # Deploy pending migrations
cd backend && npx prisma migrate dev --config prisma.config.ts --name <name>  # Create migration
cd backend && npx prisma studio --config prisma.config.ts  # Visual DB browser

# E2E Tests
cd e2e && npx playwright test
```

---

## 9. Deployment

- **Backend**: Deployed on Vercel as a Node.js serverless function (`backend/vercel.json`)
- **Frontend**: Deployed on Vercel as a Next.js app
- **Database**: Supabase-hosted PostgreSQL
- **Cron jobs**: Vercel Cron (`vercel.json`) — daily renewal checks, weekly summaries, nightly policy year updates
- **Production backend**: Accessible at an Oracle Cloud instance (`140.245.206.163:5051`) proxied via Next.js rewrites

---

## 10. Critical Rules — DO NOT VIOLATE

### Security
1. **NEVER expose secrets** — all secrets are in `.env` files which are `.gitignore`d.
2. **ALWAYS scope to agencyId** — every database query in a route handler MUST filter by `agencyId` from `getAgencyContext()`. A missing tenant filter is a data leak.
3. **NEVER trust client input for agencyId** — always derive from the authenticated user's DB record.
4. **Webhook body**: The LemonSqueezy webhook route MUST be mounted before `express.json()` to access raw body for signature verification.

### Data Integrity
5. **Decimal precision**: Commission amounts use `Decimal(10, 2)`, rates use `Decimal(10, 4)`. Never store money as `Float`.
6. **Unique constraints**: Policy uniqueness is `[agencyId, carrierId, policyNumber]`. Don't create duplicate policies.
7. **Soft deletes**: Carriers use `isArchived` (not hard delete). Producers use `isActive`.
8. **Statement flow**: StatementRows go through `PENDING → CONFIRMED/CORRECTED/SKIPPED`. Only `CONFIRMED` rows create transactions. A statement's `parseStatus` progresses: `PENDING → PROCESSING → NEEDS_REVIEW → CONFIRMED`.
- **Confirm is idempotent via a status claim (ADR-003).** Confirm is accepted only from `NEEDS_REVIEW`. The first write in the confirm `$transaction` is `updateMany({ where: { id, agencyId, parseStatus: "NEEDS_REVIEW" } })`. If `count !== 1`, the handler returns 409 and the transaction rolls back. All posting happens in that same transaction.
- **Row-to-transaction linking uses raw SQL (ADR-004).** Confirm links rows to transactions with `$executeRaw` (`unnest`, 5000-row chunks) in `lib/statements/confirm.ts`. This has not yet been run against a real Postgres. Do not change it without an integration test (CT-040).
- **Commission splits (CT-005, ADR-007).** `producerAmount + agencyNet === total` exactly at 2dp. Half-up rounding is applied once, to the producer share, computed on the magnitude; the remainder goes to the agency. Chargebacks (negative totals) are symmetric. FLAT on a negative total is `sign × min(flat, |total|)`, so the producer bears at most the flat amount. `-0` is normalised to 0.
- **Reconciliation dates and rounding (CT-004, ADR-008).** Period and policy-year math use UTC (effective dates are stored as UTC midnight). Use `calculatePolicyYear(effectiveDate, asOf?)` and `periodEndDate("YYYY-MM")`. Expected commission is rounded to 2dp (ROUND_HALF_UP) before comparison. `MissingPayment` creation uses `createMany({ skipDuplicates: true })`, which relies on `@@unique([policyId, statementPeriod])`.
- **Client IDs must belong to the caller's agency.** Covers `carrierId` and `matchedPolicyId` on statement upload, row PATCH, batch PATCH and confirm, and `producerId` on policy create/update and transaction PATCH (a foreign or unknown ID returns 400 `Invalid producerId`; a non-string `producerId` fails schema validation with 400 `Validation failed`). Input shape checks for IDs live in `utils/id-input.ts`. Rows stored before these checks are not re-checked.

### Authorization
- Mutating routes apply `requireRole` per the ADR-002 matrix (see §6 role requirements). Do not add a mutating route without a role guard.
- `requireAuth` returns 403 for users with `isActive = false`, including on cache hits. The 403 body does not include the caller's role.

### Performance
9. **Redis caching**: Auth tokens cached for 10min, DB user lookups cached for 5min. Call `invalidateUserCache()` when roles change.
10. **Frontend auth caching**: `api.ts` caches auth headers for 30s. Call `clearAuthCache()` after auth state changes.
11. **React Query**: Don't call API functions directly in components — always use the hook from `src/hooks/`. Query keys must be consistent.
12. **Bundle optimization**: Heavy imports (lucide-react, recharts, radix) are tree-shaken via `optimizePackageImports` in `next.config.ts`.

### Code Quality
13. **No relative imports across workspaces** — frontend and backend are isolated npm workspaces.
14. **Type definitions**: Frontend types mirror Prisma schema in `src/types/index.ts`. API response types live in `src/lib/api.ts`. Keep them in sync.
15. **Preserve existing comments** — do not remove existing inline documentation, section separators, or JSDoc comments.
16. **New routes**: Always add to `backend/src/routes/index.ts` and create corresponding `api.ts` functions + hook.
17. **Request schemas and exports**: `validateRequest` schemas must be wrapped in `body`/`query`/`params` (ADR-010). CSV/Excel cells must go through `escapeCsvCell` (ADR-011). See §4.2.

---

## 11. Common Pitfalls — AVOID THESE

| Pitfall | Correct Approach |
|---------|-----------------|
| Using `prisma.xxx.findMany()` without `where: { agencyId }` | ALWAYS include `agencyId` from `getAgencyContext()` |
| Importing `@prisma/client` types in frontend | Use types from `frontend/src/types/index.ts` instead |
| Using `fetch()` directly in a React component | Use the hook from `src/hooks/` which uses `src/lib/api.ts` |
| Adding TailwindCSS config file | TailwindCSS v4 uses CSS-based config in `globals.css`, NOT `tailwind.config.ts` |
| Using `getUser()` for auth checks in middleware proxy | Use `getSession()` (no network call, reads from cookie) |
| Hard-coding carrier/producer limits | Use `PLAN_LIMITS` from `backend/src/utils/plan-limits.ts` |
| Storing money as JavaScript `number` in Prisma | Use `Decimal` with `@db.Decimal(10, 2)` |
| Creating a new Zustand store for server data | Use React Query + hooks pattern instead |
| Using `moment.js` for dates | Use `date-fns` |
| Adding `"use client"` to every file | Only add when the component needs browser APIs, hooks, or event handlers |

---

## 12. When Adding New Features — Checklist

1. **Schema change?** → Update `backend/prisma/schema.prisma` → create migration → run `db:generate`
2. **New route?** → Create in `backend/src/routes/<feature>.ts` → mount in `routes/index.ts` → add `requireAuth` + `getAgencyContext` + agency scoping
3. **New API types?** → Add response/request types to `frontend/src/lib/api.ts`
4. **New API functions?** → Add to `frontend/src/lib/api.ts` using `apiFetch<T>`
5. **New hook?** → Create `frontend/src/hooks/use<Feature>.ts` wrapping the API functions
6. **New page?** → Create in `frontend/src/app/(dashboard)/<feature>/page.tsx`
7. **New UI component?** → Place in `frontend/src/components/<feature>/`
8. **New shadcn component?** → `cd frontend && npx shadcn@latest add <component>`
9. **New env var?** → Add to `backend/src/env.ts` Zod schema + `.env` file
10. **Plan-gated?** → Add `requireActivePlan` middleware and check limits with `plan-limits.ts`

---

## 13. Testing

- **Unit tests**: `npm test -w backend` runs vitest on `backend/src/**/*.test.ts`. Prisma, Redis and Supabase are mocked, so these tests prove guard and claim logic only. They do not prove real DB concurrency or the raw SQL in confirm (ADR-001, ADR-004). Coverage tooling is not installed.
- **E2E tests**: Located in `e2e/tests/` using Playwright. **Never run by the AI team** (global setup truncates the database; see CLAUDE.md).
- **Manual test scripts**: Located in `manual-test/` (gitignored)
- **API health check**: `GET /health` returns `{ status: 'ok', timestamp: '...' }`
- When making changes, verify by:
  1. Running `npm run dev` from root to start both services
  2. Checking backend health at `http://localhost:4000/health`
  3. Checking frontend at `http://localhost:3000`
  4. For Prisma changes: run `db:generate` and verify no TypeScript errors

---

## 14. PRD & Feature Specs

Detailed product requirements documents are in the `prd folder/` directory:
- `00_CommTrackPro_ProjectOverview.md` — high-level product vision
- `01` through `06` — phased implementation specs (Foundation → Carriers → Statements → Reconciliation → Producers → Polish)
- `CommTrackPro_FeatureSpec.md` — complete feature specification

Consult these when adding features to understand business requirements and expected behavior.
