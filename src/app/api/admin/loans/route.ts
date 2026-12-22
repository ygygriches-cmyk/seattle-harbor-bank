import { db } from '@/lib/db';
import { apiRoute } from '@/lib/api';
import { requireRole } from '@/lib/auth';
import { serializeLoanApplication } from '@/lib/loans';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (req) => {
  await requireRole(req, ['ADMIN']);
  const applications = await db().loanApplication.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  return { applications: applications.map(serializeLoanApplication) };
}, { csrf: false });
