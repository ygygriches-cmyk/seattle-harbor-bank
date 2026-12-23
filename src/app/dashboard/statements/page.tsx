
'use client';

import { useEffect, useMemo, useState } from 'react';
import { Download, FileText, CheckCircle2 } from 'lucide-react';
import { useApp } from '@/components/app-provider';
import { apiFetch, errorMessage } from '@/lib/client-api';
import { type AccountSummary } from '@/components/dashboard/shared';

interface StatementData {
  accountName: string;
  accountNumber: string;
  holderName: string;
  currency: string;
  from: string;
  to: string;
  openingBalanceCents: string;
  closingBalanceCents: string;
  computedClosingCents: string;
  totalDebitsCents: string;
  totalCreditsCents: string;
  reconciled: boolean;
  isSandbox: boolean;
  entryCount: number;
  transactions: Array<{
    id: string;
    date: string;
    description: string;
    reference: string;
    type: string;
    status: string;
    debitCents: string;
    creditCents: string;
    runningBalanceCents: string;
  }>;
}

function dayString(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export default function StatementsPage() {
  const { dict, money, date } = useApp();

  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [accountId, setAccountId] = useState('');

  const [from, setFrom] = useState(() =>
    dayString(new Date(Date.now() - 90 * 24 * 3600_000))
  );

  const [to, setTo] = useState(() => dayString(new Date()));

  const [statement, setStatement] = useState<StatementData | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<{ accounts: AccountSummary[] }>('/api/accounts')
      .then((res) => {
        setAccounts(res.accounts);

        if (res.accounts.length > 0) {
          setAccountId(res.accounts[0].id);
        }
      })
      .catch((err) => {
        setError(errorMessage(dict, err));
      });
  }, [dict]);

  const qs = useMemo(() => {
    return new URLSearchParams({
      accountId,
      from,
      to,
    }).toString();
  }, [accountId, from, to]);

  useEffect(() => {
    if (accountId) {
      void loadStatement();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId]);

  async function loadStatement() {
    if (!accountId) return;

    setBusy(true);
    setError('');

    try {
      const res = await apiFetch<{ statement: StatementData }>(
        `/api/statements?${qs}&format=json`
      );

      setStatement(res.statement);
    } catch (err) {
      setError(errorMessage(dict, err));
      setStatement(null);
    } finally {
      setBusy(false);
    }
  }

  const summaryItems: Array<[string, string]> = statement
    ? [
        [dict.dash.stmt.open, statement.openingBalanceCents],
        [dict.dash.stmt.close, statement.closingBalanceCents],
        [dict.dash.stmt.dTotal, statement.totalDebitsCents],
        [dict.dash.stmt.cTotal, statement.totalCreditsCents],
      ]
    : [];

  return (
    <div className="space-y-6" data-testid="statements-page">
      <div>
        <h1 className="font-display text-3xl font-bold text-navy-950">
          {dict.dash.stmt.title}
        </h1>

        <p className="mt-1 text-sm text-navy-600">
          {dict.dash.stmt.sub}
        </p>
      </div>

      <div className="panel flex flex-wrap items-end gap-4 p-5">
        <div className="min-w-[200px] flex-1">
          <label htmlFor="stmt-account" className="field-label">
            {dict.dash.transfers.fromAcct}
          </label>

          <select
            id="stmt-account"
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            className="field-input"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ••••{String(a.accountNumber).slice(-4)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="stmt-from" className="field-label">
            {dict.dash.stmt.from}
          </label>

          <input
            id="stmt-from"
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="field-input"
          />
        </div>

        <div>
          <label htmlFor="stmt-to" className="field-label">
            {dict.dash.stmt.to}
          </label>

          <input
            id="stmt-to"
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="field-input"
          />
        </div>

        <button
          type="button"
          onClick={loadStatement}
          disabled={busy || !accountId}
          className="btn-primary text-xs"
        >
          {busy ? dict.common.loading : dict.common.apply}
        </button>

        {accountId && (
          <div className="flex flex-wrap gap-2">
            <a
              href={`/api/statements?${qs}&format=pdf`}
              className="btn-gold text-xs"
              data-testid="stmt-download-pdf"
            >
              <Download
                className="h-3.5 w-3.5"
                aria-hidden="true"
              />
              {dict.dash.stmt.pdf}
            </a>

            <a
              href={`/api/statements?${qs}&format=csv`}
              className="btn-outline text-xs"
            >
              <Download
                className="h-3.5 w-3.5"
                aria-hidden="true"
              />
              {dict.dash.stmt.csv}
            </a>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
        >
          {error}
        </div>
      )}

      {statement && (
        <div className="space-y-5" data-testid="statement-result">
          {statement.isSandbox && (
            <div className="rounded-2xl border-2 border-dashed border-gold-500 bg-gold-50 px-5 py-3 text-center text-xs font-extrabold uppercase tracking-wider text-gold-900">
              {dict.dash.stmt.watermark}
            </div>
          )}

          <div className="panel p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-100 pb-4">
              <div className="flex items-center gap-3">
                <FileText
                  className="h-6 w-6 text-gold-600"
                  aria-hidden="true"
                />

                <div>
                  <p className="font-display text-lg font-bold text-navy-950">
                    {statement.accountName}
                  </p>

                  <p className="text-xs text-navy-600">
                    {statement.holderName} · ••••{' '}
                    {statement.accountNumber.slice(-4)}
                  </p>
                </div>
              </div>

              {statement.reconciled && (
                <span className="badge bg-emerald-100 text-emerald-800">
                  <CheckCircle2
                    className="h-3 w-3"
                    aria-hidden="true"
                  />
                  {dict.dash.stmt.reconciled}
                </span>
              )}
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {summaryItems.map(([label, cents]) => (
                <div
                  key={label}
                  className="rounded-xl bg-navy-50/60 p-4"
                >
                  <p className="text-xs font-semibold text-navy-600">
                    {label}
                  </p>

                  <p className="mt-2 text-lg font-bold tabular-nums text-navy-950">
                    {money(cents, statement.currency)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="panel overflow-hidden">
            {statement.transactions.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-navy-600">
                No transactions found for this date range.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead className="bg-navy-50/60 text-navy-600">
                    <tr>
                      <th className="px-5 py-3 font-bold">
                        {dict.common.date}
                      </th>

                      <th className="px-4 py-3 font-bold">
                        {dict.common.description}
                      </th>

                      <th className="px-4 py-3 font-bold">
                        {dict.common.reference}
                      </th>

                      <th className="px-4 py-3 text-end font-bold">
                        {dict.dash.tx.debit}
                      </th>

                      <th className="px-4 py-3 text-end font-bold">
                        {dict.dash.tx.credit}
                      </th>

                      <th className="px-4 py-3 text-end font-bold">
                        {dict.dash.tx.running}
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-navy-50">
                    {statement.transactions.map((t) => (
                      <tr key={t.id}>
                        <td className="whitespace-nowrap px-5 py-3 text-navy-600">
                          {date(t.date)}
                        </td>

                        <td className="max-w-[240px] truncate px-4 py-3 font-semibold text-navy-900">
                          {t.description}
                        </td>

                        <td
                          className="px-4 py-3 font-mono text-navy-600"
                          dir="ltr"
                        >
                          {t.reference}
                        </td>

                        <td className="px-4 py-3 text-end tabular-nums text-navy-900">
                          {t.debitCents !== '0'
                            ? money(t.debitCents)
                            : '—'}
                        </td>

                        <td className="px-4 py-3 text-end tabular-nums text-emerald-700">
                          {t.creditCents !== '0'
                            ? money(t.creditCents)
                            : '—'}
                        </td>

                        <td className="px-4 py-3 text-end font-bold tabular-nums text-navy-950">
                          {money(t.runningBalanceCents)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
