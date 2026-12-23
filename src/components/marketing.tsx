
'use client';

import { useEffect, useState, type FormEvent, type MouseEvent } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  Layers,
  Scale,
  Lock,
  Webhook,
  ArrowRight,
  CheckCircle2,
  Quote,
  Loader2,
  Send,
  Building2,
  Landmark,
} from 'lucide-react';
import { useApp } from './app-provider';
import { SandboxExploreButton } from './sandbox-button';
import { Reveal } from './reveal';
import {
  apiFetch,
  errorMessage,
  fieldErrorMessage,
  ApiClientError,
} from '@/lib/client-api';
import { COUNTRIES } from '@/lib/countries';

export function HeroPreviewVisual() {
  const { dict } = useApp();
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const bullets = [
    { text: dict.home.intro.p1, icon: Scale },
    { text: dict.home.intro.p2, icon: Lock },
    { text: dict.home.intro.p3, icon: Webhook },
  ];

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.matchMedia('(hover: none)').matches) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;

    setTilt({ x: py * -5, y: px * 7 });
  };

  return (
    <div className="relative w-full" style={{ perspective: '1100px' }}>
      <div
        className="animate-float-slow pointer-events-none absolute -top-10 -start-8 h-44 w-44 rounded-full bg-gold-400/25 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-12 -end-6 h-52 w-52 rounded-full bg-navy-400/30 blur-3xl"
        aria-hidden="true"
      />

      <div
        data-testid="hero-ledger-card"
        onMouseMove={handleMove}
        onMouseLeave={() => setTilt({ x: 0, y: 0 })}
        className="relative rounded-[26px] bg-gradient-to-br from-gold-300/70 via-white/15 to-white/5 p-px shadow-2xl will-change-transform"
        style={{
          transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
          transition: 'transform 250ms ease-out',
        }}
      >
        <div className="glass-card relative overflow-hidden rounded-[25px] p-6 text-white sm:p-8">
          <div
            className="pointer-events-none absolute -top-24 -end-24 h-52 w-52 rounded-full bg-gold-400/20 blur-3xl"
            aria-hidden="true"
          />

          <div className="relative flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold-400/20 text-gold-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]">
                <Landmark className="h-5 w-5" aria-hidden="true" />
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-gold-300">
                  {dict.home.hero.previewLabel}
                </p>
                <p className="text-sm font-semibold text-white/80">
                  {dict.home.hero.previewNote}
                </p>
              </div>
            </div>

            <span className="badge bg-emerald-500/20 text-emerald-200">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              {dict.common.active}
            </span>
          </div>

          <div className="relative mt-7 rounded-2xl border border-white/10 bg-navy-950/55 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
            <div className="flex items-end justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-white/60">
                  {dict.home.personal.f1}
                </p>
                <p className="mt-2 font-display text-5xl font-bold tabular-nums tracking-tight text-white">
                  $0.00
                </p>
              </div>

              <svg
                className="hidden h-12 w-32 shrink-0 sm:block"
                viewBox="0 0 120 40"
                fill="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient
                    id="heroSparkFill"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="40"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop stopColor="#dcb965" stopOpacity="0.35" />
                    <stop offset="1" stopColor="#dcb965" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M0 30 L18 26 L36 28 L54 20 L72 22 L90 12 L108 14 L120 6 L120 40 L0 40 Z"
                  fill="url(#heroSparkFill)"
                />
                <path
                  d="M0 30 L18 26 L36 28 L54 20 L72 22 L90 12 L108 14 L120 6"
                  stroke="#dcb965"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-gold-200/90">
              {dict.home.personal.b1}
            </p>
          </div>

          <ul className="relative mt-6 space-y-3">
            {bullets.map((b) => (
              <li
                key={b.text}
                className="flex items-start gap-3 rounded-xl bg-white/[0.06] px-4 py-3 text-sm font-medium text-white/90"
              >
                <b.icon
                  className="mt-0.5 h-4 w-4 shrink-0 text-gold-300"
                  aria-hidden="true"
                />
                <span>{b.text}</span>
              </li>
            ))}
          </ul>

          <div className="relative mt-6 flex flex-wrap gap-2">
            {[dict.home.hero.t1, dict.home.hero.t2, dict.home.hero.t3].map(
              (tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold text-white/80"
                >
                  {tag}
                </span>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function MetricsAndTargetsSection() {
  const { dict, num } = useApp();

  const [live, setLive] = useState<{
    activeUsers: number;
    runningDays: number;
    awards: number;
    globalPresence: number;
  } | null>(null);

  useEffect(() => {
    let active = true;

    apiFetch<{
      metrics: {
        activeUsers: number;
        runningDays: number;
        awards: number;
        globalPresence: number;
      };
    }>('/api/public/metrics')
      .then((res) => {
        if (active) setLive(res.metrics);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const labels = [
    dict.home.stats.activeUsers,
    dict.home.stats.runningDays,
    dict.home.stats.awards,
    dict.home.stats.globalPresence,
  ];

  const liveValues = live
    ? [
        num(live.activeUsers),
        num(live.runningDays),
        num(live.awards),
        num(live.globalPresence),
      ]
    : null;

  return (
    <section className="py-16 sm:py-20" data-testid="stats-section">
      <div className="container-harbor">
        <div className="max-w-3xl">
          <h2 className="font-display text-3xl font-bold tracking-tight text-navy-950 sm:text-4xl">
            {dict.home.stats.title}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-navy-700">
            {dict.home.stats.sub}
          </p>
        </div>

        <div className="mt-10">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-navy-700">
            <span
              className="h-2 w-2 rounded-full bg-emerald-500"
              aria-hidden="true"
            />
            {dict.home.stats.liveLabel}
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {labels.map((label, i) => (
              <div
                key={label}
                className="panel card-premium p-6"
                data-testid={`live-metric-${i}`}
              >
                <p className="font-display text-3xl font-bold tabular-nums text-navy-900">
                  {liveValues ? liveValues[i] : '—'}
                </p>
                <p className="mt-2 text-sm font-semibold text-navy-700">
                  {label}
                </p>
                <p className="mt-1 text-[11px] font-medium text-emerald-700">
                  {dict.common.verified}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

type PublicTestimonial = {
  id: string;
  authorName: string;
  rating?: number;
  quote?: string;
  locationLabel?: string;
};

export function TrustSection() {
  const { dict } = useApp();

  const [items, setItems] = useState<PublicTestimonial[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    let active = true;

    apiFetch<{ testimonials: PublicTestimonial[] }>(
      '/api/public/testimonials'
    )
      .then((res) => {
        if (active) {
          setItems(res.testimonials || []);
          setActiveIndex(0);
        }
      })
      .catch(() => {
        if (active) setItems([]);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (items.length <= 1) return;

    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % items.length);
    }, 4500);

    return () => window.clearInterval(timer);
  }, [items.length]);

  return (
    <section className="relative overflow-hidden bg-white py-20 sm:py-28">
      <div className="container-harbor">
        <div className="mx-auto max-w-3xl text-center">
          <span className="badge bg-gold-100 text-gold-800">
            CUSTOMER EXPERIENCES
          </span>

          <h2 className="mt-5 text-3xl font-bold tracking-tight text-navy-950">
            {dict.home.trust.title}
          </h2>

          <div className="mx-auto mt-5 h-1 w-16 rounded-full bg-gold-500" />

          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-navy-600">
            {dict.home.trust.sub}
          </p>
        </div>

        {items.length > 0 ? (
          <div className="mx-auto mt-14 max-w-3xl">
            <div className="relative overflow-hidden">
              <div
                className="flex transition-transform duration-700 ease-in-out motion-reduce:transition-none"
                style={{
                  transform: `translateX(-${activeIndex * 100}%)`,
                }}
              >
                {items.map((item) => (
                  <article
                    key={item.id}
                    className="panel card-premium flex min-h-[360px] w-full shrink-0 flex-col justify-center rounded-3xl p-8 sm:min-h-[390px] sm:p-12"
                  >
                    <div className="mb-6 flex justify-center">
                      <Quote
                        className="h-10 w-10 text-gold-500"
                        aria-hidden="true"
                      />
                    </div>

                    <div
                      className="mb-7 flex justify-center gap-1"
                      aria-label={`${item.rating ?? 5} out of 5 stars`}
                    >
                      {Array.from({ length: 5 }, (_, index) => (
                        <span
                          key={index}
                          className={
                            index < Math.max(0, Math.min(5, item.rating ?? 5))
                              ? 'text-2xl text-gold-500'
                              : 'text-2xl text-navy-200'
                          }
                          aria-hidden="true"
                        >
                          ★
                        </span>
                      ))}
                    </div>

                    <blockquote className="text-center text-lg leading-9 text-navy-800 sm:text-xl sm:leading-10">
                      {item.quote}
                    </blockquote>

                    <div className="mt-8 border-t border-navy-100 pt-6 text-center">
                      <p className="text-lg font-bold text-navy-950">
                        {item.authorName}
                      </p>
                      {item.locationLabel && (
                        <p className="mt-2 text-xs text-navy-500">
                          {item.locationLabel}
                        </p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>

            <div
              className="mt-7 flex items-center justify-center gap-2"
              aria-label="Testimonial slides"
            >
              {items.map((item, index) => (
                <span
                  key={item.id}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    index === activeIndex
                      ? 'w-8 bg-gold-500'
                      : 'w-2 bg-navy-200'
                  }`}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto mt-14 max-w-2xl rounded-3xl border border-dashed border-navy-200 p-8 text-center">
            <Quote className="mx-auto h-10 w-10 text-gold-500" />

            <h3 className="mt-5 text-xl font-bold text-navy-950">
              Customer stories
            </h3>

            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-navy-600">
              Customer feedback will appear here once genuine reviews have
              been submitted and approved for publication.
            </p>
          </div>
        )}

        <div className="mt-8 flex items-center justify-center gap-2 text-xs font-semibold text-navy-600">
          <ShieldCheck className="h-4 w-4" />
          Published customer feedback
        </div>
      </div>
    </section>
  );
}

export function FaqSection() {
  const { dict } = useApp();
  const [sandboxAvailable, setSandboxAvailable] = useState(false);

  useEffect(() => {
    let active = true;

    apiFetch<{ sandboxAvailable?: boolean }>('/api/public/capabilities')
      .then((res) => {
        if (active && res.sandboxAvailable) {
          setSandboxAvailable(true);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  // Only use FAQ translation properties that exist in the dictionary.
  const faqs: Array<[string, string]> = [
    [dict.home.faq.q1, dict.home.faq.a1],
    [dict.home.faq.q2, dict.home.faq.a2],
  ];

  return (
    <section className="py-16 sm:py-20">
      <div className="container-harbor grid gap-10 lg:grid-cols-[1fr_1.6fr]">
        <div>
          <h2 className="font-display text-3xl font-bold tracking-tight text-navy-950 sm:text-4xl">
            {dict.home.faq.title}
          </h2>

          <p className="mt-4 text-base leading-relaxed text-navy-700">
            {dict.home.faq.sub}
          </p>

          {sandboxAvailable && (
            <div className="mt-8 rounded-2xl bg-navy-950 p-6 text-white">
              <p className="font-display text-lg font-bold">
                {dict.home.hero.sandbox}
              </p>

              <p className="mt-2 text-xs leading-relaxed text-white/75">
                {dict.common.sandboxBadge}
              </p>

              <SandboxExploreButton
                variant="gold"
                className="mt-5"
              />
            </div>
          )}
        </div>

        <div className="space-y-3">
          {faqs.map(([q, a], i) => (
            <details
              key={q}
              className="group rounded-2xl border border-navy-100 bg-white px-6 py-5 shadow-sm open:border-gold-300 open:shadow-card"
              open={i === 0}
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-navy-950 sm:text-base">
                <span>{q}</span>
                <span
                  className="text-xl font-light leading-none text-gold-600 transition-transform group-open:rotate-45"
                  aria-hidden="true"
                >
                  +
                </span>
              </summary>

              <p className="mt-4 text-sm leading-relaxed text-navy-700">
                {a}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function PublicContactForm({
  mode = 'contact',
}: {
  mode?: 'contact' | 'support';
}) {
  const { dict, country } = useApp();

  const [form, setForm] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
    category: 'GENERAL',
    country: country || 'US',
    website: '',
  });

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [reference, setReference] = useState<string | null>(null);

  const set = (k: keyof typeof form, v: string) => {
    setForm((prev) => ({ ...prev, [k]: v }));
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;

    setBusy(true);
    setError('');
    setFields({});

    try {
      const url =
        mode === 'support' ? '/api/support/public' : '/api/contact';

      const payload =
        mode === 'support'
          ? {
              name: form.name,
              email: form.email,
              subject: form.subject,
              message: form.message,
              category: form.category,
              website: form.website,
            }
          : { ...form };

      const res = await apiFetch<{
        ok: boolean;
        reference?: string;
      }>(url, {
        method: 'POST',
        body: payload,
      });

      setReference(res.reference || 'RECEIVED');
    } catch (err) {
      setError(errorMessage(dict, err));

      if (
        err instanceof ApiClientError &&
        Object.keys(err.fieldErrors).length
      ) {
        const mapped: Record<string, string> = {};

        for (const [k, v] of Object.entries(err.fieldErrors)) {
          mapped[k] = fieldErrorMessage(dict, v);
        }

        setFields(mapped);
      }
    } finally {
      setBusy(false);
    }
  }

  if (reference) {
    return (
      <div
        className="panel p-6 sm:p-8"
        data-testid={
          mode === 'support'
            ? 'support-public-success'
            : 'contact-success'
        }
      >
        <div className="flex items-center gap-3 text-emerald-700">
          <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          <p className="font-display text-xl font-bold text-navy-950">
            {dict.pages.form.sent}
          </p>
        </div>

        <p
          className="mt-4 rounded-xl bg-navy-50 px-4 py-3 font-mono text-base font-bold tracking-wide text-navy-900"
          dir="ltr"
        >
          {reference}
        </p>

        <p className="mt-4 text-xs text-navy-600">
          {dict.home.contact.note}
        </p>
      </div>
    );
  }

  const categories = [
    { value: 'GENERAL', label: dict.pages.form.catGeneral },
    { value: 'PAYMENTS', label: dict.pages.form.catPayments },
    { value: 'CARDS', label: dict.pages.form.catCards },
    { value: 'SECURITY', label: dict.pages.form.catSecurity },
  ];

  return (
    <form
      onSubmit={onSubmit}
      className="panel p-6 sm:p-8"
      data-testid={
        mode === 'support' ? 'public-support-form' : 'contact-form'
      }
    >
      {mode === 'contact' && (
        <div className="mb-6 border-b border-navy-100 pb-4">
          <h3 className="font-display text-xl font-bold text-navy-950">
            {dict.home.contact.title2}
          </h3>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
        >
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${mode}-name`} className="field-label">
            {dict.pages.form.name}
          </label>
          <input
            id={`${mode}-name`}
            name="name"
            required
            minLength={2}
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            className="field-input"
            autoComplete="name"
          />
          {fields.name && (
            <p className="mt-1 text-xs font-semibold text-red-600">
              {fields.name}
            </p>
          )}
        </div>

        <div>
          <label htmlFor={`${mode}-email`} className="field-label">
            {dict.common.email}
          </label>
          <input
            id={`${mode}-email`}
            name="email"
            type="email"
            required
            value={form.email}
            onChange={(e) => set('email', e.target.value)}
            className="field-input"
            autoComplete="email"
            dir="ltr"
          />
          {fields.email && (
            <p className="mt-1 text-xs font-semibold text-red-600">
              {fields.email}
            </p>
          )}
        </div>
      </div>

      {mode === 'support' ? (
        <div className="mt-4">
          <label htmlFor="support-category" className="field-label">
            {dict.pages.form.category}
          </label>
          <select
            id="support-category"
            name="category"
            value={form.category}
            onChange={(e) => set('category', e.target.value)}
            className="field-input"
          >
            {categories.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div className="mt-4">
          <label htmlFor="contact-country" className="field-label">
            {dict.common.country}
          </label>
          <select
            id="contact-country"
            name="country"
            value={form.country}
            onChange={(e) => set('country', e.target.value)}
            className="field-input"
          >
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.flag} {c.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="mt-4">
        <label htmlFor={`${mode}-subject`} className="field-label">
          {dict.pages.form.subject}
        </label>
        <input
          id={`${mode}-subject`}
          name="subject"
          required
          minLength={mode === 'support' ? 4 : 3}
          value={form.subject}
          onChange={(e) => set('subject', e.target.value)}
          className="field-input"
        />
        {fields.subject && (
          <p className="mt-1 text-xs font-semibold text-red-600">
            {fields.subject}
          </p>
        )}
      </div>

      <div className="mt-4">
        <label htmlFor={`${mode}-message`} className="field-label">
          {dict.pages.form.message}
        </label>
        <textarea
          id={`${mode}-message`}
          name="message"
          rows={5}
          required
          minLength={10}
          value={form.message}
          onChange={(e) => set('message', e.target.value)}
          className="field-input resize-y"
        />
        {fields.message && (
          <p className="mt-1 text-xs font-semibold text-red-600">
            {fields.message}
          </p>
        )}
      </div>

      <input
        type="text"
        name="website"
        value={form.website}
        onChange={(e) => set('website', e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="pointer-events-none fixed -left-[9999px] opacity-0"
      />

      {fields.form && (
        <p className="mt-3 text-xs font-semibold text-red-600">
          {fields.form}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="btn-primary mt-6 w-full sm:w-auto"
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Send
            className="h-4 w-4 rtl:-scale-x-100"
            aria-hidden="true"
          />
        )}
        <span>
          {busy ? dict.pages.form.sending : dict.pages.form.send}
        </span>
      </button>
    </form>
  );
}

export function InnerPageHero({
  title,
  sub,
  disclosure,
}: {
  title: string;
  sub: string;
  disclosure?: string;
}) {
  return (
    <section className="harbor-hero-bg relative overflow-hidden py-16 sm:py-24">
      <div
        className="harbor-grid-overlay pointer-events-none absolute inset-0"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -top-32 -end-32 h-96 w-96 rounded-full bg-gold-400/15 blur-3xl"
        aria-hidden="true"
      />

      <Reveal className="container-harbor relative">
        <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-gold-300">
          {disclosure || 'Seattle Harbor'}
        </p>
        <div className="gold-rule mt-5 w-24" aria-hidden="true" />
        <h1 className="mt-5 max-w-3xl font-display text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
          {title}
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/80 sm:text-lg">
          {sub}
        </p>
      </Reveal>
    </section>
  );
}

export function InnerFeatureGrid({
  items,
}: {
  items: Array<{
    title: string;
    body: string;
    icon?: 'landmark' | 'building' | 'shield' | 'layers';
  }>;
}) {
  return (
    <div className="grid gap-6 md:grid-cols-3">
      {items.map((item, idx) => {
        const Icon =
          item.icon === 'building'
            ? Building2
            : item.icon === 'shield'
              ? ShieldCheck
              : item.icon === 'layers'
                ? Layers
                : idx === 1
                  ? Scale
                  : Landmark;

        return (
          <div
            key={item.title}
            className="panel card-premium flex flex-col p-7"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-900 text-gold-300">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-5 font-display text-xl font-bold text-navy-950">
              {item.title}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-navy-700">
              {item.body}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export function DisclosureBanner({ text }: { text: string }) {
  return (
    <div
      className="rounded-2xl border border-gold-200 bg-gold-50 p-5 text-xs font-semibold leading-relaxed text-gold-800"
      role="note"
    >
      {text}
    </div>
  );
}

export function CtaBand({
  ctaLabel,
  to = '/register',
}: {
  ctaLabel: string;
  to?: string;
}) {
  const { dict } = useApp();

  return (
    <div className="harbor-hero-bg mt-14 flex flex-col items-start justify-between gap-6 rounded-3xl p-8 sm:flex-row sm:items-center sm:p-10">
      <div className="max-w-xl">
        <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
          {dict.brand.tagline}
        </h2>
        <p className="mt-2 text-sm text-white/75">
          {dict.pages.business.disclosure}
        </p>
      </div>

      <Link href={to} className="btn-gold shrink-0">
        {ctaLabel}
        <ArrowRight
          className="h-4 w-4 rtl:rotate-180"
          aria-hidden="true"
        />
      </Link>
    </div>
  );
}
