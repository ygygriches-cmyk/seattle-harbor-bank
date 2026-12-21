import { randomBytes } from 'node:crypto';
import { decryptField } from '../crypto';
import { ApiError } from '../errors';
import { isLiveCardProviderConfigured, isSandboxAllowed } from '../provider-config';
import type { CardType } from '@/generated/prisma/enums';

export type IssuedCardResult = {
  provider: string;
  providerCardId: string;
  last4: string;
  expiryMonth: number;
  expiryYear: number;
  status: 'ACTIVE' | 'PENDING';
  brand: string;
  sandboxDetails: string | null;
  isSandbox: boolean;
};

export type CardControlPatch = {
  status?: 'ACTIVE' | 'FROZEN';
  dailyLimitCents?: bigint;
  monthlyLimitCents?: bigint;
  atmLimitCents?: bigint;
  onlineEnabled?: boolean;
  internationalEnabled?: boolean;
  contactlessEnabled?: boolean;
};

export type RevealedCardDetails = {
  cardNumber: string;
  cvv: string;
  expiryMonth: number;
  expiryYear: number;
  isSandbox: boolean;
  notice: string;
};

function liveCardMode() {
  return isLiveCardProviderConfigured();
}

async function callCardBridge<T>(path: string, method: 'POST' | 'PATCH' | 'GET', body?: Record<string, unknown>): Promise<T> {
  if (!liveCardMode()) throw new ApiError(503, 'CARD_PROVIDER_NOT_CONFIGURED');
  const base = process.env.CARD_PROVIDER_API_URL!.replace(/\/$/, '');
  try {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${process.env.CARD_PROVIDER_API_KEY}`,
        'Content-Type': 'application/json',
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(15_000),
      cache: 'no-store',
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : {};
    if (!res.ok) throw new ApiError(502, 'CARD_PROVIDER_ERROR', { status: res.status });
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(502, 'CARD_PROVIDER_ERROR');
  }
}

function apiCardFormat(type: CardType): { formFactor: string; product: string } {
  if (type === 'VIRTUAL') return { formFactor: 'virtual', product: 'debit' };
  if (type === 'PHYSICAL') return { formFactor: 'physical', product: 'debit' };
  return { formFactor: 'physical', product: 'debit' };
}

export async function issueCardWithProvider(input: {
  type: CardType;
  cardholderName: string;
  currency: string;
  dailyLimitCents: bigint;
  monthlyLimitCents: bigint;
  allowSandbox: boolean;
}): Promise<IssuedCardResult> {
  if (input.allowSandbox) {
    if (!isSandboxAllowed()) throw new ApiError(403, 'SANDBOX_DISABLED');
    // Publicly documented non-working test PAN ranges; stored only encrypted and explicitly badged sandbox.
    const testPan = input.type === 'VIRTUAL' ? '4000000000003220' : '4000000000000002';
    const now = new Date();
    const expiryYear = now.getUTCFullYear() + 3;
    const expiryMonth = now.getUTCMonth() + 1;
    return {
      provider: 'sandbox-card-simulator',
      providerCardId: `sbx_card_${randomBytes(8).toString('hex')}`,
      last4: testPan.slice(-4),
      expiryMonth,
      expiryYear,
      status: 'ACTIVE',
      brand: 'Sandbox',
      isSandbox: true,
      sandboxDetails: JSON.stringify({
        cardNumber: `${testPan.slice(0, 4)} ${testPan.slice(4, 8)} ${testPan.slice(8, 12)} ${testPan.slice(12, 16)}`,
        cvv: '123',
        expiryMonth,
        expiryYear,
      }),
    };
  }

  const data = await callCardBridge<{
    id?: string;
    last4?: string;
    expiryMonth?: number;
    expMonth?: number;
    expiryYear?: number;
    expYear?: number;
    status?: string;
    brand?: string;
  }>(
    '/cards',
    'POST',
    {
      type: apiCardFormat(input.type).formFactor,
      product: apiCardFormat(input.type).product,
      currency: input.currency,
      cardholderName: input.cardholderName,
      spendingLimits: {
        dailyCents: input.dailyLimitCents.toString(),
        monthlyCents: input.monthlyLimitCents.toString(),
      },
    },
  );
  const expiryMonth = Number(data.expiryMonth ?? data.expMonth ?? 0);
  const expiryYear = Number(data.expiryYear ?? data.expYear ?? 0);
  if (!data.id || !/^\d{4}$/.test(data.last4 || '') || expiryMonth < 1 || expiryMonth > 12 || expiryYear < 2000) {
    throw new ApiError(502, 'CARD_PROVIDER_INVALID_RESPONSE');
  }
  const normalizedStatus = (data.status || '').toUpperCase();
  return {
    provider: 'live-card-provider',
    providerCardId: data.id,
    last4: data.last4!,
    expiryMonth,
    expiryYear,
    status: ['ACTIVE', 'ISSUED'].includes(normalizedStatus) ? 'ACTIVE' : 'PENDING',
    brand: data.brand || 'Card',
    sandboxDetails: null,
    isSandbox: false,
  };
}

export async function updateCardAtProvider(card: {
  providerCardId: string | null;
  isSandbox: boolean;
}, patch: CardControlPatch): Promise<void> {
  if (card.isSandbox) {
    if (!isSandboxAllowed()) throw new ApiError(403, 'SANDBOX_DISABLED');
    return;
  }
  if (!card.providerCardId) throw new ApiError(409, 'CARD_NOT_ISSUED');
  const providerBody: Record<string, unknown> = {};
  if (patch.status) providerBody.status = patch.status === 'ACTIVE' ? 'active' : 'frozen';
  if (patch.dailyLimitCents !== undefined) providerBody.dailyLimitCents = patch.dailyLimitCents.toString();
  if (patch.monthlyLimitCents !== undefined) providerBody.monthlyLimitCents = patch.monthlyLimitCents.toString();
  if (patch.atmLimitCents !== undefined) providerBody.atmLimitCents = patch.atmLimitCents.toString();
  if (patch.onlineEnabled !== undefined) providerBody.onlineEnabled = patch.onlineEnabled;
  if (patch.internationalEnabled !== undefined) providerBody.internationalEnabled = patch.internationalEnabled;
  if (patch.contactlessEnabled !== undefined) providerBody.contactlessEnabled = patch.contactlessEnabled;
  await callCardBridge(`/cards/${encodeURIComponent(card.providerCardId)}`, 'PATCH', providerBody);
}

export async function replaceCardAtProvider(card: {
  providerCardId: string | null;
  isSandbox: boolean;
  type: CardType;
  cardholderName: string;
  dailyLimitCents: bigint;
  monthlyLimitCents: bigint;
}, reason: string): Promise<IssuedCardResult> {
  if (!card.isSandbox) {
    if (!card.providerCardId) throw new ApiError(409, 'CARD_NOT_ISSUED');
    const data = await callCardBridge<{
      id?: string;
      last4?: string;
      expiryMonth?: number;
      expMonth?: number;
      expiryYear?: number;
      expYear?: number;
      status?: string;
      brand?: string;
    }>(
      `/cards/${encodeURIComponent(card.providerCardId)}/replace`,
      'POST',
      { reason: reason.slice(0, 120) },
    );
    const expiryMonth = Number(data.expiryMonth ?? data.expMonth ?? 0);
    const expiryYear = Number(data.expiryYear ?? data.expYear ?? 0);
    if (!data.id || !/^\d{4}$/.test(data.last4 || '') || expiryMonth < 1 || expiryMonth > 12 || expiryYear < 2000) {
      throw new ApiError(502, 'CARD_PROVIDER_INVALID_RESPONSE');
    }
    return {
      provider: 'live-card-provider',
      providerCardId: data.id,
      last4: data.last4!,
      expiryMonth,
      expiryYear,
      status: ['ACTIVE', 'ISSUED'].includes((data.status || '').toUpperCase()) ? 'ACTIVE' : 'PENDING',
      brand: data.brand || 'Card',
      sandboxDetails: null,
      isSandbox: false,
    };
  }
  return issueCardWithProvider({
    type: card.type,
    cardholderName: card.cardholderName,
    currency: 'USD',
    dailyLimitCents: card.dailyLimitCents,
    monthlyLimitCents: card.monthlyLimitCents,
    allowSandbox: true,
  });
}

export async function revealCardDetails(card: {
  isSandbox: boolean;
  providerCardId: string | null;
  sandboxDetailsEnc: string | null;
}): Promise<RevealedCardDetails> {
  if (card.isSandbox) {
    if (!isSandboxAllowed()) throw new ApiError(403, 'SANDBOX_DISABLED');
    if (!card.sandboxDetailsEnc) throw new ApiError(404, 'CARD_DETAILS_UNAVAILABLE');
    const parsed = JSON.parse(decryptField(card.sandboxDetailsEnc)) as {
      cardNumber: string;
      cvv: string;
      expiryMonth: number;
      expiryYear: number;
    };
    return {
      ...parsed,
      isSandbox: true,
      notice: 'Sandbox test numbers only — not an issued payment card and unusable for real transactions.',
    };
  }
  if (!card.providerCardId) throw new ApiError(409, 'CARD_NOT_ISSUED');
  const data = await callCardBridge<{
    cardNumber?: string;
    pan?: string;
    cvv?: string;
    expiryMonth?: number;
    expiryYear?: number;
  }>(`/cards/${encodeURIComponent(card.providerCardId)}/secure-details`, 'GET');
  const cardNumber = data.cardNumber || data.pan || '';
  if (cardNumber.replace(/\D/g, '').length < 12 || !data.cvv) {
    throw new ApiError(502, 'CARD_PROVIDER_INVALID_RESPONSE');
  }
  return {
    cardNumber,
    cvv: data.cvv,
    expiryMonth: Number(data.expiryMonth || 0),
    expiryYear: Number(data.expiryYear || 0),
    isSandbox: false,
    notice: 'Sensitive issuer data — never screenshot or share this information.',
  };
}
