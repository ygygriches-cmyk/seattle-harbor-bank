import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiRoute } from '@/lib/api';
import { requireAuth } from '@/lib/auth';
import { ApiError } from '@/lib/errors';
import { buildStatementPdf, toCsv } from '@/lib/pdf';
import { reconcileLedgerAccount } from '@/lib/ledger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function parseDay(value: string | null, fallback: Date): Date {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return fallback;
  const d = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? fallback : d;
}

export const GET = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  const params = req.nextUrl.searchParams;
  const accountId = params.get('accountId') || '';
  const now = new Date();
  const defaultFrom = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const from = parseDay(params.get('from'), defaultFrom);
  const to = parseDay(params.get('to'), now);
  if (from > to) throw new ApiError(400, 'INVALID_DATE_RANGE');
  if (to.getTime() - from.getTime() > 366 * 24 * 3600_000) throw new ApiError(400, 'STATEMENT_RANGE_TOO_LONG');
  const toInclusive = new Date(to.getTime() + 24 * 3600_000 - 1);

  const account = await db().account.findFirst({
    where: { id: accountId, userId: user.id },
    include: { ledgerAccount: true },
  });
  if (!account) throw new ApiError(404, 'ACCOUNT_NOT_FOUND');

  const ledgerId = account.ledgerAccountId;
  const [beforeCredit, beforeDebit, periodCredit, periodDebit, endCredit, endDebit, lines, reconcile] = await Promise.all([
    db().ledgerLine.aggregate({ where: { ledgerAccountId: ledgerId, direction: 'CREDIT', createdAt: { lt: from } }, _sum: { amountCents: true } }),
    db().ledgerLine.aggregate({ where: { ledgerAccountId: ledgerId, direction: 'DEBIT', createdAt: { lt: from } }, _sum: { amountCents: true } }),
    db().ledgerLine.aggregate({ where: { ledgerAccountId: ledgerId, direction: 'CREDIT', createdAt: { gte: from, lte: toInclusive } }, _sum: { amountCents: true } }),
    db().ledgerLine.aggregate({ where: { ledgerAccountId: ledgerId, direction: 'DEBIT', createdAt: { gte: from, lte: toInclusive } }, _sum: { amountCents: true } }),
    db().ledgerLine.aggregate({ where: { ledgerAccountId: ledgerId, direction: 'CREDIT', createdAt: { lte: toInclusive } }, _sum: { amountCents: true } }),
    db().ledgerLine.aggregate({ where: { ledgerAccountId: ledgerId, direction: 'DEBIT', createdAt: { lte: toInclusive } }, _sum: { amountCents: true } }),
    db().ledgerLine.findMany({
      where: { ledgerAccountId: ledgerId, createdAt: { gte: from, lte: toInclusive } },
      include: { journalEntry: true },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: 10000,
    }),
    reconcileLedgerAccount(ledgerId),
  ]);

  const opening = (beforeCredit._sum.amountCents ?? 0n) - (beforeDebit._sum.amountCents ?? 0n);
  let running = opening;
  const statementRows = lines.map((line) => {
    const credit = line.direction === 'CREDIT' ? line.amountCents : 0n;
    const debit = line.direction === 'DEBIT' ? line.amountCents : 0n;
    running += credit - debit;
    const stamp = line.journalEntry.postedAt || line.createdAt;
    return {
      id: line.id,
      date: stamp.toISOString(),
      description: line.memo || line.journalEntry.description,
      reference: line.journalEntry.reference,
      type: line.journalEntry.kind,
      status: line.journalEntry.status,
      debitCents: debit.toString(),
      creditCents: credit.toString(),
      runningBalanceCents: running.toString(),
    };
  });

  const authoritativeClosing = (endCredit._sum.amountCents ?? 0n) - (endDebit._sum.amountCents ?? 0n);
  const periodCredits = periodCredit._sum.amountCents ?? 0n;
  const periodDebits = periodDebit._sum.amountCents ?? 0n;
  const statement = {
    holderName: user.fullName,
    accountName: account.name,
    accountType: account.type,
    accountStatus: account.status,
    accountNumber: account.accountNumber,
    currency: account.currency,
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
    openingBalanceCents: opening.toString(),
    closingBalanceCents: authoritativeClosing.toString(),
    computedClosingCents: running.toString(),
    totalDebitsCents: periodDebits.toString(),
    totalCreditsCents: periodCredits.toString(),
    reconciled: reconcile.reconciled && running === authoritativeClosing,
    isSandbox: user.isSandbox || account.isSandbox,
    entryCount: statementRows.length,
    transactions: statementRows,
  };

  const format = params.get('format') || 'json';
  const suffix = statement.isSandbox ? '-SANDBOX' : '';
  const filename = `statement-${account.accountNumber.slice(-4)}-${statement.from}-${statement.to}${suffix}`;

  if (format === 'csv') {
    const rows: Array<Array<string | number>> = [
      ['Seattle Harbor Bank Statement', statement.isSandbox ? 'SIMULATED SANDBOX - NOT REAL FUNDS' : ''],
      ['Account holder', statement.holderName],
      ['Account', `${statement.accountName} (${statement.accountNumber})`],
      ['Currency', statement.currency],
      ['Period', `${statement.from} to ${statement.to}`],
      ['Opening balance (minor units)', statement.openingBalanceCents],
      ['Closing balance (minor units)', statement.closingBalanceCents],
      ['Total credits (minor units)', statement.totalCreditsCents],
      ['Total debits (minor units)', statement.totalDebitsCents],
      [],
      ['Date (UTC)', 'Description', 'Reference', 'Type', 'Debit (minor units)', 'Credit (minor units)', 'Running balance (minor units)'],
      ...statementRows.map((r) => [
        new Date(r.date).toISOString(),
        r.description,
        r.reference,
        r.type,
        r.debitCents,
        r.creditCents,
        r.runningBalanceCents,
      ]),
    ];
    return new NextResponse(`\uFEFF${toCsv(rows)}`, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  }

  if (format === 'pdf') {
    const pdf = await buildStatementPdf(statement);
    return new NextResponse(Buffer.from(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}.pdf"`,
        'Cache-Control': 'no-store',
      },
    });
  }

  return { statement };
}, { csrf: false });
