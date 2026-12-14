import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { createApiApp } from './server/app.ts';
import { initDb, loadDb } from './server/db.ts';

dotenv.config({ quiet: true });

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  // Load local DB cache immediately so port 3000 binds without waiting on remote network sync
  loadDb();
  const dbSyncPromise = initDb().catch((err) => {
    console.warn('Initial Apps Script sync failed, using local cache:', err);
  });

  const apiApp = createApiApp();
  const app = express();
  app.set('trust proxy', 1);

  // Ensure API requests wait for the initial Google Sheets sync if it is still finishing
  app.use('/api', (_req: Request, _res: Response, next: NextFunction) => {
    void dbSyncPromise.then(() => next(), () => next());
  });
  app.use(apiApp);

  // Vite dev middleware or static dist serving
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PointOnSales server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
