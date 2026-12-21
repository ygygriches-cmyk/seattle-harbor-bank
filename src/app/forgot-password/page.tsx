'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AuthShell, DevEmailNotice, AlertBanner } from '@/components/auth/auth-shell';
import { useApp } from '@/components/app-provider';
import { apiFetch, errorMessage } from '@/lib/client-api';

export default function ForgotPasswordPage() {
  const { dict } = useApp();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [devPath, setDevPath] = useState<string | undefined>();
  const [error, setError] = useState('');

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await apiFetch<{ ok: boolean; devPath?: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: { email },
      });
      setDone(true);
      setDevPath(res.devPath);
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell>
      <div className="panel p-6 sm:p-8">
        <h1 className="font-display text-3xl font-bold text-navy-950">{dict.auth.forgotTitle}</h1>
        <p className="mt-2 text-sm leading-relaxed text-navy-600">{dict.auth.forgotSub}</p>
        {error && <div className="mt-5"><AlertBanner kind="error">{error}</AlertBanner></div>}
        {done && <div className="mt-5"><AlertBanner kind="success">{dict.auth.forgotOk}</AlertBanner></div>}
        {devPath && <DevEmailNotice devPath={devPath} />}
        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="fp-email" className="field-label">{dict.common.email}</label>
            <input
              id="fp-email"
              name="email"
              type="email"
              required
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="field-input"
            />
          </div>
          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy ? dict.common.loading : dict.auth.forgotBtn}
          </button>
        </form>
        <p className="mt-6 text-center text-xs font-semibold">
          <Link href="/login" className="text-navy-800 underline underline-offset-4">{dict.auth.backLogin}</Link>
        </p>
      </div>
    </AuthShell>
  );
}
