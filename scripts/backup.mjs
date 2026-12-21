#!/usr/bin/env node
/**
 * Database backup utility (`npm run backup`).
 * Uses `pg_dump` (plain SQL format) when available in PATH or via PG_DUMP_PATH; otherwise writes a
 * consistent JSON snapshot of public tables via `pg` into `.backups/`. Never drops or mutates data.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { loadEnvConfig } = require('@next/env');
const { Client } = require('pg');

loadEnvConfig(root, process.env.NODE_ENV !== 'production');

const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) {
  console.error('DATABASE_URL is not configured. Set DATABASE_URL or add it to .env.local.');
  process.exit(1);
}

const backupDir = path.join(root, '.backups');
fs.mkdirSync(backupDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const sqlOut = path.join(backupDir, `seattle-harbor-bank-${stamp}.sql`);

const dumpCandidates = [process.env.PG_DUMP_PATH, 'pg_dump'].filter(Boolean);
let dumped = false;
for (const bin of dumpCandidates) {
  const res = spawnSync(bin, ['--dbname', dbUrl, '--format=plain', '--no-owner', '--file', sqlOut], {
    cwd: root,
    encoding: 'utf8',
  });
  if (res.status === 0) {
    dumped = true;
    console.log(`PostgreSQL SQL backup written via ${bin} to ${path.relative(root, sqlOut)}`);
    break;
  }
  if (res.error?.code !== 'ENOENT') {
    console.warn(`pg_dump (${bin}) failed: ${(res.stderr || '').slice(0, 300)}`);
  }
}

if (!dumped) {
  const jsonOut = path.join(backupDir, `seattle-harbor-bank-${stamp}.json`);
  const client = new Client({ connectionString: dbUrl });
  await client.connect();
  try {
    const tablesRes = await client.query(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`,
    );
    const snapshot = { format: 'shb-logical-json-v1', createdAt: new Date().toISOString(), database: new URL(dbUrl).pathname.slice(1), tables: {} };
    for (const { tablename } of tablesRes.rows) {
      const safeName = tablename.replace(/"/g, '""');
      const data = await client.query(`SELECT * FROM "${safeName}"`);
      snapshot.tables[tablename] = data.rows;
    }
    fs.writeFileSync(jsonOut, JSON.stringify(snapshot, (_k, v) => (typeof v === 'bigint' ? v.toString() : v), 2));
    console.log(`pg_dump binary not found; wrote logical JSON backup to ${path.relative(root, jsonOut)} (${Object.keys(snapshot.tables).length} tables).`);
  } finally {
    await client.end();
  }
}
