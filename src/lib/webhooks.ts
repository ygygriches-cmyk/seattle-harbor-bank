import { db } from './db';
import { hmacSha256Hex, safeEqual } from './crypto';
import { ApiError } from './errors';
import { ensureClearingLedger, postJournalTx } from './ledger';
import { auditLog } from './auth';
import { createNotification } from './notifications';
import { getWebhookSecret } from './provider-config';
import type { PaymentKind, TransactionKind } from '@/generated/prisma/enums';

const REPLAY_WINDOW_SECONDS = 5 * 60;

export function signWebhookPayload(rawBody: string, timestamp: string, isSandbox = false): string {
  const secret = getWebhookSecret(isSandbox);
  if (!secret) throw new Error('Webhook signing secret is not configured.');
  return hmacSha256Hex(secret, `${timestamp}.${rawBody}`);
}

export function verifyWebhookSignature(rawBody: string, timestamp: string | null, signature: string | null, isSandboxHint = false): void {
  const secret = getWebhookSecret(isSandboxHint);
  if (!secret) throw new ApiError(503, 'WEBHOOK_NOT_CONFIGURED');
  if (!timestamp || !signature) throw new ApiError(401, 'INVALID_WEBHOOK_SIGNATURE');
  const seconds = Number(timestamp);
  if (!Number.isFinite(seconds) || Math.abs(Date.now() / 1000 - seconds) > REPLAY_WINDOW_SECONDS) {
    throw new ApiError(401, 'WEBHOOK_EXPIRED');
  }
  const cleanSig = signature.replace(/^sha256=/, '').trim().toLowerCase();
  const expected = hmacSha256Hex(secret, `${timestamp}.${rawBody}`).toLowerCase();
  if (!safeEqual(cleanSig, expected)) throw new ApiError(401, 'INVALID_WEBHOOK_SIGNATURE');
}

function journalKindForPayment(kind: PaymentKind): TransactionKind {
  if (kind === 'DEPOSIT') return 'DEPOSIT';
  if (kind === 'WITHDRAWAL') return 'WITHDRAWAL';
  if (kind === 'BILL_PAYMENT') return 'BILL_PAYMENT';
  return 'EXTERNAL_TRANSFER';
}

export type WebhookEnvelope = {
  id: string;
  type: 'payment.settled' | 'payment.failed' | 'beneficiary.verified';
  orderId?: string;
  providerReference?: string;
  beneficiaryId?: string;
  providerBeneficiaryId?: string;
  reasonCode?: string;
};

