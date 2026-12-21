'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AuthShell, AlertBanner } from '@/components/auth/auth-shell';
import { useApp } from '@/components/app-provider';
import { apiFetch, errorMessage } from '@/lib/client-api';

export function ResetPasswordClient() {
  const { dict } = useApp();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setError(dict.validation.passwordMismatch);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await apiFetch('/api/auth/reset-password', { method: 'POST', body: { token, password } });
      setDone(true);
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell>
      <div className="panel p-6 sm:p-8">
        <h1 className="font-display text-3xl font-bold text-navy-950">{dict.auth.resetTitle}</h1>
        {done ? (
          <div className="mt-6 space-y-4">
            <AlertBanner kind="success">{dict.auth.resetOk}</AlertBanner>
            <Link href="/login?reset=1" className="btn-primary w-full">{dict.auth.loginLink}</Link>
          </div>
        ) : (
          <>
            {!token && <div className="mt-5"><AlertBanner kind="error">{dict.auth.verifyFail}</AlertBanner></div>}
            {error && <div className="mt-5"><AlertBanner kind="error">{error}</AlertBanner></div>}
            <form onSubmit={onSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="rp-password" className="field-label">{dict.auth.newPassword}</label>
                <input
                  id="rp-password"
                  name="password"
                  type="password"
                  required
                  dir="ltr"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="field-input"
                />
              </div>
              <div>
                <label htmlFor="rp-confirm" className="field-label">{dict.auth.confirmPassword}</label>
                <input
                  id="rp-confirm"
                  name="confirmPassword"
                  type="password"
                  required
                  dir="ltr"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="field-input"
                />
              </div>
              <p className="text-xs text-navy-600">{dict.auth.pwHint}</p>
              <button type="submit" disabled={busy || !token} className="btn-primary w-full">
                {busy ? dict.common.loading : dict.auth.resetBtn}
              </button>
            </form>
          </>
        )}
        <p className="mt-6 text-center text-xs font-semibold">
          <Link href="/login" className="text-navy-800 underline underline-offset-4">{dict.auth.backLogin}</Link>
        </p>
      </div>
    </AuthShell>
  );
}
