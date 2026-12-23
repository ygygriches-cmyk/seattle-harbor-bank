
import en from './locales/en.json';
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

export type LocaleCode =
  | 'en' | 'fr' | 'es' | 'pt' | 'de' | 'it' | 'nl'
  | 'ar' | 'zh' | 'ja' | 'yo' | 'ig' | 'ha' | 'sw'
  | 'af' | 'am' | 'az' | 'be' | 'bg' | 'bn' | 'bs'
  | 'ca' | 'cs' | 'da' | 'el' | 'et' | 'fa' | 'fi'
  | 'fil' | 'gu' | 'he' | 'hi' | 'hr' | 'hu' | 'hy'
  | 'id' | 'is' | 'ka' | 'kk' | 'km' | 'kn' | 'ko'
  | 'lo' | 'lt' | 'lv' | 'mk' | 'ml' | 'mn' | 'mr'
  | 'ms' | 'my' | 'ne' | 'no' | 'pa' | 'pl' | 'ro'
  | 'ru' | 'sk' | 'sl' | 'sq' | 'sr' | 'sv' | 'ta'
  | 'te' | 'th' | 'tr' | 'uk' | 'ur' | 'uz' | 'vi'
  | 'zu';

export type TextDirection = 'ltr' | 'rtl';

export type Dictionary = typeof en;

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

  { code: 'af', name: 'Afrikaans', nativeName: 'Afrikaans', bcp47: 'af-ZA', dir: 'ltr' },
  { code: 'am', name: 'Amharic', nativeName: 'አማርኛ', bcp47: 'am-ET', dir: 'ltr' },
  { code: 'az', name: 'Azerbaijani', nativeName: 'Azərbaycanca', bcp47: 'az-AZ', dir: 'ltr' },
  { code: 'be', name: 'Belarusian', nativeName: 'Беларуская', bcp47: 'be-BY', dir: 'ltr' },
  { code: 'bg', name: 'Bulgarian', nativeName: 'Български', bcp47: 'bg-BG', dir: 'ltr' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', bcp47: 'bn-BD', dir: 'ltr' },
  { code: 'bs', name: 'Bosnian', nativeName: 'Bosanski', bcp47: 'bs-BA', dir: 'ltr' },
  { code: 'ca', name: 'Catalan', nativeName: 'Català', bcp47: 'ca-ES', dir: 'ltr' },
  { code: 'cs', name: 'Czech', nativeName: 'Čeština', bcp47: 'cs-CZ', dir: 'ltr' },
  { code: 'da', name: 'Danish', nativeName: 'Dansk', bcp47: 'da-DK', dir: 'ltr' },
  { code: 'el', name: 'Greek', nativeName: 'Ελληνικά', bcp47: 'el-GR', dir: 'ltr' },
  { code: 'et', name: 'Estonian', nativeName: 'Eesti', bcp47: 'et-EE', dir: 'ltr' },
  { code: 'fa', name: 'Persian', nativeName: 'فارسی', bcp47: 'fa-IR', dir: 'rtl' },
  { code: 'fi', name: 'Finnish', nativeName: 'Suomi', bcp47: 'fi-FI', dir: 'ltr' },
  { code: 'fil', name: 'Filipino', nativeName: 'Filipino', bcp47: 'fil-PH', dir: 'ltr' },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', bcp47: 'gu-IN', dir: 'ltr' },
  { code: 'he', name: 'Hebrew', nativeName: 'עברית', bcp47: 'he-IL', dir: 'rtl' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', bcp47: 'hi-IN', dir: 'ltr' },
  { code: 'hr', name: 'Croatian', nativeName: 'Hrvatski', bcp47: 'hr-HR', dir: 'ltr' },
  { code: 'hu', name: 'Hungarian', nativeName: 'Magyar', bcp47: 'hu-HU', dir: 'ltr' },
  { code: 'hy', name: 'Armenian', nativeName: 'Հայերեն', bcp47: 'hy-AM', dir: 'ltr' },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia', bcp47: 'id-ID', dir: 'ltr' },
  { code: 'is', name: 'Icelandic', nativeName: 'Íslenska', bcp47: 'is-IS', dir: 'ltr' },
  { code: 'ka', name: 'Georgian', nativeName: 'ქართული', bcp47: 'ka-GE', dir: 'ltr' },
  { code: 'kk', name: 'Kazakh', nativeName: 'Қазақша', bcp47: 'kk-KZ', dir: 'ltr' },
  { code: 'km', name: 'Khmer', nativeName: 'ខ្មែរ', bcp47: 'km-KH', dir: 'ltr' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', bcp47: 'kn-IN', dir: 'ltr' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', bcp47: 'ko-KR', dir: 'ltr' },
  { code: 'lo', name: 'Lao', nativeName: 'ລາວ', bcp47: 'lo-LA', dir: 'ltr' },
  { code: 'lt', name: 'Lithuanian', nativeName: 'Lietuvių', bcp47: 'lt-LT', dir: 'ltr' },
  { code: 'lv', name: 'Latvian', nativeName: 'Latviešu', bcp47: 'lv-LV', dir: 'ltr' },
  { code: 'mk', name: 'Macedonian', nativeName: 'Македонски', bcp47: 'mk-MK', dir: 'ltr' },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', bcp47: 'ml-IN', dir: 'ltr' },
  { code: 'mn', name: 'Mongolian', nativeName: 'Монгол', bcp47: 'mn-MN', dir: 'ltr' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', bcp47: 'mr-IN', dir: 'ltr' },
  { code: 'ms', name: 'Malay', nativeName: 'Bahasa Melayu', bcp47: 'ms-MY', dir: 'ltr' },
  { code: 'my', name: 'Burmese', nativeName: 'မြန်မာ', bcp47: 'my-MM', dir: 'ltr' },
  { code: 'ne', name: 'Nepali', nativeName: 'नेपाली', bcp47: 'ne-NP', dir: 'ltr' },
  { code: 'no', name: 'Norwegian', nativeName: 'Norsk', bcp47: 'no-NO', dir: 'ltr' },
  { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', bcp47: 'pa-IN', dir: 'ltr' },
  { code: 'pl', name: 'Polish', nativeName: 'Polski', bcp47: 'pl-PL', dir: 'ltr' },
  { code: 'ro', name: 'Romanian', nativeName: 'Română', bcp47: 'ro-RO', dir: 'ltr' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', bcp47: 'ru-RU', dir: 'ltr' },
  { code: 'sk', name: 'Slovak', nativeName: 'Slovenčina', bcp47: 'sk-SK', dir: 'ltr' },
  { code: 'sl', name: 'Slovenian', nativeName: 'Slovenščina', bcp47: 'sl-SI', dir: 'ltr' },
  { code: 'sq', name: 'Albanian', nativeName: 'Shqip', bcp47: 'sq-AL', dir: 'ltr' },
  { code: 'sr', name: 'Serbian', nativeName: 'Српски', bcp47: 'sr-RS', dir: 'ltr' },
  { code: 'sv', name: 'Swedish', nativeName: 'Svenska', bcp47: 'sv-SE', dir: 'ltr' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', bcp47: 'ta-IN', dir: 'ltr' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', bcp47: 'te-IN', dir: 'ltr' },
  { code: 'th', name: 'Thai', nativeName: 'ไทย', bcp47: 'th-TH', dir: 'ltr' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', bcp47: 'tr-TR', dir: 'ltr' },
  { code: 'uk', name: 'Ukrainian', nativeName: 'Українська', bcp47: 'uk-UA', dir: 'ltr' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', bcp47: 'ur-PK', dir: 'rtl' },
  { code: 'uz', name: 'Uzbek', nativeName: 'Oʻzbekcha', bcp47: 'uz-UZ', dir: 'ltr' },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt', bcp47: 'vi-VN', dir: 'ltr' },
  { code: 'zu', name: 'Zulu', nativeName: 'isiZulu', bcp47: 'zu-ZA', dir: 'ltr' },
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

const RAW: Partial<Record<LocaleCode, typeof en>> = {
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
    code === 'en' || !translation
      ? en
      : (mergeWithEnglish(
          en as unknown as JsonObject,
          translation as unknown as JsonObject
        ) as unknown as Dictionary);

  MERGED.set(code, merged);
  return merged;
}

/** Look up a dot-path like "errors.ACCOUNT_NOT_FOUND" with English fallback. */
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
