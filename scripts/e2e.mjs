#!/usr/bin/env node
/**
 * Real-browser end-to-end test runner (`npm run test:e2e`).
 * - Finds a working Chromium/Chrome binary: CHROMIUM_PATH/CHROME_PATH, common system paths, Playwright
 *   browser caches, and @sparticuz/chromium (with its bundled AL2023 shared libraries on LD_LIBRARY_PATH).
 * - If NO browser binary can be launched on this machine, prints an explicit, honest SKIP report and exits 0.
 * - Otherwise starts an isolated Next server against isolated database `shb_e2e` (never `shb_main` or
 *   `shb_test` rows used elsewhere) with ALLOW_SANDBOX_PROVIDER=true and non-production dev email links, and
 *   executes real user journeys through Chromium with playwright-core. Exits non-zero on any failed step.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const { Client } = require('pg');
const { loadEnvConfig } = require('@next/env');

loadEnvConfig(root, true);

const E2E_DB_NAME = process.env.E2E_DB_NAME || 'shb_e2e';
if (!/^[a-zA-Z0-9_]+$/.test(E2E_DB_NAME)) throw new Error('Invalid E2E_DB_NAME');
const E2E_DB_URL = `postgresql://postgres@127.0.0.1:55432/${E2E_DB_NAME}?schema=public`;
const E2E_PORT = Number(process.env.E2E_PORT || 3199);
const BASE_URL = process.env.E2E_BASE_URL || `http://127.0.0.1:${E2E_PORT}`;

function log(msg) {
  console.log(`[e2e] ${msg}`);
}

function extractTarBuffer(tarBuf, destDir) {
  let off = 0;
  while (off + 512 <= tarBuf.length) {
    const hdr = tarBuf.subarray(off, off + 512);
    if (hdr.every((b) => b === 0)) break;
    const name = hdr.subarray(0, 100).toString('utf8').replace(/\0.*$/, '');
    const size = parseInt(hdr.subarray(124, 136).toString('utf8').replace(/\0.*$/, '').trim() || '0', 8) || 0;
    const type = String.fromCharCode(hdr[156]);
    const cleanName = name.replace(/^\.\//, '');
    if (cleanName.includes('..')) {
      off += Math.ceil(size / 512) * 512 + 512;
      continue;
    }
    const full = path.join(destDir, cleanName);
    off += 512;
    if (type === '5') {
      fs.mkdirSync(full, { recursive: true });
    } else if (type === '0' || type === '\0') {
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, tarBuf.subarray(off, off + size), { mode: 0o755 });
    }
    off += Math.ceil(size / 512) * 512;
  }
}

async function resolveBrowserCandidate() {
  const candidates = [];
  for (const envKey of ['CHROMIUM_PATH', 'CHROME_PATH']) {
    if (process.env[envKey] && fs.existsSync(process.env[envKey])) {
      candidates.push({ name: `env ${envKey}`, executablePath: process.env[envKey], args: ['--no-sandbox'], libDir: null });
    }
  }
  const systemBins = [
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/local/bin/chromium',
  ];
  for (const bin of systemBins) {
    if (fs.existsSync(bin)) {
      candidates.push({ name: bin, executablePath: bin, args: ['--no-sandbox', '--disable-dev-shm-usage'], libDir: null });
    }
  }
  const pwCache = path.join(os.homedir(), '.cache', 'ms-playwright');
  if (fs.existsSync(pwCache)) {
    for (const entry of fs.readdirSync(pwCache)) {
      for (const rel of ['chrome-linux/chrome', 'chrome-linux64/chrome', 'chrome-headless-shell-linux64/chrome-headless-shell']) {
        const p = path.join(pwCache, entry, rel);
        if (fs.existsSync(p)) {
          candidates.push({ name: `playwright cache ${entry}`, executablePath: p, args: ['--no-sandbox'], libDir: null });
        }
      }
    }
  }

  // @sparticuz/chromium fallback with bundled AL2023 libraries (libnss3/libnspr4).
  try {
    const mod = require('@sparticuz/chromium');
    const sparticuz = mod.default || mod;
    if (typeof sparticuz.setGraphicsMode !== 'undefined') sparticuz.setGraphicsMode = false;
    const exec = await sparticuz.executablePath();
    let pkgDir = path.dirname(require.resolve('@sparticuz/chromium'));
    while (pkgDir !== path.dirname(pkgDir) && !fs.existsSync(path.join(pkgDir, 'bin', 'al2023.tar.br'))) {
      pkgDir = path.dirname(pkgDir);
    }
    const brPath = path.join(pkgDir, 'bin', 'al2023.tar.br');
    const libBase = path.join(os.tmpdir(), `shb-chromium-libs-${crypto.createHash('sha1').update(exec).digest('hex').slice(0, 8)}`);
    const libDir = path.join(libBase, 'lib');
    if (fs.existsSync(brPath) && !fs.existsSync(path.join(libDir, 'libnss3.so'))) {
      fs.mkdirSync(libBase, { recursive: true });
      extractTarBuffer(zlib.brotliDecompressSync(fs.readFileSync(brPath)), libBase);
    }
    candidates.push({
      name: '@sparticuz/chromium',
      executablePath: exec,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
      libDir: fs.existsSync(libDir) ? libDir : null,
    });
  } catch (err) {
    log(`@sparticuz/chromium unavailable: ${err?.message || err}`);
  }

  // Check /tmp/chromium directly if already extracted.
  if (fs.existsSync('/tmp/chromium')) {
    const libDir = '/tmp/shb-al2023/lib';
    candidates.push({
      name: '/tmp/chromium',
      executablePath: '/tmp/chromium',
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
      libDir: fs.existsSync(libDir) ? libDir : null,
    });
  }

  for (const c of candidates) {
    const env = { ...process.env };
    if (c.libDir) env.LD_LIBRARY_PATH = [c.libDir, env.LD_LIBRARY_PATH].filter(Boolean).join(path.delimiter);
    try {
      const browser = await chromium.launch({
        executablePath: c.executablePath,
        args: c.args,
        env,
        headless: true,
        timeout: 25_000,
      });
      const page = await browser.newPage();
      await page.setContent('<p>e2e-ok</p>');
      await browser.close();
      log(`Browser ready via ${c.name} -> ${c.executablePath}`);
      return { candidate: c, env };
    } catch (err) {
      log(`Browser candidate ${c.name} failed to launch: ${String(err?.message || err).split('\n')[0]}`);
    }
  }
  return null;
}

function tcpOpen(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const s = net.createConnection({ host, port });
    s.once('connect', () => { s.destroy(); resolve(true); });
    s.once('error', () => { s.destroy(); resolve(false); });
  });
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function ensurePostgresAndDatabase() {
  if (!(await tcpOpen(55432))) {
    log('Starting embedded local PostgreSQL on port 55432...');
    const pgData = process.env.SHB_PG_DATA_DIR || path.join(os.homedir(), '.local-postgres', 'data');
    const res = spawnSync(process.execPath, [path.join(root, 'scripts', 'local-postgres.mjs'), 'start'], {
      env: { ...process.env, SHB_PG_PORT: '55432', SHB_PG_DATA_DIR: pgData },
      stdio: 'inherit',
    });
    if (res.status !== 0 || !(await tcpOpen(55432))) {
      throw new Error('Local PostgreSQL could not be started on 127.0.0.1:55432');
    }
  }
  const client = new Client({ connectionString: 'postgresql://postgres@127.0.0.1:55432/postgres' });
  await client.connect();
  try {
    const found = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [E2E_DB_NAME]);
    if (found.rowCount === 0) {
      await client.query(`CREATE DATABASE "${E2E_DB_NAME}"`);
      log(`Created isolated e2e database ${E2E_DB_NAME}`);
    }
  } finally {
    await client.end();
  }

  // Clean e2e database state with a single TRUNCATE ... CASCADE after running migrations.
  const tsxCli = path.join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs');
  const mig = spawnSync(process.execPath, [tsxCli, path.join(root, 'scripts', 'migrate-deploy.ts')], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: E2E_DB_URL, PRISMA_CLIENT_ENGINE_TYPE: 'client' },
    encoding: 'utf8',
  });
  if (mig.status !== 0) {
    throw new Error(`Migration on ${E2E_DB_NAME} failed:\n${(mig.stderr || mig.stdout || '').slice(-1500)}`);
  }
}

function base32Decode(str) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of str.replace(/=+$/g, '').toUpperCase()) {
    const idx = alphabet.indexOf(ch);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function computeTotp(secret, atMs = Date.now()) {
  const key = base32Decode(secret);
  const counter = Math.floor(atMs / 30_000);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const binary = ((hmac[offset] & 0x7f) << 24) | ((hmac[offset + 1] & 0xff) << 16) | ((hmac[offset + 2] & 0xff) << 8) | (hmac[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, '0');
}

async function runE2E(browser, launchEnv, managedByUs) {
  const results = [];
  async function step(name, fn) {
    await fn();
    results.push(name);
    console.log(`  ✓ ${name}`);
  }

  async function pollPage(targetPage, fn, arg, timeoutMs = 45_000, label = 'condition') {
    const start = Date.now();
    let last;
    while (Date.now() - start < timeoutMs) {
      last = await targetPage.evaluate(fn, arg);
      if (last && (typeof last !== 'object' || last.ok !== false)) {
        if (last === true || typeof last !== 'object' || last.done === true || Array.isArray(last)) return last;
      }
      if (last && typeof last === 'object' && last.done === true) return last;
      await sleep(600);
    }
    throw new Error(`Timed out after ${timeoutMs}ms waiting for ${label}. Last value: ${JSON.stringify(last)?.slice(0, 500)}`);
  }

  // Ensure server is running (reuse external E2E_BASE_URL if provided via env explicitly).
  let serverProc = null;
  const logsDir = path.join(root, '.local');
  fs.mkdirSync(logsDir, { recursive: true });
  const serverLogPath = path.join(logsDir, 'e2e-server.log');
  const logStream = fs.openSync(serverLogPath, 'w');

  try {
    if (!managedByUs) return results;
    const nextBin = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
    const serverEnv = {
      ...process.env,
      ...launchEnv,
      NODE_ENV: 'development',
      DATABASE_URL: E2E_DB_URL,
      ALLOW_SANDBOX_PROVIDER: 'true',
      EXPOSE_DEV_EMAIL_LINKS: 'true',
      EMAIL_DELIVERY_MODE: 'log',
      ALLOW_LOCAL_PRIVATE_STORAGE: 'true',
      PRISMA_CLIENT_ENGINE_TYPE: 'client',
      NEXT_PUBLIC_APP_URL: BASE_URL,
    };
    delete serverEnv.VERCEL;
    delete serverEnv.BANKING_PROVIDER_API_URL;
    delete serverEnv.BANKING_PROVIDER_API_KEY;
    delete serverEnv.CARD_PROVIDER_API_URL;
    delete serverEnv.CARD_PROVIDER_API_KEY;
    serverEnv.BANKING_PROVIDER_WEBHOOK_SECRET = 'e2e-webhook-hmac-secret-32bytes-min!!';

    log(`Starting Next dev server on ${BASE_URL} (DB=${E2E_DB_NAME})...`);
    serverProc = spawn(process.execPath, [nextBin, 'dev', '-H', '0.0.0.0', '-p', String(new URL(BASE_URL).port || E2E_PORT)], {
      cwd: root,
      env: serverEnv,
      stdio: ['ignore', logStream, logStream],
      detached: false,
    });

    const deadline = Date.now() + 120_000;
    let up = false;
    while (Date.now() < deadline) {
      try {
        const r = await fetch(`${BASE_URL}/api/public/capabilities`);
        if (r.status === 200) { up = true; break; }
      } catch {
        // Starting up.
      }
      await sleep(1200);
    }
    if (!up) throw new Error(`Next dev server did not become ready on ${BASE_URL}. See ${serverLogPath}`);

    // Pre-warm key pages in parallel so Playwright navigation is fast in dev mode.
    await Promise.allSettled(
      ['/', '/login', '/register', '/contact', '/support', '/dashboard', '/verify-email'].map((p) => fetch(`${BASE_URL}${p}`)),
    );

    const context1 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context1.newPage();
    page.setDefaultTimeout(60_000);
    page.setDefaultNavigationTimeout(90_000);

    // ------------------------------------------------------------------
    // 1. PUBLIC SITE, HONESTY LABELS, MARQUEE, 249 COUNTRIES, 14 LOCALES, RTL
    // ------------------------------------------------------------------
    await step('Homepage loads (200), brand and honest "not a bank" disclosures visible', async () => {
      const resp = await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
      if (!resp || resp.status() !== 200) throw new Error(`Homepage status ${resp?.status()}`);
      await page.locator('h1').first().waitFor();
      const disclosure = await page.locator('footer').innerText();
      if (!disclosure.includes('not a chartered or FDIC-insured bank')) throw new Error('Footer missing bank/FDIC honesty disclosure');
    });

    await step('Homepage has no technology marquee strip, floating pill, or code/vendor wording', async () => {
      if ((await page.locator('.marquee-track').count()) !== 0) throw new Error('Technology marquee strip still rendered on homepage');
      const bodyText = await page.locator('body').innerText();
      for (const term of ['Prisma', 'BCrypt', 'PostgreSQL', 'AES-256', 'TOTP']) {
        if (bodyText.includes(term)) throw new Error(`Homepage still shows technical wording: ${term}`);
      }
    });

    await step('Stats show live metrics only (no design-target block) and no fabricated-testimonial empty state', async () => {
      const targetNote = await page.locator('[data-testid="stats-target-note"]').count();
      if (targetNote !== 0) throw new Error('Design-target block still rendered');
      const statsText = await page.locator('[data-testid="stats-section"]').innerText();
      if (statsText.includes('51,300')) throw new Error('Fake target figure still visible in stats section');
      const trustText = await page.getByText('No verified customer testimonials have been published yet.').count();
      if (trustText !== 0) throw new Error('Testimonial empty-state box still rendered');
    });

    await step('Country selector lists exactly 249 countries and language selector lists 14 languages', async () => {
      await page.locator('[data-testid="language-trigger"]:visible').first().click();
      await page.locator('[data-testid="language-search"]').waitFor();
      const langCount = await page.locator('[data-locale]').count();
      if (langCount !== 14) throw new Error(`Expected 14 language options, found ${langCount}`);
      await page.keyboard.press('Escape');

      await page.locator('[data-testid="country-trigger"]:visible').first().click();
      await page.locator('[data-testid="country-search"]').waitFor();
      const countryCount = await page.locator('[data-country]').count();
      if (countryCount !== 249) throw new Error(`Expected 249 country options, found ${countryCount}`);
      await page.locator('[data-testid="country-search"]').fill('Nigeria');
      await page.locator('[data-country="NG"]').first().click();
      await sleep(500);
    });

    await step('Arabic locale sets dir="rtl" on <html> with zero horizontal overflow on mobile (360px)', async () => {
      await page.setViewportSize({ width: 360, height: 780 });
      // Switch to Arabic via the mobile drawer's picker on 360px, then back to English cleanly.
      await page.locator('button[aria-controls="mobile-navigation"]:visible').click();
      await page.locator('[data-testid="mobile-nav"]').waitFor();
      await page.locator('[data-testid="mobile-nav"] [data-testid="language-trigger"]').click();
      await page.locator('[data-testid="mobile-nav"] [data-locale="ar"]').click();
      await page.waitForFunction(() => document.documentElement.dir === 'rtl' && document.documentElement.lang === 'ar');
      await sleep(400);
      const overflowAr360 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (overflowAr360 > 1) throw new Error(`Mobile RTL horizontal overflow (with drawer): ${overflowAr360}px`);

      await page.locator('[data-testid="mobile-nav"] [data-testid="language-trigger"]').click();
      await page.locator('[data-testid="mobile-nav"] [data-locale="en"]').click();
      await page.waitForFunction(() => document.documentElement.dir === 'ltr' && document.documentElement.lang === 'en');
      await page.locator('[data-testid="mobile-nav"] [data-testid="country-trigger"]').click();
      await page.locator('[data-testid="mobile-nav"] [data-testid="country-search"]').fill('United States');
      await page.locator('[data-testid="mobile-nav"] [data-country="US"]').first().click();
      await pollPage(page, () => ({ done: document.cookie.includes('shb_locale=en') && document.cookie.includes('shb_country=US') }), null, 15_000, 'en/US cookies');

      // Close mobile drawer with Escape and verify homepage mobile LTR overflow is zero too.
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.querySelector('[data-testid="mobile-nav"]'));
      const overflowEn360 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (overflowEn360 > 1) throw new Error(`Mobile LTR horizontal overflow: ${overflowEn360}px`);
    });

    await step('Working mobile hamburger menu navigates cleanly (360px, no overflow)', async () => {
      await page.setViewportSize({ width: 360, height: 780 });
      await page.locator('button[aria-controls="mobile-navigation"]:visible').click();
      await page.locator('[data-testid="mobile-nav"]').waitFor();
      await page.locator('[data-testid="mobile-nav"] a[href="/support"]').click();
      await page.waitForURL('**/support');
      await page.waitForFunction(() => !document.querySelector('[data-testid="mobile-nav"]'));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (overflow > 1) throw new Error(`Support page horizontal overflow: ${overflow}px`);
      await page.setViewportSize({ width: 1280, height: 900 });
    });

    await step('Public contact form persists message in PostgreSQL and returns a reference', async () => {
      await page.goto(`${BASE_URL}/contact`);
      await page.locator('[data-testid="contact-form"] input[name="name"]').fill('Casey Visitor');
      await page.locator('[data-testid="contact-form"] input[name="email"]').fill(`visitor-${Date.now()}@example.com`);
      await page.locator('[data-testid="contact-form"] input[name="subject"]').fill('Platform integration inquiry');
      await page.locator('[data-testid="contact-form"] textarea[name="message"]').fill('Hello, how does the banking provider webhook adapter work?');
      await page.locator('[data-testid="contact-form"] button[type="submit"]').click();
      await page.locator('[data-testid="contact-success"]').waitFor();
    });

    // ------------------------------------------------------------------
    // 2. SANDBOX EXPLORER ($800,000.00, 21 postings, 9 credits / 12 debits)
    // ------------------------------------------------------------------
    await step('Sandbox Explorer opens isolated $800,000.00 simulated account with sandbox honesty banner', async () => {
      await page.goto(`${BASE_URL}/`);
      await page.locator('[data-testid="sandbox-explore-btn"]:visible').first().click();
      await page.waitForURL('**/dashboard', { timeout: 90_000 });
      await page.locator('[data-testid="overview-available-balance"]').waitFor();
      const bal = (await page.locator('[data-testid="overview-available-balance"]').innerText()).trim();
      if (bal !== '$800,000.00') throw new Error(`Expected initial sandbox balance $800,000.00, got ${bal}`);
      await page.locator('[data-testid="sandbox-banner"]').waitFor();
    });

    await step('Overview shows green ACTIVE badge, live clock, and eye toggle hides/shows the balance', async () => {
      const badge = await page.locator('[data-testid="account-active-badge"]').innerText();
      if (!/active/i.test(badge)) throw new Error(`ACTIVE badge missing/invalid: ${badge}`);
      await page.locator('[data-testid="overview-clock"]').waitFor();
      const clockText = (await page.locator('[data-testid="overview-clock"]').innerText()).trim();
      if (clockText.length < 6) throw new Error(`Live clock rendered no date/time: ${clockText}`);
      await page.locator('[data-testid="balance-visibility-toggle"]').click();
      const hiddenBal = (await page.locator('[data-testid="overview-available-balance"]').innerText()).trim();
      if (hiddenBal.includes('$') || hiddenBal.includes('800')) throw new Error(`Balance not hidden after eye toggle: ${hiddenBal}`);
      await page.locator('[data-testid="balance-visibility-toggle"]').click();
      const shownBal = (await page.locator('[data-testid="overview-available-balance"]').innerText()).trim();
      if (!shownBal.includes('800')) throw new Error(`Balance not restored after second eye toggle: ${shownBal}`);
    });

    await step('Sandbox ledger has exactly 21 entries: 9 credits and 12 debits on checking', async () => {
      const stats = await page.evaluate(async () => {
        const accs = (await (await fetch('/api/accounts')).json()).accounts;
        const chk = accs.find((a) => a.type === 'CHECKING');
        const tx = await (await fetch(`/api/transactions?accountId=${chk.id}&limit=100`)).json();
        return {
          total: tx.total,
          len: tx.items.length,
          credits: tx.items.filter((t) => t.direction === 'CREDIT').length,
          debits: tx.items.filter((t) => t.direction === 'DEBIT').length,
          checkingCents: chk.currentBalanceCents,
          sandboxFlags: accs.every((a) => a.isSandbox === true),
        };
      });
      if (stats.total !== 21 || stats.credits !== 9 || stats.debits !== 12 || stats.checkingCents !== '80000000' || !stats.sandboxFlags) {
        throw new Error(`Sandbox ledger invariants failed: ${JSON.stringify(stats)}`);
      }
      await page.goto(`${BASE_URL}/dashboard/transactions`);
      await page.locator('[data-testid="transactions-table"] tbody tr').first().waitFor();
    });

    await step('Transaction receipt offers PDF download, print, WhatsApp, Telegram and share actions', async () => {
      await page.locator('[data-testid="transactions-table"] tbody tr').first().click();
      await page.locator('[data-testid="receipt-download-pdf"]').waitFor({ timeout: 30_000 });
      await page.locator('[data-testid="receipt-print"]').waitFor();
      const waHref = await page.locator('[data-testid="receipt-whatsapp"]').getAttribute('href');
      if (!waHref || !waHref.includes('wa.me')) throw new Error(`WhatsApp receipt link invalid: ${waHref}`);
      const tgHref = await page.locator('[data-testid="receipt-telegram"]').getAttribute('href');
      if (!tgHref || !tgHref.includes('t.me/share')) throw new Error(`Telegram receipt link invalid: ${tgHref}`);
      await page.locator('[data-testid="receipt-share"]').waitFor();
      await page.locator('div[role="dialog"] button[aria-label="Close"]').first().click();
      await page.waitForFunction(() => !document.querySelector('div[role="dialog"]'));
    });

    await step('Changing country to Nigeria keeps sandbox currency USD and balance unchanged', async () => {
      await page.locator('[data-testid="country-trigger"]:visible').first().click();
      await page.locator('[data-testid="country-search"]').fill('Nigeria');
      const waitPref = page.waitForResponse((r) => r.url().includes('/api/preferences') && r.request().method() === 'POST');
      await page.locator('[data-country="NG"]').first().click();
      await waitPref;
      await sleep(300);
      const check = await page.evaluate(async () => {
        const accs = (await (await fetch('/api/accounts')).json()).accounts;
        return accs.map((a) => ({ currency: a.currency, currentBalanceCents: a.currentBalanceCents }));
      });
      if (check.some((c) => c.currency !== 'USD') || check[0].currentBalanceCents !== '80000000') {
        throw new Error(`Currency/balance changed after country change: ${JSON.stringify(check)}`);
      }
    });

    await step('External payment stays PENDING_PROVIDER with hold ($0 balance change) until simulated settle webhook; failure releases hold without posting', async () => {
      await page.goto(`${BASE_URL}/dashboard/payments`);
      await page.locator('[data-testid="payments-banner"]').waitFor();
      await page.waitForFunction(() => {
        const sel = document.querySelector('#pay-ben');
        return sel && sel.options.length > 1;
      });

      // Create $100 external transfer -> remains PENDING_PROVIDER with active hold.
      const before = await page.evaluate(async () => (await (await fetch('/api/accounts')).json()).accounts.find((a) => a.type === 'CHECKING'));
      await page.locator('#pay-account').selectOption(before.id);
      await page.locator('#pay-kind').selectOption('EXTERNAL_TRANSFER');
      await page.locator('#pay-amount').fill('100.00');
      await page.locator('[data-testid="payment-form"] button[type="submit"]').click();

      await page.waitForFunction(() => {
        const btn = document.querySelector('[data-testid^="sim-settle-"]');
        return Boolean(btn);
      }, null, { timeout: 30_000 });
      const afterCreate = await page.evaluate(async (acctId) => {
        const accs = (await (await fetch('/api/accounts')).json()).accounts;
        const chk = accs.find((a) => a.id === acctId);
        const pm = (await (await fetch('/api/payments')).json()).payments;
        return { current: chk.currentBalanceCents, holds: chk.activeHoldsCents, order: pm[0] };
      }, before.id);
      if (afterCreate.order.status !== 'PENDING_PROVIDER' || afterCreate.current !== '80000000' || afterCreate.holds !== '10000') {
        throw new Error(`Pending provider / hold invariant broken: ${JSON.stringify(afterCreate)}`);
      }

      // Simulate signed settlement webhook -> $100 captured and posted.
      const pid1 = afterCreate.order.id;
      await page.locator(`[data-testid="sim-settle-${pid1}"]`).click();
      await pollPage(page, async (orderId) => {
        const r = await fetch('/api/payments');
        const d = await r.json();
        const found = (d.payments || []).find((x) => x.id === orderId);
        return { done: Boolean(found && found.status === 'SETTLED'), status: found?.status || d.error };
      }, pid1, 60_000, `payment ${pid1} to become SETTLED`);
      const afterSettle = await page.evaluate(async (acctId) => {
        const chk = (await (await fetch('/api/accounts')).json()).accounts.find((a) => a.id === acctId);
        return { current: chk.currentBalanceCents, holds: chk.activeHoldsCents };
      }, before.id);
      if (afterSettle.current !== '79990000' || afterSettle.holds !== '0') {
        throw new Error(`Post-settlement balance mismatch: ${JSON.stringify(afterSettle)}`);
      }

      // Second order $50 -> decline webhook -> FAILED + hold released + NO extra balance change.
      await page.locator('#pay-kind').selectOption('EXTERNAL_TRANSFER');
      await page.locator('#pay-amount').fill('50.00');
      await page.locator('[data-testid="payment-form"] button[type="submit"]').click();
      await page.waitForFunction(
        (prevId) => {
          const btns = Array.from(document.querySelectorAll('[data-testid^="sim-fail-"]'));
          return btns.some((b) => b.getAttribute('data-testid') !== `sim-fail-${prevId}`);
        },
        pid1,
        { timeout: 30_000 },
      );
      const pendingIds = await page.evaluate(async () => {
        const pm = (await (await fetch('/api/payments')).json()).payments;
        return pm.filter((p) => p.status === 'PENDING_PROVIDER').map((p) => p.id);
      });
      if (!pendingIds.length) throw new Error('Expected a second PENDING_PROVIDER payment order');
      const pid2 = pendingIds[0];
      await page.locator(`[data-testid="sim-fail-${pid2}"]`).click();
      await pollPage(page, async (orderId) => {
        const r = await fetch('/api/payments');
        const d = await r.json();
        const found = (d.payments || []).find((x) => x.id === orderId);
        return { done: Boolean(found && found.status === 'FAILED'), status: found?.status };
      }, pid2, 60_000, `payment ${pid2} to become FAILED`);
      const afterFail = await page.evaluate(async (acctId) => {
        const chk = (await (await fetch('/api/accounts')).json()).accounts.find((a) => a.id === acctId);
        return { current: chk.currentBalanceCents, holds: chk.activeHoldsCents };
      }, before.id);
      if (afterFail.current !== '79990000' || afterFail.holds !== '0') {
        throw new Error(`Failed payment must release hold without balance change: ${JSON.stringify(afterFail)}`);
      }
    });

    await step('Sandbox internal transfer moves simulated funds between checking and savings instantly', async () => {
      await page.goto(`${BASE_URL}/dashboard/transfers`);
      await page.locator('[data-testid="internal-transfer-form"]').waitFor();
      const ids = await page.evaluate(async () => {
        const accs = (await (await fetch('/api/accounts')).json()).accounts;
        return { chk: accs.find((a) => a.type === 'CHECKING').id, sav: accs.find((a) => a.type === 'SAVINGS').id };
      });
      await page.locator('#from-account').selectOption(ids.chk);
      await page.locator('#to-account').selectOption(ids.sav);
      await page.locator('#transfer-amount').fill('250.00');
      await page.locator('[data-testid="internal-transfer-form"] button[type="submit"]').click();
      await page.locator('[data-testid="transfer-success"]').waitFor();
      const bals = await page.evaluate(async () => (await (await fetch('/api/accounts')).json()).accounts.map((a) => ({ type: a.type, c: a.currentBalanceCents })));
      const chkBal = bals.find((b) => b.type === 'CHECKING')?.c;
      const savBal = bals.find((b) => b.type === 'SAVINGS')?.c;
      if (chkBal !== '79965000' || savBal !== '25000') throw new Error(`Unexpected balances after transfer: ${JSON.stringify(bals)}`);
    });

    await step('Sandbox cards labeled non-working test fixtures; step-up reveal works; freeze/unfreeze and limits persist', async () => {
      await page.goto(`${BASE_URL}/dashboard/cards`);
      await page.locator('[data-testid="card-sandbox-banner"]').waitFor();
      await page.locator('[data-testid^="reveal-btn-"]').first().waitFor();
      await page.locator('[data-testid^="reveal-btn-"]').first().click();

      // If step-up modal appears (stepUp window expired), confirm sandbox step-up.
      const modal = page.locator('[data-testid="stepup-modal"]');
      try {
        await modal.waitFor({ timeout: 4_000 });
        await modal.locator('button[type="submit"]').click();
      } catch {
        // Already step-up verified on session creation.
      }
      await page.locator('[data-testid^="revealed-details-"]').first().waitFor({ timeout: 30_000 });
      const revText = await page.locator('[data-testid^="revealed-details-"]').first().innerText();
      if (!revText.includes('CVV') || !/\d{3}/.test(revText)) throw new Error(`Unexpected revealed details text: ${revText}`);

      const targetId = await page.evaluate(async () => {
        const r = await (await fetch('/api/cards')).json();
        return r.cards.find((c) => c.status === 'ACTIVE').id;
      });
      const cardBox = page.locator(`[data-testid="card-item-${targetId}"]`);
      await cardBox.getByRole('button', { name: 'Freeze', exact: true }).click();
      await pollPage(page, async (id) => {
        const d = await (await fetch('/api/cards')).json();
        return { done: d.cards.find((c) => c.id === id)?.status === 'FROZEN', st: d.cards.find((c) => c.id === id)?.status };
      }, targetId, 45_000, 'card FROZEN');
      await cardBox.getByRole('button', { name: 'Unfreeze', exact: true }).click();
      await pollPage(page, async (id) => {
        const d = await (await fetch('/api/cards')).json();
        return { done: d.cards.find((c) => c.id === id)?.status === 'ACTIVE', st: d.cards.find((c) => c.id === id)?.status };
      }, targetId, 45_000, 'card ACTIVE');

      const daily = page.locator(`#daily-${targetId}`);
      await daily.fill('350.00');
      await cardBox.getByRole('button', { name: 'Save limits', exact: true }).click();
      await pollPage(page, async (id) => {
        const d = await (await fetch('/api/cards')).json();
        return { done: d.cards.find((c) => c.id === id)?.dailyLimitCents === '35000', v: d.cards.find((c) => c.id === id)?.dailyLimitCents };
      }, targetId, 45_000, 'card daily limit 35000');
    });

    // ------------------------------------------------------------------
    // 3. REAL CUSTOMER ACCOUNT ($0.00 opening, PENDING cards, no external settlement without live provider)
    // ------------------------------------------------------------------
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const p2 = await ctx2.newPage();
    p2.setDefaultTimeout(60_000);
    p2.setDefaultNavigationTimeout(90_000);

    const testEmail = `maya.harbor.${Date.now()}@example.com`;
    const strongPassword = 'Harbor!TestPass2026x';

    await step('Registration creates PENDING_VERIFICATION real account, opens at $0.00, shows honest dev email link (non-prod)', async () => {
      await p2.goto(`${BASE_URL}/register`);
      await p2.locator('#reg-fullName').fill('Maya Harbor');
      await p2.locator('#reg-email').fill(testEmail);
      await p2.locator('#reg-phone').fill('2065550199');
      await p2.locator('#reg-country').selectOption('US');
      await p2.locator('#reg-addressLine1').fill('1200 Alaskan Way');
      await p2.locator('#reg-city').fill('Seattle');
      await p2.locator('#reg-region').fill('WA');
      await p2.locator('#reg-postalCode').fill('98101');
      await p2.locator('#reg-password').fill(strongPassword);
      await p2.locator('#reg-confirmPassword').fill(strongPassword);
      await p2.locator('input[name="acceptTerms"]').check();
      await p2.locator('[data-testid="register-submit"]').click();
      await p2.locator('[data-testid="register-success"]').waitFor({ timeout: 60_000 });
      await p2.locator('[data-testid="dev-email-notice"]').waitFor();
      const linkText = await p2.locator('[data-testid="dev-email-link"]').getAttribute('href');
      if (!linkText || !linkText.startsWith('/verify-email?token=')) throw new Error(`Unexpected dev email link: ${linkText}`);
      p2._devVerifyHref = linkText;
    });

    await step('Unverified user cannot sign in (honest EMAIL_NOT_VERIFIED message shown from dict.errors)', async () => {
      await p2.goto(`${BASE_URL}/login`);
      await p2.locator('#login-email').fill(testEmail);
      await p2.locator('#login-password').fill(strongPassword);
      await p2.locator('[data-testid="login-submit"]').click();
      await p2.locator('[data-testid="login-card"] [role="alert"]').waitFor();
      const msg = await p2.locator('[data-testid="login-card"] [role="alert"]').innerText();
      if (!/verify your email/i.test(msg)) throw new Error(`Unexpected pre-verification login message: ${msg}`);
    });

    await step('Verification link verifies email, user signs in and lands on $0.00 USD account (not sandbox)', async () => {
      await p2.goto(`${BASE_URL}${p2._devVerifyHref}`);
      await p2.locator('[data-testid="verify-status-ok"]').waitFor({ timeout: 45_000 });
      await p2.goto(`${BASE_URL}/login`);
      await p2.locator('#login-email').fill(testEmail);
      await p2.locator('#login-password').fill(strongPassword);
      await p2.locator('[data-testid="login-submit"]').click();
      await p2.waitForURL('**/dashboard', { timeout: 90_000 });
      await p2.locator('[data-testid="overview-available-balance"]').waitFor();
      const b = (await p2.locator('[data-testid="overview-available-balance"]').innerText()).trim();
      if (b !== '$0.00') throw new Error(`New real account balance should be $0.00, got ${b}`);
      if ((await p2.locator('[data-testid="sandbox-banner"]').count()) !== 0) throw new Error('Real customer account must NOT show sandbox banner');
      const realAccs = await p2.evaluate(async () => (await (await fetch('/api/accounts')).json()).accounts);
      if (!realAccs.length || !realAccs.every((a) => a.isSandbox === false && a.currentBalanceCents === '0' && a.currency === 'USD')) {
        throw new Error(`Real accounts invariant broken: ${JSON.stringify(realAccs)}`);
      }
      p2._checkingId = realAccs.find((a) => a.type === 'CHECKING').id;
    });

    await step('Opening a second savings account starts at $0.00; internal transfer with insufficient funds is rejected', async () => {
      await p2.goto(`${BASE_URL}/dashboard/accounts`);
      await p2.locator('#acct-name').fill('Rainy Day Savings');
      await sleep(700);
      if ((await p2.locator('#acct-name').inputValue()) !== 'Rainy Day Savings') {
        await p2.locator('#acct-name').fill('Rainy Day Savings');
      }
      await p2.locator('#acct-type').selectOption('SAVINGS');
      await p2.locator('[data-testid="open-account-form"] button[type="submit"]').click();
      await p2.locator('[data-testid="account-opened-msg"]').waitFor({ timeout: 30_000 });
      const savId = await p2.evaluate(async () => (await (await fetch('/api/accounts')).json()).accounts.find((a) => a.type === 'SAVINGS')?.id);
      if (!savId) throw new Error('Savings account was not created');

      await p2.goto(`${BASE_URL}/dashboard/transfers`);
      await p2.locator('#from-account').selectOption(p2._checkingId);
      await p2.locator('#to-account').selectOption(savId);
      await p2.locator('#transfer-amount').fill('10.00');
      await p2.locator('[data-testid="internal-transfer-form"] button[type="submit"]').click();
      await p2.locator('[data-testid="transfers-page"] [role="alert"]').waitFor();
      const msg = await p2.locator('[data-testid="transfers-page"] [role="alert"]').innerText();
      if (!/insufficient/i.test(msg)) throw new Error(`Expected insufficient funds error, got: ${msg}`);
      const cents = await p2.evaluate(async () => (await (await fetch('/api/accounts')).json()).accounts.map((a) => a.currentBalanceCents));
      if (cents.some((c) => c !== '0')) throw new Error('Account balances must remain $0.00 after rejected transfer');
    });

    await step('External payment attempt with no live banking provider fails honestly (BANKING_PROVIDER_NOT_CONFIGURED), creates no holds or PENDING_PROVIDER order', async () => {
      await p2.goto(`${BASE_URL}/dashboard/beneficiaries`);
      await p2.locator('#ben-name').fill('Pacific Utility Payee');
      await p2.locator('#ben-bank').fill('External Regional Bank');
      await p2.locator('#ben-routing').fill('021000021');
      await p2.locator('#ben-acctnum').fill('123456789012');
      await p2.locator('#ben-country').selectOption('US');
      await sleep(700);
      const benValues = await p2.evaluate(() => ({
        name: document.querySelector('#ben-name')?.value || '',
        bank: document.querySelector('#ben-bank')?.value || '',
        routing: document.querySelector('#ben-routing')?.value || '',
        acctnum: document.querySelector('#ben-acctnum')?.value || '',
      }));
      if (benValues.name !== 'Pacific Utility Payee') await p2.locator('#ben-name').fill('Pacific Utility Payee');
      if (benValues.bank !== 'External Regional Bank') await p2.locator('#ben-bank').fill('External Regional Bank');
      if (benValues.routing !== '021000021') await p2.locator('#ben-routing').fill('021000021');
      if (benValues.acctnum !== '123456789012') await p2.locator('#ben-acctnum').fill('123456789012');
      if ((await p2.locator('#ben-country').inputValue()) !== 'US') await p2.locator('#ben-country').selectOption('US');
      await p2.locator('[data-testid="beneficiary-form"] button[type="submit"]').click();
      await pollPage(p2, async () => {
        const d = await (await fetch('/api/beneficiaries')).json();
        return { done: Boolean(d.beneficiaries && d.beneficiaries.some((b) => b.kind === 'EXTERNAL')) };
      }, null, 45_000, 'external beneficiary created');

      await p2.goto(`${BASE_URL}/dashboard/payments`);
      await p2.locator('[data-testid="payments-banner"]').waitFor();
      await p2.locator('#pay-account').selectOption(p2._checkingId);
      await p2.locator('#pay-amount').fill('25.00');
      await sleep(700);
      if ((await p2.locator('#pay-amount').inputValue()) !== '25.00') await p2.locator('#pay-amount').fill('25.00');
      await p2.locator('[data-testid="payment-form"] button[type="submit"]').click();
      await p2.locator('[data-testid="payments-error"]').waitFor({ timeout: 30_000 });
      const msg = await p2.locator('[data-testid="payments-error"]').innerText();
      if (!msg.includes('Live banking provider is not configured')) throw new Error(`Expected honest provider error, got: ${msg}`);
      const check = await p2.evaluate(async () => {
        const p = (await (await fetch('/api/payments')).json()).payments;
        const accs = (await (await fetch('/api/accounts')).json()).accounts;
        return { count: p.length, allZero: accs.every((a) => a.currentBalanceCents === '0') };
      });
      if (check.count !== 0 || !check.allZero) throw new Error(`External payment should not create local orders/balances: ${JSON.stringify(check)}`);
    });

    await step('Real card request stays PENDING (unissued, last4 null, no PAN reveal button) with clear explanation', async () => {
      await p2.goto(`${BASE_URL}/dashboard/cards`);
      await p2.locator('[data-testid="card-live-banner"]').waitFor();
      await p2.locator('#card-type').selectOption('VIRTUAL');
      await p2.locator('#card-account').selectOption(p2._checkingId);
      await sleep(600);
      if ((await p2.locator('#card-type').inputValue()) !== 'VIRTUAL') await p2.locator('#card-type').selectOption('VIRTUAL');
      if ((await p2.locator('#card-account').inputValue()) !== p2._checkingId) await p2.locator('#card-account').selectOption(p2._checkingId);
      await p2.locator('[data-testid="card-request-form"] button[type="submit"]').click();
      await p2.locator('[data-status="PENDING"]').first().waitFor({ timeout: 30_000 });
      const pendingCount = await p2.locator('[data-status="PENDING"]').count();
      if (pendingCount < 1) throw new Error('No PENDING card element rendered');
      const noteText = await p2.locator('[data-testid="pending-card-note"]').first().innerText();
      if (!noteText.includes('not issued cards')) throw new Error(`Missing non-issued card warning: ${noteText}`);
      const apiCards = await p2.evaluate(async () => fetch('/api/cards').then((r) => r.json()));
      if (apiCards.cardIssuanceEnabled !== false || !apiCards.cards.every((c) => c.status === 'PENDING' && c.last4 === null)) {
        throw new Error('Card API exposed issued fields on unissued card!');
      }
      if (await p2.locator('[data-testid^="reveal-btn-"]').count()) throw new Error('PENDING card must not have reveal-details button');
    });

    await step('Dashboard language/country preferences persist in cookies, switch Arabic RTL, and never touch USD currency or $0.00 balance', async () => {
      await p2.goto(`${BASE_URL}/dashboard`);
      await p2.locator('[data-testid="overview-available-balance"]').waitFor();
      await p2.locator('[data-testid="language-trigger"]:visible').first().click();
      const langPost = p2.waitForResponse((r) => r.url().includes('/api/preferences') && r.request().method() === 'POST');
      await p2.locator('[data-locale="ar"]').first().click();
      await langPost;
      await p2.waitForFunction(() => document.documentElement.lang === 'ar' && document.documentElement.dir === 'rtl');
      const overflowAr = await p2.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (overflowAr > 1) throw new Error(`Dashboard Arabic RTL overflow: ${overflowAr}px`);

      await p2.reload({ waitUntil: 'domcontentloaded' });
      await p2.locator('[data-testid="overview-available-balance"]').waitFor();
      const persisted = await p2.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir }));
      if (persisted.lang !== 'ar' || persisted.dir !== 'rtl') throw new Error(`RTL preference did not persist on reload: ${JSON.stringify(persisted)}`);

      await p2.locator('[data-testid="country-trigger"]:visible').first().click();
      await p2.locator('[data-testid="country-search"]').fill('Japan');
      const waitC = p2.waitForResponse((r) => r.url().includes('/api/preferences') && r.request().method() === 'POST');
      await p2.locator('[data-country="JP"]').first().click();
      await waitC;
      const moneyCheck = await p2.evaluate(async () => {
        const b = (document.querySelector('[data-testid="overview-available-balance"]') || {}).textContent || '';
        const accs = (await (await fetch('/api/accounts')).json()).accounts;
        return { b: b.trim(), currencies: accs.map((a) => a.currency), cents: accs.map((a) => a.currentBalanceCents) };
      });
      const usdSymbolShown = moneyCheck.b.includes('$') || moneyCheck.b.includes('US') || moneyCheck.b.includes('USD');
      const noJpySymbol = !moneyCheck.b.includes('¥') && !moneyCheck.b.includes('￥') && !moneyCheck.b.includes('JPY');
      if (!usdSymbolShown || !noJpySymbol || !moneyCheck.currencies.every((c) => c === 'USD') || moneyCheck.cents.some((c) => c !== '0')) {
        throw new Error(`Country/language switch altered currency or funds: ${JSON.stringify(moneyCheck)}`);
      }
    });

    await step('TOTP 2FA setup via QR secret, 10 single-use recovery codes generated, login requires 2FA and accepts fresh TOTP code', async () => {
      // Switch back to English for predictable selectors, go to security page.
      await p2.locator('[data-testid="language-trigger"]:visible').first().click();
      await p2.locator('[data-locale="en"]').first().click();
      await p2.waitForFunction(() => document.documentElement.lang === 'en');
      await p2.goto(`${BASE_URL}/dashboard/security`);
      await sleep(1000);
      await p2.locator('[data-testid="2fa-setup-btn"]').click();
      try {
        await p2.locator('[data-testid="mfa-secret"]').waitFor({ timeout: 15_000 });
      } catch {
        await p2.locator('[data-testid="2fa-setup-btn"]').click();
        await p2.locator('[data-testid="mfa-secret"]').waitFor({ timeout: 30_000 });
      }
      const secret = (await p2.locator('[data-testid="mfa-secret"]').innerText()).trim();
      await p2.locator('#mfa-enable-code').fill(computeTotp(secret));
      await sleep(400);
      if ((await p2.locator('#mfa-enable-code').inputValue()) !== computeTotp(secret)) {
        await p2.locator('#mfa-enable-code').fill(computeTotp(secret));
      }
      await p2.locator('[data-testid="2fa-enable-form"] button[type="submit"]').click();
      await p2.locator('[data-testid="recovery-codes-box"]').waitFor({ timeout: 30_000 });
      const codesBoxText = await p2.locator('[data-testid="recovery-codes-box"]').innerText();
      const codes = codesBoxText.match(/[A-Z0-9]{5}-[A-Z0-9]{5}/g) || [];
      if (codes.length !== 10) throw new Error(`Expected 10 recovery codes, found ${codes.length}`);

      await p2.locator('[data-testid="dashboard-logout"]:visible').first().click();
      await p2.waitForURL((url) => url.pathname === '/', { timeout: 30_000 });
      await p2.goto(`${BASE_URL}/login`);
      await p2.locator('#login-email').fill(testEmail);
      await p2.locator('#login-password').fill(strongPassword);
      await p2.locator('[data-testid="login-submit"]').click();
      await p2.locator('[data-testid="mfa-form"]').waitFor({ timeout: 30_000 });

      // Ensure we don't submit right at a 30s rollover edge.
      const secIntoPeriod = Math.floor(Date.now() / 1000) % 30;
      if (secIntoPeriod > 26) await sleep(5000);
      await p2.locator('#mfa-code').fill(computeTotp(secret));
      await p2.locator('[data-testid="mfa-submit"]').click();
      await p2.waitForURL('**/dashboard', { timeout: 90_000 });
    });

    await step('Dashboard support ticket creation and reply flow persist in PostgreSQL', async () => {
      await p2.goto(`${BASE_URL}/dashboard/support`);
      await p2.locator('#sup-subject').fill('How to download PDF statements');
      await p2.locator('#sup-msg').fill('Hello support, could you explain where PDF statements are generated from?');
      await sleep(600);
      if ((await p2.locator('#sup-subject').inputValue()) !== 'How to download PDF statements') await p2.locator('#sup-subject').fill('How to download PDF statements');
      if ((await p2.locator('#sup-msg').inputValue()) !== 'Hello support, could you explain where PDF statements are generated from?') await p2.locator('#sup-msg').fill('Hello support, could you explain where PDF statements are generated from?');
      await p2.locator('[data-testid="dashboard-ticket-form"] button[type="submit"]').click();
      await p2.locator('[data-testid="support-created-msg"]').waitFor({ timeout: 30_000 });
      await p2.locator('[data-testid="ticket-detail"]').waitFor();
      await p2.locator('[data-testid="ticket-detail"] form input').last().fill('Adding a quick follow-up message to verify ticket threading.');
      await p2.locator('[data-testid="ticket-detail"] form button[type="submit"]').click();
      await pollPage(p2, async () => {
        return { done: document.querySelectorAll('[data-testid="ticket-detail"] .max-w-\\[88\\%\\]').length >= 2 };
      }, null, 45_000, 'ticket reply message rendered');
    });


    await step('Loan application submits as under review (not approved), then owner admin can edit it', async () => {
      await p2.goto(`${BASE_URL}/dashboard/loans`);
      await p2.locator('[data-testid="loan-apply-form"]').waitFor({ timeout: 30_000 });
      await p2.locator('#loan-amount').fill('5000.00');
      await sleep(700);
      if ((await p2.locator('#loan-amount').inputValue()) !== '5000.00') await p2.locator('#loan-amount').fill('5000.00');
      await p2.locator('#loan-purpose').fill('E2E test loan');
      await p2.locator('[data-testid="loan-apply-form"] button[type="submit"]').click();
      await p2.locator('[data-testid="loan-not-approved-msg"]').waitFor({ timeout: 30_000 });
      const submittedText = await p2.locator('[data-testid="loan-submitted-msg"]').innerText();
      const refMatch = submittedText.match(/LOAN-[A-Z0-9-]+/);
      if (!refMatch) throw new Error(`Loan reference missing in confirmation: ${submittedText}`);
      const loanRef = refMatch[0];
      // Promote the test user to ADMIN (mirrors the documented owner SQL) and edit as owner.
      const db = new Client({ connectionString: E2E_DB_URL });
      await db.connect();
      try {
        await db.query('UPDATE "User" SET role = $1 WHERE email = $2', ['ADMIN', testEmail]);
      } finally {
        await db.end();
      }
      await p2.reload();
      await p2.locator('[data-testid="loan-admin-panel"]').waitFor({ timeout: 30_000 });
      await p2.locator('[data-testid="loan-admin-panel"] ul button').first().click();
      await p2.locator('[data-testid="loan-admin-form"]').waitFor({ timeout: 30_000 });
      await p2.locator('#admin-loan-applicant').fill('Edited Applicant');
      await sleep(500);
      if ((await p2.locator('#admin-loan-applicant').inputValue()) !== 'Edited Applicant') await p2.locator('#admin-loan-applicant').fill('Edited Applicant');
      await p2.locator('#admin-loan-amount').fill('6000.00');
      await p2.locator('#admin-loan-status').selectOption('UNDER_REVIEW');
      await p2.locator('[data-testid="loan-admin-form"] button[type="submit"]').click();
      await p2.locator('[data-testid="loan-admin-form"]').getByText('Loan application updated.').waitFor({ timeout: 30_000 });
      const db2 = new Client({ connectionString: E2E_DB_URL });
      await db2.connect();
      try {
        const r = await db2.query('SELECT "applicantName", "requestedAmountCents", status FROM "LoanApplication" WHERE reference = $1', [loanRef]);
        if (r.rows.length !== 1) throw new Error('Edited loan application not persisted');
        if (r.rows[0].applicantName !== 'Edited Applicant' || String(r.rows[0].requestedAmountCents) !== '600000' || r.rows[0].status !== 'UNDER_REVIEW') {
          throw new Error(`Admin loan edit not persisted correctly: ${JSON.stringify(r.rows[0])}`);
        }
      } finally {
        await db2.end();
      }
    });

    await step('Profile photo displays after upload, nickname saves, and verified email change completes', async () => {
      await p2.goto(`${BASE_URL}/dashboard/profile`);
      await p2.locator('[data-testid="profile-form"]').waitFor({ timeout: 30_000 });
      await p2.locator('[data-testid="profile-clock"]').waitFor();
      await p2.locator('[data-testid="profile-page"] input[type="file"]').setInputFiles(path.join(root, 'tests', 'fixtures', 'avatar-test.png'));
      await p2.locator('[data-testid="avatar-upload-btn"]').click();
      await pollPage(p2, async () => {
        const d = await (await fetch('/api/profile')).json();
        return { done: Boolean(d.profile && d.profile.avatarAssetId), avatar: d.profile?.avatarAssetId || null };
      }, null, 45_000, 'avatar asset saved');
      await p2.locator('[data-testid="profile-photo"]').waitFor({ timeout: 30_000 });
      await p2.locator('#prof-nickname').fill('JD Tester');
      await sleep(500);
      if ((await p2.locator('#prof-nickname').inputValue()) !== 'JD Tester') await p2.locator('#prof-nickname').fill('JD Tester');
      await p2.locator('[data-testid="profile-save-btn"]').click();
      await pollPage(p2, async () => {
        const d = await (await fetch('/api/profile')).json();
        return { done: d.profile?.nickname === 'JD Tester' };
      }, null, 45_000, 'nickname saved');
      const newEmail = `maya.new.${Date.now()}@example.com`;
      const changeResult = await p2.evaluate(async ({ email, password }) => {
        const csrfRes = await fetch('/api/auth/csrf');
        const csrf = (await csrfRes.json()).csrfToken;
        const res = await fetch('/api/profile', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf },
          body: JSON.stringify({ email, currentPassword: password }),
        });
        const d = await res.json();
        return { status: res.status, pending: d.pendingEmail || null, devPath: d.devPath || null };
      }, { email: newEmail, password: strongPassword });
      if (changeResult.status !== 200 || changeResult.pending !== newEmail || !changeResult.devPath) {
        throw new Error(`Email-change request failed: ${JSON.stringify(changeResult)}`);
      }
      await p2.goto(`${BASE_URL}${changeResult.devPath}`);
      await pollPage(p2, async (expected) => {
        const d = await (await fetch('/api/profile')).json();
        return { done: d.profile?.email === expected && !d.profile?.pendingEmail, email: d.profile?.email || null, pending: d.profile?.pendingEmail || null };
      }, newEmail, 45_000, 'verified email change applied');
    });

    await step('Public live chat: "Report a problem" topic escalates into the support backend with a reference', async () => {
      await page.goto(`${BASE_URL}/`);
      await page.getByTestId('live-chat-btn').click();
      await page.getByTestId('live-chat-panel').waitFor({ timeout: 30_000 });
      await page.locator('#chat-name').fill('Chat Reporter');
      await page.locator('#chat-email').fill(`chat-${Date.now()}@example.com`);
      await page.locator('#chat-topic').selectOption('REPORT');
      await page.locator('#chat-message').fill('I am reporting suspicious activity on my account and need urgent assistance from the support team.');
      await page.getByTestId('chat-send').click();
      await page.getByTestId('live-chat-success').waitFor({ timeout: 30_000 });
      const ref = (await page.getByTestId('live-chat-reference').innerText()).trim();
      if (!/^\S{4,}$/.test(ref)) throw new Error(`Chat returned no valid reference: ${ref}`);
      const db = new Client({ connectionString: E2E_DB_URL });
      await db.connect();
      try {
        const r = await db.query('SELECT category FROM "SupportTicket" WHERE reference = $1', [ref]);
        if (r.rows.length !== 1) throw new Error(`Escalated chat ticket not persisted (rows=${r.rows.length})`);
        if (r.rows[0].category !== 'REPORT') throw new Error(`Expected REPORT escalation category, got ${r.rows[0].category}`);
      } finally {
        await db.end();
      }
    });

    await ctx2.close();
    await context1.close();

    console.log(`\nE2E PASSED: ${results.length} real-browser scenarios passed on Chromium at ${BASE_URL}.`);
    return results;
  } catch (err) {
    console.error('\nE2E FAILED:', err?.stack || err?.message || err);
    try {
      const tail = fs.readFileSync(serverLogPath, 'utf8').slice(-3000);
      if (tail.trim()) console.error('--- Server log tail ---\n' + tail);
    } catch {
      // Ignore log read errors.
    }
    throw err;
  } finally {
    if (serverProc && serverProc.pid) {
      try {
        serverProc.kill('SIGTERM');
        await sleep(1500);
        if (!serverProc.killed) serverProc.kill('SIGKILL');
      } catch {
        // Process already exited.
      }
    }
  }
}

