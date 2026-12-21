import Link from "next/link";
import Reveal from "@/components/Reveal";
import { IconAnchor, IconShield, IconCheck } from "@/components/Icons";

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <Reveal>
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-600">About Us</p>
        <h1 className="mt-3 max-w-3xl font-serif text-4xl font-semibold text-navy-950 sm:text-5xl">A premium banking interface prototype.</h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-navy-700">
          Seattle Harbor Bank is a fictional brand used for this software prototype. Its concept is to make a digital banking interface feel calm, clear, and premium. No charter, financial institution, or live banking service is represented.
        </p>
      </Reveal>

      <div className="mt-14 grid gap-6 lg:grid-cols-3">
        {[
          { icon: IconAnchor, title: "The Concept", text: "A calm, clear interface for exploring account summaries, sample statements, and simulated money movement." },
          { icon: IconShield, title: "Prototype Security", text: "This demo uses password hashing, signed sessions, and protected routes; it is not a production banking security program." },
          { icon: IconCheck, title: "The Brand", text: "Seattle-inspired sample branding only. No real Seattle branch, customers, or financial institution is represented." },
        ].map((c) => (
          <Reveal key={c.title}>
            <div className="h-full rounded-3xl border border-navy-100 bg-white p-7 shadow-card">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-navy-900 text-gold-300"><c.icon className="h-6 w-6" /></span>
              <h2 className="mt-5 font-serif text-xl font-semibold text-navy-950">{c.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-navy-700">{c.text}</p>
            </div>
          </Reveal>
        ))}
      </div>

      <Reveal>
        <div className="mt-14 rounded-3xl bg-navy-950 p-8 sm:p-12">
          <h2 className="font-serif text-2xl font-semibold text-white sm:text-3xl">Explore the prototype</h2>
          <p className="mt-3 max-w-xl text-sm text-navy-100">Create a demo profile and explore simulated account features. Do not enter sensitive personal or financial information.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/register" className="rounded-full bg-gold-400 px-8 py-3.5 text-sm font-bold text-navy-950 hover:bg-gold-300">Create Account</Link>
            <Link href="/contact" className="rounded-full border border-white/30 px-8 py-3.5 text-sm font-semibold text-white hover:bg-white/10">Contact Us</Link>
          </div>
        </div>
      </Reveal>
    </div>
  );
}
