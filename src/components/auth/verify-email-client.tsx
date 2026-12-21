'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { AuthShell, AlertBanner, DevEmailNotice } from '@/components/auth/auth-shell';
import { useApp } from '@/components/app-provider';
import { apiFetch, errorMessage } from '@/lib/client-api';

export function VerifyEmailClient() {
  const { dict } = useApp();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const [status, setStatus] = useState<'checking' | 'ok' | 'fail'>('checking');
  const ranRef = useRef(false);

  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [resendMsg, setResendMsg] = useState('');
  const [devPath, setDevPath] = useState<string | undefined>();

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;
    if (!token) {
      setStatus('fail');
      return;
    }
    apiFetch<{ ok: boolean }>('/api/auth/verify-email', {
      method: 'POST',
      body: { token },
    })
      .then(() => setStatus('ok'))
      .catch(() => setStatus('fail'));
  }, [token]);

  async function resend(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setResendMsg('');
    setDevPath(undefined);
    try {
      const res = await apiFetch<{ devPath?: string }>('/api/auth/resend-verification', {
        method: 'POST',
        body: { email },
      });
      setResendMsg(dict.auth.resendOk);
      if (res.devPath) setDevPath(res.devPath);
    } catch (err) {
      setResendMsg(errorMessage(dict, err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell>
      <div className="panel p-6 sm:p-8" data-testid="verify-email-card">
        <h1 className="font-display text-3xl font-bold text-navy-950">{dict.auth.verifyTitle}</h1>

        <div className="mt-6" data-testid={`verify-status-${status}`}>
          {status === 'checking' && (
            <div className="flex items-center gap-3 text-sm font-semibold text-navy-700">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              <span>{dict.auth.verifyChecking}</span>
            </div>
          )}
          {status === 'ok' && (
            <div className="space-y-5">
              <div className="flex items-start gap-3 rounded-2xl bg-emerald-50 p-5 text-emerald-800">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <p className="text-sm font-semibold">{dict.auth.verifyOk}</p>
              </div>
              <Link href="/login?verified=1" className="btn-primary w-full">{dict.auth.loginLink}</Link>
            </div>
          )}
          {status === 'fail' && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-2xl bg-red-50 p-5 text-red-700">
                <XCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <p className="text-sm font-semibold">{dict.auth.verifyFail}</p>
              </div>
            </div>
          )}
        </div>

        {status === 'fail' && (
          <form onSubmit={resend} className="mt-6 space-y-3 border-t border-navy-100 pt-5">
            {resendMsg && <AlertBanner kind="info">{resendMsg}</AlertBanner>}
            {devPath && <DevEmailNotice devPath={devPath} />}
            <label htmlFor="ve-email" className="field-label">{dict.common.email}</label>
            <input
              id="ve-email"
              type="email"
              required
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="field-input"
            />
            <button type="submit" disabled={busy} className="btn-outline w-full text-xs">
              {busy ? dict.common.loading : dict.auth.resendBtn}
            </button>
          </form>
        )}
      </div>
    </AuthShell>
  );
}
