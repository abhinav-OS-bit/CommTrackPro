# CommTrack Pro — Phase 4: Reconciliation Engine, Missing Payments & Ledger
> **Always read `00_CommTrackPro_ProjectOverview.md` alongside this file.**
> Phases 1, 2, and 3 must be complete. Statement confirmation must work before this phase.

---

## Phase 4 Deliverables

By the end of this phase:
- Reconciliation engine (detects missing/underpaid commissions after statement confirmation)
- Split rule engine (calculates producer vs agency share of each commission)
- Missing Payments API + full management UI
- Commission Ledger API + UI (full searchable/filterable transaction history)
- Export to CSV and Excel
- Statement confirmation updated to apply splits and trigger reconciliation

---

## Step 1 — Split Rule Engine

### `lib/reconciliation/splits.ts`

Called when creating a CommissionTransaction to calculate producer vs agency split.

```typescript
import prisma from '@/lib/prisma/client';

export async function calculateSplit(
  agencyId: string,
  carrierId: string,
  policyId: string | null,
  producerId: string | null,
  agencyCommission: number
): Promise<{ producerAmount: number; agencyNet: number }> {

  // If no producer, agency keeps everything
  if (!producerId) {
    return { producerAmount: 0, agencyNet: agencyCommission };
  }

  // Find the most specific applicable split rule.
  // Priority: (carrierId + policyId) > (carrierId only) > (global = null carrierId)
  // Tie-break within same specificity: higher priority number wins.
  const rules = await prisma.splitRule.findMany({
    where: {
      agencyId,
      producerId,
      OR: [
        { carrierId, policyId: policyId ?? undefined },
        { carrierId, policyId: null },
        { carrierId: null, policyId: null }
      ]
    },
    orderBy: [
      { policyId: 'asc' },    // non-null (specific) sorts before null (general)
      { carrierId: 'asc' },
      { priority: 'desc' }
    ]
  });

  if (!rules.length) {
    return { producerAmount: 0, agencyNet: agencyCommission };
  }

  const rule = rules[0];

  let producerAmount: number;
  if (rule.splitType === 'PERCENTAGE') {
    producerAmount = agencyCommission * (Number(rule.splitValue) / 100);
  } else {
    // FLAT
    producerAmount = Number(rule.splitValue);
  }

  // Cap at total commission — producer can't receive more than agency got
  producerAmount = Math.min(producerAmount, agencyCommission);

  return {
    producerAmount: Math.round(producerAmount * 100) / 100,
    agencyNet: Math.round((agencyCommission - producerAmount) * 100) / 100
  };
}
```

---

## Step 2 — Reconciliation Engine

### `lib/reconciliation/engine.ts`

Called after every statement is confirmed. Finds policies that should have received a commission but didn't, or received less than expected.

