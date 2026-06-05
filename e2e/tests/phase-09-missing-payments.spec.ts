import { test, expect } from '@playwright/test';
import * as dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../frontend/.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../../backend/.env') });

test.describe('Phase 9: Missing Payments & Reconciliation', () => {
  test.use({ storageState: 'storageState.json' });

  test('Verify expected missing payments exist', async ({ page }) => {
    test.setTimeout(60000);
    await page.goto('/missing');
    
    // Check for BCBS-2025-9004 missing payment
    await expect(page.getByRole('heading', { name: 'Missing Payments' }).first()).toBeVisible({ timeout: 15000 });
    
    // Filter by BCBS
    await page.getByRole('combobox').first().click(); // Carrier filter
    await page.getByRole('option', { name: 'Blue Cross Blue Shield of Texas' }).click();
    await expect(page.getByText('BCBS-2025-9004').first()).toBeVisible();
    
    // Filter by Aetna
    await page.getByRole('combobox').first().click();
    await page.getByRole('option', { name: /Aetna/i }).click();
    await expect(page.getByText('AET-2026-4003').first()).toBeVisible();
    
    // Filter by UHC
    await page.getByRole('combobox').first().click();
    await page.getByRole('option', { name: /UnitedHealthcare/i }).click();
    await expect(page.getByText('UHC-2025-1004').first()).toBeVisible();
    
    // Reset filter
    await page.getByRole('combobox').first().click();
    await page.getByRole('option', { name: 'All Carriers' }).click();
  });

  test('Test full investigation flow (Investigate -> Dispute -> Resolve)', async ({ page }) => {
    test.setTimeout(60000);
    await page.goto('/missing');
    
    // Filter by UHC to ensure UHC-2025-1004 is visible
    await page.getByRole('combobox').first().click();
    await page.getByRole('option', { name: /UnitedHealthcare/i }).click();
    
    // 1. Pick a missing payment (UHC-2025-1004) -> INVESTIGATING
    const uhcRow = page.locator('tr').filter({ hasText: 'UHC-2025-1004' }).filter({ hasText: '2026-04' }).first();
    await uhcRow.getByRole('combobox').click();
    await page.getByRole('option', { name: 'Investigating' }).click();
    
    await expect(page.getByText('Status updated to Investigating')).toBeVisible({ timeout: 10000 });

    // 2. INVESTIGATING -> DISPUTED_WITH_CARRIER
    await uhcRow.getByRole('combobox').click();
    await page.getByRole('option', { name: 'Disputed With Carrier' }).click();
    
    await expect(page.getByText('Status updated to Disputed With Carrier')).toBeVisible({ timeout: 10000 });

    // 3. DISPUTED_WITH_CARRIER -> RESOLVED_PAID
    await uhcRow.getByRole('combobox').click();
    await page.getByRole('option', { name: 'Resolved Paid' }).click();
    
    await expect(page.getByText('Status updated to Resolved Paid')).toBeVisible({ timeout: 10000 });
  });

  test('Test False Positive transition', async ({ page }) => {
    test.setTimeout(30000);
    await page.goto('/missing');
    
    // Filter by Aetna to ensure it appears on page 1
    await page.getByRole('combobox').first().click();
    await page.getByRole('option', { name: /Aetna/i }).click();

    const aetRow = page.locator('tr').filter({ hasText: 'AET-2026-4003' }).filter({ hasText: '2026-04' }).first();
    await aetRow.getByRole('combobox').click();
    await page.getByRole('option', { name: 'False Positive' }).click();

    await expect(page.getByText('Status updated to False Positive')).toBeVisible({ timeout: 10000 });
  });

  test('Test Reopen workflow', async ({ page }) => {
    test.setTimeout(30000);
    await page.goto('/missing');

    // Filter by UHC to ensure it appears on page 1
    await page.getByRole('combobox').first().click();
    await page.getByRole('option', { name: /UnitedHealthcare/i }).click();

    // Filter to RESOLVED_PAID
    await page.getByRole('combobox').nth(1).click(); // Status filter is now the 2nd combobox
    await page.getByRole('option', { name: 'Resolved (Paid)' }).click();
    
    const uhcRow = page.locator('tr').filter({ hasText: 'UHC-2025-1004' }).filter({ hasText: '2026-04' }).first();
    await uhcRow.getByRole('combobox').click();
    await page.getByRole('option', { name: 'Open' }).click();
    
    await expect(page.getByText('Status updated to Open')).toBeVisible({ timeout: 10000 });
    
    // Switch filter to OPEN
    await page.getByRole('combobox').nth(1).click();
    await page.getByRole('option', { name: 'Open' }).click();
    
    await expect(page.locator('tr').filter({ hasText: 'UHC-2025-1004' }).first()).toBeVisible({ timeout: 10000 });
  });

  test('Dispute Export', async ({ page }) => {
    test.setTimeout(30000);
    await page.goto('/missing');
    
    // Filter by BCBS to ensure it appears on page 1
    await page.getByRole('combobox').first().click();
    await page.getByRole('option', { name: 'Blue Cross Blue Shield of Texas' }).click();

    const bcbsRow = page.locator('tr').filter({ hasText: 'BCBS-2025-9004' }).first();
    await bcbsRow.getByRole('button', { name: 'Dispute' }).click();
    
    // Verify the dispute export modal opens
    await expect(page.getByRole('heading', { name: 'Dispute Export' })).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('Print / Save as PDF')).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();
  });
});
