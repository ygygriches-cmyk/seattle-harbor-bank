import { db } from '@/lib/db';
import { randomToken } from '@/lib/crypto';
import { apiRoute, parseJsonBody } from '@/lib/api';
import { requireAuth } from '@/lib/auth';
import { ApiError } from '@/lib/errors';
import { isSandboxAllowed } from '@/lib/provider-config';
import { handleBankingWebhook, signWebhookPayload } from '@/lib/webhooks';
import { serializePayment } from '@/lib/payments';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (req, ctx) => {
  const { user } = await requireAuth(req);
  if (!user.isSandbox || !isSandboxAllowed()) throw new ApiError(403, 'SANDBOX_ONLY');
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const body = await parseJsonBody<{ outcome?: unknown }>(req);
  const outcome = body.outcome === 'failed' ? 'failed' : 'settled';

  const order = await db().paymentOrder.findFirst({ where: { id, userId: user.id, isSandbox: true } });
  if (!order) throw new ApiError(404, 'PAYMENT_NOT_FOUND');

  const payload = JSON.stringify({
    id: `sbx_evt_${randomToken(12)}`,
    type: outcome === 'failed' ? 'payment.failed' : 'payment.settled',
    orderId: order.id,
    providerReference: order.providerReference,
    reasonCode: outcome === 'failed' ? 'sbx_simulated_decline' : undefined,
  });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = signWebhookPayload(payload, timestamp, true);
  const webhookResult = await handleBankingWebhook({ rawBody: payload, signature, timestamp });
  const updated = await db().paymentOrder.findUniqueOrThrow({
    where: { id: order.id },
    include: { account: true, beneficiary: true },
  });
  return { ok: true, webhookResult, payment: serializePayment(updated) };
});
