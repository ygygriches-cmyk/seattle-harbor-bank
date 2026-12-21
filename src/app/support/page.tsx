'use client';

import Link from 'next/link';
import { PublicShell } from '@/components/public-shell';
import { InnerPageHero, InnerFeatureGrid, DisclosureBanner, PublicContactForm } from '@/components/marketing';
import { useApp } from '@/components/app-provider';

export default function SupportPage() {
  const { dict } = useApp();
  const s = dict.pages.support;
  return (
    <PublicShell>
      <InnerPageHero title={s.title} sub={s.sub} />
      <div className="container-harbor py-14">
        <InnerFeatureGrid
          items={[
            { title: s.f1t, body: s.f1 },
            { title: s.f2t, body: s.f2 },
            { title: s.f3t, body: s.f3 },
          ]}
        />
        <div className="mt-14 grid gap-10 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <h2 className="font-display text-3xl font-bold text-navy-950">{dict.home.support.title}</h2>
            <p className="mt-4 text-sm leading-relaxed text-navy-700">{dict.home.support.sub}</p>
            <Link href="/dashboard/support" className="btn-primary mt-6">
              {s.cta}
            </Link>
            <div className="mt-8">
              <DisclosureBanner text={s.disclosure} />
            </div>
          </div>
          <PublicContactForm mode="support" />
        </div>
      </div>
    </PublicShell>
  );
}
