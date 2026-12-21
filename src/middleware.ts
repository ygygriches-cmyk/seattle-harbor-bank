import { NextRequest, NextResponse } from 'next/server';

// Keep middleware Edge-safe: never import Prisma, pg, or Node crypto modules here.
const SESSION_COOKIE = 'shb_session';

export function middleware(req: NextRequest) {
  const isDashboard = req.nextUrl.pathname === '/dashboard' || req.nextUrl.pathname.startsWith('/dashboard/');
  if (isDashboard && !req.cookies.has(SESSION_COOKIE)) {
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('next', req.nextUrl.pathname + req.nextUrl.search);
    return withSecurityHeaders(NextResponse.redirect(loginUrl), req);
  }
  return withSecurityHeaders(NextResponse.next(), req);
}

function withSecurityHeaders(res: NextResponse, _req: NextRequest) {
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('X-Frame-Options', 'DENY');
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  if (process.env.NODE_ENV === 'production') {
    res.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');
  }
  // Allow the 30-minute idle session warning / secure cookie behavior while keeping Next.js scripts functional.
  const csp = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `img-src 'self' data: blob: https:`,
    "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    process.env.NODE_ENV === 'production'
      ? "script-src 'self' 'unsafe-inline'"
      : "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "connect-src 'self' ws: wss:",
  ].join('; ');
  res.headers.set('Content-Security-Policy', csp);
  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg).*)'],
};
