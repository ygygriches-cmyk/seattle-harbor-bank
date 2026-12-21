# Seattle Harbor Bank

A full-stack digital banking **simulation**. The preview uses the same Next.js and PostgreSQL application as the source package. It is not a bank and has no real payment rail, card issuers, FX, identity verification, live support team, or FDIC coverage. Enter sample information only.

## Run the application

**Requirements:** Node.js 20.19+ (or 22 LTS), npm, and PostgreSQL. The embedded option is intended for local development on a supported platform as a non-root user. Use your own PostgreSQL installation elsewhere.

### Local preview without an existing PostgreSQL server

```bash
npm ci
cp .env.local.example .env
npm run db:local
```

Leave that terminal running. In a second terminal:

```bash
npm run db:deploy
npm run dev
```

Open `http://localhost:3000`. Choose **Open an Account**, register with sample details, then select **Open Preview Verification** on the sign-in page. Verify the email and sign in. No email is sent in this workflow. Password recovery requires SMTP, even in preview mode; the application never shows anyone a reset token in an unauthenticated response. The local database persists under `.local/postgres`.

### Deploy the simulation with your own infrastructure

1. Set up a PostgreSQL database with UTF-8, backups, and TLS. Use a restricted runtime role and, where possible, a separate migration role.
2. Set the variables in `.env.example` through your deployment environment: `DATABASE_URL`, `PREVIEW_MODE=false`, `APP_URL` (the canonical HTTPS origin, no trailing slash), `SMTP_URL`, and `MAIL_FROM`. Do not commit live secrets. Configure and test the mail sender with your SMTP provider.
3. Run `npm ci`, `npm run db:deploy`, and `npm run build`. Start with `npm start`, or deploy using a Next.js-compatible Node runtime. The PDF and auth routes are not static exports.
4. Terminate TLS at your managed platform or reverse proxy. Preserve the canonical host and protocol, and **overwrite** untrusted forwarded headers (especially client IP). Do not expose the database directly to the internet. Disable preview mode on all public deployments.
5. Verify SMTP, session cookie behavior, throttling, database retention, accessibility, and localization with representative users before any public launch. This is deployable as a demo, not as a regulated financial institution.

## How the sample ledger works

The checking ledger starts at **$800,000.00 USD**. Each user gets **12 debit entries** and **9 credit entries**. The seed amounts sum to **+$65,327.06**, so the starting snapshot after applying all 21 entries is **$865,327.06 USD**. The dashboard and transaction running balances derive from the ledger, not display constants. Amounts are stored in integer cents. A savings transfer creates two offsetting entries in one database transaction; concurrent simulated movements for the same user are serialized. No country setting converts balances or changes their currency. Sample statements and receipts are marked as simulation documents.

## Account and data handling

The application uses salted scrypt password hashes; hashed opaque session and verification tokens; HTTP-only, SameSite session cookies with an eight-hour expiry and Secure on HTTPS; verification and recovery tokens with expiration and single-use checks; database-backed rate limits; and authenticated, user-scoped data access. Users can revoke other active sessions, and password recovery revokes every existing session. Account numbers are truncated before leaving the API. Card numbers are deliberately non-payable identifiers. Profile pictures are resized in the browser before being saved, and the sign-in email is shown read-only. Requests saved from the support dashboard are local notices, not messages to a live help desk. Public “partner” marks and testimonials are illustrative. No third-party social profiles are linked without verified brand accounts.

## Localization

Fourteen language options are included: English, French, Spanish, Portuguese, German, Italian, Arabic, Chinese, Japanese, Dutch, Swahili, Yoruba, Igbo, and Hausa. Runtime copy uses local dictionaries for site sections, account flows, dashboard controls, standard sample ledger descriptions, notifications, and API errors. Arabic switches the layout to right-to-left. User-entered names, memos, identifiers, and fictional merchant names are preserved. Downloaded simulation PDFs and verification/recovery email templates are English; native browser UI uses the browser’s own locale.

Searchable regional settings support 20 locations. The first country is inferred from browser locale, not IP. Country determines time zone, the region used to validate and display phone numbers, and the formatting of dates, numbers, and USD amounts. Language and country persist in the browser and can be saved to the signed-in account. Country time zones are representative where a country spans multiple zones.

