'use client';

import { PublicShell } from '@/components/public-shell';
import { InnerPageHero, InnerFeatureGrid, DisclosureBanner, CtaBand } from '@/components/marketing';
import { useApp } from '@/components/app-provider';

export default function BusinessPage() {
  const { dict } = useApp();
  const b = dict.pages.business;
  return (
    <PublicShell>
      <InnerPageHero title={b.title} sub={b.sub} />
      <div className="container-harbor py-14">
        <InnerFeatureGrid
          items={[
            { title: b.f1t, body: b.f1, icon: 'building' },
            { title: b.f2t, body: b.f2, icon: 'layers' },
            { title: b.f3t, body: b.f3, icon: 'shield' },
          ]}
        />
        <div className="mt-10 rounded-3xl bg-navy-50/50 p-8">
          <h2 className="font-display text-2xl font-bold text-navy-950">{dict.home.benefits.t2}</h2>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-navy-700">{dict.home.benefits.b2}</p>
        </div>
        <div className="mt-10">
          <DisclosureBanner text={b.disclosure} />
        </div>
        <CtaBand ctaLabel={b.cta} to="/register" />
      </div>
    </PublicShell>
  );
}
