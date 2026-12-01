import {
  GARDEN_HEIGHT,
  GARDEN_SEA_LINE,
  GARDEN_WIDTH,
  isPointInPond,
  POND_BOUNDS,
} from '../../shared/types';
import type { CatSfxKind } from './ambienceAudio';

export type GardenPropKind =
  | 'tree-cherry'
  | 'tree-oak'
  | 'bench'
  | 'flowers-tulip'
  | 'flowers-lavender'
  | 'bush'
  | 'lantern'
  | 'mushrooms'
  | 'box'
  | 'yarn'
  | 'catnip'
  | 'fountain';

export interface GardenProp {
  id: string;
  kind: GardenPropKind;
  x: number;
  y: number;
  scale?: number;
  label: string;
  hitRadius: number;
}

export type ObstacleReaction =
  | 'splash'
  | 'bench-nap'
  | 'box-loaf'
  | 'yarn-play'
  | 'catnip-zoomies'
  | 'flower-sniff'
  | 'tree-scratch'
  | 'mushroom-boing'
  | 'bush-hide'
  | 'lantern-warm'
  | 'fish-catch'
  | 'fountain-splash';

export interface ObstacleHitResult {
  id: string;
  label: string;
  reaction: ObstacleReaction;
  bubble: string;
  particles: string[];
  anchorX: number;
  anchorY: number;
  sound: CatSfxKind;
}

export const FOUNTAIN_POSITION = { x: 1620, y: 650 };

export const GARDEN_BUTTERFLY_SPOTS = [
  { x: 720, y: 620 },
  { x: 1520, y: 840 },
  { x: 2340, y: 760 },
  { x: 1140, y: 1320 },
];

