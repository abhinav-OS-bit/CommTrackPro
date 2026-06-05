import { test, expect } from '@playwright/test';
import * as dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config({ path: path.resolve(__dirname, '../../frontend/.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../../backend/.env') });

test.describe('Phase 8: Bulk Statements — All 5 Carriers', () => {
  test.use({ storageState: 'storageState.json' });

  test('Upload statements for Aetna, Mutual of Omaha, Humana, and BCBS', async ({ page }) => {
    test.setTimeout(300000); // 300 seconds, multiple uploads with reconciliation

    const statements = [
      {
        filename: 'Aetna_May_2026_Commission.csv',
        carrier: 'Aetna',
        period: 1, // 2026-05
        content: `Policy Number,Insured Name,Product Type,Premium,Commission,Payment Type
AET-2025-3001,Michelle Park,Health - Individual,450.00,22.50,RENEWAL
AET-2025-3002,Thomas Wright,Dental,60.00,6.00,RENEWAL
AET-2025-3003,Jennifer Cox,Vision,30.00,2.40,RENEWAL
AET-2025-3004,Christopher Hall,Health - Individual,700.00,31.50,NEW_BUSINESS
AET-2025-3005,Nancy Rivera,Dental,80.00,8.00,RENEWAL
AET-2026-4001,Laura Martinez,Health - Individual,500.00,22.50,NEW_BUSINESS
AET-2026-4002,Daniel Brown,Dental,70.00,7.00,NEW_BUSINESS`
      },
      {
        filename: 'MutualOfOmaha_May_2026_Commission.csv',
        carrier: 'Mutual of Omaha',
        period: 1, // 2026-05
        content: `Policy Number,Insured Name,Product Type,Premium,Commission,Payment Type
MO-2025-5001,William Davis,Term Life,100.00,5.00,RENEWAL
MO-2025-5002,Elizabeth Taylor,Whole Life,300.00,9.00,RENEWAL
MO-2025-5003,Richard Moore,Disability,200.00,16.00,RENEWAL
MO-2025-5004,Dorothy Clark,Medicare Supplement,240.00,24.00,RENEWAL
MO-2026-6001,Charles Harris,Term Life,80.00,44.00,NEW_BUSINESS
MO-2026-6002,Margaret White,Whole Life,400.00,200.00,NEW_BUSINESS
MO-2026-6003,Joseph Lewis,Disability,150.00,60.00,NEW_BUSINESS
MO-2025-5005,Frances Robinson,Medicare Supplement,260.00,26.00,RENEWAL
MO-2026-6004,Helen Young,Medicare Supplement,220.00,48.40,NEW_BUSINESS`
      },
      {
        filename: 'Humana_May_2026_Commission.csv',
        carrier: 'Humana',
        period: 1, // 2026-05
        content: `Policy Number,Insured Name,Product Type,Premium,Commission,Payment Type
HUM-2025-7001,Edward King,Medicare Advantage,0.00,23.92,RENEWAL
HUM-2025-7002,Betty Scott,Medicare Advantage,0.00,23.92,RENEWAL
HUM-2026-8001,Frank Adams,Medicare Advantage,0.00,47.75,NEW_BUSINESS
HUM-2026-8002,Virginia Baker,Part D,0.00,7.25,NEW_BUSINESS
HUM-2026-8003,Arthur Nelson,Medicare Advantage,0.00,47.75,NEW_BUSINESS
HUM-2025-7003,Ruth Campbell,Part D,0.00,3.58,RENEWAL
HUM-2026-8004,Harold Mitchell,Medicare Advantage,0.00,47.75,NEW_BUSINESS
HUM-2026-8005,Carl Turner,Part D,0.00,7.25,NEW_BUSINESS
HUM-2026-8006,Jean Phillips,Medicare Advantage,0.00,47.75,NEW_BUSINESS`
      },
      {
        filename: 'BCBS_Q2_2026_Commission.csv',
        carrier: 'Blue Cross Blue Shield of Texas',
        period: 1, // 2026-05 (Using same period for test simplicity unless Q2 is specific)
        content: `Policy Number,Insured Name,Product Type,Premium,Commission,Payment Type
BCBS-2025-9001,Donald Evans,Health - Individual,1320.00,26.40,RENEWAL
BCBS-2025-9002,Carol Edwards,Small Group,7200.00,252.00,RENEWAL
BCBS-2025-9003,Paul Collins,Health - Individual,1140.00,22.80,RENEWAL
BCBS-2026-1001,Janet Stewart,Small Group,10500.00,525.00,NEW_BUSINESS
BCBS-2026-1002,Mark Sanchez,Health - Individual,1680.00,67.20,NEW_BUSINESS
BCBS-2026-1003,Barbara Morris,Small Group,9000.00,450.00,NEW_BUSINESS
BCBS-2026-1004,Gary Rogers,Health - Individual,990.00,39.60,NEW_BUSINESS
BCBS-2026-1005,Susan Reed,Health - Individual,1470.00,58.80,NEW_BUSINESS`
      }
    ];

    for (const stmt of statements) {
      const filePath = path.join(__dirname, stmt.filename);
      fs.writeFileSync(filePath, stmt.content);

      await page.goto('/statements/upload');
      await expect(page.getByRole('heading', { name: 'Upload Statement' })).toBeVisible();
      
      await page.locator('input[type="file"]').setInputFiles(filePath);
      await page.locator('select').first().selectOption({ label: stmt.carrier });
      await page.locator('select').nth(1).selectOption({ index: stmt.period });
      
      await page.getByRole('button', { name: 'Upload & Parse' }).click();
      await expect(page.getByRole('heading', { name: 'Review Parsed Statement' })).toBeVisible({ timeout: 30000 });
      
      page.once('dialog', dialog => dialog.accept());
      await page.getByRole('button', { name: 'Confirm Statement' }).click();
      await expect(page.getByText(/Statement confirmed/i)).toBeVisible({ timeout: 45000 });
      await expect(page).toHaveURL(/.*\/ledger.*/, { timeout: 15000 });

      fs.unlinkSync(filePath);
    }
  });

  test('Upload unconfirmed UHC Statement (Leave in NEEDS_REVIEW)', async ({ page }) => {
    test.setTimeout(60000);
    const content = `Policy Number,Insured Name,Product Type,Premium,Commission,Payment Type
UHC-2025-1001,James Wilson,Health - Individual,400.00,20.00,RENEWAL
UHC-2025-1002,Maria Santos,Health - Individual,520.00,26.00,RENEWAL
UNKNOWN-9999,John Doe,Health - Individual,300.00,15.00,NEW_BUSINESS`;

    const filePath = path.join(__dirname, 'UHC_June_2026_Partial.csv');
    fs.writeFileSync(filePath, content);

    await page.goto('/statements/upload');
    await expect(page.getByRole('heading', { name: 'Upload Statement' })).toBeVisible();
    
    await page.locator('input[type="file"]').setInputFiles(filePath);
    await page.locator('select').first().selectOption({ label: 'UnitedHealthcare' });
    await page.locator('select').nth(1).selectOption({ index: 2 }); // June 2026
    
    await page.getByRole('button', { name: 'Upload & Parse' }).click();
    await expect(page.getByRole('heading', { name: 'Review Parsed Statement' })).toBeVisible({ timeout: 30000 });
    
    // Check that we have the 3 rows
    const tableRows = page.locator('tbody tr');
    await expect(tableRows).toHaveCount(3);

    // Verify it stays in NEEDS_REVIEW without confirming.
    await page.goto('/statements');
    await expect(page.locator('tbody').getByText('Needs Review').first()).toBeVisible({ timeout: 10000 });

    fs.unlinkSync(filePath);
  });
});
