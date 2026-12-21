import { db } from '@/lib/db';
import { apiRoute, parseJsonBody } from '@/lib/api';
import { requireRole, auditLog } from '@/lib/auth';
import { ApiError } from '@/lib/errors';
import { cleanText } from '@/lib/validation';
import { sendAlertEmail } from '@/lib/email';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (req) => {
  const { user } = await requireRole(req, ['ADMIN', 'SUPPORT']);
  const ticketId = new URL(req.url).searchParams.get('ticketId');
  if (ticketId) {
    const ticket = await db().supportTicket.findUnique({
      where: { id: ticketId },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    if (!ticket) throw new ApiError(404, 'TICKET_NOT_FOUND');
    return {
      ticket: {
        id: ticket.id,
        reference: ticket.reference,
        name: ticket.name,
        email: ticket.email,
        subject: ticket.subject,
        category: ticket.category,
        status: ticket.status,
        createdAt: ticket.createdAt.toISOString(),
        updatedAt: ticket.updatedAt.toISOString(),
        messages: ticket.messages.map((m) => ({
          id: m.id,
          body: m.body,
          isMine: m.userId === user.id,
          isStaff: m.isStaff,
          createdAt: m.createdAt.toISOString(),
        })),
      },
    };
  }
  const tickets = await db().supportTicket.findMany({
    orderBy: { updatedAt: 'desc' },
    take: 100,
    include: { _count: { select: { messages: true } } },
  });
  return {
    tickets: tickets.map((t) => ({
      id: t.id,
      reference: t.reference,
      name: t.name,
      email: t.email,
      subject: t.subject,
      category: t.category,
      isPublic: t.userId === null,
      status: t.status,
      updatedAt: t.updatedAt.toISOString(),
      messageCount: t._count.messages,
    })),
  };
}, { csrf: false });

export const PATCH = apiRoute(async (req) => {
  const { user } = await requireRole(req, ['ADMIN', 'SUPPORT']);
  const body = await parseJsonBody<{ ticketId?: unknown; reply?: unknown; status?: unknown }>(req);
  if (typeof body.ticketId !== 'string') throw new ApiError(400, 'INVALID_INPUT');
  const ticket = await db().supportTicket.findUnique({ where: { id: body.ticketId } });
  if (!ticket) throw new ApiError(404, 'TICKET_NOT_FOUND');
  const reply = typeof body.reply === 'string' ? cleanText(body.reply, 4000) : '';
  if (reply) {
    await db().supportMessage.create({
      data: { ticketId: ticket.id, userId: user.id, isStaff: true, body: reply },
    });
    // Public (live-chat) customers have no dashboard thread: email them the reply.
    if (!ticket.userId) {
      await sendAlertEmail({
        to: ticket.email,
        subject: `Re: ${ticket.subject} (${ticket.reference})`,
        text: `Hello ${ticket.name},\n\n${reply}\n\n— Seattle Harbor Bank Support\nReference: ${ticket.reference}`,
        replyTo: process.env.ADMIN_ALERT_EMAIL?.trim() || undefined,
      }).catch(() => false);
    }
  }
  if (typeof body.status === 'string' && ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].includes(body.status)) {
    await db().supportTicket.update({ where: { id: ticket.id }, data: { status: body.status as never } });
  } else {
    await db().supportTicket.update({ where: { id: ticket.id }, data: { status: 'IN_PROGRESS', updatedAt: new Date() } });
  }
  await auditLog({ userId: user.id, action: 'ADMIN_SUPPORT_UPDATED', entityType: 'SupportTicket', entityId: ticket.id });
  return { ok: true };
});
