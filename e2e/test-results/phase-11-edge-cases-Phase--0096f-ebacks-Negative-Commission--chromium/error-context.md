# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: phase-11-edge-cases.spec.ts >> Phase 11: Edge Cases & Stress Testing >> Test Chargebacks (Negative Commission)
- Location: tests/phase-11-edge-cases.spec.ts:20:7

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText('-$125.00')
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" with timeout 5000ms
  - waiting for getByText('-$125.00')

```

```yaml
- complementary:
  - text: CommiFlow
  - navigation:
    - link "Dashboard":
      - /url: /dashboard
    - link "Carriers":
      - /url: /carriers
    - link "Policies":
      - /url: /policies
    - link "Statements":
      - /url: /statements
    - link "Ledger":
      - /url: /ledger
    - link "Missing Payments 99+":
      - /url: /missing
    - link "Producers":
      - /url: /producers
    - link "Reports":
      - /url: /reports
    - link "Settings":
      - /url: /settings
    - button "Take a Tour"
- banner:
  - heading "Commission Ledger" [level=1]
  - button "Upcoming renewals"
  - button "PT Playwright Tester playwright_test_user@example.com"
- main:
  - heading "Commission Ledger" [level=1]
  - paragraph: Immutable record of all confirmed commission transactions
  - button "Export CSV"
  - button "Export Excel"
  - textbox "Search policy or insured…"
  - combobox: All Carriers
  - combobox: All Types
  - textbox:
    - /placeholder: Start date
  - text: to
  - textbox:
    - /placeholder: End date
  - table:
    - rowgroup:
      - row "Date Carrier Policy Number Insured Name Product Type Payment Type Premium Rate Agency Commission Producer Producer Amt Agency Net":
        - columnheader "Date":
          - button "Date"
        - columnheader "Carrier"
        - columnheader "Policy Number":
          - button "Policy Number"
        - columnheader "Insured Name":
          - button "Insured Name"
        - columnheader "Product Type"
        - columnheader "Payment Type"
        - columnheader "Premium":
          - button "Premium"
        - columnheader "Rate"
        - columnheader "Agency Commission":
          - button "Agency Commission"
        - columnheader "Producer"
        - columnheader "Producer Amt":
          - button "Producer Amt"
        - columnheader "Agency Net":
          - button "Agency Net"
        - columnheader
    - rowgroup:
      - row "Jun 5, 2026 UnitedHealthcare UHC-2024-0901 Lisa Anderson Health - Individual Chargeback $0.00 — $-125.00 — $0.00 $-125.00":
        - cell "Jun 5, 2026"
        - cell "UnitedHealthcare"
        - cell "UHC-2024-0901"
        - cell "Lisa Anderson"
        - cell "Health - Individual"
        - cell "Chargeback"
        - cell "$0.00"
        - cell "—"
        - cell "$-125.00"
        - cell "—"
        - cell "$0.00"
        - cell "$-125.00"
        - cell
      - row "Jun 5, 2026 Blue Cross Blue Shield of Texas BCBS-2026-1002 Mark Sanchez Health - Individual New Business $1,680.00 — $67.20 — $0.00 $67.20":
        - cell "Jun 5, 2026"
        - cell "Blue Cross Blue Shield of Texas"
        - cell "BCBS-2026-1002"
        - cell "Mark Sanchez"
        - cell "Health - Individual"
        - cell "New Business"
        - cell "$1,680.00"
        - cell "—"
        - cell "$67.20"
        - cell "—"
        - cell "$0.00"
        - cell "$67.20"
        - cell
      - row "Jun 5, 2026 Blue Cross Blue Shield of Texas BCBS-2026-1001 Janet Stewart Small Group New Business $10,500.00 — $525.00 — $0.00 $525.00":
        - cell "Jun 5, 2026"
        - cell "Blue Cross Blue Shield of Texas"
        - cell "BCBS-2026-1001"
        - cell "Janet Stewart"
        - cell "Small Group"
        - cell "New Business"
        - cell "$10,500.00"
        - cell "—"
        - cell "$525.00"
        - cell "—"
        - cell "$0.00"
        - cell "$525.00"
        - cell
      - row "Jun 5, 2026 Blue Cross Blue Shield of Texas BCBS-2025-9003 Paul Collins Health - Individual Renewal $1,140.00 — $22.80 — $0.00 $22.80":
        - cell "Jun 5, 2026"
        - cell "Blue Cross Blue Shield of Texas"
        - cell "BCBS-2025-9003"
        - cell "Paul Collins"
        - cell "Health - Individual"
        - cell "Renewal"
        - cell "$1,140.00"
        - cell "—"
        - cell "$22.80"
        - cell "—"
        - cell "$0.00"
        - cell "$22.80"
        - cell
      - row "Jun 5, 2026 Blue Cross Blue Shield of Texas BCBS-2025-9002 Carol Edwards Small Group Renewal $7,200.00 — $252.00 Sarah Chen $151.20 $100.80":
        - cell "Jun 5, 2026"
        - cell "Blue Cross Blue Shield of Texas"
        - cell "BCBS-2025-9002"
        - cell "Carol Edwards"
        - cell "Small Group"
        - cell "Renewal"
        - cell "$7,200.00"
        - cell "—"
        - cell "$252.00"
        - cell "Sarah Chen"
        - cell "$151.20"
        - cell "$100.80"
        - cell
      - row "Jun 5, 2026 Blue Cross Blue Shield of Texas BCBS-2026-1004 Gary Rogers Health - Individual New Business $990.00 — $39.60 Mike Johnson $19.80 $19.80":
        - cell "Jun 5, 2026"
        - cell "Blue Cross Blue Shield of Texas"
        - cell "BCBS-2026-1004"
        - cell "Gary Rogers"
        - cell "Health - Individual"
        - cell "New Business"
        - cell "$990.00"
        - cell "—"
        - cell "$39.60"
        - cell "Mike Johnson"
        - cell "$19.80"
        - cell "$19.80"
        - cell
      - row "Jun 5, 2026 Blue Cross Blue Shield of Texas BCBS-2025-9001 Donald Evans Health - Individual Renewal $1,320.00 — $26.40 — $0.00 $26.40":
        - cell "Jun 5, 2026"
        - cell "Blue Cross Blue Shield of Texas"
        - cell "BCBS-2025-9001"
        - cell "Donald Evans"
        - cell "Health - Individual"
        - cell "Renewal"
        - cell "$1,320.00"
        - cell "—"
        - cell "$26.40"
        - cell "—"
        - cell "$0.00"
        - cell "$26.40"
        - cell
      - row "Jun 5, 2026 Blue Cross Blue Shield of Texas BCBS-2026-1005 Susan Reed Health - Individual New Business $1,470.00 — $58.80 — $0.00 $58.80":
        - cell "Jun 5, 2026"
        - cell "Blue Cross Blue Shield of Texas"
        - cell "BCBS-2026-1005"
        - cell "Susan Reed"
        - cell "Health - Individual"
        - cell "New Business"
        - cell "$1,470.00"
        - cell "—"
        - cell "$58.80"
        - cell "—"
        - cell "$0.00"
        - cell "$58.80"
        - cell
      - row "Jun 5, 2026 Blue Cross Blue Shield of Texas BCBS-2026-1003 Barbara Morris Small Group New Business $9,000.00 — $450.00 — $0.00 $450.00":
        - cell "Jun 5, 2026"
        - cell "Blue Cross Blue Shield of Texas"
        - cell "BCBS-2026-1003"
        - cell "Barbara Morris"
        - cell "Small Group"
        - cell "New Business"
        - cell "$9,000.00"
        - cell "—"
        - cell "$450.00"
        - cell "—"
        - cell "$0.00"
        - cell "$450.00"
        - cell
      - row "Jun 5, 2026 Humana HUM-2026-8002 Virginia Baker Part D New Business $0.00 — $7.25 — $0.00 $7.25":
        - cell "Jun 5, 2026"
        - cell "Humana"
        - cell "HUM-2026-8002"
        - cell "Virginia Baker"
        - cell "Part D"
        - cell "New Business"
        - cell "$0.00"
        - cell "—"
        - cell "$7.25"
        - cell "—"
        - cell "$0.00"
        - cell "$7.25"
        - cell
      - row "Jun 5, 2026 Humana HUM-2026-8006 Jean Phillips Medicare Advantage New Business $0.00 — $47.75 — $0.00 $47.75":
        - cell "Jun 5, 2026"
        - cell "Humana"
        - cell "HUM-2026-8006"
        - cell "Jean Phillips"
        - cell "Medicare Advantage"
        - cell "New Business"
        - cell "$0.00"
        - cell "—"
        - cell "$47.75"
        - cell "—"
        - cell "$0.00"
        - cell "$47.75"
        - cell
      - row "Jun 5, 2026 Humana HUM-2026-8005 Carl Turner Part D New Business $0.00 — $7.25 — $0.00 $7.25":
        - cell "Jun 5, 2026"
        - cell "Humana"
        - cell "HUM-2026-8005"
        - cell "Carl Turner"
        - cell "Part D"
        - cell "New Business"
        - cell "$0.00"
        - cell "—"
        - cell "$7.25"
        - cell "—"
        - cell "$0.00"
        - cell "$7.25"
        - cell
      - row "Jun 5, 2026 Humana HUM-2026-8004 Harold Mitchell Medicare Advantage New Business $0.00 — $47.75 — $0.00 $47.75":
        - cell "Jun 5, 2026"
        - cell "Humana"
        - cell "HUM-2026-8004"
        - cell "Harold Mitchell"
        - cell "Medicare Advantage"
        - cell "New Business"
        - cell "$0.00"
        - cell "—"
        - cell "$47.75"
        - cell "—"
        - cell "$0.00"
        - cell "$47.75"
        - cell
      - row "Jun 5, 2026 Humana HUM-2025-7003 Ruth Campbell Part D Renewal $0.00 — $3.58 — $0.00 $3.58":
        - cell "Jun 5, 2026"
        - cell "Humana"
        - cell "HUM-2025-7003"
        - cell "Ruth Campbell"
        - cell "Part D"
        - cell "Renewal"
        - cell "$0.00"
        - cell "—"
        - cell "$3.58"
        - cell "—"
        - cell "$0.00"
        - cell "$3.58"
        - cell
      - row "Jun 5, 2026 Humana HUM-2026-8003 Arthur Nelson Medicare Advantage New Business $0.00 — $47.75 — $0.00 $47.75":
        - cell "Jun 5, 2026"
        - cell "Humana"
        - cell "HUM-2026-8003"
        - cell "Arthur Nelson"
        - cell "Medicare Advantage"
        - cell "New Business"
        - cell "$0.00"
        - cell "—"
        - cell "$47.75"
        - cell "—"
        - cell "$0.00"
        - cell "$47.75"
        - cell
      - row "Jun 5, 2026 Humana HUM-2025-7001 Edward King Medicare Advantage Renewal $0.00 — $23.92 — $0.00 $23.92":
        - cell "Jun 5, 2026"
        - cell "Humana"
        - cell "HUM-2025-7001"
        - cell "Edward King"
        - cell "Medicare Advantage"
        - cell "Renewal"
        - cell "$0.00"
        - cell "—"
        - cell "$23.92"
        - cell "—"
        - cell "$0.00"
        - cell "$23.92"
        - cell
      - row "Jun 5, 2026 Humana HUM-2025-7002 Betty Scott Medicare Advantage Renewal $0.00 — $23.92 — $0.00 $23.92":
        - cell "Jun 5, 2026"
        - cell "Humana"
        - cell "HUM-2025-7002"
        - cell "Betty Scott"
        - cell "Medicare Advantage"
        - cell "Renewal"
        - cell "$0.00"
        - cell "—"
        - cell "$23.92"
        - cell "—"
        - cell "$0.00"
        - cell "$23.92"
        - cell
      - row "Jun 5, 2026 Humana HUM-2026-8001 Frank Adams Medicare Advantage New Business $0.00 — $47.75 — $0.00 $47.75":
        - cell "Jun 5, 2026"
        - cell "Humana"
        - cell "HUM-2026-8001"
        - cell "Frank Adams"
        - cell "Medicare Advantage"
        - cell "New Business"
        - cell "$0.00"
        - cell "—"
        - cell "$47.75"
        - cell "—"
        - cell "$0.00"
        - cell "$47.75"
        - cell
      - row "Jun 5, 2026 Mutual of Omaha MO-2026-6003 Joseph Lewis Disability New Business $150.00 — $60.00 — $0.00 $60.00":
        - cell "Jun 5, 2026"
        - cell "Mutual of Omaha"
        - cell "MO-2026-6003"
        - cell "Joseph Lewis"
        - cell "Disability"
        - cell "New Business"
        - cell "$150.00"
        - cell "—"
        - cell "$60.00"
        - cell "—"
        - cell "$0.00"
        - cell "$60.00"
        - cell
      - row "Jun 5, 2026 Mutual of Omaha MO-2025-5001 William Davis Term Life Renewal $100.00 — $5.00 Mike Johnson $2.50 $2.50":
        - cell "Jun 5, 2026"
        - cell "Mutual of Omaha"
        - cell "MO-2025-5001"
        - cell "William Davis"
        - cell "Term Life"
        - cell "Renewal"
        - cell "$100.00"
        - cell "—"
        - cell "$5.00"
        - cell "Mike Johnson"
        - cell "$2.50"
        - cell "$2.50"
        - cell
      - row "Jun 5, 2026 Mutual of Omaha MO-2025-5002 Elizabeth Taylor Whole Life Renewal $300.00 — $9.00 Sarah Chen $5.40 $3.60":
        - cell "Jun 5, 2026"
        - cell "Mutual of Omaha"
        - cell "MO-2025-5002"
        - cell "Elizabeth Taylor"
        - cell "Whole Life"
        - cell "Renewal"
        - cell "$300.00"
        - cell "—"
        - cell "$9.00"
        - cell "Sarah Chen"
        - cell "$5.40"
        - cell "$3.60"
        - cell
      - row "Jun 5, 2026 Mutual of Omaha MO-2025-5003 Richard Moore Disability Renewal $200.00 — $16.00 — $0.00 $16.00":
        - cell "Jun 5, 2026"
        - cell "Mutual of Omaha"
        - cell "MO-2025-5003"
        - cell "Richard Moore"
        - cell "Disability"
        - cell "Renewal"
        - cell "$200.00"
        - cell "—"
        - cell "$16.00"
        - cell "—"
        - cell "$0.00"
        - cell "$16.00"
        - cell
      - row "Jun 5, 2026 Mutual of Omaha MO-2025-5004 Dorothy Clark Medicare Supplement Renewal $240.00 — $24.00 — $0.00 $24.00":
        - cell "Jun 5, 2026"
        - cell "Mutual of Omaha"
        - cell "MO-2025-5004"
        - cell "Dorothy Clark"
        - cell "Medicare Supplement"
        - cell "Renewal"
        - cell "$240.00"
        - cell "—"
        - cell "$24.00"
        - cell "—"
        - cell "$0.00"
        - cell "$24.00"
        - cell
      - row "Jun 5, 2026 Mutual of Omaha MO-2026-6001 Charles Harris Term Life New Business $80.00 — $44.00 Mike Johnson $22.00 $22.00":
        - cell "Jun 5, 2026"
        - cell "Mutual of Omaha"
        - cell "MO-2026-6001"
        - cell "Charles Harris"
        - cell "Term Life"
        - cell "New Business"
        - cell "$80.00"
        - cell "—"
        - cell "$44.00"
        - cell "Mike Johnson"
        - cell "$22.00"
        - cell "$22.00"
        - cell
      - row "Jun 5, 2026 Mutual of Omaha MO-2026-6002 Margaret White Whole Life New Business $400.00 — $200.00 — $0.00 $200.00":
        - cell "Jun 5, 2026"
        - cell "Mutual of Omaha"
        - cell "MO-2026-6002"
        - cell "Margaret White"
        - cell "Whole Life"
        - cell "New Business"
        - cell "$400.00"
        - cell "—"
        - cell "$200.00"
        - cell "—"
        - cell "$0.00"
        - cell "$200.00"
        - cell
      - row "Jun 5, 2026 Mutual of Omaha MO-2025-5005 Frances Robinson Medicare Supplement Renewal $260.00 — $26.00 — $0.00 $26.00":
        - cell "Jun 5, 2026"
        - cell "Mutual of Omaha"
        - cell "MO-2025-5005"
        - cell "Frances Robinson"
        - cell "Medicare Supplement"
        - cell "Renewal"
        - cell "$260.00"
        - cell "—"
        - cell "$26.00"
        - cell "—"
        - cell "$0.00"
        - cell "$26.00"
        - cell
      - row "Jun 5, 2026 Mutual of Omaha MO-2026-6004 Helen Young Medicare Supplement New Business $220.00 — $48.40 — $0.00 $48.40":
        - cell "Jun 5, 2026"
        - cell "Mutual of Omaha"
        - cell "MO-2026-6004"
        - cell "Helen Young"
        - cell "Medicare Supplement"
        - cell "New Business"
        - cell "$220.00"
        - cell "—"
        - cell "$48.40"
        - cell "—"
        - cell "$0.00"
        - cell "$48.40"
        - cell
      - row "Jun 5, 2026 Aetna AET-2026-4002 Daniel Brown Dental New Business $70.00 — $7.00 — $0.00 $7.00":
        - cell "Jun 5, 2026"
        - cell "Aetna"
        - cell "AET-2026-4002"
        - cell "Daniel Brown"
        - cell "Dental"
        - cell "New Business"
        - cell "$70.00"
        - cell "—"
        - cell "$7.00"
        - cell "—"
        - cell "$0.00"
        - cell "$7.00"
        - cell
      - row "Jun 5, 2026 Aetna AET-2026-4001 Laura Martinez Health - Individual New Business $500.00 — $22.50 Mike Johnson $11.25 $11.25":
        - cell "Jun 5, 2026"
        - cell "Aetna"
        - cell "AET-2026-4001"
        - cell "Laura Martinez"
        - cell "Health - Individual"
        - cell "New Business"
        - cell "$500.00"
        - cell "—"
        - cell "$22.50"
        - cell "Mike Johnson"
        - cell "$11.25"
        - cell "$11.25"
        - cell
      - row "Jun 5, 2026 Aetna AET-2025-3005 Nancy Rivera Dental Renewal $80.00 — $8.00 — $0.00 $8.00":
        - cell "Jun 5, 2026"
        - cell "Aetna"
        - cell "AET-2025-3005"
        - cell "Nancy Rivera"
        - cell "Dental"
        - cell "Renewal"
        - cell "$80.00"
        - cell "—"
        - cell "$8.00"
        - cell "—"
        - cell "$0.00"
        - cell "$8.00"
        - cell
      - row "Jun 5, 2026 Aetna AET-2025-3004 Christopher Hall Health - Individual New Business $700.00 — $31.50 — $0.00 $31.50":
        - cell "Jun 5, 2026"
        - cell "Aetna"
        - cell "AET-2025-3004"
        - cell "Christopher Hall"
        - cell "Health - Individual"
        - cell "New Business"
        - cell "$700.00"
        - cell "—"
        - cell "$31.50"
        - cell "—"
        - cell "$0.00"
        - cell "$31.50"
        - cell
      - row "Jun 5, 2026 Aetna AET-2025-3003 Jennifer Cox Vision Renewal $30.00 — $2.40 — $0.00 $2.40":
        - cell "Jun 5, 2026"
        - cell "Aetna"
        - cell "AET-2025-3003"
        - cell "Jennifer Cox"
        - cell "Vision"
        - cell "Renewal"
        - cell "$30.00"
        - cell "—"
        - cell "$2.40"
        - cell "—"
        - cell "$0.00"
        - cell "$2.40"
        - cell
      - row "Jun 5, 2026 Aetna AET-2025-3002 Thomas Wright Dental Renewal $60.00 — $6.00 Sarah Chen $3.60 $2.40":
        - cell "Jun 5, 2026"
        - cell "Aetna"
        - cell "AET-2025-3002"
        - cell "Thomas Wright"
        - cell "Dental"
        - cell "Renewal"
        - cell "$60.00"
        - cell "—"
        - cell "$6.00"
        - cell "Sarah Chen"
        - cell "$3.60"
        - cell "$2.40"
        - cell
      - row "Jun 5, 2026 Aetna AET-2025-3001 Michelle Park Health - Individual Renewal $450.00 — $22.50 Sarah Chen $13.50 $9.00":
        - cell "Jun 5, 2026"
        - cell "Aetna"
        - cell "AET-2025-3001"
        - cell "Michelle Park"
        - cell "Health - Individual"
        - cell "Renewal"
        - cell "$450.00"
        - cell "—"
        - cell "$22.50"
        - cell "Sarah Chen"
        - cell "$13.50"
        - cell "$9.00"
        - cell
      - row "Jun 5, 2026 UnitedHealthcare UHC-2025-1001 James Wilson Health - Individual Renewal $400.00 — $20.00 Sarah Chen $12.00 $8.00":
        - cell "Jun 5, 2026"
        - cell "UnitedHealthcare"
        - cell "UHC-2025-1001"
        - cell "James Wilson"
        - cell "Health - Individual"
        - cell "Renewal"
        - cell "$400.00"
        - cell "—"
        - cell "$20.00"
        - cell "Sarah Chen"
        - cell "$12.00"
        - cell "$8.00"
        - cell
      - row "Jun 5, 2026 UnitedHealthcare UHC-2025-1002 Maria Santos Health - Individual Renewal $520.00 — $26.00 Sarah Chen $15.60 $10.40":
        - cell "Jun 5, 2026"
        - cell "UnitedHealthcare"
        - cell "UHC-2025-1002"
        - cell "Maria Santos"
        - cell "Health - Individual"
        - cell "Renewal"
        - cell "$520.00"
        - cell "—"
        - cell "$26.00"
        - cell "Sarah Chen"
        - cell "$15.60"
        - cell "$10.40"
        - cell
      - row "Jun 5, 2026 UnitedHealthcare UHC-2026-2002 Brian Mitchell Medicare Advantage New Business $0.00 — $47.75 Mike Johnson $31.04 $16.71":
        - cell "Jun 5, 2026"
        - cell "UnitedHealthcare"
        - cell "UHC-2026-2002"
        - cell "Brian Mitchell"
        - cell "Medicare Advantage"
        - cell "New Business"
        - cell "$0.00"
        - cell "—"
        - cell "$47.75"
        - cell "Mike Johnson"
        - cell "$31.04"
        - cell "$16.71"
        - cell
      - row "Jun 5, 2026 UnitedHealthcare UHC-2026-2001 Amanda Foster Health - Individual New Business $425.00 — $21.25 Mike Johnson $13.81 $7.44":
        - cell "Jun 5, 2026"
        - cell "UnitedHealthcare"
        - cell "UHC-2026-2001"
        - cell "Amanda Foster"
        - cell "Health - Individual"
        - cell "New Business"
        - cell "$425.00"
        - cell "—"
        - cell "$21.25"
        - cell "Mike Johnson"
        - cell "$13.81"
        - cell "$7.44"
        - cell
      - row "Jun 5, 2026 UnitedHealthcare UHC-2025-1007 Sandra Lee Health - Individual Renewal $650.00 — $32.50 — $0.00 $32.50":
        - cell "Jun 5, 2026"
        - cell "UnitedHealthcare"
        - cell "UHC-2025-1007"
        - cell "Sandra Lee"
        - cell "Health - Individual"
        - cell "Renewal"
        - cell "$650.00"
        - cell "—"
        - cell "$32.50"
        - cell "—"
        - cell "$0.00"
        - cell "$32.50"
        - cell
      - row "Jun 5, 2026 UnitedHealthcare UHC-2025-1006 Kevin Nguyen Health - Individual Renewal $350.00 — $17.50 — $0.00 $17.50":
        - cell "Jun 5, 2026"
        - cell "UnitedHealthcare"
        - cell "UHC-2025-1006"
        - cell "Kevin Nguyen"
        - cell "Health - Individual"
        - cell "Renewal"
        - cell "$350.00"
        - cell "—"
        - cell "$17.50"
        - cell "—"
        - cell "$0.00"
        - cell "$17.50"
        - cell
      - row "Jun 5, 2026 UnitedHealthcare UHC-2025-1005 David Thompson Health - Individual Renewal $300.00 — $15.00 — $0.00 $15.00":
        - cell "Jun 5, 2026"
        - cell "UnitedHealthcare"
        - cell "UHC-2025-1005"
        - cell "David Thompson"
        - cell "Health - Individual"
        - cell "Renewal"
        - cell "$300.00"
        - cell "—"
        - cell "$15.00"
        - cell "—"
        - cell "$0.00"
        - cell "$15.00"
        - cell
      - row "Jun 5, 2026 UnitedHealthcare UHC-2025-1003 Robert Chen Medicare Advantage Renewal $0.00 — $23.92 — $0.00 $23.92":
        - cell "Jun 5, 2026"
        - cell "UnitedHealthcare"
        - cell "UHC-2025-1003"
        - cell "Robert Chen"
        - cell "Medicare Advantage"
        - cell "Renewal"
        - cell "$0.00"
        - cell "—"
        - cell "$23.92"
        - cell "—"
        - cell "$0.00"
        - cell "$23.92"
        - cell
    - rowgroup:
      - 'row "Filtered Totals: $2,309.94 $301.70 $2,008.24"':
        - cell "Filtered Totals:"
        - cell "$2,309.94"
        - cell
        - cell "$301.70"
        - cell "$2,008.24"
        - cell
