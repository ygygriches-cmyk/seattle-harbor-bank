'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { Menu, X, ArrowRight } from 'lucide-react';
import { BrandLogo } from './logo';
import { LanguageCountryPickers } from './language-country';
import { useApp } from './app-provider';

export function SiteHeader() {
  const { dict } = useApp();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        setProgress(max > 0 ? Math.min(1, window.scrollY / max) : 0);
        setScrolled(window.scrollY > 8);
        ticking = false;
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const items = [
    { href: '/', label: dict.nav.home },
    { href: '/personal', label: dict.nav.personal },
    { href: '/business', label: dict.nav.business },
    { href: '/about', label: dict.nav.about },
    { href: '/security', label: dict.nav.security },
    { href: '/support', label: dict.nav.support },
    { href: '/contact', label: dict.nav.contact },
  ];

  return (
    <>
    <header
      className={`sticky top-0 z-40 border-b border-navy-100 bg-white/90 backdrop-blur-xl transition-shadow duration-300 ${
        scrolled ? 'shadow-[0_12px_36px_-18px_rgba(6,22,44,0.35)]' : ''
      }`}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-navy-900 focus:px-4 focus:py-2 focus:text-white"
      >
        {dict.nav.skipToContent}
      </a>
      <div className="container-harbor flex h-[76px] items-center justify-between gap-4">
        <BrandLogo />

        <nav aria-label={dict.common.type} className="hidden items-center gap-1 lg:flex">
          {items.slice(1).map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                  active ? 'bg-navy-50 text-navy-900' : 'text-navy-700 hover:bg-navy-50 hover:text-navy-950'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden shrink-0 items-center gap-2 lg:flex">
          <LanguageCountryPickers compact />
          <Link href="/login" className="btn-ghost !px-3 !py-2.5 text-xs">
            {dict.nav.signIn}
          </Link>
          <Link href="/register" className="btn-primary !px-3.5 !py-2.5 text-xs">
            {dict.nav.createAccount}
            <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
          </Link>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <div className="hidden sm:block">
            <LanguageCountryPickers compact dark={false} />
          </div>
          <button
            type="button"
            data-testid="mobile-menu-btn"
            aria-expanded={open}
            aria-controls="mobile-navigation"
            aria-label={dict.nav.openMenu}
            onClick={() => setOpen(!open)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-navy-200 bg-white text-navy-900 hover:bg-navy-50"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      <div
        className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-gradient-to-r from-gold-300 via-gold-500 to-gold-300"
        style={{ transform: `scaleX(${progress})` }}
        aria-hidden="true"
      />
    </header>
      {open && (
        <div className="fixed inset-0 top-[76px] z-50 overflow-y-auto bg-navy-950/40 lg:hidden" onClick={() => setOpen(false)}>
          <nav
            id="mobile-navigation"
            data-testid="mobile-nav"
            aria-label={dict.nav.openMenu}
            className="border-b border-navy-100 bg-white p-4 shadow-soft"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="grid gap-1">
              {items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-xl px-4 py-3 text-sm font-semibold ${
                    pathname === item.href ? 'bg-navy-900 text-white' : 'text-navy-800 hover:bg-navy-50'
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </div>
            <div className="mt-4 border-t border-navy-100 pt-4">
              <LanguageCountryPickers />
            </div>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-navy-100 pt-4">
              <Link href="/login" className="btn-outline flex-1">
                {dict.nav.signIn}
              </Link>
              <Link href="/register" className="btn-primary flex-1">
                {dict.nav.createAccount}
              </Link>
            </div>
          </nav>
        </div>
      )}
    </>
  );
}
