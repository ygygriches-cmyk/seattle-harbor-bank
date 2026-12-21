import { loadEnvConfig } from '@next/env';
import { defineConfig } from '@prisma/config';

loadEnvConfig(process.cwd());

const databaseUrl =
  process.env.DATABASE_URL ??
  'postgresql://postgres@127.0.0.1:55432/shb_dev?schema=public';

export default defineConfig({
  schema: './prisma/schema.prisma',
  engine: 'js',
  experimental: { adapter: true },
  migrations: {
    path: './prisma/migrations',
  },
  adapter: async () => {
    const { PrismaPg } = await import('@prisma/adapter-pg');
    return new PrismaPg({ connectionString: databaseUrl });
  },
});
