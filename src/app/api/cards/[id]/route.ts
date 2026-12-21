import { db } from '@/lib/db';
import { apiRoute, parseJsonBody } from '@/lib/api';
import { requireAuth, auditLog } from '@/lib/auth';
import { ApiError } from '@/lib/errors';
import { updateCardAtProvider, type CardControlPatch } from '@/lib/providers/cards';
import { parseNonNegativeAmountToCents } from '@/lib/format';
import { serializeCard } from '@/lib/cards';
import { createNotification } from '@/lib/notifications';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const PATCH = apiRoute(async (req, ctx) => {
  const { user } = await requireAuth(req);
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const card = await db().card.findFirst({
    where: { id, userId: user.id },
    include: { account: { select: { name: true, accountNumber: true } } },
  });
  if (!card) throw new ApiError(404, 'CARD_NOT_FOUND');
  const body = await parseJsonBody<Record<string, unknown>>(req);

  const patch: CardControlPatch = {};
  const updateData: Record<string, unknown> = {};
  const isToggleChange =
    body.dailyLimitCents !== undefined ||
    body.monthlyLimitCents !== undefined ||
    body.atmLimitCents !== undefined ||
    body.onlineEnabled !== undefined ||
    body.internationalEnabled !== undefined ||
    body.contactlessEnabled !== undefined ||
    body.nickname !== undefined;

  if (body.action === 'freeze' || body.action === 'unfreeze') {
    if (body.action === 'freeze' && card.status !== 'ACTIVE') throw new ApiError(409, 'CARD_NOT_ACTIVE');
    if (body.action === 'unfreeze' && card.status !== 'FROZEN') throw new ApiError(409, 'CARD_NOT_FROZEN');
    patch.status = body.action === 'freeze' ? 'FROZEN' : 'ACTIVE';
    updateData.status = patch.status;
    updateData.frozenAt = patch.status === 'FROZEN' ? new Date() : null;
  } else if (!isToggleChange) {
    throw new ApiError(400, 'INVALID_ACTION');
  }

  if (isToggleChange) {
    if (!['ACTIVE', 'FROZEN'].includes(card.status)) throw new ApiError(409, 'CARD_NOT_ISSUED');
    if (body.dailyLimitCents !== undefined) {
      const v = parseNonNegativeAmountToCents(body.dailyLimitCents as string | number);
      if (v === null) throw new ApiError(400, 'INVALID_LIMIT');
      patch.dailyLimitCents = v;
      updateData.dailyLimitCents = v;
    }
    if (body.monthlyLimitCents !== undefined) {
      const v = parseNonNegativeAmountToCents(body.monthlyLimitCents as string | number);
      if (v === null) throw new ApiError(400, 'INVALID_LIMIT');
      patch.monthlyLimitCents = v;
      updateData.monthlyLimitCents = v;
    }
    if (body.atmLimitCents !== undefined) {
      const v = parseNonNegativeAmountToCents(body.atmLimitCents as string | number);
      if (v === null) throw new ApiError(400, 'INVALID_LIMIT');
      patch.atmLimitCents = v;
      updateData.atmLimitCents = v;
    }
    for (const key of ['onlineEnabled', 'internationalEnabled', 'contactlessEnabled'] as const) {
      if (body[key] !== undefined) {
        if (typeof body[key] !== 'boolean') throw new ApiError(400, 'INVALID_SETTING');
        patch[key] = body[key] as boolean;
        updateData[key] = body[key];
      }
    }
  }

  if (Object.keys(patch).length) {
    await updateCardAtProvider(card, patch);
  }

  if (body.nickname !== undefined && typeof body.nickname === 'string') {
    updateData.nickname = body.nickname.trim().slice(0, 40) || null;
  }

  const updated = await db().card.update({
    where: { id: card.id },
    data: updateData as never,
    include: { account: { select: { name: true, accountNumber: true } } },
  });

  await auditLog({
    userId: user.id,
    action: patch.status ? `CARD_${patch.status}` : 'CARD_SETTINGS_UPDATED',
    entityType: 'Card',
    entityId: card.id,
    metadata: {
      ...(patch.status ? { status: patch.status } : {}),
      ...(patch.dailyLimitCents !== undefined ? { dailyLimitCents: patch.dailyLimitCents.toString() } : {}),
    },
  });

  if (patch.status) {
    await createNotification({
      userId: user.id,
      category: 'SECURITY',
      title: patch.status === 'FROZEN' ? 'Card frozen' : 'Card unfrozen',
      body: 'Your card status was updated with your card provider.',
      titleKey: patch.status === 'FROZEN' ? 'notifCardFrozenTitle' : 'notifCardUnfrozenTitle',
      bodyKey: patch.status === 'FROZEN' ? 'notifCardFrozenBody' : 'notifCardUnfrozenBody',
      href: '/dashboard/cards',
    });
  }

  return { ok: true, card: serializeCard(updated) };
});
