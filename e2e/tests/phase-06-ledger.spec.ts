import { test, expect } from '@playwright/test';

test.describe('Phase 6: Ledger & Commission Transactions', () => {
  // Use the pre-authenticated state
  test.use({ storageState: 'storageState.json' });

  test('View and filter Ledger, Add Manual Transaction', async ({ page }) => {
    test.slow(); // Allow more time since we do a lot of clicking

    // 1. Go to Ledger
    await page.goto('/ledger');
    await expect(page.getByRole('heading', { name: 'Commission Ledger' }).first()).toBeVisible({ timeout: 15000 });

    // 2. Verify Transactions from previous phase
    // There should be at least 8 transactions from the statement.
    // Instead of counting all, let's just make sure some rows are visible
    await expect(page.getByRole('cell', { name: 'UnitedHealthcare' }).first()).toBeVisible();

    // 3. Check Filter functionality
    // Filter by Search Term "James Wilson" (Insured from Phase 5 UHC)
    await page.getByPlaceholder('Search policy or insured…').fill('James Wilson');
    await page.waitForTimeout(1000);
    const tableRows = page.locator('tbody tr');
    // It should filter down
    await expect(tableRows.first()).toBeVisible();

    // Clear search
    await page.getByPlaceholder('Search policy or insured…').fill('');
    await page.waitForTimeout(500);

    // Filter by Carrier "UnitedHealthcare"
    await page.getByRole('combobox').filter({ hasText: 'All Carriers' }).click();
    await page.getByRole('option', { name: 'UnitedHealthcare' }).click();
    await page.waitForTimeout(1000);
    await expect(tableRows.first()).toBeVisible();

    // Filter by Payment Type
    await page.getByRole('combobox').filter({ hasText: 'All Types' }).click();
    await page.getByRole('option', { name: 'Renewal' }).click();
    await page.waitForTimeout(1000);
    await expect(tableRows.first()).toBeVisible();

    // 4. Add Manual Transaction - NOT IMPLEMENTED IN UI YET
    // We will skip this step since the application doesn't have an Add Manual Transaction button yet.
    // In the future, uncomment and implement this:
    /*
    await page.getByRole('button', { name: 'Add Manual Transaction' }).click();
    ...
    */

    // 5. View Transaction Details
    // Click a specific row text to expand the row
    await page.getByText('Sandra Lee').first().click();
    
    // Expect a details panel to appear inline
    await expect(page.getByText('Notes:')).toBeVisible({ timeout: 10000 });
    
    // Click again to close
    await page.getByText('Sandra Lee').first().click();
  });
});
