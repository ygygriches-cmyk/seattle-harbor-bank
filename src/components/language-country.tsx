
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
  const [openMenu, setOpenMenu] = useState(false);
  const [langQuery, setLangQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);

  const [placement, setPlacement] = useState<{
    align: 'start' | 'end';
    up: boolean;
  }>({ align: 'end', up: false });

  const placeMenu = (el: HTMLElement, menuWidth: number) => {
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const endLeft = rect.right - menuWidth;
    const startRight = rect.left + menuWidth;

    const align: 'start' | 'end' =
      endLeft >= 8
        ? 'end'
        : startRight <= vw - 8
          ? 'start'
          : rect.left > vw / 2
            ? 'end'
            : 'start';

    const up = vh - rect.bottom < 400 && rect.top > 400;
    setPlacement({ align, up });
  };

  const menuPos = `absolute z-50 ${
    placement.align === 'end' ? 'end-0' : 'start-0'
  } ${placement.up ? 'bottom-full mb-2' : 'top-full mt-2'}`;

  useEffect(() => {
    if (!openMenu) return;

    const onDown = (e: MouseEvent) => {
      if (
        rootRef.current &&
        !rootRef.current.contains(e.target as Node)
      ) {
        setOpenMenu(false);
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(false);
    };

    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [openMenu]);

  const currentLocale =
    LOCALES.find((l) => l.code === locale) || LOCALES[0];

  const filteredLocales = useMemo(() => {
    const q = langQuery.trim().toLowerCase();

    return LOCALES.filter(
      (l) =>
        !q ||
        l.nativeName.toLowerCase().includes(q) ||
        l.name.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    );
  }, [langQuery]);

  const btnBase = dark
    ? 'border-white/20 bg-white/10 text-white hover:bg-white/20'
    : 'border-navy-200 bg-white text-navy-900 hover:border-navy-300 hover:bg-navy-50';

  return (
    <div
      ref={rootRef}
      className="flex items-center"
      dir="ltr"
    >
      <div className="relative">
        <button
          type="button"
          data-testid="language-trigger"
          aria-haspopup="listbox"
          aria-expanded={openMenu}
          aria-label={dict.common.language}
          onClick={(e) => {
            placeMenu(e.currentTarget, 288);
            setLangQuery('');
            setOpenMenu(!openMenu);
          }}
          className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-bold transition-colors ${btnBase}`}
        >
          <Globe
            className="h-4 w-4 shrink-0 opacity-80"
            aria-hidden="true"
          />
          <span className="font-extrabold">
            {currentLocale.code.toUpperCase()}
          </span>
          {!compact && (
            <span className="hidden max-w-[110px] truncate xl:inline">
              {currentLocale.nativeName}
            </span>
          )}
          <ChevronDown
            className="h-3.5 w-3.5 opacity-70"
            aria-hidden="true"
          />
        </button>

        {openMenu && (
          <div
            className={`${menuPos} w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-navy-100 bg-white text-navy-950 shadow-soft`}
          >
            <div className="border-b border-navy-50 p-3">
              <div className="flex items-center gap-2 rounded-lg bg-navy-50 px-3 py-2">
                <Search
                  className="h-4 w-4 shrink-0 text-navy-500"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  data-testid="language-search"
                  value={langQuery}
                  onChange={(e) => setLangQuery(e.target.value)}
                  placeholder={dict.nav.languageSearch}
                  aria-label={dict.nav.languageSearch}
                  className="w-full bg-transparent text-base text-navy-900 outline-none placeholder:text-navy-400 sm:text-sm"
                />
              </div>
            </div>

            <ul
              role="listbox"
              aria-label={dict.common.language}
              className="max-h-72 overflow-y-auto p-1.5"
            >
              {filteredLocales.map((l) => (
                <li key={l.code}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={locale === l.code}
                    data-locale={l.code}
                    onClick={async () => {
                      setOpenMenu(false);
                      await setLocale(l.code as LocaleCode);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-sm font-semibold transition-colors ${
                      locale === l.code
                        ? 'bg-navy-900 text-white'
                        : 'text-navy-800 hover:bg-navy-50'
                    }`}
                  >
                    <span>
                      {l.nativeName}{' '}
                      <span
                        className={
                          locale === l.code
                            ? 'text-white/70'
                            : 'text-navy-400'
                        }
                      >
                        · {l.name}
                      </span>
                    </span>

                    {locale === l.code && (
                      <Check
                        className="h-4 w-4"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </li>
              ))}

              {filteredLocales.length === 0 && (
                <li className="px-3 py-4 text-sm text-navy-500">
                  No languages found.
                </li>
              )}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
