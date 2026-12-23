
'use client';

import { useEffect, useRef, useState } from 'react';
import { Globe, Check, ChevronDown } from 'lucide-react';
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
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const onDown = (event: MouseEvent) => {
      if (
        rootRef.current &&
        !rootRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const currentLocale =
    LOCALES.find((item) => item.code === locale) || LOCALES[0];

  const buttonStyle = dark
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
        onClick={() => setOpen((previous) => !previous)}
        className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-bold transition-colors ${buttonStyle}`}
      >
        <Globe
          className="h-4 w-4 shrink-0 opacity-80"
          aria-hidden="true"
        />

        <span>{currentLocale.code.toUpperCase()}</span>

        {!compact && (
          <span className="hidden max-w-[110px] truncate xl:inline">
            {currentLocale.nativeName}
          </span>
        )}

        <ChevronDown
          className={`h-4 w-4 opacity-70 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          className="absolute end-0 top-full z-[100] mt-2 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-3xl border border-navy-100 bg-white text-navy-950 shadow-2xl"
          role="presentation"
        >
          <ul
            role="listbox"
            aria-label={dict.common.language}
            className="max-h-[min(65vh,520px)] overflow-y-auto overscroll-contain p-2"
            style={{ WebkitOverflowScrolling: 'touch' }}
          >
            {LOCALES.map((item) => {
              const selected = locale === item.code;

              return (
                <li key={item.code}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={async () => {
                      setOpen(false);
                      await setLocale(item.code as LocaleCode);
                    }}
                    className={`flex min-h-14 w-full items-center justify-between rounded-xl px-4 py-3 text-left text-sm font-semibold transition-colors ${
                      selected
                        ? 'bg-navy-900 text-white'
                        : 'text-navy-800 hover:bg-navy-50'
                    }`}
                  >
                    <span>{item.name}</span>

                    {selected && (
                      <Check
                        className="ml-3 h-5 w-5 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
