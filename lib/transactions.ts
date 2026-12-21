import { prisma } from "./prisma";
import { SEED_TRANSACTIONS, type SeedTxn } from "./seed-data";
import { computeBalance, fromCents, sumMoney, toCents } from "./money";

export const OPENING_BALANCE = 800000; // illustrative starting balance (USD)

export type TransactionRow = {
  id: string;
  accountId: string;
  reference: string;
  description: string;
  type: string;
  amount: number;
  date: Date;
  status: string;
  category: string;
  simulated: boolean;
  createdAt: Date;
};

export type TransactionWithBalance = TransactionRow & { runningBalance: number };
export type AccountRow = {
  id: string;
  userId: string;
  accountNumber: string;
  type: string;
  status: string;
  openingBalance: number;
  createdAt: Date;
};

export function ref(prefix = "SHB") {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

export function maskAccount(num: string) {
  return `•••• •••• ${num.slice(-4)}`;
}

export function maskCard(last4: string) {
  return `•••• •••• •••• ${last4}`;
}

export async function seedAccountForUser(userId: string) {
  const accountNumber = `8${Math.floor(100000000 + Math.random() * 900000000)}`;
  const account = await prisma.account.create({
    data: {
      userId,
      accountNumber,
      type: "Premium Checking",
      status: "Active",
      openingBalance: OPENING_BALANCE,
    },
  });
  await prisma.account.create({
    data: {
      userId,
      accountNumber: `9${Math.floor(100000000 + Math.random() * 900000000)}`,
      type: "Premium Savings",
      status: "Active",
      openingBalance: 0,
    },
  });

  // Insert oldest → newest so running balances read correctly.
  const ordered = [...SEED_TRANSACTIONS].sort((a, b) => b.daysAgo - a.daysAgo);
  for (const t of ordered) {
    const date = new Date();
    date.setDate(date.getDate() - t.daysAgo);
    await prisma.transaction.create({
      data: {
        accountId: account.id,
        reference: ref(),
        description: t.description,
        type: t.type,
        amount: t.amount,
        date,
        status: t.status,
        category: t.category,
        simulated: true,
      },
    });
  }

  await prisma.card.createMany({
    data: [
      { userId, type: "PHYSICAL", last4: "4821", expiry: "09/28", status: "Active", limit: 10000 },
      { userId, type: "VIRTUAL", last4: "9034", expiry: "03/27", status: "Active", limit: 5000 },
    ],
  });

  await prisma.notification.createMany({
    data: [
      {
        userId,
        title: "Welcome to Seattle Harbor Bank",
        message:
          "Your Premium Checking account is ready. Your $800,000.00 starting balance is sample/simulated funds until connected to a verified funding source.",
      },
      {
        userId,
        title: "Security reminder",
        message: "Never share your password or one-time codes. Seattle Harbor Bank will never ask for them by phone or email.",
      },
      {
        userId,
        title: "Salary received",
        message: "A credit of $18,500.00 from Harbor Logistics Inc. has been posted to your account.",
      },
    ],
  });

  return account;
}

export async function getAccountSummary(accountId: string): Promise<{
  account: AccountRow;
  currentBalance: number;
  totalDeposits: number;
  totalWithdrawals: number;
  transactions: TransactionWithBalance[];
} | null> {
  const account = await prisma.account.findUnique({ where: { id: accountId } });
  if (!account) return null;
  const txns: TransactionRow[] = await prisma.transaction.findMany({
    where: { accountId },
    orderBy: { date: "asc" },
  });
  const currentBalance = computeBalance(account.openingBalance, txns);
  const totalDeposits = sumMoney(txns.filter((t) => t.type === "CREDIT").map((t) => t.amount));
  const totalWithdrawals = sumMoney(txns.filter((t) => t.type === "DEBIT").map((t) => t.amount));

  // Running balance per transaction is maintained in integer cents.
  let runningCents = toCents(account.openingBalance);
  const withBalance = txns.map((t) => {
    runningCents += t.type === "CREDIT" ? toCents(t.amount) : -toCents(t.amount);
    return { ...t, runningBalance: fromCents(runningCents) };
  });

  return {
    account,
    currentBalance,
    totalDeposits,
    totalWithdrawals,
    transactions: withBalance.reverse(), // newest first
  };
}

export const fmt = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD" });

export const fmtDate = (d: Date | string) =>
  new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
