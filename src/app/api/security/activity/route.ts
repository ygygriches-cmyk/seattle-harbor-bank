import { db } from '@/lib/db';
import { apiRoute } from '@/lib/api';
import { requireAuth } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  const logs = await db().auditLog.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: { id: true, action: true, entityType: true, entityId: true, ipAddress: true, userAgent: true, createdAt: true },
  });
  return { activity: logs.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() })) };
}, { csrf: false });
