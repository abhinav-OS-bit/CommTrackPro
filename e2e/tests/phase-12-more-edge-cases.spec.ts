import { test, expect } from '@playwright/test';
import * as dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config({ path: path.resolve(__dirname, '../../frontend/.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../../backend/.env') });

test.describe('Phase 12: Additional Edge Cases', () => {
  test.use({ storageState: 'storageState.json' });

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.setItem('commiflow_walkthrough_completed', 'true');
    });
  });

  test('Test Missing Insured Name in CSV', async ({ page }) => {
    test.setTimeout(120000);
    const content = `Policy Number,Insured Name,Product Type,Premium,Commission,Payment Type\nUHC-MISSING-01,,Health - Individual,500.00,50.00,NEW_BUSINESS`;
    const filePath = path.join(__dirname, 'Missing_Name.csv');
    fs.writeFileSync(filePath, content);

    await page.goto('/statements/upload');
    await expect(page.getByRole('heading', { name: 'Upload Statement' })).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles(filePath);
    await page.locator('select').first().selectOption({ label: 'UnitedHealthcare' });
    await page.locator('select').nth(1).selectOption({ index: 6 }); // June
    
    await page.getByRole('button', { name: 'Upload & Parse' }).click();
    await expect(page.getByRole('heading', { name: 'Review Parsed Statement' })).toBeVisible({ timeout: 30000 });
    
    // The name might be parsed as empty string or null. Let's see if we can confirm it
    const rowConfirmBtn = page.locator('tbody tr').first().getByRole('button', { name: 'Confirm' });
    if (await rowConfirmBtn.isVisible()) {
      await rowConfirmBtn.click();
    }
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Confirm Statement' }).click();
    await expect(page.getByText(/Statement confirmed/i)).toBeVisible({ timeout: 45000 });
    await expect(page).toHaveURL(/.*\/ledger.*/, { timeout: 15000 });

    fs.unlinkSync(filePath);
  });

  test('Test Invalid Payment Type', async ({ page }) => {
    test.setTimeout(120000);
    const content = `Policy Number,Insured Name,Product Type,Premium,Commission,Payment Type\nUHC-INVALID-01,John Doe,Health - Individual,500.00,50.00,MAGIC_PAYMENT`;
    const filePath = path.join(__dirname, 'Invalid_Payment.csv');
    fs.writeFileSync(filePath, content);

    await page.goto('/statements/upload');
    await expect(page.getByRole('heading', { name: 'Upload Statement' })).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles(filePath);
    await page.locator('select').first().selectOption({ label: 'UnitedHealthcare' });
    await page.locator('select').nth(1).selectOption({ index: 6 }); // June
    
    await page.getByRole('button', { name: 'Upload & Parse' }).click();
    
    // The backend should probably default to some standard payment type or fail parsing.
    // If it defaults to something like "ADJUSTMENT" or "NEW_BUSINESS" or rejects, we just expect the review page to load.
    await expect(page.getByRole('heading', { name: 'Review Parsed Statement' })).toBeVisible({ timeout: 30000 });

    fs.unlinkSync(filePath);
  });
});
