import { db } from './db';

export async function goalsResponse(userId: string) {
  const goals = await db().savingsGoal.findMany({
    where: { userId },
    include: { account: { include: { ledgerAccount: true } } },
    orderBy: { createdAt: 'desc' },
  });
  return goals.map((g) => ({
    id: g.id,
    name: g.name,
    accountId: g.accountId,
    accountName: g.account.name,
    accountNumber: g.account.accountNumber,
    targetCents: g.targetCents.toString(),
    currentCents: g.account.ledgerAccount.balanceCents.toString(),
    targetDate: g.targetDate?.toISOString() ?? null,
    createdAt: g.createdAt.toISOString(),
  }));
}
