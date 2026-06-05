# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: phase-11-edge-cases.spec.ts >> Phase 11: Edge Cases & Stress Testing >> Test Override Payment
- Location: tests/phase-11-edge-cases.spec.ts:76:7

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText('$250.00')
Expected: visible
Error: strict mode violation: getByText('$250.00') resolved to 2 elements:
    1) <td class="px-4 py-3 text-right font-semibold text-blue-700 whitespace-nowrap">$250.00</td> aka getByRole('cell', { name: '$' }).nth(1)
    2) <td class="px-4 py-3 text-right font-semibold text-emerald-700 whitespace-nowrap">$250.00</td> aka getByRole('cell', { name: '$' }).nth(3)

Call log:
  - Expect "toBeVisible" with timeout 5000ms
  - waiting for getByText('$250.00')

```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - generic [ref=e2]:
    - complementary [ref=e3]:
      - generic [ref=e4]:
        - generic [ref=e5]:
          - img [ref=e7]
          - generic [ref=e9]: CommiFlow
        - navigation [ref=e10]:
          - link "Dashboard" [ref=e11] [cursor=pointer]:
            - /url: /dashboard
            - img [ref=e12]
            - generic [ref=e17]: Dashboard
          - link "Carriers" [ref=e18] [cursor=pointer]:
            - /url: /carriers
            - img [ref=e19]
            - generic [ref=e23]: Carriers
          - link "Policies" [ref=e24] [cursor=pointer]:
            - /url: /policies
            - img [ref=e25]
            - generic [ref=e28]: Policies
          - link "Statements" [ref=e29] [cursor=pointer]:
            - /url: /statements
            - img [ref=e30]
            - generic [ref=e33]: Statements
          - link "Ledger" [ref=e34] [cursor=pointer]:
            - /url: /ledger
            - img [ref=e35]
            - generic [ref=e36]: Ledger
          - link "Missing Payments 99+" [ref=e37] [cursor=pointer]:
            - /url: /missing
            - img [ref=e38]
            - generic [ref=e40]: Missing Payments
            - generic [ref=e41]: 99+
          - link "Producers" [ref=e42] [cursor=pointer]:
            - /url: /producers
            - img [ref=e43]
            - generic [ref=e48]: Producers
          - link "Reports" [ref=e49] [cursor=pointer]:
            - /url: /reports
            - img [ref=e50]
            - generic [ref=e51]: Reports
          - link "Settings" [ref=e53] [cursor=pointer]:
            - /url: /settings
            - img [ref=e54]
            - generic [ref=e57]: Settings
          - button "Take a Tour" [ref=e58]:
            - img [ref=e59]
            - generic [ref=e62]: Take a Tour
    - generic [ref=e63]:
      - banner [ref=e64]:
        - heading "Commission Ledger" [level=1] [ref=e66]
        - generic [ref=e67]:
          - button "Upcoming renewals" [ref=e68]:
            - img [ref=e69]
          - button "PT Playwright Tester playwright_test_user@example.com" [ref=e72]:
            - generic [ref=e73]: PT
            - generic [ref=e74]:
              - generic [ref=e75]: Playwright Tester
              - generic [ref=e76]: playwright_test_user@example.com
            - img [ref=e77]
      - main [ref=e79]:
        - generic [ref=e80]:
          - generic [ref=e81]:
            - generic [ref=e82]:
              - heading "Commission Ledger" [level=1] [ref=e83]
              - paragraph [ref=e84]: Immutable record of all confirmed commission transactions
            - generic [ref=e85]:
              - button "Export CSV" [ref=e86]:
                - img
                - text: Export CSV
              - button "Export Excel" [ref=e87]:
                - img
                - text: Export Excel
          - generic [ref=e88]:
            - generic [ref=e89]:
              - img [ref=e90]
              - textbox "Search policy or insured…" [ref=e93]
            - combobox [ref=e94]:
              - generic: All Carriers
              - img [ref=e95]
            - combobox [ref=e97]:
              - generic: All Types
              - img [ref=e98]
            - textbox [ref=e100]:
              - /placeholder: Start date
            - generic [ref=e101]: to
            - textbox [ref=e102]:
              - /placeholder: End date
          - table [ref=e105]:
            - rowgroup [ref=e106]:
              - row "Date Carrier Policy Number Insured Name Product Type Payment Type Premium Rate Agency Commission Producer Producer Amt Agency Net" [ref=e107]:
                - columnheader "Date" [ref=e108]:
                  - button "Date" [ref=e109]:
                    - text: Date
                    - img [ref=e110]
                - columnheader "Carrier" [ref=e113]
                - columnheader "Policy Number" [ref=e114]:
                  - button "Policy Number" [ref=e115]:
                    - text: Policy Number
                    - img [ref=e116]
                - columnheader "Insured Name" [ref=e119]:
                  - button "Insured Name" [ref=e120]:
                    - text: Insured Name
                    - img [ref=e121]
                - columnheader "Product Type" [ref=e124]
                - columnheader "Payment Type" [ref=e125]
                - columnheader "Premium" [ref=e126]:
                  - button "Premium" [ref=e127]:
                    - text: Premium
                    - img [ref=e128]
                - columnheader "Rate" [ref=e131]
                - columnheader "Agency Commission" [ref=e132]:
                  - button "Agency Commission" [ref=e133]:
                    - text: Agency Commission
                    - img [ref=e134]
                - columnheader "Producer" [ref=e137]
                - columnheader "Producer Amt" [ref=e138]:
                  - button "Producer Amt" [ref=e139]:
                    - text: Producer Amt
                    - img [ref=e140]
                - columnheader "Agency Net" [ref=e143]:
                  - button "Agency Net" [ref=e144]:
                    - text: Agency Net
                    - img [ref=e145]
                - columnheader [ref=e148]
            - rowgroup [ref=e149]:
              - row "Jun 5, 2026 Humana HUM-OVERRIDE-2026 Override Payment Medicare Advantage Override $0.00 — $250.00 — $0.00 $250.00" [ref=e150] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e151]
                - cell "Humana" [ref=e152]
                - cell "HUM-OVERRIDE-2026" [ref=e153]
                - cell "Override Payment" [ref=e154]
                - cell "Medicare Advantage" [ref=e155]
                - cell "Override" [ref=e156]:
                  - generic [ref=e157]: Override
                - cell "$0.00" [ref=e158]
                - cell "—" [ref=e159]
                - cell "$250.00" [ref=e160]
                - cell "—" [ref=e161]
                - cell "$0.00" [ref=e162]
                - cell "$250.00" [ref=e163]
                - cell [ref=e164]:
                  - img [ref=e165]
              - row "Jun 5, 2026 Aetna AET-BONUS-2026 Agency Bonus Health - Individual Bonus $0.00 — $500.00 — $0.00 $500.00" [ref=e167] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e168]
                - cell "Aetna" [ref=e169]
                - cell "AET-BONUS-2026" [ref=e170]
                - cell "Agency Bonus" [ref=e171]
                - cell "Health - Individual" [ref=e172]
                - cell "Bonus" [ref=e173]:
                  - generic [ref=e174]: Bonus
                - cell "$0.00" [ref=e175]
                - cell "—" [ref=e176]
                - cell "$500.00" [ref=e177]
                - cell "—" [ref=e178]
                - cell "$0.00" [ref=e179]
                - cell "$500.00" [ref=e180]
                - cell [ref=e181]:
                  - img [ref=e182]
              - row "Jun 5, 2026 UnitedHealthcare UHC-2024-0901 Lisa Anderson Health - Individual Chargeback $0.00 — $-125.00 — $0.00 $-125.00" [ref=e184] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e185]
                - cell "UnitedHealthcare" [ref=e186]
                - cell "UHC-2024-0901" [ref=e187]
                - cell "Lisa Anderson" [ref=e188]
                - cell "Health - Individual" [ref=e189]
                - cell "Chargeback" [ref=e190]:
                  - generic [ref=e191]: Chargeback
                - cell "$0.00" [ref=e192]
                - cell "—" [ref=e193]
                - cell "$-125.00" [ref=e194]
                - cell "—" [ref=e195]
                - cell "$0.00" [ref=e196]
                - cell "$-125.00" [ref=e197]
                - cell [ref=e198]:
                  - img [ref=e199]
              - row "Jun 5, 2026 Blue Cross Blue Shield of Texas BCBS-2026-1004 Gary Rogers Health - Individual New Business $990.00 — $39.60 Mike Johnson $19.80 $19.80" [ref=e201] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e202]
                - cell "Blue Cross Blue Shield of Texas" [ref=e203]
                - cell "BCBS-2026-1004" [ref=e204]
                - cell "Gary Rogers" [ref=e205]
                - cell "Health - Individual" [ref=e206]
                - cell "New Business" [ref=e207]:
                  - generic [ref=e208]: New Business
                - cell "$990.00" [ref=e209]
                - cell "—" [ref=e210]
                - cell "$39.60" [ref=e211]
                - cell "Mike Johnson" [ref=e212]
                - cell "$19.80" [ref=e213]
                - cell "$19.80" [ref=e214]
                - cell [ref=e215]:
                  - img [ref=e216]
              - row "Jun 5, 2026 Blue Cross Blue Shield of Texas BCBS-2026-1002 Mark Sanchez Health - Individual New Business $1,680.00 — $67.20 — $0.00 $67.20" [ref=e218] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e219]
                - cell "Blue Cross Blue Shield of Texas" [ref=e220]
                - cell "BCBS-2026-1002" [ref=e221]
                - cell "Mark Sanchez" [ref=e222]
                - cell "Health - Individual" [ref=e223]
                - cell "New Business" [ref=e224]:
                  - generic [ref=e225]: New Business
                - cell "$1,680.00" [ref=e226]
                - cell "—" [ref=e227]
                - cell "$67.20" [ref=e228]
                - cell "—" [ref=e229]
                - cell "$0.00" [ref=e230]
                - cell "$67.20" [ref=e231]
                - cell [ref=e232]:
                  - img [ref=e233]
              - row "Jun 5, 2026 Blue Cross Blue Shield of Texas BCBS-2026-1001 Janet Stewart Small Group New Business $10,500.00 — $525.00 — $0.00 $525.00" [ref=e235] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e236]
                - cell "Blue Cross Blue Shield of Texas" [ref=e237]
                - cell "BCBS-2026-1001" [ref=e238]
                - cell "Janet Stewart" [ref=e239]
                - cell "Small Group" [ref=e240]
                - cell "New Business" [ref=e241]:
                  - generic [ref=e242]: New Business
                - cell "$10,500.00" [ref=e243]
                - cell "—" [ref=e244]
                - cell "$525.00" [ref=e245]
                - cell "—" [ref=e246]
                - cell "$0.00" [ref=e247]
                - cell "$525.00" [ref=e248]
                - cell [ref=e249]:
                  - img [ref=e250]
              - row "Jun 5, 2026 Blue Cross Blue Shield of Texas BCBS-2025-9003 Paul Collins Health - Individual Renewal $1,140.00 — $22.80 — $0.00 $22.80" [ref=e252] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e253]
                - cell "Blue Cross Blue Shield of Texas" [ref=e254]
                - cell "BCBS-2025-9003" [ref=e255]
                - cell "Paul Collins" [ref=e256]
                - cell "Health - Individual" [ref=e257]
                - cell "Renewal" [ref=e258]:
                  - generic [ref=e259]: Renewal
                - cell "$1,140.00" [ref=e260]
                - cell "—" [ref=e261]
                - cell "$22.80" [ref=e262]
                - cell "—" [ref=e263]
                - cell "$0.00" [ref=e264]
                - cell "$22.80" [ref=e265]
                - cell [ref=e266]:
                  - img [ref=e267]
              - row "Jun 5, 2026 Blue Cross Blue Shield of Texas BCBS-2025-9002 Carol Edwards Small Group Renewal $7,200.00 — $252.00 Sarah Chen $151.20 $100.80" [ref=e269] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e270]
                - cell "Blue Cross Blue Shield of Texas" [ref=e271]
                - cell "BCBS-2025-9002" [ref=e272]
                - cell "Carol Edwards" [ref=e273]
                - cell "Small Group" [ref=e274]
                - cell "Renewal" [ref=e275]:
                  - generic [ref=e276]: Renewal
                - cell "$7,200.00" [ref=e277]
                - cell "—" [ref=e278]
                - cell "$252.00" [ref=e279]
                - cell "Sarah Chen" [ref=e280]
                - cell "$151.20" [ref=e281]
                - cell "$100.80" [ref=e282]
                - cell [ref=e283]:
                  - img [ref=e284]
              - row "Jun 5, 2026 Blue Cross Blue Shield of Texas BCBS-2025-9001 Donald Evans Health - Individual Renewal $1,320.00 — $26.40 — $0.00 $26.40" [ref=e286] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e287]
                - cell "Blue Cross Blue Shield of Texas" [ref=e288]
                - cell "BCBS-2025-9001" [ref=e289]
                - cell "Donald Evans" [ref=e290]
                - cell "Health - Individual" [ref=e291]
                - cell "Renewal" [ref=e292]:
                  - generic [ref=e293]: Renewal
                - cell "$1,320.00" [ref=e294]
                - cell "—" [ref=e295]
                - cell "$26.40" [ref=e296]
                - cell "—" [ref=e297]
                - cell "$0.00" [ref=e298]
                - cell "$26.40" [ref=e299]
                - cell [ref=e300]:
                  - img [ref=e301]
              - row "Jun 5, 2026 Blue Cross Blue Shield of Texas BCBS-2026-1005 Susan Reed Health - Individual New Business $1,470.00 — $58.80 — $0.00 $58.80" [ref=e303] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e304]
                - cell "Blue Cross Blue Shield of Texas" [ref=e305]
                - cell "BCBS-2026-1005" [ref=e306]
                - cell "Susan Reed" [ref=e307]
                - cell "Health - Individual" [ref=e308]
                - cell "New Business" [ref=e309]:
                  - generic [ref=e310]: New Business
                - cell "$1,470.00" [ref=e311]
                - cell "—" [ref=e312]
                - cell "$58.80" [ref=e313]
                - cell "—" [ref=e314]
                - cell "$0.00" [ref=e315]
                - cell "$58.80" [ref=e316]
                - cell [ref=e317]:
                  - img [ref=e318]
              - row "Jun 5, 2026 Blue Cross Blue Shield of Texas BCBS-2026-1003 Barbara Morris Small Group New Business $9,000.00 — $450.00 — $0.00 $450.00" [ref=e320] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e321]
                - cell "Blue Cross Blue Shield of Texas" [ref=e322]
                - cell "BCBS-2026-1003" [ref=e323]
                - cell "Barbara Morris" [ref=e324]
                - cell "Small Group" [ref=e325]
                - cell "New Business" [ref=e326]:
                  - generic [ref=e327]: New Business
                - cell "$9,000.00" [ref=e328]
                - cell "—" [ref=e329]
                - cell "$450.00" [ref=e330]
                - cell "—" [ref=e331]
                - cell "$0.00" [ref=e332]
                - cell "$450.00" [ref=e333]
                - cell [ref=e334]:
                  - img [ref=e335]
              - row "Jun 5, 2026 Humana HUM-2025-7003 Ruth Campbell Part D Renewal $0.00 — $3.58 — $0.00 $3.58" [ref=e337] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e338]
                - cell "Humana" [ref=e339]
                - cell "HUM-2025-7003" [ref=e340]
                - cell "Ruth Campbell" [ref=e341]
                - cell "Part D" [ref=e342]
                - cell "Renewal" [ref=e343]:
                  - generic [ref=e344]: Renewal
                - cell "$0.00" [ref=e345]
                - cell "—" [ref=e346]
                - cell "$3.58" [ref=e347]
                - cell "—" [ref=e348]
                - cell "$0.00" [ref=e349]
                - cell "$3.58" [ref=e350]
                - cell [ref=e351]:
                  - img [ref=e352]
              - row "Jun 5, 2026 Humana HUM-2026-8006 Jean Phillips Medicare Advantage New Business $0.00 — $47.75 — $0.00 $47.75" [ref=e354] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e355]
                - cell "Humana" [ref=e356]
                - cell "HUM-2026-8006" [ref=e357]
                - cell "Jean Phillips" [ref=e358]
                - cell "Medicare Advantage" [ref=e359]
                - cell "New Business" [ref=e360]:
                  - generic [ref=e361]: New Business
                - cell "$0.00" [ref=e362]
                - cell "—" [ref=e363]
                - cell "$47.75" [ref=e364]
                - cell "—" [ref=e365]
                - cell "$0.00" [ref=e366]
                - cell "$47.75" [ref=e367]
                - cell [ref=e368]:
                  - img [ref=e369]
              - row "Jun 5, 2026 Humana HUM-2026-8005 Carl Turner Part D New Business $0.00 — $7.25 — $0.00 $7.25" [ref=e371] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e372]
                - cell "Humana" [ref=e373]
                - cell "HUM-2026-8005" [ref=e374]
                - cell "Carl Turner" [ref=e375]
                - cell "Part D" [ref=e376]
                - cell "New Business" [ref=e377]:
                  - generic [ref=e378]: New Business
                - cell "$0.00" [ref=e379]
                - cell "—" [ref=e380]
                - cell "$7.25" [ref=e381]
                - cell "—" [ref=e382]
                - cell "$0.00" [ref=e383]
                - cell "$7.25" [ref=e384]
                - cell [ref=e385]:
                  - img [ref=e386]
              - row "Jun 5, 2026 Humana HUM-2026-8004 Harold Mitchell Medicare Advantage New Business $0.00 — $47.75 — $0.00 $47.75" [ref=e388] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e389]
                - cell "Humana" [ref=e390]
                - cell "HUM-2026-8004" [ref=e391]
                - cell "Harold Mitchell" [ref=e392]
                - cell "Medicare Advantage" [ref=e393]
                - cell "New Business" [ref=e394]:
                  - generic [ref=e395]: New Business
                - cell "$0.00" [ref=e396]
                - cell "—" [ref=e397]
                - cell "$47.75" [ref=e398]
                - cell "—" [ref=e399]
                - cell "$0.00" [ref=e400]
                - cell "$47.75" [ref=e401]
                - cell [ref=e402]:
                  - img [ref=e403]
              - row "Jun 5, 2026 Humana HUM-2026-8001 Frank Adams Medicare Advantage New Business $0.00 — $47.75 — $0.00 $47.75" [ref=e405] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e406]
                - cell "Humana" [ref=e407]
                - cell "HUM-2026-8001" [ref=e408]
                - cell "Frank Adams" [ref=e409]
                - cell "Medicare Advantage" [ref=e410]
                - cell "New Business" [ref=e411]:
                  - generic [ref=e412]: New Business
                - cell "$0.00" [ref=e413]
                - cell "—" [ref=e414]
                - cell "$47.75" [ref=e415]
                - cell "—" [ref=e416]
                - cell "$0.00" [ref=e417]
                - cell "$47.75" [ref=e418]
                - cell [ref=e419]:
                  - img [ref=e420]
              - row "Jun 5, 2026 Humana HUM-2026-8002 Virginia Baker Part D New Business $0.00 — $7.25 — $0.00 $7.25" [ref=e422] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e423]
                - cell "Humana" [ref=e424]
                - cell "HUM-2026-8002" [ref=e425]
                - cell "Virginia Baker" [ref=e426]
                - cell "Part D" [ref=e427]
                - cell "New Business" [ref=e428]:
                  - generic [ref=e429]: New Business
                - cell "$0.00" [ref=e430]
                - cell "—" [ref=e431]
                - cell "$7.25" [ref=e432]
                - cell "—" [ref=e433]
                - cell "$0.00" [ref=e434]
                - cell "$7.25" [ref=e435]
                - cell [ref=e436]:
                  - img [ref=e437]
              - row "Jun 5, 2026 Humana HUM-2026-8003 Arthur Nelson Medicare Advantage New Business $0.00 — $47.75 — $0.00 $47.75" [ref=e439] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e440]
                - cell "Humana" [ref=e441]
                - cell "HUM-2026-8003" [ref=e442]
                - cell "Arthur Nelson" [ref=e443]
                - cell "Medicare Advantage" [ref=e444]
                - cell "New Business" [ref=e445]:
                  - generic [ref=e446]: New Business
                - cell "$0.00" [ref=e447]
                - cell "—" [ref=e448]
                - cell "$47.75" [ref=e449]
                - cell "—" [ref=e450]
                - cell "$0.00" [ref=e451]
                - cell "$47.75" [ref=e452]
                - cell [ref=e453]:
                  - img [ref=e454]
              - row "Jun 5, 2026 Humana HUM-2025-7002 Betty Scott Medicare Advantage Renewal $0.00 — $23.92 — $0.00 $23.92" [ref=e456] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e457]
                - cell "Humana" [ref=e458]
                - cell "HUM-2025-7002" [ref=e459]
                - cell "Betty Scott" [ref=e460]
                - cell "Medicare Advantage" [ref=e461]
                - cell "Renewal" [ref=e462]:
                  - generic [ref=e463]: Renewal
                - cell "$0.00" [ref=e464]
                - cell "—" [ref=e465]
                - cell "$23.92" [ref=e466]
                - cell "—" [ref=e467]
                - cell "$0.00" [ref=e468]
                - cell "$23.92" [ref=e469]
                - cell [ref=e470]:
                  - img [ref=e471]
              - row "Jun 5, 2026 Humana HUM-2025-7001 Edward King Medicare Advantage Renewal $0.00 — $23.92 — $0.00 $23.92" [ref=e473] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e474]
                - cell "Humana" [ref=e475]
                - cell "HUM-2025-7001" [ref=e476]
                - cell "Edward King" [ref=e477]
                - cell "Medicare Advantage" [ref=e478]
                - cell "Renewal" [ref=e479]:
                  - generic [ref=e480]: Renewal
                - cell "$0.00" [ref=e481]
                - cell "—" [ref=e482]
                - cell "$23.92" [ref=e483]
                - cell "—" [ref=e484]
                - cell "$0.00" [ref=e485]
                - cell "$23.92" [ref=e486]
                - cell [ref=e487]:
                  - img [ref=e488]
              - row "Jun 5, 2026 Mutual of Omaha MO-2025-5005 Frances Robinson Medicare Supplement Renewal $260.00 — $26.00 — $0.00 $26.00" [ref=e490] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e491]
                - cell "Mutual of Omaha" [ref=e492]
                - cell "MO-2025-5005" [ref=e493]
                - cell "Frances Robinson" [ref=e494]
                - cell "Medicare Supplement" [ref=e495]
                - cell "Renewal" [ref=e496]:
                  - generic [ref=e497]: Renewal
                - cell "$260.00" [ref=e498]
                - cell "—" [ref=e499]
                - cell "$26.00" [ref=e500]
                - cell "—" [ref=e501]
                - cell "$0.00" [ref=e502]
                - cell "$26.00" [ref=e503]
                - cell [ref=e504]:
                  - img [ref=e505]
              - row "Jun 5, 2026 Mutual of Omaha MO-2025-5001 William Davis Term Life Renewal $100.00 — $5.00 Mike Johnson $2.50 $2.50" [ref=e507] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e508]
                - cell "Mutual of Omaha" [ref=e509]
                - cell "MO-2025-5001" [ref=e510]
                - cell "William Davis" [ref=e511]
                - cell "Term Life" [ref=e512]
                - cell "Renewal" [ref=e513]:
                  - generic [ref=e514]: Renewal
                - cell "$100.00" [ref=e515]
                - cell "—" [ref=e516]
                - cell "$5.00" [ref=e517]
                - cell "Mike Johnson" [ref=e518]
                - cell "$2.50" [ref=e519]
                - cell "$2.50" [ref=e520]
                - cell [ref=e521]:
                  - img [ref=e522]
              - row "Jun 5, 2026 Mutual of Omaha MO-2025-5002 Elizabeth Taylor Whole Life Renewal $300.00 — $9.00 Sarah Chen $5.40 $3.60" [ref=e524] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e525]
                - cell "Mutual of Omaha" [ref=e526]
                - cell "MO-2025-5002" [ref=e527]
                - cell "Elizabeth Taylor" [ref=e528]
                - cell "Whole Life" [ref=e529]
                - cell "Renewal" [ref=e530]:
                  - generic [ref=e531]: Renewal
                - cell "$300.00" [ref=e532]
                - cell "—" [ref=e533]
                - cell "$9.00" [ref=e534]
                - cell "Sarah Chen" [ref=e535]
                - cell "$5.40" [ref=e536]
                - cell "$3.60" [ref=e537]
                - cell [ref=e538]:
                  - img [ref=e539]
              - row "Jun 5, 2026 Mutual of Omaha MO-2025-5003 Richard Moore Disability Renewal $200.00 — $16.00 — $0.00 $16.00" [ref=e541] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e542]
                - cell "Mutual of Omaha" [ref=e543]
                - cell "MO-2025-5003" [ref=e544]
                - cell "Richard Moore" [ref=e545]
                - cell "Disability" [ref=e546]
                - cell "Renewal" [ref=e547]:
                  - generic [ref=e548]: Renewal
                - cell "$200.00" [ref=e549]
                - cell "—" [ref=e550]
                - cell "$16.00" [ref=e551]
                - cell "—" [ref=e552]
                - cell "$0.00" [ref=e553]
                - cell "$16.00" [ref=e554]
                - cell [ref=e555]:
                  - img [ref=e556]
              - row "Jun 5, 2026 Mutual of Omaha MO-2025-5004 Dorothy Clark Medicare Supplement Renewal $240.00 — $24.00 — $0.00 $24.00" [ref=e558] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e559]
                - cell "Mutual of Omaha" [ref=e560]
                - cell "MO-2025-5004" [ref=e561]
                - cell "Dorothy Clark" [ref=e562]
                - cell "Medicare Supplement" [ref=e563]
                - cell "Renewal" [ref=e564]:
                  - generic [ref=e565]: Renewal
                - cell "$240.00" [ref=e566]
                - cell "—" [ref=e567]
                - cell "$24.00" [ref=e568]
                - cell "—" [ref=e569]
                - cell "$0.00" [ref=e570]
                - cell "$24.00" [ref=e571]
                - cell [ref=e572]:
                  - img [ref=e573]
              - row "Jun 5, 2026 Mutual of Omaha MO-2026-6001 Charles Harris Term Life New Business $80.00 — $44.00 Mike Johnson $22.00 $22.00" [ref=e575] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e576]
                - cell "Mutual of Omaha" [ref=e577]
                - cell "MO-2026-6001" [ref=e578]
                - cell "Charles Harris" [ref=e579]
                - cell "Term Life" [ref=e580]
                - cell "New Business" [ref=e581]:
                  - generic [ref=e582]: New Business
                - cell "$80.00" [ref=e583]
                - cell "—" [ref=e584]
                - cell "$44.00" [ref=e585]
                - cell "Mike Johnson" [ref=e586]
                - cell "$22.00" [ref=e587]
                - cell "$22.00" [ref=e588]
                - cell [ref=e589]:
                  - img [ref=e590]
              - row "Jun 5, 2026 Mutual of Omaha MO-2026-6002 Margaret White Whole Life New Business $400.00 — $200.00 — $0.00 $200.00" [ref=e592] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e593]
                - cell "Mutual of Omaha" [ref=e594]
                - cell "MO-2026-6002" [ref=e595]
                - cell "Margaret White" [ref=e596]
                - cell "Whole Life" [ref=e597]
                - cell "New Business" [ref=e598]:
                  - generic [ref=e599]: New Business
                - cell "$400.00" [ref=e600]
                - cell "—" [ref=e601]
                - cell "$200.00" [ref=e602]
                - cell "—" [ref=e603]
                - cell "$0.00" [ref=e604]
                - cell "$200.00" [ref=e605]
                - cell [ref=e606]:
                  - img [ref=e607]
              - row "Jun 5, 2026 Mutual of Omaha MO-2026-6003 Joseph Lewis Disability New Business $150.00 — $60.00 — $0.00 $60.00" [ref=e609] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e610]
                - cell "Mutual of Omaha" [ref=e611]
                - cell "MO-2026-6003" [ref=e612]
                - cell "Joseph Lewis" [ref=e613]
                - cell "Disability" [ref=e614]
                - cell "New Business" [ref=e615]:
                  - generic [ref=e616]: New Business
                - cell "$150.00" [ref=e617]
                - cell "—" [ref=e618]
                - cell "$60.00" [ref=e619]
                - cell "—" [ref=e620]
                - cell "$0.00" [ref=e621]
                - cell "$60.00" [ref=e622]
                - cell [ref=e623]:
                  - img [ref=e624]
              - row "Jun 5, 2026 Mutual of Omaha MO-2026-6004 Helen Young Medicare Supplement New Business $220.00 — $48.40 — $0.00 $48.40" [ref=e626] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e627]
                - cell "Mutual of Omaha" [ref=e628]
                - cell "MO-2026-6004" [ref=e629]
                - cell "Helen Young" [ref=e630]
                - cell "Medicare Supplement" [ref=e631]
                - cell "New Business" [ref=e632]:
                  - generic [ref=e633]: New Business
                - cell "$220.00" [ref=e634]
                - cell "—" [ref=e635]
                - cell "$48.40" [ref=e636]
                - cell "—" [ref=e637]
                - cell "$0.00" [ref=e638]
                - cell "$48.40" [ref=e639]
                - cell [ref=e640]:
                  - img [ref=e641]
              - row "Jun 5, 2026 Aetna AET-2026-4002 Daniel Brown Dental New Business $70.00 — $7.00 — $0.00 $7.00" [ref=e643] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e644]
                - cell "Aetna" [ref=e645]
                - cell "AET-2026-4002" [ref=e646]
                - cell "Daniel Brown" [ref=e647]
                - cell "Dental" [ref=e648]
                - cell "New Business" [ref=e649]:
                  - generic [ref=e650]: New Business
                - cell "$70.00" [ref=e651]
                - cell "—" [ref=e652]
                - cell "$7.00" [ref=e653]
                - cell "—" [ref=e654]
                - cell "$0.00" [ref=e655]
                - cell "$7.00" [ref=e656]
                - cell [ref=e657]:
                  - img [ref=e658]
              - row "Jun 5, 2026 Aetna AET-2026-4001 Laura Martinez Health - Individual New Business $500.00 — $22.50 Mike Johnson $11.25 $11.25" [ref=e660] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e661]
                - cell "Aetna" [ref=e662]
                - cell "AET-2026-4001" [ref=e663]
                - cell "Laura Martinez" [ref=e664]
                - cell "Health - Individual" [ref=e665]
                - cell "New Business" [ref=e666]:
                  - generic [ref=e667]: New Business
                - cell "$500.00" [ref=e668]
                - cell "—" [ref=e669]
                - cell "$22.50" [ref=e670]
                - cell "Mike Johnson" [ref=e671]
                - cell "$11.25" [ref=e672]
                - cell "$11.25" [ref=e673]
                - cell [ref=e674]:
                  - img [ref=e675]
              - row "Jun 5, 2026 Aetna AET-2025-3005 Nancy Rivera Dental Renewal $80.00 — $8.00 — $0.00 $8.00" [ref=e677] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e678]
                - cell "Aetna" [ref=e679]
                - cell "AET-2025-3005" [ref=e680]
                - cell "Nancy Rivera" [ref=e681]
                - cell "Dental" [ref=e682]
                - cell "Renewal" [ref=e683]:
                  - generic [ref=e684]: Renewal
                - cell "$80.00" [ref=e685]
                - cell "—" [ref=e686]
                - cell "$8.00" [ref=e687]
                - cell "—" [ref=e688]
                - cell "$0.00" [ref=e689]
                - cell "$8.00" [ref=e690]
                - cell [ref=e691]:
                  - img [ref=e692]
              - row "Jun 5, 2026 Aetna AET-2025-3004 Christopher Hall Health - Individual New Business $700.00 — $31.50 — $0.00 $31.50" [ref=e694] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e695]
                - cell "Aetna" [ref=e696]
                - cell "AET-2025-3004" [ref=e697]
                - cell "Christopher Hall" [ref=e698]
                - cell "Health - Individual" [ref=e699]
                - cell "New Business" [ref=e700]:
                  - generic [ref=e701]: New Business
                - cell "$700.00" [ref=e702]
                - cell "—" [ref=e703]
                - cell "$31.50" [ref=e704]
                - cell "—" [ref=e705]
                - cell "$0.00" [ref=e706]
                - cell "$31.50" [ref=e707]
                - cell [ref=e708]:
                  - img [ref=e709]
              - row "Jun 5, 2026 Aetna AET-2025-3003 Jennifer Cox Vision Renewal $30.00 — $2.40 — $0.00 $2.40" [ref=e711] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e712]
                - cell "Aetna" [ref=e713]
                - cell "AET-2025-3003" [ref=e714]
                - cell "Jennifer Cox" [ref=e715]
                - cell "Vision" [ref=e716]
                - cell "Renewal" [ref=e717]:
                  - generic [ref=e718]: Renewal
                - cell "$30.00" [ref=e719]
                - cell "—" [ref=e720]
                - cell "$2.40" [ref=e721]
                - cell "—" [ref=e722]
                - cell "$0.00" [ref=e723]
                - cell "$2.40" [ref=e724]
                - cell [ref=e725]:
                  - img [ref=e726]
              - row "Jun 5, 2026 Aetna AET-2025-3002 Thomas Wright Dental Renewal $60.00 — $6.00 Sarah Chen $3.60 $2.40" [ref=e728] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e729]
                - cell "Aetna" [ref=e730]
                - cell "AET-2025-3002" [ref=e731]
                - cell "Thomas Wright" [ref=e732]
                - cell "Dental" [ref=e733]
                - cell "Renewal" [ref=e734]:
                  - generic [ref=e735]: Renewal
                - cell "$60.00" [ref=e736]
                - cell "—" [ref=e737]
                - cell "$6.00" [ref=e738]
                - cell "Sarah Chen" [ref=e739]
                - cell "$3.60" [ref=e740]
                - cell "$2.40" [ref=e741]
                - cell [ref=e742]:
                  - img [ref=e743]
              - row "Jun 5, 2026 Aetna AET-2025-3001 Michelle Park Health - Individual Renewal $450.00 — $22.50 Sarah Chen $13.50 $9.00" [ref=e745] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e746]
                - cell "Aetna" [ref=e747]
                - cell "AET-2025-3001" [ref=e748]
                - cell "Michelle Park" [ref=e749]
                - cell "Health - Individual" [ref=e750]
                - cell "Renewal" [ref=e751]:
                  - generic [ref=e752]: Renewal
                - cell "$450.00" [ref=e753]
                - cell "—" [ref=e754]
                - cell "$22.50" [ref=e755]
                - cell "Sarah Chen" [ref=e756]
                - cell "$13.50" [ref=e757]
                - cell "$9.00" [ref=e758]
                - cell [ref=e759]:
                  - img [ref=e760]
              - row "Jun 5, 2026 UnitedHealthcare UHC-2025-1001 James Wilson Health - Individual Renewal $400.00 — $20.00 Sarah Chen $12.00 $8.00" [ref=e762] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e763]
                - cell "UnitedHealthcare" [ref=e764]
                - cell "UHC-2025-1001" [ref=e765]
                - cell "James Wilson" [ref=e766]
                - cell "Health - Individual" [ref=e767]
                - cell "Renewal" [ref=e768]:
                  - generic [ref=e769]: Renewal
                - cell "$400.00" [ref=e770]
                - cell "—" [ref=e771]
                - cell "$20.00" [ref=e772]
                - cell "Sarah Chen" [ref=e773]
                - cell "$12.00" [ref=e774]
                - cell "$8.00" [ref=e775]
                - cell [ref=e776]:
                  - img [ref=e777]
              - row "Jun 5, 2026 UnitedHealthcare UHC-2025-1002 Maria Santos Health - Individual Renewal $520.00 — $26.00 Sarah Chen $15.60 $10.40" [ref=e779] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e780]
                - cell "UnitedHealthcare" [ref=e781]
                - cell "UHC-2025-1002" [ref=e782]
                - cell "Maria Santos" [ref=e783]
                - cell "Health - Individual" [ref=e784]
                - cell "Renewal" [ref=e785]:
                  - generic [ref=e786]: Renewal
                - cell "$520.00" [ref=e787]
                - cell "—" [ref=e788]
                - cell "$26.00" [ref=e789]
                - cell "Sarah Chen" [ref=e790]
                - cell "$15.60" [ref=e791]
                - cell "$10.40" [ref=e792]
                - cell [ref=e793]:
                  - img [ref=e794]
              - row "Jun 5, 2026 UnitedHealthcare UHC-2026-2002 Brian Mitchell Medicare Advantage New Business $0.00 — $47.75 Mike Johnson $31.04 $16.71" [ref=e796] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e797]
                - cell "UnitedHealthcare" [ref=e798]
                - cell "UHC-2026-2002" [ref=e799]
                - cell "Brian Mitchell" [ref=e800]
                - cell "Medicare Advantage" [ref=e801]
                - cell "New Business" [ref=e802]:
                  - generic [ref=e803]: New Business
                - cell "$0.00" [ref=e804]
                - cell "—" [ref=e805]
                - cell "$47.75" [ref=e806]
                - cell "Mike Johnson" [ref=e807]
                - cell "$31.04" [ref=e808]
                - cell "$16.71" [ref=e809]
                - cell [ref=e810]:
                  - img [ref=e811]
              - row "Jun 5, 2026 UnitedHealthcare UHC-2026-2001 Amanda Foster Health - Individual New Business $425.00 — $21.25 Mike Johnson $13.81 $7.44" [ref=e813] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e814]
                - cell "UnitedHealthcare" [ref=e815]
                - cell "UHC-2026-2001" [ref=e816]
                - cell "Amanda Foster" [ref=e817]
                - cell "Health - Individual" [ref=e818]
                - cell "New Business" [ref=e819]:
                  - generic [ref=e820]: New Business
                - cell "$425.00" [ref=e821]
                - cell "—" [ref=e822]
                - cell "$21.25" [ref=e823]
                - cell "Mike Johnson" [ref=e824]
                - cell "$13.81" [ref=e825]
                - cell "$7.44" [ref=e826]
                - cell [ref=e827]:
                  - img [ref=e828]
              - row "Jun 5, 2026 UnitedHealthcare UHC-2025-1007 Sandra Lee Health - Individual Renewal $650.00 — $32.50 — $0.00 $32.50" [ref=e830] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e831]
                - cell "UnitedHealthcare" [ref=e832]
                - cell "UHC-2025-1007" [ref=e833]
                - cell "Sandra Lee" [ref=e834]
                - cell "Health - Individual" [ref=e835]
                - cell "Renewal" [ref=e836]:
                  - generic [ref=e837]: Renewal
                - cell "$650.00" [ref=e838]
                - cell "—" [ref=e839]
                - cell "$32.50" [ref=e840]
                - cell "—" [ref=e841]
                - cell "$0.00" [ref=e842]
                - cell "$32.50" [ref=e843]
                - cell [ref=e844]:
                  - img [ref=e845]
              - row "Jun 5, 2026 UnitedHealthcare UHC-2025-1006 Kevin Nguyen Health - Individual Renewal $350.00 — $17.50 — $0.00 $17.50" [ref=e847] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e848]
                - cell "UnitedHealthcare" [ref=e849]
                - cell "UHC-2025-1006" [ref=e850]
                - cell "Kevin Nguyen" [ref=e851]
                - cell "Health - Individual" [ref=e852]
                - cell "Renewal" [ref=e853]:
                  - generic [ref=e854]: Renewal
                - cell "$350.00" [ref=e855]
                - cell "—" [ref=e856]
                - cell "$17.50" [ref=e857]
                - cell "—" [ref=e858]
                - cell "$0.00" [ref=e859]
                - cell "$17.50" [ref=e860]
                - cell [ref=e861]:
                  - img [ref=e862]
              - row "Jun 5, 2026 UnitedHealthcare UHC-2025-1005 David Thompson Health - Individual Renewal $300.00 — $15.00 — $0.00 $15.00" [ref=e864] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e865]
                - cell "UnitedHealthcare" [ref=e866]
                - cell "UHC-2025-1005" [ref=e867]
                - cell "David Thompson" [ref=e868]
                - cell "Health - Individual" [ref=e869]
                - cell "Renewal" [ref=e870]:
                  - generic [ref=e871]: Renewal
                - cell "$300.00" [ref=e872]
                - cell "—" [ref=e873]
                - cell "$15.00" [ref=e874]
                - cell "—" [ref=e875]
                - cell "$0.00" [ref=e876]
                - cell "$15.00" [ref=e877]
                - cell [ref=e878]:
                  - img [ref=e879]
              - row "Jun 5, 2026 UnitedHealthcare UHC-2025-1003 Robert Chen Medicare Advantage Renewal $0.00 — $23.92 — $0.00 $23.92" [ref=e881] [cursor=pointer]:
                - cell "Jun 5, 2026" [ref=e882]
                - cell "UnitedHealthcare" [ref=e883]
                - cell "UHC-2025-1003" [ref=e884]
                - cell "Robert Chen" [ref=e885]
                - cell "Medicare Advantage" [ref=e886]
                - cell "Renewal" [ref=e887]:
                  - generic [ref=e888]: Renewal
                - cell "$0.00" [ref=e889]
                - cell "—" [ref=e890]
                - cell "$23.92" [ref=e891]
                - cell "—" [ref=e892]
                - cell "$0.00" [ref=e893]
                - cell "$23.92" [ref=e894]
                - cell [ref=e895]:
                  - img [ref=e896]
            - rowgroup [ref=e898]:
              - 'row "Filtered Totals: $3,059.94 $301.70 $2,758.24" [ref=e899]':
                - cell "Filtered Totals:" [ref=e900]
                - cell "$3,059.94" [ref=e901]
                - cell [ref=e902]
                - cell "$301.70" [ref=e903]
                - cell "$2,758.24" [ref=e904]
                - cell [ref=e905]
  - region "Notifications alt+T"
  - button "Open Next.js Dev Tools" [ref=e911] [cursor=pointer]:
    - img [ref=e912]
  - alert [ref=e915]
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
  43  |     await expect(page.getByText('-$125.00')).toBeVisible();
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
> 99  |     await expect(page.getByText('$250.00')).toBeVisible();
      |                                             ^ Error: expect(locator).toBeVisible() failed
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
  144 |     await page.getByRole('option', { name: 'Active' }).click();
  145 |     
  146 |     await page.getByRole('button', { name: 'Create Policy' }).click();
  147 |     
  148 |     await expect(page.getByText(/already exists/i)).toBeVisible();
  149 |   });
  150 | 
  151 |   test('Test Archive a Carrier', async ({ page }) => {
  152 |     test.setTimeout(60000);
  153 |     await page.goto('/carriers');
  154 |     
  155 |     const uhcCard = page.locator('.bg-white').filter({ has: page.getByRole('heading', { name: 'UnitedHealthcare' }) });
  156 |     await uhcCard.getByRole('button').first().click();
  157 |     
  158 |     await page.getByRole('button', { name: /Archive Carrier/i }).click();
  159 |     
  160 |     await expect(page.getByRole('dialog')).toBeVisible();
  161 |     await page.getByRole('button', { name: /^Archive$/i }).click();
  162 |     
  163 |     await expect(page.getByText(/Cannot archive carrier with active policies/i)).toBeVisible();
  164 |     await page.getByRole('button', { name: 'Cancel' }).click(); // close the dialog
  165 |     
  166 |     await page.goto('/carriers');
  167 |     await page.getByRole('button', { name: 'Add Carrier' }).click();
  168 |     await page.getByLabel('Name').fill('Dummy Test Carrier');
  169 |     await page.getByRole('button', { name: 'Health' }).click(); // Select LOB
  170 |     await page.getByRole('button', { name: 'Create Carrier' }).click();
  171 |     
  172 |     // Wait for the automatic redirect instead of forcing it which might abort the request
  173 |     await expect(page).toHaveURL(/.*\/carriers.*/, { timeout: 15000 });
  174 |     
  175 |     const dummyCard = page.locator('.bg-white').filter({ has: page.getByRole('heading', { name: 'Dummy Test Carrier' }) });
  176 |     await dummyCard.getByRole('button').first().click(); // Edit
  177 |     
  178 |     await page.getByRole('button', { name: /Archive Carrier/i }).click();
  179 |     await expect(page.getByRole('dialog')).toBeVisible();
  180 |     await page.getByRole('button', { name: /^Archive$/i }).click();
  181 |     
  182 |     await expect(page.getByText('Carrier archived')).toBeVisible();
  183 |   });
  184 | 
  185 |   test('Test Producer Commission Statements (PDF)', async ({ page }) => {
  186 |     test.setTimeout(60000);
  187 |     await page.goto('/producers');
  188 |     await page.getByText('Sarah Chen').first().click();
  189 |     
  190 |     const downloadPromise = page.waitForEvent('download');
  191 |     await page.getByRole('button', { name: 'PDF' }).first().click();
  192 |     
  193 |     const download = await downloadPromise;
  194 |     expect(download.suggestedFilename()).toContain('.pdf');
  195 |     
  196 |     // Save the downloaded PDF and parse it
  197 |     const downloadPath = await download.path();
  198 |     const dataBuffer = fs.readFileSync(downloadPath);
  199 |     const parser = new PDFParse({ data: dataBuffer });
```