import { db } from '@/lib/db';
import { ApiError } from '@/lib/errors';
import { apiRoute, enforceRateLimit, parseJsonBody } from '@/lib/api';
import { emailSchema } from '@/lib/validation';
import { checkPhoneVerification } from '@/lib/phone-verification';
import { auditLog } from '@/lib/auth';
import { createNotification } from '@/lib/notifications';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (req) => {
  const body = await parseJsonBody<{ email?: unknown; code?: unknown }>(req);
  await enforceRateLimit(req, 'verify-phone', 8, 900);
  const parsedEmail = emailSchema.safeParse(body.email);
  const code = typeof body.code === 'string' ? body.code.trim() : '';
  if (!parsedEmail.success || !/^\d{6}$/.test(code)) throw new ApiError(400, 'INVALID_VERIFICATION_CODE');

  const user = await db().user.findUnique({ where: { email: parsedEmail.data } });
  if (!user || !user.phoneVerificationRequired || (user.status !== 'PENDING_VERIFICATION' && user.status !== 'ACTIVE')) {
    throw new ApiError(400, 'INVALID_VERIFICATION_CODE');
  }
  if (user.phoneVerifiedAt) return { ok: true, accountReady: user.emailVerifiedAt !== null };

  const approved = await checkPhoneVerification(user.phone, code);
  if (!approved) throw new ApiError(400, 'INVALID_VERIFICATION_CODE');

  const now = new Date();
  const updated = await db().$transaction(async (tx) => {
    const current = await tx.user.update({
      where: { id: user.id },
      data: {
        phoneVerifiedAt: now,
        ...(user.emailVerifiedAt ? { status: 'ACTIVE', failedLoginAttempts: 0, lockedUntil: null } : {}),
      },
    });
    await auditLog(
      { userId: user.id, action: 'PHONE_VERIFIED', entityType: 'User', entityId: user.id },
      tx,
    );
    if (user.emailVerifiedAt) {
      await createNotification({
        userId: user.id,
        category: 'ACCOUNT',
        title: 'Welcome to Seattle Harbor Bank',
        body: 'Your email address and phone number are verified. Your account setup is complete.',
        titleKey: 'notifWelcomeTitle',
        bodyKey: 'notifWelcomeBody',
        href: '/dashboard',
      }, tx);
    }
    return current;
  });
  return { ok: true, accountReady: Boolean(updated.emailVerifiedAt && updated.phoneVerifiedAt) };
});
