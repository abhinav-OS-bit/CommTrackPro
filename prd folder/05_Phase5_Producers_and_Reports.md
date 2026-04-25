# CommTrack Pro — Phase 5: Producers, Split Rules & Reports
> **Always read `00_CommTrackPro_ProjectOverview.md` alongside this file.**
> Phases 1–4 must be complete. Transactions and split rules (from Phase 4) must be working.

---

## Phase 5 Deliverables

By the end of this phase:
- Full Producers CRUD + split rule management
- Producer statement PDF generation
- Reports page with 6 report types + charts + export
- Plan limit enforcement for producers

---

## Step 1 — Producers API

### `app/api/producers/route.ts`

**GET /api/producers**
- Returns: `Producer[]` with `user` info if linked, ordered by name
- Includes each producer's YTD commission total and active policy count

**POST /api/producers**
Body:
```typescript
{
  name: string,               // required
  email?: string,
  npn?: string,
  phone?: string,
  createUserAccount?: boolean // if true, send invite email (Phase 6)
}
```
- Check `checkProducerLimit(agencyId, planTier)` before creating. Return 403 if at limit.
- Returns: created `Producer`

### `app/api/producers/[producerId]/route.ts`

**GET /api/producers/[producerId]**
Returns: `Producer` with:
- `splitRules` (all rules for this producer)
- `recentTransactions` (last 20 transactions, with carrier + policy names)
- Commission summary: { thisMonth, lastMonth, ytd, totalPolicies }

**PATCH /api/producers/[producerId]**
Body: partial producer fields
Returns: updated `Producer`

**DELETE (soft):** Set `isActive = false`. Returns `{ success: true }`.

### `app/api/producers/[producerId]/split-rules/route.ts`

**POST /api/producers/[producerId]/split-rules**
Body:
```typescript
{
  carrierId?: string,    // null = applies to all carriers
  policyId?: string,     // null = applies to all policies for the carrier
  splitType: 'PERCENTAGE' | 'FLAT',
  splitValue: number,
  priority?: number      // default 0
}
```
Validation:
- If `splitType = PERCENTAGE`, `splitValue` must be between 0 and 100
- If `splitType = FLAT`, `splitValue` must be > 0
- If `policyId` is provided, `carrierId` must also be provided
Returns: created `SplitRule`

**DELETE /api/producers/[producerId]/split-rules/[ruleId]**
Hard delete. Returns `{ success: true }`.

### `app/api/producers/[producerId]/statement/route.ts`

**GET /api/producers/[producerId]/statement**
Query params: `period` (YYYY-MM, required)

Returns all transactions for this producer in the given period:
```typescript
{
  producer: Producer,
  period: string,           // "March 2024" formatted
  transactions: {
    date: string,
    policyNumber: string,
    insuredName: string,
    carrier: string,
    productType: string,
    agencyCommission: number,
    splitPercent: number | null,
    producerAmount: number
  }[],
  totals: {
    agencyCommission: number,
    producerAmount: number
  }
}
```

**POST /api/producers/[producerId]/statement/send**
Body: `{ period: string }` (YYYY-MM)

1. Get statement data (same as GET above)
2. Generate PDF using `ProducerStatementPDF` component
3. Email to producer's email address via Resend (Phase 6 — for now, just generate + return PDF URL)
4. Returns: `{ success: true }`

---

## Step 2 — Producer Statement PDF

### `lib/pdf-generator/producer-statement.tsx`

Use `@react-pdf/renderer`:

