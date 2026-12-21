'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Info, CheckCircle2, ShieldAlert, FlaskConical } from 'lucide-react';
import { useApp } from '@/components/app-provider';
import { apiFetch, errorMessage, ApiClientError } from '@/lib/client-api';
import { LoadingBlock, paymentKindLabel, StatusPill, type AccountSummary, type BeneficiaryItem, type PaymentItem } from '@/components/dashboard/shared';

export default function PaymentsPage() {
  const { dict, money, dateTime } = useApp();
  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<BeneficiaryItem[]>([]);
  const [payments, setPayments] = useState<PaymentItem[] | null>(null);
  const [isSandbox, setIsSandbox] = useState(false);
  const [mode, setMode] = useState<string>('not-configured');
  const [form, setForm] = useState({ kind: 'EXTERNAL_TRANSFER', accountId: '', beneficiaryId: '', amount: '', memo: '', billerReference: '' });
  const [busy, setBusy] = useState(false);
  const [simBusy, setSimBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [accRes, benRes, payRes, sess, cap] = await Promise.all([
        apiFetch<{ accounts: AccountSummary[] }>('/api/accounts'),
        apiFetch<{ beneficiaries: BeneficiaryItem[] }>('/api/beneficiaries'),
        apiFetch<{ payments: PaymentItem[] }>('/api/payments'),
        apiFetch<{ user?: { isSandbox: boolean } }>('/api/auth/session'),
        apiFetch<{ externalBankingMode: string }>('/api/public/capabilities'),
      ]);
      const activeAccs = accRes.accounts.filter((a) => a.status === 'ACTIVE');
      setAccounts(activeAccs);
      const extBens = benRes.beneficiaries.filter((b) => b.kind === 'EXTERNAL');
      setBeneficiaries(extBens);
      setPayments(payRes.payments);
      setIsSandbox(Boolean(sess.user?.isSandbox));
      setMode(cap.externalBankingMode);
      setForm((prev) => ({
        ...prev,
        accountId: prev.accountId || activeAccs[0]?.id || '',
        beneficiaryId: prev.beneficiaryId || extBens.find((b) => b.status === 'VERIFIED')?.id || extBens[0]?.id || '',
      }));
    } catch (err) {
      setError(errorMessage(dict, err));
    }
  }, [dict]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function submitPayment(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const idempotencyKey = `pay_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      await apiFetch('/api/payments', {
        method: 'POST',
        body: {
          kind: form.kind,
          accountId: form.accountId,
          beneficiaryId: form.beneficiaryId,
          amount: form.amount,
          memo: form.memo || undefined,
          billerReference: form.billerReference || undefined,
          idempotencyKey,
        },
      });
      setNotice(dict.dash.payments.sPending);
      setForm((p) => ({ ...p, amount: '', memo: '', billerReference: '' }));
      await loadAll();
      window.dispatchEvent(new Event('shb:shell-refresh'));
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.code === 'BANKING_PROVIDER_NOT_CONFIGURED' ? dict.errors.BANKING_PROVIDER_NOT_CONFIGURED : errorMessage(dict, err));
      } else {
        setError(errorMessage(dict, err));
      }
    } finally {
      setBusy(false);
    }
  }

  async function simulate(paymentId: string, outcome: 'settled' | 'failed') {
    setSimBusy(paymentId);
    setError('');
    setNotice('');
    try {
      await apiFetch(`/api/payments/${paymentId}/sandbox-confirm`, {
        method: 'POST',
        body: { outcome },
      });
      await loadAll();
      window.dispatchEvent(new Event('shb:shell-refresh'));
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setSimBusy(null);
    }
  }

  const limitHint = dict.errors.PAYMENT_AMOUNT_LIMIT;

  return (
    <div className="space-y-6" data-testid="payments-page">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-navy-950">{dict.dash.payments.title}</h1>
          <p className="mt-1 text-sm text-navy-600">{dict.dash.payments.sub}</p>
        </div>
        <span className={`badge ${mode === 'live' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
          {mode === 'live' ? dict.common.active : dict.common.notConfigured}
        </span>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-navy-200 bg-navy-50 p-4 text-xs font-semibold leading-relaxed text-navy-900" data-testid="payments-banner">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-navy-700" aria-hidden="true" />
        <p>{dict.dash.payments.banner}</p>
      </div>

      {error && <div role="alert" data-testid="payments-error" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</div>}
      {notice && <div role="status" className="flex items-center gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800"><CheckCircle2 className="h-4 w-4" />{notice}</div>}

      <div className="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
        <aside className="panel h-fit p-6">
          <h2 className="font-display text-lg font-bold text-navy-950">{dict.dash.payments.newP}</h2>
          {mode !== 'live' && !isSandbox && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>{dict.errors.BANKING_PROVIDER_NOT_CONFIGURED}</p>
            </div>
          )}

          <form onSubmit={submitPayment} className="mt-5 space-y-4" data-testid="payment-form">
            <div>
              <label htmlFor="pay-kind" className="field-label">{dict.dash.payments.kind}</label>
              <select id="pay-kind" value={form.kind} onChange={(e) => setForm((p) => ({ ...p, kind: e.target.value }))} className="field-input">
                <option value="EXTERNAL_TRANSFER">{dict.dash.payments.kExternal}</option>
                <option value="BILL_PAYMENT">{dict.dash.payments.kBill}</option>
                <option value="WITHDRAWAL">{dict.dash.payments.kWithdrawal}</option>
                <option value="DEPOSIT">{dict.dash.payments.kDeposit}</option>
              </select>
            </div>

            <div>
              <label htmlFor="pay-account" className="field-label">{dict.dash.payments.acct}</label>
              <select id="pay-account" required value={form.accountId} onChange={(e) => setForm((p) => ({ ...p, accountId: e.target.value }))} className="field-input">
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} ••••{String(a.accountNumber).slice(-4)}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="pay-ben" className="field-label">{dict.dash.payments.bene}</label>
              <select id="pay-ben" required value={form.beneficiaryId} onChange={(e) => setForm((p) => ({ ...p, beneficiaryId: e.target.value }))} className="field-input">
                <option value="" disabled>{beneficiaries.length ? dict.dash.payments.bene : dict.dash.bene.empty}</option>
                {beneficiaries.map((b) => (
                  <option key={b.id} value={b.id} disabled={b.status !== 'VERIFIED'}>
                    {b.name} {b.accountLast4 ? `••${b.accountLast4}` : ''} ({b.status === 'VERIFIED' ? dict.common.verified : dict.dash.bene.statusP})
                  </option>
                ))}
              </select>
              <Link href="/dashboard/beneficiaries" className="mt-1.5 inline-block text-[11px] font-bold text-navy-700 underline underline-offset-4">
                {dict.dash.nav.beneficiaries}
              </Link>
            </div>

            <div>
              <label htmlFor="pay-amount" className="field-label">{dict.common.amount} (USD)</label>
              <input
                id="pay-amount"
                name="amount"
                inputMode="decimal"
                dir="ltr"
                required
                placeholder="50.00"
                value={form.amount}
                onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                className="field-input tabular-nums"
              />
              <p className="mt-1 text-[10px] text-navy-500">{limitHint}</p>
            </div>

            <div>
              <label htmlFor="pay-memo" className="field-label">{dict.dash.c.memo}</label>
              <input id="pay-memo" value={form.memo} onChange={(e) => setForm((p) => ({ ...p, memo: e.target.value }))} className="field-input" />
            </div>

            {form.kind === 'BILL_PAYMENT' && (
              <div>
                <label htmlFor="pay-billref" className="field-label">{dict.dash.payments.billRef}</label>
                <input id="pay-billref" value={form.billerReference} onChange={(e) => setForm((p) => ({ ...p, billerReference: e.target.value }))} className="field-input" />
              </div>
            )}

            <button type="submit" disabled={busy || accounts.length === 0 || beneficiaries.length === 0} className="btn-primary w-full">
              {busy ? dict.common.loading : dict.dash.payments.submit}
            </button>
          </form>
        </aside>

        <div className="min-w-0 space-y-4">
          {isSandbox && (
            <div className="rounded-2xl border border-gold-300 bg-gold-50 p-4 text-xs text-navy-800">
              <p className="font-bold text-navy-950">{dict.dash.payments.simTitle}</p>
              <p className="mt-1">{dict.common.sandboxNotice}</p>
            </div>
          )}

          <div className="panel overflow-hidden">
            <div className="border-b border-navy-100 px-6 py-4">
              <h2 className="font-display text-lg font-bold text-navy-950">{dict.dash.payments.history}</h2>
            </div>
            {!payments ? (
              <LoadingBlock label={dict.common.loading} />
            ) : payments.length === 0 ? (
              <p className="px-6 py-12 text-center text-sm text-navy-600">{dict.dash.payments.empty}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-xs" data-testid="payments-table">
                  <thead className="bg-navy-50/60 text-navy-600">
                    <tr>
                      <th className="px-5 py-3 font-bold">{dict.common.date}</th>
                      <th className="px-4 py-3 font-bold">{dict.dash.payments.kind}</th>
                      <th className="px-4 py-3 font-bold">{dict.dash.bene.name}</th>
                      <th className="px-4 py-3 text-end font-bold">{dict.common.amount}</th>
                      <th className="px-4 py-3 font-bold">{dict.common.status}</th>
                      {isSandbox && <th className="px-4 py-3 font-bold">{dict.dash.payments.simTitle}</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-navy-50">
                    {payments.map((p) => (
                      <tr key={p.id} className="hover:bg-navy-50/30" data-testid={`payment-row-${p.id}`}>
                        <td className="whitespace-nowrap px-5 py-3.5 text-navy-600">{dateTime(p.createdAt)}</td>
                        <td className="px-4 py-3.5 font-semibold text-navy-900">{paymentKindLabel(dict, p.kind)}</td>
                        <td className="px-4 py-3.5 text-navy-700">{p.beneficiary?.name || '—'}</td>
                        <td className="px-4 py-3.5 text-end font-bold tabular-nums text-navy-950">{money(p.amountCents, p.currency)}</td>
                        <td className="px-4 py-3.5"><StatusPill status={p.status} dict={dict} /></td>
                        {isSandbox && (
                          <td className="px-4 py-3.5">
                            {p.status === 'PENDING_PROVIDER' || p.status === 'PROCESSING' ? (
                              <div className="flex flex-wrap gap-1.5">
                                <button
                                  type="button"
                                  disabled={simBusy === p.id}
                                  onClick={() => simulate(p.id, 'settled')}
                                  data-testid={`sim-settle-${p.id}`}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                  <FlaskConical className="h-3 w-3" />
                                  {dict.dash.payments.simSettle}
                                </button>
                                <button
                                  type="button"
                                  disabled={simBusy === p.id}
                                  onClick={() => simulate(p.id, 'failed')}
                                  data-testid={`sim-fail-${p.id}`}
                                  className="rounded-lg bg-red-100 px-2.5 py-1.5 text-[11px] font-bold text-red-700 hover:bg-red-200 disabled:opacity-50"
                                >
                                  {dict.dash.payments.simFail}
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-navy-400">{p.journalEntryId ? `JNL …${p.journalEntryId.slice(-6)}` : '—'}</span>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