- region "Notifications alt+T"
- alert
```

# Test source

```ts
  1   | import { test, expect } from '@playwright/test';
  2   | import * as dotenv from 'dotenv';
  3   | import path from 'path';
  4   | import fs from 'fs';
  5   | const { PDFParse } = require('pdf-parse');
  6   | 
  7   | dotenv.config({ path: path.resolve(__dirname, '../../frontend/.env.local') });
  8   | dotenv.config({ path: path.resolve(__dirname, '../../backend/.env') });
  9   | 
  10  | test.describe('Phase 11: Edge Cases & Stress Testing', () => {
  11  |   test.use({ storageState: 'storageState.json' });
  12  | 
  13  |   test.beforeEach(async ({ page }) => {
  14  |     await page.goto('/');
  15  |     await page.evaluate(() => {
  16  |       localStorage.setItem('commiflow_walkthrough_completed', 'true');
  17  |     });
  18  |   });
  19  | 
  20  |   test('Test Chargebacks (Negative Commission)', async ({ page }) => {
  21  |     test.setTimeout(90000);
  22  |     const content = `Policy Number,Insured Name,Product Type,Premium,Commission,Payment Type\nUHC-2024-0901,Lisa Anderson,Health - Individual,0.00,-125.00,CHARGEBACK`;
  23  |     const filePath = path.join(__dirname, 'UHC_Chargeback_June.csv');
  24  |     fs.writeFileSync(filePath, content);
  25  | 
  26  |     await page.goto('/statements/upload');
  27  |     await page.locator('input[type="file"]').setInputFiles(filePath);
  28  |     await page.locator('select').first().selectOption({ label: 'UnitedHealthcare' });
  29  |     await page.locator('select').nth(1).selectOption({ index: 6 }); // June
  30  |     
  31  |     await page.getByRole('button', { name: 'Upload & Parse' }).click();
  32  |     await expect(page.getByRole('heading', { name: 'Review Parsed Statement' })).toBeVisible({ timeout: 30000 });
  33  |     
  34  |     const rowConfirmBtn = page.locator('tbody tr').first().getByRole('button', { name: 'Confirm' });
  35  |     if (await rowConfirmBtn.isVisible()) {
  36  |       await rowConfirmBtn.click();
  37  |     }
  38  |     page.once('dialog', dialog => dialog.accept());
  39  |     await page.getByRole('button', { name: 'Confirm Statement' }).click();
  40  |     await expect(page.getByText(/Statement confirmed/i)).toBeVisible({ timeout: 45000 });
  41  |     await expect(page).toHaveURL(/.*\/ledger.*/, { timeout: 15000 });
  42  | 
> 43  |     await expect(page.getByText('-$125.00')).toBeVisible();
      |                                              ^ Error: expect(locator).toBeVisible() failed
  44  | 
  45  |     fs.unlinkSync(filePath);
  46  |   });
  47  | 
  48  |   test('Test Bonus Payment', async ({ page }) => {
  49  |     test.setTimeout(90000);
  50  |     const content = `Policy Number,Insured Name,Product Type,Premium,Commission,Payment Type\nAET-BONUS-2026,Agency Bonus,Health - Individual,0.00,500.00,BONUS`;
  51  |     const filePath = path.join(__dirname, 'Aetna_Bonus_Q2.csv');
  52  |     fs.writeFileSync(filePath, content);
  53  | 
  54  |     await page.goto('/statements/upload');
  55  |     await page.locator('input[type="file"]').setInputFiles(filePath);
  56  |     await page.locator('select').first().selectOption({ label: 'Aetna' });
  57  |     await page.locator('select').nth(1).selectOption({ index: 6 });
  58  |     
  59  |     await page.getByRole('button', { name: 'Upload & Parse' }).click();
  60  |     await expect(page.getByRole('heading', { name: 'Review Parsed Statement' })).toBeVisible({ timeout: 30000 });
  61  |     
  62  |     const rowConfirmBtn = page.locator('tbody tr').first().getByRole('button', { name: 'Confirm' });
  63  |     if (await rowConfirmBtn.isVisible()) {
  64  |       await rowConfirmBtn.click();
  65  |     }
  66  |     page.once('dialog', dialog => dialog.accept());
  67  |     await page.getByRole('button', { name: 'Confirm Statement' }).click();
  68  |     await expect(page.getByText(/Statement confirmed/i)).toBeVisible({ timeout: 45000 });
  69  |     await expect(page).toHaveURL(/.*\/ledger.*/, { timeout: 15000 });
  70  | 
  71  |     await expect(page.getByText('$500.00')).toBeVisible();
  72  | 
  73  |     fs.unlinkSync(filePath);
  74  |   });
  75  | 
  76  |   test('Test Override Payment', async ({ page }) => {
  77  |     test.setTimeout(90000);
  78  |     const content = `Policy Number,Insured Name,Product Type,Premium,Commission,Payment Type\nHUM-OVERRIDE-2026,Override Payment,Medicare Advantage,0.00,250.00,OVERRIDE`;
  79  |     const filePath = path.join(__dirname, 'Humana_Override.csv');
  80  |     fs.writeFileSync(filePath, content);
  81  | 
  82  |     await page.goto('/statements/upload');
  83  |     await page.locator('input[type="file"]').setInputFiles(filePath);
  84  |     await page.locator('select').first().selectOption({ label: 'Humana' });
  85  |     await page.locator('select').nth(1).selectOption({ index: 6 });
  86  |     
  87  |     await page.getByRole('button', { name: 'Upload & Parse' }).click();
  88  |     await expect(page.getByRole('heading', { name: 'Review Parsed Statement' })).toBeVisible({ timeout: 30000 });
  89  |     
  90  |     const rowConfirmBtn = page.locator('tbody tr').first().getByRole('button', { name: 'Confirm' });
  91  |     if (await rowConfirmBtn.isVisible()) {
  92  |       await rowConfirmBtn.click();
  93  |     }
  94  |     page.once('dialog', dialog => dialog.accept());
  95  |     await page.getByRole('button', { name: 'Confirm Statement' }).click();
  96  |     await expect(page.getByText(/Statement confirmed/i)).toBeVisible({ timeout: 45000 });
  97  |     await expect(page).toHaveURL(/.*\/ledger.*/, { timeout: 15000 });
  98  | 
  99  |     await expect(page.getByText('$250.00')).toBeVisible();
  100 | 
  101 |     fs.unlinkSync(filePath);
  102 |   });
  103 | 
  104 |   test('Test Adjustment Payment', async ({ page }) => {
  105 |     test.setTimeout(90000);
  106 |     const content = `Policy Number,Insured Name,Product Type,Premium,Commission,Payment Type\nMO-2025-5001,William Davis,Term Life,100.00,12.50,ADJUSTMENT`;
  107 |     const filePath = path.join(__dirname, 'MO_Adjustment.csv');
  108 |     fs.writeFileSync(filePath, content);
  109 | 
  110 |     await page.goto('/statements/upload');
  111 |     await page.locator('input[type="file"]').setInputFiles(filePath);
  112 |     await page.locator('select').first().selectOption({ label: 'Mutual of Omaha' });
  113 |     await page.locator('select').nth(1).selectOption({ index: 6 });
  114 |     
  115 |     await page.getByRole('button', { name: 'Upload & Parse' }).click();
  116 |     await expect(page.getByRole('heading', { name: 'Review Parsed Statement' })).toBeVisible({ timeout: 30000 });
  117 |     
  118 |     const rowConfirmBtn = page.locator('tbody tr').first().getByRole('button', { name: 'Confirm' });
  119 |     if (await rowConfirmBtn.isVisible()) {
  120 |       await rowConfirmBtn.click();
  121 |     }
  122 |     page.once('dialog', dialog => dialog.accept());
  123 |     await page.getByRole('button', { name: 'Confirm Statement' }).click();
  124 |     await expect(page.getByText(/Statement confirmed/i)).toBeVisible({ timeout: 45000 });
  125 |     await expect(page).toHaveURL(/.*\/ledger.*/, { timeout: 15000 });
  126 | 
  127 |     await expect(page.getByText('$12.50')).toBeVisible();
  128 | 
  129 |     fs.unlinkSync(filePath);
  130 |   });
  131 | 
  132 |   test('Test Duplicate Policy Number', async ({ page }) => {
  133 |     test.setTimeout(60000);
  134 |     await page.goto('/policies/new');
  135 |     
  136 |     await page.getByLabel('Policy Number').fill('UHC-2025-1001');
  137 |     await page.locator('button[role="combobox"]').first().click();
  138 |     await page.getByRole('option', { name: 'UnitedHealthcare' }).click();
  139 |     await page.getByLabel('Insured Name').fill('Duplicate Test');
  140 |     await page.getByLabel('Product Type').fill('Health - Individual');
  141 |     await page.getByLabel('Effective Date').fill('2025-01-01');
  142 |     await page.getByLabel('Annual Premium').fill('1000');
  143 |     await page.locator('button[role="combobox"]').nth(1).click();
```