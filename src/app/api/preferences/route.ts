import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { COUNTRY_COOKIE, LOCALE_COOKIE, apiRoute, parseJsonBody } from '@/lib/api';
import { getSessionFromRequest, auditLog } from '@/lib/auth';
import {
  DEFAULT_COUNTRY,
  DEFAULT_LOCALE,
  detectCountryFromAcceptLanguage,
  detectLocaleFromAcceptLanguage,
  getCountry,
  isCountryCode,
  isLocaleCode,
} from '@/lib/countries';
import { ApiError } from '@/lib/errors';
import { readCookie } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (req) => {
  const context = await getSessionFromRequest(req);
  const locale = isLocaleCode(readCookie(req, LOCALE_COOKIE))
    ? (readCookie(req, LOCALE_COOKIE) as string)
    : context?.user.language && isLocaleCode(context.user.language)
      ? context.user.language
      : detectLocaleFromAcceptLanguage(req.headers.get('accept-language')) || DEFAULT_LOCALE;
  const country = isCountryCode(readCookie(req, COUNTRY_COOKIE))
    ? (readCookie(req, COUNTRY_COOKIE) as string)
    : context?.user.country && isCountryCode(context.user.country)
      ? context.user.country
      : detectCountryFromAcceptLanguage(req.headers.get('accept-language')) || DEFAULT_COUNTRY;
  return { locale, country };
}, { csrf: false });

export const POST = apiRoute(async (req) => {
  const body = await parseJsonBody<{ locale?: unknown; country?: unknown }>(req);
  if (body.locale !== undefined && !isLocaleCode(body.locale)) throw new ApiError(400, 'INVALID_LOCALE');
  if (body.country !== undefined && !isCountryCode(body.country)) throw new ApiError(400, 'INVALID_COUNTRY');

  const context = await getSessionFromRequest(req);
  const currentLocale = context && isLocaleCode(context.user.language) ? context.user.language : DEFAULT_LOCALE;
  const currentCountry = context && isCountryCode(context.user.country) ? context.user.country : DEFAULT_COUNTRY;
  const locale = (body.locale as string | undefined) || readCookie(req, LOCALE_COOKIE) || context?.user.language || DEFAULT_LOCALE;
  const country = (body.country as string | undefined) || readCookie(req, COUNTRY_COOKIE) || context?.user.country || DEFAULT_COUNTRY;
  const validLocale = isLocaleCode(locale) ? locale : currentLocale || DEFAULT_LOCALE;
  const validCountry = isCountryCode(country) ? country : currentCountry || DEFAULT_COUNTRY;

  if (context && (body.locale !== undefined || body.country !== undefined)) {
    const countryInfo = getCountry(validCountry);
    await db().user.update({
      where: { id: context.user.id },
      data: {
        ...(body.locale !== undefined ? { language: validLocale } : {}),
        ...(body.country !== undefined ? { country: validCountry, timezone: countryInfo.timeZone } : {}),
      },
    });
    await auditLog({
      userId: context.user.id,
      action: 'PREFERENCES_UPDATED',
      entityType: 'User',
      entityId: context.user.id,
      metadata: { language: validLocale, country: validCountry },
    });
  }

  const responseLocale = isLocaleCode(readCookie(req, LOCALE_COOKIE))
    ? (readCookie(req, LOCALE_COOKIE) as string)
    : validLocale;
  const responseCountry = isCountryCode(readCookie(req, COUNTRY_COOKIE))
    ? (readCookie(req, COUNTRY_COOKIE) as string)
    : validCountry;
  const res = NextResponse.json({
    locale: body.locale !== undefined ? validLocale : responseLocale,
    country: body.country !== undefined ? validCountry : responseCountry,
  });
  const opts = {
    httpOnly: false,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  };
  // Only update cookies explicitly changed by this request so concurrent updates never clobber each other.
  if (body.locale !== undefined) res.cookies.set(LOCALE_COOKIE, validLocale, opts);
  if (body.country !== undefined) res.cookies.set(COUNTRY_COOKIE, validCountry, opts);
  return res;
});
