# Seattle Harbor Bank — Premium Online Banking Platform

A complete, modern, premium online banking web application: long premium homepage, working registration & login, protected customer dashboard with an illustrative **$800,000 starting balance**, 21 accurately calculated transactions (12 debits + 9 credits), premium banking cards, editable profiles with photo upload, transfers/payments/deposits/withdrawals, statements, notifications, and more.

> **Important:** All balances and money movement are **sample / simulated funds** until connected to a legitimate banking ledger, verified funding source, and licensed payment infrastructure. Simulated functions are clearly labeled in the UI.

## Tech Stack

- **Next.js 15.5** (App Router) + **React 18** + **TypeScript**
- **Tailwind CSS** — white/elegant light theme, deep navy, metallic gold accents
- **Prisma ORM** — SQLite for instant local dev; **PostgreSQL-ready** for production (see below)
- **Secure auth** — bcrypt password hashing, signed JWT sessions (httpOnly cookies), protected routes via middleware
- **Environment variables** — `.env` (never commit)

## Quick Start (local, zero setup)

```bash
# 1. Install
npm install

# 2. Configure
cp .env.example .env
# Set SESSION_SECRET to a long random string (min 32 chars)

# 3. Create the database + tables
npm run db:push

# 4. (Optional) Seed the demo account
npm run db:seed

# 5. Run
npm run dev
```

Open http://localhost:3000

**Demo account** (after seeding): `demo@seattleharbor.bank` / `Demo1234!`

**New accounts:** Register → automatically seeded with $800,000 illustrative checking + zero-opening savings + 21 checking transactions + 2 sample cards + welcome notifications → redirected to Sign In → sign in → dashboard.

## How the $800,000 balance works

- Every new customer gets a checking account with `openingBalance = $800,000.00` (illustrative), plus a separate sample savings account with a zero opening balance.
- 21 checking transactions (12 debits, 9 credits) are inserted oldest → newest.
- The dashboard **never hardcodes** an account balance: it computes `opening + credits − debits` live from that account's database transactions (`lib/transactions.ts` → `getAccountSummary`). Monetary totals and running balances are summed in integer cents.
- Running balances are computed per transaction and shown in the transaction table, receipts, and CSV statements.
- Transfers / payments / deposits / withdrawals create real transaction records, so balances update accurately and persist.

## Features (every button works)

| Area | What's included |
|---|---|
| Homepage | Hero, benefits, personal/business, accounts, cards, mobile, international, security, testimonials (labeled sample), FAQ accordion, CTA, footer |
| Pages | Home, Personal, Business, About, Security, Support, Contact — all real routes |
| Auth | Register (validated, hashed, seeded account) → Sign In → secure session → protected `/dashboard`; logout; forgot/reset password; email verification |
| Dashboard | Overview (balances, totals, monthly activity, spending, recent txns, notifications), Transactions (search + type/status/date filters, receipts, print/PDF), Cards (freeze/unfreeze, password-gated details, replacement, limits), Transfers, Payments, Deposit, Withdraw, Savings (paired checking/savings ledger entries), Beneficiaries (add/remove), Statements (CSV download + print/PDF), Notifications (mark read/all), Profile (photo upload from gallery, editable contact/address and persistent notification preferences), Security (change password, 2FA toggle, session info), Support (working contact form), Account Activity timeline |
| Mobile | Responsive layouts, hamburger menu, dashboard drawer navigation |

## Project Structure

```
app/
  page.tsx                    # Premium homepage
  personal/ business/ about/ security/ support/ contact/ privacy/ terms/ accessibility/ disclosures/
  register/ login/ forgot-password/ reset-password/ verify-email/
  dashboard/page.tsx          # Full banking dashboard (all sections)
  api/
    auth/register|login|logout|me|forgot|reset|verify/
    dashboard/ transactions/ profile/ cards/ money/
    beneficiaries/ notifications/ statement/ savings/ contact/
components/                   # Navbar, Footer, Logo, Icons, Reveal
lib/                          # Prisma client, JWT auth, cent-safe money math, ledger seed data, validation
prisma/
  schema.prisma               # Local (SQLite) — runs instantly
  schema.postgres.prisma      # Production (PostgreSQL) copy
  seed.ts                     # Demo account seeder
tests/
  money.test.ts               # Exact transaction totals and cent math
middleware.ts                 # Protects /dashboard, redirects authed users
```

## Production: PostgreSQL + Deployment

1. **Database:** Create a Postgres database (Neon, Supabase, or Railway — free tiers available).
2. **Switch schema:** Copy `prisma/schema.postgres.prisma` over `prisma/schema.prisma`, set `DATABASE_URL` to your Postgres URL.
3. **Migrate:** `npx prisma db push` (or `npx prisma migrate dev`).
4. **Seed (optional):** `npm run db:seed`.
5. **Deploy (Vercel):** Push to GitHub → Import in Vercel → set `DATABASE_URL`, `SESSION_SECRET`, `NEXT_PUBLIC_SITE_URL` → Deploy. Run `npx prisma db push` against the production DB first.
6. **Profile photos:** Currently stored as data-URLs for the demo. For production, upload to S3/Cloudinary and store the URL instead.
7. **Real money movement:** Integrate a licensed provider (e.g., Stripe, Plaid, or a banking-as-a-service partner) and remove the `simulated` flags. Never move real funds without authorization and compliance review.

## Scripts

```bash
npm run dev          # Start dev server
npm test            # Verify seeded transaction counts and cent-accurate totals
npm run lint         # ESLint
npm run build        # Production build
npm run start        # Start production server
npm run db:push      # Push schema to database
npm run db:seed      # Seed demo account
npm run db:studio    # Browse the database
```

## Security Notes

- Passwords: bcrypt (12 rounds). Sessions: signed JWTs in httpOnly cookies, 7-day expiry.
- Dashboard routes protected by middleware + server-side session checks on every API route.
- Password reset tokens expire in 1 hour. Email verification tokens are single-use.
- Demo reset/verify links are returned in API responses for local testing — remove them before production and send via email instead.
