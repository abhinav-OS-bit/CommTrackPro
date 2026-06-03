# CommTrack Pro — Phase 3: Statement Upload & AI Parsing
> **Always read `00_CommTrackPro_ProjectOverview.md` alongside this file.**
> Phases 1 and 2 must be complete. Carriers and policies must exist for matching to work.

---

## Phase 3 Deliverables

By the end of this phase:
- File parsers for PDF, Excel, and CSV
- OpenAI-powered statement parser
- Statement upload API (async file processing with polling)
- Supabase Storage integration for file upload
- Statement upload UI: drag-and-drop → AI processing → review table → confirm
- Statement list page
- Statement confirmation creates CommissionTransaction records

---

## Step 1 — File Parsers

### `lib/parsers/pdf.ts`
```typescript
import pdfParse from 'pdf-parse';

export async function extractTextFromPDF(buffer: Buffer): Promise<string> {
  const data = await pdfParse(buffer);
  return data.text;
}
```

### `lib/parsers/excel.ts`
```typescript
import * as XLSX from 'xlsx';

export function extractTextFromExcel(buffer: Buffer): string {
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  let text = '';
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const csv = XLSX.utils.sheet_to_csv(sheet);
    text += `Sheet: ${sheetName}\n${csv}\n\n`;
  }
  return text;
}
```

### `lib/parsers/csv.ts`
```typescript
export function extractTextFromCSV(buffer: Buffer): string {
  return buffer.toString('utf-8');
}
```

---

## Step 2 — OpenAI Statement Parser

### `lib/openai/parser.ts`

This is the core differentiator. Implement exactly as described.

```typescript
import OpenAI from 'openai';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface ParsedStatementRow {
  rowIndex: number;
  policyNumber: string | null;
  insuredName: string | null;
  productType: string | null;
  premium: number | null;
  commissionAmount: number | null;
  paymentType: 'NEW_BUSINESS' | 'RENEWAL' | 'BONUS' | 'OVERRIDE' | 'CHARGEBACK' | 'ADJUSTMENT' | null;
  effectiveDate: string | null;   // YYYY-MM-DD
  confidenceScore: number;        // 0.0 to 1.0
}

export interface ParsedStatement {
  carrierName: string | null;
  statementPeriod: string | null;   // YYYY-MM
  totalAmount: number | null;
  rows: ParsedStatementRow[];
}

export async function parseStatementWithAI(
  textContent: string,
  fileType: string,
  carrierHint?: string
): Promise<ParsedStatement> {

  const systemPrompt = `You are an expert insurance commission statement parser.
Your job is to extract structured data from insurance carrier commission statements.
These statements come in many different formats — PDFs, Excel exports, CSV files.

You must extract:
1. The carrier/insurance company name
2. The statement period (month and year)
3. Every row of commission data

