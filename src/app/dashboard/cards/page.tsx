'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { CreditCard, Lock, Unlock, ShieldCheck, EyeOff, FileClock, X } from 'lucide-react';
import { useApp } from '@/components/app-provider';
import { apiFetch, errorMessage, ApiClientError } from '@/lib/client-api';
import { LoadingBlock, type CardItem } from '@/components/dashboard/shared';

interface RevealedDetails {
  cardNumber: string;
  cvv: string;
  expiryMonth: number;
  expiryYear: number;
  isSandbox: boolean;
  notice: string;
}

interface CardsResponse {
  cards: CardItem[];
  cardIssuanceEnabled: boolean;
  userIsSandbox: boolean;
}

export default function CardsPage() {
  const { dict, money } = useApp();

  const [data, setData] = useState<CardsResponse | null>(null);
  const [accounts, setAccounts] = useState<
    Array<{ id: string; name: string; accountNumber: string; status: string }>
  >([]);

  const [type, setType] = useState<'DEBIT' | 'VIRTUAL' | 'PHYSICAL'>('DEBIT');
  const [reqAccountId, setReqAccountId] = useState('');
  const [nickname, setNickname] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [limitInputs, setLimitInputs] = useState<
    Record<string, { daily: string; monthly: string; online: boolean }>
  >({});

  const [revealed, setRevealed] = useState<Record<string, RevealedDetails>>({});
  const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const [stepFor, setStepFor] = useState<string | null>(null);
  const [stepPassword, setStepPassword] = useState('');
  const [stepCode, setStepCode] = useState('');
  const [stepSandbox, setStepSandbox] = useState(true);
  const [stepBusy, setStepBusy] = useState(false);
  const [stepError, setStepError] = useState('');

  const [replaceFor, setReplaceFor] = useState<string | null>(null);
  const [replaceReason, setReplaceReason] = useState('');

  const load = useCallback(async () => {
    try {
      const [cardsRes, acctsRes] = await Promise.all([
        apiFetch<CardsResponse>('/api/cards'),
        apiFetch<{
          accounts: Array<{ id: string; name: string; accountNumber: string; status: string }>;
        }>('/api/accounts'),
      ]);

      setData(cardsRes);

      const activeAccs = acctsRes.accounts.filter((account) => account.status === 'ACTIVE');
      setAccounts(activeAccs);
      setReqAccountId((prev) => prev || activeAccs[0]?.id || '');

      setLimitInputs((prev) => {
        const next = { ...prev };
        for (const card of cardsRes.cards) {
          if (!next[card.id]) {
            next[card.id] = {
              daily: (Number(card.dailyLimitCents || 0) / 100).toFixed(2),
              monthly: (Number(card.monthlyLimitCents || 0) / 100).toFixed(2),
              online: card.onlineEnabled,
            };
          }
        }
        return next;
      });
    } catch (err) {
      setError(errorMessage(dict, err));
    }
  }, [dict]);

  useEffect(() => {
    void load();
    const timers = timersRef.current;
    return () => {
      Object.values(timers).forEach(clearTimeout);
    };
  }, [load]);

  async function submitRequest(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await apiFetch<{ ok: boolean; notice: string | null }>('/api/cards', {
        method: 'POST',
        body: {
          accountId: reqAccountId,
          type,
          nickname: nickname.trim() || undefined,
        },
      });
      const errMap = dict.errors as unknown as Record<string, string>;
      setNotice(
        res.notice ? errMap[res.notice] || dict.dash.cards.pendingNote : dict.dash.cards.pendingNote,
      );
      setNickname('');
      await load();
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  async function patchCard(cardId: string, body: Record<string, unknown>) {
    setError('');
    setNotice('');
    try {
      await apiFetch(`/api/cards/${cardId}`, { method: 'PATCH', body });
      setNotice(dict.dash.c.updated);
      await load();
      return true;
    } catch (err) {
      setError(errorMessage(dict, err));
      return false;
    }
  }

  async function fetchDetails(cardId: string) {
    const res = await apiFetch<{ ok: boolean; details: RevealedDetails }>(
      `/api/cards/${cardId}/details`,
    );
    setRevealed((prev) => ({ ...prev, [cardId]: res.details }));
    if (timersRef.current[cardId]) clearTimeout(timersRef.current[cardId]);
    timersRef.current[cardId] = setTimeout(() => {
      setRevealed((prev) => {
        const copy = { ...prev };
        delete copy[cardId];
        return copy;
      });
    }, 60_000);
  }

  async function revealClick(cardId: string) {
    setError('');
    try {
      await fetchDetails(cardId);
    } catch (err) {
      if (err instanceof ApiClientError && (err.code === 'STEP_UP_REQUIRED' || err.status === 403)) {
        setStepFor(cardId);
        setStepError('');
        setStepPassword('');
        setStepCode('');
      } else {
        setError(errorMessage(dict, err));
      }
    }
  }

  async function submitStepUp(e: FormEvent) {
    e.preventDefault();
    if (!stepFor || stepBusy) return;
    setStepBusy(true);
    setStepError('');
    try {
      const payload: Record<string, unknown> = {};
      if (stepPassword) payload.password = stepPassword;
      if (stepCode) payload.code = stepCode;
      if (data?.userIsSandbox && stepSandbox) payload.sandboxConfirm = true;
      await apiFetch('/api/security/step-up', { method: 'POST', body: payload });
      const target = stepFor;
      setStepFor(null);
      await fetchDetails(target);
    } catch (err) {
      setStepError(errorMessage(dict, err));
    } finally {
      setStepBusy(false);
    }
  }

  async function submitReplace(e: FormEvent) {
    e.preventDefault();
    if (!replaceFor) return;
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/api/cards/${replaceFor}/replace`, {
        method: 'POST',
        body: { reason: replaceReason },
      });
      setReplaceFor(null);
      setReplaceReason('');
      await load();
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  const formatPan = (pan: string) => pan.replace(/\s+/g, '').replace(/(.{4})/g, '$1 ').trim();

  return (
    <div className="space-y-6" data-testid="cards-page">
      <div>
        <h1 className="font-display text-3xl font-bold text-navy-950">{dict.dash.cards.title}</h1>
        <p className="mt-1 text-sm text-navy-600">{dict.dash.cards.sub}</p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          data-testid="cards-notice"
          className="rounded-xl border border-navy-200 bg-navy-50 px-4 py-3 text-xs font-semibold leading-relaxed text-navy-900"
        >
          {notice}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
        <aside className="panel h-fit p-6">
          <h2 className="font-display text-lg font-bold text-navy-950">{dict.dash.cards.reqT}</h2>
          <form onSubmit={submitRequest} className="mt-5 space-y-4" data-testid="card-request-form">
            <div>
              <label htmlFor="card-type" className="field-label">{dict.common.type}</label>
              <select
                id="card-type"
                value={type}
                onChange={(e) => setType(e.target.value as 'DEBIT' | 'VIRTUAL' | 'PHYSICAL')}
                className="field-input"
              >
                <option value="DEBIT">{dict.dash.cards.typeD}</option>
                <option value="VIRTUAL">{dict.dash.cards.typeV}</option>
                <option value="PHYSICAL">{dict.dash.cards.typeP}</option>
              </select>
            </div>
            <div>
              <label htmlFor="card-account" className="field-label">{dict.dash.cards.linkAcct}</label>
              <select
                id="card-account"
                required
                value={reqAccountId}
                onChange={(e) => setReqAccountId(e.target.value)}
                className="field-input"
              >
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name} ••••{String(account.accountNumber).slice(-4)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="card-nick" className="field-label">{dict.dash.cards.nickname}</label>
              <input
                id="card-nick"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                maxLength={40}
                className="field-input"
              />
            </div>
            <button type="submit" disabled={busy || !reqAccountId} className="btn-primary w-full">
              {busy ? dict.common.loading : dict.dash.cards.reqBtn}
            </button>
          </form>
          <p className="mt-4 text-[11px] leading-relaxed text-navy-500">{dict.dash.cards.pendingNote}</p>
        </aside>

        <div className="space-y-5">
          {!data ? (
            <LoadingBlock label={dict.common.loading} />
          ) : data.cards.length === 0 ? (
            <div className="panel p-10 text-center text-sm text-navy-600">{dict.dash.cards.empty}</div>
          ) : (
            data.cards.map((card) => {
              const isIssued = card.status !== 'PENDING' && Boolean(card.last4);
              const lim = limitInputs[card.id] || {
                daily: '',
                monthly: '',
                online: card.onlineEnabled,
              };
              const rev = revealed[card.id];

              return (
                <div
                  key={card.id}
                  className="panel overflow-hidden p-6"
                  data-testid={`card-item-${card.id}`}
                  data-status={card.status}
                >
                  {!isIssued ? (
                    <div className="rounded-2xl border-2 border-dashed border-navy-200 bg-navy-50/40 p-6">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                            <FileClock className="h-6 w-6" aria-hidden="true" />
                          </div>
                          <div>
                            <p className="font-display text-lg font-bold text-navy-950">
                              {card.nickname || card.type}
                            </p>
                            <p className="text-xs text-navy-600">
                              {dict.dash.cards.linkAcct}: {card.accountName || ''}{' '}
                              {card.accountLast4 ? `•••• ${card.accountLast4}` : ''}
                            </p>
                          </div>
                        </div>
                        <span className="badge bg-amber-100 text-amber-900">{dict.dash.cards.notIssued}</span>
                      </div>
                      <p className="mt-4 text-xs font-semibold leading-relaxed text-navy-700" data-testid="pending-card-note">
                        {dict.dash.cards.pendingNote}
                      </p>
                    </div>
                  ) : (
                    <div className="grid items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
                      <div>
                        <div
                          className={`harbor-hero-bg relative overflow-hidden rounded-3xl p-6 text-white shadow-soft ${
                            card.status === 'FROZEN' ? 'opacity-80 saturate-50' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-display text-lg font-bold tracking-wide text-gold-200">
                              {card.brand || 'Harbor'}
                            </span>
                            <StatusBadgeForCard status={card.status} dict={dict} />
                          </div>
                          <p
                            className="mt-8 font-mono text-xl font-bold tracking-[0.16em] text-white"
                            dir="ltr"
                            data-testid={`card-masked-${card.id}`}
                          >
                            {card.maskedNumber || `•••• •••• •••• ${card.last4}`}
                          </p>
                          <div className="mt-6 flex items-end justify-between text-xs text-white/80">
                            <div>
                              <p className="text-[9px] font-bold uppercase tracking-widest text-white/50">
                                {dict.dash.cards.holder}
                              </p>
                              <p className="mt-0.5 font-semibold uppercase">{card.cardholderName}</p>
                            </div>
                            <div className="text-end">
                              <p className="text-[9px] font-bold uppercase tracking-widest text-white/50">
                                {dict.dash.cards.expiry}
                              </p>
                              <p className="mt-0.5 font-semibold tabular-nums">
                                {card.expiryDisplay || `${card.expiryMonth || ''}/${card.expiryYear || ''}`}
                              </p>
                            </div>
                          </div>
                        </div>
                        <p className="mt-2.5 text-[11px] font-semibold leading-relaxed text-navy-600">
                          Secure debit card · Linked to your account
                        </p>
                      </div>

                      <div className="space-y-4">
                        <div className="flex flex-wrap gap-2">
                          {card.status === 'ACTIVE' && (
                            <button
                              type="button"
                              onClick={() => patchCard(card.id, { action: 'freeze' })}
                              className="btn-outline text-xs"
                            >
                              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                              {dict.dash.cards.freeze}
                            </button>
                          )}
                          {card.status === 'FROZEN' && (
                            <button
                              type="button"
                              onClick={() => patchCard(card.id, { action: 'unfreeze' })}
                              className="btn-outline text-xs"
                            >
                              <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                              {dict.dash.cards.unfreeze}
                            </button>
                          )}
                          {!rev ? (
                            <button
                              type="button"
                              onClick={() => revealClick(card.id)}
                              className="btn-primary text-xs"
                              data-testid={`reveal-btn-${card.id}`}
                            >
                              <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                              {dict.dash.cards.reveal}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setRevealed((prev) => {
                                  const copy = { ...prev };
                                  delete copy[card.id];
                                  return copy;
                                })
                              }
                              className="btn-outline text-xs"
                            >
                              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                              Hide details
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setReplaceFor(card.id);
                              setReplaceReason('');
                            }}
                            className="btn-outline text-xs"
                          >
                            {dict.dash.cards.replace}
                          </button>
                        </div>

                        {rev && (
                          <div className="rounded-2xl border border-navy-100 bg-navy-50/60 p-4" data-testid={`revealed-${card.id}`}>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-navy-500">
                              {dict.dash.cards.number}
                            </p>
                            <p className="mt-1 font-mono text-sm font-bold tracking-wider text-navy-950" dir="ltr">
                              {formatPan(rev.cardNumber)}
                            </p>
                            <div className="mt-3 flex gap-6">
                              <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-navy-500">CVV</p>
                                <p className="mt-1 font-mono text-sm font-bold text-navy-950">{rev.cvv}</p>
                              </div>
                              <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-navy-500">
                                  {dict.dash.cards.expiry}
                                </p>
                                <p className="mt-1 font-mono text-sm font-bold text-navy-950">
                                  {String(rev.expiryMonth).padStart(2, '0')}/{rev.expiryYear}
                                </p>
                              </div>
                            </div>
                          </div>
                        )}

                        <div className="rounded-2xl border border-navy-100 p-4">
                          <h3 className="text-sm font-bold text-navy-950">{dict.dash.cards.limits}</h3>
                          <div className="mt-3 grid gap-3 sm:grid-cols-2">
                            <div>
                              <label className="field-label">{dict.dash.cards.daily}</label>
                              <input
                                value={lim.daily}
                                onChange={(e) =>
                                  setLimitInputs((prev) => ({
                                    ...prev,
                                    [card.id]: { ...lim, daily: e.target.value },
                                  }))
                                }
                                className="field-input"
                                inputMode="decimal"
                              />
                            </div>
                            <div>
                              <label className="field-label">{dict.dash.cards.monthly}</label>
                              <input
                                value={lim.monthly}
                                onChange={(e) =>
                                  setLimitInputs((prev) => ({
                                    ...prev,
                                    [card.id]: { ...lim, monthly: e.target.value },
                                  }))
                                }
                                className="field-input"
                                inputMode="decimal"
                              />
                            </div>
                          </div>
                          <label className="mt-3 flex items-center gap-2 text-xs font-semibold text-navy-800">
                            <input
                              type="checkbox"
                              checked={lim.online}
                              onChange={(e) =>
                                setLimitInputs((prev) => ({
                                  ...prev,
                                  [card.id]: { ...lim, online: e.target.checked },
                                }))
                              }
                            />
                            {dict.dash.cards.online}
                          </label>
                          <button
                            type="button"
                            className="btn-outline mt-3 text-xs"
                            onClick={() =>
                              patchCard(card.id, {
                                dailyLimitCents: Math.round(Number(lim.daily || 0) * 100),
                                monthlyLimitCents: Math.round(Number(lim.monthly || 0) * 100),
                                onlineEnabled: lim.online,
                              })
                            }
                          >
                            {dict.dash.cards.saveLim}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {stepFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 p-4">
          <form
            onSubmit={submitStepUp}
            className="panel w-full max-w-md p-6"
            role="dialog"
            aria-modal="true"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-navy-950">{dict.dash.c.stepTitle}</h3>
              <button type="button" onClick={() => setStepFor(null)} className="text-navy-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-2 text-xs text-navy-600">{dict.dash.c.stepPrompt}</p>
            {stepError && (
              <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {stepError}
              </p>
            )}
            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="step-pw" className="field-label">{dict.dash.c.confirmPw}</label>
                <input
                  id="step-pw"
                  type="password"
                  value={stepPassword}
                  onChange={(e) => setStepPassword(e.target.value)}
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="step-code" className="field-label">{dict.dash.c.mfaCode}</label>
                <input
                  id="step-code"
                  value={stepCode}
                  onChange={(e) => setStepCode(e.target.value)}
                  dir="ltr"
                  className="field-input"
                />
              </div>
            </div>
            <button type="submit" disabled={stepBusy} className="btn-primary mt-5 w-full">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {stepBusy ? dict.common.loading : dict.dash.c.stepBtn}
            </button>
          </form>
        </div>
      )}

      {replaceFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/50 p-4">
          <form
            onSubmit={submitReplace}
            className="panel w-full max-w-md p-6"
            role="dialog"
            aria-modal="true"
          >
            <h3 className="font-display text-xl font-bold text-navy-950">{dict.dash.cards.replace}</h3>
            <p className="mt-2 text-xs text-navy-600">Select a reason and confirm to request a replacement card.</p>
            <div className="mt-4">
              <label htmlFor="replace-reason" className="field-label">Reason</label>
              <select
                id="replace-reason"
                required
                value={replaceReason}
                onChange={(e) => setReplaceReason(e.target.value)}
                className="field-input"
              >
                <option value="">Select…</option>
                <option value="LOST">Lost</option>
                <option value="STOLEN">Stolen</option>
                <option value="DAMAGED">Damaged</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div className="mt-5 flex gap-2">
              <button type="button" onClick={() => setReplaceFor(null)} className="btn-outline flex-1">
                {dict.common.cancel}
              </button>
              <button type="submit" disabled={busy || !replaceReason} className="btn-primary flex-1">
                {busy ? dict.common.loading : dict.common.confirm}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function StatusBadgeForCard({
  status,
  dict,
}: {
  status: string;
  dict: ReturnType<typeof useApp>['dict'];
}) {
  const cls =
    status === 'ACTIVE'
      ? 'bg-emerald-100 text-emerald-800'
      : status === 'FROZEN'
        ? 'bg-navy-100 text-navy-800'
        : 'bg-amber-100 text-amber-900';
  const label =
    status === 'ACTIVE'
      ? dict.common.active
      : status === 'FROZEN'
        ? dict.common.frozen
        : dict.common.pending;
  return <span className={`badge ${cls}`}>{label}</span>;
}
