# CommTrack Pro — Feature Specification
# For AI Analysis: Use this file to understand what the product must do, verify implementation completeness, and identify gaps.

---

## PRODUCT GOAL (Single Sentence)
Make it impossible for an independent insurance agent to lose money they've already earned — by automatically detecting missing, short, or incorrect commission payments across all their carriers every month.

## TARGET USER
Independent insurance agent (US) working with 10–30 carriers simultaneously, earning $8,000–$25,000/month in commissions, currently tracking everything manually in Excel or a legacy desktop tool.

---

## TIER 1 — CORE VALUE (Why agents pay. If these break, the product has no purpose.)

### F-01: Universal AI Statement Parser
- Accept any file format: PDF, Excel (.xlsx/.xls), CSV, scanned image (JPG/PNG)
- Automatically extract: policy number, insured name, product type, premium, commission amount, payment type, effective date
- No manual column mapping — AI detects format automatically
- Assign confidence score (0.0–1.0) per row
- Flag low-confidence rows (<0.70) for human review
- Auto-detect carrier name from parsed content if not pre-selected
- Auto-match parsed policy numbers to existing Policy records (by carrier + policy number)
- Processing must complete in under 60 seconds
- Return parse_status: PENDING → PROCESSING → NEEDS_REVIEW (or FAILED)
- Client polls for status every 2 seconds until NEEDS_REVIEW

### F-02: Missing Commission Detector (Reconciliation Engine)
- Run automatically after every statement is confirmed
- Also run for the prior 2 months when a new statement is confirmed
- For every ACTIVE policy belonging to the carrier: calculate expected commission vs actual received
- Expected = (annualPremium / 12) × (commissionRate / 100) for PERCENTAGE schedules
- Expected = flat rateValue for FLAT schedules
- Match commission schedule by product type + policy year (year 1 if <12 months old, year 2 if 12+ months)
- Flag variance > $1.00 as a missing payment (avoids floating-point noise)
- Classify reason: NO_PAYMENT_RECEIVED (actual = $0) or UNDERPAYMENT (actual > $0 but < expected)
- Do NOT flag policies with no commission schedule configured
- Do NOT count CHARGEBACK transactions toward actual received amount
- Auto-resolve OPEN missing payments when a subsequent statement fills the gap
- Performance: bulk load all data before loop — never query database inside a for loop

### F-03: Statement Coverage Indicator
- Show per period: how many of the agency's active carriers have at least one CONFIRMED statement
- Display: "X of Y carriers checked this period"
- Warn user when coverage < 100% — they may be missing data
- Link directly to upload page for unchecked carriers
- This appears on the dashboard and the missing payments page

### F-04: One-Click Dispute Export
- For any OPEN or INVESTIGATING missing payment, generate a complete dispute package
- Include: agency name + NPN, carrier name + contact info, policy number, insured name, product type, effective date, annual premium, commission schedule (rate type + value), period, expected amount, actual amount, variance amount, full payment history for that policy
- Output as printable/downloadable formatted page
- No manual writing required — 100% auto-generated from existing data

---

## TIER 2 — STRONG DIFFERENTIATORS (Why agents stay. Competitors have weaker versions.)

### F-05: Commission Schedule Builder
- Per carrier: define rate rules by product type + policy year
- Policy year: 1 (new business, <12 months) or 2 (renewal, 12+ months)
- Rate types: PERCENTAGE (commission = premium × rate/100) or FLAT (fixed dollar per policy)
- Multiple product types per carrier (e.g. HMO Year1 = 5%, HMO Year2 = 3%, PPO Year1 = 7%)
- Schedules are used by the reconciliation engine to calculate expected commissions
- Without a schedule, no missing payment detection runs for that carrier+product combination

