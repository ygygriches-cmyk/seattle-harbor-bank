'use client';

import { PublicShell } from '@/components/public-shell';
import { InnerPageHero, InnerFeatureGrid, DisclosureBanner, PublicContactForm } from '@/components/marketing';
import { useApp } from '@/components/app-provider';

export default function ContactPage() {
  const { dict } = useApp();
  const c = dict.pages.contact;
  return (
    <PublicShell>
      <InnerPageHero title={c.title} sub={c.sub} />
      <div className="container-harbor py-14">
        <InnerFeatureGrid
          items={[
            { title: c.f1t, body: c.f1 },
            { title: c.f2t, body: c.f2 },
            { title: c.f3t, body: c.f3 },
          ]}
        />
        <div className="mt-14 grid gap-10 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <h2 className="font-display text-3xl font-bold text-navy-950">{dict.home.contact.title}</h2>
            <p className="mt-4 text-sm leading-relaxed text-navy-700">{dict.home.contact.sub}</p>
            <p className="mt-6 text-xs font-semibold text-gold-800">{dict.home.contact.note}</p>
            <div className="mt-8">
              <DisclosureBanner text={c.disclosure} />
            </div>
          </div>
          <PublicContactForm mode="contact" />
        </div>
      </div>
    </PublicShell>
  );
}
