import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'path';
import { fileURLToPath } from 'url';
import { config } from '../config/index.js';
import { logger } from '../logger/index.js';
import * as schema from './schema.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let sqlite: Database.Database | null = null;
let _db: ReturnType<typeof drizzle<typeof schema>> | null = null;

export function initDatabase() {
  if (_db) {
    return _db;
  }

  sqlite = new Database(config.database.path);

  // Optimisations SQLite
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('synchronous = NORMAL');
  sqlite.pragma('foreign_keys = ON');
  sqlite.pragma('busy_timeout = 5000');

  _db = drizzle(sqlite, { schema });

  // Run migrations
  const migrationsFolder = path.join(__dirname, 'migrations');
  migrate(_db, { migrationsFolder });

  logger.info({ path: config.database.path }, 'Database initialized with migrations');

  return _db;
}

export function getDb() {
  if (!_db) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return _db;
}

export function closeDatabase() {
  if (sqlite) {
    sqlite.close();
    sqlite = null;
    _db = null;
    logger.info('Database connection closed');
  }
}

export { schema };
export type Database = ReturnType<typeof initDatabase>;