### F-06: Transaction Ledger
- Central record of every confirmed commission payment across all carriers
- Each transaction links to: carrier, policy, statement, producer, period
- Filterable by: carrier, producer, payment type, date range, statement period, search (policy # or insured name)
- Sortable by any column
- All financial fields are IMMUTABLE after creation — only notes and producerId can be edited
- Export to CSV and Excel
- Shows per-row: agency commission, producer split amount, agency net

### F-07: Producer Commission Splits
- Define split rules per producer at 3 levels (most specific wins): policy-level > carrier-level > global
- Split types: PERCENTAGE (producer gets X% of agency commission) or FLAT (producer gets $X per transaction)
- Priority field: higher number wins among same-specificity rules
- Applied automatically when statement is confirmed
- Calculates: producerAmount = agencyCommission × splitValue/100 (or flat)
- agencyNet = agencyCommission - producerAmount
- Cap: producerAmount cannot exceed agencyCommission

### F-08: Producer Statement Portal
- Each producer has own login (PRODUCER role)
- Sees only their own transactions and commission amounts
- Per-period statement view: date | policy # | insured | carrier | agency commission | split % | producer amount | total
- Agency admin can generate and email PDF statement in one click
- PDF includes: agency header, producer name, period, itemized table, totals

### F-09: 90-Day Income Forecast
- Based on: active policies, their renewal dates, historical payment patterns per carrier
- Projects expected commission income for next 3 months, broken down by month
- Shown as chart on dashboard
- Helps agents plan cash flow

### F-10: Renewal Alert System
- Automatically detect policies renewing within 7, 14, 30 days
- Show on dashboard: "X policies renewing in next 30 days"
- Send email notification: 7 days before renewal date
- Links to policy record

---

## TIER 3 — TABLE STAKES (Expected by every user. Absence = deal-breaker.)

### F-11: Carrier Management
- CRUD: create, read, update, archive carriers
- Fields: name, NAIC code, lines of business (multi-select), payment frequency, contact name/email/phone, portal URL, notes
- Lines of business: HEALTH, LIFE, PROPERTY, CASUALTY, ANNUITY, DISABILITY, DENTAL, VISION, MEDICARE_ADVANTAGE, MEDICARE_SUPPLEMENT, PART_D, SMALL_GROUP, LARGE_GROUP, OTHER
- Soft archive only (never hard delete if transactions exist)
- Archived carriers still appear in historical reports

### F-12: Policy Database
- CRUD: create, read, update, soft-delete (status = TERMED)
- Fields: carrier, policy number, insured name, DOB, product type, effective date, renewal date, annual premium, status, producer, notes
- Unique constraint: (agencyId, carrierId, policyNumber)
- Status values: ACTIVE, LAPSED, CANCELLED, PENDING_RENEWAL, TERMED
- Searchable by: policy number, insured name
- Filterable by: carrier, producer, status, renewing in X days

### F-13: Standard Reports (6 types)
- Commission by Carrier: sum agencyCommission grouped by carrier for date range
- Commission by Producer: sum producerAmount grouped by producer
- Commission by Product Type: sum agencyCommission grouped by productType
- Chargeback Summary: all CHARGEBACK transactions grouped by carrier, sum amounts
- Year over Year: monthly totals for current year vs prior year side by side
- Missing Payments Summary: open missing payments grouped by carrier, sum variance

### F-14: Data Export
- All ledger views: export CSV and Excel
- All reports: export CSV and Excel
- Maximum 10,000 rows per export
- Filename format: commissions-YYYY-MM-DD.csv / .xlsx

### F-15: Role-Based Access Control
- Roles: ADMIN (full access), PRODUCER (own commissions only), VIEWER (read-only all data)
- Enforced at API level — not just UI
- PRODUCER role: can only read their own commission_transactions and producer record
- ADMIN can invite, remove, and change roles of team members

### F-16: Multi-User Agency Support
- Plan limits enforced: SOLO = 1 user, AGENCY = 5, AGENCY_PRO = 15
- Admin invites by email → invite sent via Resend → user sets password
- All users see same agency data (filtered by role)

---

## TIER 4 — POLISH & TRUST (Reduce churn. Build confidence.)

### F-17: Onboarding Checklist
- 4 steps: Add carrier → Add commission schedule → Upload statement → Confirm statement
- Shown to new users until all 4 completed
- Each step links to the relevant page
- Disappears permanently after all steps done
- onboardingCompleted flag set to true on agency record

### F-18: Parse Confidence UI
- Green dot: confidence ≥ 0.85
- Yellow dot: confidence 0.60–0.84
- Red dot with warning icon: confidence < 0.60
- Low-confidence rows appear highlighted in the review table
- Summary: "X rows need review" shown above the table

### F-19: Inline Row Correction
- During statement review, every parsed cell is editable (click to edit)
- Fields: policy number, insured name, product type, premium, commission, payment type
- Corrections saved immediately to statementRow record
- reviewStatus changes to CORRECTED when user edits a row
- User can mark row as SKIPPED (excluded from confirmation)

### F-20: Secure File Storage
- All uploaded statement files stored in private Supabase Storage bucket
- Path: {agencyId}/{statementId}/{filename}
- Signed download URLs, valid 1 hour
- No cross-agency file access (RLS enforced)
- Original file always downloadable from statement record

### F-21: 14-Day Free Trial
- No credit card required at signup
- Full feature access during trial
- Trial end date stored on agency record
- After trial: prompt to upgrade, restrict new carrier/producer creation

### F-22: Transactional Emails (via Resend)
- Welcome email on signup
- Statement parsed notification (when NEEDS_REVIEW) — includes row count and flagged count
- Renewal reminder — 7 days before renewal date, lists all policies renewing
- Producer statement delivery — attach PDF, send to producer email
- Invoice payment failed — sent when Stripe webhook fires
- Weekly commission summary (optional, toggled in settings)
- Missing payment detected (optional, toggled in settings)

### F-23: Notification Preferences
- Stored on User record as JSON (notificationPrefs field)
- Keys: statement_parsed, weekly_summary, missing_payment_found, renewal_reminder, payment_failed
- Toggle on/off in Settings → Notifications tab
- Default: all ON

---

## TIER 5 — BUSINESS INFRASTRUCTURE (Required to operate as a business.)

### F-24: Stripe Subscription Billing
- Plans: SOLO $149/mo, AGENCY $299/mo, AGENCY_PRO $399/mo
- Checkout: create Stripe checkout session, redirect to Stripe-hosted page
- Success: webhook updates agency planTier + stripeCustomerId + stripeSubId
- Billing portal: Stripe-hosted portal for plan changes and invoice history
- Webhook events handled: checkout.session.completed, invoice.paid, invoice.payment_failed, customer.subscription.updated, customer.subscription.deleted
- Plan limits enforced on all creation endpoints (carriers, producers, users)

### F-25: Plan Limit Enforcement
- On every POST to /api/carriers, /api/producers, /api/users: count existing records
- If count >= plan limit: return HTTP 403 with { error: 'Plan limit reached', upgradeUrl: '/settings/billing' }
- Limits: TRIAL (5 carriers, 1 producer, 1 user), SOLO (20, 0, 1), AGENCY (50, 5, 5), AGENCY_PRO (unlimited)

### F-26: Settings Management
- Profile tab: edit agency name, NPN, phone, address
- Team tab: invite members, change roles, remove members
- Billing tab: show current plan, upgrade/downgrade options, link to Stripe portal
- Notifications tab: toggle email notification preferences

---

## TIER 6 — FUTURE FEATURES (Post $5K MRR. Validate demand before building.)

### F-27: Carrier Portal Auto-Pull
- Automatically download statements from carrier portals on a schedule
- Start with top 10 carriers by market share
- Eliminates the manual upload step entirely
- Largest possible competitive moat

### F-28: Bank Statement Matching
- Connect bank account via Plaid API
- Auto-match ACH deposits to carrier statement amounts
- Closes the reconciliation loop — confirms money actually arrived in bank

### F-29: Bonus & Incentive Tracker
- Track carrier bonus programs and production thresholds
- Show: "X more policies needed to hit Carrier Y's bonus tier"
- High engagement, high retention feature

### F-30: QuickBooks / Xero Integration
- Push confirmed transactions to accounting software
- Eliminates double-entry for bookkeepers

### F-31: API Access
- REST API for agencies to pull/push commission data
- Requires Enterprise plan
- Authentication via API keys

---

## MISSING PAYMENT STATUS FLOW (Enforce exactly)
OPEN → INVESTIGATING → DISPUTED_WITH_CARRIER → RESOLVED_PAID
OPEN → INVESTIGATING → DISPUTED_WITH_CARRIER → RESOLVED_WAIVED
OPEN → FALSE_POSITIVE
Any status → OPEN (reopen)
Any other transition → return HTTP 400

---

## PERFORMANCE REQUIREMENTS
- Dashboard load: < 1 second (all queries parallel via Promise.all)
- Statement parse: < 60 seconds end-to-end
- Reconciliation engine: bulk queries only — never query inside a for loop
- Statement confirm: preload all policies + split rules before loop, then bulk insert
- Async processing (AI parse): use waitUntil() from @vercel/functions — NOT setImmediate
- DB connections: use pgbouncer=true&connection_limit=1 in DATABASE_URL for Vercel
- Frontend: staleTime: 5 * 60 * 1000 on dashboard query, refetchOnWindowFocus: false

---

## SECURITY REQUIREMENTS
- Every API route: verify Supabase session, fetch dbUser by authId, use agencyId from dbUser
- Every DB query: filter by agencyId — no exceptions
- Financial fields on CommissionTransaction: immutable after creation
- Statement confirmation: irreversible (CONFIRMED cannot go back)
- Carrier deletion: soft-archive only if transactions exist
- File access: RLS on Supabase Storage, signed URLs only

---

## IMPLEMENTATION STATUS
| Feature | Tier | Status |
|---|---|---|
| F-01 AI Parser | 1 | Built — setImmediate bug needs fixing (use waitUntil) |
| F-02 Reconciliation Engine | 1 | Built — N+1 query bug needs fixing |
| F-03 Coverage Indicator | 1 | NOT BUILT |
| F-04 Dispute Export | 1 | Built |
| F-05 Schedule Builder | 2 | Built |
| F-06 Transaction Ledger | 2 | Built |
| F-07 Producer Splits | 2 | Built — N+1 query in confirm endpoint needs fixing |
| F-08 Producer Portal | 2 | Built |
| F-09 Income Forecast | 2 | NOT BUILT |
| F-10 Renewal Alerts | 2 | Partial — UI built, email not implemented |
| F-11 Carrier Management | 3 | Built |
| F-12 Policy Database | 3 | Built |
| F-13 Reports | 3 | Built |
| F-14 Data Export | 3 | Built |
| F-15 RBAC | 3 | Built |
| F-16 Multi-User | 3 | Built |
| F-17 Onboarding Checklist | 4 | Partial — steps built, onboardingCompleted flag not set |
| F-18 Confidence UI | 4 | Built |
| F-19 Inline Correction | 4 | Built |
| F-20 File Storage | 4 | Built |
| F-21 Free Trial | 4 | Built |
| F-22 Transactional Emails | 4 | Partial — welcome + statement parsed built, others missing |
| F-23 Notification Prefs | 4 | NOT BUILT — notificationPrefs field missing from schema |
| F-24 Stripe Billing | 5 | Partial — blocked |
| F-25 Plan Limits | 5 | Built |
| F-26 Settings | 5 | Partial — profile + team built, notifications missing |
| F-27–F-31 Future | 6 | NOT BUILT (intentional) |

---

## WHAT THE AI SHOULD VERIFY WHEN ANALYZING THE CODEBASE

1. Does every API route filter all DB queries by agencyId?
2. Does the reconciliation engine use bulk queries (no DB calls inside for loops)?
3. Does the statement upload route use waitUntil() instead of setImmediate()?
4. Does the confirm endpoint preload policies + split rules before the loop, then bulk insert?
5. Does the dashboard route use Promise.all() for all queries?
6. Are missing payment status transitions enforced (invalid transitions return 400)?
7. Does the User model have a notificationPrefs JSON field?
8. Is the onboardingCompleted flag set to true after all 4 steps complete?
9. Does the dashboard show the statement coverage indicator (F-03)?
10. Is the 90-day income forecast (F-09) implemented?
11. Does the renewal reminder email (F-22) send 7 days before renewal?
12. Does the weekly summary email (F-22) send if user has it toggled on?
13. Are financial fields on CommissionTransaction truly immutable (PATCH only allows notes + producerId)?
14. Does Stripe checkout + webhook handler correctly update planTier on the agency?
15. Are pgbouncer connection pooling params in the DATABASE_URL?
