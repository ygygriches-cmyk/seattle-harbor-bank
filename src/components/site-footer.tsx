'use client';

import Link from 'next/link';
import { BrandLogo } from './logo';
import { LanguageCountryPickers } from './language-country';
import { useApp } from './app-provider';

export function SiteFooter() {
  const { dict } = useApp();

  const products = [
    { href: '/personal', label: dict.nav.personal },
    { href: '/business', label: dict.nav.business },
    { href: '/security', label: dict.nav.security },
    { href: '/dashboard', label: dict.footer.openDashboard },
  ];
  const company = [
    { href: '/about', label: dict.nav.about },
    { href: '/support', label: dict.nav.support },
    { href: '/contact', label: dict.nav.contact },
  ];
  const legal = [
    { href: '/about', label: dict.footer.legal },
    { href: '/security', label: dict.nav.security },
  ];

  return (
    <footer className="harbor-hero-bg relative mt-20 overflow-hidden border-t border-white/10">
      <div className="h-px bg-gradient-to-r from-transparent via-gold-400/80 to-transparent" aria-hidden="true" />
      <div className="pointer-events-none absolute -top-32 end-[12%] h-72 w-72 rounded-full bg-gold-400/10 blur-3xl" aria-hidden="true" />
      <div className="container-harbor py-14">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_2fr]">
          <div className="max-w-md">
            <BrandLogo dark />
            <p className="mt-4 text-sm leading-relaxed text-white/70">{dict.footer.tagline}</p>
            <div className="mt-5">
              <LanguageCountryPickers compact dark />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold-300">{dict.footer.colProducts}</h3>
              <ul className="mt-4 space-y-2.5">
                {products.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-sm text-white/75 transition-colors hover:text-white">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold-300">{dict.footer.colCompany}</h3>
              <ul className="mt-4 space-y-2.5">
                {company.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-sm text-white/75 transition-colors hover:text-white">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <h3 className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold-300">{dict.footer.colLegal}</h3>
              <ul className="mt-4 space-y-2.5">
                {legal.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-sm text-white/75 transition-colors hover:text-white">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 rounded-2xl border border-gold-400/25 bg-white/[0.04] p-4">
          <p className="text-xs leading-relaxed text-white/80">{dict.footer.disclosure}</p>
          <p className="mt-1 text-xs font-semibold text-gold-300">{dict.brand.honestNote}</p>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-white/60">
          <p>© {new Date().getFullYear()} {dict.brand.name}. {dict.footer.rights}</p>
          <p>{dict.home.contact.note}</p>
        </div>
      </div>
    </footer>
  );
}
