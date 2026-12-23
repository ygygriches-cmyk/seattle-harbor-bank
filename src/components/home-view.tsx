
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Lock,
  CreditCard,
  Smartphone,
  Globe,
  Sparkles,
  HeadphonesIcon,
  Users,
  Briefcase,
  PiggyBank,
  FileText,
  KeyRound,
  ChevronDown,
} from 'lucide-react';

import { PublicShell } from '@/components/public-shell';
import { useApp } from '@/components/app-provider';
import { SandboxExploreButton } from '@/components/sandbox-button';
import { Reveal } from '@/components/reveal';

import {
  HeroPreviewVisual,
  MetricsAndTargetsSection,
  TrustSection,
  FaqSection,
  PublicContactForm,
} from '@/components/marketing';

function accentSplit(text: string): [string, string] {
  const words = text.trim().split(/\s+/);
  if (words.length < 3) return [text, ''];

  const accentCount = words.length >= 5 ? 2 : 1;

  return [
    words.slice(0, -accentCount).join(' '),
    words.slice(-accentCount).join(' '),
  ];
}

function AccentTitle({ text }: { text: string }) {
  const [before, accent] = accentSplit(text);

  return (
    <>
      {before}
      {accent && (
        <>
          {' '}
          <span className="hero-accent">{accent}</span>
        </>
      )}
    </>
  );
}

