import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiRoute } from '@/lib/api';
import { clearSessionCookie, getSessionFromRequest, auditLog } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (req) => {
  const context = await getSessionFromRequest(req);
  if (context) {
    await db().session.update({
      where: { id: context.session.id },
      data: { revokedAt: new Date() },
    });
    await auditLog({ userId: context.user.id, action: 'LOGOUT', entityType: 'Session', entityId: context.session.id });
  }
  const res = NextResponse.json({ ok: true, redirectTo: '/' });
  clearSessionCookie(res);
  return res;
});
