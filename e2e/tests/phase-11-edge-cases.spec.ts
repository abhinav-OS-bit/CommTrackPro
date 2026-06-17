import { test, expect } from '@playwright/test';
import * as dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
const { PDFParse } = require('pdf-parse');

dotenv.config({ path: path.resolve(__dirname, '../../frontend/.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../../backend/.env') });

test.describe('Phase 11: Edge Cases & Stress Testing', () => {
  test.use({ storageState: 'storageState.json' });

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.setItem('commiflow_walkthrough_completed', 'true');
    });
  });

  test('Test Chargebacks (Negative Commission)', async ({ page }) => {
    test.setTimeout(120000);
    const content = `Policy Number,Insured Name,Product Type,Premium,Commission,Payment Type\nUHC-2024-0901,Lisa Anderson,Health - Individual,0.00,-125.00,CHARGEBACK`;
    const filePath = path.join(__dirname, 'UHC_Chargeback_June.csv');
    fs.writeFileSync(filePath, content);

    await page.goto('/statements/upload');
    await expect(page.getByRole('heading', { name: 'Upload Statement' })).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles(filePath);
    await page.locator('select').first().selectOption({ label: 'UnitedHealthcare' });
    await page.locator('select').nth(1).selectOption({ index: 6 }); // June
    
    await page.getByRole('button', { name: 'Upload & Parse' }).click();
    await expect(page.getByRole('heading', { name: 'Review Parsed Statement' })).toBeVisible({ timeout: 30000 });
    
    const rowConfirmBtn = page.locator('tbody tr').first().getByRole('button', { name: 'Confirm' });
    if (await rowConfirmBtn.isVisible()) {
      await rowConfirmBtn.click();
    }
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Confirm Statement' }).click();
    await expect(page.getByText(/Statement confirmed/i)).toBeVisible({ timeout: 45000 });
    await expect(page).toHaveURL(/.*\/ledger.*/, { timeout: 15000 });

    await expect(page.getByText('-$125.00').first()).toBeVisible({ timeout: 15000 });

    fs.unlinkSync(filePath);
  });

  test('Test Bonus Payment', async ({ page }) => {
    test.setTimeout(120000);
    const content = `Policy Number,Insured Name,Product Type,Premium,Commission,Payment Type\nAET-BONUS-2026,Agency Bonus,Health - Individual,0.00,500.00,BONUS`;
    const filePath = path.join(__dirname, 'Aetna_Bonus_Q2.csv');
    fs.writeFileSync(filePath, content);

    await page.goto('/statements/upload');
    await expect(page.getByRole('heading', { name: 'Upload Statement' })).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles(filePath);
    await page.locator('select').first().selectOption({ label: 'Aetna' });
    await page.locator('select').nth(1).selectOption({ index: 6 });
    
    await page.getByRole('button', { name: 'Upload & Parse' }).click();
    await expect(page.getByRole('heading', { name: 'Review Parsed Statement' })).toBeVisible({ timeout: 30000 });
    
    const rowConfirmBtn = page.locator('tbody tr').first().getByRole('button', { name: 'Confirm' });
    if (await rowConfirmBtn.isVisible()) {
      await rowConfirmBtn.click();
    }
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Confirm Statement' }).click();
    await expect(page.getByText(/Statement confirmed/i)).toBeVisible({ timeout: 45000 });
    await expect(page).toHaveURL(/.*\/ledger.*/, { timeout: 15000 });

    await expect(page.getByText('$500.00').first()).toBeVisible({ timeout: 15000 });

    fs.unlinkSync(filePath);
  });

  test('Test Override Payment', async ({ page }) => {
    test.setTimeout(120000);
    const content = `Policy Number,Insured Name,Product Type,Premium,Commission,Payment Type\nHUM-OVERRIDE-2026,Override Payment,Medicare Advantage,0.00,250.00,OVERRIDE`;
    const filePath = path.join(__dirname, 'Humana_Override.csv');
    fs.writeFileSync(filePath, content);

    await page.goto('/statements/upload');
    await expect(page.getByRole('heading', { name: 'Upload Statement' })).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles(filePath);
    await page.locator('select').first().selectOption({ label: 'Humana' });
    await page.locator('select').nth(1).selectOption({ index: 6 });
    
    await page.getByRole('button', { name: 'Upload & Parse' }).click();
    await expect(page.getByRole('heading', { name: 'Review Parsed Statement' })).toBeVisible({ timeout: 30000 });
    
    const rowConfirmBtn = page.locator('tbody tr').first().getByRole('button', { name: 'Confirm' });
    if (await rowConfirmBtn.isVisible()) {
      await rowConfirmBtn.click();
    }
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Confirm Statement' }).click();
    await expect(page.getByText(/Statement confirmed/i)).toBeVisible({ timeout: 45000 });
    await expect(page).toHaveURL(/.*\/ledger.*/, { timeout: 15000 });

    await expect(page.getByText('$250.00').first()).toBeVisible({ timeout: 15000 });

    fs.unlinkSync(filePath);
  });

  test('Test Adjustment Payment', async ({ page }) => {
    test.setTimeout(120000);
    const content = `Policy Number,Insured Name,Product Type,Premium,Commission,Payment Type\nMO-2025-5001,William Davis,Term Life,100.00,12.50,ADJUSTMENT`;
    const filePath = path.join(__dirname, 'MO_Adjustment.csv');
    fs.writeFileSync(filePath, content);

    await page.goto('/statements/upload');
    await expect(page.getByRole('heading', { name: 'Upload Statement' })).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles(filePath);
    await page.locator('select').first().selectOption({ label: 'Mutual of Omaha' });
    await page.locator('select').nth(1).selectOption({ index: 6 });
    
    await page.getByRole('button', { name: 'Upload & Parse' }).click();
    await expect(page.getByRole('heading', { name: 'Review Parsed Statement' })).toBeVisible({ timeout: 30000 });
    
    const rowConfirmBtn = page.locator('tbody tr').first().getByRole('button', { name: 'Confirm' });
    if (await rowConfirmBtn.isVisible()) {
      await rowConfirmBtn.click();
    }
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Confirm Statement' }).click();
    await expect(page.getByText(/Statement confirmed/i)).toBeVisible({ timeout: 45000 });
    await expect(page).toHaveURL(/.*\/ledger.*/, { timeout: 15000 });

    await expect(page.getByText('$12.50')).toBeVisible();

    fs.unlinkSync(filePath);
  });

  test('Test Duplicate Policy Number', async ({ page }) => {
    test.setTimeout(120000);
    await page.goto('/policies/new');
    
    await page.getByLabel('Policy Number').fill('UHC-2025-1001');
    await page.locator('button[role="combobox"]').first().click();
    await page.getByRole('option', { name: 'UnitedHealthcare' }).click();
    await page.getByLabel('Insured Name').fill('Duplicate Test');
    await page.getByLabel('Product Type').fill('Health - Individual');
    await page.getByLabel('Effective Date').fill('2025-01-01');
    await page.getByLabel('Annual Premium').fill('1000');
    await page.locator('button[role="combobox"]').nth(1).click();
    await page.getByRole('option', { name: 'Active' }).click();
    
    await page.getByRole('button', { name: 'Create Policy' }).click();
    
    await expect(page.getByText(/already exists/i)).toBeVisible();
  });

  test('Test Archive a Carrier', async ({ page }) => {
    test.setTimeout(120000);
    await page.goto('/carriers');
    
    const uhcCard = page.locator('.bg-white').filter({ has: page.getByRole('heading', { name: 'UnitedHealthcare' }) });
    await uhcCard.getByRole('button').first().click();
    
    await page.getByRole('button', { name: /Archive Carrier/i }).click();
    
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: /^Archive$/i }).click();
    
    await expect(page.getByText(/Cannot archive carrier with active policies/i)).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click(); // close the dialog
    
    await page.goto('/carriers');
    await page.getByRole('button', { name: 'Add Carrier' }).click();
    await page.getByLabel('Name').fill('Dummy Test Carrier');
    await page.getByRole('button', { name: 'Health' }).click(); // Select LOB
    await page.getByRole('button', { name: 'Create Carrier' }).click();
    
    // Wait for the automatic redirect instead of forcing it which might abort the request
    await expect(page).toHaveURL(/.*\/carriers.*/, { timeout: 15000 });
    
    const dummyCard = page.locator('.bg-white').filter({ has: page.getByRole('heading', { name: 'Dummy Test Carrier' }) });
    await dummyCard.getByRole('button').first().click(); // Edit
    
    await page.getByRole('button', { name: /Archive Carrier/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: /^Archive$/i }).click();
    
    await expect(page.getByText('Carrier archived')).toBeVisible();
  });

  test('Test Producer Commission Statements (PDF)', async ({ page }) => {
    test.setTimeout(120000);
    await page.goto('/producers');
    await page.getByText('Sarah Chen').first().click();
    
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'PDF' }).first().click();
    
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain('.pdf');
    
    // Save the downloaded PDF and parse it
    const downloadPath = await download.path();
    const dataBuffer = fs.readFileSync(downloadPath);
    const parser = new PDFParse({ data: dataBuffer });
    const pdfData = await parser.getText();
    await parser.destroy();
    
    // Verify the PDF contains expected text
    expect(pdfData.text).toContain('Sarah Chen');
    expect(pdfData.text).toContain('Commission Statement');
  });
  
  test('Test AI Statement Parsing (PDF/Image)', async ({ page }) => {
    test.setTimeout(120000);
    // We will use the sample AI statement image we generated
    const imagePath = require('path').join(__dirname, '../sample-statement.png');

    await page.goto('/statements/upload');
    await expect(page.getByRole('heading', { name: 'Upload Statement' })).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles(imagePath);
    await page.locator('select').first().selectOption({ label: 'UnitedHealthcare' });
    await page.locator('select').nth(1).selectOption({ index: 3 }); // Some month
    
    // We click AI parse button (Assuming it exists or defaults to standard)
    await page.getByRole('button', { name: 'Upload & Parse' }).click();
    
    // Wait for the review screen
    await expect(page.getByRole('heading', { name: 'Review Parsed Statement' })).toBeVisible({ timeout: 60000 });
    
    // Verify AI correctly parsed the image
    await expect(page.getByText('UHC-AI-9001').first()).toBeVisible();
    await expect(page.getByText('John Connor').first()).toBeVisible();
    await expect(page.getByText('$50').first()).toBeVisible();
    
    await expect(page.getByText('UHC-AI-9002').first()).toBeVisible();
    await expect(page.getByText('Sarah Connor').first()).toBeVisible();
    await expect(page.getByText('$75').first()).toBeVisible();
  });
});
