import { db } from '@/lib/db';
import { sha256 } from '@/lib/crypto';
import { ApiError } from '@/lib/errors';
import { apiRoute, parseJsonBody } from '@/lib/api';
import { auditLog } from '@/lib/auth';
import { createNotification } from '@/lib/notifications';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (req) => {
  const body = await parseJsonBody<{ token?: unknown }>(req);
  if (typeof body.token !== 'string' || body.token.length < 10) throw new ApiError(400, 'INVALID_TOKEN');

  await db().$transaction(async (tx) => {
    const record = await tx.verificationToken.findUnique({ where: { tokenHash: sha256(body.token as string) } });
    if (!record || record.type !== 'EMAIL_VERIFICATION' || record.usedAt || record.expiresAt <= new Date()) {
      throw new ApiError(400, 'INVALID_OR_EXPIRED_TOKEN');
    }
    const user = await tx.user.findUnique({ where: { id: record.userId || '' } });
    if (!user || user.status === 'SUSPENDED') throw new ApiError(400, 'INVALID_OR_EXPIRED_TOKEN');

    await tx.user.update({
      where: { id: user.id },
      data: { emailVerifiedAt: user.emailVerifiedAt || new Date(), status: 'ACTIVE', failedLoginAttempts: 0, lockedUntil: null },
    });
    await tx.verificationToken.updateMany({
      where: { email: user.email, type: 'EMAIL_VERIFICATION', usedAt: null },
      data: { usedAt: new Date() },
    });
    if (!user.emailVerifiedAt) {
      await createNotification(
        {
          userId: user.id,
          category: 'ACCOUNT',
          title: 'Welcome to Seattle Harbor Bank',
          body: 'Your email is verified and your personal ledger account is ready.',
          titleKey: 'notifWelcomeTitle',
          bodyKey: 'notifWelcomeBody',
          href: '/dashboard',
        },
        tx,
      );
    }
    await auditLog({ userId: user.id, action: 'EMAIL_VERIFIED', entityType: 'User', entityId: user.id }, tx);
  });

  return { ok: true, redirectTo: '/login?verified=1' };
});
