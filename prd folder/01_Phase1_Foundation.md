# CommTrack Pro — Phase 1: Foundation
> **Always read `00_CommTrackPro_ProjectOverview.md` alongside this file.**
> This phase builds the skeleton everything else plugs into. Do not skip steps — later phases assume all of this is working.

---

## Phase 1 Deliverables

By the end of this phase, you will have:
- A running Next.js 14 app with all dependencies installed
- Supabase connected (auth + database + storage)
- Full Prisma schema migrated to Supabase Postgres
- Working login, signup, and forgot-password pages
- Auth middleware protecting all dashboard routes
- The full dashboard shell (sidebar, header, mobile nav) with placeholder pages for every route
- TypeScript types defined for the whole app
- Environment variables configured

---

## Step 1 — Project Initialization

Run these commands in order:

```bash
# 1. Create Next.js app
npx create-next-app@latest commtrack-pro --typescript --tailwind --app --src-dir=false --import-alias="@/*"
cd commtrack-pro

# 2. Install all dependencies
npm install @supabase/ssr @supabase/supabase-js @prisma/client prisma openai stripe resend pdf-parse xlsx @react-pdf/renderer react-dropzone react-hook-form zod @hookform/resolvers zustand @tanstack/react-query recharts date-fns clsx tailwind-merge lucide-react @radix-ui/react-dialog @radix-ui/react-dropdown-menu @radix-ui/react-select @radix-ui/react-tabs @radix-ui/react-toast @radix-ui/react-tooltip class-variance-authority

npm install -D @types/pdf-parse

# 3. Install shadcn/ui
npx shadcn-ui@latest init
# Choose: TypeScript yes, style Default, base color Slate, CSS variables yes

# 4. Add shadcn components
npx shadcn-ui@latest add button card input label select textarea badge dialog dropdown-menu tabs toast tooltip table skeleton separator

# 5. Initialize Prisma
npx prisma init
```

---

## Step 2 — Environment Variables

Create `.env.local` in the project root:

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# Database (Supabase Postgres connection strings)
DATABASE_URL=postgresql://postgres:[password]@db.[project].supabase.co:5432/postgres
DIRECT_URL=postgresql://postgres:[password]@db.[project].supabase.co:5432/postgres

# OpenAI (needed later — add key now so it's not forgotten)
OPENAI_API_KEY=your_openai_api_key

# Stripe (needed later — add placeholder keys now)
STRIPE_SECRET_KEY=your_stripe_secret_key
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key
STRIPE_WEBHOOK_SECRET=your_stripe_webhook_secret
STRIPE_PRICE_SOLO=price_xxx
STRIPE_PRICE_AGENCY=price_xxx
STRIPE_PRICE_AGENCY_PRO=price_xxx

# Resend (needed later)
RESEND_API_KEY=your_resend_api_key
RESEND_FROM_EMAIL=noreply@commtrackpro.com

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## Step 3 — Supabase Storage Setup

In the Supabase dashboard:
1. Go to **Storage** → **Create bucket**
2. Name it `statements`
3. Set to **Private** (not public)
4. Add this RLS policy: users can only access files where the path prefix matches their `agencyId`

---

## Step 4 — Prisma Schema

Replace `prisma/schema.prisma` with the full schema below. Then run:

```bash
npx prisma migrate dev --name init
npx prisma generate
```

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}

model Agency {
  id                  String    @id @default(cuid())
  name                String
  npn                 String?
  phone               String?
  address             String?
  city                String?
  state               String?
  zip                 String?
  planTier            PlanTier  @default(TRIAL)
  stripeCustomerId    String?   @unique
  stripeSubId         String?   @unique
  trialEndsAt         DateTime?
  isActive            Boolean   @default(true)
  onboardingCompleted Boolean   @default(false)
  createdAt           DateTime  @default(now())
  updatedAt           DateTime  @updatedAt

  users            User[]
  carriers         Carrier[]
  policies         Policy[]
  statements       Statement[]
  transactions     CommissionTransaction[]
  missingPayments  MissingPayment[]
  producers        Producer[]
  splitRules       SplitRule[]
}

