'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ShieldCheck, KeyRound, Smartphone, Monitor, Trash2, Copy, Check } from 'lucide-react';
import { useApp } from '@/components/app-provider';
import { apiFetch, errorMessage } from '@/lib/client-api';

interface SessionRow {
  id: string;
  current?: boolean;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt: string;
  lastSeenAt?: string | null;
  expiresAt?: string;
}

interface ActivityRow {
  id: string;
  action: string;
  createdAt: string;
  ipAddress?: string | null;
}

export default function SecurityPage() {
  const { dict, dateTime } = useApp();
  const [twoFaOn, setTwoFaOn] = useState(false);
  const [isSandbox, setIsSandbox] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [setup, setSetup] = useState<{ secret: string; otpauthUrl: string; qrCode: string } | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [disableForm, setDisableForm] = useState({ password: '', code: '' });
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [regenCode, setRegenCode] = useState('');
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try {
      const [sess, sesList, act] = await Promise.all([
        apiFetch<{ user?: { twoFactorEnabled: boolean; isSandbox: boolean } }>('/api/auth/session'),
        apiFetch<{ sessions: SessionRow[] }>('/api/security/sessions'),
        apiFetch<{ activity: ActivityRow[] }>('/api/security/activity'),
      ]);
      setTwoFaOn(Boolean(sess.user?.twoFactorEnabled));
      setIsSandbox(Boolean(sess.user?.isSandbox));
      setSessions(sesList.sessions || []);
      setActivity(act.activity || []);
    } catch (err) {
      setError(errorMessage(dict, err));
    }
  }, [dict]);

  useEffect(() => {
    void load();
  }, [load]);

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    setMsg('');
    setError('');
    if (pwForm.newPassword !== pwForm.confirm) {
      setError(dict.validation.passwordMismatch);
      return;
    }
    setBusy(true);
    try {
      await apiFetch('/api/security/password', {
        method: 'POST',
        body: {
          currentPassword: isSandbox ? '' : pwForm.currentPassword,
          newPassword: pwForm.newPassword,
        },
      });
      setPwForm({ currentPassword: '', newPassword: '', confirm: '' });
      setMsg(dict.dash.sec.pwOk);
      void load();
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  async function startSetup() {
    setError('');
    setMsg('');
    try {
      const res = await apiFetch<{ secret: string; otpauthUrl: string; qrCode: string }>(
        '/api/security/2fa/setup',
        { method: 'POST', body: {} },
      );
      setSetup(res);
      setRecoveryCodes([]);
    } catch (err) {
      setError(errorMessage(dict, err));
    }
  }

  async function enable2fa(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await apiFetch<{ ok: boolean; recoveryCodes: string[] }>('/api/security/2fa/enable', {
        method: 'POST',
        body: { code: mfaCode.trim() },
      });
      setRecoveryCodes(res.recoveryCodes || []);
      setSetup(null);
      setMfaCode('');
      setTwoFaOn(true);
      void load();
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  async function disable2fa(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMsg('');
    try {
      await apiFetch('/api/security/2fa/disable', {
        method: 'POST',
        body: {
          password: isSandbox && !disableForm.password ? 'sandbox' : disableForm.password,
          code: disableForm.code.trim(),
        },
      });
      setDisableForm({ password: '', code: '' });
      setTwoFaOn(false);
      setRecoveryCodes([]);
      void load();
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  async function regenCodes(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await apiFetch<{ ok: boolean; recoveryCodes: string[] }>('/api/security/recovery-codes', {
        method: 'POST',
        body: { code: regenCode.trim() },
      });
      setRecoveryCodes(res.recoveryCodes || []);
      setRegenCode('');
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  async function revokeSession(id: string) {
    setError('');
    try {
      await apiFetch(`/api/security/sessions/${id}`, { method: 'DELETE' });
      void load();
    } catch (err) {
      setError(errorMessage(dict, err));
    }
  }

  async function copyCodes() {
    try {
      await navigator.clipboard.writeText(recoveryCodes.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable in restricted browsers.
    }
  }

  return (
    <div className="space-y-6" data-testid="security-page">
      <div>
        <h1 className="font-display text-3xl font-bold text-navy-950">Security Center</h1>
        <p className="mt-1 text-sm text-navy-600">
          Manage your password, two-factor authentication, and signed-in devices.
        </p>
      </div>

      {error && (
        <div role="alert" data-testid="security-error" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {error}
        </div>
      )}
      {msg && (
        <div role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          {msg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="panel h-fit p-6">
          <div className="flex items-center gap-3">
            <KeyRound className="h-5 w-5 text-gold-600" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-navy-950">Update your password</h2>
          </div>
          <p className="mt-3 rounded-xl border border-navy-100 bg-navy-50/70 px-3 py-2.5 text-xs leading-relaxed text-navy-700">
            For your protection, enter your current password, then choose a new one. Use at least 12 characters with uppercase, lowercase, and a number.
          </p>
          <form onSubmit={changePassword} className="mt-5 space-y-4">
            <div>
              <label htmlFor="cur-pw" className="field-label">Current password</label>
              <input
                id="cur-pw"
                type="password"
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm((p) => ({ ...p, currentPassword: e.target.value }))}
                className="field-input"
                dir="ltr"
                autoComplete="current-password"
              />
            </div>
            <div>
              <label htmlFor="new-pw" className="field-label">{dict.dash.sec.newPw}</label>
              <input
                id="new-pw"
                type="password"
                required
                value={pwForm.newPassword}
                onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
                className="field-input"
                dir="ltr"
                autoComplete="new-password"
              />
              <p className="mt-1 text-[11px] text-navy-500">{dict.auth.pwHint}</p>
            </div>
            <div>
              <label htmlFor="conf-pw" className="field-label">{dict.dash.sec.confPw}</label>
              <input
                id="conf-pw"
                type="password"
                required
                value={pwForm.confirm}
                onChange={(e) => setPwForm((p) => ({ ...p, confirm: e.target.value }))}
                className="field-input"
                dir="ltr"
                autoComplete="new-password"
              />
            </div>
            <button type="submit" disabled={busy} className="btn-primary w-full">
              {busy ? dict.common.loading : dict.dash.sec.changePw}
            </button>
          </form>
        </div>

        <div className="panel h-fit p-6" data-testid="totp-card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Smartphone className="h-5 w-5 text-gold-600" aria-hidden="true" />
              <h2 className="font-display text-xl font-bold text-navy-950">{dict.dash.sec.mfaTitle}</h2>
            </div>
            <span
              className={`badge ${twoFaOn ? 'bg-emerald-100 text-emerald-800' : 'bg-navy-50 text-navy-700'}`}
              data-testid="2fa-status"
            >
              {twoFaOn ? dict.dash.sec.mfaOn : dict.dash.sec.mfaOff}
            </span>
          </div>

          {!twoFaOn ? (
            <div className="mt-5">
              {!setup ? (
                <button type="button" onClick={startSetup} className="btn-primary" data-testid="2fa-setup-btn">
                  {dict.dash.sec.mfaSetup}
                </button>
              ) : (
                <form onSubmit={enable2fa} className="space-y-4" data-testid="2fa-enable-form">
                  <p className="text-xs leading-relaxed text-navy-700">{dict.dash.sec.mfaHint}</p>
                  <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                    {setup.qrCode && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={setup.qrCode}
                        alt={dict.dash.sec.mfaTitle}
                        className="h-40 w-40 rounded-2xl border border-navy-100 bg-white p-2"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-bold text-navy-600">{dict.common.reference}</p>
                      <p
                        data-testid="mfa-secret"
                        className="mt-1 break-all rounded-lg bg-navy-50 px-3 py-2 font-mono text-xs text-navy-900"
                        dir="ltr"
                      >
                        {setup.secret}
                      </p>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="mfa-enable-code" className="field-label">{dict.auth.mfaCode}</label>
                    <input
                      id="mfa-enable-code"
                      required
                      inputMode="numeric"
                      dir="ltr"
                      maxLength={6}
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value)}
                      className="field-input text-center font-mono tracking-widest"
                    />
                  </div>
                  <button type="submit" disabled={busy} className="btn-gold w-full">
                    {busy ? dict.common.loading : dict.dash.sec.mfaEnable}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="mt-5 space-y-6">
              <form onSubmit={disable2fa} className="space-y-3">
                <div>
                  <label htmlFor="dis-pw" className="field-label">{dict.dash.sec.curPw}</label>
                  <input
                    id="dis-pw"
                    type="password"
                    value={disableForm.password}
                    onChange={(e) => setDisableForm((p) => ({ ...p, password: e.target.value }))}
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="dis-code" className="field-label">{dict.auth.mfaCode}</label>
                  <input
                    id="dis-code"
                    required
                    value={disableForm.code}
                    onChange={(e) => setDisableForm((p) => ({ ...p, code: e.target.value }))}
                    className="field-input"
                    dir="ltr"
                  />
                </div>
                <button type="submit" disabled={busy} className="btn-outline text-xs">
                  {dict.dash.sec.mfaDisable}
                </button>
              </form>

              <form onSubmit={regenCodes} className="space-y-3 border-t border-navy-100 pt-5">
                <label htmlFor="regen-code" className="field-label">{dict.dash.sec.recovery}</label>
                <div className="flex flex-wrap gap-2">
                  <input
                    id="regen-code"
                    value={regenCode}
                    onChange={(e) => setRegenCode(e.target.value)}
                    required
                    placeholder={dict.auth.mfaCode}
                    className="field-input flex-1 text-xs"
                    dir="ltr"
                  />
                  <button type="submit" disabled={busy} className="btn-outline text-xs">
                    {dict.common.confirm}
                  </button>
                </div>
              </form>
            </div>
          )}

          {recoveryCodes.length > 0 && (
            <div className="mt-6 rounded-2xl border border-gold-300 bg-gold-50 p-5" data-testid="recovery-codes-box">
              <p className="font-bold text-navy-950">{dict.dash.sec.recovery}</p>
              <p className="mt-1 text-xs text-navy-700">{dict.dash.sec.recHint}</p>
              <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-xs font-bold text-navy-950" dir="ltr">
                {recoveryCodes.map((c) => (
                  <span key={c} className="rounded-lg bg-white px-2 py-1.5 text-center">
                    {c}
                  </span>
                ))}
              </div>
              <button type="button" onClick={copyCodes} className="btn-outline mt-4 w-full text-xs">
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? dict.common.copied : dict.common.copy}
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="panel p-6">
        <h2 className="font-display text-lg font-bold text-navy-950">{dict.dash.sec.sessions}</h2>
        <ul className="mt-4 divide-y divide-navy-50">
          {sessions.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
              <div className="flex items-center gap-3">
                <Monitor className="h-5 w-5 text-navy-500" aria-hidden="true" />
                <div>
                  <p className="max-w-md truncate font-semibold text-navy-900">{s.userAgent || 'Browser'}</p>
                  <p className="text-navy-500">
                    {s.ipAddress || ''} · {dateTime(s.createdAt)}
                    {s.current ? ` · ${dict.common.active}` : ''}
                  </p>
                </div>
              </div>
              {!s.current && (
                <button type="button" onClick={() => revokeSession(s.id)} className="btn-outline !px-3 !py-1.5 text-xs">
                  <Trash2 className="h-3 w-3" />
                  {dict.dash.sec.revoke}
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="panel p-6">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-gold-600" />
          <h2 className="font-display text-lg font-bold text-navy-950">{dict.dash.sec.activity}</h2>
        </div>
        {activity.length === 0 ? (
          <p className="mt-4 text-xs text-navy-500">{dict.common.noResults}</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {activity.slice(0, 30).map((a) => (
              <li
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-navy-50/50 px-4 py-2.5 text-xs"
              >
                <span className="font-mono font-semibold text-navy-800">{a.action}</span>
                <span className="text-navy-500">{dateTime(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
