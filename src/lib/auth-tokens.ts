import { db } from './db';
import { randomToken, sha256 } from './crypto';
import type { VerificationType } from '@/generated/prisma/enums';

export async function issueVerificationToken(params: {
  userId: string | null;
  email: string;
  type: VerificationType;
}): Promise<string> {
  const token = randomToken(32);
  const now = new Date();
  await db().verificationToken.updateMany({
    where: { email: params.email, type: params.type, usedAt: null },
    data: { usedAt: now },
  });
  await db().verificationToken.create({
    data: {
      userId: params.userId,
      email: params.email,
      type: params.type,
      tokenHash: sha256(token),
      expiresAt: new Date(now.getTime() + 30 * 60_000),
    },
  });
  return token;
}
