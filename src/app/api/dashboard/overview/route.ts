import { db } from '@/lib/db';
import { apiRoute } from '@/lib/api';
import { requireAuth } from '@/lib/auth';
import { getAccountSummaries } from '@/lib/account-summary';
import { serializeLedgerLine } from '@/lib/ledger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  const [accounts, userFull, lines] = await Promise.all([
    getAccountSummaries(user.id),
    db().user.findUniqueOrThrow({ where: { id: user.id }, select: { fullName: true, avatarAssetId: true, language: true, timezone: true } }),
    db().ledgerLine.findMany({
      where: { ledgerAccount: { account: { userId: user.id } } },
      include: {
        journalEntry: true,
        ledgerAccount: { include: { account: { select: { id: true, name: true, accountNumber: true } } } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 2000,
    }),
  ]);

  const now = new Date();
  const monthStarts: Date[] = [];
  for (let i = 5; i >= 0; i -= 1) {
    monthStarts.push(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)));
  }
  const monthlyMap = new Map<string, { monthKey: string; creditsCents: bigint; debitsCents: bigint }>();
  for (const start of monthStarts) {
    const key = start.toISOString().slice(0, 7);
    monthlyMap.set(key, { monthKey: key, creditsCents: 0n, debitsCents: 0n });
  }

  const spendingMap = new Map<string, bigint>();
  const thisMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  let recentCount = 0;
  const recent = lines.slice(0, 20);

  for (const line of lines) {
    const stamp = line.journalEntry.postedAt || line.createdAt;
    const monthKey = `${stamp.getUTCFullYear()}-${String(stamp.getUTCMonth() + 1).padStart(2, '0')}`;
    const bucket = monthlyMap.get(monthKey);
    if (bucket) {
      if (line.direction === 'CREDIT') bucket.creditsCents += line.amountCents;
      else bucket.debitsCents += line.amountCents;
    }
    if (stamp >= thisMonthStart && line.direction === 'DEBIT') {
      const kind = line.journalEntry.kind;
      spendingMap.set(kind, (spendingMap.get(kind) || 0n) + line.amountCents);
      recentCount += 1;
    }
  }

  const sumField = (field: 'totalDepositsCents' | 'totalWithdrawalsCents' | 'totalCreditsCents' | 'totalDebitsCents' | 'availableBalanceCents' | 'currentBalanceCents') =>
    accounts.reduce((acc, a) => acc + BigInt(a[field]), 0n).toString();

  const unread = await db().notification.count({ where: { userId: user.id, readAt: null } });

  return {
    user: {
      fullName: userFull.fullName,
      avatarAssetId: userFull.avatarAssetId,
      avatarUrl: userFull.avatarAssetId ? `/api/profile/avatar/${userFull.avatarAssetId}` : null,
      language: userFull.language,
      timezone: userFull.timezone,
      isSandbox: user.isSandbox,
    },
    accounts,
    totals: {
      availableBalanceCents: sumField('availableBalanceCents'),
      currentBalanceCents: sumField('currentBalanceCents'),
      totalDepositsCents: sumField('totalDepositsCents'),
      totalWithdrawalsCents: sumField('totalWithdrawalsCents'),
      totalCreditsCents: sumField('totalCreditsCents'),
      totalDebitsCents: sumField('totalDebitsCents'),
      activeHoldsCents: accounts.reduce((acc, a) => acc + BigInt(a.activeHoldsCents), 0n).toString(),
      allReconciled: accounts.every((a) => a.reconciled),
    },
    monthlyActivity: Array.from(monthlyMap.values()).map((m) => ({
      monthKey: m.monthKey,
      creditsCents: m.creditsCents.toString(),
      debitsCents: m.debitsCents.toString(),
    })),
    spendingOverview: Array.from(spendingMap.entries()).map(([kind, cents]) => ({ kind, amountCents: cents.toString() })),
    spendingTransactionsThisMonth: recentCount,
    recentTransactions: recent.map(serializeLedgerLine),
    unreadNotifications: unread,
  };
}, { csrf: false });
