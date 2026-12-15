import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { initSchema } from './schema.js';

const require = createRequire(import.meta.url);

let dbInstance: DatabaseSync | null = null;
let currentDbPath: string | null = null;

export function getDatabase(dbPathOverride?: string): DatabaseSync {
  const defaultPath = process.env.VERCEL ? '/tmp/fde-discovery.db' : './data/fde-discovery.db';
  const targetPath = path.resolve(
    dbPathOverride || process.env.DB_PATH || defaultPath
  );

  if (dbInstance && currentDbPath === targetPath) {
    return dbInstance;
  }

  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  const { DatabaseSync: NodeSqliteSync } = require('node:sqlite') as typeof import('node:sqlite');
  const db = new NodeSqliteSync(targetPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  initSchema(db);
  dbInstance = db;
  currentDbPath = targetPath;
  return db;
}

export function closeDatabase(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
    currentDbPath = null;
  }
}

export { initSchema };
