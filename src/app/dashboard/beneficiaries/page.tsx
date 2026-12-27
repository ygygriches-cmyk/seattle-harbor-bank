'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Users, PlusCircle, Archive } from 'lucide-react';
import { useApp } from '@/components/app-provider';
import { apiFetch, errorMessage } from '@/lib/client-api';
import { LoadingBlock, StatusPill, type BeneficiaryItem, type AccountSummary } from '@/components/dashboard/shared';
import { COUNTRIES } from '@/lib/countries';

export default function BeneficiariesPage() {
  const { dict, country: selectedCountry } = useApp();
  const bene = dict.dash.bene as Record<string, string>;
  const payments = (dict.dash.payments || {}) as Record<string, string>;
  const form = ((dict.pages as { form?: Record<string, string> })?.form || {}) as Record<string, string>;

  const [items, setItems] = useState<BeneficiaryItem[] | null>(null);
  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [kind, setKind] = useState<'INTERNAL' | 'EXTERNAL'>('EXTERNAL');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('RECIPIENT');
  const [bankName, setBankName] = useState('');
  const [routingNumber, setRoutingNumber] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [targetAccountId, setTargetAccountId] = useState('');
  const [country, setCountry] = useState(selectedCountry || 'US');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const [bRes, aRes] = await Promise.all([
        apiFetch<{ beneficiaries: BeneficiaryItem[] }>('/api/beneficiaries'),
        apiFetch<{ accounts: AccountSummary[] }>('/api/accounts'),
      ]);
      setItems(bRes.beneficiaries);
      setAccounts(aRes.accounts.filter((a) => a.status !== 'CLOSED'));
      setTargetAccountId((prev) => prev || aRes.accounts[0]?.id || '');
    } catch (err) {
      setError(errorMessage(dict, err));
    }
  }, [dict]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const body: Record<string, unknown> =
        kind === 'INTERNAL'
          ? { kind: 'INTERNAL', category: 'RECIPIENT', name: name.trim(), targetAccountId }
          : {
              kind: 'EXTERNAL',
              category,
              name: name.trim(),
              bankName: bankName.trim(),
              routingNumber: routingNumber.trim(),
              accountNumber: accountNumber.trim(),
              country,
            };
      const res = await apiFetch<{ ok: boolean; notice: string | null }>('/api/beneficiaries', { method: 'POST', body });
      const errMap = dict.errors as unknown as Record<string, string>;
      setNotice(
        res.notice
          ? errMap[res.notice] || res.notice
          : bene.liveNote ||
              'External beneficiaries must be verified before external payments can be processed.'
      );
      setName('');
      setBankName('');
      setRoutingNumber('');
      setAccountNumber('');
      await load();
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  async function archive(id: string) {
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/api/beneficiaries/${id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6" data-testid="beneficiaries-page">
      <div>
        <h1 className="font-display text-3xl font-bold text-navy-950">
          {bene.title || 'Beneficiaries'}
        </h1>
        <p className="mt-1 text-sm text-navy-600">
          {bene.sub || 'Organize internal account links and external payment recipients.'}
        </p>
      </div>

      <div className="rounded-2xl border border-navy-100 bg-navy-50 px-5 py-3.5 text-xs font-semibold text-navy-800">
        {bene.liveNote ||
          'External beneficiaries must be verified before external payments can be processed.'}
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          {notice}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
        <aside className="panel h-fit p-6">
          <h2 className="font-display text-lg font-bold text-navy-950">
            {bene.add || 'Add New Beneficiary'}
          </h2>
          <form onSubmit={submit} className="mt-5 space-y-4" data-testid="beneficiary-form">
            <div>
              <label htmlFor="ben-kind" className="field-label">
                {bene.kind || 'Beneficiary Category'}
              </label>
              <select
                id="ben-kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as 'INTERNAL' | 'EXTERNAL')}
                className="field-input"
              >
                <option value="EXTERNAL">{bene.kExt || 'External Bank Account'}</option>
                <option value="INTERNAL">{bene.kInt || 'Your Internal Account'}</option>
              </select>
            </div>

            <div>
              <label htmlFor="ben-name" className="field-label">
                {bene.name || 'Recipient Full Name'}
              </label>
              <input
                id="ben-name"
                name="name"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="field-input"
              />
            </div>

            {kind === 'INTERNAL' ? (
              <div>
                <label htmlFor="ben-target" className="field-label">
                  {bene.target || 'Your Destination Account'}
                </label>
                <select
                  id="ben-target"
                  required
                  value={targetAccountId}
                  onChange={(e) => setTargetAccountId(e.target.value)}
                  className="field-input"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ••••{String(a.accountNumber).slice(-4)}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <>
                <div>
                  <label htmlFor="ben-category" className="field-label">
                    {form.category || 'Category'}
                  </label>
                  <select
                    id="ben-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="field-input"
                  >
                    <option value="RECIPIENT">{bene.kExt || 'External recipient'}</option>
                    <option value="BILLER">{payments.kBill || 'Bill payment'}</option>
                    <option value="FUNDING_SOURCE">{payments.kDeposit || 'Deposit'}</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="ben-bank" className="field-label">
                    {bene.bank || 'Financial Institution'}
                  </label>
                  <input
                    id="ben-bank"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="ben-routing" className="field-label">
                    {bene.routing || 'ABA Routing Number'}
                  </label>
                  <input
                    id="ben-routing"
                    dir="ltr"
                    value={routingNumber}
                    onChange={(e) => setRoutingNumber(e.target.value)}
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="ben-acctnum" className="field-label">
                    {bene.acctNum || 'Account Number'}
                  </label>
                  <input
                    id="ben-acctnum"
                    required
                    dir="ltr"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="ben-country" className="field-label">
                    {dict.common.country}
                  </label>
                  <select
                    id="ben-country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="field-input"
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <button type="submit" disabled={busy} className="btn-primary w-full">
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              {busy ? dict.common.loading : bene.addBtn || 'Save Beneficiary'}
            </button>
          </form>
        </aside>

        <div className="panel overflow-hidden">
          <div className="flex items-center gap-2 border-b border-navy-100 px-6 py-4">
            <Users className="h-4 w-4 text-navy-600" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-navy-950">
              {bene.title || 'Beneficiaries'}
            </h2>
          </div>
          {!items ? (
            <LoadingBlock label={dict.common.loading} />
          ) : items.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-navy-600">
              {bene.empty || 'No beneficiaries have been saved yet.'}
            </p>
          ) : (
            <ul className="divide-y divide-navy-50">
              {items.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
                  <div className="min-w-0">
                    <p className="font-bold text-navy-950">{b.name}</p>
                    <p className="mt-1 text-xs text-navy-600">
                      {b.kind === 'INTERNAL'
                        ? bene.kInt || 'Internal'
                        : b.bankName || bene.kExt || 'External'}
                      {b.routingNumber ? ` · ${b.routingNumber}` : ''}
                      {b.accountLast4 ? ` · ••${b.accountLast4}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusPill status={b.status} dict={dict} />
                    <button
                      type="button"
                      onClick={() => archive(b.id)}
                      disabled={busy}
                      className="btn-outline !px-2.5 !py-1.5 text-xs"
                    >
                      <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                      {bene.archive || 'Archive'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
