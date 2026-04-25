# CommTrack Pro — Phase 6: Billing, Email, Settings & Production Polish
> **Always read `00_CommTrackPro_ProjectOverview.md` alongside this file.**
> All previous phases must be complete. This phase makes the app production-ready and monetizable.

---

## Phase 6 Deliverables

By the end of this phase:
- Stripe subscription billing with webhook handling
- Resend transactional emails (welcome, statement parsed, weekly summary, renewal reminders, producer statements)
- Complete Settings page (Profile, Team, Billing, Notifications tabs)
- Onboarding checklist overlay on first login
- Full responsiveness audit and mobile polish
- Error handling improvements
- Production deployment checklist

---

## Step 1 — Stripe Integration

### `lib/stripe/client.ts`
```typescript
import Stripe from 'stripe';
export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16'
});
```

### Stripe Checkout — `POST /api/stripe/checkout`

Called when user clicks "Upgrade Plan" in settings:
```typescript
export async function POST(req: NextRequest) {
  // Auth check...
  const { planTier } = await req.json();

  const priceId = {
    SOLO: process.env.STRIPE_PRICE_SOLO!,
    AGENCY: process.env.STRIPE_PRICE_AGENCY!,
    AGENCY_PRO: process.env.STRIPE_PRICE_AGENCY_PRO!
  }[planTier as string];

  if (!priceId) return NextResponse.json({ error: 'Invalid plan' }, { status: 400 });

  const agency = await prisma.agency.findUnique({ where: { id: agencyId } });

  const session = await stripe.checkout.sessions.create({
    customer: agency?.stripeCustomerId || undefined,
    customer_email: !agency?.stripeCustomerId ? dbUser.email : undefined,
    mode: 'subscription',
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${process.env.NEXT_PUBLIC_APP_URL}/settings/billing?success=true`,
    cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/settings/billing`,
    metadata: { agencyId }
  });

  return NextResponse.json({ url: session.url });
}
```

### Stripe Customer Portal — `POST /api/stripe/portal`

Called when user clicks "Manage Billing":
```typescript
const session = await stripe.billingPortal.sessions.create({
  customer: agency.stripeCustomerId!,
  return_url: `${process.env.NEXT_PUBLIC_APP_URL}/settings/billing`
});
return NextResponse.json({ url: session.url });
```

### Stripe Webhook — `app/api/webhooks/stripe/route.ts`

**IMPORTANT:** This route must NOT use the default Next.js body parser. Raw body is required for signature verification.

```typescript
export const config = { api: { bodyParser: false } };

export async function POST(req: NextRequest) {
  const body = await req.text();
  const sig = req.headers.get('stripe-signature')!;

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      const agencyId = session.metadata?.agencyId;
      if (!agencyId) break;

      // Determine plan tier from price ID
      const lineItems = await stripe.checkout.sessions.listLineItems(session.id);
      const priceId = lineItems.data[0]?.price?.id;
      const tier = priceIdToTier(priceId);

      await prisma.agency.update({
        where: { id: agencyId },
        data: {
          stripeCustomerId: session.customer as string,
          stripeSubId: session.subscription as string,
          planTier: tier,
          isActive: true
        }
      });
      break;
    }

    case 'customer.subscription.updated': {
      const sub = event.data.object as Stripe.Subscription;
      const priceId = sub.items.data[0]?.price?.id;
      const tier = priceIdToTier(priceId);
      await prisma.agency.update({
        where: { stripeSubId: sub.id },
        data: { planTier: tier }
      });
      break;
    }

    case 'customer.subscription.deleted': {
      const sub = event.data.object as Stripe.Subscription;
      await prisma.agency.update({
        where: { stripeSubId: sub.id },
        data: { isActive: false, planTier: 'TRIAL' }
      });
      break;
    }

    case 'invoice.payment_failed': {
      // TODO: send payment failed email to agency admin
      break;
    }
  }

  return NextResponse.json({ received: true });
}

function priceIdToTier(priceId?: string | null): 'SOLO' | 'AGENCY' | 'AGENCY_PRO' | 'TRIAL' {
  if (priceId === process.env.STRIPE_PRICE_SOLO) return 'SOLO';
  if (priceId === process.env.STRIPE_PRICE_AGENCY) return 'AGENCY';
  if (priceId === process.env.STRIPE_PRICE_AGENCY_PRO) return 'AGENCY_PRO';
  return 'TRIAL';
}
```

