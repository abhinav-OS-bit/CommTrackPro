# CommTrack Pro — Master Project Overview
> **Send this file with EVERY phase prompt.** It gives the AI full context of the end goal so every decision it makes aligns with the complete product architecture.

---

## What Is CommTrack Pro?

A SaaS web application for independent insurance agents and small insurance agencies in the United States. It tracks, reconciles, and analyzes commission payments received from insurance carriers.

**Core problem:** Insurance agents work with 10–30 carriers. Each sends a commission statement monthly in a completely different format (PDF, Excel, CSV). Agents have no automated way to know if a payment is missing, underpaid, or incorrect.

**One-sentence value prop:** Upload any carrier commission statement in any format — the AI parses it, matches it to your policies, and instantly shows you exactly what money you're missing.

---

## Tech Stack (Do Not Substitute)

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router) |
| Language | TypeScript (strict mode) |
| Styling | Tailwind CSS + shadcn/ui |
| Database | PostgreSQL via **Supabase** |
| Auth | Supabase Auth (email/password + magic link) |
| File Storage | Supabase Storage |
| ORM | Prisma (pointed at Supabase Postgres) |
| AI Parsing | OpenAI API (gpt-4o, structured outputs) |
| PDF Parsing | pdf-parse (npm) |
| Excel Parsing | xlsx / SheetJS (npm) |
| Payments | Stripe (subscriptions) |
| Email | Resend (transactional) |
| PDF Generation | @react-pdf/renderer |
| State Management | Zustand (client) + TanStack Query (server) |
| Forms | React Hook Form + Zod |
| Charts | Recharts |
| Deployment | Vercel |

---

## Data Model — The Big Picture

Every table belongs to one **Agency** (the top-level tenant). All queries MUST filter by `agencyId`. This is the security boundary — never skip it.

```
Agency (tenant)
  ├── Users (humans who log in — ADMIN / PRODUCER / VIEWER roles)
  ├── Carriers (insurance companies that pay commissions)
  │     └── CommissionSchedules (rate tables: product type + year → rate)
  ├── Policies (individual insurance policies in force)
  ├── Producers (agents who wrote policies and receive splits)
  │     └── SplitRules (how to divide commission between agency and producer)
  ├── Statements (uploaded carrier commission statement files)
  │     └── StatementRows (individual line items parsed from the file)
  ├── CommissionTransactions (confirmed, immutable commission records)
  └── MissingPayments (policies that should have been paid but weren't)
```

**Key flows:**
1. Agent uploads a statement file → AI parses it into StatementRows
2. Agent reviews rows, corrects errors, confirms → CommissionTransactions are created
3. Reconciliation engine runs → compares active policies against transactions → creates MissingPayments for gaps
4. Agent views Missing Payments dashboard → investigates → generates dispute export to send to carrier

---

## Critical Business Rules (Always Enforce)

1. **Tenant Isolation** — Every DB query MUST include `agencyId`. No exceptions.
2. **Policy Uniqueness** — `(agencyId, carrierId, policyNumber)` must be unique. DB constraint + API validation.
3. **Transaction Immutability** — Once a CommissionTransaction is confirmed, financial fields (`agencyCommission`, `producerAmount`, `agencyNet`, `premium`, `commissionRate`) cannot be edited. Only `notes` and `producerId` can be updated.
4. **Statement Confirmation is Irreversible** — Once `parseStatus = CONFIRMED`, it cannot go back. Errors require a manual correction transaction.
5. **Carrier Archiving** — Carriers with transactions can be archived but never deleted. Archived carriers still appear in historical reports.
6. **Plan Limits** — Enforce on all creation endpoints. Return HTTP 403 with upgrade link if exceeded.
7. **Reconciliation Trigger** — Always run after a statement is confirmed, AND when a new policy is added for a carrier that already has confirmed statements for the current period.
8. **Missing Payment Status Flow:** `OPEN → INVESTIGATING → DISPUTED_WITH_CARRIER → RESOLVED_PAID / RESOLVED_WAIVED`, or `OPEN → FALSE_POSITIVE`. Any status can go back to `OPEN`.
9. **Split Rule Priority** — Most specific wins: `(carrierId + policyId)` > `(carrierId only)` > `(global)`. Tie-break by `priority` field (higher wins).
10. **Commission Calculation** — Expected commission uses the policy's recorded `annualPremium / 12`, NOT the premium from the statement. Statement premium is used as-is for actual transaction recording.

---

## Plan Tiers

| Tier | Price | Max Carriers | Max Producers | Max Users |
|---|---|---|---|---|
| TRIAL | Free, 14 days | 5 | 1 | 1 |
| SOLO | $149/mo | 20 | 0 | 1 |
| AGENCY | $299/mo | 50 | 5 | 5 |
| AGENCY_PRO | $399/mo | Unlimited | 15 | 15 |
| ENTERPRISE | Custom | Unlimited | Unlimited | Unlimited |

