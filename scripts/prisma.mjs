#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const cliPath = require.resolve('prisma/build/index.js');
const env = {
  ...process.env,
  PRISMA_CLIENT_ENGINE_TYPE: 'client',
  PRISMA_SKIP_POSTINSTALL_GENERATE: 'true',
};

const result = spawnSync(process.execPath, [cliPath, ...process.argv.slice(2)], {
  cwd: path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'),
  env,
  stdio: 'inherit',
});

process.exit(result.status ?? 1);
