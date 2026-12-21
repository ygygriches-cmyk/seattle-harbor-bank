import { db } from '@/lib/db';
import { hashPassword, verifyPassword } from '@/lib/crypto';
import { passwordSchema, fieldErrorsFromZod } from '@/lib/validation';
import { apiRoute, parseJsonBody } from '@/lib/api';
import { requireAuth, auditLog } from '@/lib/auth';
import { ApiError } from '@/lib/errors';
import { createNotification } from '@/lib/notifications';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (req) => {
  const { user, session } = await requireAuth(req);
  const body = await parseJsonBody<{ currentPassword?: unknown; newPassword?: unknown }>(req);
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
  if (!user.isSandbox && !(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new ApiError(401, 'INVALID_CURRENT_PASSWORD');
  }
  const parsed = passwordSchema.safeParse(newPassword);
  if (!parsed.success) throw new ApiError(400, 'VALIDATION_FAILED', { fieldErrors: fieldErrorsFromZod(parsed.error) });
  if (currentPassword === newPassword) throw new ApiError(400, 'PASSWORD_REUSED');

  const newHash = await hashPassword(newPassword);
  await db().$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { passwordHash: newHash, passwordChangedAt: new Date(), failedLoginAttempts: 0 },
    });
    await tx.session.updateMany({
      where: { userId: user.id, revokedAt: null, id: { not: session.id } },
      data: { revokedAt: new Date() },
    });
    await auditLog({ userId: user.id, action: 'PASSWORD_CHANGED', entityType: 'User', entityId: user.id }, tx);
    await createNotification(
      {
        userId: user.id,
        category: 'SECURITY',
        title: 'Password changed',
        body: 'Your password was updated. Other active sessions were signed out.',
        titleKey: 'notifPasswordTitle',
        bodyKey: 'notifPasswordBody',
        href: '/dashboard/security',
      },
      tx,
    );
  });
  return { ok: true };
});
