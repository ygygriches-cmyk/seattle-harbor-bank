'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Download } from 'lucide-react';
import { useApp } from '@/components/app-provider';
import { apiFetch, errorMessage } from '@/lib/client-api';
import { LoadingBlock, StatusPill, txKindLabel, type TxItem } from '@/components/dashboard/shared';

export default function TransactionDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { dict, money, dateTime } = useApp();
  const [transaction, setTransaction] = useState<TxItem | null>(null);
  const [accountName, setAccountName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiFetch<{ transaction: TxItem; accountName?: string }>(`/api/transactions/${encodeURIComponent(id)}`)
      .then((result) => {
        if (!active) return;
        setTransaction(result.transaction);
        setAccountName(result.accountName || result.transaction.accountName || '');
      })
      .catch((err) => {
        if (active) setError(errorMessage(dict, err));
      });
    return () => { active = false; };
  }, [dict, id]);

  if (error) {
    return <div className="panel p-8 text-sm font-semibold text-red-700" role="alert">{error}</div>;
  }
  if (!transaction) return <LoadingBlock label={dict.common.loading} />;

  const isCredit = transaction.direction === 'CREDIT';
  const details: Array<[string, string]> = [
    [dict.common.description, transaction.description],
    [dict.common.reference, transaction.reference || '—'],
    [dict.dash.tx.txId, transaction.transactionId || transaction.id],
    [dict.dash.tx.kind, txKindLabel(dict, transaction.kind)],
    [dict.common.date, dateTime(transaction.postedAt)],
    [dict.common.status, transaction.status],
    ['Account', accountName || transaction.accountName || '—'],
    ['Account number', transaction.accountNumber ? `•••• ${String(transaction.accountNumber).slice(-4)}` : '—'],
    ['Currency', transaction.currency],
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-5" data-testid="transaction-detail-page">
      <Link href="/dashboard/transactions" className="inline-flex items-center gap-2 text-sm font-semibold text-navy-700 hover:text-navy-950">
        <ArrowLeft className="h-4 w-4" /> Back to transaction history
      </Link>
      <section className="panel rounded-2xl p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-navy-500">Transaction details</p>
            <h1 className="mt-2 break-words font-display text-2xl font-bold text-navy-950">{transaction.description}</h1>
          </div>
          <StatusPill status={transaction.status} dict={dict} />
        </div>
        <p className={`mt-6 text-3xl font-bold tabular-nums ${isCredit ? 'text-emerald-700' : 'text-navy-950'}`}>
          {isCredit ? '+' : '−'}{money(transaction.amountCents, transaction.currency)}
        </p>
        <dl className="mt-7 space-y-3">
          {details.map(([label, value]) => (
            <div key={label} className="flex flex-col gap-1 rounded-xl bg-navy-50/70 px-4 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
              <dt className="text-xs font-bold text-navy-600">{label}</dt>
              <dd className="break-all text-sm font-semibold text-navy-950 sm:text-right">{value}</dd>
            </div>
          ))}
        </dl>
        {transaction.isSandbox && (
          <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold leading-relaxed text-amber-900">
            Simulation record — this transaction and its receipt are not proof of real funds or a bank-issued payment.
          </p>
        )}
        <div className="mt-7 flex flex-wrap gap-3">
          <a
            href={`/api/transactions/${encodeURIComponent(transaction.id)}/receipt?format=pdf`}
            download
            className="btn-primary inline-flex items-center gap-2"
            data-testid="transaction-download-receipt"
          >
            <Download className="h-4 w-4" /> Download receipt (PDF)
          </a>
          <a
            href={`/api/transactions/${encodeURIComponent(transaction.id)}/receipt?format=csv`}
            download
            className="btn-outline inline-flex items-center gap-2"
          >
            <Download className="h-4 w-4" /> Download details (CSV)
          </a>
        </div>
      </section>
    </div>
  );
}
