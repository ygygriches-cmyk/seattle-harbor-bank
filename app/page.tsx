import Link from "next/link";
import Reveal from "@/components/Reveal";
import {
  IconShield, IconCard, IconArrow, IconCheck, IconGlobe, IconLock,
  IconSpark, IconWallet, IconBuilding, IconAnchor, IconPhone, IconChart,
} from "@/components/Icons";

const BENEFITS = [
  { icon: IconShield, title: "Fraud-Protection Preview", text: "Explore sample alerts and simulated card controls. This prototype has no live fraud monitoring or liability coverage." },
  { icon: IconLock, title: "Security Patterns", text: "Passwords are hashed and sessions signed. Production transport security and a complete security review depend on deployment." },
  { icon: IconCard, title: "Sample Card Controls", text: "Preview virtual and physical-style cards, spending limits, simulated freeze, and replacement workflows." },
  { icon: IconGlobe, title: "International Workflow Preview", text: "Explore a sample international banking interface; no cross-border payment network or currency service is connected." },
  { icon: IconPhone, title: "Support Interface Preview", text: "Send a demo support message that is saved to the sample database. No live support desk is connected." },
  { icon: IconChart, title: "Clear Money Insights", text: "Spending overviews, monthly activity, and statements that make sense at a glance." },
];

const ACCOUNTS = [
  { name: "Premium Checking", apy: "Illustrative terms", desc: "A sample everyday banking account interface. Fees, ATM access, and payment services are not real offers.", features: ["Sample account overview", "Transaction history preview", "Simulated payments and transfers", "Sample debit card controls"] },
  { name: "Premium Savings", apy: "Sample rate only", desc: "Explore a separate simulated savings ledger and internal account transfer controls.", features: ["No real APY is paid", "Simulated account transfers", "Zero illustrative opening balance", "Sample savings activity"] },
  { name: "Harbor Business", apy: "Interface preview", desc: "A concept for business banking and treasury tools; no business services are connected.", features: ["Business account interface", "Payroll workflow concept", "Merchant services preview", "No relationship manager is available"] },
];

const FAQS = [
  { q: "How do I create a demo account?", a: "Click Create Account and enter a name, email, phone, and password. A demo record is created with simulated accounts and transactions. Use the verification link shown after registration, then sign in." },
  { q: "Is Seattle Harbor Bank a real bank?", a: "No. This is a software demonstration, not a bank or financial institution. The $800,000 starting balance, card details, product terms, and all money movement are sample data; no real funds are held or transferred." },
  { q: "How do the card controls work?", a: "Sign in, open Cards, then use the simulated freeze, limit, details, and replacement controls. They update demo records only and cannot control a real card." },
  { q: "Can I download statements?", a: "Yes. In the dashboard, open Statements to print a PDF-ready statement or download a CSV of your full transaction history with running balances." },
  { q: "What does the $800,000 balance mean?", a: "New accounts start with an illustrative $800,000.00 balance so you can explore the full dashboard. Every transaction is calculated against it, and it is clearly labeled as sample funds." },
  { q: "How do I update my profile picture?", a: "Open Profile in the dashboard and choose a photo from your phone gallery or computer. It saves to your account and stays after you sign out and back in." },
];

const TESTIMONIALS = [
  { name: "Sample Customer A", role: "Premium Checking", text: "The dashboard feels like a private bank — clean, fast, and everything just works." },
  { name: "Sample Customer B", role: "Business Banking", text: "Transfers, statements, and card controls in one place. Support answered in minutes." },
  { name: "Sample Customer C", role: "Premium Savings", text: "I moved my savings in an afternoon. The monthly activity view makes budgeting effortless." },
];

