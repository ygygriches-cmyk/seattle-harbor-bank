'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Banknote, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { useApp } from '@/components/app-provider';
import { apiFetch, errorMessage } from '@/lib/client-api';
import { COUNTRIES } from '@/lib/countries';
import { LoadingBlock, type AccountSummary } from '@/components/dashboard/shared';

interface LoanApplication {
  id: string;
  reference: string;
  accountId: string | null;
  applicantName: string;
  email: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
  accountNumber: string;
  accountLast4: string;
  requestedAmountCents: string;
  currency: string;
  purpose: string;
  status: string;
  adminNote: string;
  createdAt: string;
  updatedAt: string;
}

const VALID_AMOUNT = /^\d+(\.\d{1,2})?$/;

function centsToInput(cents: string): string {
  const value = BigInt(cents || '0');
  return `${value / 100n}.${(value % 100n).toString().padStart(2, '0')}`;
}

export default function LoansPage() {
  const { dict, money, dateTime, countryName } = useApp();
  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [mine, setMine] = useState<LoanApplication[]>([]);
  const [adminApps, setAdminApps] = useState<LoanApplication[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [adminMsg, setAdminMsg] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState({
    applicantName: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    region: '',
    postalCode: '',
    country: 'US',
  });
  const [apply, setApply] = useState({ amount: '', purpose: '', accountId: '' });
  const [edit, setEdit] = useState({
    applicantName: '',
    amount: '',
    accountNumber: '',
    phone: '',
    addressLine1: '',
    city: '',
    region: '',
    postalCode: '',
    country: 'US',
    status: 'SUBMITTED',
    adminNote: '',
  });

  const loadMine = useCallback(async () => {
    const res = await apiFetch<{ applications: LoanApplication[] }>('/api/loans');
    setMine(res.applications);
  }, []);

  const loadAdmin = useCallback(async () => {
    try {
      const res = await apiFetch<{ applications: LoanApplication[] }>('/api/admin/loans');
      setAdminApps(res.applications);
    } catch {
      setIsAdmin(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const [accRes, profRes, sessRes] = await Promise.all([
          apiFetch<{ accounts: AccountSummary[] }>('/api/accounts'),
          apiFetch<{ profile: Record<string, string | null> }>('/api/profile'),
          apiFetch<{ authenticated: boolean; user?: { role?: string } }>('/api/auth/session'),
        ]);
        setAccounts(accRes.accounts);
        setApply((p) => ({ ...p, accountId: accRes.accounts[0]?.id || '' }));
        const pr = profRes.profile;
        setForm({
          applicantName: pr.fullName || '',
          phone: pr.phone || '',
          addressLine1: pr.addressLine1 || '',
          addressLine2: pr.addressLine2 || '',
          city: pr.city || '',
          region: pr.region || '',
          postalCode: pr.postalCode || '',
          country: pr.country || 'US',
        });
        if (sessRes.user?.role === 'ADMIN') {
          setIsAdmin(true);
          await loadAdmin();
        }
        await loadMine();
      } catch (err) {
        setError(errorMessage(dict, err));
      } finally {
        setLoading(false);
      }
    })();
  }, [dict, loadAdmin, loadMine]);

  function statusLabel(status: string): string {
    if (status === 'UNDER_REVIEW') return dict.dash.loan.statusReview;
    if (status === 'NOT_APPROVED') return dict.dash.loan.statusNotApproved;
    return dict.dash.loan.statusSubmitted;
  }

  function statusClass(status: string): string {
    if (status === 'NOT_APPROVED') return 'bg-red-100 text-red-700';
    if (status === 'UNDER_REVIEW') return 'bg-amber-100 text-amber-800';
    return 'bg-navy-50 text-navy-700';
  }

  async function submitApplication(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError('');
    setMsg('');
    if (!VALID_AMOUNT.test(apply.amount.trim()) || Number(apply.amount) <= 0) {
      setError(dict.dash.loan.amountInvalid);
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch<{ reference: string }>('/api/loans', {
        method: 'POST',
        body: { ...apply, ...form },
      });
      setApply({ amount: '', purpose: '', accountId: accounts[0]?.id || '' });
      setMsg(`${dict.dash.loan.submitted} ${res.reference}`);
      await loadMine();
      if (isAdmin) await loadAdmin();
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  function selectAdminApp(app: LoanApplication) {
    setSelectedId(app.id);
    setAdminMsg('');
    setEdit({
      applicantName: app.applicantName,
      amount: centsToInput(app.requestedAmountCents),
      accountNumber: app.accountNumber,
      phone: app.phone,
      addressLine1: app.addressLine1,
      city: app.city,
      region: app.region,
      postalCode: app.postalCode,
      country: app.country,
      status: app.status,
      adminNote: app.adminNote,
    });
  }

  async function saveAdminApp(e: FormEvent) {
    e.preventDefault();
    if (!selectedId || busy) return;
    setBusy(true);
    setError('');
    setAdminMsg('');
    try {
      await apiFetch(`/api/admin/loans/${selectedId}`, { method: 'PATCH', body: { ...edit } });
      setAdminMsg(dict.dash.loan.saved);
      await loadAdmin();
      await loadMine();
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6" data-testid="loans-page">
        <LoadingBlock label={dict.common.loading} />
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="loans-page">
      <div>
        <h1 className="font-display text-3xl font-bold text-navy-950">{dict.dash.loan.title}</h1>
        <p className="mt-1 max-w-2xl text-sm text-navy-600">{dict.dash.loan.sub}</p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {error}
        </div>
      )}
      {msg && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3" data-testid="loan-submitted-msg">
          <p className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {msg}
          </p>
          <p className="mt-1 text-xs font-bold text-emerald-900" data-testid="loan-not-approved-msg">
            {dict.dash.loan.notApproved}
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <form onSubmit={submitApplication} className="panel p-6 sm:p-8" data-testid="loan-apply-form">
          <div className="flex items-center gap-2">
            <Banknote className="h-5 w-5 text-gold-600" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-navy-950">{dict.dash.loan.applyBtn}</h2>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="loan-amount" className="field-label">{dict.dash.loan.amount}</label>
              <input
                id="loan-amount"
                dir="ltr"
                inputMode="decimal"
                value={apply.amount}
                onChange={(e) => setApply((p) => ({ ...p, amount: e.target.value }))}
                className="field-input"
                placeholder="5000.00"
              />
            </div>
            <div>
              <label htmlFor="loan-account" className="field-label">{dict.dash.loan.account}</label>
              <select
                id="loan-account"
                value={apply.accountId}
                onChange={(e) => setApply((p) => ({ ...p, accountId: e.target.value }))}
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
              <label htmlFor="loan-applicant" className="field-label">{dict.dash.loan.applicant}</label>
              <input id="loan-applicant" value={form.applicantName} onChange={(e) => setForm((p) => ({ ...p, applicantName: e.target.value }))} className="field-input" />
            </div>
            <div>
              <label htmlFor="loan-phone" className="field-label">{dict.common.phone}</label>
              <input id="loan-phone" dir="ltr" value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} className="field-input" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="loan-addr1" className="field-label">{dict.dash.loan.address}</label>
              <input id="loan-addr1" value={form.addressLine1} onChange={(e) => setForm((p) => ({ ...p, addressLine1: e.target.value }))} className="field-input" />
            </div>
            <div>
              <label htmlFor="loan-city" className="field-label">{dict.dash.prof.city}</label>
              <input id="loan-city" value={form.city} onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))} className="field-input" />
            </div>
            <div>
              <label htmlFor="loan-postal" className="field-label">{dict.dash.prof.postal}</label>
              <input id="loan-postal" value={form.postalCode} onChange={(e) => setForm((p) => ({ ...p, postalCode: e.target.value }))} className="field-input" />
            </div>
            <div>
              <label htmlFor="loan-country" className="field-label">{dict.common.country}</label>
              <select id="loan-country" value={form.country} onChange={(e) => setForm((p) => ({ ...p, country: e.target.value }))} className="field-input">
                {COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {countryName(c.code) || c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="loan-purpose" className="field-label">{dict.dash.loan.purpose}</label>
              <input id="loan-purpose" value={apply.purpose} onChange={(e) => setApply((p) => ({ ...p, purpose: e.target.value }))} className="field-input" />
            </div>
          </div>
          <button type="submit" disabled={busy} className="btn-primary mt-6">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            {dict.dash.loan.applyBtn}
          </button>
        </form>

        <div className="panel h-fit p-6">
          <h2 className="font-display text-lg font-bold text-navy-950">{dict.dash.loan.yours}</h2>
          {mine.length === 0 ? (
            <p className="mt-3 text-xs text-navy-500">{dict.dash.loan.empty}</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {mine.map((app) => (
                <li key={app.id} className="rounded-2xl bg-navy-50/60 px-4 py-3" data-testid={`loan-app-${app.id}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-navy-600" dir="ltr">{app.reference}</span>
                    <span className={`badge ${statusClass(app.status)}`}>{statusLabel(app.status)}</span>
                  </div>
                  <p className="mt-1.5 text-sm font-bold tabular-nums text-navy-950">{money(app.requestedAmountCents, app.currency)}</p>
                  <p className="mt-0.5 text-[11px] text-navy-500">
                    {dateTime(app.createdAt)} · <span dir="ltr">•••• {app.accountLast4}</span>
                  </p>
                  {app.status !== 'SUBMITTED' && <p className="mt-1 text-[11px] font-semibold text-navy-700">{dict.dash.loan.notApproved}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {isAdmin && (
        <section className="panel overflow-hidden" data-testid="loan-admin-panel">
          <div className="flex items-center gap-2 border-b border-navy-100 px-6 py-4">
            <ShieldCheck className="h-5 w-5 text-gold-600" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-navy-950">{dict.dash.loan.adminTitle}</h2>
          </div>
          {adminApps.length === 0 ? (
            <p className="px-6 py-8 text-center text-xs text-navy-500">{dict.dash.loan.empty}</p>
          ) : (
            <>
              <ul className="divide-y divide-navy-50">
                {adminApps.map((app) => (
                  <li key={app.id}>
                    <button
                      type="button"
                      onClick={() => selectAdminApp(app)}
                      className={`w-full px-6 py-3.5 text-start hover:bg-navy-50/60 ${selectedId === app.id ? 'bg-navy-50' : ''}`}
                    >
                      <span className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono font-bold text-navy-600" dir="ltr">{app.reference}</span>
                        <span className={`badge ${statusClass(app.status)}`}>{statusLabel(app.status)}</span>
                      </span>
                      <span className="mt-1 block text-xs font-bold text-navy-950">
                        {app.applicantName} · <span className="tabular-nums">{money(app.requestedAmountCents, app.currency)}</span>
                      </span>
                      <span className="mt-0.5 block text-[11px] text-navy-500">
                        <span dir="ltr">{app.email}</span> · <span dir="ltr">•••• {app.accountLast4}</span> · {dateTime(app.createdAt)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {selectedId && (
                <form onSubmit={saveAdminApp} className="border-t border-navy-100 p-6" data-testid="loan-admin-form">
                  <h3 className="font-display text-base font-bold text-navy-950">{dict.dash.loan.adminEdit}</h3>
                  {adminMsg && (
                    <p role="status" className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {adminMsg}
                    </p>
                  )}
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="admin-loan-applicant" className="field-label">{dict.dash.loan.applicant}</label>
                      <input id="admin-loan-applicant" value={edit.applicantName} onChange={(e) => setEdit((p) => ({ ...p, applicantName: e.target.value }))} className="field-input" />
                    </div>
                    <div>
                      <label htmlFor="admin-loan-amount" className="field-label">{dict.dash.loan.amount}</label>
                      <input id="admin-loan-amount" dir="ltr" inputMode="decimal" value={edit.amount} onChange={(e) => setEdit((p) => ({ ...p, amount: e.target.value }))} className="field-input" />
                    </div>
                    <div>
                      <label htmlFor="admin-loan-acct" className="field-label">{dict.dash.loan.acctNumber}</label>
                      <input id="admin-loan-acct" dir="ltr" value={edit.accountNumber} onChange={(e) => setEdit((p) => ({ ...p, accountNumber: e.target.value }))} className="field-input" />
                    </div>
                    <div>
                      <label htmlFor="admin-loan-phone" className="field-label">{dict.common.phone}</label>
                      <input id="admin-loan-phone" dir="ltr" value={edit.phone} onChange={(e) => setEdit((p) => ({ ...p, phone: e.target.value }))} className="field-input" />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="admin-loan-addr1" className="field-label">{dict.dash.loan.address}</label>
                      <input id="admin-loan-addr1" value={edit.addressLine1} onChange={(e) => setEdit((p) => ({ ...p, addressLine1: e.target.value }))} className="field-input" />
                    </div>
                    <div>
                      <label htmlFor="admin-loan-city" className="field-label">{dict.dash.prof.city}</label>
                      <input id="admin-loan-city" value={edit.city} onChange={(e) => setEdit((p) => ({ ...p, city: e.target.value }))} className="field-input" />
                    </div>
                    <div>
                      <label htmlFor="admin-loan-region" className="field-label">{dict.dash.prof.region}</label>
                      <input id="admin-loan-region" value={edit.region} onChange={(e) => setEdit((p) => ({ ...p, region: e.target.value }))} className="field-input" />
                    </div>
                    <div>
                      <label htmlFor="admin-loan-postal" className="field-label">{dict.dash.prof.postal}</label>
                      <input id="admin-loan-postal" value={edit.postalCode} onChange={(e) => setEdit((p) => ({ ...p, postalCode: e.target.value }))} className="field-input" />
                    </div>
                    <div>
                      <label htmlFor="admin-loan-country" className="field-label">{dict.common.country}</label>
                      <select id="admin-loan-country" value={edit.country} onChange={(e) => setEdit((p) => ({ ...p, country: e.target.value }))} className="field-input">
                        {COUNTRIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.flag} {countryName(c.code) || c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="admin-loan-status" className="field-label">{dict.common.status}</label>
                      <select id="admin-loan-status" value={edit.status} onChange={(e) => setEdit((p) => ({ ...p, status: e.target.value }))} className="field-input">
                        <option value="SUBMITTED">{dict.dash.loan.statusSubmitted}</option>
                        <option value="UNDER_REVIEW">{dict.dash.loan.statusReview}</option>
                        <option value="NOT_APPROVED">{dict.dash.loan.statusNotApproved}</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="admin-loan-note" className="field-label">{dict.dash.loan.adminNote}</label>
                      <textarea id="admin-loan-note" rows={2} value={edit.adminNote} onChange={(e) => setEdit((p) => ({ ...p, adminNote: e.target.value }))} className="field-input resize-y" />
                    </div>
                  </div>
                  <button type="submit" disabled={busy} className="btn-primary mt-5">
                    {busy ? dict.common.loading : dict.dash.loan.saveAdmin}
                  </button>
                </form>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
