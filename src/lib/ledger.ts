import { db, type DbTx } from './db';
import { newReference } from './api';
import { ApiError } from './errors';
import type {
  EntryDirection,
  JournalStatus,
  TransactionKind,
} from '@/generated/prisma/enums';
import type { JournalEntry, LedgerLine } from '@/generated/prisma/client';

export const SYSTEM_CLEARING_CODE = 'SYSTEM:CLEARING:USD';

export type PostingLine = {
  ledgerAccountId: string;
  direction: EntryDirection;
  amountCents: bigint;
  memo?: string;
};

export type PostJournalParams = {
  kind: TransactionKind;
  description: string;
  currency?: string;
  isSandbox?: boolean;
  provider?: string;
  providerReference?: string;
  idempotencyKey?: string; // Stored in providerReference or metadata via caller; never auto-reused silently.
  metadata?: Record<string, string | number | boolean | null>;
  lines: PostingLine[];
  isSandboxSimulatedTimestamp?: Date;
};

export function signedDelta(normalSide: 'CREDIT' | 'DEBIT', direction: EntryDirection, amountCents: bigint): bigint {
  if (normalSide === 'CREDIT') {
    return direction === 'CREDIT' ? amountCents : -amountCents;
  }
  return direction === 'DEBIT' ? amountCents : -amountCents;
}

