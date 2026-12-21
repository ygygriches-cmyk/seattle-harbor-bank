import { db, type DbTx } from './db';
import { generateAccountNumber, sha256 } from './crypto';
import { ApiError } from './errors';
import type { AccountType } from '@/generated/prisma/enums';

export const ACCOUNT_NAME_LIMIT = 60;

export function sanitizeAccountName(name: string): string {
  const clean = name.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (clean.length < 2 || clean.length > ACCOUNT_NAME_LIMIT) {
    throw new ApiError(400, 'INVALID_ACCOUNT_NAME');
  }
  return clean;
}

export async function allocateAccountNumber(tx?: DbTx): Promise<string> {
  const client = tx || db();
  for (let attempt = 0; attempt < 15; attempt += 1) {
    const candidate = generateAccountNumber();
    const exists = await client.account.findUnique({
      where: { accountNumber: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
  }
  throw new ApiError(500, 'ACCOUNT_NUMBER_ALLOCATION_FAILED');
}

export async function createAccountTx(
  params: {
    userId: string;
    type: AccountType;
    name: string;
    isSandbox?: boolean;
  },
  tx: DbTx,
) {
  const ledger = await tx.ledgerAccount.create({
    data: {
      code: `ACCT:${sha256(`${params.userId}:${params.name}:${Date.now()}:${Math.random()}`).slice(0, 24)}`,
      name: params.name,
      currency: 'USD',
      normalSide: 'CREDIT',
      balanceCents: 0n,
      isSystem: false,
    },
  });
  const accountNumber = await allocateAccountNumber(tx);
  return tx.account.create({
    data: {
      userId: params.userId,
      ledgerAccountId: ledger.id,
      type: params.type,
      name: params.name,
      currency: 'USD',
      accountNumber,
      status: 'ACTIVE',
      isSandbox: params.isSandbox ?? false,
    },
    include: { ledgerAccount: true },
  });
}

export async function createCustomerAccount(params: {
  userId: string;
  type: AccountType;
  name: string;
  isSandbox?: boolean;
}) {
  return db().$transaction((tx) => createAccountTx(params, tx));
}

export async function getAccountSummary(accountId: string, userId: string) {
  const account = await db().account.findFirst({
    where: { id: accountId, userId },
    include: { ledgerAccount: true },
  });
  if (!account) throw new ApiError(404, 'ACCOUNT_NOT_FOUND');
  return summarizeAccount(account);
}

export function summarizeAccount(account: {
  id: string;
  type: string;
  name: string;
  currency: string;
  accountNumber: string;
  status: string;
  isSandbox: boolean;
  openedAt: Date;
  ledgerAccount: { id: string; balanceCents: bigint };
}) {
  return {
    id: account.id,
    type: account.type,
    name: account.name,
    currency: account.currency,
    accountNumber: account.accountNumber,
    last4: account.accountNumber.slice(-4),
    status: account.status,
    isSandbox: account.isSandbox,
    openedAt: account.openedAt.toISOString(),
    currentBalanceCents: account.ledgerAccount.balanceCents.toString(),
    availableBalanceCents: account.ledgerAccount.balanceCents.toString(),
    ledgerAccountId: account.ledgerAccount.id,
  };
}
