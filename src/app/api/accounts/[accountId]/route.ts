import { db } from '@/lib/db';
import { apiRoute, parseJsonBody } from '@/lib/api';
import { requireAuth, auditLog } from '@/lib/auth';
import { ApiError } from '@/lib/errors';
import { getAccountSummaries } from '@/lib/account-summary';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (req, ctx) => {
  const { user } = await requireAuth(req);
  const { accountId } = await (ctx as { params: Promise<{ accountId: string }> }).params;
  const accounts = await getAccountSummaries(user.id);
  const account = accounts.find((a) => a.id === accountId);
  if (!account) throw new ApiError(404, 'ACCOUNT_NOT_FOUND');
  return { account };
}, { csrf: false });

export const PATCH = apiRoute(async (req, ctx) => {
  const { user } = await requireAuth(req);
  const { accountId } = await (ctx as { params: Promise<{ accountId: string }> }).params;
  const body = await parseJsonBody<{ action?: string }>(req);
  const account = await db().account.findFirst({ where: { id: accountId, userId: user.id } });
  if (!account) throw new ApiError(404, 'ACCOUNT_NOT_FOUND');
  if (account.status === 'CLOSED') throw new ApiError(409, 'ACCOUNT_CLOSED');

  const nextStatus = body.action === 'freeze' ? 'FROZEN' : body.action === 'unfreeze' ? 'ACTIVE' : null;
  if (!nextStatus) throw new ApiError(400, 'INVALID_ACTION');
  if (body.action === 'freeze' && account.status !== 'ACTIVE') throw new ApiError(409, 'ACCOUNT_NOT_ACTIVE');
  if (body.action === 'unfreeze' && account.status !== 'FROZEN') throw new ApiError(409, 'ACCOUNT_NOT_FROZEN');

  await db().account.update({ where: { id: account.id }, data: { status: nextStatus } });
  await auditLog({
    userId: user.id,
    action: nextStatus === 'FROZEN' ? 'ACCOUNT_FROZEN' : 'ACCOUNT_UNFROZEN',
    entityType: 'Account',
    entityId: account.id,
  });
  return { ok: true, accounts: await getAccountSummaries(user.id) };
});
