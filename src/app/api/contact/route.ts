import { db } from '@/lib/db';
import { apiRoute, newReference, parseJsonBody, enforceRateLimit, clientIp, getClientUserAgent } from '@/lib/api';
import { cleanText, emailSchema } from '@/lib/validation';
import { ApiError } from '@/lib/errors';
import { auditLog } from '@/lib/auth';
import { sendAlertEmail } from '@/lib/email';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (req) => {
  await enforceRateLimit(req, 'contact-form', 6, 3600);
  const body = await parseJsonBody<Record<string, unknown>>(req);
  // Honeypot: automated bots filling hidden "website" field get a generic acceptance without persistence.
  if (typeof body.website === 'string' && body.website.length > 0) return { ok: true };

  const name = typeof body.name === 'string' ? cleanText(body.name, 120) : '';
  const subject = typeof body.subject === 'string' ? cleanText(body.subject, 160) : '';
  const message = typeof body.message === 'string' ? cleanText(body.message, 3000) : '';
  const emailParsed = emailSchema.safeParse(body.email);
  const fieldErrors: Record<string, string> = {};
  if (name.length < 2) fieldErrors.name = 'validationRequired';
  if (!emailParsed.success) fieldErrors.email = 'validationEmail';
  if (subject.length < 3) fieldErrors.subject = 'validationRequired';
  if (message.length < 10) fieldErrors.message = 'validationRequired';
  if (Object.keys(fieldErrors).length || !emailParsed.success) {
    throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors });
  }

  const saved = await db().contactMessage.create({
    data: {
      reference: newReference('MSG'),
      name,
      email: emailParsed.data,
      subject,
      message,
      country: typeof body.country === 'string' ? body.country.slice(0, 2) : null,
    },
  });
  const adminEmail = process.env.ADMIN_ALERT_EMAIL?.trim();
  if (adminEmail) {
    await sendAlertEmail({
      to: adminEmail,
      subject: `New contact message ${saved.reference} — ${subject}`,
      text: [`Reference: ${saved.reference}`, `Name: ${name}`, `Email: ${emailParsed.data}`, `Subject: ${subject}`, '', message].join('\n'),
      replyTo: emailParsed.data,
    }).catch(() => false);
  }
  await auditLog({
    userId: null,
    action: 'CONTACT_MESSAGE_RECEIVED',
    entityType: 'ContactMessage',
    entityId: saved.id,
    metadata: { reference: saved.reference },
    ipAddress: clientIp(req),
    userAgent: getClientUserAgent(req),
  });
  return { ok: true, reference: saved.reference };
});