export const GARDEN_PROPS: GardenProp[] = [
  { id: 't1', kind: 'tree-cherry', x: 340, y: 390, scale: 1.05, label: 'Cherry Tree', hitRadius: 72 },
  { id: 't2', kind: 'tree-oak', x: 1080, y: 340, scale: 1.1, label: 'Oak Tree', hitRadius: 75 },
  { id: 't3', kind: 'tree-cherry', x: 1960, y: 360, scale: 1.0, label: 'Cherry Tree', hitRadius: 70 },
  { id: 't4', kind: 'tree-oak', x: 2790, y: 410, scale: 1.12, label: 'Oak Tree', hitRadius: 76 },
  { id: 't5', kind: 'tree-cherry', x: 2860, y: 1280, scale: 1.05, label: 'Cherry Tree', hitRadius: 72 },
  { id: 't6', kind: 'tree-oak', x: 520, y: 1420, scale: 1.08, label: 'Oak Tree', hitRadius: 74 },
  { id: 't7', kind: 'tree-cherry', x: 1480, y: 1490, scale: 0.98, label: 'Cherry Tree', hitRadius: 70 },

  { id: 'b1', kind: 'bench', x: 820, y: 740, label: 'Cozy Bench', hitRadius: 78 },
  { id: 'b2', kind: 'bench', x: 1760, y: 920, label: 'Garden Bench', hitRadius: 78 },
  { id: 'b3', kind: 'bench', x: 2490, y: 1360, label: 'Sunny Bench', hitRadius: 78 },

  // Playful interactive cat obstacles in the meadow
  { id: 'box1', kind: 'box', x: 1210, y: 880, label: 'Cardboard Box', hitRadius: 68 },
  { id: 'box2', kind: 'box', x: 2010, y: 1260, label: 'Cardboard Box', hitRadius: 68 },
  { id: 'yarn1', kind: 'yarn', x: 1490, y: 780, label: 'Giant Yarn Ball', hitRadius: 64 },
  { id: 'yarn2', kind: 'yarn', x: 960, y: 1180, label: 'Giant Yarn Ball', hitRadius: 64 },
  { id: 'catnip1', kind: 'catnip', x: 1640, y: 1120, label: 'Catnip Patch', hitRadius: 70 },
  { id: 'catnip2', kind: 'catnip', x: 700, y: 540, label: 'Catnip Patch', hitRadius: 70 },

  { id: 'fl1', kind: 'flowers-tulip', x: 460, y: 690, label: 'Tulip Bed', hitRadius: 64 },
  { id: 'fl2', kind: 'flowers-lavender', x: 640, y: 1090, label: 'Lavender Bed', hitRadius: 64 },
  { id: 'fl3', kind: 'flowers-tulip', x: 1240, y: 660, label: 'Tulip Bed', hitRadius: 64 },
  { id: 'fl4', kind: 'flowers-lavender', x: 1340, y: 1180, label: 'Lavender Bed', hitRadius: 64 },
  { id: 'fl5', kind: 'flowers-tulip', x: 1940, y: 720, label: 'Tulip Bed', hitRadius: 64 },
  { id: 'fl6', kind: 'flowers-lavender', x: 2560, y: 820, label: 'Lavender Bed', hitRadius: 64 },
  { id: 'fl7', kind: 'flowers-tulip', x: 2150, y: 1460, label: 'Tulip Bed', hitRadius: 64 },
  { id: 'fl8', kind: 'flowers-lavender', x: 960, y: 1480, label: 'Lavender Bed', hitRadius: 64 },

  { id: 'bu1', kind: 'bush', x: 250, y: 930, label: 'Berry Bush', hitRadius: 62 },
  { id: 'bu2', kind: 'bush', x: 1580, y: 520, label: 'Berry Bush', hitRadius: 62 },
  { id: 'bu3', kind: 'bush', x: 2420, y: 510, label: 'Berry Bush', hitRadius: 62 },
  { id: 'bu4', kind: 'bush', x: 2990, y: 840, label: 'Berry Bush', hitRadius: 62 },
  { id: 'bu5', kind: 'bush', x: 280, y: 1220, label: 'Berry Bush', hitRadius: 62 },

  { id: 'la1', kind: 'lantern', x: 1920, y: 1120, label: 'Stone Lantern', hitRadius: 56 },
  { id: 'la2', kind: 'lantern', x: 1020, y: 960, label: 'Stone Lantern', hitRadius: 56 },

  { id: 'mu1', kind: 'mushrooms', x: 410, y: 450, label: 'Mushroom Ring', hitRadius: 56 },
  { id: 'mu2', kind: 'mushrooms', x: 2740, y: 1340, label: 'Mushroom Ring', hitRadius: 56 },
  { id: 'mu3', kind: 'mushrooms', x: 1450, y: 1550, label: 'Mushroom Ring', hitRadius: 56 },
  {
    id: 'fountain',
    kind: 'fountain',
    x: FOUNTAIN_POSITION.x,
    y: FOUNTAIN_POSITION.y,
    label: 'Stone Fountain',
    hitRadius: 82,
  },
];