```typescript
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer';

const styles = StyleSheet.create({
  page: { padding: 40, fontFamily: 'Helvetica', fontSize: 10, color: '#1a1a1a' },
  header: { marginBottom: 24 },
  agencyName: { fontSize: 18, fontWeight: 'bold', marginBottom: 4 },
  subtitle: { fontSize: 10, color: '#666' },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 12, fontWeight: 'bold', marginBottom: 8, paddingBottom: 4, borderBottom: '1px solid #e0e0e0' },
  table: { width: '100%' },
  tableHeader: { flexDirection: 'row', backgroundColor: '#f5f5f5', padding: '6 4' },
  tableRow: { flexDirection: 'row', padding: '5 4', borderBottom: '0.5px solid #eee' },
  col1: { width: '12%' },
  col2: { width: '18%' },
  col3: { width: '18%' },
  col4: { width: '15%' },
  col5: { width: '15%' },
  col6: { width: '12%' },
  col7: { width: '10%' },
  totalRow: { flexDirection: 'row', padding: '6 4', backgroundColor: '#f9f9f9', fontWeight: 'bold' },
  footer: { marginTop: 30, textAlign: 'center', fontSize: 8, color: '#999' }
});

interface ProducerStatementData {
  agencyName: string;
  producerName: string;
  producerNpn?: string;
  period: string;
  generatedDate: string;
  transactions: {
    date: string;
    policyNumber: string;
    insuredName: string;
    carrier: string;
    productType: string;
    agencyCommission: number;
    splitPercent: number | null;
    producerAmount: number;
  }[];
  totals: { agencyCommission: number; producerAmount: number };
}

export function ProducerStatementPDF({ data }: { data: ProducerStatementData }) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.agencyName}>{data.agencyName}</Text>
          <Text style={styles.subtitle}>Producer Commission Statement — {data.period}</Text>
          <Text style={styles.subtitle}>Generated: {data.generatedDate}</Text>
        </View>

        {/* Producer Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Producer</Text>
          <Text>{data.producerName}</Text>
          {data.producerNpn && <Text>NPN: {data.producerNpn}</Text>}
        </View>

        {/* Transaction Table */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Commission Detail</Text>
          <View style={styles.table}>
            <View style={styles.tableHeader}>
              <Text style={styles.col1}>Date</Text>
              <Text style={styles.col2}>Policy #</Text>
              <Text style={styles.col3}>Insured</Text>
              <Text style={styles.col4}>Carrier</Text>
              <Text style={styles.col5}>Product</Text>
              <Text style={styles.col6}>Agency Comm.</Text>
              <Text style={styles.col7}>Your Share</Text>
            </View>
            {data.transactions.map((tx, i) => (
              <View key={i} style={styles.tableRow}>
                <Text style={styles.col1}>{tx.date}</Text>
                <Text style={styles.col2}>{tx.policyNumber}</Text>
                <Text style={styles.col3}>{tx.insuredName}</Text>
                <Text style={styles.col4}>{tx.carrier}</Text>
                <Text style={styles.col5}>{tx.productType}</Text>
                <Text style={styles.col6}>${tx.agencyCommission.toFixed(2)}</Text>
                <Text style={styles.col7}>${tx.producerAmount.toFixed(2)}</Text>
              </View>
            ))}
            {/* Totals Row */}
            <View style={styles.totalRow}>
              <Text style={{ width: '72%' }}>TOTAL</Text>
              <Text style={styles.col6}>${data.totals.agencyCommission.toFixed(2)}</Text>
              <Text style={styles.col7}>${data.totals.producerAmount.toFixed(2)}</Text>
            </View>
          </View>
        </View>

        <Text style={styles.footer}>Generated by CommTrack Pro</Text>
      </Page>
    </Document>
  );
}
```

In the statement API route:
```typescript
import { renderToBuffer } from '@react-pdf/renderer';
import { ProducerStatementPDF } from '@/lib/pdf-generator/producer-statement';
import React from 'react';

const buffer = await renderToBuffer(
  React.createElement(ProducerStatementPDF, { data: statementData })
);
// Return as download or attach to email
```

---

## Step 3 — Producers UI

### `app/(dashboard)/producers/page.tsx`

Table of all producers.

**Columns:** Name | NPN | Email | Active Policies | This Month ($) | YTD ($) | Portal Access | Actions

**Actions per row:**
- Edit → `/producers/[id]`
- "Generate Statement" button → opens a period picker modal, then calls the statement API

"Add Producer" button → `/producers/new`

**Empty state:** "No producers yet. Add a producer to start splitting commissions."

Plan limit notice: if at the producer limit for the current plan, show an orange banner: "You've reached your producer limit. Upgrade to add more."

### `app/(dashboard)/producers/new/page.tsx`

Simple form:
- Name (required)
- Email (optional — required if "Create portal access" is toggled on)
- NPN (optional)
- Phone (optional)
- Create portal access toggle (if on: will send invite email in Phase 6)
- Submit → POST `/api/producers`

### `app/(dashboard)/producers/[producerId]/page.tsx`

Two-column layout:

**Left column — Producer Info + Split Rules:**

Producer info section (editable):
- Name, email, NPN, phone
- Active/Inactive toggle
- "Delete Producer" (soft delete, with ConfirmDialog)

Split Rules section:
Table: Carrier | Policy | Split Type | Split Value | Priority | Delete

