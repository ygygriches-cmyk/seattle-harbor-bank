import Link from "next/link";
import Reveal from "@/components/Reveal";
import { IconCheck, IconArrow, IconBuilding, IconTransfer, IconChart } from "@/components/Icons";

export default function BusinessPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <Reveal>
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-600">Business Banking</p>
        <h1 className="mt-3 max-w-3xl font-serif text-4xl font-semibold text-navy-950 sm:text-5xl">Treasury tools for growing companies</h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-navy-700">
          Business checking, payroll, ACH and wires, merchant processing, and a dedicated relationship manager — with the same premium security as personal banking.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/register" className="inline-flex items-center gap-2 rounded-full bg-navy-900 px-7 py-3.5 text-sm font-bold text-white hover:bg-navy-800">Open Business Account <IconArrow className="h-4 w-4" /></Link>
          <Link href="/contact" className="rounded-full border border-navy-200 px-7 py-3.5 text-sm font-semibold text-navy-900 hover:bg-navy-50">Talk to a Banker</Link>
        </div>
      </Reveal>

      <div className="mt-14 grid gap-6 md:grid-cols-3">
        {[
          { icon: IconBuilding, title: "Business Accounts", items: ["Checking & savings", "Multi-user access", "Account activity exports", "Low-balance alerts"] },
          { icon: IconTransfer, title: "Payments & Payroll", items: ["ACH & wire transfers", "Payroll processing", "Bill pay", "Beneficiary management"] },
          { icon: IconChart, title: "Insights & Statements", items: ["Monthly activity reports", "Downloadable statements", "Spending overviews", "Tax-year summaries"] },
        ].map((c) => (
          <Reveal key={c.title}>
            <div className="h-full rounded-3xl border border-navy-100 bg-white p-7 shadow-card">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-navy-900 text-gold-300"><c.icon className="h-6 w-6" /></span>
              <h2 className="mt-5 font-serif text-xl font-semibold text-navy-950">{c.title}</h2>
              <ul className="mt-4 space-y-2 text-sm text-navy-800">
                {c.items.map((i) => <li key={i} className="flex gap-2"><IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{i}</li>)}
              </ul>
            </div>
          </Reveal>
        ))}
      </div>

      <Reveal>
        <div className="mt-14 rounded-3xl bg-navy-950 p-8 text-center sm:p-12">
          <h2 className="font-serif text-2xl font-semibold text-white sm:text-3xl">Bank like a business, feel like a harbor</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-navy-100">Create an account to explore the dashboard, or contact our business team for a tailored setup.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/register" className="rounded-full bg-gold-400 px-8 py-3.5 text-sm font-bold text-navy-950 hover:bg-gold-300">Create Account</Link>
            <Link href="/contact" className="rounded-full border border-white/30 px-8 py-3.5 text-sm font-semibold text-white hover:bg-white/10">Contact Business Team</Link>
          </div>
        </div>
      </Reveal>
    </div>
  );
}
