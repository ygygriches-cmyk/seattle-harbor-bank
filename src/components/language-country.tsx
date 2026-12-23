


'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Globe, Check, ChevronDown, Search } from 'lucide-react';
import { LOCALES, type LocaleCode } from '@/i18n';
import { useApp } from './app-provider';

export function LanguageCountryPickers({
  compact = false,
  dark = false,
}: {
  compact?: boolean;
  dark?: boolean;
}) {
  const { dict, locale, setLocale } = useApp();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const onDown = (e: MouseEvent) => {
      if (
        rootRef.current &&
        !rootRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const currentLocale =
    LOCALES.find((l) => l.code === locale) || LOCALES[0];

  const filteredLocales = useMemo(() => {
    const q = query.trim().toLowerCase();

    return LOCALES.filter(
      (l) =>
        !q ||
        l.nativeName.toLowerCase().includes(q) ||
        l.name.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    );
  }, [query]);

  const btnBase = dark
    ? 'border-white/20 bg-white/10 text-white hover:bg-white/20'
    : 'border-navy-200 bg-white text-navy-900 hover:border-navy-300 hover:bg-navy-50';

  return (
    <div
      ref={rootRef}
      className="relative flex items-center"
      dir="ltr"
    >
      <button
        type="button"
        data-testid="language-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={dict.common.language}
        onClick={() => {
          setQuery('');
          setOpen(!open);
        }}
        className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold transition-colors ${btnBase}`}
      >
        <Globe
          className="h-3.5 w-3.5 shrink-0 opacity-80"
          aria-hidden="true"
        />

        <span className="font-extrabold">
          {currentLocale.code.toUpperCase()}
        </span>

        {!compact && (
          <span className="hidden max-w-[96px] truncate xl:inline">
            {currentLocale.nativeName}
          </span>
        )}

        <ChevronDown
          className="h-3 w-3 opacity-70"
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="absolute end-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-navy-100 bg-white text-navy-950 shadow-soft">
          <div className="border-b border-navy-50 p-2.5">
            <div className="flex items-center gap-2 rounded-lg bg-navy-50 px-2.5 py-1.5">
              <Search className="h-3.5 w-3.5 shrink-0 text-navy-500" />

              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={dict.nav.languageSearch}
                aria-label={dict.nav.languageSearch}
                style={{ fontSize: '16px' }}
                className="w-full min-w-0 bg-transparent text-base text-navy-900 outline-none placeholder:text-navy-400"
              />
            </div>
          </div>

          <ul
            role="listbox"
            aria-label={dict.common.language}
            className="max-h-72 overflow-y-auto p-1.5"
          >
            {filteredLocales.length === 0 && (
              <li className="px-3 py-4 text-center text-sm text-navy-500">
                No languages found.
              </li>
            )}

            {filteredLocales.map((l) => (
              <li key={l.code}>
                <button
                  type="button"
                  role="option"
                  aria-selected={locale === l.code}
                  onClick={async () => {
                    setOpen(false);
                    setQuery('');
                    await setLocale(l.code as LocaleCode);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-sm font-semibold ${
                    locale === l.code
                      ? 'bg-navy-900 text-white'
                      : 'text-navy-800 hover:bg-navy-50'
                  }`}
                >
                  <span>
                    {l.nativeName}
                    <span
                      className={
                        locale === l.code
                          ? 'text-white/70'
                          : 'text-navy-400'
                      }
                    >
                      {' '}· {l.name}
                    </span>
                  </span>

                  {locale === l.code && (
                    <Check className="h-4 w-4 shrink-0" />
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
