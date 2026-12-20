import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import { getServerEnv } from '@/lib/config/env';
import * as schema from './schema';

export type CampusDatabase = NodePgDatabase<typeof schema>;

const globalForDb = globalThis as unknown as {
  campusPgPool: Pool | undefined;
  campusDrizzleDb: CampusDatabase | undefined;
};

function buildPgPoolConfig(connectionString: string): PoolConfig {
  const isLocalHost = /localhost|127\.0\.0\.1|@postgres:|@db:/i.test(
    connectionString
  );
  const hasExplicitSslMode = /[?&]sslmode=/i.test(connectionString);
  const isServerless = Boolean(process.env.VERCEL);

  return {
    connectionString,
    max: isServerless ? 5 : 10,
    idleTimeoutMillis: isServerless ? 10_000 : 30_000,
    connectionTimeoutMillis: 10_000,
    // Cloud Postgres (Neon, Supabase, RDS) requires TLS when sslmode isn't disabled
    ...(!isLocalHost && !hasExplicitSslMode
      ? { ssl: { rejectUnauthorized: false } }
      : {}),
  };
}

export function getPgPool(): Pool {
  if (!globalForDb.campusPgPool) {
    const env = getServerEnv();
    const pool = new Pool(buildPgPoolConfig(env.databaseUrl));
    pool.on('error', (err) => {
      console.error('[db] idle client error:', err);
    });
    globalForDb.campusPgPool = pool;
  }
  return globalForDb.campusPgPool;
}

export function getDb(): CampusDatabase {
  if (!globalForDb.campusDrizzleDb) {
    globalForDb.campusDrizzleDb = drizzle(getPgPool(), { schema });
  }
  return globalForDb.campusDrizzleDb;
}
