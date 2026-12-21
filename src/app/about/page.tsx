'use client';

import { PublicShell } from '@/components/public-shell';
import { InnerPageHero, InnerFeatureGrid, DisclosureBanner, CtaBand } from '@/components/marketing';
import { useApp } from '@/components/app-provider';

export default function AboutPage() {
  const { dict } = useApp();
  const a = dict.pages.about;
  return (
    <PublicShell>
      <InnerPageHero title={a.title} sub={a.sub} />
      <div className="container-harbor py-14">
        <InnerFeatureGrid
          items={[
            { title: a.f1t, body: a.f1 },
            { title: a.f2t, body: a.f2 },
            { title: a.f3t, body: a.f3 },
          ]}
        />
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          <div className="panel p-6">
            <h3 className="font-display text-lg font-bold text-navy-950">{dict.home.trust.t1}</h3>
            <p className="mt-2 text-xs leading-relaxed text-navy-700">{dict.home.trust.b1}</p>
          </div>
          <div className="panel p-6">
            <h3 className="font-display text-lg font-bold text-navy-950">{dict.home.trust.t2}</h3>
            <p className="mt-2 text-xs leading-relaxed text-navy-700">{dict.home.trust.b2}</p>
          </div>
          <div className="panel p-6">
            <h3 className="font-display text-lg font-bold text-navy-950">{dict.home.trust.t3}</h3>
            <p className="mt-2 text-xs leading-relaxed text-navy-700">{dict.home.trust.b3}</p>
          </div>
        </div>
        <div className="mt-10 space-y-3" id="disclosures">
          <DisclosureBanner text={a.disclosure} />
          <DisclosureBanner text={dict.footer.disclosure} />
          <DisclosureBanner text={dict.brand.honestNote} />
        </div>
        <CtaBand ctaLabel={a.cta} to="/register" />
      </div>
    </PublicShell>
  );
}
