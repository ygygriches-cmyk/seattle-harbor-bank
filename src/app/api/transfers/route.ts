import { apiRoute, parseJsonBody } from '@/lib/api';
import { requireAuth } from '@/lib/auth';
import { executeInternalTransfer } from '@/lib/transfers';
import { parseAmountToCents } from '@/lib/format';
import { ApiError } from '@/lib/errors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  const body = await parseJsonBody<{
    fromAccountId?: unknown;
    toAccountId?: unknown;
    amount?: unknown;
    memo?: unknown;
    idempotencyKey?: unknown;
  }>(req);
  if (typeof body.fromAccountId !== 'string' || typeof body.toAccountId !== 'string') {
    throw new ApiError(400, 'ACCOUNT_REQUIRED');
  }
  const amountCents = typeof body.amount === 'string' || typeof body.amount === 'number'
    ? parseAmountToCents(body.amount)
    : null;
  if (!amountCents) throw new ApiError(400, 'INVALID_AMOUNT', { fieldErrors: { amount: 'validationAmount' } });
  const idempotencyKey = typeof body.idempotencyKey === 'string' ? body.idempotencyKey : '';

  const { journal, duplicate } = await executeInternalTransfer({
    user,
    fromAccountId: body.fromAccountId,
    toAccountId: body.toAccountId,
    amountCents,
    memo: typeof body.memo === 'string' ? body.memo : undefined,
    idempotencyKey,
  });

  const debitLine = journal.lines.find((l) => l.direction === 'DEBIT');
  return {
    ok: true,
    duplicate,
    lineId: debitLine?.id || journal.lines[0]?.id,
    reference: journal.reference,
    status: journal.status,
  };
});