For each row, extract:
- Policy number (the unique ID for the insurance policy)
- Insured name (the policyholder's name)
- Product type (the type of insurance, e.g. "HMO", "PPO", "Term Life", "Medicare Advantage Plan C")
- Premium amount (the insurance premium, in dollars)
- Commission amount (the commission paid to the agent/agency, in dollars)
- Payment type: classify as one of: NEW_BUSINESS (new policy), RENEWAL (existing policy renewed), BONUS (bonus/incentive), OVERRIDE (override commission), CHARGEBACK (reversal/clawback), ADJUSTMENT (other adjustment)
- Effective date (the date the policy took effect, if present)

Assign a confidence score 0.0–1.0 for each row:
- 1.0: all fields clearly present and unambiguous
- 0.7–0.9: most fields present, minor uncertainty
- 0.4–0.6: significant uncertainty or missing fields
- below 0.4: very uncertain, needs manual review

Return ONLY valid JSON matching the schema. No explanation, no markdown, no code blocks.`;

  const userPrompt = `Parse this insurance commission statement.
${carrierHint ? `Hint: this statement is from carrier "${carrierHint}"` : ''}

Statement content:
---
${textContent.slice(0, 12000)}
---

Return JSON in exactly this format:
{
  "carrierName": string | null,
  "statementPeriod": "YYYY-MM" | null,
  "totalAmount": number | null,
  "rows": [
    {
      "rowIndex": 0,
      "policyNumber": string | null,
      "insuredName": string | null,
      "productType": string | null,
      "premium": number | null,
      "commissionAmount": number | null,
      "paymentType": "NEW_BUSINESS"|"RENEWAL"|"BONUS"|"OVERRIDE"|"CHARGEBACK"|"ADJUSTMENT"|null,
      "effectiveDate": "YYYY-MM-DD" | null,
      "confidenceScore": number
    }
  ]
}`;

  const response = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ],
    temperature: 0.1,
    response_format: { type: 'json_object' },
    max_tokens: 8000
  });

  const content = response.choices[0].message.content;
  if (!content) throw new Error('No response from AI parser');

  return JSON.parse(content) as ParsedStatement;
}
```

---

## Step 3 — Statement Upload API

### `app/api/statements/upload/route.ts`

This is the most important API endpoint. Handle it carefully.

Accept: `multipart/form-data`
Fields: `file` (File), `carrierId` (string, optional), `statementPeriod` (string YYYY-MM, optional)

**Processing steps (in exact order):**

```typescript
export async function POST(req: NextRequest) {
  // 1. Auth check (standard pattern from overview)
  
  // 2. Parse multipart form data
  const formData = await req.formData();
  const file = formData.get('file') as File;
  const carrierId = formData.get('carrierId') as string | null;
  const statementPeriod = formData.get('statementPeriod') as string | null;

  // 3. Validate file
  const allowedTypes = ['.pdf', '.xlsx', '.xls', '.csv', '.jpg', '.jpeg', '.png'];
  const fileExt = '.' + file.name.split('.').pop()?.toLowerCase();
  if (!allowedTypes.includes(fileExt)) {
    return NextResponse.json({ error: 'Invalid file type' }, { status: 400 });
  }
  if (file.size > 20 * 1024 * 1024) {  // 20MB
    return NextResponse.json({ error: 'File too large (max 20MB)' }, { status: 400 });
  }

  // 4. Create Statement record in DB with parseStatus: PENDING
  const statement = await prisma.statement.create({
    data: {
      agencyId,
      carrierId: carrierId || null,
      fileName: file.name,
      fileType: fileExt,
      fileSize: file.size,
      statementPeriod: statementPeriod || null,
      parseStatus: 'PENDING'
    }
  });

  // 5. Upload file to Supabase Storage
  const buffer = Buffer.from(await file.arrayBuffer());
  const storagePath = `${agencyId}/${statement.id}/${file.name}`;
  const supabase = createClient(); // use service role client for storage
  const { error: uploadError } = await supabase.storage
    .from('statements')
    .upload(storagePath, buffer, { contentType: file.type, upsert: false });

  if (uploadError) {
    await prisma.statement.update({ where: { id: statement.id }, data: { parseStatus: 'FAILED', parseError: uploadError.message } });
    return NextResponse.json({ error: 'File upload failed' }, { status: 500 });
  }

  await prisma.statement.update({ where: { id: statement.id }, data: { storagePath } });

  // 6. Return immediately — do NOT make client wait for AI parsing
  // Trigger async processing
  setImmediate(() => processStatementAsync(statement.id, buffer, fileExt, carrierId, agencyId));

  return NextResponse.json({ statementId: statement.id, status: 'processing' });
}

async function processStatementAsync(
  statementId: string,
  buffer: Buffer,
  fileExt: string,
  carrierId: string | null,
  agencyId: string
) {
  try {
    await prisma.statement.update({ where: { id: statementId }, data: { parseStatus: 'PROCESSING' } });

    // Extract text based on file type
    let textContent: string;
    if (fileExt === '.pdf') {
      textContent = await extractTextFromPDF(buffer);
    } else if (['.xlsx', '.xls'].includes(fileExt)) {
      textContent = extractTextFromExcel(buffer);
    } else if (fileExt === '.csv') {
      textContent = extractTextFromCSV(buffer);
    } else {
      // For images: use a placeholder (image OCR would require additional setup)
      textContent = 'Image file — manual review required';
    }

    // Get carrier name hint if carrierId provided
    let carrierHint: string | undefined;
    if (carrierId) {
      const carrier = await prisma.carrier.findUnique({ where: { id: carrierId } });
      carrierHint = carrier?.name;
    }

    // Parse with AI
    const parsed = await parseStatementWithAI(textContent, fileExt, carrierHint);

    // Create StatementRow records
    const rowsData = parsed.rows.map(row => ({
      statementId,
      rowIndex: row.rowIndex,
      parsedPolicyNumber: row.policyNumber,
      parsedInsuredName: row.insuredName,
      parsedProductType: row.productType,
      parsedPremium: row.premium !== null ? row.premium : null,
      parsedCommission: row.commissionAmount !== null ? row.commissionAmount : null,
      parsedPaymentType: row.paymentType,
      parsedEffectiveDate: row.effectiveDate ? new Date(row.effectiveDate) : null,
      confidenceScore: row.confidenceScore,
      reviewStatus: 'PENDING' as const
    }));

    await prisma.statementRow.createMany({ data: rowsData });

    // Auto-match policy numbers to existing policies
    const rows = await prisma.statementRow.findMany({ where: { statementId } });
    const policies = await prisma.policy.findMany({
      where: { agencyId, carrierId: carrierId || undefined }
    });
    const policyMap = new Map(policies.map(p => [p.policyNumber.toLowerCase(), p.id]));

    for (const row of rows) {
      if (row.parsedPolicyNumber) {
        const matchId = policyMap.get(row.parsedPolicyNumber.toLowerCase());
        if (matchId) {
          await prisma.statementRow.update({
            where: { id: row.id },
            data: { matchedPolicyId: matchId }
          });
        }
      }
    }

    // Update statement with results
    const totalAmount = parsed.totalAmount ?? parsed.rows.reduce(
      (sum, r) => sum + (r.commissionAmount ?? 0), 0
    );

    await prisma.statement.update({
      where: { id: statementId },
      data: {
        parseStatus: 'NEEDS_REVIEW',
        totalRows: parsed.rows.length,
        totalAmount,
        // If carrier was detected from AI and not set yet, try to match
        carrierId: carrierId || null
      }
    });

  } catch (err) {
    console.error('Statement processing error:', err);
    await prisma.statement.update({
      where: { id: statementId },
      data: {
        parseStatus: 'FAILED',
        parseError: err instanceof Error ? err.message : 'Unknown error'
      }
    });
  }
}
```

---

## Step 4 — Statement Read & Confirm APIs

### `app/api/statements/route.ts`

**GET /api/statements**
- Query params: `carrierId`, `period` (YYYY-MM), `status` (ParseStatus), `page`, `pageSize`
- Returns paginated list of statements with carrier name and row counts
- Order: newest first

### `app/api/statements/[statementId]/route.ts`

**GET /api/statements/[statementId]**
- Returns `Statement` with all `StatementRow` records included, ordered by `rowIndex`
- Include carrier name if carrier linked

### `app/api/statements/[statementId]/rows/route.ts`

**GET /api/statements/[statementId]/rows**
- Query param: `reviewStatus` filter
- Returns all rows for this statement, with `matchedPolicy` name if matched

**PATCH /api/statements/[statementId]/rows/[rowId]**
- Body: partial row fields (policy number, insured name, amounts, matchedPolicyId, reviewStatus)
- If any financial field changes, set `reviewStatus = CORRECTED`
- Returns updated row

### `app/api/statements/[statementId]/confirm/route.ts`

**POST /api/statements/[statementId]/confirm**

This is the critical endpoint that converts reviewed rows into permanent commission records.

```typescript
export async function POST(req: NextRequest, { params }: { params: { statementId: string } }) {
  // Auth check...

  const statement = await prisma.statement.findFirst({
    where: { id: params.statementId, agencyId }
  });

  if (!statement) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (statement.parseStatus === 'CONFIRMED') {
    return NextResponse.json({ error: 'Statement already confirmed' }, { status: 409 });
  }

  const rows = await prisma.statementRow.findMany({
    where: { statementId: params.statementId, reviewStatus: { not: 'SKIPPED' } }
  });

  let transactionsCreated = 0;
  let totalAmount = 0;

  for (const row of rows) {
    // Calculate producer split (will be enhanced in Phase 4)
    const producerAmount = 0;
    const agencyNet = Number(row.parsedCommission ?? 0);

    const transaction = await prisma.commissionTransaction.create({
      data: {
        agencyId,
        carrierId: statement.carrierId!,
        policyId: row.matchedPolicyId || null,
        statementId: statement.id,
        transactionDate: new Date(),
        statementPeriod: statement.statementPeriod ?? format(new Date(), 'yyyy-MM'),
        paymentType: row.parsedPaymentType ?? 'RENEWAL',
        policyNumber: row.parsedPolicyNumber ?? '',
        insuredName: row.parsedInsuredName ?? '',
        productType: row.parsedProductType ?? '',
        premium: row.parsedPremium ?? 0,
        agencyCommission: row.parsedCommission ?? 0,
        producerAmount,
        agencyNet,
        isReconciled: false
      }
    });

    // Link row to transaction
    await prisma.statementRow.update({
      where: { id: row.id },
      data: { reviewStatus: 'CONFIRMED', transactionId: transaction.id }
    });

    transactionsCreated++;
    totalAmount += Number(row.parsedCommission ?? 0);
  }

  // Mark statement as confirmed (irreversible)
  await prisma.statement.update({
    where: { id: params.statementId },
    data: {
      parseStatus: 'CONFIRMED',
      confirmedRows: transactionsCreated,
      skippedRows: rows.length - transactionsCreated
    }
  });

  // TODO Phase 4: Trigger reconciliation engine here
  // await runReconciliation(agencyId, statement.carrierId!, statement.statementPeriod!);

  return NextResponse.json({
    transactionsCreated,
    totalAmount,
    missingPaymentsFound: 0  // Phase 4 will populate this
  });
}
```

---

## Step 5 — Statements UI

### `app/(dashboard)/statements/upload/page.tsx`

This page has **three states** managed by React state.

**State 1 — Upload (initial state)**

Large, centered dropzone:
- Dashed border, rounded corners
- Cloud upload icon (large, 64px)
- Primary text: "Drop your carrier statement here"
- Secondary text: "or click to browse"
- Accepted formats: "PDF, Excel (.xlsx), CSV, or image files · Max 20MB"

Below the dropzone:
- Carrier selector (optional — dropdown of non-archived carriers)
- Statement Period (optional — month/year picker: "March 2024" style)

"Upload & Parse" button (disabled until file is selected).

When file is dragged over: border turns solid blue, background turns light blue.

On file selected: show file name + size in the dropzone. Enable the upload button.

On upload click: POST to `/api/statements/upload` with multipart form. Transition to State 2.

**State 2 — Processing**

Show an animated progress screen while polling `GET /api/statements/[id]` every 2 seconds.

Visual:
- Centered spinner/pulse animation
- Title: "AI is reading your statement..."
- Subtitle: "This usually takes 15–30 seconds"

Step checklist (check off as status progresses):
```
✓ File uploaded securely
⟳ Parsing document with AI...   ← animated when active
○ Matching to your policies...
○ Checking for missing payments...
```

When `parseStatus === 'NEEDS_REVIEW'`: transition to State 3.
When `parseStatus === 'FAILED'`: show error message with "Try again" button.

**State 3 — Review**

Heading: "Review Parsed Statement" with summary: "X rows parsed · Total: $X,XXX"

Sub-summary badges: "X rows match your policies" (green) · "X need review" (yellow) · "X low confidence" (red)

**Review Table:**

Columns:
- `#` (row index)
- Policy Number (editable text input)
- Insured Name (editable text input)
- Product Type (editable text)
- Premium (editable number, `$` prefix)
- Commission (editable number, `$` prefix)
- Payment Type (editable select)
- Confidence (colored pill: green ≥85%, yellow 60–84%, red <60%)
- Match (linked policy name in blue if matched, "No match" in orange if not)
- Skip (checkbox — checking this marks the row as SKIPPED)

Editing any cell in a row:
- Calls `PATCH /api/statements/[id]/rows/[rowId]` on blur/change
- Shows a small save indicator

"Match Unmatched Policies" button: opens a modal where user can manually search and link unmatched rows to existing policies.

Below table:
- "Skip All Low Confidence" quick action button
- "Confirm Statement" button (large, prominent, green) — disabled if any required field is empty on non-skipped rows
- Confirmation dialog: "This will create X commission transactions. Statement confirmation cannot be undone. Continue?"

On confirm success: redirect to `/ledger` with toast: "Statement confirmed. X transactions created."

### `app/(dashboard)/statements/page.tsx`

List of all uploaded statements.

**Filter bar:**
- Carrier filter
- Status filter (PENDING / PROCESSING / NEEDS_REVIEW / CONFIRMED / FAILED)
- Period filter (YYYY-MM)

**Table columns:**
- Upload Date
- File Name
- Carrier
- Period
- Status (ParseStatus badge)
- Rows parsed
- Total Amount
- Actions: "Review" button (if NEEDS_REVIEW), "View" button (if CONFIRMED)

"Upload New Statement" button → `/statements/upload`

---

## Step 6 — Statement Components

### `components/statements/UploadDropzone.tsx`

Uses `react-dropzone`:

```typescript
interface UploadDropzoneProps {
  onFileSelected: (file: File) => void;
  isUploading: boolean;
  uploadProgress?: number;  // 0-100
  acceptedTypes?: string[];
}
```

Visual states: default → drag-over → file selected → uploading → error.

### `components/statements/ParseProgress.tsx`

```typescript
interface ParseProgressProps {
  statementId: string;
  onComplete: (statement: Statement) => void;
  onError: (message: string) => void;
}
```

Internally polls `GET /api/statements/[id]` every 2 seconds. Stops polling when status changes from PROCESSING. Calls `onComplete` or `onError` accordingly.

### `components/statements/ReviewTable.tsx`

The editable row-by-row review table. Props:
```typescript
interface ReviewTableProps {
  statementId: string;
  rows: StatementRow[];
  onRowUpdate: (rowId: string, data: Partial<StatementRow>) => void;
  onConfirm: () => void;
  isConfirming: boolean;
}
```

### `components/statements/StatementCard.tsx`

Used in the statements list page. Shows key info for a statement in a compact card format.

---

## Step 7 — Hooks

### `hooks/useStatements.ts`

```typescript
export function useStatements(filters?: StatementFilters) {
  return useQuery({
    queryKey: ['statements', filters],
    queryFn: () => fetch(`/api/statements?${new URLSearchParams(filters as any)}`).then(r => r.json())
  });
}

export function useStatement(statementId: string | null, options?: { refetchInterval?: number }) {
  return useQuery({
    queryKey: ['statement', statementId],
    queryFn: () => fetch(`/api/statements/${statementId}`).then(r => r.json()),
    enabled: !!statementId,
    refetchInterval: options?.refetchInterval
  });
}

export function useUploadStatement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (formData: FormData) =>
      fetch('/api/statements/upload', { method: 'POST', body: formData }).then(r => r.json()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['statements'] })
  });
}

export function useConfirmStatement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (statementId: string) =>
      fetch(`/api/statements/${statementId}/confirm`, { method: 'POST' }).then(r => r.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['statements'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
    }
  });
}
```

---

## Phase 3 Done Checklist

- [ ] Uploading a CSV file creates a Statement record and returns `statementId` immediately
- [ ] Statement status transitions: PENDING → PROCESSING → NEEDS_REVIEW (or FAILED)
- [ ] AI parses statement rows and creates StatementRow records in DB
- [ ] Policy numbers in the statement are auto-matched to existing policy records
- [ ] Review table shows all rows, color-coded by confidence score
- [ ] User can edit any row in the review table and changes are saved
- [ ] Skipping a row marks it as SKIPPED in the DB
- [ ] Confirming a statement creates CommissionTransaction records for all non-skipped rows
- [ ] Statement cannot be confirmed twice (returns 409)
- [ ] After confirmation, user is redirected to the ledger
- [ ] Statement list page shows all statements with correct status badges
- [ ] File larger than 20MB is rejected with an error message
- [ ] Invalid file type shows a clear error message
