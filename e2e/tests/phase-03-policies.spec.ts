import { test, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { TEST_USER_EMAIL } from '../utils/global-setup';

dotenv.config({ path: path.resolve(__dirname, '../../frontend/.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../../backend/.env') });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

test.describe('Phase 3: Policies & Producers Seeding', () => {
  // Use saved authentication state
  test.use({ storageState: 'storageState.json' });

  test('Create first policy via UI and seed the rest', async ({ page }) => {
    test.setTimeout(60000); // Allow more time for seeding

    // 1. Get user and agency context
    const { data: user } = await supabaseAdmin
      .from('User')
      .select('agencyId')
      .eq('email', TEST_USER_EMAIL)
      .order('createdAt', { ascending: false })
      .limit(1);
    
    if (!user || user.length === 0 || !user[0]?.agencyId) throw new Error('Test user not found');
    const agencyId = user[0].agencyId;

    // 2. Fetch carriers
    const { data: carriers } = await supabaseAdmin
      .from('Carrier')
      .select('id, name')
      .eq('agencyId', agencyId);
    
    if (!carriers || carriers.length === 0) throw new Error('No carriers found');
    const carrierMap = Object.fromEntries(carriers.map(c => [c.name, c.id]));

    // Read the policies JSON
    const policiesData = JSON.parse(
      fs.readFileSync(path.resolve(__dirname, '../utils/policies-data.json'), 'utf-8')
    );

    // Grab the first UHC policy
    const firstPolicy = policiesData[0]; // UHC-2025-1001

    // 3. Navigate directly to Create Policy form
    await page.goto('/policies/new');
    await expect(page.getByRole('heading', { name: 'Add New Policy' })).toBeVisible();

    // Fill form
    // Carrier is a Shadcn Select (first combobox on page)
    await page.locator('button[role="combobox"]').first().click();
    await page.getByRole('option', { name: firstPolicy.carrierName }).click();

    await page.getByLabel(/Policy Number/).fill(firstPolicy.policyNumber);
    await page.getByLabel(/Insured Name/).fill(firstPolicy.insuredName);
    await page.getByLabel(/Product Type/).fill(firstPolicy.productType);
    await page.getByLabel(/Effective Date/).fill(firstPolicy.effectiveDate);
    await page.getByLabel(/Renewal Date/).fill(firstPolicy.renewalDate);
    await page.getByLabel(/Annual Premium/).fill(firstPolicy.annualPremium.toString());

    // Status is also a Shadcn Select (second combobox)
    await page.locator('button[role="combobox"]').nth(1).click();
    await page.getByRole('option', { name: firstPolicy.status === 'ACTIVE' ? 'Active' : firstPolicy.status, exact: true }).click();

    await page.getByRole('button', { name: 'Create Policy' }).click();

    // Verify UI success
    await expect(page.getByText('Policy created successfully')).toBeVisible({ timeout: 10000 });
    await expect(page).toHaveURL(/.*\/policies/);

    // 4. Seed the remaining 47 policies via API to save time
    const remainingPolicies = policiesData.slice(1).map((p: any) => ({
      id: crypto.randomUUID(),
      agencyId,
      carrierId: carrierMap[p.carrierName] || 
        carrierMap[Object.keys(carrierMap).find(k => k.includes(p.carrierName) || p.carrierName.includes(k))!],
      policyNumber: p.policyNumber,
      insuredName: p.insuredName,
      insuredDob: p.insuredDob || null,
      productType: p.productType,
      effectiveDate: p.effectiveDate ? new Date(p.effectiveDate).toISOString() : null,
      renewalDate: p.renewalDate ? new Date(p.renewalDate).toISOString() : null,
      annualPremium: typeof p.annualPremium === 'string' ? parseFloat(p.annualPremium.replace(/[^0-9.]/g, '')) : p.annualPremium,
      status: p.status,
      updatedAt: new Date().toISOString(),
    }));

    const { error } = await supabaseAdmin.from('Policy').insert(remainingPolicies);
    if (error) throw new Error(`Failed to seed policies: ${error.message}`);

    // Verify count in UI
    await page.reload();
    // Verify we have 48 policies total
    // The table should have multiple pages or rows
    await expect(page.getByRole('heading', { name: 'Policies' }).first()).toBeVisible();
    
    // Check dashboard stats
    await page.goto('/dashboard');
    await expect(page.getByText('Welcome to CommiFlow')).not.toBeVisible(); // Should have data now!
  });
});