enum PlanTier {
  SOLO
  AGENCY
  AGENCY_PRO
  ENTERPRISE
  TRIAL
}

model User {
  id        String   @id @default(cuid())
  authId    String   @unique
  agencyId  String
  email     String
  name      String
  role      UserRole @default(PRODUCER)
  isActive  Boolean  @default(true)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  agency   Agency    @relation(fields: [agencyId], references: [id])
  producer Producer?
}

enum UserRole {
  ADMIN
  PRODUCER
  VIEWER
}

model Carrier {
  id               String           @id @default(cuid())
  agencyId         String
  name             String
  naic             String?
  lineOfBusiness   LineOfBusiness[]
  paymentFrequency PaymentFreq      @default(MONTHLY)
  contactName      String?
  contactEmail     String?
  contactPhone     String?
  portalUrl        String?
  notes            String?
  isArchived       Boolean          @default(false)
  createdAt        DateTime         @default(now())
  updatedAt        DateTime         @updatedAt

  agency          Agency               @relation(fields: [agencyId], references: [id])
  schedules       CommissionSchedule[]
  policies        Policy[]
  statements      Statement[]
  transactions    CommissionTransaction[]
  missingPayments MissingPayment[]
}

enum LineOfBusiness {
  HEALTH
  LIFE
  PROPERTY
  CASUALTY
  ANNUITY
  DISABILITY
  DENTAL
  VISION
  MEDICARE_ADVANTAGE
  MEDICARE_SUPPLEMENT
  PART_D
  SMALL_GROUP
  LARGE_GROUP
  OTHER
}

enum PaymentFreq {
  MONTHLY
  QUARTERLY
  ANNUALLY
  AS_EARNED
}

model CommissionSchedule {
  id            String    @id @default(cuid())
  carrierId     String
  productType   String
  policyYear    Int
  rateType      RateType  @default(PERCENTAGE)
  rateValue     Decimal   @db.Decimal(10, 4)
  effectiveFrom DateTime  @default(now())
  effectiveTo   DateTime?
  notes         String?
  createdAt     DateTime  @default(now())

  carrier Carrier @relation(fields: [carrierId], references: [id])
}

enum RateType {
  PERCENTAGE
  FLAT
}

model Policy {
  id            String       @id @default(cuid())
  agencyId      String
  carrierId     String
  producerId    String?
  policyNumber  String
  insuredName   String
  insuredDob    DateTime?
  productType   String
  effectiveDate DateTime
  renewalDate   DateTime?
  annualPremium Decimal      @db.Decimal(10, 2)
  status        PolicyStatus @default(ACTIVE)
  notes         String?
  createdAt     DateTime     @default(now())
  updatedAt     DateTime     @updatedAt

  agency          Agency                  @relation(fields: [agencyId], references: [id])
  carrier         Carrier                 @relation(fields: [carrierId], references: [id])
  producer        Producer?               @relation(fields: [producerId], references: [id])
  transactions    CommissionTransaction[]
  missingPayments MissingPayment[]

  @@unique([agencyId, carrierId, policyNumber])
}

enum PolicyStatus {
  ACTIVE
  LAPSED
  CANCELLED
  PENDING_RENEWAL
  TERMED
}

model Producer {
  id        String   @id @default(cuid())
  agencyId  String
  userId    String?  @unique
  name      String
  email     String?
  npn       String?
  phone     String?
  isActive  Boolean  @default(true)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  agency       Agency                  @relation(fields: [agencyId], references: [id])
  user         User?                   @relation(fields: [userId], references: [id])
  policies     Policy[]
  splitRules   SplitRule[]
  transactions CommissionTransaction[]
}

model SplitRule {
  id         String    @id @default(cuid())
  agencyId   String
  producerId String
  carrierId  String?
  policyId   String?
  splitType  SplitType
  splitValue Decimal   @db.Decimal(10, 4)
  priority   Int       @default(0)
  createdAt  DateTime  @default(now())

  agency   Agency   @relation(fields: [agencyId], references: [id])
  producer Producer @relation(fields: [producerId], references: [id])
}

