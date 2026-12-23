
import Link from 'next/link';

export function LogoMark({
  size = 38,
  dark = false,
}: {
  size?: number;
  dark?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient
          id={dark ? 'lg-dark' : 'lg-light'}
          x1="0"
          y1="0"
          x2="64"
          y2="64"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor={dark ? '#e7cc83' : '#0a2242'} />
          <stop offset="1" stopColor={dark ? '#b88b2f' : '#143c75'} />
        </linearGradient>
      </defs>

      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="17"
        fill={`url(#${dark ? 'lg-dark' : 'lg-light'})`}
      />

      <path
        d="M32 11.5 49 18.5v13c0 11.3-7.5 18.5-17 21.5-9.5-3-17-10.2-17-21.5v-13l17-7Z"
        stroke={dark ? '#06162c' : '#d4af5a'}
        strokeWidth="2.6"
        fill={dark ? 'rgba(6,22,44,0.08)' : 'rgba(255,255,255,0.08)'}
      />

      <circle
        cx="32"
        cy="22.5"
        r="3.2"
        stroke={dark ? '#06162c' : '#f1dfa7'}
        strokeWidth="2.4"
      />

      <path
        d="M32 26.5v17M24.5 32h15M22.5 39.5c3 3.6 6.2 4.1 9.5 1.8 3.3 2.3 6.5 1.8 9.5-1.8"
        stroke={dark ? '#06162c' : '#f1dfa7'}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BrandLogo({
  dark = false,
  href = '/',
}: {
  dark?: boolean;
  href?: string | null;
}) {
  const inner = (
    <span className="inline-flex min-w-0 items-center gap-3">
      <LogoMark dark={dark} size={40} />

      <span className="min-w-0">
        <span
          className={`block truncate font-display text-[20px] font-bold tracking-tight ${
            dark ? 'text-white' : 'text-navy-950'
          }`}
        >
          Seattle Harbor Bank
        </span>
      </span>
    </span>
  );

  if (!href) return inner;

  return (
    <Link
      href={href}
      className="shrink-0 rounded-xl focus-visible:outline-gold-500"
      aria-label="Seattle Harbor Bank home"
    >
      {inner}
    </Link>
  );
}
