import { db } from '@/lib/db';
import { apiRoute, parseJsonBody } from '@/lib/api';
import { requireAuth, auditLog } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function serialize(n: {
  id: string;
  category: string;
  title: string;
  body: string;
  titleKey: string | null;
  bodyKey: string | null;
  href: string | null;
  readAt: Date | null;
  createdAt: Date;
}) {
  return {
    id: n.id,
    category: n.category,
    title: n.title,
    body: n.body,
    titleKey: n.titleKey,
    bodyKey: n.bodyKey,
    href: n.href,
    readAt: n.readAt?.toISOString() ?? null,
    createdAt: n.createdAt.toISOString(),
  };
}

export const GET = apiRoute(async (req) => {
  const { user, session } = await requireAuth(req);
  void session;
  const filter = req.nextUrl.searchParams.get('filter');
  const notifications = await db().notification.findMany({
    where: { userId: user.id, ...(filter === 'unread' ? { readAt: null } : {}) },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  const unreadCount = await db().notification.count({ where: { userId: user.id, readAt: null } });
  return {
    notifications: notifications.map(serialize),
    unreadCount,
    preferences: {
      notifyEmail: user.notifyEmail,
      notifySecurity: user.notifySecurity,
      notifyTransactions: user.notifyTransactions,
      notifyMarketing: user.notifyMarketing,
    },
  };
}, { csrf: false });

export const PATCH = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  const body = await parseJsonBody<Record<string, unknown>>(req);

  if (body.action === 'markAllRead') {
    await db().notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
    return { ok: true };
  }
  if (body.action === 'markRead' && typeof body.id === 'string') {
    await db().notification.updateMany({
      where: { id: body.id, userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
    return { ok: true };
  }
  if (body.action === 'preferences') {
    const data: Record<string, boolean> = {};
    for (const key of ['notifyEmail', 'notifySecurity', 'notifyTransactions', 'notifyMarketing']) {
      if (typeof body[key] === 'boolean') data[key] = body[key] as boolean;
    }
    const updated = await db().user.update({ where: { id: user.id }, data });
    await auditLog({ userId: user.id, action: 'NOTIFICATION_PREFERENCES_UPDATED', entityType: 'User', entityId: user.id });
    return {
      ok: true,
      preferences: {
        notifyEmail: updated.notifyEmail,
        notifySecurity: updated.notifySecurity,
        notifyTransactions: updated.notifyTransactions,
        notifyMarketing: updated.notifyMarketing,
      },
    };
  }
  return { ok: false };
});