---

## Step 2 — Resend Email

### `lib/resend/client.ts`
```typescript
import { Resend } from 'resend';
export const resend = new Resend(process.env.RESEND_API_KEY);
```

### `lib/resend/emails.ts`

All emails use inline HTML styles only (email clients strip `<style>` tags).

```typescript
import { resend } from './client';

const FROM = process.env.RESEND_FROM_EMAIL!;
const APP_URL = process.env.NEXT_PUBLIC_APP_URL!;

// ─── Welcome Email ───
export async function sendWelcomeEmail(email: string, name: string, agencyName: string) {
  await resend.emails.send({
    from: FROM,
    to: email,
    subject: `Welcome to CommTrack Pro, ${name}!`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h1 style="color: #1a1a1a;">Welcome to CommTrack Pro!</h1>
        <p>Hi ${name},</p>
        <p>Your account for <strong>${agencyName}</strong> is ready. You have a 14-day free trial — no credit card required.</p>
        <p>Get started by adding your first carrier:</p>
        <a href="${APP_URL}/carriers/new" style="background:#3b82f6;color:white;padding:12px 24px;text-decoration:none;border-radius:6px;display:inline-block;margin:16px 0;">Add Your First Carrier</a>
        <p>If you have questions, reply to this email anytime.</p>
        <p>— The CommTrack Pro Team</p>
      </div>
    `
  });
}

// ─── Statement Parsed Email ───
export async function sendStatementParsedEmail(
  email: string,
  carrierName: string,
  rowCount: number,
  statementId: string
) {
  await resend.emails.send({
    from: FROM,
    to: email,
    subject: `Statement from ${carrierName} is ready to review`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2>Your statement is ready</h2>
        <p>The commission statement from <strong>${carrierName}</strong> has been parsed. We found <strong>${rowCount} commission rows</strong>.</p>
        <a href="${APP_URL}/statements/upload?review=${statementId}" style="background:#3b82f6;color:white;padding:12px 24px;text-decoration:none;border-radius:6px;display:inline-block;margin:16px 0;">Review Statement</a>
        <p>Review each row, correct any errors, then confirm to create your commission records.</p>
      </div>
    `
  });
}

// ─── Missing Payment Found Email ───
export async function sendMissingPaymentEmail(
  email: string,
  count: number,
  totalVariance: number
) {
  await resend.emails.send({
    from: FROM,
    to: email,
    subject: `⚠️ ${count} missing commission${count > 1 ? 's' : ''} detected`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2 style="color: #dc2626;">Missing Commissions Detected</h2>
        <p>Our reconciliation engine found <strong>${count} missing or underpaid commission${count > 1 ? 's' : ''}</strong> totaling approximately <strong>$${totalVariance.toFixed(2)}</strong>.</p>
        <a href="${APP_URL}/missing" style="background:#dc2626;color:white;padding:12px 24px;text-decoration:none;border-radius:6px;display:inline-block;margin:16px 0;">View Missing Commissions</a>
      </div>
    `
  });
}

// ─── Weekly Summary Email ───
export async function sendWeeklySummaryEmail(
  email: string,
  agencyName: string,
  weekCommissions: number,
  openMissingTotal: number,
  renewalsThisWeek: number
) {
  await resend.emails.send({
    from: FROM,
    to: email,
    subject: `Weekly CommTrack Summary — ${agencyName}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2>Weekly Commission Summary</h2>
        <table style="width:100%;border-collapse:collapse;">
          <tr><td style="padding:8px;border-bottom:1px solid #eee;">Commissions This Week</td><td style="padding:8px;text-align:right;font-weight:bold;">$${weekCommissions.toFixed(2)}</td></tr>
          <tr><td style="padding:8px;border-bottom:1px solid #eee;color:${openMissingTotal > 0 ? '#dc2626' : '#666'};">Open Missing Commissions</td><td style="padding:8px;text-align:right;font-weight:bold;color:${openMissingTotal > 0 ? '#dc2626' : '#666'};">$${openMissingTotal.toFixed(2)}</td></tr>
          <tr><td style="padding:8px;">Policies Renewing This Week</td><td style="padding:8px;text-align:right;">${renewalsThisWeek}</td></tr>
        </table>
        <a href="${APP_URL}/dashboard" style="background:#3b82f6;color:white;padding:12px 24px;text-decoration:none;border-radius:6px;display:inline-block;margin:16px 0;">Open Dashboard</a>
      </div>
    `
  });
}

