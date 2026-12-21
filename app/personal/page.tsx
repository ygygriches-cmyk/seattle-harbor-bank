import Link from "next/link";
import Reveal from "@/components/Reveal";
import { IconCheck, IconArrow, IconWallet, IconCard, IconSpark } from "@/components/Icons";

export default function PersonalPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <Reveal>
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-600">Personal Banking</p>
        <h1 className="mt-3 max-w-3xl font-serif text-4xl font-semibold text-navy-950 sm:text-5xl">Everyday banking, beautifully simple</h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-navy-700">
          Premium checking and savings, cards with real controls, and a dashboard that shows your money clearly — from your $800,000 illustrative starting balance to every transaction after it.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/register" className="inline-flex items-center gap-2 rounded-full bg-navy-900 px-7 py-3.5 text-sm font-bold text-white hover:bg-navy-800">Create Account <IconArrow className="h-4 w-4" /></Link>
          <Link href="/login" className="rounded-full border border-navy-200 px-7 py-3.5 text-sm font-semibold text-navy-900 hover:bg-navy-50">Sign In</Link>
        </div>
      </Reveal>

      <div className="mt-14 grid gap-6 md:grid-cols-3">
        {[
          { icon: IconWallet, title: "Premium Checking", items: ["No monthly fees", "Free ATM withdrawals", "Instant transfers", "Bill pay built in"] },
          { icon: IconSpark, title: "Premium Savings", items: ["4.25% APY", "Automatic transfers", "Savings goals", "No minimum balance"] },
          { icon: IconCard, title: "Debit Cards", items: ["Virtual + physical", "Freeze in one tap", "Spending limits", "Instant replacement"] },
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
          <h2 className="font-serif text-2xl font-semibold text-white sm:text-3xl">See your money in one place</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-navy-100">Sign in to explore balances, 21 calculated transactions, cards, transfers, statements, and more.</p>
          <Link href="/dashboard" className="mt-6 inline-block rounded-full bg-gold-400 px-8 py-3.5 text-sm font-bold text-navy-950 hover:bg-gold-300">Open Dashboard</Link>
        </div>
      </Reveal>
    </div>
  );
}
