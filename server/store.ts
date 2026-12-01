import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  CatPersonality,
  CatRecord,
  clampGardenPosition,
  CreateCatPayload,
} from '../shared/types.js';

const PERSONALITIES: CatPersonality[] = ['curious', 'chill', 'zoomies', 'sunbather'];
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_NAME_LENGTH = 32;
const MAX_LOCATION_LENGTH = 120;

function sanitizeLocation(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed) return null;
  if (trimmed.length > MAX_LOCATION_LENGTH) {
    throw new ValidationError(`Location details cannot exceed ${MAX_LOCATION_LENGTH} characters.`);
  }
  return trimmed;
}

export class ValidationError extends Error {
  readonly status = 400;
}

export class NotFoundError extends Error {
  readonly status = 404;
}

export class AlreadyNamedError extends Error {
  readonly status = 409;
}

export interface ICatStore {
  getUploadsDir(): string | null;
  listCats(): Promise<CatRecord[]>;
  createCat(payload: CreateCatPayload): Promise<CatRecord>;
  updateLocation(id: string, rawLocation: unknown): Promise<CatRecord>;
  updatePosition(id: string, rawX: unknown, rawY: unknown): Promise<CatRecord>;
  nameCat(id: string, rawName: string): Promise<CatRecord>;
  deleteCat(id: string): Promise<CatRecord>;
}

export function validateCreateCatPayload(payload: CreateCatPayload): {
  pngBuffer: Buffer;
  aspectRatio: number;
  x: number;
  y: number;
  personality: CatPersonality;
  spottedLocation: string | null;
} {
  if (!payload || typeof payload.imageDataUrl !== 'string') {
    throw new ValidationError('Missing cat cutout image data.');
  }

  const match = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(payload.imageDataUrl);
  if (!match) {
    throw new ValidationError('Cat cutout must be a valid PNG data URL.');
  }

  const pngBuffer = Buffer.from(match[1], 'base64');
  if (pngBuffer.byteLength === 0 || pngBuffer.byteLength > MAX_IMAGE_BYTES) {
    throw new ValidationError('Cat cutout image is empty or exceeds 8MB.');
  }

  const aspectRatio =
    typeof payload.aspectRatio === 'number' &&
    Number.isFinite(payload.aspectRatio) &&
    payload.aspectRatio > 0.1 &&
    payload.aspectRatio < 10
      ? Number(payload.aspectRatio.toFixed(4))
      : 1;

  const rawX = typeof payload.x === 'number' && Number.isFinite(payload.x) ? payload.x : 1600;
  const rawY = typeof payload.y === 'number' && Number.isFinite(payload.y) ? payload.y : 900;
  const { x, y } = clampGardenPosition(rawX, rawY);

  const personality = PERSONALITIES.includes(payload.personality as CatPersonality)
    ? (payload.personality as CatPersonality)
    : PERSONALITIES[Math.floor(Math.random() * PERSONALITIES.length)];

  const spottedLocation = sanitizeLocation(payload.spottedLocation);

  return { pngBuffer, aspectRatio, x, y, personality, spottedLocation };
}

export function validateCatPosition(rawX: unknown, rawY: unknown): { x: number; y: number } {
  if (
    typeof rawX !== 'number' ||
    !Number.isFinite(rawX) ||
    typeof rawY !== 'number' ||
    !Number.isFinite(rawY)
  ) {
    throw new ValidationError('Cat position must contain finite coordinates.');
  }
  return clampGardenPosition(rawX, rawY);
}

export function validateCatName(rawName: unknown): string {
  if (typeof rawName !== 'string') {
    throw new ValidationError('Cat name must be text.');
  }
  const trimmed = rawName.trim().replace(/\s+/g, ' ');
  if (trimmed.length === 0) {
    throw new ValidationError('Cat name cannot be empty.');
  }
  if (trimmed.length > MAX_NAME_LENGTH) {
    throw new ValidationError(`Cat name cannot exceed ${MAX_NAME_LENGTH} characters.`);
  }
  return trimmed;
}

export { sanitizeLocation };

export class CatStore implements ICatStore {
  private readonly dbFile: string;
  private readonly uploadsDir: string;
  private writeQueue: Promise<unknown> = Promise.resolve();