// ─── Producer Statement Email ───
export async function sendProducerStatementEmail(
  email: string,
  producerName: string,
  period: string,
  totalAmount: number,
  pdfBuffer: Buffer
) {
  await resend.emails.send({
    from: FROM,
    to: email,
    subject: `Your Commission Statement — ${period}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2>Commission Statement Attached</h2>
        <p>Hi ${producerName},</p>
        <p>Your commission statement for <strong>${period}</strong> is attached. Your total earnings this period: <strong>$${totalAmount.toFixed(2)}</strong>.</p>
      </div>
    `,
    attachments: [
      {
        filename: `commission-statement-${period}.pdf`,
        content: pdfBuffer.toString('base64')
      }
    ]
  });
}

// ─── Renewal Reminder Email ───
export async function sendRenewalReminderEmail(
  email: string,
  policies: { insuredName: string; renewalDate: string; carrier: string }[]
) {
  const rows = policies.map(p =>
    `<tr><td style="padding:6px 8px;border-bottom:1px solid #eee;">${p.insuredName}</td><td style="padding:6px 8px;border-bottom:1px solid #eee;">${p.carrier}</td><td style="padding:6px 8px;border-bottom:1px solid #eee;">${p.renewalDate}</td></tr>`
  ).join('');

  await resend.emails.send({
    from: FROM,
    to: email,
    subject: `${policies.length} policy renewal${policies.length > 1 ? 's' : ''} coming up`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2>Upcoming Policy Renewals</h2>
        <p>The following ${policies.length} policy renewal${policies.length > 1 ? 's are' : ' is'} coming up in the next 7 days:</p>
        <table style="width:100%;border-collapse:collapse;">
          <tr style="background:#f5f5f5;"><th style="padding:8px;text-align:left;">Insured</th><th style="padding:8px;text-align:left;">Carrier</th><th style="padding:8px;text-align:left;">Renewal Date</th></tr>
          ${rows}
        </table>
        <a href="${APP_URL}/policies?renewingIn=7" style="background:#3b82f6;color:white;padding:12px 24px;text-decoration:none;border-radius:6px;display:inline-block;margin:16px 0;">View Policies</a>
      </div>
    `
  });
}
```

Update the signup flow to call `sendWelcomeEmail` after the Agency + User are created.

Update `processStatementAsync` (Phase 3) to call `sendStatementParsedEmail` after parsing completes.

Update the reconciliation engine to call `sendMissingPaymentEmail` when new missing payments are created.

---

## Step 3 — Settings Page

### `app/(dashboard)/settings/page.tsx`

Use shadcn `Tabs` component with 4 tabs:

**Tab 1 — Profile**

Two sections:

Agency Info:
- Agency Name (text)
- NPN (text, optional)
- Phone (text, optional)
- Address, City, State, Zip (grid)
- "Save Agency Info" button

Your Account:
- Your Name (text)
- Email (text, read-only — can't change email here, direct to Supabase)
- Change Password section: "New Password" + "Confirm Password" inputs
- "Update Password" button → calls `supabase.auth.updateUser({ password })`

**Tab 2 — Team**

List all users in the agency (table: Name | Email | Role | Joined | Status | Actions).

Role dropdown per user (ADMIN / PRODUCER / VIEWER). Changing role calls a `PATCH /api/settings/team/[userId]` endpoint.

"Remove User" button → ConfirmDialog → soft-delete user (`isActive = false`).

"Invite Team Member" button → opens a modal:
- Email input
- Role selector
- "Send Invite" → calls `POST /api/settings/team/invite`
  - Creates a pending user record
  - Sends an invite email via Resend with a magic link

**`POST /api/settings/team/invite`:**
```typescript
const { email, role } = body;
// Check user limit for plan
// Create a Supabase auth invite via supabase.auth.admin.inviteUserByEmail(email)
// After they accept, they'll need to be linked to this agencyId
// Store their agencyId + role in a pending_invites table or handle in the callback route
```

**Tab 3 — Billing**

Current plan display:
- Plan name badge (TRIAL / SOLO / AGENCY / AGENCY_PRO)
- Price and billing period
- Trial end date (if TRIAL)
- Renewal date (if paid)

Usage stats:
- Carriers: X / Y max (progress bar)
- Producers: X / Y max
- Team members: X / Y max

Plan upgrade cards (only show plans above current):
- SOLO: $149/mo — "1 user, 20 carriers" — "Upgrade" button
- AGENCY: $299/mo — "5 producers, 50 carriers" — "Upgrade" button
- AGENCY_PRO: $399/mo — "15 producers, unlimited carriers" — "Upgrade" button

"Manage Billing & Invoices" button → calls `POST /api/stripe/portal` → redirect to Stripe portal

If `success=true` in URL params, show a green success toast: "Plan updated successfully!"

**Tab 4 — Notifications**

Store notification preferences in a JSON field on the Agency model (or a separate `NotificationPreference` table).

Toggles (all default to ON):
- Email me when a statement finishes parsing
- Email me weekly commission summary (every Monday)
- Email me when missing commissions are found
- Email me 7 days before policy renewals
- Email me if my billing payment fails

"Save Preferences" button → calls `PATCH /api/settings/notifications`.

---

## Step 4 — Onboarding Checklist Overlay

### Enhancement to Dashboard Page

This overlay is shown only when `agency.onboardingCompleted = false`.

**UI:** A card panel fixed to the bottom-right corner of the screen (or as a slide-in from the right). NOT a blocking modal.

```
╔════════════════════════════════╗
║ Getting Started          [✕]  ║
║ Complete these steps:          ║
║                                ║
║ ✓ Add your first carrier       ║
║ ✓ Add a commission schedule    ║
║ ○ Upload your first statement  ║
║ ○ Confirm a statement          ║
║                                ║
║ Progress: ██░░ 2 of 4         ║
╚════════════════════════════════╝
```

Each incomplete step is a clickable link.

When all 4 steps are complete:
- Show a "You're all set! 🎉" message for 3 seconds
- Then fade out and set `agency.onboardingCompleted = true` via `PATCH /api/settings/onboarding/complete`

The `[✕]` button dismisses the overlay for the session (store in Zustand, not DB — it comes back on next login until completed).

---

## Step 5 — Full Responsiveness Audit

Go through every page and verify this behavior:

**Sidebar:**
- Hidden on mobile (`md:hidden` on the sidebar element)
- Hamburger button in header visible only on mobile
- Sidebar slides in as overlay (absolute positioned, full height, shadow)
- Backdrop overlay closes sidebar on click
- All nav items have adequate tap target (min 44px height)

**Tables (DataTable):**
- Wrap in `overflow-x-auto` container on mobile
- First column (policy number, insured name, etc.) should be sticky/frozen: `position: sticky; left: 0; z-index: 1; background: white;`
- Horizontal scroll indicator visible on mobile

**Stat Cards (Dashboard):**
- `grid-cols-2` on mobile, `grid-cols-4` on desktop
- Each card full width on very small screens

**Forms:**
- Single column on mobile (`sm:grid-cols-1`)
- Multi-column grid on desktop (`sm:grid-cols-2`, `md:grid-cols-3`)

**Upload Dropzone:**
- Full width on all screen sizes
- Min height: 200px on mobile (larger tap target)

**Missing Payments Alert (Dashboard):**
- Always visible on mobile, cannot be dismissed (the red summary bar)
- Full width

**Modals/Dialogs:**
- Max width with padding so they don't touch screen edges on mobile
- Bottom-sheet style on very small screens if possible

---

## Step 6 — Global Error Handling

### `app/layout.tsx` — TanStack Query global error handler

```typescript
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      retry: 1
    },
    mutations: {
      onError: (error: Error) => {
        toast.error(error.message || 'Something went wrong. Please try again.');
      }
    }
  }
});
```

### API fetch utility

Create `lib/utils/fetch.ts` — a thin wrapper around `fetch` that throws proper errors:

```typescript
export async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const message = data.error || `Request failed: ${res.status}`;
    if (res.status === 403 && data.upgradeUrl) {
      // Plan limit hit — redirect to billing
      window.location.href = data.upgradeUrl;
    }
    throw new Error(message);
  }

  return res.json();
}
```

---

## Step 7 — Notification Preferences API

### Add `notificationPrefs` field to Agency model

Add to Prisma schema:
```prisma
model Agency {
  // ... existing fields
  notificationPrefs Json @default("{\"statementParsed\":true,\"weeklySummary\":true,\"missingPayment\":true,\"renewalReminder\":true,\"paymentFailed\":true}")
}
```

Run migration: `npx prisma migrate dev --name add-notification-prefs`

### `PATCH /api/settings/notifications`

Body: `{ statementParsed?: boolean, weeklySummary?: boolean, missingPayment?: boolean, renewalReminder?: boolean, paymentFailed?: boolean }`

Merge with existing prefs, update agency record.

---

## Step 8 — Add Supabase RLS Policies

In Supabase SQL editor, add Row Level Security to protect all tables. Since you're using Prisma as the ORM with a service role key for all operations, you primarily rely on application-level `agencyId` filtering. However, add basic RLS as a defense-in-depth layer:

```sql
-- Enable RLS on all tables
ALTER TABLE "Agency" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Carrier" ENABLE ROW LEVEL SECURITY;
-- (repeat for all tables)

-- Example policy: users can only see their own agency's data
-- (This applies to direct Supabase client queries, not Prisma service-role queries)
CREATE POLICY "Users can view own agency data" ON "Carrier"
  FOR ALL USING (
    "agencyId" = (
      SELECT "agencyId" FROM "User" WHERE "authId" = auth.uid()
    )
  );
```

For the `statements` storage bucket, add this policy:
```sql
CREATE POLICY "Agency path isolation" ON storage.objects
  FOR ALL USING (
    bucket_id = 'statements' AND
    (storage.foldername(name))[1] = (
      SELECT "agencyId" FROM "User" WHERE "authId" = auth.uid()
    )
  );
```

---

## Step 9 — Deployment Checklist

Before going live on Vercel:

**Environment:**
- [ ] All `.env.local` variables added to Vercel environment settings
- [ ] `NEXT_PUBLIC_APP_URL` set to the production domain

**Stripe:**
- [ ] Stripe webhook endpoint registered: `https://yourdomain.com/api/webhooks/stripe`
- [ ] Webhook secret (`STRIPE_WEBHOOK_SECRET`) updated with production value
- [ ] Test checkout flow end-to-end in Stripe test mode before going live

**Supabase:**
- [ ] Supabase Auth → allowed redirect URLs includes the production domain
- [ ] Supabase Storage RLS policies enabled
- [ ] Database RLS policies applied

**Database:**
- [ ] `npx prisma migrate deploy` run on production DB
- [ ] Prisma `generate` run (Vercel build step: `prisma generate && next build`)

**Vercel Build:**
Add to `package.json`:
```json
{
  "scripts": {
    "build": "prisma generate && next build",
    "postinstall": "prisma generate"
  }
}
```

**Domain & SSL:**
- [ ] Custom domain configured in Vercel
- [ ] SSL certificate active

**Monitoring:**
- [ ] Vercel function logs enabled
- [ ] Consider adding Sentry for error tracking (optional but recommended)

---

## Final QA Checklist

- [ ] Signup → creates agency → sends welcome email
- [ ] Login / logout / forgot password all work
- [ ] Middleware blocks unauthenticated users from all dashboard routes
- [ ] Carrier CRUD: create, edit, archive — plan limits enforced
- [ ] Policy CRUD: create, edit, term — duplicate policy number rejected
- [ ] Statement upload: drag file → AI parses → review → confirm
- [ ] Statement confirmation creates transactions and triggers reconciliation
- [ ] Missing payments appear after reconciliation and show correct amounts
- [ ] Missing payment status changes work (all valid transitions)
- [ ] Dispute export downloads with correct policy details
- [ ] Ledger shows all transactions with correct totals
- [ ] Ledger CSV and Excel exports download
- [ ] Producer CRUD: create, add split rules, view statement PDF
- [ ] All 6 report types return data and charts render
- [ ] Settings: profile save, password change, team invite, billing upgrade, notification toggles
- [ ] Stripe checkout → payment → plan tier updates in DB
- [ ] Stripe webhook handles subscription updates and cancellations
- [ ] All pages responsive on mobile: sidebar opens/closes, tables scroll, forms stack
- [ ] Onboarding checklist appears on first login and disappears when complete
- [ ] TypeScript strict mode: `npx tsc --noEmit` passes with no errors
- [ ] `npm run build` succeeds with no errors
