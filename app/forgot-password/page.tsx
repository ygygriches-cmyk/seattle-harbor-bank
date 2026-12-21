"use client";

import { useState } from "react";
import Link from "next/link";
import { IconCheck } from "@/components/Icons";

export default function ForgotPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [link, setLink] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed.");
      setMessage(data.message);
      if (data.resetLink) setLink(data.resetLink);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-lg rounded-3xl border border-navy-100 bg-white p-8 shadow-card">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-600">Password Recovery</p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-navy-950">Reset your password</h1>
        <p className="mt-2 text-sm text-navy-600">Enter your account email and we&apos;ll prepare a secure reset link (valid for 1 hour).</p>

        {error && <div className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">{error}</div>}
        {message && (
          <div className="mt-5 space-y-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
            <p className="flex gap-2"><IconCheck className="mt-0.5 h-4 w-4 shrink-0" />{message}</p>
            {link && (
              <p>
                Demo reset link: <Link href={link} className="font-bold underline">Open reset page</Link>
              </p>
            )}
          </div>
        )}

        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-navy-900">Email address</label>
            <input id="email" type="email" className="w-full rounded-xl border border-navy-200 px-4 py-3 text-sm outline-none focus:border-gold-500 focus:ring-2 focus:ring-gold-200" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </div>
          <button disabled={loading} className="w-full rounded-full bg-navy-900 py-3.5 text-sm font-bold text-white hover:bg-navy-800 disabled:opacity-60">
            {loading ? "Preparing link…" : "Send Reset Link"}
          </button>
        </form>
        <p className="mt-5 text-center text-sm text-navy-600">
          Remembered it? <Link href="/login" className="font-bold text-navy-900 underline">Sign In</Link>
        </p>
      </div>
    </div>
  );
}
