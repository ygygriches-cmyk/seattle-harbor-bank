'use client';

import { useEffect, useState } from 'react';
import { Sparkles, Loader2 } from 'lucide-react';
import { useApp } from './app-provider';
import { apiFetch, errorMessage } from '@/lib/client-api';

export function SandboxExploreButton({
  variant = 'gold',
  className = '',
}: {
  variant?: 'gold' | 'outline' | 'darkOutline';
  className?: string;
}) {
  const { dict, locale, country } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Production never shows demo UI: render only when the server says the
  // sandbox simulator is actually available (local dev / e2e only).
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    let active = true;
    apiFetch<{ sandboxAvailable?: boolean }>('/api/public/capabilities')
      .then((res) => {
        if (active && res.sandboxAvailable) setAvailable(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function startSandbox() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await apiFetch('/api/auth/sandbox-session', {
        method: 'POST',
        body: { language: locale, country },
      });
      window.location.assign('/dashboard');
    } catch (err) {
      setError(errorMessage(dict, err));
      setBusy(false);
    }
  }

  const cls =
    variant === 'gold'
      ? 'btn-gold'
      : variant === 'darkOutline'
        ? 'btn-dark-outline'
        : 'btn-outline';

  if (!available) return null;

  return (
    <div className={`inline-flex max-w-full flex-col items-start gap-1.5 ${className}`}>
      <button
        type="button"
        data-testid="sandbox-explore-btn"
        onClick={startSandbox}
        disabled={busy}
        className={cls}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
        <span>{busy ? dict.common.loading : dict.home.hero.sandbox}</span>
      </button>
      {error && (
        <p role="alert" className="max-w-md rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
