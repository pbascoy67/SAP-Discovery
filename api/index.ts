import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../dist-server/server/app.js';
import { getServerlessDatabase } from '../dist-server/server/db/serverlessSqlite.js';

let cachedHandler: ((req: IncomingMessage, res: ServerResponse) => unknown) | null = null;

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    if (!cachedHandler) {
      const db = await getServerlessDatabase();
      cachedHandler = createApp({ dbOverride: db });
    }
    return cachedHandler(req, res);
  } catch (err) {
    console.error('Error inicializando Vercel API:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Error interno inicializando servidor'
      })
    );
  }
}
