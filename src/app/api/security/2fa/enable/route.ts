import { db } from '@/lib/db';
import { decryptField, verifyTotp, generateRecoveryCodes, sha256 } from '@/lib/crypto';
import { apiRoute, parseJsonBody } from '@/lib/api';
import { requireAuth, auditLog } from '@/lib/auth';
import { ApiError } from '@/lib/errors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  const body = await parseJsonBody<{ code?: unknown }>(req);
  const code = typeof body.code === 'string' ? body.code.replace(/\s+/g, '') : '';
  if (user.twoFactorEnabled) throw new ApiError(409, '2FA_ALREADY_ENABLED');
  if (!user.twoFactorSecretEnc) throw new ApiError(400, '2FA_SETUP_REQUIRED');
  if (!verifyTotp(code, decryptField(user.twoFactorSecretEnc))) {
    throw new ApiError(400, 'INVALID_2FA_CODE');
  }

  const codes = generateRecoveryCodes(10);
  await db().$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { twoFactorEnabled: true },
    });
    // Ensure session step-up is fresh after enabling MFA.
    await tx.recoveryCode.deleteMany({ where: { userId: user.id } });
    await tx.recoveryCode.createMany({
      data: codes.map((c) => ({ userId: user.id, codeHash: sha256(c) })),
    });
    await auditLog({ userId: user.id, action: '2FA_ENABLED', entityType: 'User', entityId: user.id }, tx);
  });
  return { ok: true, recoveryCodes: codes };
});
