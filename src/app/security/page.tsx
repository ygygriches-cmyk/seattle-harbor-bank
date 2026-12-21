'use client';

import { PublicShell } from '@/components/public-shell';
import { InnerPageHero, InnerFeatureGrid, DisclosureBanner, CtaBand } from '@/components/marketing';
import { useApp } from '@/components/app-provider';

export default function SecurityPage() {
  const { dict } = useApp();
  const s = dict.pages.security;
  return (
    <PublicShell>
      <InnerPageHero title={s.title} sub={s.sub} />
      <div className="container-harbor py-14">
        <InnerFeatureGrid
          items={[
            { title: s.f1t, body: s.f1, icon: 'shield' },
            { title: s.f2t, body: s.f2, icon: 'layers' },
            { title: s.f3t, body: s.f3, icon: 'shield' },
          ]}
        />
        <div className="mt-12 grid gap-5 sm:grid-cols-2">
          {[
            [dict.home.security.t1, dict.home.security.b1],
            [dict.home.security.t2, dict.home.security.b2],
            [dict.home.security.t3, dict.home.security.b3],
            [dict.home.security.t4, dict.home.security.b4],
          ].map(([title, body]) => (
            <div key={title} className="rounded-2xl border border-navy-100 bg-white p-6">
              <h2 className="font-display text-lg font-bold text-navy-950">{title}</h2>
              <p className="mt-2 text-xs leading-relaxed text-navy-700">{body}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-xs font-semibold text-navy-600">{dict.home.security.note}</p>
        <div className="mt-8">
          <DisclosureBanner text={s.disclosure} />
        </div>
        <CtaBand ctaLabel={s.cta} to="/login" />
      </div>
    </PublicShell>
  );
}
