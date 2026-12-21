import Link from "next/link";
import Reveal from "@/components/Reveal";
import { IconPhone, IconMail, IconClock, IconCheck } from "@/components/Icons";

const FAQS = [
  { q: "How do I reset my password?", a: "Go to Sign In → Forgot password, enter your email, and open the reset link (valid 1 hour). Choose a strong new password and sign in." },
  { q: "How do I verify my email?", a: "Use the demo verification link shown after registration. No email delivery provider is connected." },
  { q: "How do I freeze my card?", a: "Sign in → Cards → Freeze. This changes the sample card record only; it cannot control a real payment card." },
  { q: "How do I download a statement?", a: "Sign in → Statements → Download CSV, or print the statement view to save as PDF." },
  { q: "Are balances real money?", a: "In this demonstration, the $800,000 starting balance and all money movement are sample/simulated funds until connected to a verified funding source and licensed payment infrastructure." },
];

export default function SupportPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <Reveal>
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-600">Support</p>
        <h1 className="mt-3 max-w-3xl font-serif text-4xl font-semibold text-navy-950 sm:text-5xl">Help, whenever you need it</h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-navy-700">Browse help for the demonstration interface. Contact messages are saved as sample records; no live support team or email delivery is connected.</p>
      </Reveal>

      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {[
          { icon: IconPhone, title: "Demo contact form", text: "Save a sample message", sub: "No phone support is connected" },
          { icon: IconMail, title: "Email delivery", text: "Not configured", sub: "Messages are stored in the demo database" },
          { icon: IconClock, title: "Branch services", text: "Not available", sub: "No physical branch is represented" },
        ].map((c) => (
          <Reveal key={c.title}>
            <div className="h-full rounded-3xl border border-navy-100 bg-white p-7 shadow-card">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-navy-900 text-gold-300"><c.icon className="h-6 w-6" /></span>
              <h2 className="mt-5 font-serif text-lg font-semibold text-navy-950">{c.title}</h2>
              <p className="mt-1 text-sm font-bold text-navy-900">{c.text}</p>
              <p className="text-sm text-navy-600">{c.sub}</p>
            </div>
          </Reveal>
        ))}
      </div>

      <div className="mx-auto mt-14 max-w-3xl">
        <Reveal>
          <h2 className="text-center font-serif text-2xl font-semibold text-navy-950">Frequently asked questions</h2>
        </Reveal>
        <div className="mt-8 space-y-3">
          {FAQS.map((f) => (
            <details key={f.q} className="group rounded-2xl border border-navy-100 bg-white p-5 shadow-card">
              <summary className="cursor-pointer list-none text-base font-semibold text-navy-950 marker:hidden">
                <span className="flex items-center justify-between gap-4">{f.q}<span className="text-gold-600 transition group-open:rotate-45">+</span></span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-navy-700">{f.a}</p>
            </details>
          ))}
        </div>
        <Reveal>
          <div className="mt-10 rounded-3xl bg-navy-950 p-8 text-center">
            <h2 className="font-serif text-2xl font-semibold text-white">Still need help?</h2>
            <p className="mt-2 text-sm text-navy-100">Send a non-sensitive demo message; it is saved in the configured database. No reply will be sent.</p>
            <Link href="/contact" className="mt-5 inline-block rounded-full bg-gold-400 px-8 py-3.5 text-sm font-bold text-navy-950 hover:bg-gold-300">Contact Support</Link>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