enum SplitType {
  PERCENTAGE
  FLAT
}

model Statement {
  id              String      @id @default(cuid())
  agencyId        String
  carrierId       String?
  fileName        String
  fileType        String
  fileSize        Int
  storagePath     String?
  statementPeriod String?
  parseStatus     ParseStatus @default(PENDING)
  totalRows       Int         @default(0)
  confirmedRows   Int         @default(0)
  skippedRows     Int         @default(0)
  totalAmount     Decimal?    @db.Decimal(10, 2)
  parseError      String?
  createdAt       DateTime    @default(now())
  updatedAt       DateTime    @updatedAt

  agency       Agency                  @relation(fields: [agencyId], references: [id])
  carrier      Carrier?                @relation(fields: [carrierId], references: [id])
  rows         StatementRow[]
  transactions CommissionTransaction[]
}

enum ParseStatus {
  PENDING
  PROCESSING
  NEEDS_REVIEW
  CONFIRMED
  FAILED
}

model StatementRow {
  id                  String      @id @default(cuid())
  statementId         String
  rowIndex            Int
  parsedPolicyNumber  String?
  parsedInsuredName   String?
  parsedProductType   String?
  parsedPremium       Decimal?    @db.Decimal(10, 2)
  parsedCommission    Decimal?    @db.Decimal(10, 2)
  parsedPaymentType   PaymentType?
  parsedEffectiveDate DateTime?
  confidenceScore     Decimal     @db.Decimal(3, 2)
  matchedPolicyId     String?
  reviewStatus        RowStatus   @default(PENDING)
  transactionId       String?
  createdAt           DateTime    @default(now())

  statement Statement @relation(fields: [statementId], references: [id])
}

enum RowStatus {
  PENDING
  CONFIRMED
  CORRECTED
  SKIPPED
}

enum PaymentType {
  NEW_BUSINESS
  RENEWAL
  BONUS
  OVERRIDE
  CHARGEBACK
  ADJUSTMENT
}

model CommissionTransaction {
  id               String      @id @default(cuid())
  agencyId         String
  carrierId        String
  policyId         String?
  statementId      String?
  producerId       String?
  transactionDate  DateTime
  statementPeriod  String
  paymentType      PaymentType
  policyNumber     String
  insuredName      String
  productType      String
  premium          Decimal     @db.Decimal(10, 2)
  commissionRate   Decimal?    @db.Decimal(10, 4)
  agencyCommission Decimal     @db.Decimal(10, 2)
  producerAmount   Decimal     @db.Decimal(10, 2) @default(0)
  agencyNet        Decimal     @db.Decimal(10, 2) @default(0)
  isReconciled     Boolean     @default(false)
  notes            String?
  createdAt        DateTime    @default(now())

  agency    Agency    @relation(fields: [agencyId], references: [id])
  carrier   Carrier   @relation(fields: [carrierId], references: [id])
  policy    Policy?   @relation(fields: [policyId], references: [id])
  statement Statement? @relation(fields: [statementId], references: [id])
  producer  Producer? @relation(fields: [producerId], references: [id])
}

model MissingPayment {
  id              String        @id @default(cuid())
  agencyId        String
  carrierId       String
  policyId        String
  statementPeriod String
  expectedAmount  Decimal       @db.Decimal(10, 2)
  actualAmount    Decimal       @db.Decimal(10, 2) @default(0)
  variance        Decimal       @db.Decimal(10, 2)
  reason          MissingReason
  status          MissingStatus @default(OPEN)
  notes           String?
  resolvedAt      DateTime?
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt

  agency   Agency   @relation(fields: [agencyId], references: [id])
  carrier  Carrier  @relation(fields: [carrierId], references: [id])
  policy   Policy   @relation(fields: [policyId], references: [id])
}

enum MissingReason {
  NO_PAYMENT_RECEIVED
  UNDERPAYMENT
  LATE_PAYMENT
  CHARGEBACK_WITHOUT_NOTICE
}

