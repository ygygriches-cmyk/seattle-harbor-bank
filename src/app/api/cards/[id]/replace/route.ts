import { encryptField } from '@/lib/crypto';
import { db } from '@/lib/db';
import { apiRoute, parseJsonBody } from '@/lib/api';
import { requireAuth, auditLog } from '@/lib/auth';
import { replaceCardAtProvider } from '@/lib/providers/cards';
import { ApiError } from '@/lib/errors';
import { serializeCard } from '@/lib/cards';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (req, ctx) => {
  const { user } = await requireAuth(req);
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const card = await db().card.findFirst({ where: { id, userId: user.id } });
  if (!card) throw new ApiError(404, 'CARD_NOT_FOUND');
  if (!['ACTIVE', 'FROZEN'].includes(card.status)) throw new ApiError(409, 'CARD_NOT_ISSUED');
  const body = await parseJsonBody<{ reason?: unknown }>(req);
  const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
  if (reason.length < 3) throw new ApiError(400, 'INVALID_REPLACEMENT_REASON');

  const issued = await replaceCardAtProvider(card, reason);

  const newCard = await db().$transaction(async (tx) => {
    await tx.card.update({
      where: { id: card.id },
      data: { status: 'REPLACED', frozenAt: null },
    });
    return tx.card.create({
      data: {
        userId: user.id,
        accountId: card.accountId,
        type: card.type,
        cardholderName: card.cardholderName,
        nickname: card.nickname,
        brand: issued.brand,
        last4: issued.last4,
        expiryMonth: issued.expiryMonth,
        expiryYear: issued.expiryYear,
        status: issued.status,
        provider: issued.provider,
        providerCardId: issued.providerCardId,
        sandboxDetailsEnc: issued.sandboxDetails ? encryptField(issued.sandboxDetails) : null,
        dailyLimitCents: card.dailyLimitCents,
        monthlyLimitCents: card.monthlyLimitCents,
        atmLimitCents: card.atmLimitCents,
        onlineEnabled: card.onlineEnabled,
        internationalEnabled: card.internationalEnabled,
        contactlessEnabled: card.contactlessEnabled,
        isSandbox: issued.isSandbox,
        replacedCardId: card.id,
        issuedAt: issued.status === 'ACTIVE' ? new Date() : null,
      },
      include: { account: { select: { name: true, accountNumber: true } } },
    });
  });

  await auditLog({
    userId: user.id,
    action: 'CARD_REPLACED_BY_PROVIDER',
    entityType: 'Card',
    entityId: newCard.id,
    metadata: { previousCardId: card.id, isSandbox: newCard.isSandbox, reason: reason.slice(0, 60) },
  });

  return { ok: true, card: serializeCard(newCard) };
});
