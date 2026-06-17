import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy Policy — CommiFlow',
  description:
    'Learn how CommiFlow collects, uses, and protects your personal information and commission data.',
};

export default function PrivacyPolicyPage() {
  const effectiveDate = 'June 15, 2026';

  return (
    <article className="legal-content">
      {/* Page Header */}
      <header className="mb-12">
        <p className="text-sm font-medium text-[#3b82f6] uppercase tracking-wider mb-3">
          Legal
        </p>
        <h1 className="text-3xl md:text-4xl font-bold text-white tracking-tight mb-4">
          Privacy Policy
        </h1>
        <p className="text-[#8c909f] text-sm">
          Effective Date: {effectiveDate}
        </p>
      </header>

      {/* Introduction */}
      <section className="mb-10">
        <p className="text-[#c2c6d6] leading-relaxed mb-4">
          CommiFlow (&ldquo;we,&rdquo; &ldquo;us,&rdquo; or &ldquo;our&rdquo;) operates the CommiFlow platform 
          (the &ldquo;Service&rdquo;), a SaaS application for independent insurance agents and agencies 
          in the United States that tracks, reconciles, and analyzes commission payments. This 
          Privacy Policy explains how we collect, use, disclose, and safeguard your information 
          when you use our Service.
        </p>
        <p className="text-[#c2c6d6] leading-relaxed">
          By accessing or using the Service, you agree to this Privacy Policy. If you do not 
          agree with the terms of this Privacy Policy, please do not access the Service.
        </p>
      </section>

      {/* 1. Information We Collect */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">1</span>
          Information We Collect
        </h2>

        <h3 className="text-base font-semibold text-white mt-6 mb-2">
          1.1 Account Information
        </h3>
        <p className="text-[#c2c6d6] leading-relaxed mb-3">
          When you create an account, we collect:
        </p>
        <ul className="list-disc list-inside text-[#c2c6d6] space-y-1.5 ml-2 mb-4">
          <li>Full name and email address</li>
          <li>Agency name, NPN (National Producer Number), phone number, and business address</li>
          <li>Password (stored securely via Supabase Auth — we never store plaintext passwords)</li>
          <li>User role within the agency (Admin, Producer, or Viewer)</li>
        </ul>

        <h3 className="text-base font-semibold text-white mt-6 mb-2">
          1.2 Commission and Financial Data
        </h3>
        <p className="text-[#c2c6d6] leading-relaxed mb-3">
          To provide the Service, we process:
        </p>
        <ul className="list-disc list-inside text-[#c2c6d6] space-y-1.5 ml-2 mb-4">
          <li>Commission statement files you upload (PDF, Excel, CSV formats)</li>
          <li>Parsed commission data including policy numbers, insured names, premium amounts, commission rates, and carrier details</li>
          <li>Policy information including carrier names, policy numbers, effective/expiration dates, and annual premiums</li>
          <li>Producer split rules and commission allocation data</li>
          <li>Reconciliation results and missing payment records</li>
        </ul>

        <h3 className="text-base font-semibold text-white mt-6 mb-2">
          1.3 Payment Information
        </h3>
        <p className="text-[#c2c6d6] leading-relaxed mb-4">
          We use Stripe to process subscription payments. We do <strong className="text-white">not</strong> store 
          your credit card numbers, CVV, or full payment card details on our servers. Stripe handles 
          all payment data in accordance with PCI DSS Level 1 compliance. We store only your Stripe 
          customer ID and subscription ID to manage your billing.
        </p>

        <h3 className="text-base font-semibold text-white mt-6 mb-2">
          1.4 Usage Data
        </h3>
        <p className="text-[#c2c6d6] leading-relaxed mb-3">
          We automatically collect certain information when you use the Service:
        </p>
        <ul className="list-disc list-inside text-[#c2c6d6] space-y-1.5 ml-2">
          <li>Browser type and version, device type, and operating system</li>
          <li>IP address and approximate geographic location</li>
          <li>Pages visited, features used, and time spent on the Service</li>
          <li>Error logs and performance metrics to improve service reliability</li>
        </ul>
      </section>

      {/* 2. How We Use Your Information */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">2</span>
          How We Use Your Information
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed mb-3">
          We use the information we collect to:
        </p>
        <ul className="list-disc list-inside text-[#c2c6d6] space-y-1.5 ml-2">
          <li>Provide, maintain, and improve the Service</li>
          <li>Parse and process uploaded commission statements using AI technology</li>
          <li>Reconcile commission payments against active policies and detect missing or underpaid commissions</li>
          <li>Generate commission reports, producer statements, and dispute exports</li>
          <li>Process subscription payments and manage your billing account</li>
          <li>Send transactional emails (welcome emails, statement-parsed notifications, missing-payment alerts, weekly summaries, renewal reminders, and producer statements)</li>
          <li>Enforce plan-tier limits and manage team access</li>
          <li>Respond to customer support requests and communicate about the Service</li>
          <li>Monitor and analyze usage trends to improve the user experience</li>
          <li>Detect, prevent, and address technical issues and security threats</li>
        </ul>
      </section>

      {/* 3. Third-Party Services */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">3</span>
          Third-Party Service Providers
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed mb-4">
          We share your information with the following trusted third-party service providers strictly 
          to operate and improve the Service. Each provider is contractually bound to protect your data:
        </p>

        <div className="overflow-x-auto -mx-2 px-2">
          <table className="w-full text-sm border-collapse mb-4">
            <thead>
              <tr className="border-b border-white/10">
                <th className="text-left text-white font-semibold py-3 pr-4">Provider</th>
                <th className="text-left text-white font-semibold py-3 pr-4">Purpose</th>
                <th className="text-left text-white font-semibold py-3">Data Shared</th>
              </tr>
            </thead>
            <tbody className="text-[#c2c6d6]">
              <tr className="border-b border-white/[0.04]">
                <td className="py-3 pr-4 font-medium text-white">Supabase</td>
                <td className="py-3 pr-4">Authentication, database hosting, and file storage</td>
                <td className="py-3">Account credentials, all application data, uploaded statement files</td>
              </tr>
              <tr className="border-b border-white/[0.04]">
                <td className="py-3 pr-4 font-medium text-white">OpenAI</td>
                <td className="py-3 pr-4">AI-powered commission statement parsing (GPT-4o)</td>
                <td className="py-3">Text content extracted from uploaded statement files (used for parsing only — not used to train AI models)</td>
              </tr>
              <tr className="border-b border-white/[0.04]">
                <td className="py-3 pr-4 font-medium text-white">Stripe</td>
                <td className="py-3 pr-4">Subscription billing and payment processing</td>
                <td className="py-3">Email address, payment card details (handled directly by Stripe)</td>
              </tr>
              <tr className="border-b border-white/[0.04]">
                <td className="py-3 pr-4 font-medium text-white">Resend</td>
                <td className="py-3 pr-4">Transactional email delivery</td>
                <td className="py-3">Email address, name, and email content</td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-medium text-white">Vercel</td>
                <td className="py-3 pr-4">Application hosting and serverless functions</td>
                <td className="py-3">Request logs, IP addresses, performance data</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="glass-card rounded-xl p-4 mt-4">
          <p className="text-sm text-[#c2c6d6] leading-relaxed">
            <strong className="text-[#3b82f6]">Important — AI Data Usage:</strong> When you upload commission 
            statements, the extracted text is sent to OpenAI for parsing via their API. Per OpenAI&apos;s 
            API data usage policy, data submitted through the API is <strong className="text-white">not</strong> used 
            to train or improve OpenAI models. Your commission data remains private.
          </p>
        </div>
      </section>

      {/* 4. Data Security */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">4</span>
          Data Security
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed mb-3">
          We implement industry-standard security measures to protect your information:
        </p>
        <ul className="list-disc list-inside text-[#c2c6d6] space-y-1.5 ml-2 mb-4">
          <li><strong className="text-white">Tenant Isolation:</strong> All data is strictly segregated by agency. Every database query is filtered by agency ID, ensuring no agency can access another agency&apos;s data.</li>
          <li><strong className="text-white">Encryption in Transit:</strong> All data transmitted between your browser and our servers is encrypted using TLS/SSL (HTTPS).</li>
          <li><strong className="text-white">Encryption at Rest:</strong> Database and file storage are encrypted at rest through our hosting providers&apos; infrastructure.</li>
          <li><strong className="text-white">Row-Level Security:</strong> Database-level security policies enforce data isolation as an additional layer beyond application-level controls.</li>
          <li><strong className="text-white">Authentication:</strong> We use Supabase Auth with secure password hashing (bcrypt). Magic link login is available as a passwordless option.</li>
          <li><strong className="text-white">Role-Based Access:</strong> Three user roles (Admin, Producer, Viewer) limit data access and actions within your agency.</li>
          <li><strong className="text-white">File Storage Security:</strong> Uploaded statement files are stored in agency-specific paths with Row-Level Security policies restricting access.</li>
          <li><strong className="text-white">Webhook Verification:</strong> Stripe webhook payloads are verified using cryptographic signatures to prevent tampering.</li>
        </ul>
        <p className="text-[#c2c6d6] leading-relaxed">
          While we strive to use commercially acceptable means to protect your information, no 
          method of electronic storage or transmission over the Internet is 100% secure. We cannot 
          guarantee absolute security.
        </p>
      </section>

      {/* 5. Data Retention */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">5</span>
          Data Retention
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed mb-3">
          We retain your data as follows:
        </p>
        <ul className="list-disc list-inside text-[#c2c6d6] space-y-1.5 ml-2">
          <li><strong className="text-white">Account Data:</strong> Retained for the duration of your active subscription, plus 90 days after cancellation to allow for reactivation.</li>
          <li><strong className="text-white">Commission Records:</strong> Confirmed commission transactions are immutable records retained for the life of your account. This is essential for financial accuracy and audit purposes.</li>
          <li><strong className="text-white">Uploaded Files:</strong> Statement files are retained in secure storage while your account is active. They are deleted within 90 days of account termination.</li>
          <li><strong className="text-white">Usage Logs:</strong> Server and application logs are retained for up to 30 days for debugging and performance monitoring.</li>
          <li><strong className="text-white">Archived Carriers:</strong> Carriers with associated transactions are archived (soft-deleted) rather than permanently removed, preserving historical reporting integrity.</li>
        </ul>
      </section>

      {/* 6. Your Rights */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">6</span>
          Your Rights and Choices
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed mb-3">
          Depending on your jurisdiction, you may have the following rights:
        </p>
        <ul className="list-disc list-inside text-[#c2c6d6] space-y-1.5 ml-2 mb-4">
          <li><strong className="text-white">Access:</strong> Request a copy of the personal data we hold about you.</li>
          <li><strong className="text-white">Correction:</strong> Request correction of inaccurate or incomplete data. You can update your profile and agency information directly in Settings.</li>
          <li><strong className="text-white">Deletion:</strong> Request deletion of your personal data, subject to our retention obligations for financial records.</li>
          <li><strong className="text-white">Data Portability:</strong> You can export your commission ledger and reports in CSV and Excel formats directly from the Service.</li>
          <li><strong className="text-white">Email Preferences:</strong> Manage your notification preferences in Settings → Notifications. You can opt out of weekly summaries, renewal reminders, and other non-essential communications at any time.</li>
          <li><strong className="text-white">Account Closure:</strong> Contact us to close your account. We will delete your data in accordance with our retention policy.</li>
        </ul>
        <p className="text-[#c2c6d6] leading-relaxed">
          To exercise any of these rights, contact us at{' '}
          <a href="mailto:privacy@commiflow.com" className="text-[#3b82f6] hover:text-[#60a5fa] underline underline-offset-2 transition-colors">
            privacy@commiflow.com
          </a>.
        </p>
      </section>

      {/* 7. Cookies */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">7</span>
          Cookies and Tracking
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed mb-3">
          We use cookies and similar technologies for the following purposes:
        </p>
        <ul className="list-disc list-inside text-[#c2c6d6] space-y-1.5 ml-2 mb-4">
          <li><strong className="text-white">Essential Cookies:</strong> Required for authentication and session management (e.g., Supabase auth tokens). These cannot be disabled.</li>
          <li><strong className="text-white">Functional Cookies:</strong> Store your preferences such as notification settings and onboarding state.</li>
        </ul>
        <p className="text-[#c2c6d6] leading-relaxed">
          We do not use third-party advertising or marketing cookies. We do not sell your data 
          to advertisers.
        </p>
      </section>

      {/* 8. Children's Privacy */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">8</span>
          Children&apos;s Privacy
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed">
          The Service is intended for use by insurance professionals and business users. We do 
          not knowingly collect personal information from children under 13. If you believe we 
          have inadvertently collected such information, please contact us immediately and we 
          will take steps to delete it.
        </p>
      </section>

      {/* 9. Changes */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">9</span>
          Changes to This Privacy Policy
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed">
          We may update this Privacy Policy from time to time. We will notify you of material 
          changes by posting the new Privacy Policy on this page with an updated effective date 
          and, where appropriate, by sending an email notification. We encourage you to review 
          this Privacy Policy periodically.
        </p>
      </section>

      {/* 10. Contact */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">10</span>
          Contact Us
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed mb-3">
          If you have any questions or concerns about this Privacy Policy, please contact us:
        </p>
        <div className="glass-card rounded-xl p-5">
          <p className="text-[#c2c6d6] leading-relaxed">
            <strong className="text-white">CommiFlow</strong><br />
            Email:{' '}
            <a href="mailto:privacy@commiflow.com" className="text-[#3b82f6] hover:text-[#60a5fa] underline underline-offset-2 transition-colors">
              privacy@commiflow.com
            </a>
          </p>
        </div>
      </section>

      {/* Navigation to other legal pages */}
      <nav className="mt-16 pt-8 border-t border-white/[0.06]">
        <p className="text-sm text-[#8c909f] mb-3">Other legal documents:</p>
        <div className="flex flex-wrap gap-4">
          <Link
            href="/legal/terms"
            className="text-sm text-[#3b82f6] hover:text-[#60a5fa] underline underline-offset-2 transition-colors"
          >
            Terms of Service
          </Link>
          <Link
            href="/legal/refund"
            className="text-sm text-[#3b82f6] hover:text-[#60a5fa] underline underline-offset-2 transition-colors"
          >
            Refund Policy
          </Link>
        </div>
      </nav>
    </article>
  );
}
