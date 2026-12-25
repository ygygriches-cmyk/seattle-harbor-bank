
import nodemailer from 'nodemailer';

export interface AuthEmailResult {
  delivered: boolean;
  provider: 'resend' | 'smtp' | 'development-log';
  devPath?: string;
}

function htmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function hasSmtpConfig(): boolean {
  return Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS
  );
}

function createSmtpTransport() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure:
      process.env.SMTP_SECURE === 'true' ||
      Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

export function isEmailDeliveryConfigured(): boolean {
  return hasSmtpConfig() || Boolean(process.env.RESEND_API_KEY);
}

function emailOrigin(): string {
  return (
    process.env.EMAIL_LINK_ORIGIN ||
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : '') ||
    ''
  );
}

async function sendWithResend(params: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    throw new Error('Resend is not configured.');
  }

  const from = process.env.EMAIL_FROM || 'onboarding@resend.dev';

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [params.to],
      subject: params.subject,
      html: params.html,
      ...(params.text ? { text: params.text } : {}),
      ...(params.replyTo ? { reply_to: params.replyTo } : {}),
    }),
  });

  if (!res.ok) {
    console.error('Resend email delivery failed with status', res.status);
    throw new Error('Email delivery failed');
  }
}

export async function sendAuthEmail(params: {
  to: string;
  token: string;
  kind: 'verify' | 'reset';
}): Promise<AuthEmailResult> {
  const pathName =
    params.kind === 'verify' ? '/verify-email' : '/reset-password';

  const devPath = `${pathName}?token=${encodeURIComponent(params.token)}`;

  const exposeDevLink =
    process.env.NODE_ENV !== 'production' &&
    process.env.EXPOSE_DEV_EMAIL_LINKS === 'true';

  const origin = emailOrigin().replace(/\/$/, '');
  const link = `${origin || (exposeDevLink ? 'http://localhost:3000' : '')}${devPath}`;

  if (!origin && process.env.NODE_ENV === 'production') {
    throw new Error(
      'EMAIL_LINK_ORIGIN (or NEXT_PUBLIC_APP_URL) must be configured for production email links.'
    );
  }

  const subject =
    params.kind === 'verify'
      ? 'Verify your Seattle Harbor Bank email address'
      : 'Reset your Seattle Harbor Bank password';

  const intro =
    params.kind === 'verify'
      ? 'Confirm your email address to finish setting up your account. This link expires in 30 minutes.'
      : 'Use the secure link below to choose a new password. This link expires in 30 minutes.';

  const html = `
    <div style="font-family:Arial,sans-serif;background:#f6f8fc;padding:32px;color:#0a2242">
      <div style="max-width:560px;margin:auto;background:#fff;border:1px solid #e5eaf3;border-radius:20px;padding:32px">
        <div style="font-weight:800;letter-spacing:2px;font-size:14px">SEATTLE HARBOR BANK</div>
        <h1 style="font-size:24px;line-height:1.3">${params.kind === 'verify' ? 'Verify your email' : 'Reset your password'}</h1>
        <p style="line-height:1.6;color:#42526e">${htmlEscape(intro)}</p>
        <p>
          <a href="${htmlEscape(link)}" style="display:inline-block;background:#0a2242;color:#fff;text-decoration:none;padding:14px 24px;border-radius:10px;font-weight:700">
            Continue
          </a>
        </p>
        <p style="font-size:12px;line-height:1.6;color:#6b778c">
          If you did not request this, you can safely ignore this email. Never share verification codes with support.
        </p>
      </div>
    </div>`;

  // Gmail SMTP takes priority when configured.
  if (hasSmtpConfig()) {
    const transport = createSmtpTransport();

    await transport.sendMail({
      from: process.env.EMAIL_FROM || process.env.SMTP_USER,
      to: params.to,
      subject,
      html,
      text: `${intro}\n\n${link}`,
    });

    return {
      delivered: true,
      provider: 'smtp',
      ...(exposeDevLink ? { devPath } : {}),
    };
  }

  // Resend is used only when SMTP is not configured.
  if (process.env.RESEND_API_KEY) {
    await sendWithResend({
      to: params.to,
      subject,
      html,
      text: `${intro}\n\n${link}`,
    });

    return {
      delivered: true,
      provider: 'resend',
      ...(exposeDevLink ? { devPath } : {}),
    };
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('Email provider is not configured.');
  }

  console.info(
    `[development-mailbox] ${params.kind} for ${params.to}: ${devPath}`
  );

  return {
    delivered: false,
    provider: 'development-log',
    ...(exposeDevLink ? { devPath } : {}),
  };
}

/**
 * Sends an operational alert email.
 * Gmail SMTP takes priority, with Resend as fallback.
 */
export async function sendAlertEmail(params: {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
}): Promise<boolean> {
  const { to, subject, text, replyTo } = params;

  const html = `
    <div style="font-family:Arial,sans-serif;background:#f6f8fc;padding:32px;color:#0a2242">
      <div style="max-width:560px;margin:auto;background:#fff;border:1px solid #e5eaf3;border-radius:20px;padding:32px">
        <div style="font-weight:800;letter-spacing:2px;font-size:14px">SEATTLE HARBOR BANK</div>
        <p style="font-weight:700;margin-top:18px">${htmlEscape(subject)}</p>
        <div style="line-height:1.6;color:#42526e;white-space:pre-line">${htmlEscape(text)}</div>
      </div>
    </div>`;

  try {
    // Gmail SMTP takes priority.
    if (hasSmtpConfig()) {
      const transport = createSmtpTransport();

      await transport.sendMail({
        from: process.env.EMAIL_FROM || process.env.SMTP_USER,
        to,
        subject,
        html,
        text,
        ...(replyTo ? { replyTo } : {}),
      });

      return true;
    }

    // Resend fallback.
    if (process.env.RESEND_API_KEY) {
      await sendWithResend({
        to,
        subject,
        html,
        text,
        replyTo,
      });

      return true;
    }
  } catch (error) {
    console.error(
      'Alert email failed:',
      error instanceof Error ? error.message : 'Unknown error'
    );
    return false;
  }

  console.info(`[alert-email not configured] to=${to} subject=${subject}`);
  return false;
}
