import Link from "next/link";
import Logo from "./Logo";
import { IconPhone, IconMail, IconPin, IconShield } from "./Icons";

export default function Footer() {
  return (
    <footer className="bg-navy-950 text-navy-100">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <Logo light />
            <p className="mt-4 text-sm leading-relaxed text-navy-200">
              A premium American banking interface prototype for exploring simulated account features.
            </p>
            <div className="mt-5 flex gap-2">
              {[
                { label: "X", href: "https://x.com/" },
                { label: "LinkedIn", href: "https://www.linkedin.com/" },
                { label: "Facebook", href: "https://www.facebook.com/" },
                { label: "YouTube", href: "https://www.youtube.com/" },
              ].map((s) => (
                <a key={s.label} href={s.href} target="_blank" rel="noreferrer" aria-label={`Visit ${s.label}`} className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-xs font-bold text-white transition hover:bg-gold-500 hover:text-navy-950">
                  {s.label === "LinkedIn" ? "in" : s.label === "Facebook" ? "f" : s.label === "YouTube" ? "▶" : "X"}
                </a>
              ))}
            </div>
          </div>
          <nav aria-label="Footer banking">
            <h3 className="text-sm font-semibold uppercase tracking-widest text-gold-300">Banking</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link className="hover:text-white" href="/personal">Personal Banking</Link></li>
              <li><Link className="hover:text-white" href="/business">Business Banking</Link></li>
              <li><Link className="hover:text-white" href="/register">Create Account</Link></li>
              <li><Link className="hover:text-white" href="/login">Sign In</Link></li>
              <li><Link className="hover:text-white" href="/dashboard">Online Banking</Link></li>
            </ul>
          </nav>
          <nav aria-label="Footer company">
            <h3 className="text-sm font-semibold uppercase tracking-widest text-gold-300">Company</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link className="hover:text-white" href="/about">About Us</Link></li>
              <li><Link className="hover:text-white" href="/security">Security &amp; Fraud Protection</Link></li>
              <li><Link className="hover:text-white" href="/support">Support &amp; FAQs</Link></li>
              <li><Link className="hover:text-white" href="/contact">Contact Us</Link></li>
            </ul>
          </nav>
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-widest text-gold-300">Contact</h3>
            <ul className="mt-4 space-y-3 text-sm">
              <li className="flex gap-2"><IconPhone className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" /> 1-800-555-0142 (24/7)</li>
              <li className="flex gap-2"><IconMail className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" /> support@seattleharbor.bank</li>
              <li className="flex gap-2"><IconPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" /> 1201 Third Avenue, Seattle, WA 98101</li>
              <li className="flex gap-2"><IconShield className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" /> Demonstration only · Not a bank</li>
            </ul>
          </div>
        </div>
        <div className="gold-rule my-8 opacity-40" />
        <div className="flex flex-col gap-3 text-xs leading-relaxed text-navy-300 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} Seattle Harbor Bank. All rights reserved. Demonstration platform — balances are sample/simulated funds.</p>
          <div className="flex flex-wrap gap-4">
            <Link href="/privacy" className="hover:text-white">Privacy Notice</Link>
            <Link href="/terms" className="hover:text-white">Terms of Use</Link>
            <Link href="/accessibility" className="hover:text-white">Accessibility</Link>
            <Link href="/disclosures" className="hover:text-white">Disclosures</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
