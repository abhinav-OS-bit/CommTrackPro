# CommTrack Pro — Phase 2: Carriers & Policies
> **Always read `00_CommTrackPro_ProjectOverview.md` alongside this file.**
> Phase 1 must be complete before starting this phase. The database, auth, and layout must all be working.

---

## Phase 2 Deliverables

By the end of this phase:
- Full Carriers CRUD (list, create, edit, archive) with commission schedule builder
- Full Policies CRUD (list, create, edit, soft-delete)
- Plan limit enforcement utility
- Reusable shared components: `DataTable`, `StatusBadge`, `ConfirmDialog`, `ExportButton`
- Working Dashboard page with real data from the DB

---

## Step 1 — Shared Utility: Plan Limits

### `lib/utils/plan-limits.ts`
```typescript
import prisma from '@/lib/prisma/client';
import { PlanTier } from '@prisma/client';

export const PLAN_LIMITS = {
  TRIAL:       { maxCarriers: 5,          maxProducers: 1,        maxUsers: 1 },
  SOLO:        { maxCarriers: 20,         maxProducers: 0,        maxUsers: 1 },
  AGENCY:      { maxCarriers: 50,         maxProducers: 5,        maxUsers: 5 },
  AGENCY_PRO:  { maxCarriers: Infinity,   maxProducers: 15,       maxUsers: 15 },
  ENTERPRISE:  { maxCarriers: Infinity,   maxProducers: Infinity, maxUsers: Infinity }
};

export async function checkCarrierLimit(agencyId: string, planTier: PlanTier): Promise<boolean> {
  const count = await prisma.carrier.count({ where: { agencyId, isArchived: false } });
  return count < PLAN_LIMITS[planTier].maxCarriers;
}

export async function checkProducerLimit(agencyId: string, planTier: PlanTier): Promise<boolean> {
  const count = await prisma.producer.count({ where: { agencyId, isActive: true } });
  return count < PLAN_LIMITS[planTier].maxProducers;
}
```

---

## Step 2 — Carriers API

### `app/api/carriers/route.ts`

**GET /api/carriers**
- Query params: `includeArchived` (boolean, default false)
- Returns: `Carrier[]` with `schedules` included, ordered by `name ASC`

**POST /api/carriers**
- Body:
```typescript
{
  name: string,               // required
  naic?: string,
  lineOfBusiness: string[],   // required, at least one
  paymentFrequency: string,
  contactName?: string,
  contactEmail?: string,
  contactPhone?: string,
  portalUrl?: string,
  notes?: string
}
```
- Before creating: call `checkCarrierLimit(agencyId, agency.planTier)`. If false, return 403.
- Returns: created `Carrier`

### `app/api/carriers/[carrierId]/route.ts`

**GET /api/carriers/[carrierId]**
- Returns: `Carrier` with `schedules`, policy count, last 5 statements

**PATCH /api/carriers/[carrierId]**
- Body: partial carrier fields
- Returns: updated `Carrier`

**DELETE /api/carriers/[carrierId]**
- Check if carrier has any `CommissionTransaction` records. If yes, only archive (set `isArchived = true`). If no transactions, hard delete is also acceptable but archiving is preferred.
- If carrier has active policies, return 409: "Cannot archive carrier with active policies. Term the policies first."
- Returns: `{ success: true }`

### `app/api/carriers/[carrierId]/schedule/route.ts`

**GET /api/carriers/[carrierId]/schedule**
- Returns: `CommissionSchedule[]` ordered by `productType`, `policyYear`

**POST /api/carriers/[carrierId]/schedule**
- Body:
```typescript
{
  productType: string,
  policyYear: number,       // 1 or 2
  rateType: 'PERCENTAGE' | 'FLAT',
  rateValue: number,
  effectiveFrom?: string,   // ISO date, defaults to now
  effectiveTo?: string,
  notes?: string
}
```
- Returns: created `CommissionSchedule`

