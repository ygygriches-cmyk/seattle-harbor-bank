import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiRoute } from '@/lib/api';
import { requireAuth, clearSessionCookie, auditLog } from '@/lib/auth';
import { ApiError } from '@/lib/errors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const DELETE = apiRoute(async (req, ctx) => {
  const { user, session: current } = await requireAuth(req);
  const { sessionId } = await (ctx as { params: Promise<{ sessionId: string }> }).params;
  const found = await db().session.findFirst({ where: { id: sessionId, userId: user.id } });
  if (!found) throw new ApiError(404, 'SESSION_NOT_FOUND');
  await db().session.update({ where: { id: found.id }, data: { revokedAt: new Date() } });
  await auditLog({ userId: user.id, action: 'SESSION_REVOKED', entityType: 'Session', entityId: found.id });
  const res = NextResponse.json({ ok: true, loggedOutCurrent: found.id === current.id });
  if (found.id === current.id) clearSessionCookie(res);
  return res;
});
