import QRCode from 'qrcode';
import { db } from '@/lib/db';
import { encryptField, generateTwoFactorSecret } from '@/lib/crypto';
import { apiRoute } from '@/lib/api';
import { requireAuth } from '@/lib/auth';
import { ApiError } from '@/lib/errors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  if (user.twoFactorEnabled) throw new ApiError(409, '2FA_ALREADY_ENABLED');
  const secret = generateTwoFactorSecret();
  const issuer = 'Seattle Harbor Bank';
  const otpauthUrl = `otpauth://totp/${encodeURIComponent(`${issuer}:${user.email}`)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&period=30&digits=6`;
  await db().user.update({
    where: { id: user.id },
    data: { twoFactorSecretEnc: encryptField(secret) },
  });
  const qrCode = await QRCode.toDataURL(otpauthUrl, { margin: 2, width: 240 });
  return { secret, otpauthUrl, qrCode };
});
