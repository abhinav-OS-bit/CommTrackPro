import { chromium, FullConfig } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import path from 'path';

// Load both frontend and backend env files
dotenv.config({ path: path.resolve(__dirname, '../../frontend/.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../../backend/.env') });

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error('Missing Supabase URL or Service Role Key in .env');
}

// Create admin client
const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

export const TEST_USER_EMAIL = 'playwright_test_user@example.com';
export const TEST_USER_PASSWORD = 'TestPassword123!';
export const TEST_AGENCY_NAME = 'Playwright Agency';
export const TEST_USER_NAME = 'Playwright Tester';

async function globalSetup(config: FullConfig) {
  console.log('--- Global Setup: Creating/Authenticating Test User ---');

  // 1. Delete existing test user if any (cleanup from previous run)
  const { data: users, error: listError } = await supabaseAdmin.auth.admin.listUsers();
  if (listError) {
    throw new Error(`Failed to list users: ${listError.message}`);
  }

  let existingUser = users.users.find((u: any) => u.email === TEST_USER_EMAIL);

  if (existingUser) {
    console.log('Found existing test user, deleting to wipe auth state...');
    await supabaseAdmin.auth.admin.deleteUser(existingUser.id);
    existingUser = undefined;
  }
  
  console.log('Wiping database state via Prisma TRUNCATE...');
  require('child_process').execSync('node wipe_db.js', { cwd: require('path').resolve(__dirname, '../../backend'), stdio: 'inherit' });
  console.log('Database wiped.');

  if (!existingUser) {
    console.log('Creating new auto-confirmed test user...');
    const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: TEST_USER_EMAIL,
      password: TEST_USER_PASSWORD,
      email_confirm: true,
      user_metadata: {
        agencyName: TEST_AGENCY_NAME,
        userName: TEST_USER_NAME,
      },
    });

    if (createError) {
      throw new Error(`Failed to create test user: ${createError.message}`);
    }
  }


  // 3. Log in with Playwright browser to capture cookies and localStorage
  console.log('Authenticating via browser to capture storage state...');
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  await page.goto(appUrl);

  // We can just log in via the UI to ensure our AuthModal logic executes properly and backend gets the session.
  // Wait for the modal to be available or trigger it
  await page.goto(`${appUrl}/?auth=login`);
  
  await page.fill('input#login-email', TEST_USER_EMAIL);
  await page.fill('input#login-password', TEST_USER_PASSWORD);
  await page.click('button[type="submit"]:has-text("Sign In")');

  // Wait for redirect to dashboard
  await page.waitForURL('**/dashboard');

  // Dismiss the welcome tour if it appears
  try {
    const maybeLater = page.getByRole('button', { name: 'Maybe Later' });
    await maybeLater.waitFor({ state: 'visible', timeout: 5000 });
    await maybeLater.click();
    // Wait for the modal to disappear
    await maybeLater.waitFor({ state: 'hidden', timeout: 5000 });
  } catch (err) {
    console.log('Welcome tour modal did not appear or was already dismissed.');
  }

  // Now that the backend has created the DB user via /api/auth/me, we can find and upgrade it
  let userRecord = null;
  for (let i = 0; i < 10; i++) {
    const { data } = await supabaseAdmin
      .from('User')
      .select('agencyId, authId')
      .eq('email', TEST_USER_EMAIL)
      .order('createdAt', { ascending: false })
      .limit(1);
    if (data && data.length > 0) {
      userRecord = data[0];
      break;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }

  if (userRecord?.agencyId && userRecord?.authId) {
    await supabaseAdmin
      .from('Agency')
      .update({ planTier: 'ENTERPRISE' })
      .eq('id', userRecord.agencyId);
    console.log('Upgraded test agency to ENTERPRISE tier to avoid test limits.');

    // Invalidate Redis cache so the next request picks up the ENTERPRISE tier
    if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
      try {
        const { Redis } = require('@upstash/redis');
        const redis = new Redis({
          url: process.env.UPSTASH_REDIS_REST_URL,
          token: process.env.UPSTASH_REDIS_REST_TOKEN,
        });
        await redis.del(`dbUser:${userRecord.authId}`);
        console.log('Cleared Redis dbUser cache to apply tier upgrade.');
      } catch (err) {
        console.warn('Failed to clear Redis cache during setup:', err);
      }
    }
  } else {
    console.warn('Could not find backend User/Agency to upgrade plan tier!');
  }

  // Save state
  await context.storageState({ path: 'storageState.json' });
  await browser.close();

  console.log('--- Global Setup Complete ---');
}

export default globalSetup;
