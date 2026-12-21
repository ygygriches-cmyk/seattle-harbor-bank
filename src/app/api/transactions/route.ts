import { apiRoute } from '@/lib/api';
import { requireAuth } from '@/lib/auth';
import { queryTransactionsForUser } from '@/lib/transaction-query';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  return queryTransactionsForUser(user.id, req.nextUrl.searchParams);
}, { csrf: false });
