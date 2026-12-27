'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { PiggyBank, Plus, Trash2, Edit3, CheckCircle2 } from 'lucide-react';
import { useApp } from '@/components/app-provider';
import { apiFetch, errorMessage } from '@/lib/client-api';
import { accountTypeLabel, type AccountSummary } from '@/components/dashboard/shared';

interface Goal {
  id: string;
  name: string;
  accountId: string;
  accountName: string;
  accountNumber?: string;
  targetCents: string;
  currentCents: string;
  targetDate?: string | null;
  createdAt: string;
}

export default function SavingsPage() {
  const { dict, money, date } = useApp();
  const sav = dict.dash.savings as Record<string, string>;
  const c = dict.dash.c as Record<string, string>;

  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [accountId, setAccountId] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    try {
      const [gRes, aRes] = await Promise.all([
        apiFetch<{ goals: Goal[] }>('/api/savings/goals'),
        apiFetch<{ accounts: AccountSummary[] }>('/api/accounts'),
      ]);
      setGoals(gRes.goals);
      setAccounts(aRes.accounts);
      const savs = aRes.accounts.filter((a) => a.type === 'SAVINGS' && a.status !== 'CLOSED');
      setAccountId((prev) => prev || savs[0]?.id || '');
      setLoaded(true);
    } catch (err) {
      setError(errorMessage(dict, err));
    }
  }, [dict]);

  useEffect(() => {
    void load();
  }, [load]);

  const savingsAccounts = accounts.filter((a) => a.type === 'SAVINGS' && a.status !== 'CLOSED');

  async function createGoal(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const res = await apiFetch<{ ok: boolean; goals: Goal[] }>('/api/savings/goals', {
        method: 'POST',
        body: { name, targetAmount, accountId, ...(targetDate ? { targetDate } : {}) },
      });
      setGoals(res.goals);
      setName('');
      setTargetAmount('');
      setTargetDate('');
      setMsg(sav.saved || 'Your savings goal has been saved.');
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  async function openSavings() {
    setBusy(true);
    setError('');
    try {
      const res = await apiFetch<{ ok: boolean }>('/api/accounts', {
        method: 'POST',
        body: { type: 'SAVINGS', name: c.typeSavings || 'Savings' },
      });
      if (res.ok) await load();
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  async function removeGoal(id: string) {
    setBusy(true);
    setError('');
    try {
      const res = await apiFetch<{ ok: boolean; goals: Goal[] }>(`/api/savings/goals/${id}`, { method: 'DELETE' });
      setGoals(res.goals);
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit(id: string) {
    setBusy(true);
    setError('');
    try {
      const res = await apiFetch<{ ok: boolean; goals: Goal[] }>(`/api/savings/goals/${id}`, {
        method: 'PATCH',
        body: { targetAmount: editTarget },
      });
      setGoals(res.goals);
      setEditId(null);
      setMsg(c.updated || 'Updated.');
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6" data-testid="savings-page">
      <div>
        <h1 className="font-display text-3xl font-bold text-navy-950">
          {sav.title || 'Savings'}
        </h1>
        <p className="mt-1 text-sm text-navy-600">
          {sav.sub || 'Track savings goals and progress.'}
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {error}
        </div>
      )}
      {msg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4" />
          {msg}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {savingsAccounts.map((a) => (
          <div key={a.id} className="harbor-hero-bg rounded-3xl p-6 text-white shadow-soft">
            <div className="flex items-center justify-between">
              <PiggyBank className="h-6 w-6 text-gold-300" aria-hidden="true" />
              <span className="text-xs font-semibold text-white/70">
                {accountTypeLabel(dict, a.type)}
              </span>
            </div>
            <p className="mt-5 font-display text-xl font-bold text-white">{a.name}</p>
            <p className="mt-3 font-display text-3xl font-bold tabular-nums text-gold-200">
              {money(a.currentBalanceCents, a.currency)}
            </p>
            <p className="mt-1 text-xs text-white/60">•••• {String(a.accountNumber).slice(-4)}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <aside className="panel h-fit p-6">
          <h2 className="font-display text-lg font-bold text-navy-950">
            {sav.goals || 'Goals'}
          </h2>

          {savingsAccounts.length === 0 ? (
            <div className="mt-4 space-y-4 rounded-xl bg-navy-50 p-4">
              <p className="text-xs font-semibold text-navy-800">
                {sav.noSav || 'Create a savings account before attaching a savings goal.'}
              </p>
              <button
                type="button"
                onClick={openSavings}
                disabled={busy}
                className="btn-primary w-full text-xs"
                data-testid="quick-savings-account-btn"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {sav.openGoal || 'Create Savings Account'}
              </button>
            </div>
          ) : (
            <form onSubmit={createGoal} className="mt-5 space-y-4" data-testid="goal-form">
              <div>
                <label htmlFor="goal-name" className="field-label">
                  {sav.name || 'Goal name'}
                </label>
                <input
                  id="goal-name"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="goal-target" className="field-label">
                  {sav.target || 'Target amount'}
                </label>
                <input
                  id="goal-target"
                  required
                  inputMode="decimal"
                  dir="ltr"
                  placeholder="2500.00"
                  value={targetAmount}
                  onChange={(e) => setTargetAmount(e.target.value)}
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="goal-acct" className="field-label">
                  {c.typeSavings || 'Savings'}
                </label>
                <select
                  id="goal-acct"
                  required
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="field-input"
                >
                  {savingsAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ••••{String(a.accountNumber).slice(-4)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="goal-date" className="field-label">
                  {dict.common.date} ({dict.common.optional})
                </label>
                <input
                  id="goal-date"
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="field-input"
                />
              </div>
              <button type="submit" disabled={busy} className="btn-primary w-full">
                {busy ? dict.common.loading : sav.create || 'Create goal'}
              </button>
            </form>
          )}
        </aside>

        <div className="space-y-4">
          <p className="text-xs font-semibold text-navy-500">
            {sav.note || ''}
          </p>
          {!loaded ? (
            <div className="panel p-8 text-center text-sm text-navy-600">{dict.common.loading}</div>
          ) : goals.length === 0 ? (
            <div className="panel p-12 text-center text-sm text-navy-600">
              {sav.none || 'No savings goals yet.'}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {goals.map((g) => {
                const target = Number(g.targetCents || 0);
                const current = Number(g.currentCents || 0);
                const pct = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
                return (
                  <div key={g.id} className="panel p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-display text-lg font-bold text-navy-950">{g.name}</h3>
                        <p className="mt-0.5 text-xs text-navy-500">{g.accountName}</p>
                      </div>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          aria-label={dict.common.edit}
                          onClick={() => {
                            setEditId(g.id);
                            setEditTarget((Number(g.targetCents) / 100).toFixed(2));
                          }}
                          className="rounded-lg p-2 text-navy-600 hover:bg-navy-50"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={dict.common.delete}
                          onClick={() => removeGoal(g.id)}
                          className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-5 flex items-end justify-between text-xs">
                      <span className="font-bold text-navy-800">
                        {c.current || 'Current'}: {money(g.currentCents)}
                      </span>
                      <span className="font-semibold text-navy-600">
                        {sav.target || 'Target'}: {money(g.targetCents)}
                      </span>
                    </div>
                    <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-navy-50">
                      <div className="h-full rounded-full bg-gold-500" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-navy-500">
                      <span>
                        {sav.progress || 'Progress'}: {pct}%
                      </span>
                      {g.targetDate && <span>{date(g.targetDate)}</span>}
                    </div>

                    {editId === g.id && (
                      <div className="mt-4 flex gap-2">
                        <input
                          aria-label={sav.target || 'Target'}
                          value={editTarget}
                          onChange={(e) => setEditTarget(e.target.value)}
                          className="field-input text-xs"
                          dir="ltr"
                        />
                        <button
                          type="button"
                          onClick={() => saveEdit(g.id)}
                          disabled={busy}
                          className="btn-primary !px-3 !py-1.5 text-xs"
                        >
                          {dict.common.save}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
