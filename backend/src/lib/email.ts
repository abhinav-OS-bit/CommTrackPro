import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);
const fromEmail = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';
const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';

/**
 * Sends a weekly summary email to an agency's admin users.
 */
export async function sendWeeklySummary(
  email: string,
  stats: {
    totalCommissions: number;
    missingCount: number;
    missingTotal: number;
    newPolicies: number;
  }
) {
  try {
    await resend.emails.send({
      from: `CommTrack Pro <${fromEmail}>`,
      to: email,
      subject: 'Your Weekly Commission Summary',
      html: `
        <h1>Weekly Summary</h1>
        <p>Here is how your agency performed this week:</p>
        <ul>
          <li><strong>Total Commissions:</strong> $${stats.totalCommissions.toFixed(2)}</li>
          <li><strong>New Missing Payments:</strong> ${stats.missingCount} ($${stats.missingTotal.toFixed(2)})</li>
          <li><strong>New Policies Added:</strong> ${stats.newPolicies}</li>
        </ul>
        <p><a href="${frontendUrl}/dashboard">View your full dashboard</a></p>
      `,
    });
  } catch (err) {
    console.error('[Email Service] Failed to send weekly summary', err);
  }
}

/**
 * Sends a renewal reminder email for a specific policy.
 */
export async function sendRenewalReminder(
  email: string,
  policy: {
    insuredName: string;
    policyNumber: string;
    renewalDate: Date;
    carrierName: string;
  }
) {
  try {
    await resend.emails.send({
      from: `CommTrack Pro <${fromEmail}>`,
      to: email,
      subject: `Renewal Reminder: ${policy.insuredName}`,
      html: `
        <h1>Renewal Reminder</h1>
        <p>The following policy is set to renew on <strong>${policy.renewalDate.toLocaleDateString()}</strong>:</p>
        <ul>
          <li><strong>Insured:</strong> ${policy.insuredName}</li>
          <li><strong>Policy #:</strong> ${policy.policyNumber}</li>
          <li><strong>Carrier:</strong> ${policy.carrierName}</li>
        </ul>
        <p>Please reach out to the client to ensure coverage remains active.</p>
        <p><a href="${frontendUrl}/policies">Manage Policies</a></p>
      `,
    });
  } catch (err) {
    console.error('[Email Service] Failed to send renewal reminder', err);
  }
}

/**
 * Sends a notification when a statement has been successfully parsed.
 */
export async function sendStatementParsed(
  email: string,
  data: {
    fileName: string;
    rowCount: number;
    carrierName: string;
    totalAmount: number;
  }
) {
  try {
    await resend.emails.send({
      from: `CommTrack Pro <${fromEmail}>`,
      to: email,
      subject: `Statement Processed: ${data.carrierName} — ${data.rowCount} rows parsed`,
      html: `
        <h1>Statement Processed Successfully</h1>
        <p>Your carrier statement has been parsed and is ready for review:</p>
        <ul>
          <li><strong>File:</strong> ${data.fileName}</li>
          <li><strong>Carrier:</strong> ${data.carrierName}</li>
          <li><strong>Rows Parsed:</strong> ${data.rowCount}</li>
          <li><strong>Total Amount:</strong> $${data.totalAmount.toFixed(2)}</li>
        </ul>
        <p><a href="${frontendUrl}/statements">Review Statement →</a></p>
      `,
    });
  } catch (err) {
    console.error('[Email Service] Failed to send statement-parsed notification', err);
  }
}

/**
 * Sends a notification to a producer when their commission statement is ready.
 */
export async function sendProducerStatementReady(
  email: string,
  data: {
    producerName: string;
    period: string;
    totalCommission: number;
  }
) {
  try {
    await resend.emails.send({
      from: `CommTrack Pro <${fromEmail}>`,
      to: email,
      subject: `Your Commission Statement for ${data.period}`,
      html: `
        <h1>Commission Statement Ready</h1>
        <p>Hi ${data.producerName},</p>
        <p>Your commission statement for <strong>${data.period}</strong> is now available:</p>
        <ul>
          <li><strong>Period:</strong> ${data.period}</li>
          <li><strong>Total Commission:</strong> $${data.totalCommission.toFixed(2)}</li>
        </ul>
        <p>Please contact your agency administrator if you have any questions.</p>
      `,
    });
  } catch (err) {
    console.error('[Email Service] Failed to send producer statement notification', err);
  }
}