export async function ensureClearingLedger(tx: DbTx) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${SYSTEM_CLEARING_CODE}))`;
  return tx.ledgerAccount.upsert({
    where: { code: SYSTEM_CLEARING_CODE },
    update: {},
    create: {
      code: SYSTEM_CLEARING_CODE,
      name: 'USD Settlement & Clearing',
      currency: 'USD',
      normalSide: 'DEBIT',
      balanceCents: 0n,
      isSystem: true,
    },
  });
}

/**
 * Posts an immutable double-entry journal. Must run inside a Prisma transaction.
 * Ledger accounts are row-locked in sorted order, customer balances cannot become negative,
 * and database triggers reject unbalanced or later-mutated entries/lines.
 */
export async function postJournalTx(
  params: PostJournalParams,
  tx: DbTx,
): Promise<JournalEntry & { lines: LedgerLine[] }> {
  const currency = params.currency || 'USD';
  const isSandbox = Boolean(params.isSandbox);
  if (params.lines.length < 2) {
    throw new ApiError(400, 'JOURNAL_TOO_SMALL');
  }

  let totalDebit = 0n;
  let totalCredit = 0n;
  for (const line of params.lines) {
    if (line.amountCents <= 0n) throw new ApiError(400, 'INVALID_AMOUNT');
    if (line.direction === 'DEBIT') totalDebit += line.amountCents;
    else totalCredit += line.amountCents;
  }
  if (totalDebit !== totalCredit) {
    throw new ApiError(400, 'UNBALANCED_JOURNAL');
  }

  const ids = [...new Set(params.lines.map((l) => l.ledgerAccountId))].sort();
  for (const id of ids) {
    await tx.$queryRaw`SELECT "id" FROM "LedgerAccount" WHERE "id" = ${id} FOR UPDATE`;
  }

  const ledgers = await tx.ledgerAccount.findMany({ where: { id: { in: ids } } });
  if (ledgers.length !== ids.length) throw new ApiError(404, 'LEDGER_ACCOUNT_NOT_FOUND');

  const ledgerMap = new Map(ledgers.map((l) => [l.id, l]));
  for (const ledger of ledgers) {
    if (ledger.currency !== currency) throw new ApiError(400, 'CURRENCY_MISMATCH');
  }

  const balances = new Map(ledgers.map((l) => [l.id, l.balanceCents]));
  const finalBalances = new Map(balances);
  const runningAfterLine: bigint[] = [];

  for (const line of params.lines) {
    const ledger = ledgerMap.get(line.ledgerAccountId)!;
    const current = finalBalances.get(line.ledgerAccountId) ?? ledger.balanceCents;
    const next = current + signedDelta(ledger.normalSide as 'CREDIT' | 'DEBIT', line.direction, line.amountCents);
    if (!ledger.isSystem && next < 0n) {
      throw new ApiError(409, 'INSUFFICIENT_FUNDS');
    }
    finalBalances.set(line.ledgerAccountId, next);
    runningAfterLine.push(next);
  }

  const timestamp = isSandbox && params.isSandboxSimulatedTimestamp
    ? params.isSandboxSimulatedTimestamp
    : new Date();

  const journal = await tx.journalEntry.create({
    data: {
      reference: newReference('JNL'),
      kind: params.kind,
      status: 'PENDING',
      description: params.description.slice(0, 220),
      currency,
      isSandbox,
      provider: params.provider ?? null,
      providerReference: params.providerReference ?? null,
      postedAt: null,
      metadata: params.metadata ?? undefined,
    },
  });

  for (let i = 0; i < params.lines.length; i += 1) {
    const line = params.lines[i];
    await tx.ledgerLine.create({
      data: {
        journalEntryId: journal.id,
        ledgerAccountId: line.ledgerAccountId,
        direction: line.direction,
        amountCents: line.amountCents,
        runningBalanceCents: runningAfterLine[i],
        memo: line.memo?.slice(0, 200) ?? null,
        ...(isSandbox ? { createdAt: timestamp } : {}),
      },
    });
  }

  for (const [ledgerId, balance] of finalBalances.entries()) {
    await tx.ledgerAccount.update({
      where: { id: ledgerId },
      data: { balanceCents: balance },
    });
  }

  await tx.journalEntry.update({
    where: { id: journal.id },
    data: { status: 'COMPLETED', postedAt: timestamp },
  });

  return tx.journalEntry.findUniqueOrThrow({
    where: { id: journal.id },
    include: { lines: true },
  });
}

export async function reconcileLedgerAccount(ledgerAccountId: string, tx?: DbTx): Promise<{
  expectedBalanceCents: bigint;
  cachedBalanceCents: bigint;
  reconciled: boolean;
}> {
  const client = tx || db();
  const ledger = await client.ledgerAccount.findUnique({ where: { id: ledgerAccountId } });
  if (!ledger) throw new ApiError(404, 'LEDGER_ACCOUNT_NOT_FOUND');
  const sums = await client.ledgerLine.groupBy({
    by: ['direction'],
    where: { ledgerAccountId },
    _sum: { amountCents: true },
  });
  let debits = 0n;
  let credits = 0n;
  for (const row of sums) {
    const amount = row._sum.amountCents ?? 0n;
    if (row.direction === 'DEBIT') debits = amount;
    else credits = amount;
  }
  const expected = ledger.normalSide === 'CREDIT' ? credits - debits : debits - credits;
  return {
    expectedBalanceCents: expected,
    cachedBalanceCents: ledger.balanceCents,
    reconciled: expected === ledger.balanceCents,
  };
}

export type SerializedTransaction = {
  id: string;
  transactionId: string;
  reference: string;
  description: string;
  kind: string;
  direction: 'DEBIT' | 'CREDIT';
  debitCents: string;
  creditCents: string;
  amountCents: string;
  runningBalanceCents: string;
  status: JournalStatus;
  currency: string;
  postedAt: string;
  createdAt: string;
  time: string;
  memo: string | null;
  accountId: string | null;
  accountName: string | null;
  accountNumber: string | null;
  isSandbox: boolean;
  providerReference: string | null;
};

export function serializeLedgerLine(line: {
  id: string;
  direction: EntryDirection;
  amountCents: bigint;
  runningBalanceCents: bigint;
  memo: string | null;
  createdAt: Date;
  ledgerAccount?: { account?: { id: string; name: string; accountNumber: string } | null } | null;
  journalEntry: {
    id: string;
    reference: string;
    description: string;
    kind: string;
    status: JournalStatus;
    currency: string;
    postedAt: Date | null;
    createdAt: Date;
    isSandbox: boolean;
    providerReference: string | null;
  };
}): SerializedTransaction {
  const date = line.journalEntry.postedAt || line.createdAt;
  return {
    id: line.id,
    transactionId: line.journalEntry.id,
    reference: line.journalEntry.reference,
    description: line.memo || line.journalEntry.description,
    kind: line.journalEntry.kind,
    direction: line.direction,
    debitCents: line.direction === 'DEBIT' ? line.amountCents.toString() : '0',
    creditCents: line.direction === 'CREDIT' ? line.amountCents.toString() : '0',
    amountCents: line.amountCents.toString(),
    runningBalanceCents: line.runningBalanceCents.toString(),
    status: line.journalEntry.status,
    currency: line.journalEntry.currency,
    postedAt: date.toISOString(),
    createdAt: line.createdAt.toISOString(),
    time: date.toISOString(),
    memo: line.memo,
    accountId: line.ledgerAccount?.account?.id ?? null,
    accountName: line.ledgerAccount?.account?.name ?? null,
    accountNumber: line.ledgerAccount?.account?.accountNumber ?? null,
    isSandbox: line.journalEntry.isSandbox,
    providerReference: line.journalEntry.providerReference,
  };
}
