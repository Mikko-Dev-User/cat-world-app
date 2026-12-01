import { randomUUID } from 'node:crypto';
import { del, put } from '@vercel/blob';
import { Redis } from '@upstash/redis';
import { CatRecord, CreateCatPayload } from '../shared/types.js';
import {
  AlreadyNamedError,
  CatStore,
  ICatStore,
  NotFoundError,
  sanitizeLocation,
  validateCatName,
  validateCatPosition,
  validateCreateCatPayload,
} from './store.js';

const REDIS_CATS_KEY = 'whisker_meadow:cats';

/**
 * Persistent cloud store backed by Vercel Blob (PNG cutouts) and Upstash Redis (cat metadata).
 * Used automatically in production when BLOB_READ_WRITE_TOKEN and Redis env vars are configured.
 */
export class CloudCatStore implements ICatStore {
  constructor(private readonly redis: Redis) {}

  getUploadsDir(): null {
    return null;
  }

  private async readAll(): Promise<CatRecord[]> {
    const data = await this.redis.get<CatRecord[]>(REDIS_CATS_KEY);
    if (!Array.isArray(data)) return [];
    return data.map((item) => ({
      ...item,
      spottedLocation: typeof item.spottedLocation === 'string' ? item.spottedLocation : null,
    }));
  }

  private async writeAll(cats: CatRecord[]): Promise<void> {
    await this.redis.set(REDIS_CATS_KEY, cats);
  }

  async listCats(): Promise<CatRecord[]> {
    return this.readAll();
  }

  async createCat(payload: CreateCatPayload): Promise<CatRecord> {
    const { pngBuffer, aspectRatio, x, y, personality, spottedLocation } =
      validateCreateCatPayload(payload);

    const id = randomUUID();
    const blob = await put(`cats/${id}.png`, pngBuffer, {
      access: 'public',
      contentType: 'image/png',
    });

    const record: CatRecord = {
      id,
      name: null,
      namedAt: null,
      imageUrl: blob.url,
      aspectRatio,
      x,
      y,
      personality,
      spottedAt: new Date().toISOString(),
      spottedLocation,
    };

    const cats = await this.readAll();
    cats.push(record);
    await this.writeAll(cats);
    return record;
  }

  async updateLocation(id: string, rawLocation: unknown): Promise<CatRecord> {
    const spottedLocation = sanitizeLocation(rawLocation);
    const cats = await this.readAll();
    const cat = cats.find((item) => item.id === id);
    if (!cat) {
      throw new NotFoundError('Cat not found in garden.');
    }
    cat.spottedLocation = spottedLocation;
    await this.writeAll(cats);
    return cat;
  }

  async updatePosition(id: string, rawX: unknown, rawY: unknown): Promise<CatRecord> {
    const position = validateCatPosition(rawX, rawY);
    const cats = await this.readAll();
    const cat = cats.find((item) => item.id === id);
    if (!cat) {
      throw new NotFoundError('Cat not found in garden.');
    }
    cat.x = position.x;
    cat.y = position.y;
    await this.writeAll(cats);
    return cat;
  }

  async nameCat(id: string, rawName: string): Promise<CatRecord> {
    const trimmed = validateCatName(rawName);
    const cats = await this.readAll();
    const cat = cats.find((item) => item.id === id);
    if (!cat) {
      throw new NotFoundError('Cat not found in garden.');
    }
    if (cat.name !== null) {
      throw new AlreadyNamedError(
        `This cat is already permanently named "${cat.name}" and cannot be renamed.`
      );
    }
    cat.name = trimmed;
    cat.namedAt = new Date().toISOString();
    await this.writeAll(cats);
    return cat;
  }

  async deleteCat(id: string): Promise<CatRecord> {
    const cats = await this.readAll();
    const idx = cats.findIndex((item) => item.id === id);
    if (idx === -1) {
      throw new NotFoundError('Cat not found in garden.');
    }
    const [removed] = cats.splice(idx, 1);
    await this.writeAll(cats);
    if (removed.imageUrl.startsWith('http')) {
      await del(removed.imageUrl).catch(() => undefined);
    }
    return removed;
  }
}

export function createStore(dataDir: string): { store: ICatStore; mode: 'cloud' | 'disk' } {
  const blobToken = process.env.BLOB_READ_WRITE_TOKEN;
  const redisUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

  if (blobToken && redisUrl && redisToken) {
    const redis = new Redis({ url: redisUrl, token: redisToken });
    return { store: new CloudCatStore(redis), mode: 'cloud' };
  }

  if (process.env.VERCEL) {
    throw new Error(
      'Vercel deployments require persistent storage. Configure BLOB_READ_WRITE_TOKEN and KV_REST_API_URL/KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL/UPSTASH_REDIS_REST_TOKEN).'
    );
  }

  return { store: new CatStore(dataDir), mode: 'disk' };
}
