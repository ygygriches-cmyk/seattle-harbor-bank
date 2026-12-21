import { loadEnvConfig } from '@next/env';
loadEnvConfig(process.cwd());

import { randomUUID } from 'node:crypto';
import {
  ensureMigrationsTable,
  listMigrations,
  withMigrationClient,
} from './migrate-lib';

async function main() {
  await withMigrationClient(async (client) => {
    await client.query('SELECT pg_advisory_lock(84210931)');
    try {
      await ensureMigrationsTable(client);
      const migrations = listMigrations();
      for (const migration of migrations) {
        const { rows } = await client.query<{
          checksum: string;
          finished_at: Date | null;
          rolled_back_at: Date | null;
        }>(
          'SELECT "checksum", "finished_at", "rolled_back_at" FROM "_prisma_migrations" WHERE "migration_name" = $1 ORDER BY "started_at" DESC LIMIT 1',
          [migration.name],
        );
        const applied = rows[0];
        if (applied && applied.finished_at && !applied.rolled_back_at) {
          if (applied.checksum !== migration.checksum) {
            throw new Error(
              `Migration checksum mismatch for ${migration.name}. Never edit applied migrations; create a new migration instead.`,
            );
          }
          console.log(`Skipping already applied: ${migration.name}`);
          continue;
        }

        console.log(`Applying migration: ${migration.name}`);
        await client.query('BEGIN');
        try {
          await client.query(migration.sql);
          await client.query(
            'INSERT INTO "_prisma_migrations" ("id", "checksum", "finished_at", "migration_name", "started_at", "applied_steps_count") VALUES ($1, $2, now(), $3, now(), 1)',
            [randomUUID(), migration.checksum, migration.name],
          );
          await client.query('COMMIT');
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        }
      }
      console.log('Database schema is up to date.');
    } finally {
      await client.query('SELECT pg_advisory_unlock(84210931)');
    }
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
