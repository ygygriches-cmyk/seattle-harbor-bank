import { ApiError } from '../errors';
import { isLiveBankingConfigured } from '../provider-config';
import type { PaymentKind } from '@/generated/prisma/enums';

export type ProviderSubmissionResult = {
  providerReference: string;
  providerStatus: string;
};

async function callBankingBridge<T>(path: string, body: Record<string, unknown>, idempotencyKey?: string): Promise<T> {
  if (!isLiveBankingConfigured()) throw new ApiError(503, 'BANKING_PROVIDER_NOT_CONFIGURED');
  const base = process.env.BANKING_PROVIDER_API_URL!.replace(/\/$/, '');
  try {
    const res = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.BANKING_PROVIDER_API_KEY}`,
        'Content-Type': 'application/json',
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
      cache: 'no-store',
    });
    const text = await res.text();
    let data: Record<string, unknown> = {};
    try {
      data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      data = {};
    }
    if (!res.ok) {
      throw new ApiError(
        res.status >= 400 && res.status < 500 ? 402 : 502,
        'PROVIDER_REJECTED_PAYMENT',
        { providerStatus: res.status },
      );
    }
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(502, 'BANKING_PROVIDER_UNAVAILABLE');
  }
}

export async function submitPaymentToExternalProvider(input: {
  orderId: string;
  kind: PaymentKind;
  amountCents: bigint;
  currency: string;
  idempotencyKey: string;
  beneficiaryProviderId?: string | null;
  memo?: string | null;
  billerReference?: string | null;
}): Promise<ProviderSubmissionResult> {
  const data = await callBankingBridge<{ id?: string; reference?: string; status?: string }>(
    '/v1/payments',
    {
      externalId: input.orderId,
      kind: input.kind,
      amountCents: input.amountCents.toString(),
      currency: input.currency,
      beneficiaryId: input.beneficiaryProviderId,
      memo: input.memo,
      billerReference: input.billerReference,
    },
    input.idempotencyKey,
  );
  const providerReference = data.id || data.reference;
  if (!providerReference || typeof providerReference !== 'string') {
    throw new ApiError(502, 'BANKING_PROVIDER_INVALID_RESPONSE');
  }
  return { providerReference, providerStatus: data.status || 'PENDING' };
}

export async function verifyExternalBeneficiaryAtProvider(input: {
  beneficiaryId: string;
  userId: string;
  name: string;
  bankName: string;
  routingNumber: string;
  accountNumber: string;
  country: string;
}): Promise<{ providerBeneficiaryId: string; verified: boolean }> {
  const data = await callBankingBridge<{
    id?: string;
    beneficiaryId?: string;
    verified?: boolean;
    verifiedAt?: string;
  }>(
    '/v1/beneficiaries',
    {
      externalId: input.beneficiaryId,
      customerId: input.userId,
      name: input.name,
      bankName: input.bankName,
      routingNumber: input.routingNumber,
      accountNumber: input.accountNumber,
      country: input.country,
    },
    `beneficiary-${input.beneficiaryId}`,
  );
  const id = data.id || data.beneficiaryId;
  if (!id || typeof id !== 'string') throw new ApiError(502, 'BANKING_PROVIDER_INVALID_RESPONSE');
  return { providerBeneficiaryId: id, verified: data.verified === true };
}
