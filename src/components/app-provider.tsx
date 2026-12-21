'use client';

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getDictionary, dirFor, type Dictionary, type LocaleCode } from '@/i18n';
import { bcp47For } from '@/i18n';
import { formatMoney, formatNumber, formatDate, formatDateTime } from '@/lib/format';
import { COUNTRIES, countryDisplayName, getCountry } from '@/lib/countries';
import { apiFetch } from '@/lib/client-api';

export interface AppContextValue {
  locale: LocaleCode;
  country: string;
  dir: 'ltr' | 'rtl';
  bcp47: string;
  dict: Dictionary;
  setLocale: (code: LocaleCode) => Promise<void>;
  setCountry: (code: string) => Promise<void>;
  money: (cents: string | number | bigint | null | undefined, currency?: string) => string;
  num: (value: number) => string;
  date: (value: string | number | Date | null | undefined) => string;
  dateTime: (value: string | number | Date | null | undefined) => string;
  countryName: (code: string) => string;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({
  initialLocale,
  initialCountry,
  initialDict,
  children,
}: {
  initialLocale: LocaleCode;
  initialCountry: string;
  initialDict: Dictionary;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [locale, setLocaleState] = useState<LocaleCode>(initialLocale);
  const [country, setCountryState] = useState<string>(initialCountry);
  const [dict, setDict] = useState<Dictionary>(initialDict);

  const dir = dirFor(locale);
  const bcp47 = bcp47For(locale);

  const setLocale = useCallback(
    async (code: LocaleCode) => {
      setLocaleState(code);
      setDict(getDictionary(code));
      if (typeof document !== 'undefined') {
        document.documentElement.lang = code;
        document.documentElement.dir = dirFor(code);
        const secure = window.location.protocol === 'https:' ? '; Secure' : '';
        document.cookie = `shb_locale=${encodeURIComponent(code)}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
      }
      try {
        await apiFetch('/api/preferences', { method: 'POST', body: { locale: code } });
      } catch {
        // Cookie is already written above so preferences persist for server renders even offline.
      }
      router.refresh();
    },
    [router],
  );

  const setCountry = useCallback(
    async (code: string) => {
      if (!COUNTRIES.some((c) => c.code === code)) return;
      setCountryState(code);
      if (typeof document !== 'undefined') {
        const secure = window.location.protocol === 'https:' ? '; Secure' : '';
        document.cookie = `shb_country=${encodeURIComponent(code)}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
      }
      try {
        await apiFetch('/api/preferences', { method: 'POST', body: { country: code } });
      } catch {
        // Keep UI selection responsive; non-authenticated cookie sync happens server-side on next load.
      }
    },
    [],
  );

  const value = useMemo<AppContextValue>(() => {
    return {
      locale,
      country,
      dir,
      bcp47,
      dict,
      setLocale,
      setCountry,
      money: (cents, currency = 'USD') => {
        const val = cents === null || cents === undefined ? 0n : typeof cents === 'bigint' ? cents : BigInt(cents);
        return formatMoney(val, currency, locale);
      },
      num: (value: number) => formatNumber(value, locale),
      date: (value) => (value ? formatDate(value, locale, getCountry(country).timeZone) : '—'),
      dateTime: (value) => (value ? formatDateTime(value, locale, getCountry(country).timeZone) : '—'),
      countryName: (code: string) => countryDisplayName(code, locale),
    };
  }, [locale, country, dir, bcp47, dict, setLocale, setCountry]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export { COUNTRIES };
