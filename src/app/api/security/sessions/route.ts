import { db } from '@/lib/db';
import { apiRoute } from '@/lib/api';
import { requireAuth } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (req) => {
  const { user, session: current } = await requireAuth(req);
  const now = new Date();
  const sessions = await db().session.findMany({
    where: { userId: user.id, revokedAt: null, expiresAt: { gt: now }, idleExpiresAt: { gt: now } },
    orderBy: { lastSeenAt: 'desc' },
    take: 30,
  });
  return {
    sessions: sessions.map((s) => ({
      id: s.id,
      current: s.id === current.id,
      ipAddress: s.ipAddress,
      userAgent: s.userAgent,
      createdAt: s.createdAt.toISOString(),
      lastSeenAt: s.lastSeenAt.toISOString(),
      expiresAt: s.expiresAt.toISOString(),
    })),
  };
}, { csrf: false });