```typescript
import prisma from '@/lib/prisma/client';

export async function runReconciliation(
  agencyId: string,
  carrierId: string,
  statementPeriod: string  // YYYY-MM
): Promise<{ created: number; updated: number }> {

  // Step 1: Get all ACTIVE policies for this carrier
  const activePolicies = await prisma.policy.findMany({
    where: { agencyId, carrierId, status: 'ACTIVE' },
    include: {
      carrier: { include: { schedules: true } }
    }
  });

  // Step 2: Get all transactions for this carrier + period
  const transactions = await prisma.commissionTransaction.findMany({
    where: { agencyId, carrierId, statementPeriod }
  });

  // Build lookup: policyId → list of transactions
  const txByPolicy = new Map<string, typeof transactions>();
  for (const tx of transactions) {
    if (!tx.policyId) continue;
    const list = txByPolicy.get(tx.policyId) ?? [];
    list.push(tx);
    txByPolicy.set(tx.policyId, list);
  }

  let created = 0;
  let updated = 0;

  // Step 3: For each active policy, compare expected vs actual
  for (const policy of activePolicies) {
    const policyTxs = txByPolicy.get(policy.id) ?? [];
    const nonChargeback = policyTxs.filter(t => t.paymentType !== 'CHARGEBACK');

    const expectedAmount = calculateExpectedCommission(policy);
    if (expectedAmount === null) continue; // no matching schedule

    const actualAmount = nonChargeback.reduce(
      (sum, tx) => sum + Number(tx.agencyCommission), 0
    );

    const variance = Number(expectedAmount) - actualAmount;

    // Only flag if variance > $1 (avoids floating-point noise)
    if (variance <= 1) {
      // If a missing payment existed and is now resolved, mark it
      const existing = await prisma.missingPayment.findFirst({
        where: { agencyId, carrierId, policyId: policy.id, statementPeriod, status: 'OPEN' }
      });
      if (existing) {
        await prisma.missingPayment.update({
          where: { id: existing.id },
          data: { actualAmount, variance: 0, status: 'RESOLVED_PAID', resolvedAt: new Date() }
        });
        updated++;
      }
      continue;
    }

    const reason = actualAmount === 0 ? 'NO_PAYMENT_RECEIVED' : 'UNDERPAYMENT';

    const existing = await prisma.missingPayment.findFirst({
      where: { agencyId, carrierId, policyId: policy.id, statementPeriod }
    });

    if (existing) {
      await prisma.missingPayment.update({
        where: { id: existing.id },
        data: { expectedAmount, actualAmount, variance, reason }
      });
      updated++;
    } else {
      await prisma.missingPayment.create({
        data: {
          agencyId, carrierId, policyId: policy.id,
          statementPeriod, expectedAmount, actualAmount,
          variance, reason, status: 'OPEN'
        }
      });
      created++;
    }
  }

  return { created, updated };
}

function calculateExpectedCommission(policy: any): number | null {
  const schedules = policy.carrier.schedules as any[];
  if (!schedules.length) return null;

  const effectiveDate = new Date(policy.effectiveDate);
  const now = new Date();
  const monthsSince =
    (now.getFullYear() - effectiveDate.getFullYear()) * 12 +
    (now.getMonth() - effectiveDate.getMonth());
  const policyYear = monthsSince < 12 ? 1 : 2;

  // Find schedule: exact product type match first, then any match for policyYear
  let schedule = schedules.find(
    s => s.productType === policy.productType && s.policyYear === policyYear
  );
  if (!schedule) {
    schedule = schedules.find(s => s.policyYear === policyYear);
  }
  if (!schedule) return null;

  if (schedule.rateType === 'PERCENTAGE') {
    // Monthly expected = (annualPremium / 12) × (rate / 100)
    return (Number(policy.annualPremium) / 12) * (Number(schedule.rateValue) / 100);
  } else {
    // FLAT
    return Number(schedule.rateValue);
  }
}
```

---

## Step 3 — Update Statement Confirmation to Use Splits + Reconciliation

Update `app/api/statements/[statementId]/confirm/route.ts` (from Phase 3) to:

1. For each confirmed row, find the producer via the matched policy (if any)
2. Call `calculateSplit(agencyId, carrierId, policyId, producerId, agencyCommission)` to get `producerAmount` and `agencyNet`
3. Store these values in the transaction
4. After all transactions are created, call `runReconciliation(agencyId, carrierId, statementPeriod)`
5. Return the count of missing payments found

```typescript
// In the confirm endpoint, replace the placeholder split logic with:
const policyId = row.matchedPolicyId || null;
let producerId: string | null = null;

if (policyId) {
  const policy = await prisma.policy.findUnique({ where: { id: policyId } });
  producerId = policy?.producerId ?? null;
}

const { producerAmount, agencyNet } = await calculateSplit(
  agencyId,
  statement.carrierId!,
  policyId,
  producerId,
  Number(row.parsedCommission ?? 0)
);
```

---

## Step 4 — Missing Payments API

### `app/api/missing-payments/route.ts`

