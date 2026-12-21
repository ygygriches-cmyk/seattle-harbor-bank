import { prisma } from "@/lib/prisma";
import { getCurrentUser, publicUser } from "@/lib/auth";
import { getAccountSummary, maskAccount, type TransactionWithBalance } from "@/lib/transactions";
import { sumMoney } from "@/lib/money";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Not authenticated." }, { status: 401 });

  const account = user.accounts.find((item: { type: string }) => item.type === "Premium Checking");
  const savings = user.accounts.find((item: { type: string }) => item.type === "Premium Savings");
  if (!account) return Response.json({ error: "No checking account found." }, { status: 404 });

  const summary = await getAccountSummary(account.id);
  const savingsSummary = savings ? await getAccountSummary(savings.id) : null;
  const cards = await prisma.card.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } });
  const notifications = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  const beneficiaries = await prisma.beneficiary.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  const unread = notifications.filter((n: { read: boolean }) => !n.read).length;

  // Monthly activity (last 6 months, computed from real transactions)
  const now = new Date();
  const months: { label: string; deposits: number; withdrawals: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
    const inMonth = summary!.transactions.filter((t) => {
      const d = new Date(t.date);
      return d >= start && d < end;
    });
    months.push({
      label: start.toLocaleDateString("en-US", { month: "short" }),
      deposits: sumMoney(inMonth.filter((t: TransactionWithBalance) => t.type === "CREDIT").map((t: TransactionWithBalance) => t.amount)),
      withdrawals: sumMoney(inMonth.filter((t: TransactionWithBalance) => t.type === "DEBIT").map((t: TransactionWithBalance) => t.amount)),
    });
  }

  return Response.json({
    user: publicUser(user),
    account: {
      ...account,
      maskedNumber: maskAccount(account.accountNumber),
      currentBalance: summary!.currentBalance,
      totalDeposits: summary!.totalDeposits,
      totalWithdrawals: summary!.totalWithdrawals,
    },
    savings: savings && savingsSummary ? {
      ...savings,
      maskedNumber: maskAccount(savings.accountNumber),
      currentBalance: savingsSummary.currentBalance,
      transactions: savingsSummary.transactions,
    } : null,
    transactions: summary!.transactions,
    cards,
    notifications,
    beneficiaries,
    unread,
    monthly: months,
  });
}
