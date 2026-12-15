import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import initSqlJs, { type Database as SqlJsDatabase, type SqlValue } from 'sql.js';
import { initSchema } from './schema.js';

const require = createRequire(import.meta.url);

let cachedDb: DatabaseSync | null = null;

function sanitizeParams(params: unknown[]): SqlValue[] {
  return params.map((p) => {
    if (p === undefined) return null;
    if (p === null || typeof p === 'string' || typeof p === 'number' || p instanceof Uint8Array) {
      return p;
    }
    if (typeof p === 'boolean') return p ? 1 : 0;
    return String(p);
  });
}

function wrapSqlJs(sqlDb: SqlJsDatabase, persistPath?: string): DatabaseSync {
  const persist = () => {
    if (!persistPath) return;
    try {
      fs.mkdirSync(path.dirname(persistPath), { recursive: true });
      fs.writeFileSync(persistPath, Buffer.from(sqlDb.export()));
    } catch {
      // Ignorar si el almacenamiento temporal no permite escritura
    }
  };

  const wrapper = {
    exec(sql: string) {
      if (/^\s*PRAGMA\s+journal_mode/i.test(sql)) return;
      sqlDb.run(sql);
      if (!/^\s*(SELECT|PRAGMA)/i.test(sql)) {
        persist();
      }
    },
    prepare(sql: string) {
      return {
        run(...params: unknown[]) {
          const stmt = sqlDb.prepare(sql);
          try {
            stmt.run(sanitizeParams(params));
          } finally {
            stmt.free();
          }
          persist();
          return { changes: sqlDb.getRowsModified(), lastInsertRowid: 0 };
        },
        get(...params: unknown[]) {
          const stmt = sqlDb.prepare(sql);
          try {
            stmt.bind(sanitizeParams(params));
            if (stmt.step()) {
              return stmt.getAsObject();
            }
            return undefined;
          } finally {
            stmt.free();
          }
        },
        all(...params: unknown[]) {
          const stmt = sqlDb.prepare(sql);
          const rows: Array<Record<string, unknown>> = [];
          try {
            stmt.bind(sanitizeParams(params));
            while (stmt.step()) {
              rows.push(stmt.getAsObject());
            }
            return rows;
          } finally {
            stmt.free();
          }
        }
      };
    },
    close() {
      persist();
      sqlDb.close();
    }
  };

  return wrapper as unknown as DatabaseSync;
}

export async function getServerlessDatabase(
  persistPath = '/tmp/fde-discovery.sqlite'
): Promise<DatabaseSync> {
  if (cachedDb) return cachedDb;

  const wasmPath = require.resolve('sql.js/dist/sql-wasm.wasm');
  const wasmBinary = fs.readFileSync(wasmPath);
  const SQL = await initSqlJs({
    wasmBinary: wasmBinary.buffer.slice(
      wasmBinary.byteOffset,
      wasmBinary.byteOffset + wasmBinary.byteLength
    )
  });

  let sqlDb: SqlJsDatabase;
  if (persistPath && fs.existsSync(persistPath)) {
    try {
      const fileBuf = fs.readFileSync(persistPath);
      sqlDb = new SQL.Database(fileBuf);
    } catch {
      sqlDb = new SQL.Database();
    }
  } else {
    sqlDb = new SQL.Database();
  }

  const wrapped = wrapSqlJs(sqlDb, persistPath);
  wrapped.exec('PRAGMA foreign_keys = ON;');
  initSchema(wrapped);
  cachedDb = wrapped;
  return wrapped;
}
