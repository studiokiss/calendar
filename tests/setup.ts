import { beforeAll, afterAll, beforeEach } from 'vitest';
import { sql } from 'drizzle-orm';

// Force in-memory database for tests
process.env.DATABASE_PATH = ':memory:';

import { initDatabase, getDb, closeDatabase } from '../src/infrastructure/database/index.js';

beforeAll(() => {
  initDatabase();
});

beforeEach(() => {
  const db = getDb();
  db.run(sql`DELETE FROM availabilities`);
  db.run(sql`DELETE FROM participants`);
  db.run(sql`DELETE FROM webhook_logs`);
  db.run(sql`DELETE FROM events`);
  db.run(sql`DELETE FROM sessions`);
  db.run(sql`DELETE FROM login_attempts`);
  db.run(sql`DELETE FROM users`);
});

afterAll(() => {
  closeDatabase();
});

export { getDb as getTestDb };
