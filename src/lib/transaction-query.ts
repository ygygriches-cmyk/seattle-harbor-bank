import { db } from './db';
import { serializeLedgerLine, type SerializedTransaction } from './ledger';
const VALID_KINDS = new Set([
  'OPENING_BALANCE',
  'DEPOSIT',
  'WITHDRAWAL',
  'INTERNAL_TRANSFER',
  'EXTERNAL_TRANSFER',
  'BILL_PAYMENT',
  'CARD_PURCHASE',
  'INTEREST',
  'FEE',
  'ADJUSTMENT',
  'REVERSAL',
]);
const VALID_STATUSES = new Set(['PENDING', 'COMPLETED', 'FAILED', 'REVERSED']);

function validDate(value: string | null): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function queryTransactionsForUser(userId: string, params: URLSearchParams): Promise<{
  items: SerializedTransaction[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  summary: { debitCents: string; creditCents: string };
}> {
  const page = Math.max(1, Number.parseInt(params.get('page') || '1', 10) || 1);
  const limit = Math.min(100, Math.max(5, Number.parseInt(params.get('limit') || '20', 10) || 20));
  const q = (params.get('q') || '').trim().slice(0, 100);
  const direction = params.get('direction');
  const kind = params.get('kind');
  const status = params.get('status');
  const accountId = params.get('accountId');
  const from = validDate(params.get('from'));
  const to = validDate(params.get('to'));

  // Resolve allowed ledger accounts first, guaranteeing strict per-customer isolation.
  const ownedAccounts = await db().account.findMany({
    where: { userId, ...(accountId ? { id: accountId } : {}) },
    select: { ledgerAccountId: true },
  });
  const ledgerAccountIds = ownedAccounts.map((a) => a.ledgerAccountId);
  if (ledgerAccountIds.length === 0) {
    return { items: [], page, limit, total: 0, totalPages: 1, summary: { debitCents: '0', creditCents: '0' } };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: Record<string, any> = { ledgerAccountId: { in: ledgerAccountIds } };
  if (direction === 'DEBIT' || direction === 'CREDIT') where.direction = direction;
  if (from || to) {
    where.createdAt = {
      ...(from ? { gte: from } : {}),
      ...(to ? { lte: new Date(to.getTime() + 24 * 3600_000 - 1) } : {}),
    };
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const journalFilter: Record<string, any> = {};
  if (kind && VALID_KINDS.has(kind)) journalFilter.kind = kind;
  if (status && VALID_STATUSES.has(status)) journalFilter.status = status;
  if (Object.keys(journalFilter).length) where.journalEntry = journalFilter;
  if (q) {
    where.OR = [
      { memo: { contains: q, mode: 'insensitive' } },
      { journalEntry: { is: { description: { contains: q, mode: 'insensitive' } } } },
      { journalEntry: { is: { reference: { contains: q, mode: 'insensitive' } } } },
    ];
  }

  const [total, items, groups] = await Promise.all([
    db().ledgerLine.count({ where: where as never }),
    db().ledgerLine.findMany({
      where: where as never,
      include: {
        journalEntry: true,
        ledgerAccount: {
          include: { account: { select: { id: true, name: true, accountNumber: true } } },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    db().ledgerLine.groupBy({
      by: ['direction'],
      where: where as never,
      _sum: { amountCents: true },
    }),
  ]);

  let sumDebit = 0n;
  let sumCredit = 0n;
  for (const g of groups) {
    const val = g._sum.amountCents ?? 0n;
    if (g.direction === 'DEBIT') sumDebit = val;
    else sumCredit = val;
  }

  return {
    items: items.map((line) =>
      serializeLedgerLine({
        ...line,
        ledgerAccount: {
          account: line.ledgerAccount.account
            ? { id: line.ledgerAccount.account.id, name: line.ledgerAccount.account.name, accountNumber: line.ledgerAccount.account.accountNumber }
            : null,
        },
      }),
    ),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    summary: { debitCents: sumDebit.toString(), creditCents: sumCredit.toString() },
  };
}

export async function getTransactionLineForUser(userId: string, idOrJournalId: string) {
  return db().ledgerLine.findFirst({
    where: {
      OR: [{ id: idOrJournalId }, { journalEntryId: idOrJournalId }],
      ledgerAccount: { account: { userId } },
    },
    include: {
      journalEntry: true,
      ledgerAccount: {
        include: { account: { select: { id: true, name: true, accountNumber: true, currency: true } } },
      },
    },
    orderBy: { direction: 'desc' },
  });
}
