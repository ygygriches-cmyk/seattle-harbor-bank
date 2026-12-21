import { z } from 'zod';
import { apiRoute, parseJsonBody } from '@/lib/api';
import { requireAuth, auditLog } from '@/lib/auth';
import { ApiError } from '@/lib/errors';
import { getAccountSummaries } from '@/lib/account-summary';
import { createCustomerAccount, sanitizeAccountName } from '@/lib/accounts';
import { db } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const createSchema = z.object({
  type: z.enum(['CHECKING', 'SAVINGS', 'BUSINESS']),
  name: z.string().trim().min(2).max(60),
});

export const GET = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  const accounts = await getAccountSummaries(user.id);
  return { accounts };
}, { csrf: false });

export const POST = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  const body = await parseJsonBody<unknown>(req);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) throw new ApiError(400, 'INVALID_ACCOUNT_DETAILS');

  const count = await db().account.count({ where: { userId: user.id, status: { not: 'CLOSED' } } });
  if (count >= 20) throw new ApiError(409, 'ACCOUNT_LIMIT_REACHED');

  const name = sanitizeAccountName(parsed.data.name);
  const account = await createCustomerAccount({
    userId: user.id,
    type: parsed.data.type,
    name,
    isSandbox: user.isSandbox,
  });
  await auditLog({
    userId: user.id,
    action: 'ACCOUNT_OPENED',
    entityType: 'Account',
    entityId: account.id,
    metadata: { type: account.type, openingBalanceCents: '0' },
  });
  const accounts = await getAccountSummaries(user.id);
  return { ok: true, accountId: account.id, accounts };
});
