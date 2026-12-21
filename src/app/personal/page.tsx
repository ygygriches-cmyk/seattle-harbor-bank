'use client';

import { PublicShell } from '@/components/public-shell';
import { InnerPageHero, InnerFeatureGrid, DisclosureBanner, CtaBand } from '@/components/marketing';
import { useApp } from '@/components/app-provider';
import { COUNTRIES, LOCALES } from '@/lib/countries';

export default function PersonalPage() {
  const { dict } = useApp();
  const p = dict.pages.personal;
  return (
    <PublicShell>
      <InnerPageHero title={p.title} sub={p.sub} />
      <div className="container-harbor py-14">
        <InnerFeatureGrid
          items={[
            { title: p.f1t, body: p.f1 },
            { title: p.f2t, body: p.f2 },
            { title: p.f3t, body: p.f3 },
          ]}
        />
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <div className="panel p-7">
            <p className="font-display text-4xl font-bold text-navy-900">$0.00</p>
            <p className="mt-3 text-sm font-semibold text-navy-800">{p.f1}</p>
            <p className="mt-3 text-xs text-navy-600">{dict.dash.accounts.zeroNote}</p>
          </div>
          <div className="panel p-7">
            <p className="text-xs font-bold uppercase tracking-widest text-gold-700">{dict.home.international.title}</p>
            <p className="mt-3 font-display text-lg font-bold text-navy-950">
              {LOCALES.length} · {dict.home.international.lLabel}
            </p>
            <p className="mt-1 text-xs text-navy-600">
              {COUNTRIES.length} · {dict.home.international.cLabel}
            </p>
          </div>
        </div>
        <div className="mt-10">
          <DisclosureBanner text={p.disclosure} />
        </div>
        <CtaBand ctaLabel={p.cta} to="/register" />
      </div>
    </PublicShell>
  );
}
