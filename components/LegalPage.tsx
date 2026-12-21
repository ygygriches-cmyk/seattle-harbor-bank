import Link from "next/link";

export type LegalSection = { title: string; body: string };

export default function LegalPage({ title, summary, sections }: { title: string; summary: string; sections: LegalSection[] }) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="text-xs font-bold uppercase tracking-[0.28em] text-gold-600">Seattle Harbor Bank · Demonstration</p>
      <h1 className="mt-3 font-serif text-4xl font-semibold text-navy-950">{title}</h1>
      <p className="mt-4 rounded-2xl border border-gold-200 bg-gold-50 p-4 text-sm leading-6 text-navy-800">{summary}</p>
      <div className="mt-8 space-y-6">
        {sections.map((section) => (
          <section key={section.title} className="rounded-2xl border border-navy-100 bg-white p-6 shadow-card">
            <h2 className="font-serif text-xl font-semibold text-navy-950">{section.title}</h2>
            <p className="mt-2 text-sm leading-7 text-navy-700">{section.body}</p>
          </section>
        ))}
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/security" className="rounded-full bg-navy-900 px-5 py-3 text-sm font-semibold text-white">Security Center</Link>
        <Link href="/contact" className="rounded-full border border-navy-200 px-5 py-3 text-sm font-semibold text-navy-900">Contact</Link>
      </div>
    </div>
  );
}
