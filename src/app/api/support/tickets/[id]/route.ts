import { db } from '@/lib/db';
import { apiRoute, parseJsonBody } from '@/lib/api';
import { requireAuth, auditLog } from '@/lib/auth';
import { ApiError } from '@/lib/errors';
import { cleanText } from '@/lib/validation';
import { sendAlertEmail } from '@/lib/email';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (req, ctx) => {
  const { user } = await requireAuth(req);
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const ticket = await db().supportTicket.findFirst({
    where: { id, userId: user.id },
    include: { messages: { orderBy: { createdAt: 'asc' } } },
  });
  if (!ticket) throw new ApiError(404, 'TICKET_NOT_FOUND');
  return {
    ticket: {
      id: ticket.id,
      reference: ticket.reference,
      subject: ticket.subject,
      category: ticket.category,
      status: ticket.status,
      createdAt: ticket.createdAt.toISOString(),
      updatedAt: ticket.updatedAt.toISOString(),
      messages: ticket.messages.map((m) => ({
        id: m.id,
        body: m.body,
        isMine: m.userId === user.id && !m.isStaff,
        isStaff: m.isStaff,
        createdAt: m.createdAt.toISOString(),
      })),
    },
  };
}, { csrf: false });

export const POST = apiRoute(async (req, ctx) => {
  const { user } = await requireAuth(req);
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const ticket = await db().supportTicket.findFirst({ where: { id, userId: user.id } });
  if (!ticket) throw new ApiError(404, 'TICKET_NOT_FOUND');
  if (ticket.status === 'CLOSED') throw new ApiError(409, 'TICKET_CLOSED');
  const body = await parseJsonBody<{ message?: unknown }>(req);
  const text = typeof body.message === 'string' ? cleanText(body.message, 4000) : '';
  if (text.length < 2) throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors: { message: 'validationRequired' } });
  const msg = await db().supportMessage.create({
    data: { ticketId: ticket.id, userId: user.id, body: text },
  });
  await db().supportTicket.update({
    where: { id: ticket.id },
    data: { updatedAt: new Date(), ...(ticket.status === 'RESOLVED' ? { status: 'OPEN' } : {}) },
  });
  const adminEmail = process.env.ADMIN_ALERT_EMAIL?.trim();
  if (adminEmail) {
    await sendAlertEmail({
      to: adminEmail,
      subject: `Support reply ${ticket.reference} — ${ticket.subject}`,
      text: [`Reference: ${ticket.reference}`, `From: ${user.fullName} <${user.email}>`, '', text].join('\n'),
      replyTo: user.email,
    }).catch(() => false);
  }
  return {
    ok: true,
    message: { id: msg.id, body: msg.body, isMine: true, createdAt: msg.createdAt.toISOString() },
  };
});

export const PATCH = apiRoute(async (req, ctx) => {
  const { user } = await requireAuth(req);
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const ticket = await db().supportTicket.findFirst({ where: { id, userId: user.id } });
  if (!ticket) throw new ApiError(404, 'TICKET_NOT_FOUND');
  const body = await parseJsonBody<{ action?: unknown }>(req);
  if (body.action !== 'close' && body.action !== 'reopen') throw new ApiError(400, 'INVALID_ACTION');
  const updated = await db().supportTicket.update({
    where: { id: ticket.id },
    data: { status: body.action === 'close' ? 'CLOSED' : 'OPEN' },
  });
  await auditLog({ userId: user.id, action: `SUPPORT_TICKET_${updated.status}`, entityType: 'SupportTicket', entityId: ticket.id });
  return { ok: true, status: updated.status };
});
