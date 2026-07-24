import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDatabaseUrl } from '../config.js';
import { prisma, disconnect } from './client.js';
import { seedDemoDataIfEmpty } from './seed.js';

/**
 * Database preparation, run by the container entrypoint before the server:
 *
 *  1. If the database predates Prisma (legacy tables exist but there is no
 *     `_prisma_migrations` table), baseline it: the schema is already
 *     identical to migration `0_init`, so mark that migration as applied.
 *  2. `prisma migrate deploy` — applies any pending migrations (creates the
 *     whole schema on a fresh database).
 *  3. Seed demo data, but only when the database is completely empty.
 *
 * This makes both upgrade paths safe: an existing volume keeps its data, a
 * fresh volume comes up fully initialized.
 */

const here = path.dirname(fileURLToPath(import.meta.url));

function prismaCli(...args: string[]): void {
  const bin = ['../../node_modules/.bin/prisma', '../../../node_modules/.bin/prisma']
    .map((p) => path.resolve(here, p))
    .find((p) => existsSync(p));
  if (!bin) throw new Error('prisma CLI not found in node_modules');
  execFileSync(bin, args, {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: buildDatabaseUrl() },
  });
}

async function tableExists(name: string): Promise<boolean> {
  const rows = await prisma.$queryRaw<Array<{ exists: boolean }>>`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = ${name}
    ) AS "exists"`;
  return rows[0]?.exists ?? false;
}

async function main(): Promise<void> {
  const hasLegacySchema = await tableExists('subject');
  const hasMigrationsTable = await tableExists('_prisma_migrations');

  if (hasLegacySchema && !hasMigrationsTable) {
    console.log('[db] pre-Prisma database detected — baselining against 0_init');
    prismaCli('migrate', 'resolve', '--applied', '0_init');
  }

  prismaCli('migrate', 'deploy');
  await seedDemoDataIfEmpty();
}

main()
  .then(() => disconnect())
  .catch(async (e) => {
    console.error('[db] preparation failed:', e);
    await disconnect();
    process.exit(1);
  });
