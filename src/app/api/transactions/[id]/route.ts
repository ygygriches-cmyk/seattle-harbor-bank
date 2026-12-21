import { apiRoute } from '@/lib/api';
import { requireAuth } from '@/lib/auth';
import { ApiError } from '@/lib/errors';
import { serializeLedgerLine } from '@/lib/ledger';
import { getTransactionLineForUser } from '@/lib/transaction-query';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (req, ctx) => {
  const { user } = await requireAuth(req);
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const line = await getTransactionLineForUser(user.id, id);
  if (!line) throw new ApiError(404, 'TRANSACTION_NOT_FOUND');
  return {
    transaction: serializeLedgerLine({
      ...line,
      ledgerAccount: { account: line.ledgerAccount.account },
    }),
    accountName: line.ledgerAccount.account?.name || null,
  };
}, { csrf: false });