**GET /api/missing-payments**
Query params:
- `carrierId` — filter
- `status` — MissingStatus (can be comma-separated list for multi-select)
- `startPeriod` / `endPeriod` — YYYY-MM
- `page`, `pageSize`

Returns (always include summary header):
```typescript
{
  data: MissingPaymentWithRelations[],  // with policy, carrier included
  summary: {
    totalOpenVariance: number,
    openCount: number,
    investigatingCount: number,
    disputedCount: number,
    resolvedCount: number
  },
  total: number,
  page: number
}
```

Sort by `variance DESC` (biggest missing first) within each status group. Order status groups: OPEN → INVESTIGATING → DISPUTED_WITH_CARRIER → RESOLVED_*.

### `app/api/missing-payments/[id]/route.ts`

**PATCH /api/missing-payments/[id]**

Body:
```typescript
{
  status?: MissingStatus,
  notes?: string
}
```

Status transition rules (enforce these):
- `OPEN → INVESTIGATING` ✓
- `OPEN → FALSE_POSITIVE` ✓
- `INVESTIGATING → DISPUTED_WITH_CARRIER` ✓
- `DISPUTED_WITH_CARRIER → RESOLVED_PAID` ✓ (set `resolvedAt = now()`)
- `DISPUTED_WITH_CARRIER → RESOLVED_WAIVED` ✓ (set `resolvedAt = now()`)
- Any → `OPEN` ✓ (reopen — clear `resolvedAt`)
- Any other transition → 400 error

Returns: updated `MissingPayment`

### `app/api/missing-payments/[id]/dispute-export/route.ts`

**GET /api/missing-payments/[id]/dispute-export**

Fetches all the data needed to generate a dispute letter to the carrier:

```typescript
{
  agencyName: string,
  agencyNpn: string | null,
  carrierName: string,
  carrierContactName: string | null,
  carrierContactEmail: string | null,
  generatedDate: string,         // ISO date string
  policy: {
    policyNumber: string,
    insuredName: string,
    productType: string,
    effectiveDate: string,
    annualPremium: number,
    producerName: string | null
  },
  commissionSchedule: {
    productType: string,
    policyYear: number,
    rateType: string,
    rateValue: number
  } | null,
  period: string,                // "March 2024"
  expectedAmount: number,
  actualAmount: number,
  variance: number,
  transactionHistory: {
    period: string,
    amount: number,
    paymentType: string
  }[]
}
```

---

## Step 5 — Missing Payments UI

### `app/(dashboard)/missing/page.tsx`

**Top summary bar:**
- RED background if `totalOpenVariance > 0`
- Large text: "You may be missing $X,XXX in commissions across Y policies"
- Count pills: "X Open" (red) · "X Investigating" (orange) · "X Disputed" (yellow) · "X Resolved" (green)

If `totalOpenVariance === 0`: show a green bar: "All commissions are reconciled. Great job!"

**Filter bar:**
- Carrier filter (multi-select)
- Status filter (multi-select: OPEN, INVESTIGATING, DISPUTED_WITH_CARRIER, RESOLVED_PAID, RESOLVED_WAIVED, FALSE_POSITIVE)
- Period filter (YYYY-MM text input)
- "Export Selected as PDF" button (disabled if no rows checked)

**Table columns:**
- Checkbox (for bulk export)
- Period
- Carrier
- Policy Number
- Insured Name
- Product Type
- Expected ($) — formatted currency
- Received ($) — formatted currency
- **Missing ($)** — bold, red text
- Days Open (calculated from `createdAt`)
- Status — inline editable dropdown (clicking opens a select to change status)
- Actions: "Generate Dispute Export" button

**Per-row dispute export:**
When user clicks "Generate Dispute Export":
1. Call `GET /api/missing-payments/[id]/dispute-export`
2. Open a new page or modal showing a print-ready dispute letter
3. "Download PDF" button (uses browser print-to-PDF or a PDF generation library)

