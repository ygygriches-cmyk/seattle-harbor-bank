import type { LoanApplication } from '@/generated/prisma/client';

export const LOAN_MAX_CENTS = 25_000_000n; // $250,000.00 application cap

export function serializeLoanApplication(app: LoanApplication) {
  return {
    id: app.id,
    reference: app.reference,
    accountId: app.accountId,
    applicantName: app.applicantName,
    email: app.email,
    phone: app.phone,
    addressLine1: app.addressLine1 || '',
    addressLine2: app.addressLine2 || '',
    city: app.city || '',
    region: app.region || '',
    postalCode: app.postalCode || '',
    country: app.country,
    accountNumber: app.accountNumber,
    accountLast4: app.accountNumber ? app.accountNumber.slice(-4) : '',
    requestedAmountCents: app.requestedAmountCents.toString(),
    currency: app.currency,
    purpose: app.purpose || '',
    status: app.status,
    adminNote: app.adminNote || '',
    reviewedAt: app.reviewedAt?.toISOString() ?? null,
    createdAt: app.createdAt.toISOString(),
    updatedAt: app.updatedAt.toISOString(),
  };
}

export function loanStatusLabelKey(status: string): 'statusSubmitted' | 'statusReview' | 'statusNotApproved' {
  if (status === 'UNDER_REVIEW') return 'statusReview';
  if (status === 'NOT_APPROVED') return 'statusNotApproved';
  return 'statusSubmitted';
}