export async function handleBankingWebhook(params: {
  rawBody: string;
  signature: string | null;
  timestamp: string | null;
}) {
  verifyWebhookSignature(params.rawBody, params.timestamp, params.signature, true);
  let event: WebhookEnvelope;
  try {
    event = JSON.parse(params.rawBody) as WebhookEnvelope;
  } catch {
    throw new ApiError(400, 'INVALID_JSON');
  }
  if (!event.id || !event.type) throw new ApiError(400, 'INVALID_WEBHOOK_PAYLOAD');

  if (event.type === 'payment.settled' || event.type === 'payment.failed') {
    const result = await db().$transaction(async (tx) => {
      const where = event.orderId
        ? { id: event.orderId }
        : event.providerReference
          ? { providerReference: event.providerReference }
          : null;
      if (!where) throw new ApiError(400, 'INVALID_WEBHOOK_PAYLOAD');

      const found = await tx.paymentOrder.findFirst({ where });
      if (!found) throw new ApiError(404, 'PAYMENT_NOT_FOUND');

      const locked = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "PaymentOrder" WHERE "id" = ${found.id} FOR UPDATE`;
      void locked;
      const order = await tx.paymentOrder.findUniqueOrThrow({
        where: { id: found.id },
        include: { account: { include: { ledgerAccount: true } } },
      });

      if (event.type === 'payment.settled') {
        if (order.status === 'SETTLED') return { applied: false, order };
        if (order.status === 'FAILED' || order.status === 'CANCELLED') {
          throw new ApiError(409, 'INVALID_PAYMENT_STATE');
        }

        const clearing = await ensureClearingLedger(tx);
        const outgoing = order.kind !== 'DEPOSIT';
        const kindLabel =
          order.kind === 'DEPOSIT'
            ? 'Verified external deposit'
            : order.kind === 'BILL_PAYMENT'
              ? 'Bill payment settled by provider'
              : order.kind === 'EXTERNAL_TRANSFER'
                ? 'External transfer settled by provider'
                : 'Verified external withdrawal';

        const entry = await postJournalTx(
          {
            kind: journalKindForPayment(order.kind),
            description: kindLabel,
            currency: order.currency,
            isSandbox: order.isSandbox,
            provider: order.provider || 'banking-provider',
            providerReference: order.providerReference || `webhook:${event.id}`,
            metadata: {
              paymentOrderId: order.id,
              webhookEventId: event.id,
            },
            lines: outgoing
              ? [
                  {
                    ledgerAccountId: order.account.ledgerAccountId,
                    direction: 'DEBIT',
                    amountCents: order.amountCents,
                    memo: order.memo || `${kindLabel} ••${order.account.accountNumber.slice(-4)}`,
                  },
                  {
                    ledgerAccountId: clearing.id,
                    direction: 'CREDIT',
                    amountCents: order.amountCents,
                  },
                ]
              : [
                  {
                    ledgerAccountId: clearing.id,
                    direction: 'DEBIT',
                    amountCents: order.amountCents,
                  },
                  {
                    ledgerAccountId: order.account.ledgerAccountId,
                    direction: 'CREDIT',
                    amountCents: order.amountCents,
                    memo: order.memo || `${kindLabel} ••${order.account.accountNumber.slice(-4)}`,
                  },
                ],
          },
          tx,
        );

        if (order.kind !== 'DEPOSIT') {
          await tx.hold.updateMany({
            where: { paymentOrderId: order.id, status: 'ACTIVE' },
            data: { status: 'CAPTURED', settledAt: new Date() },
          });
        }

        const updated = await tx.paymentOrder.update({
          where: { id: order.id },
          data: {
            status: 'SETTLED',
            settledAt: new Date(),
            journalEntryId: entry.id,
            failureCode: null,
          },
        });

        await createNotification(
          {
            userId: order.userId,
            category: 'TRANSACTION',
            title: 'Payment settled',
            body: 'The payment provider and financial ledger confirmed your transaction.',
            titleKey: 'notifSettledTitle',
            bodyKey: 'notifSettledBody',
            href: `/dashboard/transactions`,
          },
          tx,
        );

        await auditLog(
          {
            userId: order.userId,
            action: 'PROVIDER_PAYMENT_SETTLED',
            entityType: 'PaymentOrder',
            entityId: order.id,
            metadata: { eventId: event.id, journalId: entry.id, amountCents: order.amountCents.toString() },
          },
          tx,
        );

        return { applied: true, order: updated };
      }

      // payment.failed
      if (order.status === 'SETTLED') throw new ApiError(409, 'PAYMENT_ALREADY_SETTLED');
      if (order.status === 'FAILED' || order.status === 'CANCELLED') return { applied: false, order };

      await tx.hold.updateMany({
        where: { paymentOrderId: order.id, status: 'ACTIVE' },
        data: { status: 'RELEASED', settledAt: new Date() },
      });
      const updated = await tx.paymentOrder.update({
        where: { id: order.id },
        data: {
          status: 'FAILED',
          failureCode: (event.reasonCode || 'PROVIDER_DECLINED').slice(0, 60),
        },
      });
      await createNotification(
        {
          userId: order.userId,
          category: 'TRANSACTION',
          title: 'Payment could not be completed',
          body: 'The payment provider declined or failed this request. Any hold has been released.',
          titleKey: 'notifPaymentFailedTitle',
          bodyKey: 'notifPaymentFailedBody',
          href: '/dashboard/payments',
        },
        tx,
      );
      await auditLog(
        {
          userId: order.userId,
          action: 'PROVIDER_PAYMENT_FAILED',
          entityType: 'PaymentOrder',
          entityId: order.id,
          metadata: { eventId: event.id, reasonCode: event.reasonCode || 'PROVIDER_DECLINED' },
        },
        tx,
      );
      return { applied: true, order: updated };
    }, { timeout: 20_000 });

    return { received: true, type: event.type, applied: result.applied, id: result.order.id };
  }

  if (event.type === 'beneficiary.verified') {
    const updated = await db().$transaction(async (tx) => {
      const beneficiary = await tx.beneficiary.findFirst({
        where: {
          OR: [
            ...(event.beneficiaryId ? [{ id: event.beneficiaryId }] : []),
            ...(event.providerBeneficiaryId ? [{ providerBeneficiaryId: event.providerBeneficiaryId }] : []),
          ],
        },
      });
      if (!beneficiary) throw new ApiError(404, 'BENEFICIARY_NOT_FOUND');
      const already = beneficiary.status === 'VERIFIED';
      const ben = already
        ? beneficiary
        : await tx.beneficiary.update({
            where: { id: beneficiary.id },
            data: { status: 'VERIFIED', verifiedAt: new Date() },
          });
      if (!already) {
        await auditLog(
          {
            userId: beneficiary.userId,
            action: 'BENEFICIARY_VERIFIED_BY_PROVIDER',
            entityType: 'Beneficiary',
            entityId: beneficiary.id,
            metadata: { eventId: event.id },
          },
          tx,
        );
      }
      return ben;
    });
    return { received: true, type: event.type, beneficiaryId: updated.id };
  }

  throw new ApiError(400, 'UNSUPPORTED_WEBHOOK_EVENT');
}
