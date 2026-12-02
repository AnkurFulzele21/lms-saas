/**
 * Transactional email helper via Resend REST API (zero extra npm deps).
 * Set RESEND_API_KEY and EMAIL_FROM in .env.local to send live emails.
 */

interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
}

export async function sendTransactionalEmail({ to, subject, html }: SendEmailParams) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim() || "CourseForge <noreply@courseforge.dev>";

  if (!apiKey || apiKey.includes("placeholder")) {
    console.info(`[email:dry-run] To: ${to} | Subject: ${subject}`);
    return { sent: false, dryRun: true };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ from, to: [to], subject, html }),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error(`[email:error] ${res.status}: ${errText}`);
    return { sent: false, error: errText };
  }
  return { sent: true };
}

export async function sendPurchaseReceiptEmail(params: {
  to: string;
  studentName: string;
  courseTitle: string;
  courseUrl: string;
  orderId: string;
  amountFormatted: string;
}) {
  return sendTransactionalEmail({
    to: params.to,
    subject: `Receipt & Access Unlocked: ${params.courseTitle}`,
    html: `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#18181B;">
        <h2>Welcome to ${params.courseTitle}!</h2>
        <p>Hi ${params.studentName || "Builder"},</p>
        <p>Your payment of <strong>${params.amountFormatted}</strong> (Order <code>${params.orderId}</code>) is confirmed.</p>
        <p style="margin:24px 0;">
          <a href="${params.courseUrl}" style="background:#18181B;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:600;">
            Start Learning →
          </a>
        </p>
        <p style="font-size:12px;color:#6E6D6A;">SAC 999293 · CourseForge Academy</p>
      </div>
    `,
  });
}
