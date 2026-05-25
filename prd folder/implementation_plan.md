# CommTrackPro Feature Implementation Plan

Based on the feature audit, we will roll out the remaining features in a phased, prioritized approach. We are replacing Stripe with **Lemon Squeezy** as the payment provider for F-24.

## User Review Required
> [!IMPORTANT]
> - **Lemon Squeezy**: We will rename `stripeCustomerId`/`paddleCustomerId` fields to `lemonSqueezyCustomerId` etc. Please confirm if you have a Lemon Squeezy account ready to test webhooks.
> - **Pricing**: The PRD says $149 / $299 / $399 but the code has $49 / $99 / $199. I will update the code to match the PRD.
> - **OCR**: For image statement parsing, we will need to use a cloud API or an OCR library (e.g. OpenAI Vision API since you're already using OpenAI, or Tesseract). OpenAI Vision is easiest.

## Open Questions
> [!NOTE]
> - Should we use OpenAI's Vision capabilities for parsing image statements (JPG/PNG)? You are already using OpenAI for text parsing.
> - For cron jobs (Renewal Alerts, Weekly Summaries), are you planning to use Vercel Cron, or a third-party scheduler like Trigger.dev / GitHub Actions?

---

## Phases

### Phase 1: Revenue & Core (Critical)
*Goal: Ensure the application can collect revenue and stay stable under load.*

1. **Database Connection Pool Fix**
   - Update `DATABASE_URL` pooling to `connection_limit=1` for Vercel serverless compatibility to prevent pool exhaustion.
2. **F-24: Lemon Squeezy Billing**
   - Update `schema.prisma` to add `lemonSqueezyCustomerId` and `lemonSqueezySubId` (remove Stripe/Paddle fields).
   - Implement `/api/billing/checkout` to generate Lemon Squeezy checkout URLs.
   - Implement `/api/webhooks/lemonsqueezy` to handle `subscription_created`, `subscription_updated`, `subscription_cancelled`, and `subscription_payment_failed`.
3. **Plan Pricing Sync**
   - Update `PLAN_PRICING` in `backend/src/routes/billing.ts` to match PRD ($149, $299, $399).

### Phase 2: Communication & Engagement (High)
*Goal: Retain users and keep them informed.*

1. **F-22: Complete Transactional Emails**
   - Implement Welcome Email (on signup).
   - Implement Payment Failed Email (triggered via Lemon Squeezy webhook).
   - Implement Missing Payment Detected Email.
2. **F-23 & F-26: Notification Preferences**
   - Build Settings UI (Profile Edit & Notifications tabs).
   - Wire up `User.notificationPrefs` so users can toggle email types.
   - Update email sender logic to check preferences before sending.
3. **F-10: Cron Triggers**
   - Set up `vercel.json` (or equivalent) for `/api/jobs/check-renewals` and `/api/jobs/weekly-summary`.

### Phase 3: Core Parsing Enhancement (High)
*Goal: Fulfill the final critical parsing requirement.*

1. **F-01: Image OCR Parsing**
   - Integrate OpenAI Vision API (or equivalent) to extract text/tables from JPG/PNG statement uploads before passing to the parser.

### Phase 4: Polish & Reporting (Medium)
*Goal: Fix minor UX gaps and expand reporting limits.*

1. **F-14 & F-06: Export Enhancements**
   - Add CSV/Excel export to all 6 Standard Reports.
   - Increase Ledger export cap from 5,000 to 10,000.
   - Fix export filename format to `commissions-YYYY-MM-DD.csv/xlsx`.
2. **F-03: Coverage UI**
   - Render the Coverage Indicator widget on the `/missing` payments page.
3. **F-08: Producer Statement PDF**
   - Generate actual PDF attachments for the producer statement emails (using a library like `pdfkit` or `puppeteer-core`).

## Verification Plan
### Automated Tests
- Test Lemon Squeezy webhooks locally using `ngrok` or the Lemon Squeezy CLI.
- Verify image parsing by uploading test JPG/PNG statements.

### Manual Verification
- Proceed through the Lemon Squeezy test mode checkout.
- Toggle notification preferences and verify emails are conditionally sent.
- Export > 5,000 rows to verify the cap and filename.
