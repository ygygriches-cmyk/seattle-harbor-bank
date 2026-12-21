#!/usr/bin/env node
/**
 * Production entry point (`npm start` -> `node scripts/start.mjs`).
 * 1. Starts embedded local PostgreSQL on port 55432 when DATABASE_URL points at local PG.
 * 2. Ensures the target database exists, runs migrations and (if needed) generates Prisma client.
 * 3. Starts Next.js on 0.0.0.0:$PORT (default 3000).
 * Never seeds balances or runs seed scripts automatically.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);

const require = createRequire(import.meta.url);
const { loadEnvConfig } = require('@next/env');
const { Client } = require('pg');

// Load .env.local / .env without overriding variables already set in the environment.
loadEnvConfig(root, process.env.NODE_ENV !== 'production');

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = 'postgresql://postgres@127.0.0.1:55432/shb_main?schema=public';
}

const dbUrl = new URL(process.env.DATABASE_URL);
const isLocalDb = ['127.0.0.1', 'localhost', '::1'].includes(dbUrl.hostname);

function runOrThrow(command, args, extraEnv = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    env: { ...process.env, ...extraEnv },
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    throw new Error(`Command failed (${result.status}): ${command} ${args.join(' ')}`);
  }
}

async function ensureDatabaseExists(urlString) {
  const url = new URL(urlString);
  const dbName = decodeURIComponent(url.pathname.replace(/^\//, '')) || 'postgres';
  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
    console.warn(`Database name "${dbName}" is not a simple identifier; skipping auto-create.`);
    return;
  }
  const maintenanceUrl = new URL(url.toString());
  maintenanceUrl.pathname = '/postgres';
  const client = new Client({ connectionString: maintenanceUrl.toString(), connectionTimeoutMillis: 8000 });
  await client.connect();
  try {
    const found = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (found.rowCount === 0) {
      await client.query(`CREATE DATABASE "${dbName}"`);
      console.log(`Created database ${dbName}.`);
    }
  } finally {
    await client.end();
  }
}

async function main() {
  if (isLocalDb && process.env.SHB_SKIP_LOCAL_PG !== '1') {
    process.env.SHB_PG_PORT ||= dbUrl.port || '55432';
    process.env.SHB_PG_DATA_DIR ||= path.join(os.homedir(), '.local-postgres', 'data');
    runOrThrow(process.execPath, [path.join(root, 'scripts', 'local-postgres.mjs'), 'start'], {
      SHB_PG_PORT: process.env.SHB_PG_PORT,
      SHB_PG_DATA_DIR: process.env.SHB_PG_DATA_DIR,
    });
  }

  await ensureDatabaseExists(process.env.DATABASE_URL);

  const tsxCli = path.join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs');
  runOrThrow(process.execPath, [tsxCli, path.join(root, 'scripts', 'migrate-deploy.ts')], {
    DATABASE_URL: process.env.DATABASE_URL,
  });

  const generatedClient = path.join(root, 'src', 'generated', 'prisma', 'client.ts');
  if (!fs.existsSync(generatedClient) || process.env.SHB_PRISMA_REGENERATE === '1') {
    runOrThrow(process.execPath, [path.join(root, 'scripts', 'prisma.mjs'), 'generate'], {
      DATABASE_URL: process.env.DATABASE_URL,
      PRISMA_CLIENT_ENGINE_TYPE: 'client',
    });
  }

  process.env.PRISMA_CLIENT_ENGINE_TYPE ||= 'client';
  const port = String(process.env.PORT || 3000);
  const nextBin = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
  console.log(`Starting Seattle Harbor Bank on http://0.0.0.0:${port}`);

  const child = spawn(process.execPath, [nextBin, 'start', '-H', '0.0.0.0', '-p', port], {
    cwd: root,
    env: process.env,
    stdio: 'inherit',
  });

  for (const sig of ['SIGINT', 'SIGTERM']) {
    process.on(sig, () => child.kill(sig));
  }
  child.on('exit', (code, signal) => {
    if (signal) process.kill(process.pid, signal);
    else process.exit(code ?? 0);
  });
}

main().catch((err) => {
  console.error('Startup failed:', err?.message || err);
  process.exit(1);
});
