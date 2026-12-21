/**
 * Standard Prisma seed entry point (`prisma db seed`).
 * Explicitly delegates to `scripts/seed-sandbox.ts` so sandbox fixtures are never
 * run automatically during migration deployment or production server startup.
 * Creates only isolated SIMULATED Sandbox Explorer records (never real balances).
 */
import '../scripts/seed-sandbox';
