# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: phase-11-edge-cases.spec.ts >> Phase 11: Edge Cases & Stress Testing >> Test Override Payment
- Location: tests/phase-11-edge-cases.spec.ts:76:7

# Error details

```
Test timeout of 120000ms exceeded.
```

```
Error: locator.click: Test timeout of 120000ms exceeded.
Call log:
  - waiting for getByRole('button', { name: 'Confirm Statement' })
    - locator resolved to <button disabled class="px-8 py-3 text-sm font-bold rounded-xl transition-all duration-200 bg-slate-200 text-slate-400 cursor-not-allowed shadow-none">Confirm Statement (0 rows)</button>
  - attempting click action
    2 × waiting for element to be visible, enabled and stable
      - element is not enabled
    - retrying click action
    - waiting 20ms
    2 × waiting for element to be visible, enabled and stable
      - element is not enabled
    - retrying click action
      - waiting 100ms
    198 × waiting for element to be visible, enabled and stable
        - element is not enabled
      - retrying click action
        - waiting 500ms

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
          - link "Missing Payments" [ref=e37] [cursor=pointer]:
            - /url: /missing
            - img [ref=e38]
            - generic [ref=e40]: Missing Payments
          - link "Producers" [ref=e41] [cursor=pointer]:
            - /url: /producers
            - img [ref=e42]
            - generic [ref=e47]: Producers
          - link "Reports" [ref=e48] [cursor=pointer]:
            - /url: /reports
            - img [ref=e49]
            - generic [ref=e50]: Reports
          - link "Settings" [ref=e52] [cursor=pointer]:
            - /url: /settings
            - img [ref=e53]
            - generic [ref=e56]: Settings
          - button "Take a Tour" [ref=e57]:
            - img [ref=e58]
            - generic [ref=e61]: Take a Tour
    - generic [ref=e62]:
      - banner [ref=e63]:
        - heading "CommiFlow" [level=1] [ref=e65]
        - generic [ref=e66]:
          - button "Upcoming renewals" [ref=e67]:
            - img [ref=e68]
          - button "PT Playwright Tester playwright_test_user@example.com" [ref=e71]:
            - generic [ref=e72]: PT
            - generic [ref=e73]:
              - generic [ref=e74]: Playwright Tester
              - generic [ref=e75]: playwright_test_user@example.com
            - img [ref=e76]
      - main [ref=e78]:
        - generic [ref=e79]:
          - generic [ref=e80]:
            - link [ref=e81] [cursor=pointer]:
              - /url: /statements
              - img [ref=e82]
            - generic [ref=e84]:
              - heading "Upload Statement" [level=1] [ref=e85]
              - paragraph [ref=e86]: Upload a carrier commission statement for AI-powered parsing
          - generic [ref=e87]:
            - generic [ref=e89]:
              - heading "Review Parsed Statement" [level=2] [ref=e90]
              - generic [ref=e91]:
                - generic [ref=e92]: Humana_Override.csv
                - generic [ref=e93]: ·
                - generic [ref=e94]: 2026-01
            - generic [ref=e95]:
              - generic [ref=e96]:
                - generic [ref=e97]: "0 rows parsed · Total: $0.00"
                - generic [ref=e98]:
                  - img [ref=e99]
                  - text: 0 matched
              - table [ref=e104]:
                - rowgroup [ref=e105]:
                  - row "# Policy Number Insured Name Product Type Premium Commission Payment Type Confidence Match Skip" [ref=e106]:
                    - columnheader "#" [ref=e107]
                    - columnheader "Policy Number" [ref=e108]
                    - columnheader "Insured Name" [ref=e109]
                    - columnheader "Product Type" [ref=e110]
                    - columnheader "Premium" [ref=e111]
                    - columnheader "Commission" [ref=e112]
                    - columnheader "Payment Type" [ref=e113]
                    - columnheader "Confidence" [ref=e114]
                    - columnheader "Match" [ref=e115]
                    - columnheader "Skip" [ref=e116]
                - rowgroup
              - button "Confirm Statement (0 rows)" [disabled] [ref=e118]
  - region "Notifications alt+T"
  - button "Open Next.js Dev Tools" [ref=e124] [cursor=pointer]:
    - img [ref=e125]
  - alert [ref=e128]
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
  21  |     test.setTimeout(120000);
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
  43  |     await expect(page.getByText('-$125.00').first()).toBeVisible({ timeout: 15000 });
  44  | 
  45  |     fs.unlinkSync(filePath);
  46  |   });
  47  | 
  48  |   test('Test Bonus Payment', async ({ page }) => {
  49  |     test.setTimeout(120000);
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
  71  |     await expect(page.getByText('$500.00').first()).toBeVisible({ timeout: 15000 });
  72  | 
  73  |     fs.unlinkSync(filePath);
  74  |   });
  75  | 
  76  |   test('Test Override Payment', async ({ page }) => {
  77  |     test.setTimeout(120000);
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
> 95  |     await page.getByRole('button', { name: 'Confirm Statement' }).click();
      |                                                                   ^ Error: locator.click: Test timeout of 120000ms exceeded.
  96  |     await expect(page.getByText(/Statement confirmed/i)).toBeVisible({ timeout: 45000 });
  97  |     await expect(page).toHaveURL(/.*\/ledger.*/, { timeout: 15000 });
  98  | 
  99  |     await expect(page.getByText('$250.00').first()).toBeVisible({ timeout: 15000 });
  100 | 
  101 |     fs.unlinkSync(filePath);
  102 |   });
  103 | 
  104 |   test('Test Adjustment Payment', async ({ page }) => {
  105 |     test.setTimeout(120000);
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
  133 |     test.setTimeout(120000);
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
  152 |     test.setTimeout(120000);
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
  186 |     test.setTimeout(120000);
  187 |     await page.goto('/producers');
  188 |     await page.getByText('Sarah Chen').first().click();
  189 |     
  190 |     const downloadPromise = page.waitForEvent('download');
  191 |     await page.getByRole('button', { name: 'PDF' }).first().click();
  192 |     
  193 |     const download = await downloadPromise;
  194 |     expect(download.suggestedFilename()).toContain('.pdf');
  195 |     
```