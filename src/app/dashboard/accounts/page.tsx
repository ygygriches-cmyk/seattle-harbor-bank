'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { PlusCircle, CheckCircle2, Lock, Unlock, Landmark, Wallet } from 'lucide-react';
import { useApp } from '@/components/app-provider';
import { apiFetch, errorMessage } from '@/lib/client-api';
import {
  LoadingBlock,
  accountTypeLabel,
  StatusPill,
  type AccountSummary,
} from '@/components/dashboard/shared';
import {
  BalanceToggleButton,
  useHiddenBalances,
  MASKED_BALANCE,
} from '@/components/balance-visibility';

export default function DashboardAccountsPage() {
  const { dict, money } = useApp();

  const [accounts, setAccounts] = useState<AccountSummary[] | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<'CHECKING' | 'SAVINGS' | 'BUSINESS'>('CHECKING');
  const [busy, setBusy] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [okMsg, setOkMsg] = useState('');

  const {
    hidden: balancesHidden,
    toggle: toggleBalances,
  } = useHiddenBalances();

  const fmt = (cents: string, currency: string) =>
    balancesHidden ? MASKED_BALANCE : money(cents, currency);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{ accounts: AccountSummary[] }>('/api/accounts');
      setAccounts(res.accounts);
    } catch (err) {
      setError(errorMessage(dict, err));
    }
  }, [dict]);

  useEffect(() => {
    void load();
  }, [load]);

  async function openAccount(e: FormEvent) {
    e.preventDefault();

    if (busy) return;

    setBusy(true);
    setError('');
    setOkMsg('');

    try {
      const cleanName = name.trim().replace(/[\u0000-\u001F\u007F]/g, '');

      if (cleanName.length < 2) {
        const errMap = dict.errors as Record<string, string>;
        setError(
          errMap.INVALID_ACCOUNT_NAME ||
            'Enter an account name between 2 and 60 characters.'
        );
        return;
      }

      const res = await apiFetch<{
        ok: boolean;
        accounts: AccountSummary[];
      }>('/api/accounts', {
        method: 'POST',
        body: { type, name: cleanName },
      });

      setAccounts(res.accounts);
      setName('');
      const acct = dict.dash.accounts as Record<string, string>;
      setOkMsg(acct.opened || 'Account opened successfully.');

      window.dispatchEvent(new Event('shb:shell-refresh'));
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  async function toggleFreeze(acct: AccountSummary) {
    setActionBusy(acct.id);
    setError('');
    setOkMsg('');

    try {
      const action = acct.status === 'FROZEN' ? 'unfreeze' : 'freeze';

      const res = await apiFetch<{
        ok: boolean;
        accounts: AccountSummary[];
      }>(`/api/accounts/${acct.id}`, {
        method: 'PATCH',
        body: { action },
      });

      setAccounts(res.accounts);

      window.dispatchEvent(new Event('shb:shell-refresh'));
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setActionBusy(null);
    }
  }

  const acct = dict.dash.accounts as Record<string, string>;
  const c = dict.dash.c as Record<string, string>;

  return (
    <div className="space-y-6" data-testid="accounts-page">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-navy-950">
            {acct.title || 'Accounts'}
          </h1>
          <p className="mt-1 text-sm text-navy-600">{acct.sub || 'Manage your accounts and balances.'}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dashboard/transfers"
            className="inline-flex items-center gap-2 rounded-full bg-[#e7b84f] px-4 py-2.5 text-xs font-extrabold text-[#071b3d] shadow-sm transition hover:bg-[#f0ca70]"
          >
            <Wallet className="h-3.5 w-3.5" />
            Fund Wallet
          </Link>
          <BalanceToggleButton
            hidden={balancesHidden}
            onToggle={toggleBalances}
            className="border-navy-200 bg-white text-navy-800 hover:bg-navy-50"
          />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
        >
          {error}
        </div>
      )}

      {okMsg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800"
          data-testid="account-opened-msg"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>{okMsg}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          {!accounts ? (
            <LoadingBlock label={dict.common.loading} />
          ) : accounts.length === 0 ? (
            <div className="panel p-10 text-center text-sm text-navy-600">
              {acct.empty || 'You do not have any accounts yet.'}
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {accounts.map((a) => (
                <div
                  key={a.id}
                  className="panel flex flex-col justify-between p-6"
                  data-testid={`account-card-${a.id}`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-navy-900 text-gold-300">
                        <Landmark className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <StatusPill status={a.status} dict={dict} />
                      </div>
                    </div>

                    <h2 className="mt-4 font-display text-xl font-bold text-navy-950">
                      {a.name}
                    </h2>

                    <p className="mt-1 text-xs font-semibold text-navy-500">
                      {accountTypeLabel(dict, a.type)} ·{' '}
                      <span className="font-mono" dir="ltr">
                        {balancesHidden ? '•••• ••••••••' : a.accountNumber}
                      </span>
                      {a.status === 'ACTIVE' && (
                        <span className="ms-1.5 inline-flex items-center gap-1 align-middle text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                          <span
                            className="h-2 w-2 rounded-full bg-emerald-500"
                            aria-hidden="true"
                          />
                          {dict.common.active}
                        </span>
                      )}
                    </p>

                    <div className="mt-5 space-y-2.5 rounded-2xl bg-navy-50/50 p-4 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-navy-600">{c.current || 'Current balance'}</span>
                        <strong className="tabular-nums text-navy-950">
                          {fmt(a.currentBalanceCents, a.currency)}
                        </strong>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-navy-600">{c.available || 'Available'}</span>
                        <strong className="tabular-nums text-navy-950">
                          {fmt(a.availableBalanceCents, a.currency)}
                        </strong>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-navy-600">{c.holds || 'Holds'}</span>
                        <strong className="tabular-nums text-navy-950">
                          {fmt(a.activeHoldsCents, a.currency)}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-navy-100 pt-4">
                    <Link
                      href="/dashboard/transfers"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0a2242] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#12305a]"
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      Fund Wallet
                    </Link>

                    {a.status !== 'CLOSED' && (
                      <button
                        type="button"
                        disabled={actionBusy === a.id}
                        onClick={() => toggleFreeze(a)}
                        className="btn-outline !px-3 !py-2 text-xs"
                      >
                        {a.status === 'FROZEN' ? (
                          <Unlock className="h-3.5 w-3.5" />
                        ) : (
                          <Lock className="h-3.5 w-3.5" />
                        )}
                        {a.status === 'FROZEN'
                          ? (acct.unfreeze || 'Unfreeze')
                          : (acct.freeze || 'Freeze')}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <aside className="panel h-fit p-6">
          <h2 className="font-display text-lg font-bold text-navy-950">
            {acct.openTitle || 'Open an account'}
          </h2>

          <form
            onSubmit={openAccount}
            className="mt-5 space-y-4"
            data-testid="open-account-form"
          >
            <div>
              <label htmlFor="acct-name" className="field-label">
                {acct.nameLabel || 'Account name'}
              </label>
              <input
                id="acct-name"
                name="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                minLength={2}
                maxLength={60}
                required
                className="field-input"
              />
            </div>

            <div>
              <label htmlFor="acct-type" className="field-label">
                {acct.typeLabel || 'Account type'}
              </label>
              <select
                id="acct-type"
                name="type"
                value={type}
                onChange={(e) =>
                  setType(e.target.value as 'CHECKING' | 'SAVINGS' | 'BUSINESS')
                }
                className="field-input"
              >
                <option value="CHECKING">{c.typeChecking || 'Checking'}</option>
                <option value="SAVINGS">{c.typeSavings || 'Savings'}</option>
                <option value="BUSINESS">{c.typeBusiness || 'Business'}</option>
              </select>
            </div>

            <button type="submit" disabled={busy} className="btn-primary w-full">
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              {busy ? dict.common.loading : (acct.openBtn || 'Open account')}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
