# Deploying Seattle Harbor Bank — free public sign-up

This guide takes you from zero to a live site where anyone can register, sign in (session cookie saved in their browser), reach the dashboard, and reset a forgotten password. Everything is free tier.

**Stack:** Vercel (hosting) · Neon (PostgreSQL) · Resend (email). Money movement and card issuing remain honestly "provider not configured" until you integrate a licensed banking/card provider — sign-up, login, dashboard, support chat and password reset all work for real once the steps below are done.

**Your email — what I need from you (one decision):**
- You must give the site a sending address and a notification inbox. Recommended: create a free Resend account, verify a domain you own (or use Resend's shared `onboarding@resend.dev` sender for testing — it can only email your own Resend account address).
- Set `EMAIL_FROM=noreply@yourdomain.com` (verified domain, required for public traffic) and `ADMIN_ALERT_EMAIL=you@youremail.com` — this is where live-chat reports/escalations are emailed to you instantly.
- I cannot invent your email or verify your domain — account ownership stays with you. I only need you to paste the values into Vercel (step 4) and optionally tell me the `ADMIN_ALERT_EMAIL` you chose so I can confirm the wiring.

---

## 1. Create the Neon database (free)

1. Go to [neon.tech](https://neon.tech) → Sign up (free) → Create project `seattle-harbor-bank`.
2. Neon gives you a **connection string** like `postgresql://user:password@ep-cool-pond.us-east-2.aws.neon.tech/neondb?sslmode=require`. Copy the **pooled** one for runtime and the **direct** (unpooled, `-pooler` removed) one for migrations.
3. On your own machine (or in this sandbox with the values as env vars), apply migrations once:

   ```bash
   DATABASE_URL="postgresql://...direct...?sslmode=require" npm run db:deploy
   ```

   This creates all tables. Do not edit the committed migrations.

   **Existing deployments (updating the live Neon database):** after merging the loans/profile update, apply only the new migration `20261221000300_loans_and_profile_email` the same way (`npm run db:deploy` with the **direct** Neon URL skips already-applied migrations), or paste its SQL into the Neon SQL Editor: https://raw.githubusercontent.com/ygygriches-cmyk/seattle-harbor-bank/main/prisma/migrations/20261221000300_loans_and_profile_email/migration.sql — it adds the `LoanApplication` table plus `User.nickname` / `User.pendingEmail` columns. Do not re-run migrations 1–3.

## 2. Create the Resend email account (free)

1. Go to [resend.com](https://resend.com) → Sign up → API Keys → Create key. Copy `RESEND_API_KEY` (starts `re_...`).
2. **Domains** → Add Domain → enter your domain → add the DNS records Resend shows (SPF/DKIM TXT) at your domain registrar → wait for Verified.
3. Your sending address becomes `EMAIL_FROM=noreply@yourdomain.com`.
   - *Fast test mode instead:* skip domain verification and use `EMAIL_FROM=onboarding@resend.dev`. Resend will only deliver to the email address you signed up with (`ADMIN_ALERT_EMAIL` must be that same address in test mode). Fine for a first smoke test.

## 3. Import the repo into Vercel

1. [vercel.com](https://vercel.com) → Sign up with the same GitHub as this repo (`ygygriches-cmyk/seattle-harbor-bank`).
2. **Add New → Project → Import** that repository. Framework: Next.js (auto-detected). Root directory: `./`. Leave the rest default.
3. Before the first deploy, add the **Environment Variables** in step 4 (Vercel lets you add them during import too — Production + Preview).

## 4. Environment variables (Vercel → Settings → Environment Variables)

| Variable | Value | Notes |
|---|---|---|
| `DATABASE_URL` | Neon **pooled** string | Runtime connections |
| `DIRECT_URL` | Neon **direct** string | Used by `prisma migrate deploy` if you run it in CI/build |
| `AUTH_SECRET` | long random string (≥32 chars) | Signs session cookies. Generate: `openssl rand -base64 48` |
| `APP_ENCRYPTION_KEY` | another long random string (≥32 chars) | Encrypts card numbers at rest. Must never change after first deploy |
| `BANKING_PROVIDER_WEBHOOK_SECRET` | another random string | Reserved for future provider webhooks |
| `RESEND_API_KEY` | from step 2 (`re_...`) | Email sending |
| `EMAIL_FROM` | `noreply@yourdomain.com` | Verified sender (step 2) |
| `ADMIN_ALERT_EMAIL` | **your email** | Live-chat escalations + reports land here instantly |
| `ALLOW_SANDBOX_PROVIDER` | `false` | Public deployment: sandbox stays off (also hard-disabled on Vercel) |
| `EXPOSE_DEV_EMAIL_LINKS` | `false` | Never expose verification/reset links in production |
| `NEXT_PUBLIC_APP_URL` | `https://your-domain.vercel.app` (or your custom domain) | Canonical app URL |
| `BLOB_READ_WRITE_TOKEN` | auto-added by Vercel Blob (step 6) | Private profile-photo storage. Without it, photo uploads fail on Vercel with "image storage is not configured" |

Secrets stay in Vercel only — never commit `.env*` files (`.env.example` documents names only).

## 5b. Enable profile photos with Vercel Blob (free, optional but recommended)

By default on Vercel there is nowhere safe to store private profile photos, so uploads are rejected. To turn them on:

1. Vercel dashboard → your project → **Storage** → **Create Database → Blob**.
2. Name it (e.g. `seattle-harbor-bank-photos`) and **connect it to this project** (Production + Preview).
3. Vercel automatically adds `BLOB_READ_WRITE_TOKEN` to the project's environment variables — do not paste it anywhere else.
4. **Deployments → Redeploy** the latest production deployment.
5. Sign in → **Dashboard → Profile** → upload a photo. It displays immediately in the profile header and dashboard header.

No code change is needed: the app already stores photos as private WebP blobs and serves them only to their owner.

## 6. Deploy

Vercel builds on push/merge to `main`. Merging this branch's PR into `main` triggers the production deploy. Build runs `scripts/prisma.mjs generate && next build` (see `vercel.json`); no DB migration runs on Vercel automatically — run step 1.3 against the same Neon DB once.

After deploy, open your Vercel URL and test:

1. **Register** at `/register` → you get a verification email from Resend → click the link → account verified.
2. **Sign in** at `/login` → a session cookie is saved in your browser → you land on `/dashboard`. Refresh the page: you stay signed in.
3. **Forgot password** at `/login` → "Forgot password?" → reset email arrives → set a new password → sign in works with the new password.
4. **Live chat** (bottom-right bubble, every public page): pick a topic — including **Report a problem** — type your message → you get a reference number and you are told the report was escalated. You (`ADMIN_ALERT_EMAIL`) receive an alert email immediately.

## 7. Replying from live chat (owner inbox)

1. Create your owner account via `/register` with your `ADMIN_ALERT_EMAIL` address, verify it like anyone else.
2. Make yourself staff in Neon (SQL editor): `UPDATE "User" SET role='ADMIN' WHERE email='you@youremail.com';`
3. Sign in → **Dashboard → Support** (and **Dashboard → Loans** for loan applications: the admin panel at the bottom lists every application, where you can edit the applicant name, amount, address and account number, add an internal note, and set Submitted / Under review / Not approved). The **ADMIN inbox** section lists every ticket, including anonymous live-chat reports (badged red when escalated). Open one and reply: signed-in customers see the reply in their thread; anonymous chat customers receive it by email at the address they typed in the chat.

## How sign-up / session / reset actually work

- **Registration:** password hashed (scrypt + per-user salt), confirmation email sent via Resend. Unverified accounts cannot sign in.
- **Session:** after login the server sets an `httpOnly`, `Secure`, `SameSite=Lax` cookie (`shb_session`) holding a signed token. It survives page refreshes and browser restarts until expiry/logout. Works on the Vercel domain and any custom domain you attach.
- **Password reset:** `/forgot-password` emails a one-time, expiring link (token stored hashed). `EXPOSE_DEV_EMAIL_LINKS=false` guarantees links are never shown on screen in production.
- **Live chat escalations:** topic "Report a problem" is stored as category `REPORT`; the backend emails `ADMIN_ALERT_EMAIL` the moment the ticket is created. Without `ADMIN_ALERT_EMAIL`, tickets are still saved and visible in the dashboard inbox — the email alert is additive, never blocking.

## Honest limits (unchanged by this guide)

- The app is **banking software, not a chartered/FDIC-insured bank** — the footer says so.
- External payments and card issuing need licensed providers; until configured they refuse honestly (`BANKING_PROVIDER_NOT_CONFIGURED`, cards stay pending/unissued) instead of faking success.
- Sandbox/simulated money is hard-disabled on Vercel (`VERCEL=1`) and `ALLOW_SANDBOX_PROVIDER=false` keeps it off in production.

## Local development (unchanged)

`npm run dev` with a local Postgres (see `.env.example`); `npm run start:local` forces `ALLOW_SANDBOX_PROVIDER=true` for isolated simulator testing on your own machine only.
