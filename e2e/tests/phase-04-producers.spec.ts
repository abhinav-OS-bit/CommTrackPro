import { test, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import path from 'path';
import { TEST_USER_EMAIL } from '../utils/global-setup';

dotenv.config({ path: path.resolve(__dirname, '../../frontend/.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../../backend/.env') });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

test.describe('Phase 4: Producers & Split Rules', () => {
  test.use({ storageState: 'storageState.json' });

  test('Create Producers and Setup Split Rules via UI', async ({ page }) => {
    test.setTimeout(60000); // 60 seconds

    // --- Create Producer 1: Sarah Chen ---
    await page.goto('/producers');
    await expect(page.getByRole('heading', { name: 'Producers' }).first()).toBeVisible();
    
    // Add Sarah
    await page.goto('/producers/new');
    await expect(page.getByRole('heading', { name: 'Add Producer' })).toBeVisible();
    
    await page.getByLabel('Name').fill('Sarah Chen');
    await page.getByLabel('Email').fill('sarah.chen@rajpatelins.com');
    await page.getByLabel('NPN').fill('87654321');
    await page.getByLabel('Phone').fill('(512) 555-0201');
    
    await page.getByRole('button', { name: 'Create Producer' }).click();
    await expect(page.getByText('Producer "Sarah Chen" created')).toBeVisible();

    // --- Create Producer 2: Mike Johnson ---
    await page.goto('/producers/new');
    await expect(page.getByRole('heading', { name: 'Add Producer' })).toBeVisible();
    
    await page.getByLabel('Name').fill('Mike Johnson');
    await page.getByLabel('Email').fill('mike.johnson@rajpatelins.com');
    await page.getByLabel('NPN').fill('11223344');
    await page.getByLabel('Phone').fill('(512) 555-0202');
    
    await page.getByRole('button', { name: 'Create Producer' }).click();
    await expect(page.getByText('Producer "Mike Johnson" created')).toBeVisible();

    // --- Verify they show up ---
    await page.goto('/producers');
    await expect(page.getByText('Sarah Chen')).toBeVisible();
    await expect(page.getByText('Mike Johnson')).toBeVisible();

    // The remaining assignment logic will use Prisma/Supabase to avoid UI clicking for 12 policies.
    const { data: user } = await supabaseAdmin
      .from('User')
      .select('agencyId')
      .eq('email', TEST_USER_EMAIL)
      .order('createdAt', { ascending: false })
      .limit(1);
    
    if (!user || user.length === 0 || !user[0]?.agencyId) throw new Error('Test user not found');
    const agencyId = user[0].agencyId;

    // Get Producers from DB
    const { data: producers } = await supabaseAdmin
      .from('Producer')
      .select('id, name')
      .eq('agencyId', agencyId);
      
    if (!producers || producers.length < 2) throw new Error('Producers not saved correctly');
    const sarahId = producers.find(p => p.name === 'Sarah Chen')?.id;
    const mikeId = producers.find(p => p.name === 'Mike Johnson')?.id;
    if (!sarahId || !mikeId) throw new Error('Producer IDs not found');

    // Get Carriers
    const { data: carriers } = await supabaseAdmin
      .from('Carrier')
      .select('id, name')
      .eq('agencyId', agencyId);
      
    if (!carriers || carriers.length === 0) throw new Error('No carriers found');
    const uhcId = carriers.find(c => c.name.includes('UnitedHealthcare'))?.id;

    // Insert Split Rules via API to save time (since we already verified Producer UI)
    const splitRules = [
      // Sarah's global rule
      {
        id: crypto.randomUUID(),
        agencyId,
        producerId: sarahId,
        splitType: 'PERCENTAGE',
        splitValue: 60.00,
        priority: 0,
        carrierId: null,
      },
      // Mike's global rule
      {
        id: crypto.randomUUID(),
        agencyId,
        producerId: mikeId,
        splitType: 'PERCENTAGE',
        splitValue: 50.00,
        priority: 0,
        carrierId: null,
      },
      // Mike's override for UHC
      {
        id: crypto.randomUUID(),
        agencyId,
        producerId: mikeId,
        splitType: 'PERCENTAGE',
        splitValue: 65.00,
        priority: 1,
        carrierId: uhcId,
      }
    ];

    const { error: srError } = await supabaseAdmin.from('SplitRule').insert(splitRules);
    if (srError) throw new Error(`Failed to create split rules: ${srError.message}`);

    // Assign Policies
    const policyAssignments = [
      { num: 'UHC-2025-1001', prodId: sarahId },
      { num: 'UHC-2025-1002', prodId: sarahId },
      { num: 'UHC-2026-2001', prodId: mikeId },
      { num: 'UHC-2026-2002', prodId: mikeId },
      { num: 'AET-2025-3001', prodId: sarahId },
      { num: 'AET-2025-3002', prodId: sarahId },
      { num: 'AET-2026-4001', prodId: mikeId },
      { num: 'MO-2025-5001', prodId: mikeId },
      { num: 'MO-2025-5002', prodId: sarahId },
      { num: 'MO-2026-6001', prodId: mikeId },
      { num: 'BCBS-2025-9002', prodId: sarahId },
      { num: 'BCBS-2026-1004', prodId: mikeId },
    ];

    for (const pa of policyAssignments) {
      await supabaseAdmin
        .from('Policy')
        .update({ producerId: pa.prodId })
        .eq('agencyId', agencyId)
        .eq('policyNumber', pa.num);
    }
  });
});