enum MissingStatus {
  OPEN
  INVESTIGATING
  DISPUTED_WITH_CARRIER
  RESOLVED_PAID
  RESOLVED_WAIVED
  FALSE_POSITIVE
}
```

---

## Step 5 — Supabase Client Setup

### `lib/supabase/client.ts` (browser)
```typescript
import { createBrowserClient } from '@supabase/ssr';

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
```

### `lib/supabase/server.ts` (server components / API routes)
```typescript
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export function createClient() {
  const cookieStore = cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) { return cookieStore.get(name)?.value; },
        set(name: string, value: string, options: object) {
          cookieStore.set({ name, value, ...options });
        },
        remove(name: string, options: object) {
          cookieStore.set({ name, value: '', ...options });
        }
      }
    }
  );
}
```

### `lib/prisma/client.ts`
```typescript
import { PrismaClient } from '@prisma/client';

const globalForPrisma = global as unknown as { prisma: PrismaClient };

export const prisma = globalForPrisma.prisma || new PrismaClient();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

export default prisma;
```

---

## Step 6 — Middleware (Auth Guard)

### `middleware.ts` (project root)
```typescript
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request: { headers: request.headers } });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name) { return request.cookies.get(name)?.value; },
        set(name, value, options) {
          request.cookies.set({ name, value, ...options });
          response = NextResponse.next({ request: { headers: request.headers } });
          response.cookies.set({ name, value, ...options });
        },
        remove(name, options) {
          request.cookies.set({ name, value: '', ...options });
          response = NextResponse.next({ request: { headers: request.headers } });
          response.cookies.set({ name, value: '', ...options });
        }
      }
    }
  );

  const { data: { user } } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const isAuthRoute = pathname.startsWith('/login') || pathname.startsWith('/signup') || pathname.startsWith('/forgot-password');

  if (!user && !isAuthRoute && !pathname.startsWith('/api')) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  if (user && isAuthRoute) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return response;
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)']
};
```

---

## Step 7 — Auth Callback Route

### `app/api/auth/callback/route.ts`
```typescript
import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');

  if (code) {
    const supabase = createClient();
    await supabase.auth.exchangeCodeForSession(code);
  }

  return NextResponse.redirect(`${origin}/dashboard`);
}
```

---

## Step 8 — Onboarding API (Creates Agency + User on Signup)

### `app/api/onboarding/route.ts`
```typescript
import { createClient } from '@/lib/supabase/server';
import prisma from '@/lib/prisma/client';
import { NextRequest, NextResponse } from 'next/server';

// POST — called immediately after Supabase signup to create Agency + User records
export async function POST(req: NextRequest) {
  const supabase = createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (!user || error) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const { agencyName, userName } = body;

  if (!agencyName || !userName) {
    return NextResponse.json({ error: 'Validation failed', details: { agencyName: 'Required', userName: 'Required' } }, { status: 400 });
  }

  // Check if user record already exists (prevent duplicates)
  const existing = await prisma.user.findUnique({ where: { authId: user.id } });
  if (existing) {
    return NextResponse.json({ error: 'Already exists' }, { status: 409 });
  }

  // Create Agency
  const trialEndsAt = new Date();
  trialEndsAt.setDate(trialEndsAt.getDate() + 14);

  const agency = await prisma.agency.create({
    data: {
      name: agencyName,
      planTier: 'TRIAL',
      trialEndsAt,
      isActive: true
    }
  });

  // Create User
  await prisma.user.create({
    data: {
      authId: user.id,
      agencyId: agency.id,
      email: user.email!,
      name: userName,
      role: 'ADMIN'
    }
  });

  return NextResponse.json({ agencyId: agency.id });
}