export default function HomeView() {
  const { dict } = useApp();
  const t = dict.home;

  const [heroShift, setHeroShift] = useState(0);

  useEffect(() => {
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    let raf = 0;

    const onScroll = () => {
      cancelAnimationFrame(raf);

      raf = requestAnimationFrame(() => {
        setHeroShift(Math.min(window.scrollY * 0.12, 110));
      });
    };

    window.addEventListener('scroll', onScroll, {
      passive: true,
    });

    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <PublicShell>
      {/* HERO */}
      <section className="hero-premium-bg relative isolate overflow-hidden pb-24 pt-16 sm:pt-24 lg:pb-32">
        <div
          className="hero-photo-layer"
          style={{ transform: `translateY(${heroShift}px)` }}
          aria-hidden="true"
        />

        <div className="hero-grade" aria-hidden="true" />

        <div
          className="grain-overlay pointer-events-none absolute inset-0 z-[1]"
          aria-hidden="true"
        />

        <div
          className="harbor-grid-overlay pointer-events-none absolute inset-0"
          aria-hidden="true"
        />

        <div
          className="animate-float-slow pointer-events-none absolute -top-24 end-[18%] h-72 w-72 rounded-full bg-gold-400/15 blur-3xl"
          aria-hidden="true"
        />

        <div
          className="pointer-events-none absolute -bottom-32 -start-24 h-80 w-80 rounded-full bg-navy-400/20 blur-3xl"
          aria-hidden="true"
        />

        <svg
          className="pointer-events-none absolute bottom-0 left-0 h-40 w-full text-white/[0.06]"
          viewBox="0 0 1440 160"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0 90 C 240 20, 420 150, 680 80 S 1140 30, 1440 95"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />

          <path
            d="M0 120 C 260 50, 480 180, 760 110 S 1200 60, 1440 125"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
        </svg>

        <div className="container-harbor relative z-10 grid items-center gap-12 lg:grid-cols-[1.15fr_minmax(0,1fr)] lg:gap-16">
          <Reveal>
            <div className="inline-flex items-center gap-2 rounded-full border border-gold-400/35 bg-gold-400/10 px-4 py-1.5 text-xs font-bold tracking-wide text-gold-200 shadow-lg shadow-black/20 backdrop-blur-md">
              <Sparkles
                className="h-3.5 w-3.5"
                aria-hidden="true"
              />
              <span>{t.hero.eyebrow}</span>
            </div>

            <h1 className="mt-6 font-display text-[clamp(2.8rem,6.5vw,5.3rem)] font-bold leading-[1.02] tracking-tight text-white text-balance">
              <AccentTitle text={t.hero.title} />
            </h1>

            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/85 sm:text-xl">
              {t.hero.sub}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/register" className="btn-gold">
                {t.hero.primary}
                <ArrowRight
                  className="h-4 w-4 rtl:rotate-180"
                  aria-hidden="true"
                />
              </Link>

              <Link href="/login" className="btn-dark-outline">
                {t.hero.secondary}
              </Link>

              <SandboxExploreButton variant="darkOutline" />
            </div>

            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-xs font-semibold text-white/80">
              {[t.hero.t1, t.hero.t2, t.hero.t3].map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-2"
                >
                  <CheckCircle2
                    className="h-4 w-4 text-gold-300"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal delay={160} className="relative mt-10 lg:mt-0">
            <HeroPreviewVisual />
          </Reveal>
        </div>

        <div className="relative z-10 mt-14 hidden justify-center sm:flex">
          <a
            href="#platform"
            className="inline-flex flex-col items-center gap-1.5 text-white/60 transition-colors hover:text-gold-300"
          >
            <span className="text-[11px] font-bold uppercase tracking-[0.24em]">
              {t.marquee.label}
            </span>

            <ChevronDown
              className="h-5 w-5 animate-bounce"
              aria-hidden="true"
            />
          </a>
        </div>
      </section>

      {/* PERSONAL & BUSINESS */}
      <section className="py-16 sm:py-24">
        <div className="container-harbor grid items-center gap-12 lg:grid-cols-2">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="panel card-premium h-full p-6">
              <Users className="h-6 w-6 text-gold-600" />

              <h3 className="mt-4 font-display text-lg font-bold text-navy-950">
                {t.personal.title}
              </h3>

              <p className="mt-2 text-xs leading-relaxed text-navy-600">
                {t.personal.sub}
              </p>

              <Link
                href="/personal"
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-navy-900 hover:text-gold-700"
              >
                {t.personal.cta}
                <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
              </Link>
            </div>

            <div className="panel card-premium h-full p-6 sm:mt-8">
              <Briefcase className="h-6 w-6 text-gold-600" />

              <h3 className="mt-4 font-display text-lg font-bold text-navy-950">
                {t.business.title}
              </h3>

              <p className="mt-2 text-xs leading-relaxed text-navy-600">
                {t.business.sub}
              </p>

              <Link
                href="/business"
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-navy-900 hover:text-gold-700"
              >
                {t.business.cta}
                <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
              </Link>
            </div>
          </div>

          <Reveal>
            <span className="badge bg-navy-50 text-navy-700">
              Seattle Harbor Bank
            </span>

            <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-navy-950 sm:text-4xl">
              {t.personal.title}
            </h2>

            <p className="mt-4 text-base leading-relaxed text-navy-700">
              {t.personal.sub}
            </p>

            <ul className="mt-6 space-y-3">
              {[t.personal.p1, t.personal.p2, t.personal.p3]
                .filter(Boolean)
                .map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-3 text-sm font-semibold text-navy-900"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" />
                    <span>{item}</span>
                  </li>
                ))}
            </ul>
          </Reveal>
        </div>
      </section>

      {/* PERSONAL BANKING */}
      <section className="bg-white py-16 sm:py-24">
        <div className="container-harbor">
          <div className="grid gap-12 lg:grid-cols-2">
            <Reveal className="card-premium overflow-hidden rounded-3xl border border-navy-100 bg-[#faf9f6]">
              <div className="group relative h-56 overflow-hidden sm:h-64">
                <Image
                  src="/images/banking-laptop.jpg"
                  alt="Professional woman working on a laptop in a bright modern office"
                  fill
                  sizes="(min-width: 1024px) 50vw, 100vw"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />

                <div className="absolute inset-0 bg-gradient-to-t from-navy-950/30 via-transparent to-transparent" />
              </div>

              <div className="p-7 sm:p-9">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-900 text-gold-300">
                  <LandmarkIcon />
                </div>

                <h2 className="mt-6 font-display text-2xl font-bold text-navy-950 sm:text-3xl">
                  <AccentTitle text={t.personal.title} />
                </h2>

                <p className="mt-3 text-sm leading-relaxed text-navy-700">
                  {t.personal.sub}
                </p>

                <ul className="mt-6 space-y-5">
                  <li className="border-t border-navy-100 pt-4">
                    <p className="text-sm font-bold text-navy-950">{t.personal.f1}</p>
                    <p className="mt-1 text-xs leading-relaxed text-navy-700">{t.personal.b1}</p>
                  </li>

                  <li className="border-t border-navy-100 pt-4">
                    <p className="text-sm font-bold text-navy-950">{t.personal.f2}</p>
                    <p className="mt-1 text-xs leading-relaxed text-navy-700">{t.personal.b2}</p>
                  </li>

                  <li className="border-t border-navy-100 pt-4">
                    <p className="text-sm font-bold text-navy-950">{t.personal.f3}</p>
                    <p className="mt-1 text-xs leading-relaxed text-navy-700">{t.personal.b3}</p>
                  </li>
                </ul>

                <Link href="/personal" className="btn-primary mt-7">
                  {t.personal.cta}
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </Link>
              </div>
            </Reveal>

            <div className="flex flex-col justify-center">
              <h2 className="font-display text-2xl font-bold text-navy-950 sm:text-3xl">
                {t.checking.title}
              </h2>

              <p className="mt-3 text-sm leading-relaxed text-navy-700">
                {t.checking.sub}
              </p>

              <ul className="mt-6 space-y-3">
                {[t.checking.p1, t.checking.p2, t.checking.p3].map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-3 rounded-xl bg-navy-50/60 px-4 py-3 text-sm font-semibold text-navy-900"
                  >
                    <FileText className="h-4 w-4 shrink-0 text-gold-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-10 border-t border-navy-100 pt-8">
                <div className="flex items-center gap-3">
                  <PiggyBank className="h-6 w-6 text-gold-600" />

                  <h3 className="font-display text-xl font-bold text-navy-950">
                    {t.savings.title}
                  </h3>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-navy-700">
                  {t.savings.sub}
                </p>

                <ul className="mt-4 space-y-2">
                  {[t.savings.p1, t.savings.p2, t.savings.p3].map((item) => (
                    <li
                      key={item}
                      className="flex items-center gap-2 text-xs font-semibold text-navy-800"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-gold-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BUSINESS */}
      <section className="py-16 sm:py-24">
        <div className="container-harbor">
          <Reveal className="max-w-3xl">
            <h2 className="font-display text-3xl font-bold tracking-tight text-navy-950 sm:text-4xl">
              <AccentTitle text={t.business.title} />
            </h2>

            <p className="mt-4 text-base leading-relaxed text-navy-700">
              {t.business.sub}
            </p>
          </Reveal>

          <Reveal className="card-premium group relative mt-10 h-64 overflow-hidden rounded-3xl sm:h-80">
            <Image
              src="/images/business-laptop.jpg"
              alt="Business owner working on a laptop in a modern office"
              fill
              sizes="100vw"
              className="object-cover object-[center_45%] transition-transform duration-700 ease-out group-hover:scale-105"
            />

            <div className="absolute inset-0 bg-gradient-to-t from-navy-950/35 via-transparent to-transparent" />
          </Reveal>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              [t.business.f1, t.business.b1, Briefcase],
              [t.business.f2, t.business.b2, ShieldCheck],
              [t.business.f3, t.business.b3, FileText],
            ].map(([title, body, Icon]) => {
              const I = Icon as typeof Briefcase;

              return (
                <div key={title as string} className="panel card-premium h-full p-7">
                  <I className="h-6 w-6 text-gold-600" />

                  <h3 className="mt-4 font-display text-xl font-bold text-navy-950">
                    {title as string}
                  </h3>

                  <p className="mt-2 text-sm leading-relaxed text-navy-700">
                    {body as string}
                  </p>
                </div>
              );
            })}
          </div>

          <Link href="/business" className="btn-outline mt-8">
            {t.business.cta}
            <ArrowRight className="h-4 w-4 rtl:rotate-180" />
          </Link>
        </div>
      </section>

      {/* BENEFITS */}
      <section className="bg-white py-16 sm:py-20">
        <div className="container-harbor">
          <Reveal>
            <h2 className="font-display text-3xl font-bold text-navy-950 sm:text-4xl">
              {t.benefits.title}
            </h2>
          </Reveal>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [t.benefits.t1, t.benefits.b1, Sparkles],
              [t.benefits.t2, t.benefits.b2, Globe],
              [t.benefits.t3, t.benefits.b3, Smartphone],
              [t.benefits.t4, t.benefits.b4, CreditCard],
            ].map(([title, body, Icon]) => {
              const I = Icon as typeof Sparkles;

              return (
                <div key={title as string} className="card-premium h-full rounded-2xl bg-[#faf9f6] p-6">
                  <I className="h-5 w-5 text-gold-600" />

                  <h3 className="mt-4 font-display text-lg font-bold text-navy-950">
                    {title as string}
                  </h3>

                  <p className="mt-2 text-xs leading-relaxed text-navy-700">
                    {body as string}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CARDS */}
      <section className="py-16 sm:py-24">
        <div className="container-harbor grid items-center gap-12 lg:grid-cols-2">
          <Reveal className="card-premium harbor-hero-bg relative overflow-hidden rounded-3xl p-8 text-white shadow-soft sm:p-10">
            <div className="glass-card w-full max-w-sm rounded-3xl p-6">
              <div className="flex items-center justify-between">
                <CreditCard className="h-6 w-6 text-gold-300" />

                <span className="badge bg-amber-400/20 text-amber-100">
                  {dict.common.pending}
                </span>
              </div>

              <p className="mt-8 font-mono text-lg tracking-widest text-white/85">
                •••• •••• •••• ••••
              </p>

              <p className="mt-6 text-[11px] font-bold uppercase tracking-widest text-white/60">
                {dict.pages.personal.f1t}
              </p>
            </div>

            <h3 className="mt-8 font-display text-xl font-bold text-gold-200">
              {t.cards.warnTitle}
            </h3>

            <p className="mt-2 text-sm leading-relaxed text-white/80">
              {t.cards.warnBody}
            </p>
          </Reveal>

          <div>
            <h2 className="font-display text-3xl font-bold text-navy-950 sm:text-4xl">
              {t.cards.title}
            </h2>

            <p className="mt-4 text-base leading-relaxed text-navy-700">
              {t.cards.sub}
            </p>

            <ul className="mt-6 space-y-3">
              {[t.cards.p1, t.cards.p2, t.cards.p3].map((item) => (
                <li key={item} className="flex items-center gap-3 text-sm font-semibold text-navy-900">
                  <CheckCircle2 className="h-4 w-4 text-gold-600" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <Link href="/dashboard/cards" className="btn-primary mt-7">
              {t.cards.cta}
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </Link>
          </div>
        </div>
      </section>

      {/* ONLINE AND INTERNATIONAL */}
      <section className="bg-white py-16 sm:py-24">
        <div className="container-harbor grid gap-8 lg:grid-cols-2">
          <div className="card-premium overflow-hidden rounded-3xl bg-navy-50/50">
            <div className="group relative h-52 overflow-hidden">
              <Image
                src="/images/banking-phone.jpg"
                alt="Person using a smartphone for mobile banking"
                fill
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />

              <div className="absolute inset-0 bg-gradient-to-t from-navy-950/25 via-transparent to-transparent" />
            </div>

            <div className="p-8 sm:p-10">
              <Smartphone className="h-8 w-8 text-navy-800" />

              <h2 className="mt-5 font-display text-2xl font-bold text-navy-950 sm:text-3xl">
                {t.online.title}
              </h2>

              <p className="mt-3 text-sm leading-relaxed text-navy-700">
                {t.online.sub}
              </p>

              <ul className="mt-5 space-y-2 text-xs font-semibold text-navy-800">
                <li>• {t.online.p1}</li>
                <li>• {t.online.p2}</li>
              </ul>

              <div className="mt-6 rounded-2xl bg-white p-5 shadow-card">
                <p className="font-display text-base font-bold text-navy-950">
                  {t.online.mTitle}
                </p>

                <p className="mt-1.5 text-xs leading-relaxed text-navy-600">
                  {t.online.mBody}
                </p>
              </div>
            </div>
          </div>

          <div className="card-premium harbor-hero-bg rounded-3xl p-8 text-white sm:p-10">
            <Globe className="h-8 w-8 text-gold-300" />

            <h2 className="mt-5 font-display text-2xl font-bold text-white sm:text-3xl">
              {t.international.title}
            </h2>

            <p className="mt-3 text-sm leading-relaxed text-white/80">
              {t.international.sub}
            </p>

            <div className="mt-6 grid grid-cols-2 gap-4">
              <div className="glass-card rounded-2xl p-4 text-center">
                <p className="font-display text-3xl font-bold text-gold-300">
                  71
                </p>

                <p className="mt-1 text-[11px] font-semibold text-white/80">
                  {t.international.lLabel}
                </p>
              </div>

              <div className="glass-card rounded-2xl p-4 text-center">
                <p className="font-display text-3xl font-bold text-gold-300">
                  249
                </p>

                <p className="mt-1 text-[11px] font-semibold text-white/80">
                  {t.international.cLabel}
                </p>
              </div>
            </div>

            <ul className="mt-5 space-y-2 text-xs font-medium text-white/85">
              {[t.international.p1, t.international.p2, t.international.p3].map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>

            <p className="mt-4 text-[11px] text-gold-200/80">
              {t.international.note}
            </p>
          </div>
        </div>
      </section>

      {/* HOMEPAGE STATISTICS */}
      <section id="platform" className="bg-navy-950 py-16 text-white sm:py-24">
        <div className="container-harbor">
          <Reveal className="max-w-3xl">
            <span className="badge bg-gold-400/20 text-gold-300">
              Platform overview
            </span>

            <h2 className="mt-5 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Seattle Harbor Bank at a glance
            </h2>

            <p className="mt-4 text-base leading-relaxed text-white/70">
              A snapshot of the platform's stated service goals and operating information.
            </p>
          </Reveal>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                value: '1,000',
                label: 'Active Users',
                note: 'Verified active users on the platform',
                icon: Users,
              },
              {
                value: '365',
                label: 'Operating Days',
                note: 'Available online banking services every day of the year',
                icon: Briefcase,
              },
              {
                value: '500',
                label: 'Awards',
                note: 'Verified awards and industry recognition',
                icon: ShieldCheck,
              },
              {
                value: '200',
                label: 'Global Reach',
                note: 'Countries and regions served worldwide',
                icon: Globe,
              },
            ].map((item) => {
              const Icon = item.icon;

              return (
                <Reveal key={item.label}>
                  <div className="card-premium h-full rounded-2xl border border-white/10 bg-white/[0.05] p-6">
                    <Icon className="h-6 w-6 text-gold-300" />

                    <p className="mt-5 font-display text-4xl font-bold text-gold-300">
                      {item.value}
                    </p>

                    <h3 className="mt-2 text-base font-bold text-white">
                      {item.label}
                    </h3>

                    <p className="mt-2 text-xs leading-relaxed text-white/60">
                      {item.note}
                    </p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECURITY */}
      <section className="bg-white py-16 text-navy-950 sm:py-24">
        <div className="container-harbor">
          <Reveal className="flex max-w-3xl flex-col gap-4">
            <span className="badge self-start bg-gold-400/20 text-gold-700">
              <KeyRound className="h-3 w-3" />
              {t.security.title}
            </span>

            <h2 className="font-display text-3xl font-bold tracking-tight text-navy-950 sm:text-4xl">
              {t.security.title}
            </h2>

            <p className="text-base leading-relaxed text-navy-700">
              {t.security.sub}
            </p>
          </Reveal>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [t.security.t1, t.security.b1],
              [t.security.t2, t.security.b2],
              [t.security.t3, t.security.b3],
              [t.security.t4, t.security.b4],
            ].map(([title, body]) => (
              <div key={title} className="card-premium h-full rounded-2xl border border-navy-100 bg-white p-6">
                <Lock className="h-5 w-5 text-gold-600" />

                <h3 className="mt-4 font-display text-lg font-bold text-navy-950">
                  {title}
                </h3>

                <p className="mt-2 text-xs leading-relaxed text-navy-700">
                  {body}
                </p>
              </div>
            ))}
          </div>

          <p className="mt-8 text-xs font-semibold text-navy-600">
            {t.security.note}
          </p>
        </div>
      </section>

      {/* TRUST */}
      <TrustSection />

      {/* FAQ */}
      <FaqSection />

      {/* SUPPORT */}
      <section className="bg-white py-16">
        <div className="card-premium container-harbor flex flex-col items-start justify-between gap-8 rounded-3xl border border-navy-100 bg-navy-50/50 p-8 sm:p-10 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <HeadphonesIcon className="h-7 w-7 text-gold-600" />

            <h2 className="mt-4 font-display text-3xl font-bold text-navy-950">
              {t.support.title}
            </h2>

            <p className="mt-3 text-sm leading-relaxed text-navy-700">
              {t.support.sub}
            </p>

            <div className="mt-4 flex flex-wrap gap-4 text-xs font-semibold text-navy-700">
              <span>• {t.support.p1}</span>
              <span>• {t.support.p2}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link href="/support" className="btn-primary">
              {t.support.cta}
            </Link>

            <Link href="/register" className="btn-outline">
              {t.support.cta2}
            </Link>
          </div>
        </div>
      </section>

      {/* CONTACT */}
      <section className="py-16 sm:py-24">
        <div className="container-harbor grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="font-display text-3xl font-bold text-navy-950 sm:text-4xl">
              {t.contact.title}
            </h2>

            <p className="mt-4 text-base leading-relaxed text-navy-700">
              {t.contact.sub}
            </p>

            <p className="mt-6 text-xs font-semibold text-gold-800">
              {t.contact.note}
            </p>

            <div className="card-premium mt-8 rounded-2xl border border-navy-100 bg-white p-6">
              <p className="text-xs font-extrabold uppercase tracking-widest text-navy-500">
                {dict.brand.name}
              </p>

              <p className="mt-2 text-xs leading-relaxed text-navy-700">
                {dict.brand.honestNote}
              </p>
            </div>
          </div>

          <PublicContactForm mode="contact" />
        </div>
      </section>
    </PublicShell>
  );
}

function LandmarkIcon() {
  return (
    <svg
      className="h-5 w-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path
        d="M3 21h18M5 21V10m4 11V10m6 11V10m4 11V10M3 10l9-6 9 6H3z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