The dispute letter format:
```
[Agency Name]
NPN: [NPN]
Generated: [Date]

RE: Commission Dispute — [Carrier Name]

Dear [Carrier Contact Name],

We are writing to dispute a missing commission payment for the following policy:

Policy Number:    [Policy #]
Insured:          [Name]
Product:          [Type]
Effective:        [Date]
Annual Premium:   $[Amount]

For the period [Period], we expected to receive $[Expected] based on our commission
schedule ([Rate Type]: [Rate Value]), but received $[Actual].
Outstanding variance: $[Variance]

Payment History for This Policy:
[Table of all past periods + amounts]

Please remit the outstanding balance or contact us to discuss.

Sincerely,
[Agency Name]
```

**Inline status change:**
When user changes status via the dropdown:
- Immediately call `PATCH /api/missing-payments/[id]` with the new status
- Show loading spinner in the cell
- On success: update the row in place (optimistic update)
- On invalid transition: show toast with the reason

### `components/missing/MissingTable.tsx`

Encapsulates the table, filtering, and inline status updates. Props:
```typescript
interface MissingTableProps {
  agencyId: string;
  initialFilters?: Partial<MissingFilters>;
}
```

### `components/missing/DisputeExport.tsx`

The printable dispute letter component. Shows the formatted letter. Has a "Print / Save as PDF" button that calls `window.print()`.

---

## Step 6 — Commission Ledger API

### `app/api/transactions/route.ts`

**GET /api/transactions**

Query params:
- `carrierId` — filter
- `producerId` — filter
- `paymentType` — filter (can be comma-separated list)
- `statementPeriod` — YYYY-MM
- `startDate` / `endDate` — ISO date range (filter on `transactionDate`)
- `search` — case-insensitive search on `policyNumber` or `insuredName`
- `page` (default 1), `pageSize` (default 50, max 200)
- `sortBy` — column name, default `transactionDate`
- `sortOrder` — `asc` | `desc`, default `desc`

Returns:
```typescript
{
  data: TransactionWithRelations[],
  total: number,
  page: number,
  pageSize: number,
  totals: {
    agencyCommission: number,   // sum for current filter
    producerAmount: number,
    agencyNet: number
  }
}
```

### `app/api/transactions/[transactionId]/route.ts`

**GET /api/transactions/[transactionId]**
Returns full transaction details with all relations.

**PATCH /api/transactions/[transactionId]**
Only `notes` and `producerId` can be updated. All financial fields are immutable post-confirmation.

Body: `{ notes?: string, producerId?: string }`

If `producerId` is updated: recalculate `producerAmount` and `agencyNet` using the split rule engine.

Returns: updated transaction.

---

## Step 7 — Commission Ledger UI

### `app/(dashboard)/ledger/page.tsx`

**Filter bar:**
- Date range picker (start/end)
- Carrier filter (multi-select)
- Producer filter (multi-select)
- Payment Type filter (multi-select)
- Search (policy number or insured name)
- "Export CSV" button
- "Export Excel" button

**Table columns:**
- Date
- Carrier
- Policy Number
- Insured Name
- Product Type
- Payment Type (StatusBadge — `paymentType` variant)
- Premium ($)
- Commission Rate (%)
- **Agency Commission** ($) — slightly highlighted
- Producer
- Producer Amount ($)
- Agency Net ($)

**Table features:**
- Sortable columns (click header)
- Sticky header
- 50 rows per page with pagination
- Row click: expands inline to show notes and a link to the policy
- **Totals row** at the bottom: sums of Agency Commission, Producer Amount, Agency Net for the current page/filter

**Empty state:** "No transactions found for the selected filters."

### Data Export

### `lib/utils/export.ts`

