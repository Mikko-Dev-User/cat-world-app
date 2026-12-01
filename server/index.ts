import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore } from './cloudStore.js';
import {
  AlreadyNamedError,
  NotFoundError,
  ValidationError,
} from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = process.env.CAT_DATA_DIR
  ? path.resolve(process.env.CAT_DATA_DIR)
  : process.env.VERCEL
    ? path.join(os.tmpdir(), 'whisker-meadow-data')
    : path.join(ROOT_DIR, 'data');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PORT = Number(process.env.PORT || 3001);

export function createApp(dataDir = DATA_DIR) {
  const { store, mode } = createStore(dataDir);
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));
  const uploadsDir = store.getUploadsDir();
  if (uploadsDir) {
    app.use(['/uploads', '/api/uploads'], express.static(uploadsDir, { maxAge: '7d' }));
  }

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, storage: mode });
  });

  app.get('/api/cats', async (_req, res, next) => {
    try {
      const cats = await store.listCats();
      res.json({ cats });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/cats', async (req, res, next) => {
    try {
      const cat = await store.createCat(req.body);
      res.status(201).json({ cat });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/cats/:id/name', async (req, res, next) => {
    try {
      const cat = await store.nameCat(req.params.id, req.body?.name);
      res.json({ cat });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/cats/:id/location', async (req, res, next) => {
    try {
      const cat = await store.updateLocation(req.params.id, req.body?.spottedLocation);
      res.json({ cat });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/cats/:id/position', async (req, res, next) => {
    try {
      const cat = await store.updatePosition(req.params.id, req.body?.x, req.body?.y);
      res.json({ cat });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/cats/:id', async (req, res, next) => {
    try {
      const removed = await store.deleteCat(req.params.id);
      res.json({ removed });
    } catch (err) {
      next(err);
    }
  });

  app.use('/api', (req, res) => {
    res.status(404).json({ error: `API route not found: ${req.method} ${req.originalUrl}` });
  });

  if (!process.env.VERCEL && fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    app.use(express.static(DIST_DIR));
    app.use((req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
        return next();
      }
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (
      err instanceof ValidationError ||
      err instanceof NotFoundError ||
      err instanceof AlreadyNamedError
    ) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    console.error('[server error]', err);
    res.status(500).json({ error: 'Unexpected server error.' });
  });

  return { app, store };
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (!process.env.VERCEL && isEntrypoint) {
  const { app } = createApp();
  app.listen(PORT, () => {
    console.log(`Whisker Meadow API listening on http://localhost:${PORT}`);
  });
}
