import { Suspense } from 'react';
import { VerifyEmailClient } from '@/components/auth/verify-email-client';

export const metadata = { title: 'Email Verification' };

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#faf9f6]" />}>
      <VerifyEmailClient />
    </Suspense>
  );
}
