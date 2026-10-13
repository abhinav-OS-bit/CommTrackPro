import { Resend } from "resend";
import { env } from "../env";

const resend = new Resend(env.RESEND_API_KEY);
const fromEmail = env.RESEND_FROM_EMAIL;
const frontendUrl = env.FRONTEND_URL;

function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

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
  },
) {
  try {
    await resend.emails.send({
      from: `CommiFlow <${fromEmail}>`,
      to: email,
      subject: "Your Weekly Commission Summary",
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
    console.error("[Email Service] Failed to send weekly summary", err);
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
  },
) {
  try {
    await resend.emails.send({
      from: `CommiFlow <${fromEmail}>`,
      to: email,
      subject: `Renewal Reminder: ${policy.insuredName}`,
      html: `
        <h1>Renewal Reminder</h1>
        <p>The following policy is set to renew on <strong>${policy.renewalDate.toLocaleDateString()}</strong>:</p>
        <ul>
          <li><strong>Insured:</strong> ${escapeHtml(policy.insuredName)}</li>
          <li><strong>Policy #:</strong> ${escapeHtml(policy.policyNumber)}</li>
          <li><strong>Carrier:</strong> ${escapeHtml(policy.carrierName)}</li>
        </ul>
        <p>Please reach out to the client to ensure coverage remains active.</p>
        <p><a href="${frontendUrl}/policies">Manage Policies</a></p>
      `,
    });
  } catch (err) {
    console.error("[Email Service] Failed to send renewal reminder", err);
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
  },
) {
  try {
    await resend.emails.send({
      from: `CommiFlow <${fromEmail}>`,
      to: email,
      subject: `Statement Processed: ${data.carrierName} — ${data.rowCount} rows parsed`,
      html: `
        <h1>Statement Processed Successfully</h1>
        <p>Your carrier statement has been parsed and is ready for review:</p>
        <ul>
          <li><strong>File:</strong> ${escapeHtml(data.fileName)}</li>
          <li><strong>Carrier:</strong> ${escapeHtml(data.carrierName)}</li>
          <li><strong>Rows Parsed:</strong> ${data.rowCount}</li>
          <li><strong>Total Amount:</strong> $${data.totalAmount.toFixed(2)}</li>
        </ul>
        <p><a href="${frontendUrl}/statements">Review Statement →</a></p>
      `,
    });
  } catch (err) {
    console.error(
      "[Email Service] Failed to send statement-parsed notification",
      err,
    );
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
  },
  attachment?: {
    filename: string;
    content: Buffer;
  },
) {
  try {
    await resend.emails.send({
      from: `CommiFlow <${fromEmail}>`,
      to: email,
      subject: `Your Commission Statement for ${data.period}`,
      html: `
        <h1>Commission Statement Ready</h1>
        <p>Hi ${escapeHtml(data.producerName)},</p>
        <p>Your commission statement for <strong>${escapeHtml(data.period)}</strong> is now available:</p>
        <ul>
          <li><strong>Period:</strong> ${escapeHtml(data.period)}</li>
          <li><strong>Total Commission:</strong> $${data.totalCommission.toFixed(2)}</li>
        </ul>
        <p>Please find your detailed PDF statement attached to this email.</p>
        <p>Please contact your agency administrator if you have any questions.</p>
      `,
      ...(attachment && {
        attachments: [
          {
            filename: attachment.filename,
            content: attachment.content,
          },
        ],
      }),
    });
  } catch (err) {
    console.error(
      "[Email Service] Failed to send producer statement notification",
      err,
    );
  }
}

/**
 * Sends a welcome email upon signup.
 */
export async function sendWelcomeEmail(email: string, name: string) {
  try {
    await resend.emails.send({
      from: `CommiFlow <${fromEmail}>`,
      to: email,
      subject: "Welcome to CommiFlow!",
      html: `
        <h1>Welcome, ${escapeHtml(name)}!</h1>
        <p>Thank you for joining CommiFlow. We are excited to help you streamline your commission tracking.</p>
        <p>To get started, please set up your agency profile and add your first carrier.</p>
        <p><a href="${frontendUrl}/dashboard">Go to Dashboard</a></p>
      `,
    });
  } catch (err) {
    console.error("[Email Service] Failed to send welcome email", err);
  }
}

/**
 * Sends a payment failed notification.
 */
export async function sendPaymentFailed(email: string) {
  try {
    await resend.emails.send({
      from: `CommiFlow <${fromEmail}>`,
      to: email,
      subject: "Action Required: Subscription Payment Failed",
      html: `
        <h1>Payment Failed</h1>
        <p>We were unable to process the payment for your CommiFlow subscription.</p>
        <p>Please update your billing information to ensure uninterrupted access to your account.</p>
        <p><a href="${frontendUrl}/settings?tab=billing">Update Billing Info</a></p>
      `,
    });
  } catch (err) {
    console.error("[Email Service] Failed to send payment failed email", err);
  }
}

/**
 * Sends an email when a new missing payment is detected.
 */
export async function sendMissingPaymentDetected(
  email: string,
  data: {
    policyNumber: string;
    insuredName: string;
    expectedAmount: number;
    carrierName: string;
  },
) {
  try {
    await resend.emails.send({
      from: `CommiFlow <${fromEmail}>`,
      to: email,
      subject: `Missing Payment Detected: ${data.carrierName} - ${data.policyNumber}`,
      html: `
        <h1>Missing Payment Alert</h1>
        <p>We detected a missing or underpaid commission for the following policy:</p>
        <ul>
          <li><strong>Carrier:</strong> ${escapeHtml(data.carrierName)}</li>
          <li><strong>Policy #:</strong> ${escapeHtml(data.policyNumber)}</li>
          <li><strong>Insured:</strong> ${escapeHtml(data.insuredName)}</li>
          <li><strong>Expected Amount:</strong> $${data.expectedAmount.toFixed(2)}</li>
        </ul>
        <p><a href="${frontendUrl}/missing-payments">View Missing Payments</a></p>
      `,
    });
  } catch (err) {
    console.error("[Email Service] Failed to send missing payment email", err);
  }
}
