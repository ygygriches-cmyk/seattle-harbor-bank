import { loadEnvConfig } from '@next/env';
loadEnvConfig(process.cwd());

import { PrismaClient } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

type PrismaInstance = InstanceType<typeof PrismaClient>;
type TransactionClient = Parameters<Parameters<PrismaInstance['$transaction']>[0]>[0];

export type DbTx = TransactionClient;
export type DbClient = PrismaInstance;

const globalForDb = globalThis as unknown as {
  shbPrisma?: PrismaInstance;
  shbPgPool?: Pool;
};

export function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not configured.');
  return url;
}

export function getPgPool(): Pool {
  if (!globalForDb.shbPgPool) {
    globalForDb.shbPgPool = new Pool({
      connectionString: getDatabaseUrl(),
      max: 8,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
  }
  return globalForDb.shbPgPool;
}

export function getDb(): PrismaInstance {
  if (!globalForDb.shbPrisma) {
    const adapter = new PrismaPg({
      connectionString: getDatabaseUrl(),
      max: 10,
    });
    globalForDb.shbPrisma = new PrismaClient({
      adapter,
      log: process.env.PRISMA_LOG_QUERIES === 'true' ? ['query', 'error', 'warn'] : ['error'],
    });
  }
  return globalForDb.shbPrisma;
}

export function db(): PrismaInstance {
  return getDb();
}
