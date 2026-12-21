'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeftRight, CheckCircle2 } from 'lucide-react';
import { useApp } from '@/components/app-provider';
import { apiFetch, errorMessage } from '@/lib/client-api';
import { accountTypeLabel, type AccountSummary } from '@/components/dashboard/shared';

export default function TransfersPage() {
  const { dict, money } = useApp();
  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [tab, setTab] = useState<'internal' | 'external'>('internal');
  const [fromAccountId, setFromAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [amount, setAmount] = useState('');
  const [memo, setMemo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() => `itr_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);

  const loadAccounts = async () => {
    try {
      const res = await apiFetch<{ accounts: AccountSummary[] }>('/api/accounts');
      const active = res.accounts.filter((a) => a.status === 'ACTIVE' || a.status === 'FROZEN');
      setAccounts(active);
      if (active.length > 0 && !fromAccountId) setFromAccountId(active[0].id);
      if (active.length > 1 && !toAccountId) setToAccountId(active[1].id);
    } catch (err) {
      setError(errorMessage(dict, err));
    }
  };

  useEffect(() => {
    void loadAccounts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setOk(false);
    try {
      const res = await apiFetch<{ ok: boolean }>('/api/transfers', {
        method: 'POST',
        body: { fromAccountId, toAccountId, amount, memo: memo || undefined, idempotencyKey },
      });
      if (res.ok) {
        setOk(true);
        setAmount('');
        setMemo('');
        setIdempotencyKey(`itr_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);
        await loadAccounts();
        window.dispatchEvent(new Event('shb:shell-refresh'));
      }
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6" data-testid="transfers-page">
      <div>
        <h1 className="font-display text-3xl font-bold text-navy-950">{dict.dash.transfers.title}</h1>
        <p className="mt-1 text-sm text-navy-600">{dict.dash.transfers.sub}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('internal')}
          className={tab === 'internal' ? 'btn-primary' : 'btn-outline'}
        >
          {dict.dash.transfers.internal}
        </button>
        <button
          type="button"
          onClick={() => setTab('external')}
          className={tab === 'external' ? 'btn-primary' : 'btn-outline'}
        >
          {dict.dash.transfers.external}
        </button>
      </div>

      {tab === 'internal' ? (
        <div className="panel max-w-2xl p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <ArrowLeftRight className="h-6 w-6 text-gold-600" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-navy-950">{dict.dash.transfers.internal}</h2>
          </div>

          {accounts.length < 2 && (
            <p className="mt-5 rounded-xl bg-navy-50 px-4 py-3 text-xs font-semibold text-navy-800">{dict.dash.transfers.needTwo}</p>
          )}

          {error && <div role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</div>}
          {ok && (
            <div role="status" data-testid="transfer-success" className="mt-5 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>{dict.dash.transfers.success}</span>
            </div>
          )}

          <form onSubmit={submit} className="mt-6 space-y-4" data-testid="internal-transfer-form">
            <div>
              <label htmlFor="from-account" className="field-label">{dict.dash.transfers.fromAcct}</label>
              <select
                id="from-account"
                name="fromAccountId"
                required
                value={fromAccountId}
                onChange={(e) => setFromAccountId(e.target.value)}
                className="field-input"
              >
                <option value="" disabled>{dict.dash.transfers.fromAcct}</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {accountTypeLabel(dict, a.type)} ••••{String(a.accountNumber).slice(-4)} — {money(a.availableBalanceCents, a.currency)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="to-account" className="field-label">{dict.dash.transfers.toAcct}</label>
              <select
                id="to-account"
                name="toAccountId"
                required
                value={toAccountId}
                onChange={(e) => setToAccountId(e.target.value)}
                className="field-input"
              >
                <option value="" disabled>{dict.dash.transfers.toAcct}</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {accountTypeLabel(dict, a.type)} ••••{String(a.accountNumber).slice(-4)} — {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="transfer-amount" className="field-label">{dict.common.amount} (USD)</label>
                <input
                  id="transfer-amount"
                  name="amount"
                  inputMode="decimal"
                  dir="ltr"
                  required
                  placeholder="100.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="field-input tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="transfer-memo" className="field-label">{dict.dash.c.memo} ({dict.common.optional})</label>
                <input
                  id="transfer-memo"
                  name="memo"
                  maxLength={120}
                  value={memo}
                  onChange={(e) => setMemo(e.target.value)}
                  className="field-input"
                />
              </div>
            </div>

            <button type="submit" disabled={busy || accounts.length < 2} className="btn-primary w-full">
              {busy ? dict.common.loading : dict.dash.transfers.send}
            </button>
          </form>

          {accounts.some((a) => a.isSandbox) && (
            <p className="mt-4 text-[11px] text-navy-500">{dict.dash.transfers.note}</p>
          )}
          <Link href="/dashboard/accounts" className="mt-3 inline-block text-xs font-bold text-navy-800 underline underline-offset-4">
            {dict.dash.accounts.openTitle}
          </Link>
        </div>
      ) : (
        <div className="panel max-w-2xl p-8 text-center">
          <p className="text-sm leading-relaxed text-navy-700">{dict.home.benefits.b2}</p>
          <Link href="/dashboard/payments" className="btn-primary mt-6">{dict.dash.transfers.goExt}</Link>
        </div>
      )}
    </div>
  );
}
