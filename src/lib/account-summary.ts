import { db } from './db';

export type AccountSummary = {
  id: string;
  name: string;
  type: string;
  currency: string;
  accountNumber: string;
  status: string;
  isSandbox: boolean;
  openedAt: string;
  ledgerAccountId: string;
  currentBalanceCents: string;
  availableBalanceCents: string;
  activeHoldsCents: string;
  totalDepositsCents: string;
  totalWithdrawalsCents: string;
  totalCreditsCents: string;
  totalDebitsCents: string;
  reconciled: boolean;
};

export async function getAccountSummaries(userId: string): Promise<AccountSummary[]> {
  const accounts = await db().account.findMany({
    where: { userId },
    include: { ledgerAccount: true },
    orderBy: [{ openedAt: 'asc' }, { id: 'asc' }],
  });

  return Promise.all(
    accounts.map(async (account) => {
      const ledgerId = account.ledgerAccountId;
      const [creditAgg, debitAgg, depositAgg, withdrawalAgg, holdAgg] = await Promise.all([
        db().ledgerLine.aggregate({ where: { ledgerAccountId: ledgerId, direction: 'CREDIT' }, _sum: { amountCents: true } }),
        db().ledgerLine.aggregate({ where: { ledgerAccountId: ledgerId, direction: 'DEBIT' }, _sum: { amountCents: true } }),
        db().ledgerLine.aggregate({
          where: { ledgerAccountId: ledgerId, direction: 'CREDIT', journalEntry: { kind: 'DEPOSIT', status: 'COMPLETED' } },
          _sum: { amountCents: true },
        }),
        db().ledgerLine.aggregate({
          where: { ledgerAccountId: ledgerId, direction: 'DEBIT', journalEntry: { kind: 'WITHDRAWAL', status: 'COMPLETED' } },
          _sum: { amountCents: true },
        }),
        db().hold.aggregate({ where: { accountId: account.id, status: 'ACTIVE' }, _sum: { amountCents: true } }),
      ]);

      const credits = creditAgg._sum.amountCents ?? 0n;
      const debits = debitAgg._sum.amountCents ?? 0n;
      const expected = credits - debits;
      const current = account.ledgerAccount.balanceCents;
      const holds = holdAgg._sum.amountCents ?? 0n;

      return {
        id: account.id,
        name: account.name,
        type: account.type,
        currency: account.currency,
        accountNumber: account.accountNumber,
        status: account.status,
        isSandbox: account.isSandbox,
        openedAt: account.openedAt.toISOString(),
        ledgerAccountId: ledgerId,
        currentBalanceCents: current.toString(),
        availableBalanceCents: (current - holds).toString(),
        activeHoldsCents: holds.toString(),
        totalDepositsCents: (depositAgg._sum.amountCents ?? 0n).toString(),
        totalWithdrawalsCents: (withdrawalAgg._sum.amountCents ?? 0n).toString(),
        totalCreditsCents: credits.toString(),
        totalDebitsCents: debits.toString(),
        reconciled: expected === current,
      };
    }),
  );
}