**PATCH /api/carriers/[carrierId]/schedule** (with `scheduleId` in body or separate route)
- Update a specific schedule entry

**DELETE /api/carriers/[carrierId]/schedule** (with `scheduleId` in query)
- Hard delete a schedule entry

---

## Step 3 — Carriers UI

### `app/(dashboard)/carriers/page.tsx`

Responsive card grid (3 cols desktop, 2 tablet, 1 mobile).

**Top bar:**
- Page title: "Carriers"
- Search input (filter cards by name)
- Toggle: "Show Archived" checkbox
- "Add Carrier" button → `/carriers/new`

**Each carrier card shows:**
- Carrier name (large, bold)
- Line of business tags (colored pills — use a distinct color per LOB)
- Payment frequency badge
- Number of active policies (count)
- Number of commission schedule entries
- Edit button → `/carriers/[id]`
- Archived badge if `isArchived = true`

**Empty state:** "No carriers yet. Add your first carrier to get started." with a CTA button.

### `app/(dashboard)/carriers/new/page.tsx`

Two-section form page:

**Section 1 — Carrier Info:**
- Name (required)
- NAIC Code (optional)
- Line of Business (multi-select checkboxes: all `LineOfBusiness` enum values displayed nicely)
- Payment Frequency (radio group or select: Monthly / Quarterly / Annually / As Earned)
- Contact Name, Email, Phone (optional — in a 3-col grid on desktop)
- Portal URL (optional)
- Notes (textarea)

**Section 2 — Commission Schedule:**
Header: "Commission Schedule" with a help tooltip: "Define how much this carrier pays per policy type and year."

The schedule builder is a dynamic list. Each row:
- Product Type (text input, e.g. "HMO", "PPO", "Term Life")
- Policy Year (select: "Year 1 (New Business)" / "Year 2+ (Renewals)")
- Rate Type (select: "Percentage" / "Flat Amount")
- Rate Value (number input — if Percentage show "%" suffix, if Flat show "$" prefix)
- Notes (optional text input)
- Delete row button (trash icon)

"+ Add Schedule Row" button adds a new empty row below.

On save:
1. Validate entire form with Zod
2. POST to `/api/carriers` to create the carrier
3. For each schedule row: POST to `/api/carriers/[id]/schedule`
4. On success: redirect to `/carriers`
5. Show toast: "Carrier added successfully"

### `app/(dashboard)/carriers/[carrierId]/page.tsx`

Edit page for an existing carrier. Same layout as new carrier page but pre-populated.

- Title: carrier name with edit icon
- Shows the schedule builder pre-populated with existing schedules
- "Archive Carrier" button (with confirmation dialog) at the bottom of the form
- "Save Changes" button

### `components/carriers/CarrierForm.tsx`

Reusable form component shared between new and edit carrier pages. Props:
```typescript
interface CarrierFormProps {
  initialData?: Partial<Carrier & { schedules: CommissionSchedule[] }>;
  onSubmit: (data: CarrierFormData) => Promise<void>;
  isSubmitting: boolean;
}
```

### `components/carriers/ScheduleBuilder.tsx`

Dynamic list of commission schedule rows:
```typescript
interface ScheduleBuilderProps {
  schedules: ScheduleRow[];
  onChange: (schedules: ScheduleRow[]) => void;
}
```

Each row editable inline. Show a summary at bottom: "X schedule entries". Validate: no duplicate `(productType + policyYear)` combinations.

---

## Step 4 — Policies API

### `app/api/policies/route.ts`

**GET /api/policies**
Query params:
- `carrierId` — filter by carrier
- `producerId` — filter by producer
- `status` — filter by PolicyStatus (defaults to ACTIVE)
- `renewingIn` — number of days (returns policies with `renewalDate` within X days)
- `search` — case-insensitive search on `policyNumber` or `insuredName`
- `page` (default 1), `pageSize` (default 50, max 200)

