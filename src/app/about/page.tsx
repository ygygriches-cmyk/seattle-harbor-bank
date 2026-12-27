'use client';

import { PublicShell } from '@/components/public-shell';
import { InnerPageHero, InnerFeatureGrid, DisclosureBanner, CtaBand } from '@/components/marketing';
import { useApp } from '@/components/app-provider';

export default function AboutPage() {
  const { dict } = useApp();
  const a = (dict as { pages?: { about?: Record<string, string> } }).pages?.about ?? {
    title: 'About Seattle Harbor Bank',
    sub: 'A modern banking experience built around clarity, control and transparency.',
    f1t: 'Transparency by Design',
    f1: 'Financial records are based on recorded account activity.',
    f2t: 'Carefully Structured Security',
    f2: 'Authentication and access controls help protect account information.',
    f3t: 'Built for Global Accessibility',
    f3: 'Explore supported languages and regional preferences.',
    cta: 'Explore the Platform',
    disclosure:
      'Regulatory and deposit insurance representations must correspond to official institutional records.',
  };

  const trust = (dict as { home?: { trust?: Record<string, string> } }).home?.trust ?? {
    t1: 'Authentic Customer Feedback',
    b1: 'Customer feedback is presented honestly.',
    t2: 'Accurate Financial Records',
    b2: 'Balances are calculated from recorded account activity.',
    t3: 'Honest Achievements',
    b3: 'Awards, partnerships and operational milestones are verified with supporting evidence.',
  };

  const footerDisclosure =
    (dict as { footer?: { disclosure?: string } }).footer?.disclosure ??
    'Regulatory status, charter authorization and FDIC deposit insurance coverage are confirmed through official records.';
  const honestNote =
    (dict as { brand?: { honestNote?: string } }).brand?.honestNote ??
    'Banking services and deposit protection are subject to applicable regulatory authorization and coverage.';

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
            <h3 className="font-display text-lg font-bold text-navy-950">{trust.t1}</h3>
            <p className="mt-2 text-xs leading-relaxed text-navy-700">{trust.b1}</p>
          </div>
          <div className="panel p-6">
            <h3 className="font-display text-lg font-bold text-navy-950">{trust.t2}</h3>
            <p className="mt-2 text-xs leading-relaxed text-navy-700">{trust.b2}</p>
          </div>
          <div className="panel p-6">
            <h3 className="font-display text-lg font-bold text-navy-950">{trust.t3}</h3>
            <p className="mt-2 text-xs leading-relaxed text-navy-700">{trust.b3}</p>
          </div>
        </div>
        <div className="mt-10 space-y-3" id="disclosures">
          <DisclosureBanner text={a.disclosure} />
          <DisclosureBanner text={footerDisclosure} />
          <DisclosureBanner text={honestNote} />
        </div>
        <CtaBand ctaLabel={a.cta} to="/register" />
      </div>
    </PublicShell>
  );
}
