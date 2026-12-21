import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { apiRoute } from '@/lib/api';
import { requireStepUp, auditLog } from '@/lib/auth';
import { revealCardDetails } from '@/lib/providers/cards';
import { ApiError } from '@/lib/errors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (req, ctx) => {
  const { user } = await requireStepUp(req);
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const card = await db().card.findFirst({ where: { id, userId: user.id } });
  if (!card) throw new ApiError(404, 'CARD_NOT_FOUND');
  if (!['ACTIVE', 'FROZEN'].includes(card.status) || !card.last4) throw new ApiError(409, 'CARD_NOT_ISSUED');

  const details = await revealCardDetails(card);
  await auditLog({
    userId: user.id,
    action: 'CARD_DETAILS_REVEALED',
    entityType: 'Card',
    entityId: card.id,
    metadata: { isSandbox: card.isSandbox }, // Never store PAN or CVV in audit logs.
  });

  const res = NextResponse.json({ ok: true, details, expiresInSeconds: 60 });
  res.headers.set('Cache-Control', 'no-store, private');
  res.headers.set('Pragma', 'no-cache');
  return res;
}, { csrf: false });
