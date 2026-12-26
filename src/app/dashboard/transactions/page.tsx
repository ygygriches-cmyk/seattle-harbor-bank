'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Search, Download, X, Printer, Share2, Check } from 'lucide-react';
import { useApp } from '@/components/app-provider';
import { apiFetch, errorMessage } from '@/lib/client-api';
import { LoadingBlock, txKindLabel, StatusPill, accountTypeLabel, type AccountSummary, type TxItem } from '@/components/dashboard/shared';

interface TxResponse {
  items: TxItem[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  summary: { debitCents: string; creditCents: string };
}

export default function TransactionsPage() {
  const { dict, money, dateTime } = useApp();
  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [data, setData] = useState<TxResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ q: '', direction: '', kind: '', accountId: '', from: '', to: '', page: 1 });
  const [selected, setSelected] = useState<{ transaction: TxItem; accountName?: string } | null>(null);
  const [detailBusy, setDetailBusy] = useState(false);
  const [shareMsg, setShareMsg] = useState('');

  useEffect(() => {
    apiFetch<{ accounts: AccountSummary[] }>('/api/accounts')
      .then((r) => setAccounts(r.accounts))
      .catch(() => {});
  }, []);

  const load = useCallback(
    async (f: typeof filters) => {
      setLoading(true);
      setError('');
      try {
        const qs = new URLSearchParams({ page: String(f.page), limit: '15' });
        for (const key of ['q', 'direction', 'kind', 'accountId', 'from', 'to'] as const) {
          if (f[key]) qs.set(key, f[key]);
        }
        const res = await apiFetch<TxResponse>(`/api/transactions?${qs.toString()}`);
        setData(res);
      } catch (err) {
        setError(errorMessage(dict, err));
      } finally {
        setLoading(false);
      }
    },
    [dict],
  );

  useEffect(() => {
    void load(filters);
  }, [load, filters]);

  function applyFilters(e: FormEvent) {
    e.preventDefault();
    void load({ ...filters, page: 1 });
    setFilters((prev) => ({ ...prev, page: 1 }));
  }

  async function openDetail(t: TxItem) {
    setDetailBusy(true);
    try {
      const res = await apiFetch<{ transaction: TxItem; accountName?: string }>(`/api/transactions/${t.id}`);
      setSelected(res);
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setDetailBusy(false);
    }
  }

  function receiptText(t: TxItem): string {
    const signed = t.direction === 'CREDIT' ? '+' : '-';
    const last4 = t.accountNumber ? String(t.accountNumber).slice(-4) : '';
    return [
      'Seattle Harbor Bank — Receipt',
      `${dict.common.description}: ${t.description}`,
      `${dict.common.reference}: ${t.reference || t.id}`,
      `${dict.common.amount}: ${signed}${money(t.amountCents, t.currency)}`,
      `${dict.common.date}: ${dateTime(t.postedAt)}`,
      `${dict.common.status}: ${t.status}`,
      last4 ? `${dict.dash.c.acctNumber}: •••• ${last4}` : null,
    ]
      .filter(Boolean)
      .join('\n');
  }

  function printReceipt(t: TxItem) {
    const escapeHtml = (v: string) =>
      v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const win = window.open('', '_blank', 'noopener,width=640,height=760');
    if (!win) return;
    win.document.write(
      `<html><head><title>Receipt ${escapeHtml(t.reference || t.id)}</title><style>body{font-family:Arial,sans-serif;color:#0a2242;padding:40px}h1{font-size:20px;letter-spacing:2px}.box{border:1px solid #d8e6f7;border-radius:16px;padding:20px;white-space:pre-line;line-height:1.7}</style></head><body><h1>SEATTLE HARBOR BANK</h1><div class="box">${escapeHtml(receiptText(t))}</div><script>window.onload=()=>window.print()<\/script></body></html>`,
    );
    win.document.close();
  }

  async function shareReceipt(t: TxItem) {
    setShareMsg('');
    const text = receiptText(t);
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Seattle Harbor Bank receipt', text });
        return;
      }
      throw new Error('Web Share unavailable');
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      try {
        await navigator.clipboard.writeText(text);
        setShareMsg(dict.common.copied);
      } catch {
        setShareMsg(text);
      }
    }
  }

  return (
    <div className="space-y-6" data-testid="transactions-page">
      <div>
        <h1 className="font-display text-3xl font-bold text-navy-950">{dict.dash.tx.title}</h1>
      </div>

      <form onSubmit={applyFilters} className="panel grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2 lg:col-span-1">
          <label htmlFor="tx-q" className="sr-only">{dict.dash.tx.q}</label>
          <div className="flex items-center gap-2 rounded-xl border border-navy-200 bg-white px-3">
            <Search className="h-4 w-4 text-navy-400" aria-hidden="true" />
            <input
              id="tx-q"
              value={filters.q}
              onChange={(e) => setFilters((p) => ({ ...p, q: e.target.value }))}
              placeholder="Search by transaction reference..."
              className="w-full bg-transparent py-2.5 text-xs outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="tx-dir" className="sr-only">{dict.dash.tx.dir}</label>
          <select
            id="tx-dir"
            value={filters.direction}
            onChange={(e) => setFilters((p) => ({ ...p, direction: e.target.value, page: 1 }))}
            className="field-input"
          >
            <option value="">{dict.dash.tx.allDir}</option>
            <option value="DEBIT">{dict.dash.tx.debitOnly}</option>
            <option value="CREDIT">{dict.dash.tx.creditOnly}</option>
          </select>
        </div>

        <div>
          <label htmlFor="tx-kind" className="sr-only">{dict.dash.tx.kind}</label>
          <select
            id="tx-kind"
            value={filters.kind}
            onChange={(e) => setFilters((p) => ({ ...p, kind: e.target.value, page: 1 }))}
            className="field-input"
          >
            <option value="">{dict.dash.tx.kind} — {dict.common.all}</option>
            <option value="DEPOSIT">{dict.dash.tx.kDeposit}</option>
            <option value="WITHDRAWAL">{dict.dash.tx.kWithdrawal}</option>
            <option value="INTERNAL_TRANSFER">{dict.dash.tx.kInternal}</option>
            <option value="EXTERNAL_TRANSFER">{dict.dash.tx.kExternal}</option>
            <option value="BILL_PAYMENT">{dict.dash.tx.kBill}</option>
          </select>
        </div>

        <div>
          <label htmlFor="tx-account" className="sr-only">{dict.dash.accounts.title}</label>
          <select
            id="tx-account"
            value={filters.accountId}
            onChange={(e) => setFilters((p) => ({ ...p, accountId: e.target.value, page: 1 }))}
            className="field-input"
          >
            <option value="">{dict.dash.accounts.title} — {dict.common.all}</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {accountTypeLabel(dict, a.type)} ••••{String(a.accountNumber).slice(-4)} ({a.name})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="tx-from" className="field-label">{dict.dash.tx.from}</label>
          <input id="tx-from" type="date" value={filters.from} onChange={(e) => setFilters((p) => ({ ...p, from: e.target.value, page: 1 }))} className="field-input" />
        </div>

        <div>
          <label htmlFor="tx-to" className="field-label">{dict.dash.tx.to}</label>
          <input id="tx-to" type="date" value={filters.to} onChange={(e) => setFilters((p) => ({ ...p, to: e.target.value, page: 1 }))} className="field-input" />
        </div>

        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-3">
          <button type="submit" className="btn-primary !py-2 text-xs">{dict.common.apply}</button>
          <button
            type="button"
            onClick={() => setFilters({ q: '', direction: '', kind: '', accountId: '', from: '', to: '', page: 1 })}
            className="btn-outline !py-2 text-xs"
          >
            {dict.common.all}
          </button>
        </div>
      </form>

      {data && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="panel p-4 text-xs">
            <p className="font-bold text-navy-500">{dict.dash.overview.credits}</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-emerald-700">{money(data.summary.creditCents)}</p>
          </div>
          <div className="panel p-4 text-xs">
            <p className="font-bold text-navy-500">{dict.dash.overview.debits}</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-navy-900">{money(data.summary.debitCents)}</p>
          </div>
          <div className="panel p-4 text-xs">
            <p className="font-bold text-navy-500">{dict.common.details}</p>
            <p className="mt-1 text-lg font-bold text-navy-950">{data.total}</p>
          </div>
        </div>
      )}

      {error && <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</div>}

      {loading && !data ? (
        <LoadingBlock label={dict.common.loading} />
      ) : (
        <div className="panel overflow-hidden">
          {!data || data.items.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-navy-600">{dict.dash.tx.empty}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1120px] text-left text-xs" data-testid="transactions-table">
                <thead className="bg-navy-50/60 uppercase tracking-wider text-navy-600">
                  <tr>
                    <th className="px-5 py-4 font-bold">Amount</th>
                    <th className="px-4 py-4 font-bold">Type</th>
                    <th className="px-4 py-4 font-bold">Status</th>
                    <th className="px-4 py-4 font-bold">Reference ID</th>
                    <th className="px-4 py-4 font-bold">Description</th>
                    <th className="px-4 py-4 font-bold">Scope</th>
                    <th className="px-4 py-4 font-bold">Created</th>
                    <th className="px-5 py-4 font-bold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-100">
                  {data.items.map((t) => {
                    const isDebit = t.direction === 'DEBIT';
                    return (
                      <tr key={t.id} onClick={() => void openDetail(t)} className={`cursor-pointer hover:bg-navy-50/40 ${detailBusy ? 'opacity-70' : ''}`}>
                        <td className={`whitespace-nowrap px-5 py-5 font-bold tabular-nums ${isDebit ? 'text-navy-950' : 'text-emerald-700'}`}>
                          {isDebit ? '−' : '+'}{money(t.amountCents, t.currency)}
                        </td>
                        <td className="px-4 py-5">
                          <span className={`inline-flex rounded-full px-3 py-1.5 text-xs font-bold ${isDebit ? 'bg-red-100 text-red-800' : 'bg-emerald-100 text-emerald-800'}`}>
                            {isDebit ? 'Debit' : 'Credit'}
                          </span>
                        </td>
                        <td className="px-4 py-5"><StatusPill status={t.status} dict={dict} /></td>
                        <td className="whitespace-nowrap px-4 py-5 font-mono text-navy-600">{t.reference || t.transactionId || t.id}</td>
                        <td className="max-w-[260px] px-4 py-5 font-semibold text-navy-900">
                          <span className="block truncate">{t.description}</span>
                          {t.isSandbox && <span className="mt-2 inline-flex max-w-[240px] rounded-xl bg-sky-100 px-3 py-2 text-[11px] font-semibold leading-relaxed text-navy-900">This is a simulated transaction (not real funds).</span>}
                        </td>
                        <td className="whitespace-nowrap px-4 py-5 text-navy-600">{t.accountName || (t.accountNumber ? `Account •••• ${t.accountNumber.slice(-4)}` : '—')}</td>
                        <td className="whitespace-nowrap px-4 py-5 text-navy-600">{dateTime(t.createdAt)}</td>
                        <td className="whitespace-nowrap px-5 py-5">
                          <a href={`/api/transactions/${encodeURIComponent(t.id)}/receipt?format=pdf`} onClick={(event) => event.stopPropagation()} className="inline-flex items-center gap-2 font-semibold text-[#173c70] hover:underline" data-testid="transaction-receipt">
                            <Download className="h-4 w-4" aria-hidden="true" />Receipt
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>      </table>
            </div>
          )}

          {data && data.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-navy-100 px-6 py-3 text-xs font-semibold text-navy-700">
              <button type="button" disabled={data.page <= 1} onClick={() => setFilters((p) => ({ ...p, page: p.page - 1 }))} className="btn-outline !py-1.5 text-xs">
                {dict.common.back}
              </button>
              <span>{data.page} / {data.totalPages}</span>
              <button type="button" disabled={data.page >= data.totalPages} onClick={() => setFilters((p) => ({ ...p, page: p.page + 1 }))} className="btn-outline !py-1.5 text-xs">
                {dict.common.next}
              </button>
            </div>
          )}
        </div>
      )}

      {accounts.some((a) => a.isSandbox) && (
        <p className="text-[11px] leading-relaxed text-navy-500">{dict.dash.tx.note}</p>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 p-4" onClick={() => setSelected(null)}>
          <div role="dialog" aria-modal="true" className="panel max-h-[90dvh] w-full max-w-lg overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-display text-xl font-bold text-navy-950">{dict.common.details}</h2>
              <button type="button" onClick={() => setSelected(null)} aria-label={dict.common.close} className="rounded-lg p-1 text-navy-600 hover:bg-navy-50">
                <X className="h-5 w-5" />
              </button>
            </div>
            <dl className="mt-5 space-y-3 text-xs">
              {[
                [dict.common.description, selected.transaction.description],
                [dict.common.reference, selected.transaction.reference || '—'],
                [dict.dash.tx.txId, selected.transaction.transactionId || selected.transaction.id],
                [dict.dash.tx.kind, txKindLabel(dict, selected.transaction.kind)],
                [dict.common.amount, money(selected.transaction.amountCents, selected.transaction.currency)],
                [dict.common.date, dateTime(selected.transaction.postedAt)],
              ].map(([label, val]) => (
                <div key={label} className="flex items-start justify-between gap-4 rounded-xl bg-navy-50/60 px-3.5 py-2.5">
                  <dt className="font-bold text-navy-600">{label}</dt>
                  <dd className="break-all text-end font-semibold text-navy-950">{val}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-6 flex flex-wrap gap-2">
              <a href={`/api/transactions/${selected.transaction.id}/receipt?format=pdf`} className="btn-primary text-xs" data-testid="receipt-download-pdf">
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {dict.dash.c.downloadPdf}
              </a>
              <button type="button" onClick={() => printReceipt(selected.transaction)} className="btn-outline text-xs" data-testid="receipt-print">
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                {dict.dash.c.printReceipt}
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(receiptText(selected.transaction))}`}
                target="_blank"
                rel="noreferrer"
                className="btn-outline text-xs"
                data-testid="receipt-whatsapp"
              >
                {dict.dash.c.shareWhatsApp}
              </a>
              <a
                href={`https://t.me/share/url?url=${encodeURIComponent(`${window.location.origin}/api/transactions/${selected.transaction.id}/receipt?format=pdf`)}&text=${encodeURIComponent(receiptText(selected.transaction))}`}
                target="_blank"
                rel="noreferrer"
                className="btn-outline text-xs"
                data-testid="receipt-telegram"
              >
                {dict.dash.c.shareTelegram}
              </a>
              <button type="button" onClick={() => void shareReceipt(selected.transaction)} className="btn-outline text-xs" data-testid="receipt-share">
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                {dict.dash.c.shareReceipt}
              </button>
              <button type="button" onClick={() => setSelected(null)} className="btn-outline text-xs">{dict.common.close}</button>
            </div>
            {shareMsg && (
              <p role="status" className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-emerald-700" data-testid="receipt-share-msg">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="whitespace-pre-line">{shareMsg}</span>
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