The bundled dictionaries were machine-translated and can be edited in `lib/locales/`; have native speakers review them before public deployment. To add a language, add it to `lib/data.ts`, provide a dictionary, and import it in `lib/locales.ts`. `node scripts/extract-copy.cjs` refreshes the public-copy list. The optional `scripts/translate-copy.py` regenerates machine drafts and sends only that public copy to its translation service; it is never required at runtime and must not be used for customer data.

## Verification and file structure

```text
app/
  [[...page]]/page.tsx          Site routing and dashboard access gate
  api/bank/[action]/route.ts    Auth, profile, ledger, cards, support, PDF exports
  layout.tsx, icon.svg          Document shell and identity
  site.tsx, site.css            Responsive site and dashboard
lib/
  data.ts, routes.ts           Ledger seed, locale data, route definitions
  locales.ts, locales/*.json   Bundled translation dictionaries
  server.ts                    Database connection, hashing, sessions, email
prisma/
  schema.prisma, migrations/   PostgreSQL schema and initial migration
public/                        Self-hosted images and fonts
scripts/                       Embedded PostgreSQL, copy tooling, smoke tests
```

Run both suites against a dedicated sample database; they create sample accounts. Install Chromium once for browser tests:

```bash
npm run typecheck
npm run build
npm test
npx playwright install chromium
npm run test:browser
```

Both smoke suites use `TEST_URL` or default to `http://localhost:3000`. They expect a running app with `PREVIEW_MODE=true` and no SMTP. API smoke coverage includes route protection, one-time verification, seed counts and net balance, reauthentication, transfers, insufficient funds, profile and locale persistence, PDF receipt/statement, and logout. Browser coverage includes desktop/mobile navigation, marquee motion and hover pause, country search, translation persistence, Arabic direction, signup/sign-in, transaction search, and profile image persistence. Production SMTP delivery is not exercised by these tests.

## Connect an existing Neon database and deploy from GitHub

1. In Neon, choose a database and branch for this application. From **Connect**, copy the **pooled** PostgreSQL URL for the app and the **direct** (non-pooled) URL for migrations. Keep Neon’s SSL options. Use a dedicated database or branch rather than applying the schema to a database owned by another app.
2. Keep both connection strings private. For local testing, place the pooled URL in the ignored `.env` as `DATABASE_URL`. For your host, add the pooled URL as a server-side environment variable, not a `NEXT_PUBLIC_` variable. Run migrations once against the chosen branch, with the direct URL in your terminal environment:

   ```bash
   # Set NEON_DIRECT_URL privately in your shell or deployment secret manager first.
   DATABASE_URL="$NEON_DIRECT_URL" npm run db:deploy
   ```

   Verify that you are targeting the correct Neon branch before running the command. Do not commit or paste credentials into issues, support chat, or the repository.
3. Extract the source archive. Create an empty **private** GitHub repository, authenticate with your normal GitHub CLI or SSH setup, then run:

   ```bash
   git init -b main
   git add .
   git diff --cached --name-only        # Confirm no .env or credentials are staged.
   git commit -m "Build Seattle Harbor Bank"
   git remote add origin git@github.com:YOUR-USERNAME/YOUR-REPOSITORY.git
   git push -u origin main
   ```

   The included `.github/workflows/ci.yml` builds and tests against an isolated PostgreSQL service. It does not reach Neon or need your production credentials.
4. Import the GitHub repository into a Node-capable deployment host (for example, Vercel), select the Next.js preset, and add `DATABASE_URL`, `APP_URL`, `SMTP_URL`, `MAIL_FROM`, and `PREVIEW_MODE=false` in the project’s private environment settings. Use the live HTTPS site origin for `APP_URL`. GitHub Pages cannot run this app's server routes or Prisma connection. Test account verification and password recovery with your configured mail provider after deployment.

Each registration generates its own database-backed application account number. It stays the same across sign-ins, is masked by default, and can be revealed briefly in Profile after password confirmation. The greeting and profile clock follow the selected region's time zone. Connecting Neon makes account records persistent on hosted PostgreSQL; it does not connect payment rails or turn application account identifiers into bank-issued account numbers.