export default function Home() {
  return (
    <div>
      {/* HERO */}
      <section className="relative overflow-hidden bg-navy-950">
        <div className="absolute inset-0 opacity-[0.07]" aria-hidden="true">
          <svg className="h-full w-full" preserveAspectRatio="none" viewBox="0 0 1440 600">
            <path d="M0 420 Q 240 360 480 420 T 960 420 T 1440 420" stroke="#ddc27f" strokeWidth="2" fill="none" />
            <path d="M0 470 Q 240 410 480 470 T 960 470 T 1440 470" stroke="#8fadd6" strokeWidth="2" fill="none" />
            <path d="M0 520 Q 240 460 480 520 T 960 520 T 1440 520" stroke="#5f86bd" strokeWidth="2" fill="none" />
          </svg>
        </div>
        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-gold-400/40 bg-white/5 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-gold-300">
                <IconAnchor className="h-4 w-4" /> Seattle · Est. for modern banking
              </p>
              <h1 className="mt-6 font-serif text-4xl font-semibold leading-tight text-white sm:text-5xl lg:text-6xl">
                Banking with the
                <span className="text-gold-300"> steady hand </span>
                of a harbor.
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-navy-100">
                Premium personal and business banking — secure online and mobile banking, elegant cards,
                instant transfers, and support that answers. All in one polished experience.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/register" className="inline-flex items-center gap-2 rounded-full bg-gold-400 px-7 py-3.5 text-sm font-bold text-navy-950 transition hover:bg-gold-300">
                  Create Account <IconArrow className="h-4 w-4" />
                </Link>
                <Link href="/login" className="inline-flex items-center gap-2 rounded-full border border-white/30 px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10">
                  Sign In
                </Link>
              </div>
              <dl className="mt-10 grid grid-cols-3 gap-6 border-t border-white/10 pt-8">
                <div><dt className="text-2xl font-bold text-white">$800K</dt><dd className="mt-1 text-xs text-navy-200">Illustrative starting balance*</dd></div>
                <div><dt className="text-2xl font-bold text-white">24/7</dt><dd className="mt-1 text-xs text-navy-200">Human support</dd></div>
                <div><dt className="text-2xl font-bold text-white">256-bit</dt><dd className="mt-1 text-xs text-navy-200">Encryption</dd></div>
              </dl>
            </div>
            {/* Premium card visual */}
            <div className="relative mx-auto w-full max-w-md">
              <div className="card-sheen rounded-3xl bg-navy-900 p-7 shadow-lift ring-1 ring-gold-400/40">
                <div className="flex items-center justify-between">
                  <span className="font-serif text-sm tracking-widest text-gold-300">SEATTLE HARBOR BANK</span>
                  <IconAnchor className="h-6 w-6 text-gold-300" />
                </div>
                <div className="mt-10 space-y-2">
                  <p className="text-xs uppercase tracking-widest text-navy-300">Available balance</p>
                  <p className="font-serif text-4xl text-white">$800,000.00</p>
                  <p className="text-xs text-navy-300">* Sample / simulated funds</p>
                </div>
                <div className="mt-8 flex items-end justify-between">
                  <div>
                    <p className="text-xs uppercase tracking-widest text-navy-300">Cardholder</p>
                    <p className="mt-1 font-semibold tracking-wider text-white">YOUR NAME</p>
                  </div>
                  <p className="font-mono text-sm text-navy-100">•••• 4821</p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4">
                <div className="rounded-2xl bg-white p-4 shadow-card">
                  <p className="text-xs font-semibold uppercase tracking-wider text-navy-500">Deposits</p>
                  <p className="mt-1 text-lg font-bold text-emerald-600">+$42,333.14</p>
                </div>
                <div className="rounded-2xl bg-white p-4 shadow-card">
                  <p className="text-xs font-semibold uppercase tracking-wider text-navy-500">Withdrawals</p>
                  <p className="mt-1 text-lg font-bold text-navy-900">−$22,739.59</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BENEFITS */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <Reveal>
          <p className="text-center text-xs font-bold uppercase tracking-[0.3em] text-gold-600">Why Seattle Harbor</p>
          <h2 className="mt-3 text-center font-serif text-3xl font-semibold text-navy-950 sm:text-4xl">A bank that feels like a private harbor</h2>
          <div className="gold-rule mx-auto mt-6 max-w-xs" />
        </Reveal>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {BENEFITS.map((b) => (
            <Reveal key={b.title}>
              <div className="h-full rounded-3xl border border-navy-100 bg-white p-7 shadow-card transition hover:-translate-y-1 hover:shadow-lift">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-navy-900 text-gold-300"><b.icon className="h-6 w-6" /></span>
                <h3 className="mt-5 text-lg font-semibold text-navy-950">{b.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-navy-700">{b.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* PERSONAL + BUSINESS */}
      <section className="bg-navy-50">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:px-8">
          <Reveal>
            <div className="h-full rounded-3xl bg-white p-8 shadow-card">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gold-100 text-gold-700"><IconWallet className="h-6 w-6" /></span>
              <h2 className="mt-5 font-serif text-2xl font-semibold text-navy-950">Personal Banking</h2>
              <p className="mt-3 text-sm leading-relaxed text-navy-700">Checking, savings, cards, and everyday money management — designed to be effortless.</p>
              <ul className="mt-5 space-y-2.5 text-sm text-navy-800">
                {["Premium Checking & Savings", "Virtual + physical debit cards", "Mobile check deposit", "Bill pay & instant transfers"].map((f) => (
                  <li key={f} className="flex gap-2"><IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" />{f}</li>
                ))}
              </ul>
              <Link href="/personal" className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-navy-900 hover:text-gold-700">Explore personal banking <IconArrow className="h-4 w-4" /></Link>
            </div>
          </Reveal>
          <Reveal>
            <div className="h-full rounded-3xl bg-navy-950 p-8 shadow-card">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/10 text-gold-300"><IconBuilding className="h-6 w-6" /></span>
              <h2 className="mt-5 font-serif text-2xl font-semibold text-white">Business Banking</h2>
              <p className="mt-3 text-sm leading-relaxed text-navy-100">Treasury, payroll, and merchant services for companies that move fast.</p>
              <ul className="mt-5 space-y-2.5 text-sm text-navy-100">
                {["Business checking & savings", "Payroll, ACH & wires", "Merchant processing", "Dedicated relationship manager"].map((f) => (
                  <li key={f} className="flex gap-2"><IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" />{f}</li>
                ))}
              </ul>
              <Link href="/business" className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-gold-300 hover:text-gold-200">Explore business banking <IconArrow className="h-4 w-4" /></Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ACCOUNTS */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <Reveal>
          <p className="text-center text-xs font-bold uppercase tracking-[0.3em] text-gold-600">Accounts</p>
          <h2 className="mt-3 text-center font-serif text-3xl font-semibold text-navy-950 sm:text-4xl">Savings &amp; checking, elevated</h2>
        </Reveal>
        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {ACCOUNTS.map((a) => (
            <Reveal key={a.name}>
              <div className="flex h-full flex-col rounded-3xl border border-navy-100 bg-white p-7 shadow-card">
                <p className="text-xs font-bold uppercase tracking-widest text-gold-600">{a.apy}</p>
                <h3 className="mt-2 font-serif text-xl font-semibold text-navy-950">{a.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-navy-700">{a.desc}</p>
                <ul className="mt-4 flex-1 space-y-2 text-sm text-navy-800">
                  {a.features.map((f) => (
                    <li key={f} className="flex gap-2"><IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{f}</li>
                  ))}
                </ul>
                <Link href="/register" className="mt-6 rounded-full bg-navy-900 py-3 text-center text-sm font-semibold text-white transition hover:bg-navy-800">Open {a.name}</Link>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* CARDS + MOBILE + INTERNATIONAL */}
      <section className="bg-navy-50">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-3">
            <Reveal>
              <div className="h-full rounded-3xl bg-white p-7 shadow-card">
                <IconCard className="h-8 w-8 text-navy-900" />
                <h3 className="mt-4 font-serif text-xl font-semibold text-navy-950">Credit &amp; debit cards</h3>
                <p className="mt-2 text-sm leading-relaxed text-navy-700">Freeze, unfreeze, view details securely, set limits, and request replacements — all from your dashboard.</p>
                <Link href="/login" className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-navy-900">Manage cards <IconArrow className="h-4 w-4" /></Link>
              </div>
            </Reveal>
            <Reveal>
              <div className="h-full rounded-3xl bg-white p-7 shadow-card">
                <IconSpark className="h-8 w-8 text-navy-900" />
                <h3 className="mt-4 font-serif text-xl font-semibold text-navy-950">Online &amp; mobile banking</h3>
                <p className="mt-2 text-sm leading-relaxed text-navy-700">Deposit checks from your phone, pay bills, and watch balances update in real time — on any device.</p>
                <Link href="/login" className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-navy-900">Sign in to bank <IconArrow className="h-4 w-4" /></Link>
              </div>
            </Reveal>
            <Reveal>
              <div className="h-full rounded-3xl bg-white p-7 shadow-card">
                <IconGlobe className="h-8 w-8 text-navy-900" />
                <h3 className="mt-4 font-serif text-xl font-semibold text-navy-950">International banking</h3>
                <p className="mt-2 text-sm leading-relaxed text-navy-700">Multi-currency accounts and wires with transparent pricing, backed by our Seattle team.</p>
                <Link href="/contact" className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-navy-900">Talk to us <IconArrow className="h-4 w-4" /></Link>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* SECURITY */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <Reveal>
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-600">Security</p>
            <h2 className="mt-3 font-serif text-3xl font-semibold text-navy-950 sm:text-4xl">Your money, guarded like a harbor at night</h2>
            <p className="mt-4 text-base leading-relaxed text-navy-700">
              Hashed passwords, signed sessions, protected routes, and instant card controls — layered
              defenses that never get in your way.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/security" className="rounded-full bg-navy-900 px-6 py-3 text-sm font-semibold text-white hover:bg-navy-800">Security center</Link>
              <Link href="/support" className="rounded-full border border-navy-200 px-6 py-3 text-sm font-semibold text-navy-900 hover:bg-navy-50">Get support</Link>
            </div>
          </Reveal>
          <Reveal>
            <div className="rounded-3xl bg-navy-950 p-8 text-white shadow-lift">
              <IconShield className="h-10 w-10 text-gold-300" />
              <ul className="mt-6 space-y-4 text-sm">
                {["Secure password hashing (bcrypt)", "Signed, expiring sessions", "Protected dashboard routes", "Instant card freeze & limits", "Email verification & password recovery"].map((f) => (
                  <li key={f} className="flex gap-3"><IconCheck className="mt-0.5 h-5 w-5 shrink-0 text-gold-300" />{f}</li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="bg-navy-50">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <Reveal>
            <p className="text-center text-xs font-bold uppercase tracking-[0.3em] text-gold-600">Customers</p>
            <h2 className="mt-3 text-center font-serif text-3xl font-semibold text-navy-950 sm:text-4xl">What customers say</h2>
            <p className="mt-3 text-center text-xs font-semibold uppercase tracking-widest text-navy-500">Sample content — replace with genuine reviews when available</p>
          </Reveal>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {TESTIMONIALS.map((t) => (
              <Reveal key={t.name}>
                <figure className="h-full rounded-3xl bg-white p-7 shadow-card">
                  <blockquote className="text-sm leading-relaxed text-navy-800">“{t.text}”</blockquote>
                  <figcaption className="mt-5">
                    <p className="text-sm font-bold text-navy-950">{t.name}</p>
                    <p className="text-xs text-navy-500">{t.role} · Sample</p>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-4xl px-4 py-20 sm:px-6">
        <Reveal>
          <p className="text-center text-xs font-bold uppercase tracking-[0.3em] text-gold-600">FAQ</p>
          <h2 className="mt-3 text-center font-serif text-3xl font-semibold text-navy-950 sm:text-4xl">Frequently asked questions</h2>
        </Reveal>
        <div className="mt-10 space-y-3">
          {FAQS.map((f) => (
            <details key={f.q} className="group rounded-2xl border border-navy-100 bg-white p-5 shadow-card">
              <summary className="cursor-pointer list-none text-base font-semibold text-navy-950 marker:hidden">
                <span className="flex items-center justify-between gap-4">{f.q}<span className="text-gold-600 transition group-open:rotate-45">+</span></span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-navy-700">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <Reveal>
          <div className="rounded-3xl bg-navy-950 px-8 py-14 text-center shadow-lift">
            <h2 className="font-serif text-3xl font-semibold text-white sm:text-4xl">Set sail with Seattle Harbor Bank</h2>
            <p className="mx-auto mt-3 max-w-xl text-navy-100">Create your account in minutes, sign in, and explore your premium dashboard with an illustrative $800,000 starting balance.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/register" className="rounded-full bg-gold-400 px-8 py-3.5 text-sm font-bold text-navy-950 hover:bg-gold-300">Create Account</Link>
              <Link href="/contact" className="rounded-full border border-white/30 px-8 py-3.5 text-sm font-semibold text-white hover:bg-white/10">Contact Us</Link>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