Returns:
```typescript
{ data: Policy[], total: number, page: number, pageSize: number }
```

Each policy in `data` includes carrier name and producer name.

**POST /api/policies**
Body:
```typescript
{
  carrierId: string,
  producerId?: string,
  policyNumber: string,
  insuredName: string,
  insuredDob?: string,      // ISO date
  productType: string,
  effectiveDate: string,    // ISO date
  renewalDate?: string,     // ISO date
  annualPremium: number,
  status?: PolicyStatus,    // defaults to ACTIVE
  notes?: string
}
```

Validation:
- Check `(agencyId, carrierId, policyNumber)` uniqueness. Return 409 if duplicate.
- `effectiveDate` must be a valid date.
- `annualPremium` must be > 0.

Returns: created `Policy`

After creating a policy: check if this carrier already has confirmed statements for the current period. If so, trigger the reconciliation engine (this will be implemented in Phase 4 — for now, just add a TODO comment).

### `app/api/policies/[policyId]/route.ts`

**GET /api/policies/[policyId]**
- Returns: `Policy` with carrier, producer, all transactions (last 20), all missing payments

**PATCH /api/policies/[policyId]**
- Body: partial policy fields (cannot change `carrierId` or `policyNumber` — those are immutable)
- Returns: updated `Policy`

**DELETE /api/policies/[policyId]**
- Soft delete: set `status = TERMED`
- Returns: `{ success: true }`

---

## Step 5 — Policies UI

### `app/(dashboard)/policies/page.tsx`

Full-width filterable table.

**Filter bar (above table):**
- Search input (policy number or insured name)
- Carrier filter (dropdown)
- Status filter (ACTIVE / LAPSED / CANCELLED / PENDING_RENEWAL / TERMED / All)
- "Renewing in 30 days" quick filter toggle
- "Add Policy" button → `/policies/new`
- "Export CSV" button

**Table columns:**
- Policy Number
- Insured Name
- Carrier
- Product Type
- Effective Date
- Renewal Date
- Annual Premium
- Status (StatusBadge)
- Producer
- Actions: edit icon → `/policies/[id]`

Pagination: 50 per page.

**Empty state:** "No policies found. Add your first policy or adjust your filters."

### `app/(dashboard)/policies/new/page.tsx`

