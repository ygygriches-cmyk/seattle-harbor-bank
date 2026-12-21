import countriesJson from '@/data/countries.json';

export interface CountryInfo {
  code: string;
  name: string;
  flag: string;
  dial: string;
  currency: string;
  timeZone: string;
  timeZones: string[];
}

export type LocaleCode =
  | 'en'
  | 'fr'
  | 'es'
  | 'pt'
  | 'de'
  | 'it'
  | 'ar'
  | 'zh'
  | 'ja'
  | 'nl'
  | 'sw'
  | 'yo'
  | 'ig'
  | 'ha';

export interface LocaleInfo {
  code: LocaleCode;
  bcp47: string;
  name: string;
  nativeName: string;
  rtl: boolean;
  tag: string;
}

export const LOCALES: LocaleInfo[] = [
  { code: 'en', bcp47: 'en-US', name: 'English', nativeName: 'English', rtl: false, tag: 'EN' },
  { code: 'fr', bcp47: 'fr-FR', name: 'French', nativeName: 'Français', rtl: false, tag: 'FR' },
  { code: 'es', bcp47: 'es-ES', name: 'Spanish', nativeName: 'Español', rtl: false, tag: 'ES' },
  { code: 'pt', bcp47: 'pt-PT', name: 'Portuguese', nativeName: 'Português', rtl: false, tag: 'PT' },
  { code: 'de', bcp47: 'de-DE', name: 'German', nativeName: 'Deutsch', rtl: false, tag: 'DE' },
  { code: 'it', bcp47: 'it-IT', name: 'Italian', nativeName: 'Italiano', rtl: false, tag: 'IT' },
  { code: 'ar', bcp47: 'ar-SA', name: 'Arabic', nativeName: 'العربية', rtl: true, tag: 'AR' },
  { code: 'zh', bcp47: 'zh-CN', name: 'Chinese', nativeName: '中文', rtl: false, tag: '中' },
  { code: 'ja', bcp47: 'ja-JP', name: 'Japanese', nativeName: '日本語', rtl: false, tag: '日' },
  { code: 'nl', bcp47: 'nl-NL', name: 'Dutch', nativeName: 'Nederlands', rtl: false, tag: 'NL' },
  { code: 'sw', bcp47: 'sw-KE', name: 'Swahili', nativeName: 'Kiswahili', rtl: false, tag: 'SW' },
  { code: 'yo', bcp47: 'yo-NG', name: 'Yoruba', nativeName: 'Yorùbá', rtl: false, tag: 'YO' },
  { code: 'ig', bcp47: 'ig-NG', name: 'Igbo', nativeName: 'Igbo', rtl: false, tag: 'IG' },
  { code: 'ha', bcp47: 'ha-NG', name: 'Hausa', nativeName: 'Hausa', rtl: false, tag: 'HA' },
];

export const LOCALES_BY_CODE: Record<LocaleCode, LocaleInfo> = Object.fromEntries(
  LOCALES.map((locale) => [locale.code, locale]),
) as Record<LocaleCode, LocaleInfo>;

export const COUNTRIES: CountryInfo[] = countriesJson as CountryInfo[];
export const COUNTRY_MAP: Record<string, CountryInfo> = Object.fromEntries(
  COUNTRIES.map((country) => [country.code, country]),
);

export const DEFAULT_LOCALE: LocaleCode = 'en';
export const DEFAULT_COUNTRY = 'US';

export function isLocaleCode(value: unknown): value is LocaleCode {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(LOCALES_BY_CODE, value);
}

export function isCountryCode(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Z]{2}$/.test(value) && Boolean(COUNTRY_MAP[value]);
}

export function getCountry(code?: string | null): CountryInfo {
  if (code && COUNTRY_MAP[code.toUpperCase()]) return COUNTRY_MAP[code.toUpperCase()];
  return COUNTRY_MAP[DEFAULT_COUNTRY];
}

export function getLocaleInfo(code?: string | null): LocaleInfo {
  return isLocaleCode(code) ? LOCALES_BY_CODE[code] : LOCALES_BY_CODE.en;
}

export function countryDisplayName(code: string, locale: LocaleCode | string = 'en'): string {
  const country = getCountry(code);
  try {
    const localeTag = getLocaleInfo(locale).bcp47;
    const names = new Intl.DisplayNames([localeTag], { type: 'region' });
    return names.of(country.code) || country.name;
  } catch {
    return country.name;
  }
}

const LANG_TO_COUNTRY: Record<string, string> = {
  en: 'US',
  fr: 'FR',
  es: 'ES',
  pt: 'PT',
  de: 'DE',
  it: 'IT',
  ar: 'SA',
  zh: 'CN',
  ja: 'JP',
  nl: 'NL',
  sw: 'KE',
  yo: 'NG',
  ig: 'NG',
  ha: 'NG',
};

export function detectCountryFromAcceptLanguage(header: string | null): string {
  if (!header) return DEFAULT_COUNTRY;
  const first = header.split(',')[0]?.trim() || '';
  const match = first.match(/[-_]([A-Za-z]{2})(?:$|[-_])/);
  if (match) {
    const candidate = match[1].toUpperCase();
    if (isCountryCode(candidate)) return candidate;
  }
  const lang = first.slice(0, 2).toLowerCase();
  return LANG_TO_COUNTRY[lang] || DEFAULT_COUNTRY;
}

export function detectLocaleFromAcceptLanguage(header: string | null): LocaleCode {
  if (!header) return DEFAULT_LOCALE;
  for (const part of header.split(',')) {
    const tag = part.split(';')[0].trim().toLowerCase();
    const short = tag.split('-')[0] as LocaleCode;
    if (isLocaleCode(short)) return short;
  }
  return DEFAULT_LOCALE;
}

export function phonePlaceholderForCountry(code: string): string {
  const samples: Record<string, string> = {
    US: '(555) 013-4278',
    CA: '(416) 555-0184',
    GB: '07700 900461',
    FR: '06 12 34 56 78',
    DE: '0151 23456789',
    ES: '612 345 678',
    PT: '912 345 678',
    IT: '312 345 6789',
    NG: '0803 123 4567',
    KE: '0712 345678',
    CN: '138 0013 8000',
    JP: '090-1234-5678',
    NL: '06 12345678',
  };
  return samples[code] || '555 123 456';
}
