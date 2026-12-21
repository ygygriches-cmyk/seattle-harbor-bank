import { db } from './db';
import { sha256 } from './crypto';
import { ApiError } from './errors';
import { postJournalTx } from './ledger';
import { auditLog } from './auth';
import { createNotification } from './notifications';
import type { User } from '@/generated/prisma/client';

export const MAX_INTERNAL_TRANSFER_CENTS = 100_000_000n; // $1,000,000

export async function executeInternalTransfer(params: {
  user: User;
  fromAccountId: string;
  toAccountId: string;
  amountCents: bigint;
  memo?: string;
  idempotencyKey: string;
}) {
  const { user, fromAccountId, toAccountId, amountCents, idempotencyKey } = params;
  if (fromAccountId === toAccountId) throw new ApiError(400, 'SAME_ACCOUNT_TRANSFER');
  if (amountCents <= 0n || amountCents > MAX_INTERNAL_TRANSFER_CENTS) {
    throw new ApiError(400, 'INVALID_AMOUNT');
  }
  if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 120) {
    throw new ApiError(400, 'IDEMPOTENCY_KEY_REQUIRED');
  }

  const refKey = `int:${user.id}:${sha256(idempotencyKey).slice(0, 36)}`;

  return db().$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`idem:${refKey}`}))`;

      const existing = await tx.journalEntry.findFirst({
        where: { provider: 'internal-ledger', providerReference: refKey },
        include: { lines: true },
      });
      if (existing) {
        const meta = (existing.metadata || {}) as Record<string, unknown>;
        if (meta.fromAccountId !== fromAccountId || meta.toAccountId !== toAccountId || meta.amountCents !== amountCents.toString()) {
          throw new ApiError(409, 'IDEMPOTENCY_CONFLICT');
        }
        return { journal: existing, duplicate: true };
      }

      const accounts = await tx.account.findMany({
        where: { userId: user.id, id: { in: [fromAccountId, toAccountId] } },
        include: { ledgerAccount: true },
      });
      const from = accounts.find((a) => a.id === fromAccountId);
      const to = accounts.find((a) => a.id === toAccountId);
      if (!from || !to) throw new ApiError(404, 'ACCOUNT_NOT_FOUND');
      if (from.status !== 'ACTIVE') throw new ApiError(409, from.status === 'FROZEN' ? 'ACCOUNT_FROZEN' : 'ACCOUNT_NOT_ACTIVE');
      if (to.status === 'CLOSED') throw new ApiError(409, 'ACCOUNT_CLOSED');
      if (from.currency !== to.currency || from.currency !== 'USD') {
        throw new ApiError(400, 'CURRENCY_MISMATCH');
      }

      const lockIds = [from.ledgerAccountId, to.ledgerAccountId].sort();
      for (const id of lockIds) {
        await tx.$queryRaw`SELECT "id" FROM "LedgerAccount" WHERE "id" = ${id} FOR UPDATE`;
      }
      const freshFromLedger = await tx.ledgerAccount.findUniqueOrThrow({ where: { id: from.ledgerAccountId } });
      const holds = await tx.hold.aggregate({
        where: { accountId: from.id, status: 'ACTIVE' },
        _sum: { amountCents: true },
      });
      const activeHolds = holds._sum.amountCents ?? 0n;
      const available = freshFromLedger.balanceCents - activeHolds;
      if (available < amountCents) throw new ApiError(409, 'INSUFFICIENT_FUNDS');

      const cleanMemo = params.memo?.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 120);
      const journal = await postJournalTx(
        {
          kind: 'INTERNAL_TRANSFER',
          description: cleanMemo || 'Internal transfer between customer accounts',
          currency: from.currency,
          isSandbox: user.isSandbox,
          provider: 'internal-ledger',
          providerReference: refKey,
          metadata: {
            fromAccountId,
            toAccountId,
            amountCents: amountCents.toString(),
          },
          lines: [
            {
              ledgerAccountId: from.ledgerAccountId,
              direction: 'DEBIT',
              amountCents,
              memo: `Transfer to ${to.name} ••${to.accountNumber.slice(-4)}`,
            },
            {
              ledgerAccountId: to.ledgerAccountId,
              direction: 'CREDIT',
              amountCents,
              memo: `Transfer from ${from.name} ••${from.accountNumber.slice(-4)}`,
            },
          ],
        },
        tx,
      );

      await createNotification(
        {
          userId: user.id,
          category: 'TRANSACTION',
          title: 'Account transfer completed',
          body: 'Your internal transfer has been posted to both accounts.',
          titleKey: 'notifTransferTitle',
          bodyKey: 'notifTransferBody',
          href: `/dashboard/transactions`,
        },
        tx,
      );

      await auditLog(
        {
          userId: user.id,
          action: 'INTERNAL_TRANSFER_COMPLETED',
          entityType: 'JournalEntry',
          entityId: journal.id,
          metadata: { fromAccountId, toAccountId, amountCents: amountCents.toString() },
        },
        tx,
      );

      return { journal, duplicate: false };
    },
    { timeout: 20_000 },
  );
}
