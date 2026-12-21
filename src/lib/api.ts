import { NextRequest, NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { safeEqual, sha256 } from './crypto';
import { ApiError } from './errors';
import { getPgPool } from './db';

export const CSRF_COOKIE = 'shb_csrf';
export const LOCALE_COOKIE = 'shb_locale';
export const COUNTRY_COOKIE = 'shb_country';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function readCookie(req: Request, name: string): string | null {
  const cookies = (req as NextRequest).cookies;
  if (cookies && typeof cookies.get === 'function') {
    const direct = cookies.get(name)?.value;
    if (direct) return direct;
  }
  const raw = req.headers.get('cookie');
  if (!raw) return null;
  for (const part of raw.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

export function clientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim().slice(0, 64);
  return (req.headers.get('x-real-ip') || 'local').slice(0, 64);
}

export function getClientUserAgent(req: Request): string {
  return (req.headers.get('user-agent') || 'unknown').slice(0, 300);
}

export function ensureCsrfCookie(res: NextResponse, token: string) {
  res.cookies.set(CSRF_COOKIE, token, {
    httpOnly: false,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24,
  });
}

export function assertCsrf(req: NextRequest) {
  if (SAFE_METHODS.has(req.method)) return;

  const origin = req.headers.get('origin');
  if (origin) {
    let originHost = '';
    try {
      originHost = new URL(origin).host;
    } catch {
      throw new ApiError(403, 'CSRF_INVALID');
    }
    const forwardedHost = (req.headers.get('x-forwarded-host') || '').split(',')[0].trim();
    const directHost = req.headers.get('host') || req.nextUrl.host;
    const allowed = new Set([directHost, forwardedHost].filter(Boolean));
    if (process.env.NEXT_PUBLIC_APP_URL) {
      try {
        allowed.add(new URL(process.env.NEXT_PUBLIC_APP_URL).host);
      } catch {
        // Ignore malformed configuration here; origin match still applies.
      }
    }
    if (!allowed.has(originHost)) throw new ApiError(403, 'CSRF_ORIGIN_MISMATCH');
  }

  const cookieToken = readCookie(req, CSRF_COOKIE);
  const headerToken = req.headers.get('x-csrf-token') || '';
  if (!cookieToken || !headerToken || !safeEqual(cookieToken, headerToken)) {
    throw new ApiError(403, 'CSRF_INVALID');
  }
}

export async function enforceRateLimit(
  req: Request,
  scope: string,
  maxRequests: number,
  windowSeconds: number,
  extraKey = '',
): Promise<void> {
  const keyMaterial = `${scope}:${clientIp(req)}:${extraKey}`;
  const key = `${scope}:${sha256(keyMaterial).slice(0, 48)}`;
  const now = new Date();
  const resetAt = new Date(now.getTime() + windowSeconds * 1000);
  try {
    const result = await getPgPool().query<{ count: number }>(
      `INSERT INTO "RateLimit" ("key", "count", "resetAt")
       VALUES ($1, 1, $2)
       ON CONFLICT ("key") DO UPDATE SET
         "count" = CASE WHEN "RateLimit"."resetAt" <= $3 THEN 1 ELSE "RateLimit"."count" + 1 END,
         "resetAt" = CASE WHEN "RateLimit"."resetAt" <= $3 THEN $2 ELSE "RateLimit"."resetAt" END
       RETURNING "count"`,
      [key, resetAt, now],
    );
    const count = Number(result.rows[0]?.count ?? 1);
    if (count > maxRequests) {
      throw new ApiError(429, 'RATE_LIMITED');
    }
  } catch (error) {
    if (error instanceof ApiError) throw error;
    // Fail open for transient telemetry throttling only when the limiter store is temporarily unavailable;
    // login lockout counters still apply in the domain layer.
    console.error('Rate limit store error:', (error as Error).name);
  }
}

export type ApiRouteContext = { params: Promise<Record<string, string>> };

export function apiRoute(
  handler: (req: NextRequest, ctx: ApiRouteContext) => Promise<NextResponse | Response | object>,
  options: { csrf?: boolean } = {},
) {
  const fn = async (req: NextRequest, ctx?: ApiRouteContext): Promise<Response> => {
    try {
      if (options.csrf !== false) assertCsrf(req);
      const result = await handler(req, ctx ?? { params: Promise.resolve({}) });
      if (result instanceof Response) return result;
      return NextResponse.json(result);
    } catch (error) {
      return handleApiError(error);
    }
  };
  return fn as unknown as {
    (req: NextRequest): Promise<Response>;
    (req: NextRequest, ctx: ApiRouteContext): Promise<Response>;
  };
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.code,
          ...(error.details ? error.details : {}),
        },
      },
      { status: error.status },
    );
  }

  const prismaCode = (error as { code?: string })?.code;
  if (prismaCode === 'P2002') {
    return NextResponse.json(
      { error: { code: 'DUPLICATE_RECORD', message: 'DUPLICATE_RECORD' } },
      { status: 409 },
    );
  }

  console.error('Unhandled API error:', error);
  return NextResponse.json(
    { error: { code: 'INTERNAL_ERROR', message: 'INTERNAL_ERROR' } },
    { status: 500 },
  );
}

export async function parseJsonBody<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new ApiError(400, 'INVALID_JSON');
  }
}

export function newReference(prefix: string): string {
  const now = new Date();
  const day = now.toISOString().slice(0, 10).replace(/-/g, '');
  const suffix = randomBytes(5).toString('hex').toUpperCase();
  return `${prefix}-${day}-${suffix}`;
}

export function safeRedirectPath(value: unknown, fallback = '/dashboard'): string {
  if (typeof value !== 'string') return fallback;
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return fallback;
  return value;
}