// GET — returns onboarding checklist status
export async function GET(req: NextRequest) {
  const supabase = createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (!user || error) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const dbUser = await prisma.user.findUnique({ where: { authId: user.id } });
  if (!dbUser) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const agencyId = dbUser.agencyId;

  const [carrierCount, statementCount, confirmedStatement] = await Promise.all([
    prisma.carrier.count({ where: { agencyId } }),
    prisma.statement.count({ where: { agencyId } }),
    prisma.statement.count({ where: { agencyId, parseStatus: 'CONFIRMED' } })
  ]);

  const hasCarrier = carrierCount > 0;
  const hasSchedule = await prisma.commissionSchedule.count({
    where: { carrier: { agencyId } }
  }).then(c => c > 0);

  const steps = [
    { id: 'add_carrier', label: 'Add your first carrier', completed: hasCarrier, href: '/carriers/new' },
    { id: 'add_schedule', label: 'Add your commission schedule', completed: hasSchedule, href: '/carriers' },
    { id: 'upload_statement', label: 'Upload your first statement', completed: statementCount > 0, href: '/statements/upload' },
    { id: 'confirm_statement', label: 'Confirm your first statement', completed: confirmedStatement > 0, href: '/statements' }
  ];

  return NextResponse.json({ steps });
}
```

---

## Step 9 — TypeScript Types

### `types/index.ts`
```typescript
export type {
  Agency, User, Carrier, CommissionSchedule, Policy, Producer,
  SplitRule, Statement, StatementRow, CommissionTransaction, MissingPayment,
  PlanTier, UserRole, LineOfBusiness, PaymentFreq, RateType, PolicyStatus,
  SplitType, ParseStatus, RowStatus, PaymentType, MissingReason, MissingStatus
} from '@prisma/client';
import type {
  Carrier, CommissionSchedule, Policy, Producer,
  CommissionTransaction, MissingPayment
} from '@prisma/client';

export interface CarrierWithSchedules extends Carrier {
  schedules: CommissionSchedule[];
}

export interface PolicyWithRelations extends Policy {
  carrier: Carrier;
  producer: Producer | null;
}

export interface TransactionWithRelations extends CommissionTransaction {
  carrier: Carrier;
  policy: Policy | null;
  producer: Producer | null;
}

export interface MissingPaymentWithRelations extends MissingPayment {
  carrier: Carrier;
  policy: PolicyWithRelations;
}

export interface DashboardData {
  commissionsThisMonth: number;
  commissionsLastMonth: number;
  commissionsYTD: number;
  missingCommissionsTotal: number;
  missingCommissionsCount: number;
  totalActivePolicies: number;
  recentTransactions: TransactionWithRelations[];
  upcomingRenewals: PolicyWithRelations[];
  commissionsByMonth: { month: string; amount: number }[];
  topCarriers: { carrierId: string; carrierName: string; total: number }[];
}
```

---

## Step 10 — Dashboard Layout & Navigation

### Layout Structure

The authenticated layout wraps all dashboard pages:

```
<div className="flex h-screen bg-gray-50 dark:bg-gray-950">
  <Sidebar />          ← 240px wide, collapsible on mobile
  <div className="flex-1 flex flex-col overflow-hidden">
    <Header />         ← top bar: page title, user menu
    <main className="flex-1 overflow-auto p-6">
      {children}
    </main>
  </div>
</div>
```

### `components/layout/Sidebar.tsx`

Navigation items (in order):
1. Dashboard → `/dashboard` (icon: `LayoutDashboard`)
2. Carriers → `/carriers` (icon: `Building2`)
3. Policies → `/policies` (icon: `FileText`)
4. Statements → `/statements` (icon: `Upload`)
5. Ledger → `/ledger` (icon: `List`)
6. Missing Payments → `/missing` (icon: `AlertCircle`) — show **red badge with count** if open missing payments > 0
7. Producers → `/producers` (icon: `Users`)
8. Reports → `/reports` (icon: `BarChart2`)
9. — divider —
10. Settings → `/settings` (icon: `Settings`)

Mobile behavior: sidebar is hidden by default. A hamburger menu button appears in the header on mobile, which slides in the sidebar as an overlay.

The active route should be highlighted with a distinct background (e.g., `bg-slate-100 dark:bg-slate-800`).

### `components/layout/Header.tsx`

- Left: page title (passed as prop or read from route)
- Right: user avatar/name with a dropdown menu:
  - "My Profile" → `/settings`
  - "Billing" → `/settings/billing`
  - Divider
  - "Sign Out" → calls `supabase.auth.signOut()` then redirects to `/login`

### `components/layout/MobileNav.tsx`

Hamburger button that toggles the sidebar. Only rendered on mobile (`md:hidden`).

### `app/(dashboard)/layout.tsx`

This layout:
1. Checks for a valid Supabase session server-side. If none, redirect to `/login`.
2. Renders `<Sidebar />`, `<Header />`, and `{children}`.
3. Wraps children in `<QueryClientProvider>` (TanStack Query) and `<Toaster>` (shadcn toast).

### `store/ui.ts` (Zustand)

```typescript
import { create } from 'zustand';

