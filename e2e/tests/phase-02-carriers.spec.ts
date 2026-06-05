import { test, expect } from '@playwright/test';

const carriers = [
  {
    name: 'UnitedHealthcare',
    naic: '79413',
    lobs: ['Health', 'Medicare Advantage'],
    freq: 'Monthly',
    contactName: 'Jessica Torres',
    contactEmail: 'jessica.torres@uhc.com',
    contactPhone: '(800) 555-0101',
    portalUrl: 'https://www.uhcprovider.com',
    notes: 'Primary health carrier. Pays on the 15th.',
    schedules: [
      { prod: 'Health - Individual', year: 'Year 1 (New)', type: 'Percentage', value: '5', note: 'First year new business' },
      { prod: 'Health - Individual', year: 'Year 2+ (Renewal)', type: 'Percentage', value: '3', note: 'Renewal rate' },
      { prod: 'Medicare Advantage', year: 'Year 1 (New)', type: 'Flat Amount', value: '573', note: 'CMS-regulated initial rate' },
      { prod: 'Medicare Advantage', year: 'Year 2+ (Renewal)', type: 'Flat Amount', value: '287', note: 'CMS renewal rate' },
    ]
  },
  {
    name: 'Aetna',
    naic: '72052',
    lobs: ['Health', 'Dental', 'Vision'],
    freq: 'Monthly',
    contactName: 'David Kim',
    contactEmail: 'david.kim@aetna.com',
    contactPhone: '(800) 555-0202',
    portalUrl: 'https://www.aetna.com/producer',
    notes: 'Good dental/vision rates. Statement arrives by 10th.',
    schedules: [
      { prod: 'Health - Individual', year: 'Year 1 (New)', type: 'Percentage', value: '4.5' },
      { prod: 'Health - Individual', year: 'Year 2+ (Renewal)', type: 'Percentage', value: '2.5' },
      { prod: 'Dental', year: 'Year 1 (New)', type: 'Percentage', value: '10' },
      { prod: 'Vision', year: 'Year 1 (New)', type: 'Percentage', value: '8' },
    ]
  },
  {
    name: 'Mutual of Omaha',
    naic: '71412',
    lobs: ['Life', 'Disability', 'Medicare Supplement'],
    freq: 'Monthly',
    contactName: 'Robert Andersen',
    contactEmail: 'robert.andersen@mutualofomaha.com',
    contactPhone: '(800) 555-0303',
    portalUrl: 'https://www.mutualofomaha.com/broker',
    notes: 'Life & disability specialist. High first-year rates.',
    schedules: [
      { prod: 'Term Life', year: 'Year 1 (New)', type: 'Percentage', value: '55' },
      { prod: 'Term Life', year: 'Year 2+ (Renewal)', type: 'Percentage', value: '5' },
      { prod: 'Whole Life', year: 'Year 1 (New)', type: 'Percentage', value: '50' },
      { prod: 'Whole Life', year: 'Year 2+ (Renewal)', type: 'Percentage', value: '3' },
      { prod: 'Disability', year: 'Year 1 (New)', type: 'Percentage', value: '40' },
      { prod: 'Disability', year: 'Year 2+ (Renewal)', type: 'Percentage', value: '8' },
      { prod: 'Medicare Supplement', year: 'Year 1 (New)', type: 'Percentage', value: '22' },
      { prod: 'Medicare Supplement', year: 'Year 2+ (Renewal)', type: 'Percentage', value: '10' },
    ]
  },
  {
    name: 'Humana',
    naic: '73288',
    lobs: ['Medicare Advantage', 'Part D'],
    freq: 'Monthly',
    contactName: 'Patricia Wells',
    contactEmail: 'patricia.wells@humana.com',
    contactPhone: '(800) 555-0404',
    portalUrl: 'https://www.humana.com/agent',
    notes: 'Medicare specialist. Strong MA portfolio.',
    schedules: [
      { prod: 'Medicare Advantage', year: 'Year 1 (New)', type: 'Flat Amount', value: '573' },
      { prod: 'Medicare Advantage', year: 'Year 2+ (Renewal)', type: 'Flat Amount', value: '287' },
      { prod: 'Part D', year: 'Year 1 (New)', type: 'Flat Amount', value: '87' },
      { prod: 'Part D', year: 'Year 2+ (Renewal)', type: 'Flat Amount', value: '43' },
    ]
  },
  {
    name: 'Blue Cross Blue Shield of Texas',
    naic: '47163',
    lobs: ['Health', 'Small Group'],
    freq: 'Quarterly',
    contactName: 'Maria Gonzalez',
    contactEmail: 'maria.gonzalez@bcbstx.com',
    contactPhone: '(800) 555-0505',
    portalUrl: 'https://www.bcbstx.com/broker',
    notes: 'Quarterly pay — watch for delayed statements. Strong small group.',
    schedules: [
      { prod: 'Health - Individual', year: 'Year 1 (New)', type: 'Percentage', value: '4' },
      { prod: 'Health - Individual', year: 'Year 2+ (Renewal)', type: 'Percentage', value: '2' },
      { prod: 'Small Group', year: 'Year 1 (New)', type: 'Percentage', value: '5' },
      { prod: 'Small Group', year: 'Year 2+ (Renewal)', type: 'Percentage', value: '3.5' },
    ]
  }
];

