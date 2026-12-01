export type CatPersonality = 'curious' | 'chill' | 'zoomies' | 'sunbather';

export type TimeOfDay = 'morning' | 'afternoon' | 'sunset' | 'night';
export type WeatherKind = 'sunny' | 'breezy' | 'rainy' | 'snowy' | 'foggy';
export type AmbienceKind = 'calm' | 'fog' | 'wind' | 'sunbeams';

export interface CatRecord {
  id: string;
  name: string | null;
  namedAt: string | null;
  imageUrl: string;
  aspectRatio: number;
  x: number;
  y: number;
  personality: CatPersonality;
  spottedAt: string;
  spottedLocation: string | null;
}

export interface CreateCatPayload {
  imageDataUrl: string;
  aspectRatio: number;
  x: number;
  y: number;
  personality?: CatPersonality;
  spottedLocation?: string | null;
}

export interface FoodDrop {
  id: string;
  x: number;
  y: number;
  emoji: string;
  spawnedAt: number;
}

export const GARDEN_WIDTH = 3200;
export const GARDEN_HEIGHT = 1800;
export const GARDEN_SEA_LINE = 1650;

export const POND_BOUNDS = {
  cx: 2220,
  cy: 1080,
  rx: 270,
  ry: 170,
};

export function isPointInPond(x: number, y: number, padding = 36): boolean {
  const dx = (x - POND_BOUNDS.cx) / (POND_BOUNDS.rx + padding);
  const dy = (y - POND_BOUNDS.cy) / (POND_BOUNDS.ry + padding);
  return dx * dx + dy * dy <= 1;
}

export function clampGardenPosition(x: number, y: number): { x: number; y: number } {
  const clampedX = Math.max(110, Math.min(GARDEN_WIDTH - 110, x));
  const clampedY = Math.max(210, Math.min(GARDEN_HEIGHT - 120, y));
  if (!isPointInPond(clampedX, clampedY)) {
    return { x: Math.round(clampedX), y: Math.round(clampedY) };
  }
  const angle = Math.atan2(clampedY - POND_BOUNDS.cy, clampedX - POND_BOUNDS.cx);
  return {
    x: Math.round(POND_BOUNDS.cx + Math.cos(angle) * (POND_BOUNDS.rx + 60)),
    y: Math.round(POND_BOUNDS.cy + Math.sin(angle) * (POND_BOUNDS.ry + 60)),
  };
}

