/**
 * Shared test bootstrap for `shb_test` ONLY.
 * IMPORTANT: DATABASE_URL is forced to shb_test BEFORE any src/lib/db import happens.
 * A PostgreSQL session-level advisory lock serializes test FILES so parallel `tsx --test` workers
 * never TRUNCATE each other's rows.
 */
import assert from 'node:assert/strict';
import { Client } from 'pg';
import { NextRequest } from 'next/server';
import { loadEnvConfig } from '@next/env';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { createRequire } from 'node:module';

export const TEST_DB_NAME = 'shb_test';
export const TEST_DATABASE_URL = `postgresql://postgres@127.0.0.1:55432/${TEST_DB_NAME}?schema=public`;
export const TEST_ORIGIN = 'http://127.0.0.1:3000';

process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.PRISMA_CLIENT_ENGINE_TYPE = 'client';
process.env.ALLOW_SANDBOX_PROVIDER = 'true';
process.env.NODE_TLS_REJECT_UNAUTHORIZED = process.env.NODE_TLS_REJECT_UNAUTHORIZED || '0';
delete process.env.VERCEL;
delete process.env.VERCEL_ENV;
delete process.env.BANKING_PROVIDER_API_URL;
delete process.env.BANKING_PROVIDER_API_KEY;
delete process.env.CARD_PROVIDER_API_URL;
delete process.env.CARD_PROVIDER_API_KEY;
process.env.BANKING_PROVIDER_WEBHOOK_SECRET = 'shb-test-webhook-secret-key-32chars!!';

loadEnvConfig(process.cwd(), false);
process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.ALLOW_SANDBOX_PROVIDER = 'true';
delete process.env.BANKING_PROVIDER_API_URL;
delete process.env.BANKING_PROVIDER_API_KEY;
delete process.env.CARD_PROVIDER_API_URL;
delete process.env.CARD_PROVIDER_API_KEY;
process.env.BANKING_PROVIDER_WEBHOOK_SECRET = 'shb-test-webhook-secret-key-32chars!!';

assert.equal(new URL(process.env.DATABASE_URL).pathname, '/shb_test', 'Tests must run on shb_test');
assert.ok(
  new URL(process.env.DATABASE_URL).pathname.slice(1).endsWith('_test'),
  `Refusing tests against non-test database: ${process.env.DATABASE_URL}`,
);

const LOCK_KEY = 84729103;
let lockClient: Client | null = null;

export async function lockAndResetDb(): Promise<void> {
  if (!lockClient) {
    lockClient = new Client({ connectionString: TEST_DATABASE_URL });
    await lockClient.connect();
  }
  await lockClient.query('SELECT pg_advisory_lock($1)', [LOCK_KEY]);
  await truncateAll();
}

export async function unlockTestDb(): Promise<void> {
  try {
    if (lockClient) {
      await lockClient.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]);
      await lockClient.end();
      lockClient = null;
    }
    const { getPgPool } = await import('../src/lib/db');
    await getPgPool().end();
  } catch {
    // Best-effort teardown.
  }
}

export async function truncateAll(): Promise<void> {
  const { getPgPool } = await import('../src/lib/db');
  const pool = getPgPool();
  const check = await pool.query('SELECT current_database() AS db');
  assert.ok(String(check.rows[0].db).endsWith('_test'), 'TRUNCATE allowed only on _test databases');
  const tables = await pool.query<{ tablename: string }>(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations' ORDER BY tablename`,
  );
  if (!tables.rows.length) return;
  const list = tables.rows.map((r) => `"${r.tablename.replace(/"/g, '""')}"`).join(', ');
  await pool.query(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}

const requireTs = createRequire(path.join(process.cwd(), 'package.json'));
const dbModule = requireTs('./src/lib/db') as { db: typeof import('../src/lib/db').db };
export const db = dbModule.db;
const cryptoModule = requireTs('./src/lib/crypto') as typeof import('../src/lib/crypto');
export const hashPassword = cryptoModule.hashPassword;
export const createCustomerAccount = (requireTs('./src/lib/accounts') as typeof import('../src/lib/accounts')).createCustomerAccount;

export const STRONG_PASSWORD = 'Harbor!TestPass2026x';

export async function createRealUser(overrides: Partial<{ fullName: string; country: string; role: 'CUSTOMER' | 'SUPPORT' | 'ADMIN' }> = {}) {
  const suffix = randomBytes(6).toString('hex');
  const passwordHash = await hashPassword(STRONG_PASSWORD);
  const user = await db().user.create({
    data: {
      email: `user-${suffix}@example.test`,
      fullName: overrides.fullName || 'Ada Test Harbor',
      phone: '+12065550100',
      country: overrides.country || 'US',
      language: 'en',
      timezone: 'America/Los_Angeles',
      passwordHash,
      emailVerifiedAt: new Date(),
      status: 'ACTIVE',
      isSandbox: false,
      role: overrides.role || 'CUSTOMER',
    },
  });
  return user;
}

export function jsonRequest(
  path: string,
  method: string,
  body?: unknown,
  opts?: { token?: string; csrf?: string; origin?: string; headers?: Record<string, string>; rawBody?: string },
): NextRequest {
  const csrf = opts?.csrf || 'test-csrf-token-1234567890abcdef';
  const cookies = [`shb_csrf=${csrf}`];
  if (opts?.token) cookies.push(`shb_session=${opts.token}`);
  const headers: Record<string, string> = {
    origin: opts?.origin ?? TEST_ORIGIN,
    'x-csrf-token': csrf,
    host: '127.0.0.1:3000',
    cookie: cookies.join('; '),
    ...opts?.headers,
  };
  const bodyStr = opts?.rawBody !== undefined ? opts.rawBody : body !== undefined ? JSON.stringify(body) : undefined;
  if (bodyStr !== undefined && !headers['content-type']) headers['content-type'] = 'application/json';
  return new NextRequest(`${TEST_ORIGIN}${path}`, { method, headers, body: bodyStr });
}

export async function bodyJson<T = Record<string, unknown>>(res: Response): Promise<T> {
  return (await res.json()) as T;
}
