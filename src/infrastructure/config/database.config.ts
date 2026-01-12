import path from 'path';

const rawPath = process.env.DATABASE_PATH ?? './data/calendar.db';

export const databaseConfig = {
  get path() {
    if (rawPath === ':memory:') return rawPath;
    const resolvedPath = path.resolve(rawPath);
    const dataDir = path.resolve('./data');
    if (!resolvedPath.startsWith(dataDir)) {
      throw new Error(`DATABASE_PATH must be within ${dataDir}, got: ${resolvedPath}`);
    }
    return resolvedPath;
  },
} as const;
