'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { ShieldCheck, Lock, Scale } from 'lucide-react';
import { BrandLogo } from '@/components/logo';
import { LanguageCountryPickers } from '@/components/language-country';
import { useApp } from '@/components/app-provider';

export function AuthShell({ children }: { children: ReactNode }) {
  const { dict } = useApp();
  return (
    <div className="min-h-screen bg-[#faf9f6] lg:grid lg:grid-cols-[440px_minmax(0,1fr)] xl:grid-cols-[500px_minmax(0,1fr)]">
      <aside className="harbor-hero-bg relative hidden flex-col justify-between p-10 lg:flex">
        <div className="harbor-grid-overlay pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="relative">
          <BrandLogo dark />
          <h2 className="mt-14 font-display text-3xl font-bold leading-tight text-white">{dict.home.hero.title}</h2>
          <p className="mt-4 text-sm leading-relaxed text-white/75">{dict.brand.tagline}</p>

          <ul className="mt-10 space-y-4 text-sm text-white/85">
            {[
              { icon: Scale, text: dict.home.hero.t1 },
              { icon: Lock, text: dict.home.security.b2 },
              { icon: ShieldCheck, text: dict.home.security.t1 },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 rounded-2xl bg-white/[0.06] p-4">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-gold-300" aria-hidden="true" />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative mt-12 text-[11px] leading-relaxed text-white/60">{dict.footer.disclosure}</p>
      </aside>

      <div className="flex min-h-screen flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-100 bg-white px-4 py-3 sm:px-8">
          <div className="flex items-center gap-4">
            <BrandLogo />
            <Link href="/" className="hidden text-xs font-semibold text-navy-600 hover:text-navy-900 sm:inline">
              ← {dict.nav.home}
            </Link>
          </div>
          <LanguageCountryPickers compact />
        </header>
        <main className="flex flex-1 items-start justify-center px-4 py-10 sm:px-8 sm:py-14">
          <div className="w-full max-w-xl">{children}</div>
        </main>
      </div>
    </div>
  );
}

export function DevEmailNotice({ devPath, linkLabel }: { devPath: string; linkLabel?: string }) {
  const { dict } = useApp();
  return (
    <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4" data-testid="dev-email-notice">
      <p className="text-xs font-extrabold uppercase tracking-wider text-amber-900">{dict.auth.devEmailTitle}</p>
      <p className="mt-2 text-xs leading-relaxed text-amber-900/80">{dict.auth.devEmailNotice}</p>
      <a href={devPath} data-testid="dev-email-link" className="btn-primary mt-4 w-full text-xs">
        {linkLabel || dict.auth.devEmailLink}
      </a>
    </div>
  );
}

export function AlertBanner({ kind, children }: { kind: 'success' | 'error' | 'info'; children: ReactNode }) {
  const styles =
    kind === 'success'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : kind === 'error'
        ? 'border-red-200 bg-red-50 text-red-700'
        : 'border-navy-200 bg-navy-50 text-navy-800';
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm font-semibold leading-relaxed ${styles}`}>
      {children}
    </div>
  );
}
