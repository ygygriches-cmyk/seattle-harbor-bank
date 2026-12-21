'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Loader2, Lock, ShieldCheck } from 'lucide-react';
import { AuthShell, DevEmailNotice, AlertBanner } from './auth-shell';
import { SandboxExploreButton } from '@/components/sandbox-button';
import { useApp } from '@/components/app-provider';
import { apiFetch, errorMessage, fieldErrorMessage, ApiClientError } from '@/lib/client-api';

function safeNext(raw: string | null): string {
  if (raw && raw.startsWith('/') && !raw.startsWith('//')) return raw;
  return '/dashboard';
}

export default function LoginForm() {
  const { dict } = useApp();
  const searchParams = useSearchParams();
  const nextUrl = safeNext(searchParams.get('next'));

  const [step, setStep] = useState<'credentials' | 'mfa'>('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [devPath, setDevPath] = useState<string | null>(null);
  const [sandboxAvailable, setSandboxAvailable] = useState(false);
  useEffect(() => {
    let active = true;
    apiFetch<{ sandboxAvailable?: boolean }>('/api/public/capabilities')
      .then((res) => {
        if (active && res.sandboxAvailable) setSandboxAvailable(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const [resendEmail, setResendEmail] = useState('');
  const [showResend, setShowResend] = useState(false);
  const [resendOk, setResendOk] = useState(false);

  async function submitCredentials(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setFields({});
    try {
      const res = await apiFetch<{ ok?: boolean; requiresTwoFactor?: boolean; redirectTo?: string }>('/api/auth/login', {
        method: 'POST',
        body: { email, password, next: nextUrl },
      });
      if (res.requiresTwoFactor) {
        setStep('mfa');
        setBusy(false);
        return;
      }
      window.location.assign(res.redirectTo || nextUrl);
    } catch (err) {
      setError(errorMessage(dict, err));
      if (err instanceof ApiClientError) {
        const mapped: Record<string, string> = {};
        for (const [k, v] of Object.entries(err.fieldErrors)) mapped[k] = fieldErrorMessage(dict, v);
        setFields(mapped);
      }
      setBusy(false);
    }
  }

  async function submitMfa(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await apiFetch<{ ok: boolean; redirectTo?: string }>('/api/auth/2fa/verify-login', {
        method: 'POST',
        body: { code: code.trim(), next: nextUrl },
      });
      window.location.assign(res.redirectTo || nextUrl);
    } catch (err) {
      setError(errorMessage(dict, err));
      setBusy(false);
    }
  }

  async function doResend(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setResendOk(false);
    setDevPath(null);
    setError('');
    try {
      const res = await apiFetch<{ ok: boolean; devPath?: string }>('/api/auth/resend-verification', {
        method: 'POST',
        body: { email: resendEmail || email },
      });
      setResendOk(true);
      if (res.devPath) setDevPath(res.devPath);
    } catch (err) {
      setError(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell>
      <div className="panel p-6 sm:p-8" data-testid="login-card">
        {step === 'credentials' ? (
          <>
            <h1 className="font-display text-3xl font-bold text-navy-950">{dict.auth.loginTitle}</h1>
            <p className="mt-2 text-sm leading-relaxed text-navy-600">{dict.auth.loginSub}</p>

            <div className="mt-5 space-y-2.5">
              {searchParams.get('registered') === '1' && <AlertBanner kind="success">{dict.auth.registered}</AlertBanner>}
              {searchParams.get('verified') === '1' && <AlertBanner kind="success">{dict.auth.verified}</AlertBanner>}
              {searchParams.get('reset') === '1' && <AlertBanner kind="success">{dict.auth.resetOk}</AlertBanner>}
            </div>

            {error && (
              <div className="mt-5">
                <AlertBanner kind="error">{error}</AlertBanner>
              </div>
            )}

            <form onSubmit={submitCredentials} className="mt-6 space-y-4" data-testid="login-form">
              <div>
                <label htmlFor="login-email" className="field-label">{dict.common.email}</label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="field-input"
                />
                {fields.email && <p className="mt-1 text-xs font-semibold text-red-600">{fields.email}</p>}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className="field-label">{dict.common.password}</label>
                  <Link href="/forgot-password" className="mb-1.5 text-xs font-semibold text-navy-700 hover:text-navy-950">
                    {dict.auth.forgot}
                  </Link>
                </div>
                <input
                  id="login-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="field-input"
                />
              </div>

              <button type="submit" disabled={busy} className="btn-primary w-full" data-testid="login-submit">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Lock className="h-4 w-4" aria-hidden="true" />}
                {busy ? dict.auth.signingIn : dict.auth.signIn}
              </button>
            </form>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-navy-100 pt-5 text-xs font-semibold text-navy-700">
              <span>
                {dict.auth.newHere}{' '}
                <Link href="/register" className="font-bold text-navy-900 underline underline-offset-4">
                  {dict.auth.createLink}
                </Link>
              </span>
              <button type="button" onClick={() => setShowResend(!showResend)} className="text-navy-700 hover:text-navy-950">
                {dict.auth.resendBtn}
              </button>
            </div>

            {showResend && (
              <form onSubmit={doResend} className="mt-4 rounded-xl bg-navy-50/60 p-4">
                {resendOk && <p className="mb-2 text-xs font-semibold text-emerald-700">{dict.auth.resendOk}</p>}
                <label htmlFor="resend-email" className="field-label">{dict.common.email}</label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="resend-email"
                    type="email"
                    required
                    dir="ltr"
                    value={resendEmail}
                    onChange={(e) => setResendEmail(e.target.value)}
                    placeholder={email || dict.common.email}
                    className="field-input flex-1"
                  />
                  <button type="submit" disabled={busy} className="btn-outline text-xs">{dict.auth.resendBtn}</button>
                </div>
                {devPath && <DevEmailNotice devPath={devPath} />}
              </form>
            )}
          </>
        ) : (
          <>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-900 text-gold-300">
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-5 font-display text-3xl font-bold text-navy-950">{dict.auth.mfaTitle}</h1>
            <p className="mt-2 text-sm leading-relaxed text-navy-600">{dict.auth.mfaSub}</p>
            {error && (
              <div className="mt-5">
                <AlertBanner kind="error">{error}</AlertBanner>
              </div>
            )}
            <form onSubmit={submitMfa} className="mt-6 space-y-4" data-testid="mfa-form">
              <div>
                <label htmlFor="mfa-code" className="field-label">{dict.auth.mfaCode}</label>
                <input
                  id="mfa-code"
                  name="code"
                  required
                  autoComplete="one-time-code"
                  dir="ltr"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="field-input text-center font-mono text-lg tracking-widest"
                />
              </div>
              <button type="submit" disabled={busy} className="btn-primary w-full" data-testid="mfa-submit">
                {busy ? dict.common.loading : dict.auth.mfaBtn}
              </button>
              <button type="button" onClick={() => setStep('credentials')} className="btn-ghost w-full">
                {dict.common.back}
              </button>
            </form>
          </>
        )}
      </div>

      {sandboxAvailable && (
        <div className="mt-6 rounded-2xl border border-gold-200 bg-gold-50/60 p-6">
          <h2 className="font-display text-xl font-bold text-navy-950">{dict.auth.sandboxTitle}</h2>
          <p className="mt-2 text-xs leading-relaxed text-navy-700">{dict.auth.sandboxBody}</p>
          <p className="mt-2 text-[11px] font-semibold text-gold-800">{dict.common.sandboxBadge}</p>
          <SandboxExploreButton variant="gold" className="mt-4" />
        </div>
      )}
    </AuthShell>
  );
}
