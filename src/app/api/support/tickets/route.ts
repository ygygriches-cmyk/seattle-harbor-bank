import { db } from '@/lib/db';
import { apiRoute, newReference, parseJsonBody, clientIp, getClientUserAgent } from '@/lib/api';
import { requireAuth, auditLog } from '@/lib/auth';
import { ApiError } from '@/lib/errors';
import { enforceRateLimit } from '@/lib/api';
import { cleanText } from '@/lib/validation';
import { createNotification } from '@/lib/notifications';
import { sendAlertEmail } from '@/lib/email';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CATEGORIES = new Set(['GENERAL', 'PAYMENTS', 'CARDS', 'SECURITY', 'PROFILE', 'FEEDBACK']);

export const GET = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  const tickets = await db().supportTicket.findMany({
    where: { userId: user.id },
    include: { _count: { select: { messages: true } } },
    orderBy: { updatedAt: 'desc' },
    take: 100,
  });
  return {
    tickets: tickets.map((t) => ({
      id: t.id,
      reference: t.reference,
      category: t.category,
      subject: t.subject,
      status: t.status,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
      messageCount: t._count.messages,
    })),
  };
}, { csrf: false });

export const POST = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  await enforceRateLimit(req, 'support-ticket', 30, 3600);
  const body = await parseJsonBody<Record<string, unknown>>(req);
  const category = typeof body.category === 'string' && CATEGORIES.has(body.category) ? body.category : 'GENERAL';
  const subject = typeof body.subject === 'string' ? cleanText(body.subject, 160) : '';
  const message = typeof body.message === 'string' ? cleanText(body.message, 4000) : '';
  if (subject.length < 4) throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors: { subject: 'validationRequired' } });
  if (message.length < 10) throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors: { message: 'validationRequired' } });

  const ticket = await db().supportTicket.create({
    data: {
      reference: newReference('SUP'),
      userId: user.id,
      email: user.email,
      name: user.fullName,
      category,
      subject,
      messages: {
        create: [{ userId: user.id, body: message }],
      },
    },
  });
  await auditLog({ userId: user.id, action: 'SUPPORT_TICKET_CREATED', entityType: 'SupportTicket', entityId: ticket.id });
  const adminEmail = process.env.ADMIN_ALERT_EMAIL?.trim();
  if (adminEmail) {
    await sendAlertEmail({
      to: adminEmail,
      subject: `New support ticket ${ticket.reference} — ${subject}`,
      text: [`Reference: ${ticket.reference}`, `Category: ${category}`, `Name: ${user.fullName}`, `Email: ${user.email}`, `Subject: ${subject}`, '', message].join('\n'),
      replyTo: user.email,
    }).catch(() => false);
  }
  await createNotification({
    userId: user.id,
    category: 'SUPPORT',
    title: 'Support ticket opened',
    body: 'Your support request has been recorded.',
    titleKey: 'notifSupportTitle',
    bodyKey: 'notifSupportBody',
    href: '/dashboard/support',
  });
  void clientIp;
  void getClientUserAgent;
  return { ok: true, ticketId: ticket.id, reference: ticket.reference };
});
