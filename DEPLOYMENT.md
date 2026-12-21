# Deploying Seattle Harbor Bank for real users (not the demo)

This guide puts the platform on the public internet where **real people can
register, verify their email, and sign in**. The recommended stack is:

- **Vercel** — hosts the Next.js app (this repo already has `vercel.json`)
- **Neon** — managed PostgreSQL (serverless-friendly, pooled connections)
- **Resend** — sends the verification / password-reset emails people need to sign in

> **Honesty note (unchanged in production):** this is banking *software*, not a
> licensed or FDIC-insured bank. With the steps below, sign-up/sign-in works for
> real (accounts open at a true `$0.00`), but moving real money and issuing real
> cards still requires contracts with licensed banking/card providers — see
> "Going further" at the end. The sandbox simulator is automatically disabled
> on Vercel and must stay off: there is no demo money in production.

Estimated time: ~20 minutes, mostly waiting for DNS checks.

---

## 1. Merge the code to `main`

The working branch is `arena/cffcc414-seattle-harbor-bank`. On GitHub, open a
pull request from it into `main` and merge — or simply deploy that branch from
Vercel as a preview first and promote later. Production deploys below assume
Vercel's production branch is `main`.

## 2. Create the production database (Neon)

1. Create a free account at [neon.tech](https://neon.tech) and a project.
2. Copy two connection strings:
   - the **pooled** string (contains `-pooler`) → this becomes `DATABASE_URL`
     on Vercel. Append `?pgbouncer=true` if it doesn't already end with it.
   - the **direct / unpooled** string → used once, locally, to run migrations.

## 3. Create email sending (Resend) — required for sign-in

Without email credentials, registration correctly fails with
`502 EMAIL_DELIVERY_FAILED` (the app never fakes a verification link in
production), so people can't finish signing up. Do this first:

1. Create an account at [resend.com](https://resend.com).
2. Add your domain and add the SPF/DKIM DNS records Resend gives you; wait for
   "Verified".
3. Create an API key. You'll set:
   - `RESEND_API_KEY` = the key
   - `EMAIL_FROM` = `Seattle Harbor Bank <noreply@your-domain.com>`
     (must be on the verified domain)

   (SMTP works too: `SMTP_HOST/SMTP_USER/SMTP_PASS` — Resend is simplest.)

## 4. Apply the database migrations (once)

From your own machine, inside a clone of this repo with dependencies installed:

```bash
DATABASE_URL="<your-direct-unpooled-neon-url>" npm run db:deploy
```

You should see the three migrations (`..._init`, `..._ledger_integrity`,
`..._user_roles`) applied. Re-running is safe — applied ones are skipped.

## 5. Import the repo into Vercel and set environment variables

1. In [Vercel](https://vercel.com), **Add New → Project**, import
   `ygygriches-cmyk/seattle-harbor-bank`. Framework is auto-detected
   (`vercel.json` pins the build to `npm run build`).
2. Before the first deploy, add these **Production** environment variables:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Neon **pooled** string (step 2) |
| `AUTH_SECRET` | `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `APP_ENCRYPTION_KEY` | same command, run again (64 hex chars) |
| `NEXT_PUBLIC_APP_URL` | `https://your-domain.com` (your Vercel URL until the domain is attached) |
| `RESEND_API_KEY` | from step 3 |
| `EMAIL_FROM` | `Seattle Harbor Bank <noreply@your-domain.com>` |
| `PRISMA_CLIENT_ENGINE_TYPE` | `client` |
| `ALLOW_SANDBOX_PROVIDER` | `false`  ← production is never the sandbox |
| `EXPOSE_DEV_EMAIL_LINKS` | `false`  ← never leak verification links |
| `ALLOW_LOCAL_PRIVATE_STORAGE` | `false` |

   Optional: `BLOB_READ_WRITE_TOKEN` (Vercel → Storage → Blob) if you want
   profile-photo uploads; leave the banking/card provider variables blank
   until you have licensed providers (see below).

3. Click **Deploy**.

## 6. Attach your domain (optional but recommended)

Vercel → Project → Settings → Domains → add your domain and follow the DNS
prompt. Afterwards update `NEXT_PUBLIC_APP_URL` to `https://your-domain.com`
and redeploy (Deployments → ⋯ → Redeploy). Email links use this URL, so it
must match the site people actually visit.

## 7. Smoke-test like a real user

1. Open your site → confirm the "banking software, not a licensed bank"
   disclosure is visible.
2. `GET https://your-domain.com/api/public/capabilities` should show
   `"sandboxAvailable": false` and (with Resend set)
   `"emailDeliveryConfigured": true`.
3. Register with a real email address → the verification email should arrive
   from Resend → click it → sign in. The new account shows **$0.00** — that's
   correct; real balances only change through the ledger.
4. In the dashboard → Security, enable two-factor authentication as a test.

## Going further (real money movement & cards)

The app is provider-ready but honestly inert until you plug in partners:

- `BANKING_PROVIDER_API_URL`, `BANKING_PROVIDER_API_KEY`,
  `BANKING_PROVIDER_WEBHOOK_SECRET` — with these set, capabilities flips to
  `externalBankingMode: "live"` and external transfers run through your
  licensed provider (settlement arrives via signed webhooks).
- `CARD_PROVIDER_API_URL`, `CARD_PROVIDER_API_KEY` — same idea for card
  issuance; until then real card requests stay `PENDING` with no card number.

## Day-to-day

- Pushing to `main` auto-deploys production; other branches get preview URLs.
- Backups: Neon provides point-in-time restore on paid plans; `npm run backup`
  dumps the local/self-hosted Postgres.
- Local development stays as in `README.md` (`npm run dev`).
