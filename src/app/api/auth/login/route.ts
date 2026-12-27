import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db';
import { verifyPassword, randomToken, sha256 } from '@/lib/crypto';
import { emailSchema } from '@/lib/validation';
import { ApiError } from '@/lib/errors';
import {
  apiRoute,
  clientIp,
  enforceRateLimit,
  getClientUserAgent,
  parseJsonBody,
  safeRedirectPath,
} from '@/lib/api';
import {
  createSessionForUser,
  setSessionCookie,
  auditLog,
  MFA_TICKET_COOKIE,
} from '@/lib/auth';
import { createNotification } from '@/lib/notifications';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const DUMMY_HASH = bcrypt.hashSync(
  'shb-dummy-constant-time-verification',
  12,
);
export const POST = apiRoute(async (req) => {
  const body = await parseJsonBody<{
    email?: unknown;
    password?: unknown;
    next?: unknown;
  }>(req);
  const rawEmail =
    typeof body.email === 'string'
      ? body.email.trim().toLowerCase()
      : '';
  const password =
    typeof body.password === 'string'
      ? body.password
      : '';
  await enforceRateLimit(req, 'login-ip', 80, 900);
  await enforceRateLimit(
    req,
    'login-email',
    20,
    900,
    sha256(rawEmail),
  );
  const emailParsed = emailSchema.safeParse(rawEmail);
  if (!emailParsed.success || password.length > 200) {
    throw new ApiError(401, 'INVALID_CREDENTIALS');
  }
  const email = emailParsed.data;
  const user = await db().user.findUnique({
    where: { email },
  });
  const validPassword = await verifyPassword(
    password || 'empty-password-value',
    user?.passwordHash || DUMMY_HASH,
  );
  if (!user || !validPassword) {
    if (user) {
      await db().user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: { increment: 1 },
        },
      });
      const updatedUser = await db().user.findUnique({
        where: { id: user.id },
        select: {
          failedLoginAttempts: true,
        },
      });
      if (updatedUser && updatedUser.failedLoginAttempts >= 6) {
        await db().user.update({
          where: { id: user.id },
          data: {
            lockedUntil: new Date(Date.now() + 15 * 60_000),
          },
        });
      }
    }
    throw new ApiError(401, 'INVALID_CREDENTIALS');
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw new ApiError(423, 'ACCOUNT_LOCKED');
  }
  if (user.status === 'SUSPENDED') {
    throw new ApiError(403, 'ACCOUNT_SUSPENDED');
  }
  if (user.phoneVerificationRequired && !user.phoneVerifiedAt) {
    throw new ApiError(403, 'PHONE_NOT_VERIFIED');
  }
  if (
    !user.emailVerifiedAt ||
    user.status === 'PENDING_VERIFICATION'
  ) {
    throw new ApiError(403, 'EMAIL_NOT_VERIFIED');
  }
  if (user.status !== 'ACTIVE') {
    throw new ApiError(403, 'ACCOUNT_SUSPENDED');
  }
  if (user.twoFactorEnabled) {
    const ticket = randomToken(32);
    await db().mfaTicket.create({
      data: {
        userId: user.id,
        tokenHash: sha256(ticket),
        expiresAt: new Date(Date.now() + 5 * 60_000),
      },
    });
    const res = NextResponse.json({
      requiresTwoFactor: true,
    });
    res.cookies.set(MFA_TICKET_COOKIE, ticket, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 300,
    });
    return res;
  }
  const { token, session } = await createSessionForUser(
    user.id,
    req,
    true,
  );
  await db().user.update({
    where: { id: user.id },
    data: {
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: new Date(),
    },
  });
  await auditLog({
    userId: user.id,
    action: 'LOGIN_SUCCESS',
    entityType: 'Session',
    entityId: session.id,
    ipAddress: clientIp(req),
    userAgent: getClientUserAgent(req),
  });
  if (user.notifySecurity) {
    await createNotification({
      userId: user.id,
      category: 'SECURITY',
      title: 'New sign-in',
      body: 'A successful sign-in was recorded on your account.',
      titleKey: 'notifLoginTitle',
      bodyKey: 'notifLoginBody',
      href: '/dashboard/security',
    });
  }
  const res = NextResponse.json({
    ok: true,
    redirectTo: safeRedirectPath(
      body.next,
      '/dashboard',
    ),
  });
  setSessionCookie(res, token);
  return res;
});
