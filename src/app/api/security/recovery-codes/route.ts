import { db } from '@/lib/db';
import { sha256, generateRecoveryCodes, decryptField, verifyTotp } from '@/lib/crypto';
import { apiRoute, parseJsonBody } from '@/lib/api';
import { requireAuth, auditLog } from '@/lib/auth';
import { ApiError } from '@/lib/errors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  if (!user.twoFactorEnabled || !user.twoFactorSecretEnc) throw new ApiError(400, '2FA_NOT_ENABLED');
  const body = await parseJsonBody<{ code?: unknown }>(req);
  if (!verifyTotp(String(body.code || '').replace(/\s+/g, ''), decryptField(user.twoFactorSecretEnc))) {
    throw new ApiError(400, 'INVALID_2FA_CODE');
  }
  const codes = generateRecoveryCodes(10);
  await db().$transaction(async (tx) => {
    await tx.recoveryCode.deleteMany({ where: { userId: user.id } });
    await tx.recoveryCode.createMany({ data: codes.map((c) => ({ userId: user.id, codeHash: sha256(c) })) });
    await auditLog({ userId: user.id, action: 'RECOVERY_CODES_REGENERATED', entityType: 'User', entityId: user.id }, tx);
  });
  return { ok: true, recoveryCodes: codes };
});
