import { NextResponse } from 'next/server';
import { apiRoute, ensureCsrfCookie } from '@/lib/api';
import { randomToken } from '@/lib/crypto';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async () => {
  const token = randomToken(24);
  const res = NextResponse.json({ csrfToken: token });
  ensureCsrfCookie(res, token);
  return res;
}, { csrf: false });
