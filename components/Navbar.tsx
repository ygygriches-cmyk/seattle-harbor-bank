"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Logo from "./Logo";
import { IconMenu, IconX, IconChevron } from "./Icons";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/personal", label: "Personal Banking" },
  { href: "/business", label: "Business Banking" },
  { href: "/about", label: "About Us" },
  { href: "/security", label: "Security" },
  { href: "/support", label: "Support" },
  { href: "/contact", label: "Contact" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [user, setUser] = useState<{ name: string } | null>(null);
  const router = useRouter();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll);
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.user && setUser({ name: d.user.name }))
      .catch(() => {});
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.push("/");
    router.refresh();
  }

  return (
    <header className={`sticky top-0 z-50 border-b transition ${scrolled ? "border-navy-100 bg-white/95 shadow-soft backdrop-blur" : "border-transparent bg-white"}`}>
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Logo />
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-full px-3 py-2 text-sm font-medium text-navy-800 transition hover:bg-navy-50 hover:text-navy-950">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          {user ? (
            <>
              <Link href="/dashboard" className="rounded-full bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-800">
                Dashboard
              </Link>
              <button onClick={logout} className="rounded-full border border-navy-200 px-5 py-2.5 text-sm font-semibold text-navy-900 transition hover:bg-navy-50">
                Sign Out
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="rounded-full border border-navy-200 px-5 py-2.5 text-sm font-semibold text-navy-900 transition hover:bg-navy-50">
                Sign In
              </Link>
              <Link href="/register" className="rounded-full bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-800">
                Create Account
              </Link>
            </>
          )}
        </div>
        <button
          className="grid h-11 w-11 place-items-center rounded-full border border-navy-200 text-navy-900 lg:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="Toggle menu"
        >
          {open ? <IconX /> : <IconMenu />}
        </button>
      </div>
      {open && (
        <div className="border-t border-navy-100 bg-white px-4 pb-6 pt-2 lg:hidden">
          <nav className="flex flex-col" aria-label="Mobile">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="flex items-center justify-between border-b border-navy-50 py-3 text-base font-medium text-navy-900">
                {l.label}
                <IconChevron className="h-4 w-4 -rotate-90 text-navy-400" />
              </Link>
            ))}
            <div className="mt-4 flex flex-col gap-2">
              {user ? (
                <>
                  <Link href="/dashboard" onClick={() => setOpen(false)} className="rounded-full bg-navy-900 py-3 text-center text-sm font-semibold text-white">Dashboard</Link>
                  <button onClick={logout} className="rounded-full border border-navy-200 py-3 text-sm font-semibold text-navy-900">Sign Out</button>
                </>
              ) : (
                <>
                  <Link href="/login" onClick={() => setOpen(false)} className="rounded-full border border-navy-200 py-3 text-center text-sm font-semibold text-navy-900">Sign In</Link>
                  <Link href="/register" onClick={() => setOpen(false)} className="rounded-full bg-navy-900 py-3 text-center text-sm font-semibold text-white">Create Account</Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
