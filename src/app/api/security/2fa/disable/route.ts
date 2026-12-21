import { db } from '@/lib/db';
import { decryptField, verifyPassword, verifyTotp } from '@/lib/crypto';
import { apiRoute, parseJsonBody } from '@/lib/api';
import { requireAuth, auditLog } from '@/lib/auth';
import { ApiError } from '@/lib/errors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  const body = await parseJsonBody<{ password?: unknown; code?: unknown }>(req);
  const password = typeof body.password === 'string' ? body.password : '';
  const code = typeof body.code === 'string' ? body.code.replace(/\s+/g, '') : '';
  if (!user.twoFactorEnabled || !user.twoFactorSecretEnc) throw new ApiError(400, '2FA_NOT_ENABLED');
  if (!user.isSandbox && !(await verifyPassword(password, user.passwordHash))) throw new ApiError(401, 'INVALID_CURRENT_PASSWORD');
  if (!verifyTotp(code, decryptField(user.twoFactorSecretEnc))) throw new ApiError(400, 'INVALID_2FA_CODE');

  await db().$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { twoFactorEnabled: false, twoFactorSecretEnc: null },
    });
    await tx.recoveryCode.deleteMany({ where: { userId: user.id } });
    await auditLog({ userId: user.id, action: '2FA_DISABLED', entityType: 'User', entityId: user.id }, tx);
  });
  return { ok: true };
});
