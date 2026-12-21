import Link from "next/link";

export default function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-3 shrink-0" aria-label="Seattle Harbor Bank home">
      <span className="relative grid h-11 w-11 place-items-center rounded-full bg-navy-900 ring-1 ring-gold-400/60">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 3v13" stroke="#ddc27f" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M12 3l5 5H7l5-5z" fill="#ddc27f" />
          <path d="M5 16c2 1.6 4 1.6 6 0s4-1.6 6 0 4 1.6 2 0" stroke="#8fadd6" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M4 20c2.5 1.8 5.5 1.8 8 0s5.5-1.8 8 0" stroke="#5f86bd" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </span>
      <span className="leading-tight">
        <span className={`block font-serif text-lg font-semibold tracking-wide ${light ? "text-white" : "text-navy-900"}`}>
          SEATTLE HARBOR
        </span>
        <span className={`block text-[11px] font-semibold tracking-[0.35em] ${light ? "text-gold-300" : "text-gold-600"}`}>
          BANK
        </span>
      </span>
    </Link>
  );
}
