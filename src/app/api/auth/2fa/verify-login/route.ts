import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { decryptField, sha256, verifyTotp } from '@/lib/crypto';
import { ApiError } from '@/lib/errors';
import { apiRoute, clientIp, enforceRateLimit, getClientUserAgent, parseJsonBody, safeRedirectPath } from '@/lib/api';
import { readCookie } from '@/lib/api';
import { createSessionForUser, setSessionCookie, auditLog, MFA_TICKET_COOKIE, SESSION_COOKIE } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (req) => {
  const body = await parseJsonBody<{ code?: unknown; next?: unknown }>(req);
  const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
  const rawTicket = readCookie(req, MFA_TICKET_COOKIE);
  if (!rawTicket) throw new ApiError(401, 'MFA_SESSION_EXPIRED');
  await enforceRateLimit(req, 'mfa-login', 15, 600, sha256(rawTicket));

  const ticket = await db().mfaTicket.findUnique({
    where: { tokenHash: sha256(rawTicket) },
    include: { user: true },
  });
  if (!ticket || ticket.consumedAt || ticket.expiresAt <= new Date() || ticket.attempts >= 6) {
    throw new ApiError(401, 'MFA_SESSION_EXPIRED');
  }
  const user = ticket.user;
  if (!user.twoFactorEnabled || !user.twoFactorSecretEnc || user.status !== 'ACTIVE') {
    throw new ApiError(401, 'MFA_SESSION_EXPIRED');
  }

  let valid = false;
  if (/^\d{6}$/.test(code)) {
    valid = verifyTotp(code, decryptField(user.twoFactorSecretEnc));
  } else if (code.includes('-')) {
    const recovery = await db().recoveryCode.findFirst({
      where: { userId: user.id, codeHash: sha256(code), usedAt: null },
    });
    if (recovery) {
      valid = true;
      await db().recoveryCode.update({ where: { id: recovery.id }, data: { usedAt: new Date() } });
    }
  }

  if (!valid) {
    await db().mfaTicket.update({ where: { id: ticket.id }, data: { attempts: { increment: 1 } } });
    throw new ApiError(401, 'INVALID_2FA_CODE');
  }

  await db().mfaTicket.update({ where: { id: ticket.id }, data: { consumedAt: new Date() } });
  await db().user.update({
    where: { id: user.id },
    data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
  });
  const { token, session } = await createSessionForUser(user.id, req, true);
  await auditLog({
    userId: user.id,
    action: 'LOGIN_MFA_SUCCESS',
    entityType: 'Session',
    entityId: session.id,
    ipAddress: clientIp(req),
    userAgent: getClientUserAgent(req),
  });

  const res = NextResponse.json({ ok: true, redirectTo: safeRedirectPath(body.next, '/dashboard') });
  setSessionCookie(res, token);
  res.cookies.set(MFA_TICKET_COOKIE, '', { maxAge: 0, path: '/' });
  void SESSION_COOKIE;
  return res;
});
