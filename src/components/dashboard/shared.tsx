'use client';

import { Loader2 } from 'lucide-react';
import type { Dictionary } from '@/i18n';

export interface AccountSummary {
  id: string;
  name: string;
  type: 'CHECKING' | 'SAVINGS' | 'BUSINESS' | string;
  currency: string;
  accountNumber: string;
  status: 'ACTIVE' | 'FROZEN' | 'CLOSED' | string;
  isSandbox: boolean;
  openedAt?: string;
  ledgerAccountId: string;
  currentBalanceCents: string;
  availableBalanceCents: string;
  activeHoldsCents: string;
  totalDepositsCents?: string;
  totalWithdrawalsCents?: string;
  totalCreditsCents?: string;
  totalDebitsCents?: string;
  reconciled?: boolean;
}

export interface TxItem {
  id: string;
  transactionId?: string;
  reference?: string;
  description: string;
  kind: string;
  direction: 'DEBIT' | 'CREDIT' | string;
  debitCents: string;
  creditCents: string;
  amountCents: string;
  runningBalanceCents?: string;
  status: string;
  currency: string;
  postedAt: string;
  createdAt: string;
  memo?: string | null;
  accountId?: string | null;
  accountName?: string | null;
  accountNumber?: string | null;
  isSandbox?: boolean;
  providerReference?: string | null;
}

export interface CardItem {
  id: string;
  accountId: string;
  accountName?: string | null;
  accountLast4?: string | null;
  type: string;
  cardholderName: string;
  brand?: string | null;
  last4?: string | null;
  expiryMonth?: number | null;
  expiryYear?: number | null;
  expiryDisplay?: string | null;
  maskedNumber?: string | null;
  status: 'PENDING' | 'ACTIVE' | 'FROZEN' | string;
  dailyLimitCents: string;
  monthlyLimitCents: string;
  atmLimitCents: string;
  onlineEnabled: boolean;
  internationalEnabled: boolean;
  contactlessEnabled: boolean;
  nickname?: string | null;
  isSandbox: boolean;
  issuedAt?: string | null;
  frozenAt?: string | null;
  createdAt: string;
}

export interface PaymentItem {
  id: string;
  kind: string;
  status: string;
  amountCents: string;
  currency: string;
  memo?: string | null;
  billerReference?: string | null;
  providerReference?: string | null;
  journalEntryId?: string | null;
  failureCode?: string | null;
  isSandbox: boolean;
  createdAt: string;
  settledAt?: string | null;
  account: { id: string; name: string; last4: string };
  beneficiary?: { name: string; bankName?: string | null; last4?: string | null } | null;
}

export interface BeneficiaryItem {
  id: string;
  kind: 'INTERNAL' | 'EXTERNAL' | string;
  category: string;
  name: string;
  bankName?: string | null;
  routingNumber?: string | null;
  accountLast4?: string | null;
  targetAccountId?: string | null;
  country: string;
  currency?: string;
  status: string;
  isSandbox?: boolean;
  createdAt: string;
}

export function accountTypeLabel(dict: Dictionary, type: string): string {
  if (type === 'CHECKING') return dict.dash.c.typeChecking;
  if (type === 'SAVINGS') return dict.dash.c.typeSavings;
  if (type === 'BUSINESS') return dict.dash.c.typeBusiness;
  return type;
}

export function txKindLabel(dict: Dictionary, kind: string): string {
  const tx = dict.dash.tx as unknown as Record<string, string>;
  switch (kind) {
    case 'DEPOSIT': return tx.kDeposit || kind;
    case 'WITHDRAWAL': return tx.kWithdrawal || kind;
    case 'INTERNAL_TRANSFER': return tx.kInternal || kind;
    case 'EXTERNAL_TRANSFER': return tx.kExternal || kind;
    case 'BILL_PAYMENT': return tx.kBill || kind;
    default: return kind.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase());
  }
}

export function paymentKindLabel(dict: Dictionary, kind: string): string {
  switch (kind) {
    case 'DEPOSIT': return dict.dash.payments.kDeposit;
    case 'WITHDRAWAL': return dict.dash.payments.kWithdrawal;
    case 'EXTERNAL_TRANSFER': return dict.dash.payments.kExternal;
    case 'BILL_PAYMENT': return dict.dash.payments.kBill;
    default: return kind;
  }
}

export function statusLabel(dict: Dictionary, status: string): string {
  switch (status) {
    case 'PENDING_PROVIDER':
    case 'PROCESSING':
      return dict.dash.payments.sPending;
    case 'PENDING':
      return dict.common.pending;
    case 'SETTLED':
    case 'COMPLETED':
      return dict.dash.payments.sSettled;
    case 'FAILED':
      return dict.dash.payments.sFailed;
    case 'ACTIVE':
      return dict.common.active;
    case 'FROZEN':
      return dict.common.frozen;
    case 'VERIFIED':
      return dict.common.verified;
    case 'PENDING_VERIFICATION':
      return dict.dash.bene.statusP;
    default:
      return status.replace(/_/g, ' ');
  }
}

export function StatusPill({ status, dict }: { status: string; dict: Dictionary }) {
  const color =
    status === 'ACTIVE' || status === 'SETTLED' || status === 'VERIFIED' || status === 'COMPLETED'
      ? 'bg-emerald-100 text-emerald-800'
      : status === 'FROZEN' || status === 'FAILED' || status === 'CLOSED'
        ? 'bg-red-100 text-red-700'
        : 'bg-amber-100 text-amber-800';
  return <span className={`badge ${color}`}>{statusLabel(dict, status)}</span>;
}

export function LoadingBlock({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-center gap-3 rounded-2xl border border-navy-100 bg-white p-10 text-sm font-semibold text-navy-600">
      <Loader2 className="h-5 w-5 animate-spin text-navy-700" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