```typescript
import * as XLSX from 'xlsx';
import type { CommissionTransaction, Carrier, Producer } from '@prisma/client';

type TxWithRelations = CommissionTransaction & {
  carrier: Carrier;
  producer: Producer | null;
};

export function transactionsToCSV(transactions: TxWithRelations[]): string {
  const headers = [
    'Date', 'Carrier', 'Policy Number', 'Insured Name', 'Product Type',
    'Payment Type', 'Premium', 'Commission Rate', 'Agency Commission',
    'Producer', 'Producer Amount', 'Agency Net', 'Notes'
  ];
  const rows = transactions.map(t => [
    new Date(t.transactionDate).toLocaleDateString(),
    t.carrier.name,
    t.policyNumber,
    t.insuredName,
    t.productType,
    t.paymentType,
    Number(t.premium).toFixed(2),
    t.commissionRate ? Number(t.commissionRate).toFixed(4) : '',
    Number(t.agencyCommission).toFixed(2),
    t.producer?.name ?? '',
    Number(t.producerAmount).toFixed(2),
    Number(t.agencyNet).toFixed(2),
    t.notes ?? ''
  ]);
  return [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n');
}

export function transactionsToExcel(transactions: TxWithRelations[]): Buffer {
  const data = transactions.map(t => ({
    Date: new Date(t.transactionDate).toLocaleDateString(),
    Carrier: t.carrier.name,
    'Policy Number': t.policyNumber,
    'Insured Name': t.insuredName,
    'Product Type': t.productType,
    'Payment Type': t.paymentType,
    Premium: Number(t.premium),
    'Commission Rate': t.commissionRate ? Number(t.commissionRate) : null,
    'Agency Commission': Number(t.agencyCommission),
    Producer: t.producer?.name ?? '',
    'Producer Amount': Number(t.producerAmount),
    'Agency Net': Number(t.agencyNet),
    Notes: t.notes ?? ''
  }));
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Commissions');
  return Buffer.from(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
}
```

Add an export route: `GET /api/transactions/export?format=csv|excel` that applies the same filters as the main transactions endpoint and streams the file.

---

## Step 8 — Hooks

### `hooks/useTransactions.ts`

```typescript
export function useTransactions(filters: TransactionFilters) {
  return useQuery({
    queryKey: ['transactions', filters],
    queryFn: () =>
      fetch(`/api/transactions?${new URLSearchParams(filters as any)}`).then(r => r.json())
  });
}
```

### `hooks/useMissingPayments.ts`

```typescript
export function useMissingPayments(filters?: MissingPaymentFilters) {
  return useQuery({
    queryKey: ['missing-payments', filters],
    queryFn: () =>
      fetch(`/api/missing-payments?${new URLSearchParams(filters as any)}`).then(r => r.json())
  });
}

export function useUpdateMissingPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string; status?: string; notes?: string }) =>
      fetch(`/api/missing-payments/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
        headers: { 'Content-Type': 'application/json' }
      }).then(r => r.json()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['missing-payments'] })
  });
}
```

---

## Phase 4 Done Checklist

- [ ] Confirming a statement triggers reconciliation and creates MissingPayment records for unpaid active policies
- [ ] Split rules correctly calculate producer and agency net amounts on transactions
- [ ] Transactions with no matched producer have `producerAmount = 0` and `agencyNet = agencyCommission`
- [ ] Missing Payments page shows correct totals and summary bar (red if total > 0)
- [ ] Status can be changed inline on missing payments (OPEN → INVESTIGATING → DISPUTED, etc.)
- [ ] Invalid status transitions are rejected with an error toast
- [ ] Dispute export shows all required fields and policy payment history
- [ ] Ledger table shows all transactions with correct totals row
- [ ] Ledger can be sorted by clicking column headers
- [ ] Ledger CSV export downloads a valid file
- [ ] Ledger Excel export downloads a valid .xlsx file
- [ ] Transaction financial fields (agencyCommission, etc.) cannot be edited via PATCH
- [ ] Ledger filters (carrier, date range, search, payment type) all work correctly
- [ ] Dashboard missing commissions total updates after reconciliation runs
