"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { IconCheck } from "@/components/Icons";

function ResetInner() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [form, setForm] = useState({ password: "", confirmPassword: "" });
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, ...form }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Reset failed.");
      setDone(true);
      setTimeout(() => router.push("/login"), 1500);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const input = "w-full rounded-xl border border-navy-200 px-4 py-3 text-sm outline-none focus:border-gold-500 focus:ring-2 focus:ring-gold-200";

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-lg rounded-3xl border border-navy-100 bg-white p-8 shadow-card">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-600">New Password</p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-navy-950">Choose a new password</h1>
        {!token && <p className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">Missing reset token. Please request a new link.</p>}
        {error && <div className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">{error}</div>}
        {done && <div className="mt-5 flex gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700"><IconCheck className="mt-0.5 h-4 w-4 shrink-0" />Password updated — redirecting to sign in…</div>}
        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-navy-900">New password</label>
            <input id="password" type="password" className={input} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="new-password" required />
          </div>
          <div>
            <label htmlFor="confirm" className="mb-1.5 block text-sm font-semibold text-navy-900">Confirm new password</label>
            <input id="confirm" type="password" className={input} value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} autoComplete="new-password" required />
          </div>
          <button disabled={loading || !token} className="w-full rounded-full bg-navy-900 py-3.5 text-sm font-bold text-white hover:bg-navy-800 disabled:opacity-60">
            {loading ? "Updating…" : "Update Password"}
          </button>
        </form>
        <p className="mt-5 text-center text-sm text-navy-600">
          <Link href="/forgot-password" className="font-bold text-navy-900 underline">Request a new link</Link>
        </p>
      </div>
    </div>
  );
}

export default function ResetPage() {
  return (
    <Suspense>
      <ResetInner />
    </Suspense>
  );
}