"+ Add Split Rule" button: opens an inline form or small modal:
- Carrier (optional dropdown — leave blank for "All Carriers")
- Policy (optional dropdown — filtered to selected carrier's policies — leave blank for "All Policies")
- Split Type (select: Percentage / Flat)
- Split Value (number)
- Priority (number, default 0)
- Save button

Validation: if type = PERCENTAGE, value must be 0–100.

Specificity diagram (help text): "More specific rules take priority: Policy-level > Carrier-level > Global. Higher priority number wins ties."

**Right column — Commission Summary:**

Period selector (month/year picker, defaults to current month).

Table for selected period:
- Date | Policy # | Insured | Carrier | Agency Comm. | Split | Producer Amount

Total row.

"Download Statement PDF" button → calls `GET /api/producers/[id]/statement?period=...` and opens PDF download
"Email Statement" button → calls `POST /api/producers/[id]/statement/send`

### `components/producers/ProducerForm.tsx`

Reusable form for new/edit producer.

### `components/producers/SplitRuleBuilder.tsx`

The split rules table + add form. Props:
```typescript
interface SplitRuleBuilderProps {
  producerId: string;
  agencyId: string;
  rules: SplitRule[];
  onRuleAdded: () => void;
  onRuleDeleted: () => void;
}
```

### `components/producers/ProducerStatement.tsx`

The commission summary panel on the right side of the producer page.

---

## Step 4 — Reports API

### `app/api/reports/route.ts`

**GET /api/reports**
Query params:
- `type` (required) — one of the report types below
- `startDate`, `endDate` — ISO date range
- `carrierId` — optional filter for most reports
- `producerId` — optional filter for commission-by-producer

**Report types:**

**`commission-by-carrier`**
Group transactions by carrier, sum agencyCommission, for the date range.
```typescript
data: { carrierId, carrierName, totalCommission, transactionCount, topProductType }[]
totals: { totalCommission, totalTransactions }
```

**`commission-by-producer`**
Group transactions by producer, sum producerAmount.
```typescript
data: { producerId, producerName, totalProducerAmount, policyCount, topCarrier }[]
totals: { totalProducerAmount }
```

**`commission-by-policy-type`**
Group transactions by productType, sum agencyCommission.
```typescript
data: { productType, totalCommission, policyCount, avgCommission }[]
```

**`chargeback-summary`**
All CHARGEBACK transactions, grouped by carrier.
```typescript
data: { carrierId, carrierName, chargebackCount, totalChargebackAmount }[]
totals: { totalChargebackAmount }
```

**`year-over-year`**
Monthly commission totals for current year vs previous year.
```typescript
data: {
  month: string,       // "Jan", "Feb", etc.
  currentYear: number,
  previousYear: number
}[]
totals: { currentYearTotal, previousYearTotal, percentChange }
```

**`missing-payments-summary`**
All missing payments grouped by carrier.
```typescript
data: { carrierId, carrierName, openCount, openVariance, investigatingCount, resolvedCount }[]
totals: { totalOpenVariance, totalOpenCount }
```

All report responses:
```typescript
{
  reportType: string,
  generatedAt: string,
  period: { start: string, end: string },
  data: Record<string, unknown>[],
  totals: Record<string, number>
}
```

---

## Step 5 — Reports UI

### `app/(dashboard)/reports/page.tsx`

Two-panel layout:

**Left sidebar (report selector):**
Vertical list of report types with icons:
- 📊 Commission by Carrier
- 👤 Commission by Producer
- 🏥 Commission by Policy Type
- ⚠️ Chargeback Summary
- 📅 Year over Year
- ❓ Missing Payments Summary

Clicking one selects it and highlights it.

**Main panel (report view):**

Configuration section at the top:
- Date range selector (start/end date pickers)
- Report-specific filters (carrier dropdown for most, producer dropdown for producer report)
- "Run Report" button

Results section (shown after "Run Report"):

1. **Summary stat cards** (3–4 cards at the top)
   - E.g. for commission-by-carrier: "Total Carriers: X | Total Commission: $X | Avg per Carrier: $X"

2. **Chart** (Recharts)
   - Bar chart for: commission-by-carrier, commission-by-producer, commission-by-policy-type, chargeback-summary
   - Line chart for: year-over-year (two lines: current year vs previous year)
   - Missing payments: horizontal bar chart sorted by open variance

3. **Data table** (same DataTable component from Phase 2)
   - Columns vary by report type

4. **Export bar:**
   - "Export CSV" button
   - "Export PDF" button (uses browser print — add a `@media print` stylesheet)

### `components/reports/ReportView.tsx`

Encapsulates the configuration panel + results display. Props:
```typescript
interface ReportViewProps {
  reportType: string;
  carriers: CarrierWithSchedules[];
  producers: Producer[];
}
```

---

## Step 6 — Hooks

### `hooks/useDashboard.ts` (update to include missing payment count for sidebar badge)

The sidebar "Missing Payments" nav item needs a red badge count. Add this to the Zustand store or a global TanStack Query that fetches the open count on app load.

### How to pass the badge count to the sidebar:

Option A: Fetch in the dashboard layout server component and pass as a prop to `<Sidebar>`.
Option B: Create a dedicated lightweight `GET /api/missing-payments/count` endpoint that returns `{ openCount: number }` and fetch it client-side in the Sidebar.

Implement Option B — it keeps the layout fast and the count stays fresh.

```typescript
// In Sidebar.tsx
const { data } = useQuery({
  queryKey: ['missing-count'],
  queryFn: () => fetch('/api/missing-payments/count').then(r => r.json()),
  refetchInterval: 60 * 1000  // refresh every minute
});
const openCount = data?.openCount ?? 0;
```

---

## Phase 5 Done Checklist

- [ ] Can add a producer with a name and optional email
- [ ] Producer limit enforced (SOLO plan shows upgrade banner, cannot add producers)
- [ ] Can add split rules to a producer — percentage and flat both work
- [ ] More specific split rules (policy-level) override less specific ones (carrier-level) correctly
- [ ] Producer commission summary shows correct amounts for the selected period
- [ ] Producer statement PDF downloads successfully and shows all transactions
- [ ] All 6 report types return correct data
- [ ] Commission-by-carrier report groups and sums correctly
- [ ] Year-over-year report shows both lines on the chart
- [ ] Reports can be exported as CSV
- [ ] Sidebar shows red badge with open missing payment count
- [ ] Badge count updates when missing payments are resolved