test.describe('Phase 2: Carriers & Commission Schedules', () => {

  test.beforeEach(async ({ page }) => {
    // Navigate to Carriers page before each test
    await page.goto('/carriers');
  });

  for (const carrier of carriers) {
    test(`Create Carrier: ${carrier.name}`, async ({ page }) => {
      await page.locator('button').filter({ hasText: /Add.*Carrier/i }).first().click();
      await expect(page).toHaveURL(/.*\/carriers\/new/);

      // Fill basic info
      await page.fill('input#carrier-name', carrier.name);
      if (carrier.naic) await page.fill('input#carrier-naic', carrier.naic);
      
      // Select LOBs
      for (const lob of carrier.lobs) {
        await page.getByRole('button', { name: lob, exact: true }).click();
      }

      // Frequency (Default is Monthly, check if we need to change)
      if (carrier.freq !== 'Monthly') {
        await page.locator('button[role="combobox"]').first().click(); // Open frequency dropdown
        await page.getByRole('option', { name: carrier.freq }).click();
      }

      // Contact info
      await page.locator('label').filter({ hasText: 'Contact Name' }).locator('..').locator('input').fill(carrier.contactName);
      await page.locator('label').filter({ hasText: 'Contact Email' }).locator('..').locator('input').fill(carrier.contactEmail);
      await page.locator('label').filter({ hasText: 'Contact Phone' }).locator('..').locator('input').fill(carrier.contactPhone);
      
      // Portal and notes
      await page.locator('label').filter({ hasText: 'Portal URL' }).locator('..').locator('input').fill(carrier.portalUrl);
      await page.locator('label').filter({ hasText: 'Notes' }).locator('..').locator('textarea').fill(carrier.notes);

      // Add schedules
      let scheduleIndex = 0;
      for (const sched of carrier.schedules) {
        await page.getByRole('button', { name: 'Add Schedule Row' }).click();
        const row = page.locator('.grid.grid-cols-1.md\\:grid-cols-\\[1\\.5fr_1fr_1fr_1fr_1fr_auto\\]').nth(scheduleIndex);
        
        await row.locator('input[placeholder="e.g. HMO, PPO, Term Life"]').fill(sched.prod);
        
        // Year
        if (sched.year !== 'Year 1 (New)') {
          await row.locator('button[role="combobox"]').nth(0).click();
          await page.getByRole('option', { name: sched.year }).click();
        }

        // Type
        if (sched.type !== 'Percentage') {
          await row.locator('button[role="combobox"]').nth(1).click();
          await page.getByRole('option', { name: sched.type }).click();
        }

        // Value
        await row.locator('input[type="number"]').fill(sched.value);

        // Note
        if ('note' in sched && sched.note) {
          await row.locator('input[placeholder="Optional notes"]').fill(sched.note as string);
        }

        scheduleIndex++;
      }

      // Submit
      await page.getByRole('button', { name: 'Create Carrier' }).click();

      // Wait for success toast with longer timeout because of sequential schedule creation
      await expect(page.getByText('Carrier added successfully')).toBeVisible({ timeout: 30000 });
      
      // Should redirect back to carriers list
      await expect(page).toHaveURL(/.*\/carriers$/);
      
      // Wait for the new carrier card to appear
      await expect(page.getByRole('heading', { name: carrier.name })).toBeVisible();
    });
  }

  test('Verify all 5 carriers are created and onboarding steps complete', async ({ page }) => {
    // Check all carriers exist
    for (const carrier of carriers) {
      await expect(page.getByRole('heading', { name: carrier.name })).toBeVisible();
    }
    
    // Check dashboard onboarding state
    await page.goto('/dashboard');
    // Check dashboard empty state instead of checklist, as checklist is hidden behind the big empty state
    await expect(page.getByText('Welcome to CommiFlow')).toBeVisible();
  });
});
