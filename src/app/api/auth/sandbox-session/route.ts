import { NextResponse } from 'next/server';
import { apiRoute, enforceRateLimit } from '@/lib/api';
import { createSessionForUser, setSessionCookie } from '@/lib/auth';
import { createSandboxExplorer } from '@/lib/sandbox';
import { isLocaleCode } from '@/lib/countries';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (req) => {
  await enforceRateLimit(req, 'sandbox-session', 10, 3600);
  const body = (await req.json().catch(() => ({}))) as { language?: unknown; country?: unknown };
  const language = typeof body.language === 'string' && isLocaleCode(body.language) ? body.language : 'en';
  const created = await createSandboxExplorer({ language });
  const { token } = await createSessionForUser(created.user.id, req, true);
  const res = NextResponse.json({ ok: true, redirectTo: '/dashboard' });
  setSessionCookie(res, token);
  return res;
});