interface UIStore {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
}

export const useUIStore = create<UIStore>((set) => ({
  sidebarOpen: false,
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setSidebarOpen: (open) => set({ sidebarOpen: open })
}));
```

---

## Step 11 — Auth Pages

### `app/(auth)/layout.tsx`

Centered layout — no sidebar. Shows the CommTrack Pro logo/name. Full-height, vertically centered card.

### `app/(auth)/login/page.tsx`

Fields:
- Email input (required)
- Password input (required)
- "Forgot password?" link → `/forgot-password`
- Submit button: "Sign In"
- Link: "No account? Start free trial" → `/signup`

On submit:
1. Validate with Zod (email + minLength password)
2. Call `supabase.auth.signInWithPassword({ email, password })`
3. On success: `router.push('/dashboard')`
4. On error: show error message below form (e.g., "Invalid email or password")

### `app/(auth)/signup/page.tsx`

Fields:
- Agency Name (required)
- Your Full Name (required)
- Email (required)
- Password (required, min 8 chars)
- Confirm Password (must match)
- Submit button: "Start 14-Day Free Trial"
- Link: "Already have an account? Sign in" → `/login`

On submit:
1. Validate all fields with Zod (check password match)
2. Call `supabase.auth.signUp({ email, password })`
3. On success: POST to `/api/onboarding` with `{ agencyName, userName }`
4. Redirect to `/dashboard`
5. On error: show specific error message

### `app/(auth)/forgot-password/page.tsx`

Fields:
- Email input
- Submit button: "Send Reset Link"

On submit:
1. Call `supabase.auth.resetPasswordForEmail(email, { redirectTo: '...' })`
2. Show success message: "Check your email for a reset link"

---

## Step 12 — Placeholder Dashboard Pages

For this phase, create placeholder pages for every route so navigation works end-to-end. Each placeholder should:
- Show the page title in an `<h1>`
- Show "Coming soon — Phase X" text
- Use the correct layout

Create placeholder pages for:
- `app/(dashboard)/dashboard/page.tsx` — "Dashboard"
- `app/(dashboard)/carriers/page.tsx` — "Carriers"
- `app/(dashboard)/policies/page.tsx` — "Policies"
- `app/(dashboard)/statements/page.tsx` — "Statements"
- `app/(dashboard)/ledger/page.tsx` — "Commission Ledger"
- `app/(dashboard)/missing/page.tsx` — "Missing Payments"
- `app/(dashboard)/producers/page.tsx` — "Producers"
- `app/(dashboard)/reports/page.tsx` — "Reports"
- `app/(dashboard)/settings/page.tsx` — "Settings"

---

## Phase 1 Done Checklist

- [ ] `npm run dev` starts without errors
- [ ] Signup creates an Agency + User record in Supabase
- [ ] Login redirects to `/dashboard`
- [ ] Unauthenticated users are redirected to `/login` by middleware
- [ ] Authenticated users visiting `/login` are redirected to `/dashboard`
- [ ] All sidebar navigation links render the correct page
- [ ] Mobile hamburger menu opens/closes the sidebar
- [ ] Sign out clears session and redirects to `/login`
- [ ] Prisma schema is migrated (`npx prisma studio` shows all tables)
- [ ] TypeScript compiles with no errors (`npx tsc --noEmit`)