Form fields:
- Carrier (select — required, shows all non-archived carriers)
- Policy Number (text, required)
- Insured Name (text, required)
- Insured Date of Birth (date picker, optional)
- Product Type (text — ideally auto-suggest based on selected carrier's schedule product types)
- Effective Date (date picker, required)
- Renewal Date (date picker, optional)
- Annual Premium (number input with $ prefix, required)
- Status (select, defaults to ACTIVE)
- Producer (select — optional, shows producers for this agency)
- Notes (textarea, optional)

Validation with Zod. On save, POST to `/api/policies`. Redirect to `/policies` on success.

### `app/(dashboard)/policies/[policyId]/page.tsx`

Two-column layout on desktop, single column on mobile.

**Left column — Policy Details:**
- All fields editable inline (click to edit pattern or always-visible form)
- Status badge (prominent)
- "Term Policy" button (with ConfirmDialog)

**Right column — Activity:**
- Commission History: table of all transactions for this policy (date, amount, type)
- Missing Payments: any open missing payments for this policy (linked to `/missing`)
- "View in Ledger" link

---

## Step 6 — Dashboard API

### `app/api/dashboard/route.ts`

**GET /api/dashboard**

This endpoint returns everything needed for the dashboard in one call. All values must be scoped to `agencyId`.

```typescript
// Return shape
{
  commissionsThisMonth: number,    // sum of agencyCommission for current calendar month
  commissionsLastMonth: number,    // sum of agencyCommission for last calendar month
  commissionsYTD: number,          // sum of agencyCommission from Jan 1 to today
  missingCommissionsTotal: number, // sum of variance where missingStatus = OPEN
  missingCommissionsCount: number, // count of OPEN missing payments
  totalActivePolicies: number,
  recentTransactions: TransactionWithRelations[],  // last 10, with carrier + producer
  upcomingRenewals: PolicyWithRelations[],         // renewalDate within 30 days
  commissionsByMonth: { month: string, amount: number }[], // last 12 months
  topCarriers: { carrierId: string, carrierName: string, total: number }[] // top 5 YTD
}
```

Use `Promise.all` to run all queries in parallel for performance.

---

## Step 7 — Dashboard Page (Real Data)

### `app/(dashboard)/dashboard/page.tsx`

Replace the Phase 1 placeholder with real content. Fetch from `GET /api/dashboard`.

**Layout (top to bottom):**

**Row 1 — 4 Stat Cards:**
- Commissions This Month: dollar amount with % change vs last month
- Commissions YTD: dollar amount
- Missing Commissions: dollar amount (RED card if > 0) with "View" link → `/missing`
- Active Policies: count

**Row 2 — Commission Chart (full width):**
- Bar chart (Recharts `BarChart`)
- X-axis: last 12 months (e.g., "Jan", "Feb", ...)
- Y-axis: dollar amounts (formatted as $K)
- Tooltip: exact dollar amount on hover
- Title: "Commission Income — Last 12 Months"

**Row 3 — Two columns:**
- Left (60%): Recent Transactions table
  - Columns: Date | Carrier | Policy # | Insured | Type | Amount
  - Last 10 transactions
  - PaymentType as StatusBadge
  - "View All" link → `/ledger`
- Right (40%): Upcoming Renewals
  - List of policies renewing in 30 days
  - Show: insured name, carrier, renewal date, annual premium
  - "View All" link → `/policies?renewingIn=30`

**Empty state:** If no statements uploaded yet, show a full-width call-to-action card: "Upload your first carrier statement to start tracking commissions" with a big "Upload Statement" button → `/statements/upload`.

**Onboarding checklist:** If agency hasn't completed onboarding (check `agency.onboardingCompleted`), show a dismissible panel on the right side of the screen (fixed position) with the checklist from `GET /api/onboarding`. Each step shows a checkmark when complete. When all 4 are done, show a "You're all set! 🎉" message and hide the panel.

---

## Step 8 — Shared Components

### `components/shared/DataTable.tsx`

Reusable table used throughout the app:

```typescript
interface DataTableProps<T> {
  data: T[];
  columns: {
    key: string;
    header: string;
    render?: (row: T) => React.ReactNode;
    sortable?: boolean;
    width?: string;
  }[];
  loading?: boolean;
  emptyMessage?: string;
  onRowClick?: (row: T) => void;
  stickyHeader?: boolean;
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
    onChange: (page: number) => void;
  };
}
```

Behavior:
- `loading = true`: show skeleton rows (5 rows of gray animated bars)
- `data.length === 0`: show centered `emptyMessage`
- Sortable columns: click header → sort ASC, click again → DESC
- Row hover: subtle background highlight
- Pagination controls at bottom: "Previous | Page X of Y | Next"
- Horizontal scroll on mobile
- Sticky header if `stickyHeader = true`

### `components/shared/StatusBadge.tsx`

Props: `status: string, variant: 'paymentType' | 'policyStatus' | 'missingStatus' | 'parseStatus'`

Color mapping:
```
paymentType:
  NEW_BUSINESS → green badge
  RENEWAL → blue badge
  BONUS → purple badge
  OVERRIDE → indigo badge
  CHARGEBACK → red badge
  ADJUSTMENT → yellow badge

policyStatus:
  ACTIVE → green
  LAPSED → orange
  CANCELLED → red
  PENDING_RENEWAL → yellow
  TERMED → gray

missingStatus:
  OPEN → red
  INVESTIGATING → orange
  DISPUTED_WITH_CARRIER → yellow
  RESOLVED_PAID → green
  RESOLVED_WAIVED → gray
  FALSE_POSITIVE → gray

parseStatus:
  PENDING → gray
  PROCESSING → blue (with pulsing animation)
  NEEDS_REVIEW → yellow
  CONFIRMED → green
  FAILED → red
```

### `components/shared/ConfirmDialog.tsx`

```typescript
interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;       // default: "Confirm"
  confirmVariant?: 'default' | 'destructive';
  onConfirm: () => void | Promise<void>;
  isLoading?: boolean;
}
```

Uses shadcn `Dialog`. Shows title, description, Cancel + Confirm buttons. Confirm button can show loading spinner.

### `components/shared/ExportButton.tsx`

```typescript
interface ExportButtonProps {
  onExportCSV?: () => void;
  onExportExcel?: () => void;
  isLoading?: boolean;
}
```

Dropdown button with "Export CSV" and/or "Export Excel" options. Uses shadcn `DropdownMenu`.

### `lib/utils/currency.ts`
```typescript
export function formatCurrency(amount: number, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    ...options
  }).format(amount);
}

export function formatCurrencyCompact(amount: number): string {
  if (amount >= 1000) {
    return `$${(amount / 1000).toFixed(1)}K`;
  }
  return formatCurrency(amount);
}
```

### `lib/utils/dates.ts`
```typescript
import { format, parseISO, isWithinInterval, addDays } from 'date-fns';

export function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'MMM d, yyyy');
}

export function formatPeriod(period: string): string {
  // "2024-03" → "March 2024"
  const [year, month] = period.split('-');
  return format(new Date(parseInt(year), parseInt(month) - 1), 'MMMM yyyy');
}

export function getCurrentPeriod(): string {
  return format(new Date(), 'yyyy-MM');
}

export function isRenewingWithin(renewalDate: Date | null, days: number): boolean {
  if (!renewalDate) return false;
  const today = new Date();
  return isWithinInterval(renewalDate, { start: today, end: addDays(today, days) });
}
```

---

## Step 9 — Hooks

### `hooks/useCarriers.ts`
```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export function useCarriers(includeArchived = false) {
  return useQuery({
    queryKey: ['carriers', { includeArchived }],
    queryFn: () => fetch(`/api/carriers?includeArchived=${includeArchived}`).then(r => r.json())
  });
}

export function useCreateCarrier() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => fetch('/api/carriers', { method: 'POST', body: JSON.stringify(data), headers: { 'Content-Type': 'application/json' } }).then(r => r.json()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['carriers'] })
  });
}
// Add useUpdateCarrier, useArchiveCarrier similarly
```

### `hooks/usePolicies.ts`
Similar pattern — `usePolicies(filters)`, `useCreatePolicy()`, `useUpdatePolicy()`.

### `hooks/useDashboard.ts`
```typescript
export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: () => fetch('/api/dashboard').then(r => r.json()),
    refetchInterval: 5 * 60 * 1000  // refetch every 5 minutes
  });
}
```

---

## Phase 2 Done Checklist

- [ ] Can create a carrier with multiple LOB tags and a commission schedule
- [ ] Can edit carrier details and add/remove schedule rows
- [ ] Archiving a carrier with transactions succeeds; carrier no longer appears in active list
- [ ] Archiving a carrier with active policies returns a 409 error
- [ ] Plan limit is enforced: creating more carriers than the plan allows returns a 403
- [ ] Can create a policy linked to a carrier
- [ ] Duplicate policy number (same agency + carrier) returns a 409 error
- [ ] Policy table filters by carrier, status, and search term work correctly
- [ ] "Renewing in 30 days" filter shows correct policies
- [ ] Dashboard shows real stats (zero values with empty states if no data)
- [ ] Dashboard commission bar chart renders correctly
- [ ] DataTable shows skeleton loader while fetching, empty state when empty
- [ ] StatusBadge renders correct color for each status type
- [ ] ConfirmDialog requires user to click "Confirm" before destructive actions
