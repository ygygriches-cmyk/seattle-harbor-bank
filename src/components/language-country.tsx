'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Globe, Check, ChevronDown, Search } from 'lucide-react';
import { LOCALES, type LocaleCode } from '@/i18n';
import { COUNTRIES } from '@/lib/countries';
import { useApp } from './app-provider';

export function LanguageCountryPickers({ compact = false, dark = false }: { compact?: boolean; dark?: boolean }) {
  const { dict, locale, country, setLocale, setCountry, countryName } = useApp();
  const [openMenu, setOpenMenu] = useState<'lang' | 'country' | null>(null);
  const [langQuery, setLangQuery] = useState('');
  const [countryQuery, setCountryQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const [placement, setPlacement] = useState<{ align: 'start' | 'end'; up: boolean }>({ align: 'end', up: false });

  // Keep the dropdown fully inside the viewport: flip horizontally when the
  // trigger is near an edge, and open upward when there is no room below.
  const placeMenu = (el: HTMLElement, menuWidth: number) => {
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const endLeft = rect.right - menuWidth;
    const startRight = rect.left + menuWidth;
    const align: 'start' | 'end' =
      endLeft >= 8 ? 'end' : startRight <= vw - 8 ? 'start' : rect.left > vw / 2 ? 'end' : 'start';
    const up = vh - rect.bottom < 400 && rect.top > 400;
    setPlacement({ align, up });
  };
  const menuPos = `absolute z-50 ${placement.align === 'end' ? 'end-0' : 'start-0'} ${
    placement.up ? 'bottom-full mb-2' : 'top-full mt-2'
  }`;

  useEffect(() => {
    if (!openMenu) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpenMenu(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [openMenu]);

  const currentLocale = LOCALES.find((l) => l.code === locale) || LOCALES[0];
  const currentCountry = COUNTRIES.find((c) => c.code === country) || COUNTRIES[0];

  const filteredLocales = useMemo(() => {
    const q = langQuery.trim().toLowerCase();
    return LOCALES.filter((l) => !q || l.nativeName.toLowerCase().includes(q) || l.name.toLowerCase().includes(q) || l.code.includes(q));
  }, [langQuery]);

  const filteredCountries = useMemo(() => {
    const q = countryQuery.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter((c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q) || countryName(c.code).toLowerCase().includes(q)).slice(0, 120);
  }, [countryQuery, countryName]);

  const btnBase = dark
    ? 'border-white/20 bg-white/10 text-white hover:bg-white/20'
    : 'border-navy-200 bg-white text-navy-900 hover:border-navy-300 hover:bg-navy-50';

  return (
    <div ref={rootRef} className={`flex items-center gap-2 ${compact ? 'flex-nowrap' : 'flex-wrap'}`} dir="ltr">
      {/* Language selector */}
      <div className="relative">
        <button
          type="button"
          data-testid="language-trigger"
          aria-haspopup="listbox"
          aria-expanded={openMenu === 'lang'}
          aria-label={dict.common.language}
          onClick={(e) => {
            placeMenu(e.currentTarget, 256);
            setLangQuery('');
            setOpenMenu(openMenu === 'lang' ? null : 'lang');
          }}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold transition-colors ${btnBase}`}
        >
          <Globe className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
          <span className="font-extrabold">{currentLocale.code.toUpperCase()}</span>
          {!compact && <span className="hidden max-w-[96px] truncate xl:inline">{currentLocale.nativeName}</span>}
          <ChevronDown className="h-3 w-3 opacity-70" aria-hidden="true" />
        </button>

        {openMenu === 'lang' && (
          <div className={`${menuPos} w-64 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-navy-100 bg-white text-navy-950 shadow-soft`}>
            <div className="border-b border-navy-50 p-2.5">
              <div className="flex items-center gap-2 rounded-lg bg-navy-50 px-2.5 py-1.5">
                <Search className="h-3.5 w-3.5 text-navy-500" aria-hidden="true" />
                <input
                  type="text"
                  autoFocus
                  data-testid="language-search"
                  value={langQuery}
                  onChange={(e) => setLangQuery(e.target.value)}
                  placeholder={dict.nav.languageSearch}
                  aria-label={dict.nav.languageSearch}
                  className="w-full bg-transparent text-xs text-navy-900 outline-none placeholder:text-navy-400"
                />
              </div>
            </div>
            <ul role="listbox" aria-label={dict.common.language} className="max-h-64 overflow-y-auto p-1.5">
              {filteredLocales.map((l) => (
                <li key={l.code}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={locale === l.code}
                    data-locale={l.code}
                    onClick={async () => {
                      setOpenMenu(null);
                      await setLocale(l.code as LocaleCode);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors ${
                      locale === l.code ? 'bg-navy-900 text-white' : 'text-navy-800 hover:bg-navy-50'
                    }`}
                  >
                    <span>
                      {l.nativeName} <span className={locale === l.code ? 'text-white/70' : 'text-navy-400'}>· {l.name}</span>
                    </span>
                    {locale === l.code && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Country selector */}
      <div className="relative">
        <button
          type="button"
          data-testid="country-trigger"
          aria-haspopup="listbox"
          aria-expanded={openMenu === 'country'}
          aria-label={dict.common.country}
          onClick={(e) => {
            placeMenu(e.currentTarget, 288);
            setCountryQuery('');
            setOpenMenu(openMenu === 'country' ? null : 'country');
          }}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold transition-colors ${btnBase}`}
        >
          <span className="text-sm leading-none" aria-hidden="true">{currentCountry.flag}</span>
          <span>{country}</span>
          <ChevronDown className="h-3 w-3 opacity-70" aria-hidden="true" />
        </button>

        {openMenu === 'country' && (
          <div className={`${menuPos} w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-navy-100 bg-white text-navy-950 shadow-soft`}>
            <div className="border-b border-navy-50 p-2.5">
              <div className="flex items-center gap-2 rounded-lg bg-navy-50 px-2.5 py-1.5">
                <Search className="h-3.5 w-3.5 text-navy-500" aria-hidden="true" />
                <input
                  type="text"
                  autoFocus
                  data-testid="country-search"
                  value={countryQuery}
                  onChange={(e) => setCountryQuery(e.target.value)}
                  placeholder={dict.nav.countrySearch}
                  aria-label={dict.nav.countrySearch}
                  className="w-full bg-transparent text-xs text-navy-900 outline-none placeholder:text-navy-400"
                />
              </div>
            </div>
            <ul role="listbox" aria-label={dict.common.country} className="max-h-64 overflow-y-auto p-1.5">
              {filteredCountries.map((c) => (
                <li key={c.code}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={country === c.code}
                    data-country={c.code}
                    onClick={async () => {
                      setOpenMenu(null);
                      await setCountry(c.code);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors ${
                      country === c.code ? 'bg-navy-900 text-white' : 'text-navy-800 hover:bg-navy-50'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span aria-hidden="true">{c.flag}</span>
                      <span className="truncate">{c.name}</span>
                    </span>
                    <span className={`ms-2 text-[10px] ${country === c.code ? 'text-gold-200' : 'text-navy-400'}`}>{c.code}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
