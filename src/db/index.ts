import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

function buildPoolConfig(): PoolConfig {
  const rawUrl = process.env['DATABASE_URL']?.trim();
  if (rawUrl) {
    // Normalize SQLAlchemy-style postgresql+psycopg:// URLs cleanly for node-postgres
    const normalizedUrl = rawUrl.replace(/^postgresql\+\w+:\/\//i, 'postgresql://');
    const isLocalHost =
      normalizedUrl.includes('localhost') || normalizedUrl.includes('127.0.0.1');
    return {
      connectionString: normalizedUrl,
      ssl: isLocalHost ? false : { rejectUnauthorized: false },
      max: 10,
      connectionTimeoutMillis: 15000,
    };
  }

  return {
    host: process.env['SQL_HOST'],
    user: process.env['SQL_USER'],
    password: process.env['SQL_PASSWORD'],
    database: process.env['SQL_DB_NAME'],
    max: 10,
    connectionTimeoutMillis: 15000,
  };
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool(buildPoolConfig());

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

export const pool = createPool();
export const db = drizzle(pool, { schema });