  constructor(private readonly dataDir: string) {
    this.dbFile = path.join(dataDir, 'cats.json');
    this.uploadsDir = path.join(dataDir, 'uploads');
  }

  getUploadsDir(): string {
    return this.uploadsDir;
  }

  private async ensureStorage(): Promise<void> {
    await fs.mkdir(this.uploadsDir, { recursive: true });
    try {
      await fs.access(this.dbFile);
    } catch {
      await fs.writeFile(this.dbFile, '[]', 'utf8');
    }
  }

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.writeQueue.then(fn, fn);
    this.writeQueue = run.catch(() => undefined);
    return run;
  }

  private async readAll(): Promise<CatRecord[]> {
    await this.ensureStorage();
    const raw = await fs.readFile(this.dbFile, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => ({
      ...(item as CatRecord),
      spottedLocation:
        typeof (item as CatRecord).spottedLocation === 'string'
          ? (item as CatRecord).spottedLocation
          : null,
    }));
  }

  private async writeAll(cats: CatRecord[]): Promise<void> {
    const tmpFile = `${this.dbFile}.${randomUUID()}.tmp`;
    await fs.writeFile(tmpFile, JSON.stringify(cats, null, 2), 'utf8');
    await fs.rename(tmpFile, this.dbFile);
  }

  async listCats(): Promise<CatRecord[]> {
    return this.enqueue(() => this.readAll());
  }

  async createCat(payload: CreateCatPayload): Promise<CatRecord> {
    const { pngBuffer, aspectRatio, x, y, personality, spottedLocation } =
      validateCreateCatPayload(payload);

    return this.enqueue(async () => {
      const cats = await this.readAll();
      const id = randomUUID();
      const filename = `${id}.png`;
      await fs.writeFile(path.join(this.uploadsDir, filename), pngBuffer);

      const record: CatRecord = {
        id,
        name: null,
        namedAt: null,
        imageUrl: `/uploads/${filename}`,
        aspectRatio,
        x,
        y,
        personality,
        spottedAt: new Date().toISOString(),
        spottedLocation,
      };

      cats.push(record);
      await this.writeAll(cats);
      return record;
    });
  }

  async updateLocation(id: string, rawLocation: unknown): Promise<CatRecord> {
    const spottedLocation = sanitizeLocation(rawLocation);
    return this.enqueue(async () => {
      const cats = await this.readAll();
      const cat = cats.find((item) => item.id === id);
      if (!cat) {
        throw new NotFoundError('Cat not found in garden.');
      }
      cat.spottedLocation = spottedLocation;
      await this.writeAll(cats);
      return cat;
    });
  }

  async updatePosition(id: string, rawX: unknown, rawY: unknown): Promise<CatRecord> {
    const position = validateCatPosition(rawX, rawY);

    return this.enqueue(async () => {
      const cats = await this.readAll();
      const cat = cats.find((item) => item.id === id);
      if (!cat) {
        throw new NotFoundError('Cat not found in garden.');
      }
      cat.x = position.x;
      cat.y = position.y;
      await this.writeAll(cats);
      return cat;
    });
  }

  async nameCat(id: string, rawName: string): Promise<CatRecord> {
    const trimmed = validateCatName(rawName);

    return this.enqueue(async () => {
      const cats = await this.readAll();
      const cat = cats.find((item) => item.id === id);
      if (!cat) {
        throw new NotFoundError('Cat not found in garden.');
      }
      // Permanent name rule: once a cat has a name, it can never be changed.
      if (cat.name !== null) {
        throw new AlreadyNamedError(
          `This cat is already permanently named "${cat.name}" and cannot be renamed.`
        );
      }

      cat.name = trimmed;
      cat.namedAt = new Date().toISOString();
      await this.writeAll(cats);
      return cat;
    });
  }

  async deleteCat(id: string): Promise<CatRecord> {
    return this.enqueue(async () => {
      const cats = await this.readAll();
      const idx = cats.findIndex((item) => item.id === id);
      if (idx === -1) {
        throw new NotFoundError('Cat not found in garden.');
      }

      const [removed] = cats.splice(idx, 1);
      await this.writeAll(cats);
      await fs.rm(path.join(this.uploadsDir, `${id}.png`), { force: true });
      return removed;
    });
  }
}
