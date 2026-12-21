import Link from "next/link";
import Reveal from "@/components/Reveal";
import { IconShield, IconLock, IconEye, IconCheck } from "@/components/Icons";

export default function SecurityPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <Reveal>
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-600">Security &amp; Fraud Protection</p>
        <h1 className="mt-3 max-w-3xl font-serif text-4xl font-semibold text-navy-950 sm:text-5xl">Guarded at every depth</h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-navy-700">
          This prototype demonstrates selected security controls. It is not a live financial service and has not received a production security or compliance review.
        </p>
      </Reveal>

      <div className="mt-14 grid gap-6 md:grid-cols-3">
        {[
          { icon: IconLock, title: "Implemented Demo Controls", items: ["Passwords hashed with bcrypt", "Signed, expiring sessions", "Protected dashboard and API routes", "Demo password recovery and email verification"] },
          { icon: IconEye, title: "Simulated Card Controls", items: ["Freeze / unfreeze demo card status", "Sample spending limits", "Password-gated sample details", "Demo replacement request record"] },
          { icon: IconShield, title: "Production Work Still Needed", items: ["No live fraud monitoring", "No real transaction alerts", "No card network integration", "No staffed support line"] },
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
        <div className="mt-14 rounded-3xl border border-gold-200 bg-gold-50 p-8">
          <h2 className="font-serif text-2xl font-semibold text-navy-950">Stay safe</h2>
          <ul className="mt-4 space-y-2 text-sm leading-relaxed text-navy-800">
            <li>• Do not enter real passwords, account numbers, identity documents, or financial information in this demonstration.</li>
            <li>• The sample card controls only change demo database records; they cannot freeze a payment card.</li>
            <li>• This site has no live fraud desk or staffed phone line. Use the contact form only for non-sensitive demo messages.</li>
          </ul>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/support" className="rounded-full bg-navy-900 px-6 py-3 text-sm font-semibold text-white hover:bg-navy-800">Support Center</Link>
            <Link href="/login" className="rounded-full border border-navy-200 bg-white px-6 py-3 text-sm font-semibold text-navy-900 hover:bg-navy-50">Sign In</Link>
          </div>
        </div>
      </Reveal>
    </div>
  );
}
