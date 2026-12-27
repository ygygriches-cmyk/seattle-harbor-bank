import { getCountry, getLocaleInfo } from './countries';

export type BigIntLike = bigint | string | number;

export function toBigInt(value: BigIntLike): bigint {
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number') return BigInt(Math.trunc(value));
  return BigInt(value);
}

export function formatMoney(
  cents: BigIntLike,
  currency = 'USD',
  localeOrCountry: string = 'en',
): string {
  const value = toBigInt(cents);
  const tag = localeOrCountry.length > 4 && localeOrCountry.includes('-')
    ? localeOrCountry
    : getLocaleInfo(localeOrCountry).bcp47;
  try {
    // USD always uses the literal ASCII dollar sign, never an emoji or locale-specific glyph.
    if (currency.toUpperCase() === 'USD') {
      const abs = value < 0n ? -value : value;
      const amount = new Intl.NumberFormat(tag, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(Number(abs) / 100);
      return `${value < 0n ? '-$' : '$'}${amount}`;
    }
    return new Intl.NumberFormat(tag, {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number(value) / 100);
  } catch {
    const sign = value < 0n ? '-' : '';
    const abs = value < 0n ? -value : value;
    const amount = `${abs / 100n}.${(abs % 100n).toString().padStart(2, '0')}`;
    return currency.toUpperCase() === 'USD'
      ? `${sign}$${amount}`
      : `${sign}${amount} ${currency}`;
  }
}

export function formatNumber(value: number, locale = 'en', options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(getLocaleInfo(locale).bcp47, options).format(value);
}

export function formatDate(
  value: Date | string | number,
  locale = 'en',
  timeZone?: string,
  style: 'short' | 'medium' | 'long' = 'medium',
): string {
  const date = value instanceof Date ? value : new Date(value);
  const tag = locale.length > 4 && locale.includes('-') ? locale : getLocaleInfo(locale).bcp47;
  return new Intl.DateTimeFormat(tag, {
    dateStyle: style,
    timeZone: safeTimeZone(timeZone),
  }).format(date);
}

export function formatTime(
  value: Date | string | number,
  locale = 'en',
  timeZone?: string,
): string {
  const date = value instanceof Date ? value : new Date(value);
  const tag = locale.length > 4 && locale.includes('-') ? locale : getLocaleInfo(locale).bcp47;
  return new Intl.DateTimeFormat(tag, {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    timeZone: safeTimeZone(timeZone),
  }).format(date);
}

export function formatDateTime(
  value: Date | string | number,
  locale = 'en',
  timeZone?: string,
): string {
  return `${formatDate(value, locale, timeZone, 'medium')} · ${formatTime(value, locale, timeZone)}`;
}

function safeTimeZone(timeZone?: string): string {
  if (!timeZone) return 'UTC';
  try {
    new Intl.DateTimeFormat('en', { timeZone });
    return timeZone;
  } catch {
    return 'UTC';
  }
}

/**
 * Exact decimal currency parsing. Never multiplies floats; avoids rounding errors.
 */
export function parseAmountToCents(input: string | number): bigint | null {
  const raw = typeof input === 'number' ? String(input) : input;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().replace(/\\s+/g, '');
  if (!trimmed) return null;
  if (/^-|\\-|e|E/.test(trimmed)) return null;
  const ungrouped = trimmed.replace(/,/g, '');
  if (!/^\\d+(\\.\\d{1,2})?$/.test(ungrouped)) return null;
  const [wholeStr, fracStr = ''] = ungrouped.split('.');
  if (wholeStr.length > 12) return null;
  const cents = BigInt(wholeStr) * 100n + BigInt(fracStr.padEnd(2, '0') || '0');
  return cents > 0n ? cents : null;
}

export function maskAccountNumber(accountNumber: string, reveal = false): string {
  if (reveal) return accountNumber.replace(/(\\d{4})(?=\\d)/g, '$1 ').trim();
  return `•••• ${accountNumber.slice(-4)}`;
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/\\D/g, '');
  if (digits.length < 4) return phone;
  return `••• ••• ${digits.slice(-4)}`;
}

export function currencyForCountry(code: string): string {
  return getCountry(code).currency;
}

export function parseNonNegativeAmountToCents(input: string | number): bigint | null {
  const raw = String(input).trim().replace(/\\s+/g, '');
  if (!raw || /^-|\\-|e|E/.test(raw)) return null;
  const clean = raw.replace(/,/g, '');
  if (!/^\\d+(\\.\\d{1,2})?$/.test(clean)) return null;
  const [whole, frac = ''] = clean.split('.');
  if (whole.length > 10) return null;
  const cents = BigInt(whole) * 100n + BigInt(frac.padEnd(2, '0'));
  return cents <= 100_000_000n ? cents : null;
}
