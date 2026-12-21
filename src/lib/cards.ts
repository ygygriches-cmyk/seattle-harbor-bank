export function serializeCard(card: {
  id: string;
  accountId: string;
  type: string;
  cardholderName: string;
  brand: string;
  last4: string | null;
  expiryMonth: number | null;
  expiryYear: number | null;
  status: string;
  dailyLimitCents: bigint;
  monthlyLimitCents: bigint;
  atmLimitCents: bigint;
  onlineEnabled: boolean;
  internationalEnabled: boolean;
  contactlessEnabled: boolean;
  nickname: string | null;
  isSandbox: boolean;
  issuedAt: Date | null;
  frozenAt: Date | null;
  createdAt: Date;
  account?: { name: string; accountNumber: string } | null;
}) {
  return {
    id: card.id,
    accountId: card.accountId,
    accountName: card.account?.name || null,
    accountLast4: card.account?.accountNumber.slice(-4) || null,
    type: card.type,
    cardholderName: card.cardholderName,
    brand: card.brand,
    last4: card.last4,
    expiryMonth: card.expiryMonth,
    expiryYear: card.expiryYear,
    expiryDisplay: card.expiryMonth && card.expiryYear
      ? `${String(card.expiryMonth).padStart(2, '0')}/${String(card.expiryYear).slice(-2)}`
      : null,
    maskedNumber: card.last4 ? `••••  ••••  ••••  ${card.last4}` : null,
    status: card.status,
    dailyLimitCents: card.dailyLimitCents.toString(),
    monthlyLimitCents: card.monthlyLimitCents.toString(),
    atmLimitCents: card.atmLimitCents.toString(),
    onlineEnabled: card.onlineEnabled,
    internationalEnabled: card.internationalEnabled,
    contactlessEnabled: card.contactlessEnabled,
    nickname: card.nickname,
    isSandbox: card.isSandbox,
    issuedAt: card.issuedAt?.toISOString() || null,
    frozenAt: card.frozenAt?.toISOString() || null,
    createdAt: card.createdAt.toISOString(),
  };
}
