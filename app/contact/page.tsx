"use client";

import { useState } from "react";
import { IconCheck } from "@/components/Icons";

export default function ContactPage() {
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not send message.");
      setDone(data.message);
      setForm({ name: "", email: "", subject: "", message: "" });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const input = "w-full rounded-xl border border-navy-200 px-4 py-3 text-sm outline-none focus:border-gold-500 focus:ring-2 focus:ring-gold-200";

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-600">Contact</p>
          <h1 className="mt-3 font-serif text-4xl font-semibold text-navy-950">Contact the demo</h1>
          <p className="mt-4 text-base leading-relaxed text-navy-700">Send non-sensitive feedback about the interface. Your message will be stored in this demo database; there is no live inbox and nobody will reply.</p>
          <div className="mt-8 rounded-2xl border border-gold-200 bg-gold-50 p-5 text-sm leading-relaxed text-navy-800">
            Do not submit real account numbers, passwords, government IDs, payment details, or other sensitive personal information. Seattle Harbor Bank is not a real bank or staffed branch.
          </div>
        </div>
        <div className="lg:col-span-3">
          <div className="rounded-3xl border border-navy-100 bg-white p-8 shadow-card">
            {error && <div className="mb-5 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">{error}</div>}
            {done && <div className="mb-5 flex gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700"><IconCheck className="mt-0.5 h-4 w-4 shrink-0" />{done}</div>}
            <form onSubmit={submit} className="space-y-4" noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="name" className="mb-1.5 block text-sm font-semibold text-navy-900">Full name</label>
                  <input id="name" className={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                </div>
                <div>
                  <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-navy-900">Email address</label>
                  <input id="email" type="email" className={input} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
                </div>
              </div>
              <div>
                <label htmlFor="subject" className="mb-1.5 block text-sm font-semibold text-navy-900">Subject</label>
                <input id="subject" className={input} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} required />
              </div>
              <div>
                <label htmlFor="message" className="mb-1.5 block text-sm font-semibold text-navy-900">Message</label>
                <textarea id="message" rows={5} className={input} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required />
              </div>
              <button disabled={loading} className="w-full rounded-full bg-navy-900 py-3.5 text-sm font-bold text-white hover:bg-navy-800 disabled:opacity-60">
                {loading ? "Sending…" : "Send Message"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
