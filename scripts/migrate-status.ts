import { loadEnvConfig } from '@next/env';
loadEnvConfig(process.cwd());

import { ensureMigrationsTable, listMigrations, withMigrationClient } from './migrate-lib';

async function main() {
  await withMigrationClient(async (client) => {
    await ensureMigrationsTable(client);
    const { rows } = await client.query<{ migration_name: string; finished_at: Date | null }>(
      'SELECT "migration_name", "finished_at" FROM "_prisma_migrations" WHERE "rolled_back_at" IS NULL ORDER BY "started_at"',
    );
    const applied = new Set(rows.filter((r) => r.finished_at).map((r) => r.migration_name));
    for (const migration of listMigrations()) {
      console.log(`${applied.has(migration.name) ? 'APPLIED' : 'PENDING'}  ${migration.name}`);
    }
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
