import { encryptField } from '@/lib/crypto';
import { db } from '@/lib/db';
import { apiRoute, parseJsonBody } from '@/lib/api';
import { requireAuth, auditLog } from '@/lib/auth';
import { cardIssuanceEnabledFor } from '@/lib/provider-config';
import { issueCardWithProvider } from '@/lib/providers/cards';
import { ApiError } from '@/lib/errors';
import { serializeCard } from '@/lib/cards';
import type { CardType } from '@/generated/prisma/enums';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TYPES = new Set(['DEBIT', 'VIRTUAL', 'PHYSICAL']);

export const GET = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  const cards = await db().card.findMany({
    where: { userId: user.id },
    include: { account: { select: { name: true, accountNumber: true } } },
    orderBy: { createdAt: 'desc' },
  });
  return {
    cards: cards.map(serializeCard),
    cardIssuanceEnabled: cardIssuanceEnabledFor(user),
    userIsSandbox: user.isSandbox,
  };
}, { csrf: false });

export const POST = apiRoute(async (req) => {
  const { user } = await requireAuth(req);
  const body = await parseJsonBody<Record<string, unknown>>(req);
  const type = typeof body.type === 'string' && TYPES.has(body.type) ? (body.type as CardType) : null;
  if (!type) throw new ApiError(400, 'INVALID_CARD_TYPE');
  const accountId = typeof body.accountId === 'string' ? body.accountId : '';
  const account = await db().account.findFirst({ where: { id: accountId, userId: user.id, status: 'ACTIVE' } });
  if (!account) throw new ApiError(400, 'ACCOUNT_REQUIRED');
  const nickname = typeof body.nickname === 'string' ? body.nickname.trim().slice(0, 40) || null : null;

  const defaultLimits = { dailyLimitCents: 200000n, monthlyLimitCents: 1000000n };

  if (!cardIssuanceEnabledFor(user)) {
    // Record a pending application only. It is never shown or described as issued.
    const pending = await db().card.create({
      data: {
        userId: user.id,
        accountId: account.id,
        type,
        cardholderName: user.fullName,
        nickname,
        status: 'PENDING',
        brand: 'Harbor (unissued)',
        last4: null,
        expiryMonth: null,
        expiryYear: null,
        isSandbox: false,
      },
      include: { account: { select: { name: true, accountNumber: true } } },
    });
    await auditLog({
      userId: user.id,
      action: 'CARD_REQUEST_RECORDED_UNISSUED',
      entityType: 'Card',
      entityId: pending.id,
      metadata: { status: 'PENDING', issued: false },
    });
    return { ok: true, card: serializeCard(pending), notice: 'CARD_PROVIDER_NOT_CONFIGURED' };
  }

  const issued = await issueCardWithProvider({
    type,
    cardholderName: user.fullName,
    currency: account.currency,
    dailyLimitCents: defaultLimits.dailyLimitCents,
    monthlyLimitCents: defaultLimits.monthlyLimitCents,
    allowSandbox: user.isSandbox,
  });

  const card = await db().card.create({
    data: {
      userId: user.id,
      accountId: account.id,
      type,
      cardholderName: user.fullName,
      nickname,
      brand: issued.brand,
      last4: issued.last4,
      expiryMonth: issued.expiryMonth,
      expiryYear: issued.expiryYear,
      status: issued.status,
      provider: issued.provider,
      providerCardId: issued.providerCardId,
      sandboxDetailsEnc: issued.sandboxDetails ? encryptField(issued.sandboxDetails) : null,
      isSandbox: issued.isSandbox,
      issuedAt: issued.status === 'ACTIVE' ? new Date() : null,
    },
    include: { account: { select: { name: true, accountNumber: true } } },
  });
  await auditLog({
    userId: user.id,
    action: 'CARD_ISSUED_BY_PROVIDER',
    entityType: 'Card',
    entityId: card.id,
    metadata: { isSandbox: card.isSandbox, status: card.status, type: card.type },
  });
  return { ok: true, card: serializeCard(card), notice: null };
});
