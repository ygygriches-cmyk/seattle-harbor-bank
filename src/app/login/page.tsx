import { Suspense } from 'react';
import LoginForm from '@/components/auth/login-form';

export const metadata = { title: 'Sign In' };

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#faf9f6]" />}>
      <LoginForm />
    </Suspense>
  );
}
