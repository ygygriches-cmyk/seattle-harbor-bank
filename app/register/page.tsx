"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IconCheck } from "@/components/Icons";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", confirmPassword: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState("");
  const [verifyLink, setVerifyLink] = useState("");

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Registration failed.");
      setDone(data.message || "Account created. Redirecting to sign in…");
      if (data.verifyLink) setVerifyLink(data.verifyLink);
      setTimeout(() => router.push("/login?registered=1"), 3500);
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
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-600">Create Account</p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-navy-950">Open your account</h1>
        <p className="mt-2 text-sm text-navy-600">Your account is saved securely. You&apos;ll sign in next, then verify your email from the dashboard.</p>

        {error && <div className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">{error}</div>}
        {done && <div className="mt-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700"><p className="flex gap-2"><IconCheck className="mt-0.5 h-4 w-4 shrink-0" />{done}</p>{verifyLink && <Link href={verifyLink} className="mt-2 inline-block pl-6 font-bold underline">Verify email now (demo)</Link>}</div>}

        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="name" className="mb-1.5 block text-sm font-semibold text-navy-900">Full name</label>
            <input id="name" className={input} value={form.name} onChange={set("name")} autoComplete="name" required />
          </div>
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-navy-900">Email address</label>
            <input id="email" type="email" className={input} value={form.email} onChange={set("email")} autoComplete="email" required />
          </div>
          <div>
            <label htmlFor="phone" className="mb-1.5 block text-sm font-semibold text-navy-900">Phone number</label>
            <input id="phone" type="tel" className={input} value={form.phone} onChange={set("phone")} autoComplete="tel" required />
          </div>
          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-navy-900">Create password</label>
            <input id="password" type="password" className={input} value={form.password} onChange={set("password")} autoComplete="new-password" required />
            <p className="mt-1.5 text-xs text-navy-500">At least 8 characters with uppercase, lowercase, and a number.</p>
          </div>
          <div>
            <label htmlFor="confirm" className="mb-1.5 block text-sm font-semibold text-navy-900">Confirm password</label>
            <input id="confirm" type="password" className={input} value={form.confirmPassword} onChange={set("confirmPassword")} autoComplete="new-password" required />
          </div>
          <button disabled={loading} className="w-full rounded-full bg-navy-900 py-3.5 text-sm font-bold text-white transition hover:bg-navy-800 disabled:opacity-60">
            {loading ? "Creating account…" : "Create Account"}
          </button>
        </form>
        <p className="mt-5 text-center text-sm text-navy-600">
          Already have an account? <Link href="/login" className="font-bold text-navy-900 underline">Sign In</Link>
        </p>
      </div>
    </div>
  );
}
