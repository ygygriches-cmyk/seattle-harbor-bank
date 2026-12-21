import { db } from '@/lib/db';
import { apiRoute, newReference, parseJsonBody, enforceRateLimit } from '@/lib/api';
import { ApiError } from '@/lib/errors';
import { cleanText, emailSchema } from '@/lib/validation';
import { sendAlertEmail } from '@/lib/email';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (req) => {
  await enforceRateLimit(req, 'public-support', 5, 3600);
  const body = await parseJsonBody<Record<string, unknown>>(req);
  if (typeof body.website === 'string' && body.website) return { ok: true };
  const emailParsed = emailSchema.safeParse(body.email);
  if (!emailParsed.success) throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors: { email: 'validationEmail' } });
  const name = typeof body.name === 'string' ? cleanText(body.name, 120) : '';
  const subject = typeof body.subject === 'string' ? cleanText(body.subject, 160) : '';
  const message = typeof body.message === 'string' ? cleanText(body.message, 4000) : '';
  const category = typeof body.category === 'string' ? cleanText(body.category, 40) : 'GENERAL';
  if (name.length < 2 || subject.length < 4 || message.length < 10) {
    throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors: { form: 'validationRequired' } });
  }
  const ticket = await db().supportTicket.create({
    data: {
      reference: newReference('SUP'),
      userId: null,
      email: emailParsed.data,
      name,
      category,
      subject,
      messages: { create: [{ userId: null, body: message }] },
    },
  });
  const adminEmail = process.env.ADMIN_ALERT_EMAIL?.trim();
  if (adminEmail) {
    const escalated = category === 'REPORT';
    await sendAlertEmail({
      to: adminEmail,
      subject: `${escalated ? 'Escalated report' : 'New support ticket'} ${ticket.reference} — ${subject}`,
      text: [
        `Reference: ${ticket.reference}`,
        `Category: ${category}${escalated ? ' (ESCALATED)' : ''}`,
        `Name: ${name}`,
        `Email: ${emailParsed.data}`,
        `Subject: ${subject}`,
        '',
        message,
      ].join('\n'),
      replyTo: emailParsed.data,
    }).catch(() => false);
  }
  return { ok: true, reference: ticket.reference };
});
