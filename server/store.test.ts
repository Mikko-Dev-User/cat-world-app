import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createServer } from 'node:http';
import { createApp } from './index.js';
import { createStore } from './cloudStore.js';
import vercelCatchAllHandler from '../api/[...path].js';
import vercelIndexHandler from '../api/index.js';
import { AlreadyNamedError, CatStore, ValidationError } from './store.js';

// Minimal valid 1x1 transparent PNG
const SAMPLE_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

describe('CatStore permanent naming and garden persistence', () => {
  let tempDir: string;
  let store: CatStore;

  before(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cat-garden-test-'));
    store = new CatStore(tempDir);
  });

  after(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('requires persistent storage in Vercel instead of falling back to ephemeral disk', () => {
    const envKeys = [
      'VERCEL',
      'BLOB_READ_WRITE_TOKEN',
      'KV_REST_API_URL',
      'KV_REST_API_TOKEN',
      'UPSTASH_REDIS_REST_URL',
      'UPSTASH_REDIS_REST_TOKEN',
    ] as const;
    const originalEnv = new Map(envKeys.map((key) => [key, process.env[key]]));

    try {
      for (const key of envKeys) delete process.env[key];
      process.env.VERCEL = '1';

      assert.throws(() => createStore(tempDir), /Vercel deployments require persistent storage/);
    } finally {
      for (const [key, value] of originalEnv) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });

  it('creates an unnamed cat cutout and clamps coordinates out of the pond', async () => {
    const created = await store.createCat({
      imageDataUrl: SAMPLE_PNG_DATA_URL,
      aspectRatio: 1.25,
      x: 2220, // center of pond
      y: 1080,
    });

    assert.equal(created.name, null);
    assert.equal(created.namedAt, null);
    assert.match(created.imageUrl, /^\/uploads\/.+\.png$/);
    assert.notDeepEqual({ x: created.x, y: created.y }, { x: 2220, y: 1080 });

    const cats = await store.listCats();
    assert.equal(cats.length, 1);
    assert.equal(cats[0].id, created.id);
  });

  it('allows naming a cat once, then permanently blocks renaming', async () => {
    const created = await store.createCat({
      imageDataUrl: SAMPLE_PNG_DATA_URL,
      aspectRatio: 1,
      x: 500,
      y: 600,
    });

    const named = await store.nameCat(created.id, '  Mochi   Bean  ');
    assert.equal(named.name, 'Mochi Bean');
    assert.ok(named.namedAt);

    await assert.rejects(
      () => store.nameCat(created.id, 'Biscuit'),
      (err) => err instanceof AlreadyNamedError
    );
  });

  it('rejects empty names and non-PNG uploads', async () => {
    const created = await store.createCat({
      imageDataUrl: SAMPLE_PNG_DATA_URL,
      aspectRatio: 1,
      x: 400,
      y: 500,
    });

    await assert.rejects(
      () => store.nameCat(created.id, '   '),
      (err) => err instanceof ValidationError
    );

    await assert.rejects(
      () =>
        store.createCat({
          imageDataUrl: 'data:image/jpeg;base64,/9j/4AAQ',
          aspectRatio: 1,
          x: 400,
          y: 500,
        }),
      (err) => err instanceof ValidationError
    );
  });

  it('persists dragged cat positions and clamps them to walkable garden space', async () => {
    const created = await store.createCat({
      imageDataUrl: SAMPLE_PNG_DATA_URL,
      aspectRatio: 1,
      x: 500,
      y: 600,
    });

    const moved = await store.updatePosition(created.id, 2220, 1080);
    assert.notDeepEqual({ x: moved.x, y: moved.y }, { x: 2220, y: 1080 });
    const persistedCats = await store.listCats();
    const persisted = persistedCats.find((cat) => cat.id === created.id);
    assert.ok(persisted);
    assert.deepEqual({ x: persisted.x, y: persisted.y }, { x: moved.x, y: moved.y });

    await assert.rejects(() => store.updatePosition(created.id, '500', 600), ValidationError);
  });

  it('enforces 409 Conflict via HTTP API when attempting to rename a named cat', async () => {
    const { app } = createApp(tempDir);
    const server = app.listen(0);
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const baseUrl = `http://127.0.0.1:${address.port}`;

    try {
      const createRes = await fetch(`${baseUrl}/api/cats`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl: SAMPLE_PNG_DATA_URL,
          aspectRatio: 1,
          x: 900,
          y: 700,
        }),
      });
      assert.equal(createRes.status, 201);
      const { cat } = (await createRes.json()) as { cat: { id: string } };

      const firstNameRes = await fetch(`${baseUrl}/api/cats/${cat.id}/name`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Whiskers' }),
      });
      assert.equal(firstNameRes.status, 200);

      const secondNameRes = await fetch(`${baseUrl}/api/cats/${cat.id}/name`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Shadow' }),
      });
      assert.equal(secondNameRes.status, 409);

      const locRes = await fetch(`${baseUrl}/api/cats/${cat.id}/location`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ spottedLocation: '  Outside the bakery on Oak St  ' }),
      });
      assert.equal(locRes.status, 200);
      const { cat: updatedCat } = (await locRes.json()) as {
        cat: { spottedLocation: string | null; name: string | null };
      };
      assert.equal(updatedCat.spottedLocation, 'Outside the bakery on Oak St');
      assert.equal(updatedCat.name, 'Whiskers');

      const positionRes = await fetch(`${baseUrl}/api/cats/${cat.id}/position`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ x: 1100, y: 1200 }),
      });
      assert.equal(positionRes.status, 200);
      const { cat: repositionedCat } = (await positionRes.json()) as {
        cat: { x: number; y: number };
      };
      assert.deepEqual({ x: repositionedCat.x, y: repositionedCat.y }, { x: 1100, y: 1200 });

      const deleteRes = await fetch(`${baseUrl}/api/cats/${cat.id}`, {
        method: 'DELETE',
      });
      assert.equal(deleteRes.status, 200);

      const deleteMissingRes = await fetch(`${baseUrl}/api/cats/${cat.id}`, {
        method: 'DELETE',
      });
      assert.equal(deleteMissingRes.status, 404);
    } finally {
      server.close();
    }
  });

  it('routes Vercel catch-all /api/* and rewritten __path requests to Express', async () => {
    const server = createServer((req, res) => {
      if (req.url?.startsWith('/api/index')) {
        void vercelIndexHandler(req, res);
      } else {
        void vercelCatchAllHandler(req, res);
      }
    });
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const baseUrl = `http://127.0.0.1:${address.port}`;

    try {
      const healthRes = await fetch(`${baseUrl}/api/health`);
      assert.equal(healthRes.status, 200);
      const healthJson = (await healthRes.json()) as { ok: boolean };
      assert.equal(healthJson.ok, true);

      const catsRes = await fetch(`${baseUrl}/api/cats`);
      assert.equal(catsRes.status, 200);
      const catsJson = (await catsRes.json()) as { cats: unknown[] };
      assert.ok(Array.isArray(catsJson.cats));

      const rewrittenRes = await fetch(`${baseUrl}/api/index?__path=/api/cats`);
      assert.equal(rewrittenRes.status, 200);
    } finally {
      server.close();
    }
  });
});
