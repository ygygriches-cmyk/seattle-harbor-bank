#!/usr/bin/env node
/**
 * Starts a local PostgreSQL server for development without Docker.
 * Uses optionalDependency @embedded-postgres/linux-x64 on x86_64 Linux.
 * Application/runtime code never uses this script in production.
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkgDir = path.join(root, 'node_modules', '@embedded-postgres', 'linux-x64');
const nativeDir = path.join(pkgDir, 'native');
const binDir = path.join(nativeDir, 'bin');
const libDir = path.join(nativeDir, 'lib');
const dataDir = process.env.SHB_PG_DATA_DIR || path.join(root, '.local-postgres', 'data');
const port = Number(process.env.SHB_PG_PORT || 55432);
const action = process.argv[2] || 'start';

const env = {
  ...process.env,
  LD_LIBRARY_PATH: [libDir, process.env.LD_LIBRARY_PATH].filter(Boolean).join(path.delimiter),
};

function hydrateSymlinks() {
  const file = path.join(nativeDir, 'pg-symlinks.json');
  if (!fs.existsSync(file)) return;
  const links = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const { source, target } of links) {
    const sourceAbs = path.join(pkgDir, source);
    const targetAbs = path.join(pkgDir, target);
    if (!fs.existsSync(sourceAbs)) continue;
    fs.rmSync(targetAbs, { force: true });
    fs.symlinkSync(path.relative(path.dirname(targetAbs), sourceAbs), targetAbs);
  }
}

function canConnect() {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => {
      socket.destroy();
      resolve(false);
    });
  });
}

async function waitForServer(timeoutMs = 30000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await canConnect()) return;
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`PostgreSQL did not become ready on port ${port}.`);
}

if (action === 'status') {
  console.log((await canConnect()) ? `PostgreSQL is running on 127.0.0.1:${port}` : 'PostgreSQL is not running.');
  process.exit(0);
}

if (action === 'stop') {
  const r = spawnSync(path.join(binDir, 'pg_ctl'), ['-D', dataDir, '-m', 'fast', 'stop'], {
    env,
    stdio: 'inherit',
  });
  process.exit(r.status ?? 1);
}

if (!fs.existsSync(binDir)) {
  console.error('Embedded PostgreSQL binaries are not installed. Install optional dependencies on x86_64 Linux or set DATABASE_URL to an external PostgreSQL server.');
  process.exit(1);
}

hydrateSymlinks();
fs.mkdirSync(dataDir, { recursive: true });

if (await canConnect()) {
  console.log(`PostgreSQL is already listening on 127.0.0.1:${port}.`);
  console.log(`DATABASE_URL="postgresql://postgres@127.0.0.1:${port}/seattle_harbor_bank?schema=public"`);
  process.exit(0);
}

if (!fs.existsSync(path.join(dataDir, 'PG_VERSION'))) {
  const init = spawnSync(
    path.join(binDir, 'initdb'),
    ['-D', dataDir, '--no-locale', '--encoding=UTF8', '-U', 'postgres', '-A', 'trust'],
    { env, stdio: 'inherit', cwd: pkgDir },
  );
  if (init.status !== 0) process.exit(init.status ?? 1);
}

const logPath = path.join(path.dirname(dataDir), 'postgres.log');
const log = fs.openSync(logPath, 'a');
const child = spawn(path.join(binDir, 'postgres'), ['-D', dataDir, '-p', String(port), '-k', '/tmp'], {
  env,
  cwd: pkgDir,
  detached: true,
  stdio: ['ignore', log, log],
});
child.unref();
fs.closeSync(log);

await waitForServer();
console.log(`PostgreSQL ready on 127.0.0.1:${port} (logs: ${logPath})`);
console.log(`DATABASE_URL="postgresql://postgres@127.0.0.1:${port}/seattle_harbor_bank?schema=public"`);
