/**
 * Pushes the Prisma schema to the production database during Vercel builds.
 *
 * Uses DATABASE_URL when present, otherwise falls back to the connection
 * strings injected by the Vercel/Supabase integration (SUPERVERSEAI_POSTGRES_*).
 * Skipped for local builds — run `npm run db:push` manually instead.
 */
const { execFileSync } = require('child_process');
const path = require('path');

if (!process.env.VERCEL) {
  console.log('[db-push] Not running on Vercel — skipping schema push.');
  process.exit(0);
}

const candidateNames = [
  'DATABASE_URL',
  'SILICONVERSEAI_PRISMA_DATABASE_URL',
  'SILICONVERSEAI_DATABASE_URL_POOLED',
  'SILICONVERSEAI_POSTGRES_URL',
  'SILICONVERSEAI_DATABASE_URL',
  'SUPERVERSEAI_POSTGRES_PRISMA_URL',
  'SUPERVERSEAI_POSTGRES_URL',
  'POSTGRES_PRISMA_URL',
  'POSTGRES_URL',
];

const chosenName = candidateNames.find((name) => {
  const value = process.env[name];
  return typeof value === 'string' && value.trim().length > 0;
});
const url = chosenName ? process.env[chosenName] : undefined;

if (!url) {
  console.error('[db-push] No database connection string found in environment.');
  process.exit(1);
}

console.log(`[db-push] Using connection string from ${chosenName}`);

let host = 'unknown';
try {
  host = new URL(url).host;
} catch {}

console.log(`[db-push] Pushing Prisma schema to ${host} ...`);

const prismaCli = path.join(__dirname, '..', 'node_modules', 'prisma', 'build', 'index.js');

try {
  execFileSync(process.execPath, [prismaCli, 'db', 'push', '--skip-generate'], {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: url },
  });
  console.log('[db-push] Schema is in sync.');
} catch (error) {
  console.error('[db-push] Schema push failed:', error.message);
  process.exit(1);
}