export function findObstacleAt(x: number, y: number): ObstacleHitResult | null {
  if (isPointInPond(x, y, 16)) {
    const angle = Math.atan2(y - POND_BOUNDS.cy, x - POND_BOUNDS.cx);
    return {
      id: 'pond',
      label: 'Koi Pond',
      reaction: 'splash',
      bubble: 'Splash! Wet paws!',
      particles: ['💧', '💦', '🐟'],
      anchorX: Math.round(POND_BOUNDS.cx + Math.cos(angle) * (POND_BOUNDS.rx + 58)),
      anchorY: Math.round(POND_BOUNDS.cy + Math.sin(angle) * (POND_BOUNDS.ry + 58)),
      sound: 'splash',
    };
  }

  if (y >= GARDEN_SEA_LINE && y <= GARDEN_HEIGHT) {
    return {
      id: 'sea',
      label: 'Fishing Shore',
      reaction: 'fish-catch',
      bubble: 'Splash! There is a fish!',
      particles: ['💦', '🌊', '🐟'],
      anchorX: Math.round(Math.max(110, Math.min(GARDEN_WIDTH - 110, x))),
      anchorY: GARDEN_SEA_LINE - 30,
      sound: 'splash',
    };
  }

  let closest: GardenProp | null = null;
  let closestDist = Infinity;
  for (const prop of GARDEN_PROPS) {
    const d = Math.hypot(x - prop.x, y - prop.y);
    if (d <= prop.hitRadius && d < closestDist) {
      closest = prop;
      closestDist = d;
    }
  }

  if (!closest) return null;

  switch (closest.kind) {
    case 'bench':
      return {
        id: closest.id,
        label: closest.label,
        reaction: 'bench-nap',
        bubble: 'Comfy bench nap!',
        particles: ['💤', '♥', '✨'],
        anchorX: closest.x,
        anchorY: closest.y - 16,
        sound: 'purr',
      };
    case 'box':
      return {
        id: closest.id,
        label: closest.label,
        reaction: 'box-loaf',
        bubble: 'If I fits, I sits!',
        particles: ['📦', '♥', '✨'],
        anchorX: closest.x,
        anchorY: closest.y - 6,
        sound: 'box',
      };
    case 'yarn':
      return {
        id: closest.id,
        label: closest.label,
        reaction: 'yarn-play',
        bubble: 'Bat bat! Yarn!',
        particles: ['🧶', '⭐', '♪'],
        anchorX: closest.x + 12,
        anchorY: closest.y + 4,
        sound: 'yarn',
      };
    case 'catnip':
      return {
        id: closest.id,
        label: closest.label,
        reaction: 'catnip-zoomies',
        bubble: 'Catnip bliss! ✨',
        particles: ['🌿', '✨', '💫'],
        anchorX: closest.x,
        anchorY: closest.y,
        sound: 'zoomies',
      };
    case 'fountain':
      return {
        id: closest.id,
        label: closest.label,
        reaction: 'fountain-splash',
        bubble: 'A fountain-side splash!',
        particles: ['💦', '✨', '🐾'],
        anchorX: closest.x,
        anchorY: closest.y + 10,
        sound: 'splash',
      };
    case 'flowers-tulip':
    case 'flowers-lavender':
      return {
        id: closest.id,
        label: closest.label,
        reaction: 'flower-sniff',
        bubble: 'Sniff sniff~ 🌸',
        particles: ['🌸', '🌼', '♥'],
        anchorX: closest.x,
        anchorY: closest.y + 8,
        sound: 'sniff',
      };
    case 'tree-cherry':
    case 'tree-oak':
      return {
        id: closest.id,
        label: closest.label,
        reaction: 'tree-scratch',
        bubble: 'Scratch scratch!',
        particles: closest.kind === 'tree-cherry' ? ['🌸', '🍃', '✨'] : ['🍃', '🌿', '✨'],
        anchorX: closest.x,
        anchorY: closest.y + 18,
        sound: 'scratch',
      };
    case 'mushrooms':
      return {
        id: closest.id,
        label: closest.label,
        reaction: 'mushroom-boing',
        bubble: 'Boing! Bouncy!',
        particles: ['🍄', '✨', '⭐'],
        anchorX: closest.x,
        anchorY: closest.y + 4,
        sound: 'boing',
      };
    case 'bush':
      return {
        id: closest.id,
        label: closest.label,
        reaction: 'bush-hide',
        bubble: 'Peek-a-boo!',
        particles: ['🍃', '👀', '✨'],
        anchorX: closest.x,
        anchorY: closest.y + 12,
        sound: 'rustle',
      };
    case 'lantern':
      return {
        id: closest.id,
        label: closest.label,
        reaction: 'lantern-warm',
        bubble: 'Warm lantern~',
        particles: ['✨', '🏮', '♥'],
        anchorX: closest.x + 18,
        anchorY: closest.y + 8,
        sound: 'purr',
      };
  }
}