async function main() {
  log('Resolving a working Chromium/Chrome binary...');
  const resolved = await resolveBrowserCandidate();
  if (!resolved) {
    console.log('\n====================================================================');
    console.log('E2E SKIPPED (no browser available)');
    console.log('No Chromium or Chrome executable could be launched on this machine.');
    console.log('Tried: CHROMIUM_PATH, CHROME_PATH, /usr/bin/chromium*, google-chrome,');
    console.log('~/.cache/ms-playwright/*, and @sparticuz/chromium with bundled libs.');
    console.log('Install Chrome/Chromium or set CHROMIUM_PATH=/path/to/chromium and re-run.');
    console.log('====================================================================\n');
    process.exit(0);
  }

  const envBrowser = { ...process.env, ...resolved.env };
  await ensurePostgresAndDatabase();

  // Clear e2e database tables before scenarios run (single TRUNCATE ... CASCADE on shb_e2e ONLY).
  const e2eClient = new Client({ connectionString: E2E_DB_URL });
  await e2eClient.connect();
  try {
    const r = await e2eClient.query(`SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations'`);
    if (r.rows.length) {
      const list = r.rows.map((row) => `"${row.tablename}"`).join(', ');
      await e2eClient.query(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
    }
  } finally {
    await e2eClient.end();
  }

  const browser = await chromium.launch({
    executablePath: resolved.candidate.executablePath,
    args: resolved.candidate.args,
    env: resolved.env,
    headless: true,
    timeout: 30_000,
  });

  const reuseUrl = process.env.E2E_REUSE_SERVER === '1';
  try {
    await runE2E(browser, envBrowser, !reuseUrl);
  } finally {
    await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 5000))]);
  }
}

main().then(() => process.exit(0)).catch((err) => {
  console.error('E2E runner error:', err);
  process.exit(1);
});
