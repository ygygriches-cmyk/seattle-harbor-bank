import { db } from '@/lib/db';
import { decryptField, verifyPassword, verifyTotp } from '@/lib/crypto';
import { apiRoute, enforceRateLimit, parseJsonBody } from '@/lib/api';
import { requireAuth } from '@/lib/auth';
import { ApiError } from '@/lib/errors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (req) => {
  const { user, session } = await requireAuth(req);
  await enforceRateLimit(req, 'step-up', 12, 900, session.id);
  const body = await parseJsonBody<{ password?: unknown; code?: unknown; sandboxConfirm?: unknown }>(req);
  const password = typeof body.password === 'string' ? body.password : '';
  const code = typeof body.code === 'string' ? body.code.trim() : '';
  if (user.isSandbox) {
    if (user.twoFactorEnabled) {
      if (!user.twoFactorSecretEnc || !verifyTotp(code, decryptField(user.twoFactorSecretEnc))) {
        throw new ApiError(400, 'INVALID_2FA_CODE');
      }
    } else if (body.sandboxConfirm !== true) {
      throw new ApiError(400, 'SANDBOX_CONFIRM_REQUIRED');
    }
  } else {
    if (!(await verifyPassword(password, user.passwordHash))) throw new ApiError(401, 'INVALID_CURRENT_PASSWORD');
    if (user.twoFactorEnabled) {
      if (!user.twoFactorSecretEnc || !verifyTotp(code, decryptField(user.twoFactorSecretEnc))) {
        throw new ApiError(400, 'INVALID_2FA_CODE');
      }
    }
  }
  await db().session.update({ where: { id: session.id }, data: { stepUpAt: new Date() } });
  return { ok: true, expiresInSeconds: 300 };
});
