import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Terms of Service — CommiFlow',
  description:
    'Read the Terms of Service governing your use of the CommiFlow insurance commission tracking platform.',
};

export default function TermsOfServicePage() {
  const effectiveDate = 'June 15, 2026';

  return (
    <article className="legal-content">
      {/* Page Header */}
      <header className="mb-12">
        <p className="text-sm font-medium text-[#3b82f6] uppercase tracking-wider mb-3">
          Legal
        </p>
        <h1 className="text-3xl md:text-4xl font-bold text-white tracking-tight mb-4">
          Terms of Service
        </h1>
        <p className="text-[#8c909f] text-sm">
          Effective Date: {effectiveDate}
        </p>
      </header>

      {/* Introduction */}
      <section className="mb-10">
        <p className="text-[#c2c6d6] leading-relaxed mb-4">
          These Terms of Service (&ldquo;Terms&rdquo;) govern your access to and use of the CommiFlow 
          platform (the &ldquo;Service&rdquo;), operated by CommiFlow (&ldquo;we,&rdquo; 
          &ldquo;us,&rdquo; or &ldquo;our&rdquo;). By creating an account or using the Service, 
          you agree to be bound by these Terms.
        </p>
        <p className="text-[#c2c6d6] leading-relaxed">
          If you are using the Service on behalf of an organization (an insurance agency), you 
          represent and warrant that you have the authority to bind that organization to these Terms.
        </p>
      </section>

      {/* 1. Service Description */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">1</span>
          Service Description
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed mb-3">
          CommiFlow is a SaaS platform designed for independent insurance agents and small agencies 
          in the United States. The Service provides:
        </p>
        <ul className="list-disc list-inside text-[#c2c6d6] space-y-1.5 ml-2">
          <li>AI-powered parsing of carrier commission statements (PDF, Excel, CSV)</li>
          <li>Commission tracking and reconciliation against active policies</li>
          <li>Missing and underpaid commission detection</li>
          <li>Producer split management and statement generation</li>
          <li>Commission reporting and analytics</li>
          <li>Dispute export generation for carrier communication</li>
        </ul>
      </section>

      {/* 2. Account Registration */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">2</span>
          Account Registration and Security
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed mb-3">
          To use the Service, you must create an account and provide accurate, complete information.
        </p>
        <ul className="list-disc list-inside text-[#c2c6d6] space-y-1.5 ml-2">
          <li>You are responsible for maintaining the confidentiality of your account credentials.</li>
          <li>You must immediately notify us of any unauthorized access to your account.</li>
          <li>You are responsible for all activities that occur under your account.</li>
          <li>One agency account represents one business entity (tenant). All data within an agency is shared among its authorized users based on their role (Admin, Producer, Viewer).</li>
          <li>Admin users may invite additional team members. You are responsible for all users you invite and their actions on the Service.</li>
        </ul>
      </section>

      {/* 3. Subscription Plans and Billing */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">3</span>
          Subscription Plans and Billing
        </h2>

        <h3 className="text-base font-semibold text-white mt-6 mb-2">
          3.1 Plans and Pricing
        </h3>
        <p className="text-[#c2c6d6] leading-relaxed mb-3">
          The Service is offered through tiered subscription plans:
        </p>
        <div className="overflow-x-auto -mx-2 px-2">
          <table className="w-full text-sm border-collapse mb-4">
            <thead>
              <tr className="border-b border-white/10">
                <th className="text-left text-white font-semibold py-3 pr-4">Plan</th>
                <th className="text-left text-white font-semibold py-3 pr-4">Price</th>
                <th className="text-left text-white font-semibold py-3 pr-4">Carriers</th>
                <th className="text-left text-white font-semibold py-3 pr-4">Producers</th>
                <th className="text-left text-white font-semibold py-3">Users</th>
              </tr>
            </thead>
            <tbody className="text-[#c2c6d6]">
              <tr className="border-b border-white/[0.04]">
                <td className="py-3 pr-4 font-medium text-white">Trial</td>
                <td className="py-3 pr-4">Free (14 days)</td>
                <td className="py-3 pr-4">5</td>
                <td className="py-3 pr-4">1</td>
                <td className="py-3">1</td>
              </tr>
              <tr className="border-b border-white/[0.04]">
                <td className="py-3 pr-4 font-medium text-white">Solo</td>
                <td className="py-3 pr-4">$149/month</td>
                <td className="py-3 pr-4">20</td>
                <td className="py-3 pr-4">0</td>
                <td className="py-3">1</td>
              </tr>
              <tr className="border-b border-white/[0.04]">
                <td className="py-3 pr-4 font-medium text-white">Agency</td>
                <td className="py-3 pr-4">$299/month</td>
                <td className="py-3 pr-4">50</td>
                <td className="py-3 pr-4">5</td>
                <td className="py-3">5</td>
              </tr>
              <tr className="border-b border-white/[0.04]">
                <td className="py-3 pr-4 font-medium text-white">Agency Pro</td>
                <td className="py-3 pr-4">$399/month</td>
                <td className="py-3 pr-4">Unlimited</td>
                <td className="py-3 pr-4">15</td>
                <td className="py-3">15</td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-medium text-white">Enterprise</td>
                <td className="py-3 pr-4">Custom</td>
                <td className="py-3 pr-4">Unlimited</td>
                <td className="py-3 pr-4">Unlimited</td>
                <td className="py-3">Unlimited</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3 className="text-base font-semibold text-white mt-6 mb-2">
          3.2 Free Trial
        </h3>
        <p className="text-[#c2c6d6] leading-relaxed mb-4">
          New accounts begin with a 14-day free trial. No credit card is required for the trial. 
          At the end of the trial period, you must subscribe to a paid plan to continue using the 
          Service. If you do not subscribe, your account will be restricted until you select a plan.
        </p>

        <h3 className="text-base font-semibold text-white mt-6 mb-2">
          3.3 Billing
        </h3>
        <ul className="list-disc list-inside text-[#c2c6d6] space-y-1.5 ml-2 mb-4">
          <li>All paid plans are billed monthly in advance via Stripe.</li>
          <li>Prices are quoted in US Dollars (USD) and are exclusive of applicable taxes.</li>
          <li>You authorize us to charge the payment method on file for recurring subscription fees.</li>
          <li>If a payment fails, we will attempt to charge the payment method again. If payment continues to fail, your account may be downgraded or suspended.</li>
        </ul>

        <h3 className="text-base font-semibold text-white mt-6 mb-2">
          3.4 Plan Limits
        </h3>
        <p className="text-[#c2c6d6] leading-relaxed">
          Each plan has limits on the number of carriers, producers, and team members. If you 
          exceed these limits, the Service will prompt you to upgrade. You will not lose existing 
          data if you exceed limits, but you will be unable to create new resources beyond the 
          plan cap until you upgrade.
        </p>
      </section>

      {/* 4. Acceptable Use */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">4</span>
          Acceptable Use
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed mb-3">
          You agree not to:
        </p>
        <ul className="list-disc list-inside text-[#c2c6d6] space-y-1.5 ml-2">
          <li>Use the Service for any unlawful purpose or in violation of any applicable laws or regulations</li>
          <li>Upload files containing malware, viruses, or malicious code</li>
          <li>Attempt to gain unauthorized access to other agencies&apos; data or to the Service&apos;s underlying infrastructure</li>
          <li>Reverse-engineer, decompile, or disassemble the Service</li>
          <li>Use automated scripts, bots, or scraping tools to access the Service without our prior written consent</li>
          <li>Resell, sublicense, or redistribute the Service without authorization</li>
          <li>Interfere with or disrupt the integrity or performance of the Service</li>
          <li>Upload content that infringes on third-party intellectual property rights</li>
          <li>Share your login credentials with individuals outside of your authorized agency team</li>
        </ul>
      </section>

      {/* 5. Your Data */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">5</span>
          Your Data and Intellectual Property
        </h2>
        <h3 className="text-base font-semibold text-white mt-6 mb-2">
          5.1 Ownership
        </h3>
        <p className="text-[#c2c6d6] leading-relaxed mb-4">
          You retain all ownership rights to the data you upload and create in the Service, 
          including commission statements, policy data, and reports. We do not claim ownership 
          of your data.
        </p>

        <h3 className="text-base font-semibold text-white mt-6 mb-2">
          5.2 License to Us
        </h3>
        <p className="text-[#c2c6d6] leading-relaxed mb-4">
          You grant us a limited, non-exclusive, worldwide license to use, process, and store 
          your data solely to provide, maintain, and improve the Service. This includes 
          processing your uploaded statement files through our AI parsing pipeline.
        </p>

        <h3 className="text-base font-semibold text-white mt-6 mb-2">
          5.3 Data Portability
        </h3>
        <p className="text-[#c2c6d6] leading-relaxed mb-4">
          You may export your commission records, transaction ledger, and reports in CSV and 
          Excel formats at any time through the Service&apos;s export features.
        </p>

        <h3 className="text-base font-semibold text-white mt-6 mb-2">
          5.4 Data Immutability
        </h3>
        <p className="text-[#c2c6d6] leading-relaxed">
          Confirmed commission transactions are immutable financial records. Once a statement 
          is confirmed, the financial fields of its transactions (commission amounts, premium, 
          rates) cannot be modified. This is by design for data integrity. Errors must be 
          corrected through manual correction transactions, not by editing confirmed records.
        </p>
      </section>

      {/* 6. AI-Powered Features */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">6</span>
          AI-Powered Features
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed mb-3">
          The Service uses artificial intelligence (OpenAI GPT-4o) to parse commission statements. 
          You acknowledge and agree that:
        </p>
        <ul className="list-disc list-inside text-[#c2c6d6] space-y-1.5 ml-2">
          <li>AI parsing is provided as an assistive tool. Results may contain errors and should always be reviewed before confirmation.</li>
          <li>You are responsible for reviewing and verifying all AI-parsed commission data before confirming statements.</li>
          <li>We do not guarantee 100% accuracy of AI-generated outputs.</li>
          <li>Confirming a statement creates permanent financial records. This action is irreversible.</li>
          <li>Extracted text from your statement files is sent to OpenAI&apos;s API for processing but is not used to train AI models.</li>
        </ul>
      </section>

      {/* 7. Service Availability */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">7</span>
          Service Availability and Modifications
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed mb-3">
          We strive to maintain high availability of the Service but do not guarantee uninterrupted 
          access. We reserve the right to:
        </p>
        <ul className="list-disc list-inside text-[#c2c6d6] space-y-1.5 ml-2">
          <li>Perform scheduled maintenance with reasonable advance notice</li>
          <li>Modify, update, or discontinue features of the Service</li>
          <li>Change pricing for future subscription periods with 30 days&apos; notice</li>
          <li>Impose or adjust plan-tier limits</li>
        </ul>
      </section>

      {/* 8. Termination */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">8</span>
          Termination
        </h2>
        <h3 className="text-base font-semibold text-white mt-6 mb-2">
          8.1 By You
        </h3>
        <p className="text-[#c2c6d6] leading-relaxed mb-4">
          You may cancel your subscription at any time through the Stripe customer portal 
          accessible from Settings → Billing. Your access will continue until the end of the 
          current billing period.
        </p>

        <h3 className="text-base font-semibold text-white mt-6 mb-2">
          8.2 By Us
        </h3>
        <p className="text-[#c2c6d6] leading-relaxed mb-4">
          We may suspend or terminate your access to the Service immediately if you:
        </p>
        <ul className="list-disc list-inside text-[#c2c6d6] space-y-1.5 ml-2 mb-4">
          <li>Violate these Terms or the Acceptable Use policy</li>
          <li>Fail to pay subscription fees after multiple billing attempts</li>
          <li>Engage in fraudulent or illegal activity</li>
        </ul>

        <h3 className="text-base font-semibold text-white mt-6 mb-2">
          8.3 After Termination
        </h3>
        <p className="text-[#c2c6d6] leading-relaxed">
          Upon termination, your data will be retained for 90 days. During this period, you may 
          contact us to request a data export. After 90 days, we will permanently delete your 
          data from our systems, including uploaded statement files.
        </p>
      </section>

      {/* 9. Limitation of Liability */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">9</span>
          Limitation of Liability
        </h2>
        <div className="glass-card rounded-xl p-5 mb-4">
          <p className="text-[#c2c6d6] leading-relaxed text-sm">
            TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, IN NO EVENT SHALL COMMIFLOW, ITS 
            DIRECTORS, EMPLOYEES, PARTNERS, AGENTS, OR AFFILIATES BE LIABLE FOR ANY INDIRECT, 
            INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, INCLUDING WITHOUT LIMITATION, 
            LOSS OF PROFITS, DATA, USE, GOODWILL, OR OTHER INTANGIBLE LOSSES, RESULTING FROM YOUR 
            ACCESS TO OR USE OF (OR INABILITY TO ACCESS OR USE) THE SERVICE.
          </p>
        </div>
        <p className="text-[#c2c6d6] leading-relaxed mb-3">
          Specifically:
        </p>
        <ul className="list-disc list-inside text-[#c2c6d6] space-y-1.5 ml-2">
          <li>We are not liable for financial losses resulting from inaccurate AI parsing of commission statements. You are responsible for reviewing parsed data before confirmation.</li>
          <li>We are not liable for missed commissions that the reconciliation engine does not detect. The Service is an assistive tool, not a guarantee of complete commission recovery.</li>
          <li>Our total liability to you for all claims arising from the Service shall not exceed the amounts you paid to us in the twelve (12) months preceding the claim.</li>
        </ul>
      </section>

      {/* 10. Disclaimer of Warranties */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">10</span>
          Disclaimer of Warranties
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed mb-4">
          THE SERVICE IS PROVIDED &ldquo;AS IS&rdquo; AND &ldquo;AS AVAILABLE&rdquo; WITHOUT 
          WARRANTIES OF ANY KIND, EITHER EXPRESS OR IMPLIED, INCLUDING, BUT NOT LIMITED TO, 
          IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND 
          NON-INFRINGEMENT.
        </p>
        <p className="text-[#c2c6d6] leading-relaxed">
          We do not warrant that the Service will be uninterrupted, error-free, or free of 
          harmful components, or that AI-generated parsing results will be accurate in all cases.
        </p>
      </section>

      {/* 11. Indemnification */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">11</span>
          Indemnification
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed">
          You agree to indemnify and hold harmless CommiFlow and its officers, directors, 
          employees, and agents from any claims, damages, losses, liabilities, costs, or 
          expenses (including reasonable attorneys&apos; fees) arising from your use of the 
          Service, your violation of these Terms, or your violation of any rights of a third party.
        </p>
      </section>

      {/* 12. Governing Law */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">12</span>
          Governing Law
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed">
          These Terms shall be governed by and construed in accordance with the laws of the 
          State of Delaware, United States, without regard to its conflict of law provisions. 
          Any legal action or proceeding arising under these Terms shall be brought exclusively 
          in the federal or state courts located in Delaware, and you consent to personal 
          jurisdiction and venue therein.
        </p>
      </section>

      {/* 13. Changes to Terms */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">13</span>
          Changes to These Terms
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed">
          We reserve the right to modify these Terms at any time. We will provide at least 30 
          days&apos; notice of material changes by posting the updated Terms and/or notifying you 
          by email. Your continued use of the Service after the effective date of the revised 
          Terms constitutes your acceptance of the changes.
        </p>
      </section>

      {/* 14. Contact */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-white mb-4 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#3b82f6]/10 flex items-center justify-center text-sm font-bold text-[#3b82f6]">14</span>
          Contact Us
        </h2>
        <p className="text-[#c2c6d6] leading-relaxed mb-3">
          If you have any questions about these Terms, please contact us:
        </p>
        <div className="glass-card rounded-xl p-5">
          <p className="text-[#c2c6d6] leading-relaxed">
            <strong className="text-white">CommiFlow</strong><br />
            Email:{' '}
            <a href="mailto:legal@commiflow.com" className="text-[#3b82f6] hover:text-[#60a5fa] underline underline-offset-2 transition-colors">
              legal@commiflow.com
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
