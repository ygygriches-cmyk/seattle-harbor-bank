import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { sha256, hashPassword } from '@/lib/crypto';
import { passwordSchema, fieldErrorsFromZod } from '@/lib/validation';
import { ApiError } from '@/lib/errors';
import { apiRoute, parseJsonBody } from '@/lib/api';
import { auditLog, clearSessionCookie } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (req) => {
  const body = await parseJsonBody<{ token?: unknown; password?: unknown }>(req);
  if (typeof body.token !== 'string' || !body.token) throw new ApiError(400, 'INVALID_TOKEN');
  const parsed = passwordSchema.safeParse(body.password);
  if (!parsed.success) throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors: fieldErrorsFromZod(parsed.error) });
  const passwordHash = await hashPassword(parsed.data);

  await db().$transaction(async (tx) => {
    const record = await tx.verificationToken.findUnique({ where: { tokenHash: sha256(body.token as string) } });
    if (!record || record.type !== 'PASSWORD_RESET' || record.usedAt || record.expiresAt <= new Date()) {
      throw new ApiError(400, 'INVALID_OR_EXPIRED_TOKEN');
    }
    const user = await tx.user.findUnique({ where: { id: record.userId || '' } });
    if (!user || user.status === 'SUSPENDED') throw new ApiError(400, 'INVALID_OR_EXPIRED_TOKEN');

    await tx.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        passwordChangedAt: new Date(),
        failedLoginAttempts: 0,
        lockedUntil: null,
        ...(user.status === 'LOCKED' && user.emailVerifiedAt ? { status: 'ACTIVE' } : {}),
      },
    });
    await tx.verificationToken.updateMany({
      where: { email: user.email, type: 'PASSWORD_RESET', usedAt: null },
      data: { usedAt: new Date() },
    });
    await tx.session.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await auditLog({ userId: user.id, action: 'PASSWORD_RESET_COMPLETED', entityType: 'User', entityId: user.id }, tx);
  });

  const res = NextResponse.json({ ok: true, redirectTo: '/login?reset=1' });
  clearSessionCookie(res);
  return res;
});
