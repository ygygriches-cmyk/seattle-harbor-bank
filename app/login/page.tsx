"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { IconCheck } from "@/components/Icons";

function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sign in failed.");
      const next = params.get("next") || "/dashboard";
      router.push(next);
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const input =
    "w-full rounded-xl border border-navy-200 bg-white px-4 py-3 text-sm text-navy-950 outline-none transition focus:border-gold-500 focus:ring-2 focus:ring-gold-200";

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-lg rounded-3xl border border-navy-100 bg-white p-8 shadow-card">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-600">Sign In</p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-navy-950">Welcome back</h1>

        {params.get("registered") && (
          <div className="mt-5 flex gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
            <IconCheck className="mt-0.5 h-4 w-4 shrink-0" /> Account created — sign in to continue.
          </div>
        )}
        {error && <div className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">{error}</div>}

        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-navy-900">Email address</label>
            <input id="email" type="email" className={input} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" required />
          </div>
          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-navy-900">Password</label>
            <input id="password" type="password" className={input} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="current-password" required />
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-navy-500">Secure session · 7 days</span>
            <Link href="/forgot-password" className="font-semibold text-navy-900 underline">Forgot password?</Link>
          </div>
          <button disabled={loading} className="w-full rounded-full bg-navy-900 py-3.5 text-sm font-bold text-white transition hover:bg-navy-800 disabled:opacity-60">
            {loading ? "Signing in…" : "Sign In"}
          </button>
        </form>
        <p className="mt-5 text-center text-sm text-navy-600">
          New to Seattle Harbor Bank? <Link href="/register" className="font-bold text-navy-900 underline">Create Account</Link>
        </p>
        <div className="mt-6 rounded-xl bg-navy-50 px-4 py-3 text-xs leading-relaxed text-navy-600">
          <strong>Demo account:</strong> demo@seattleharbor.bank / Demo1234! — run <code>npm run db:seed</code> to create it.
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}
