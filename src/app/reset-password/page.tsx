import { Suspense } from 'react';
import { ResetPasswordClient } from '@/components/auth/reset-password-client';

export const metadata = { title: 'Reset Password' };

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#faf9f6]" />}>
      <ResetPasswordClient />
    </Suspense>
  );
}
