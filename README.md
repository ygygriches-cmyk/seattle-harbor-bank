# Seattle Harbor Bank — Platform Software

Ledger-backed online-banking **software platform** (Next.js 15, Prisma, PostgreSQL).
This repository is application software, **not a licensed or chartered bank and not
FDIC-insured**. Live money movement and card issuance only occur when authorized
third-party providers are configured via environment variables; until then the
platform refuses external transfers (`503 BANKING_PROVIDER_NOT_CONFIGURED`) and
keeps card requests `PENDING` with `last4: null`. It never fabricates balances,
credentials, or email delivery.

## What's included

- Public marketing site, auth (register, email verification, login, TOTP 2FA +
  recovery codes, password reset), and 13 dashboard areas backed by 58+ API routes.
- Double-entry ledger (journal entries + ledger lines with running balances),
  Prisma/PostgreSQL (WASM client engine), 3 migrations, CSRF + rate limits,
  step-up authorization, HMAC-verified provider webhooks, and audit logging.
- 14 locales (714 keys each, exact parity enforced by `npm run test:i18n`),
  Arabic as the only RTL locale, and 249 countries.
- A clearly badged, isolated **sandbox** simulation starting at `$800,000.00`,
  enabled only when `ALLOW_SANDBOX_PROVIDER=true` and never on Vercel
  (`VERCEL=1` hard-disables it). Sandbox rows carry `isSandbox: true` and never
  mix with the real ledger. New real customers open at a real `$0.00`.

## Run locally

```bash
cp .env.example .env.local   # fill in AUTH_SECRET, APP_ENCRYPTION_KEY, DATABASE_URL, …
npm install
npm run db:deploy            # apply migrations (or use npm run start:local)
npm run build
npm start                    # production server on port 3000 (next start)
```

`npm run start:local` (`scripts/start.mjs`) starts the embedded local
PostgreSQL if needed, applies migrations, and serves the production build on
`0.0.0.0:3000` — handy for a one-command local production run.

## Deploy for real users

See **[DEPLOYMENT.md](DEPLOYMENT.md)** — Vercel + Neon Postgres + Resend email,
with the exact environment variables and a smoke-test checklist. Production is
never the sandbox: `ALLOW_SANDBOX_PROVIDER=false` and the simulator is also
hard-disabled on Vercel.

## Verify

```bash
npm run lint && npm run typecheck && npm run test && npm run test:i18n
npm run test:e2e    # 22 real-Chromium scenarios against an isolated test DB
npm run verify      # lint + typecheck + tests + i18n + production build
```

## Configuration honesty

`GET /api/public/capabilities` reports live status, e.g.
`externalBankingMode` / `cardIssuingMode` of `"live"` or `"not-configured"` and
whether email delivery is configured. Without `RESEND_API_KEY` or SMTP settings,
production email fails with `502 EMAIL_DELIVERY_FAILED` — verification tokens are
never leaked via a `devPath` in production.
