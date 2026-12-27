import { NextResponse } from 'next/server';
import { apiRoute } from '@/lib/api';
import { requireAuth } from '@/lib/auth';
import { ApiError } from '@/lib/errors';
import { serializeLedgerLine } from '@/lib/ledger';
import { getTransactionLineForUser } from '@/lib/transaction-query';
import { buildReceiptPdf, cleanDisplayDescription, cleanProviderReference, toCsv } from '@/lib/pdf';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (req, ctx) => {
  const { user } = await requireAuth(req);
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const line = await getTransactionLineForUser(user.id, id);
  if (!line) throw new ApiError(404, 'TRANSACTION_NOT_FOUND');
  const tx = serializeLedgerLine({ ...line, ledgerAccount: { account: line.ledgerAccount.account } });
  const format = req.nextUrl.searchParams.get('format') || 'pdf';
  if (format === 'csv') {
    const csv = toCsv([
      ['Field', 'Value'],
      ['Reference', tx.reference],
      ['Transaction ID', tx.transactionId],
      ['Description', cleanDisplayDescription(tx.description)],
      ['Type', tx.kind],
      ['Direction', tx.direction],
      ['Debit', tx.debitCents],
      ['Credit', tx.creditCents],
      ['Currency', tx.currency],
      ['Running Balance (cents)', tx.runningBalanceCents],
      ['Status', tx.status],
      ['Date (UTC)', new Date(tx.postedAt).toISOString()],
      ['Provider reference', cleanProviderReference(tx.providerReference, tx.transactionId) || ''],
    ]);
    return new NextResponse(`\uFEFF${csv}`, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="receipt-${tx.reference}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  }
  const pdf = await buildReceiptPdf(tx);
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="receipt-${tx.reference}.pdf"`,
      'Cache-Control': 'no-store',
    },
  });
}, { csrf: false });
