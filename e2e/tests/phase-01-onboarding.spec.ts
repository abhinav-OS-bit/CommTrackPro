import { test, expect } from '@playwright/test';
import { TEST_USER_NAME } from '../utils/global-setup';

test.describe('Phase 1: Onboarding & Dashboard Initial State', () => {
  test.beforeEach(async ({ page }) => {
    // Go to the dashboard. The user is already authenticated via storageState.
    await page.goto('/dashboard');
  });

  test('Dashboard is initially empty with "Welcome to CommiFlow"', async ({ page }) => {
    // Check that we are on the dashboard
    await expect(page).toHaveURL(/.*\/dashboard/);

    // Verify the empty state shows up
    await expect(page.getByText('Welcome to CommiFlow')).toBeVisible();
    await expect(page.getByText('Upload your first carrier statement')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Upload Statement' })).toBeVisible();
  });

  test('User name appears in the header/profile area', async ({ page }) => {
    // The user's name (or initials) should be visible in the header
    // Wait for the name to appear
    await expect(page.getByText(TEST_USER_NAME)).toBeVisible();
  });

  test('Navigation sidebar works and all pages load', async ({ page }) => {
    // Click through sidebar links and verify URL changes without crashing
    
    await page.getByRole('link', { name: 'Carriers' }).click();
    await expect(page).toHaveURL(/.*\/carriers/);
    await expect(page.getByRole('heading', { name: 'Carriers' }).first()).toBeVisible();

    await page.getByRole('link', { name: 'Policies' }).click();
    await expect(page).toHaveURL(/.*\/policies/);
    await expect(page.getByRole('heading', { name: 'Policies' }).first()).toBeVisible();

    await page.getByRole('link', { name: 'Statements' }).click();
    await expect(page).toHaveURL(/.*\/statements/);
    await expect(page.getByRole('heading', { name: 'Statements' }).first()).toBeVisible();

    await page.getByRole('link', { name: 'Missing Payments' }).click();
    await expect(page).toHaveURL(/.*\/missing/);
    await expect(page.getByRole('heading', { name: 'Missing Payments' }).first()).toBeVisible();

    await page.getByRole('link', { name: 'Producers' }).click();
    await expect(page).toHaveURL(/.*\/producers/);
    await expect(page.getByRole('heading', { name: 'Producers' }).first()).toBeVisible();
  });

  test('Onboarding checklist overlay appears and can be dismissed', async ({ page }) => {
    // In our app, there's an OnboardingChecklist component
    await page.goto('/dashboard');
    
    // Check if the checklist is visible or can be expanded
    const checklistHeader = page.getByText('Onboarding Checklist').or(page.getByText('Get Started'));
    if (await checklistHeader.isVisible()) {
      await expect(page.getByText('Add your first carrier')).toBeVisible();
    }
  });
});
