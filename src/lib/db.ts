/**
 * SiliconVerse AI — Database Client
 * Supabase PostgreSQL connection via Prisma
 *
 * Single instance pattern to prevent multiple connections in development
 */

import { PrismaClient } from '@prisma/client';

// Resolve the database URL from any connection string provided by the
// Vercel / Supabase integrations so Prisma always has DATABASE_URL available.
function resolveDatabaseUrl(): string | undefined {
  const candidates = [
    process.env.DATABASE_URL,
    process.env.SILICONVERSEAI_PRISMA_DATABASE_URL,
    process.env.SILICONVERSEAI_DATABASE_URL_POOLED,
    process.env.SILICONVERSEAI_POSTGRES_URL,
    process.env.SILICONVERSEAI_DATABASE_URL,
    process.env.SUPERVERSEAI_POSTGRES_PRISMA_URL,
    process.env.SUPERVERSEAI_POSTGRES_URL,
    process.env.POSTGRES_PRISMA_URL,
    process.env.POSTGRES_URL,
  ];
  return candidates.find(
    (value): value is string => typeof value === 'string' && value.trim().length > 0
  );
}

const databaseUrl = resolveDatabaseUrl();

if (databaseUrl && (!process.env.DATABASE_URL || !process.env.DATABASE_URL.trim())) {
  process.env.DATABASE_URL = databaseUrl;
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(databaseUrl ? { datasources: { db: { url: databaseUrl } } } : {}),
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = db;
}

export default db;