---

## App Pages (Full Map)

```
/ (landing page / redirect)
├── /login
├── /signup
├── /forgot-password
└── (authenticated)
    ├── /dashboard
    ├── /carriers
    │   ├── /carriers/new
    │   └── /carriers/[carrierId]
    │       └── /carriers/[carrierId]/schedule
    ├── /policies
    │   ├── /policies/new
    │   └── /policies/[policyId]
    ├── /statements
    │   └── /statements/upload
    ├── /ledger
    ├── /missing  (missing payments)
    ├── /producers
    │   ├── /producers/new
    │   └── /producers/[producerId]
    ├── /reports
    └── /settings
        ├── /settings/billing
        └── /settings/team
```

---

## API Routes (Full Map)

```
/api/auth/callback
/api/dashboard
/api/carriers               GET, POST
/api/carriers/[id]          GET, PATCH, DELETE
/api/carriers/[id]/schedule GET, POST, PATCH, DELETE
/api/policies               GET, POST
/api/policies/[id]          GET, PATCH, DELETE
/api/statements             GET
/api/statements/upload      POST (multipart)
/api/statements/[id]        GET
/api/statements/[id]/rows   GET
/api/statements/[id]/rows/[rowId]  PATCH
/api/statements/[id]/confirm       POST
/api/transactions           GET
/api/transactions/[id]      GET, PATCH
/api/missing-payments       GET
/api/missing-payments/[id]  PATCH
/api/missing-payments/[id]/dispute-export  GET
/api/producers              GET, POST
/api/producers/[id]         GET, PATCH
/api/producers/[id]/split-rules       POST
/api/producers/[id]/split-rules/[ruleId]  DELETE
/api/producers/[id]/statement         GET
/api/producers/[id]/statement/send    POST
/api/reports                GET
/api/onboarding             GET, POST
/api/webhooks/stripe        POST
```

---

## Auth Pattern (Every API Route Must Use This)

```typescript
import { createClient } from '@/lib/supabase/server';
import prisma from '@/lib/prisma/client';

export async function GET(req: NextRequest) {
  const supabase = createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (!user || error) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const dbUser = await prisma.user.findUnique({ where: { authId: user.id } });
  if (!dbUser) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const agencyId = dbUser.agencyId;
  // Always filter all queries by agencyId
}
```

---

## Standard Error Response Shapes

```typescript
{ error: 'Validation failed', details: { fieldName: 'message' } }  // 400
{ error: 'Unauthorized' }                                            // 401
{ error: 'Plan limit reached', upgradeUrl: '/settings/billing' }    // 403
{ error: 'Not found' }                                               // 404
{ error: 'Already exists', detail: '...' }                          // 409
{ error: 'Internal server error' }                                   // 500
```

---

## File Storage (Supabase)

- Bucket name: `statements`
- Path pattern: `{agencyId}/{statementId}/{originalFilename}`
- Access: Row Level Security — only users whose `agencyId` matches the path prefix can read/write
- Signed URLs for download: valid 1 hour

---

## Responsiveness Requirements

- Sidebar: hidden on mobile, slide-in hamburger menu
- Tables: horizontal scroll on mobile, freeze first column
- Stat cards: 2×2 grid on mobile, 4×1 on desktop
- Forms: single column on mobile, multi-column on desktop
- Upload dropzone: full width, larger tap target on mobile
- Missing payments alert: always visible on mobile dashboard (non-dismissible)

---

## Design Principles

- **Beautiful and professional** — this is a financial tool used daily by real agents. It must feel trustworthy, clean, and polished.
- **shadcn/ui components** as the foundation — consistent, accessible, well-styled.
- **Information density matters** — agents need to see a lot of data. Use compact table layouts, not cards with padding everywhere.
- **Status always visible** — color-coded badges for every status (policy, transaction, missing payment, parse status).
- **Empty states** — always show a helpful empty state with a CTA when there is no data.
- **Loading states** — always show skeleton loaders, never blank screens.

---

## Build Phases Summary

| Phase | What Gets Built |
|---|---|
| **Phase 1** | Project setup, Supabase/Prisma, auth pages, dashboard layout/navigation |
| **Phase 2** | Carriers CRUD + commission schedule builder, Policies CRUD |
| **Phase 3** | Statement upload, AI parsing pipeline, review & confirm workflow |
| **Phase 4** | Reconciliation engine, missing payments detection & management, ledger/transactions |
| **Phase 5** | Producers, split rules, producer statement PDF, reports |
| **Phase 6** | Stripe billing, Resend emails, Settings page, onboarding checklist, production polish |

---

*This is the north star document. Every implementation decision should serve this product vision.*
