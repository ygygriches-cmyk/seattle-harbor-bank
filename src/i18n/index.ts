import enA from './locales/en-a.json';
import enB from './locales/en-b.json';
import enC from './locales/en-c.json';
import fr from './locales/fr.json';
import es from './locales/es.json';
import pt from './locales/pt.json';
import de from './locales/de.json';
import it from './locales/it.json';
import nl from './locales/nl.json';
import ar from './locales/ar.json';
import zh from './locales/zh.json';
import ja from './locales/ja.json';
import yo from './locales/yo.json';
import ig from './locales/ig.json';
import ha from './locales/ha.json';
import sw from './locales/sw.json';

const en = { ...enA, ...enB, ...enC } as typeof enA & typeof enB & typeof enC;

export type LocaleCode =
  | 'en'
  | 'fr'
  | 'es'
  | 'pt'
  | 'de'
  | 'it'
  | 'nl'
  | 'ar'
  | 'zh'
  | 'ja'
  | 'yo'
  | 'ig'
  | 'ha'
  | 'sw';
export type TextDirection = 'ltr' | 'rtl';

/** Nested string bags used across dashboard/public pages */
type StringBag = { [key: string]: string | StringBag | undefined };

/**
 * Dictionary is the merged English locale plus flexible index access so
 * incremental locale restoration cannot break the production TypeScript build.
 */
export type Dictionary = typeof en & {
  dash: StringBag;
  errors: Record<string, string>;
  pages: StringBag;
  home: StringBag;
  common: Record<string, string>;
  notif: Record<string, string>;
  chat: Record<string, string>;
  validation: Record<string, string>;
  footer: Record<string, string>;
  brand: Record<string, string>;
  nav: Record<string, string>;
  auth: Record<string, string>;
};

export interface LocaleMeta {
  code: LocaleCode;
  name: string;
  nativeName: string;
  bcp47: string;
  dir: TextDirection;
}
export const LOCALES: LocaleMeta[] = [
  { code: 'en', name: 'English', nativeName: en.meta.name, bcp47: 'en-US', dir: 'ltr' },
  { code: 'fr', name: 'French', nativeName: fr.meta.name, bcp47: 'fr-FR', dir: 'ltr' },
  { code: 'es', name: 'Spanish', nativeName: es.meta.name, bcp47: 'es-ES', dir: 'ltr' },
  { code: 'pt', name: 'Portuguese', nativeName: pt.meta.name, bcp47: 'pt-PT', dir: 'ltr' },
  { code: 'de', name: 'German', nativeName: de.meta.name, bcp47: 'de-DE', dir: 'ltr' },
  { code: 'it', name: 'Italian', nativeName: it.meta.name, bcp47: 'it-IT', dir: 'ltr' },
  { code: 'nl', name: 'Dutch', nativeName: nl.meta.name, bcp47: 'nl-NL', dir: 'ltr' },
  { code: 'ar', name: 'Arabic', nativeName: ar.meta.name, bcp47: 'ar-SA', dir: 'rtl' },
  { code: 'zh', name: 'Chinese', nativeName: zh.meta.name, bcp47: 'zh-CN', dir: 'ltr' },
  { code: 'ja', name: 'Japanese', nativeName: ja.meta.name, bcp47: 'ja-JP', dir: 'ltr' },
  { code: 'yo', name: 'Yoruba', nativeName: yo.meta.name, bcp47: 'yo-NG', dir: 'ltr' },
  { code: 'ig', name: 'Igbo', nativeName: ig.meta.name, bcp47: 'ig-NG', dir: 'ltr' },
  { code: 'ha', name: 'Hausa', nativeName: ha.meta.name, bcp47: 'ha-NG', dir: 'ltr' },
  { code: 'sw', name: 'Swahili', nativeName: sw.meta.name, bcp47: 'sw-KE', dir: 'ltr' },
];
const LOCALE_SET = new Set<string>(LOCALES.map((l) => l.code));
export function isLocale(value: unknown): value is LocaleCode {
  return typeof value === 'string' && LOCALE_SET.has(value);
}
export function dirFor(locale: string): TextDirection {
  return LOCALES.find((l) => l.code === locale)?.dir || 'ltr';
}
export function bcp47For(locale: string): string {
  return LOCALES.find((l) => l.code === locale)?.bcp47 || 'en-US';
}
type JsonObject = { [key: string]: unknown };
function mergeWithEnglish(
  base: JsonObject,
  override: JsonObject | undefined
): JsonObject {
  const out: JsonObject = { ...base };
  if (!override) return out;
  for (const [key, value] of Object.entries(override)) {
    if (
      value === undefined ||
      value === null ||
      (typeof value === 'string' && value.trim() === '')
    ) {
      continue;
    }
    if (
      typeof base[key] === 'object' &&
      base[key] !== null &&
      typeof value === 'object' &&
      value !== null
    ) {
      out[key] = mergeWithEnglish(
        base[key] as JsonObject,
        value as JsonObject
      );
    } else {
      out[key] = value;
    }
  }
  return out;
}
const RAW: Record<LocaleCode, typeof en> = {
  en,
  fr: fr as typeof en,
  es: es as typeof en,
  pt: pt as typeof en,
  de: de as typeof en,
  it: it as typeof en,
  nl: nl as typeof en,
  ar: ar as typeof en,
  zh: zh as typeof en,
  ja: ja as typeof en,
  yo: yo as typeof en,
  ig: ig as typeof en,
  ha: ha as typeof en,
  sw: sw as typeof en,
};
const MERGED = new Map<LocaleCode, Dictionary>();
export function getDictionary(
  locale: string | null | undefined
): Dictionary {
  const code: LocaleCode = isLocale(locale) ? locale : 'en';
  const cached = MERGED.get(code);
  if (cached) return cached;
  const translation = RAW[code];
  const merged =
    code === 'en'
      ? (en as unknown as Dictionary)
      : (mergeWithEnglish(
          en as unknown as JsonObject,
          translation as unknown as JsonObject
        ) as unknown as Dictionary);
  MERGED.set(code, merged);
  return merged;
}
export function t(dict: Dictionary, path: string): string {
  const resolve = (obj: unknown): string | undefined => {
    let cur: unknown = obj;
    for (const part of path.split('.')) {
      if (
        !cur ||
        typeof cur !== 'object' ||
        !(part in (cur as Record<string, unknown>))
      ) {
        return undefined;
      }
      cur = (cur as Record<string, unknown>)[part];
    }
    return typeof cur === 'string' && cur.length ? cur : undefined;
  };
  return resolve(dict) ?? resolve(en) ?? path;
}
export function errorText(
  dict: Dictionary,
  code: string | undefined | null
): string {
  if (!code) return dict.common.errorGeneric;
  const map = dict.errors as Record<string, string>;
  const enMap = en.errors as Record<string, string>;
  return map[code] || enMap[code] || dict.common.errorGeneric;
}
export function fieldErrorText(
  dict: Dictionary,
  code: string | undefined | null
): string {
  if (!code) return '';
  const map = dict.validation as Record<string, string>;
  const enMap = en.validation as Record<string, string>;
  const shortKey =
    code.startsWith('validation') && code.length > 10
      ? code.slice(10).charAt(0).toLowerCase() + code.slice(11)
      : code;
  return map[shortKey] || enMap[shortKey] || errorText(dict, code);
}
