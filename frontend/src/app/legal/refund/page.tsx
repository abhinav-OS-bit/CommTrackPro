import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Refund Policy — CommiFlow',
  description:
    'Understand CommiFlow\'s refund policy for subscription plans, including cancellation, prorated credits, and refund eligibility.',
};

export default function RefundPolicyPage() {
  const effectiveDate = 'June 15, 2026';

  return (
    <article className="legal-content">
      {/* Page Header */}
      <header className="mb-12">
        <p className="text-sm font-medium text-[#3b82f6] uppercase tracking-wider mb-3">
          Legal
        </p>
        <h1 className="text-3xl md:text-4xl font-bold text-white tracking-tight mb-4">
          Refund Policy
        </h1>
        <p className="text-[#8c909f] text-sm">
          Effective Date: {effectiveDate}
        </p>
      </header>

      {/* Introduction */}
      <section className="mb-10">
        <p className="text-[#c2c6d6] leading-relaxed mb-4">
          This Refund Policy outlines the terms under which CommiFlow (&ldquo;we,&rdquo; 
          &ldquo;us,&rdquo; or &ldquo;our&rdquo;) provides refunds for subscription payments. 
          We are committed to fair practices and want to ensure you are satisfied with our Service.
        </p>
        <div className="glass-card rounded-xl p-5">
          <p className="text-sm text-[#c2c6d6] leading-relaxed">
            <strong className="text-[#3b82f6]">Quick Summary:</strong> You can cancel your 
            subscription anytime. The free trial requires no payment. Paid subscriptions are 
            eligible for a full refund within 7 days of payment. After 7 days, you can still 
            cancel, but no refund is issued for the current billing period.
          </p>
        </div>
      </section>

      {/* 1. Free Trial */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">1</span>
          Free Trial
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed mb-3">
          All new accounts begin with a <strong className="text-white">14-day free trial</strong>:
        </p>
        <ul className="list-disc list-inside text-[#c2c6d6] space-y-1.5 ml-2">
          <li>No credit card is required to start your trial.</li>
          <li>You have full access to the Service within the Trial plan limits (up to 5 carriers, 1 producer, 1 user).</li>
          <li>If you do not subscribe to a paid plan before the trial ends, your account will be restricted — no data is deleted.</li>
          <li>Since no payment is collected during the trial, there is nothing to refund.</li>
        </ul>
      </section>

      {/* 2. Cancellation */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">2</span>
          Cancellation Policy
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed mb-3">
          You may cancel your subscription at any time:
        </p>
        <ul className="list-disc list-inside text-[#c2c6d6] space-y-1.5 ml-2 mb-4">
          <li>Navigate to <strong className="text-white">Settings → Billing</strong> and click &ldquo;Manage Billing &amp; Invoices&rdquo; to access the Stripe customer portal.</li>
          <li>Cancel directly through the Stripe portal.</li>
          <li>Your access continues until the end of the current billing period.</li>
          <li>After the billing period ends, your account will revert to a restricted state. Your data is retained for 90 days.</li>
        </ul>
        <div className="glass-card rounded-xl p-5">
          <p className="text-sm text-[#c2c6d6] leading-relaxed">
            <strong className="text-[#3b82f6]">Note:</strong> Cancellation stops future charges 
            only. It does not immediately remove your access — you can continue using the Service 
            until the end of your paid period.
          </p>
        </div>
      </section>

      {/* 3. Refund Eligibility */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">3</span>
          Refund Eligibility
        </h2>

        <h3 className="text-base font-semibold text-white mt-6 mb-2">
          3.1 Within 7 Days of Payment (Full Refund)
        </h3>
        <p className="text-[#c2c6d6] leading-relaxed mb-4">
          If you are dissatisfied with the Service, you may request a <strong className="text-white">full refund 
          within 7 days</strong> of any subscription payment. This applies to:
        </p>
        <ul className="list-disc list-inside text-[#c2c6d6] space-y-1.5 ml-2 mb-4">
          <li>Your first subscription payment after the free trial</li>
          <li>Any subsequent monthly renewal payment</li>
          <li>Payments charged after a plan upgrade</li>
        </ul>

        <h3 className="text-base font-semibold text-white mt-6 mb-2">
          3.2 After 7 Days (No Refund)
        </h3>
        <p className="text-[#c2c6d6] leading-relaxed mb-4">
          After the 7-day window, we do not issue refunds for the current billing period. You 
          may still cancel your subscription to prevent future charges, and you will retain 
          access through the end of the billing cycle.
        </p>

        <h3 className="text-base font-semibold text-white mt-6 mb-2">
          3.3 Plan Downgrades
        </h3>
        <p className="text-[#c2c6d6] leading-relaxed">
          If you downgrade from a higher-tier plan to a lower-tier plan, the change takes effect 
          at the start of the next billing cycle. We do not issue prorated refunds for the 
          remainder of the current billing period on the higher-tier plan.
        </p>
      </section>

      {/* 4. Exceptional Circumstances */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">4</span>
          Exceptional Circumstances
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed mb-3">
          We may issue refunds outside the standard 7-day window in the following exceptional 
          circumstances:
        </p>
        <ul className="list-disc list-inside text-[#c2c6d6] space-y-1.5 ml-2">
          <li><strong className="text-white">Duplicate Charges:</strong> If you were charged twice for the same billing period due to a technical error.</li>
          <li><strong className="text-white">Extended Service Outage:</strong> If the Service experienced a significant, prolonged outage that materially prevented you from using it during a billing period.</li>
          <li><strong className="text-white">Billing Error:</strong> If you were charged an incorrect amount (e.g., charged for a higher plan than you subscribed to).</li>
          <li><strong className="text-white">Unauthorized Charges:</strong> If a charge was made without your authorization (subject to investigation).</li>
        </ul>
      </section>

      {/* 5. How to Request a Refund */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">5</span>
          How to Request a Refund
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed mb-4">
          To request a refund, please contact our support team with the following information:
        </p>
        <div className="glass-card rounded-xl p-5 mb-4">
          <ol className="list-decimal list-inside text-[#c2c6d6] space-y-2">
            <li>Your account email address</li>
            <li>Agency name associated with your account</li>
            <li>Date of the charge you are requesting a refund for</li>
            <li>Reason for the refund request</li>
          </ol>
        </div>
        <p className="text-[#c2c6d6] leading-relaxed mb-3">
          Send your request to:{' '}
          <a href="mailto:billing@commiflow.com" className="text-[#3b82f6] hover:text-[#60a5fa] underline underline-offset-2 transition-colors">
            billing@commiflow.com
          </a>
        </p>
        <p className="text-[#c2c6d6] leading-relaxed">
          We will review your request and respond within <strong className="text-white">3–5 business 
          days</strong>. Approved refunds are processed through Stripe and may take an additional 
          5–10 business days to appear on your statement, depending on your payment provider.
        </p>
      </section>

      {/* 6. Non-Refundable Items */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">6</span>
          Non-Refundable Items
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed mb-3">
          The following are not eligible for refunds:
        </p>
        <ul className="list-disc list-inside text-[#c2c6d6] space-y-1.5 ml-2">
          <li>Subscription payments older than 7 days (except in exceptional circumstances)</li>
          <li>Accounts terminated for violation of our Terms of Service or Acceptable Use policy</li>
          <li>Enterprise plan custom contracts (governed by separate agreements)</li>
          <li>Partial month usage — we do not prorate refunds for partial billing periods</li>
        </ul>
      </section>

      {/* 7. Chargebacks */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">7</span>
          Chargebacks
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed">
          We encourage you to contact us directly before initiating a chargeback with your bank 
          or credit card provider. We are committed to resolving billing disputes quickly and 
          fairly. Filing a chargeback without first contacting us may result in your account 
          being suspended pending investigation.
        </p>
      </section>

      {/* 8. Changes to This Policy */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">8</span>
          Changes to This Policy
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed">
          We reserve the right to modify this Refund Policy at any time. Changes will be posted 
          on this page with an updated effective date. Material changes will be communicated via 
          email. The Refund Policy in effect at the time of your payment applies to that payment.
        </p>
      </section>

      {/* 9. Contact */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">9</span>
          Contact Us
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed mb-3">
          For billing questions or refund requests:
        </p>
        <div className="glass-card rounded-xl p-5">
          <p className="text-[#c2c6d6] leading-relaxed">
            <strong className="text-white">CommiFlow Billing Support</strong><br />
            Email:{' '}
            <a href="mailto:billing@commiflow.com" className="text-[#3b82f6] hover:text-[#60a5fa] underline underline-offset-2 transition-colors">
              billing@commiflow.com
            </a>
          </p>
        </div>
      </section>

      {/* Navigation to other legal pages */}
      <nav className="mt-16 pt-8 border-t border-white/[0.06]">
        <p className="text-sm text-[#8c909f] mb-3">Other legal documents:</p>
        <div className="flex flex-wrap gap-4">
          <Link
            href="/legal/privacy"
            className="text-sm text-[#3b82f6] hover:text-[#60a5fa] underline underline-offset-2 transition-colors"
          >
            Privacy Policy
          </Link>
          <Link
            href="/legal/terms"
            className="text-sm text-[#3b82f6] hover:text-[#60a5fa] underline underline-offset-2 transition-colors"
          >
            Terms of Service
          </Link>
        </div>
      </nav>
    </article>
  );
}
