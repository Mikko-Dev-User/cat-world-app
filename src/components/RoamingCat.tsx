import React, { useEffect, useRef, useState } from 'react';
import { Lock, Sparkles } from 'lucide-react';
import {
  CatRecord,
  clampGardenPosition,
  FoodDrop,
  GARDEN_HEIGHT,
  GARDEN_SEA_LINE,
  GARDEN_WIDTH,
  POND_BOUNDS,
  isPointInPond,
  WeatherKind,
} from '../../shared/types';
import { gardenAudio, type CatSfxKind } from '../utils/ambienceAudio';
import {
  findObstacleAt,
  FOUNTAIN_POSITION,
  GARDEN_BUTTERFLY_SPOTS,
  ObstacleReaction,
} from '../utils/gardenObstacles';

export interface CatFightParticipant {
  id: string;
  x: number;
  y: number;
}

export interface CatFightEncounter {
  participants: [CatFightParticipant, CatFightParticipant];
  nonce: number;
}

interface RoamingCatProps {
  cat: CatRecord;
  weather: WeatherKind;
  paused?: boolean;
  isSelected?: boolean;
  partyActive?: boolean;
  fightEncounter?: CatFightEncounter | null;
  foodDropsRef: React.MutableRefObject<FoodDrop[]>;
  feedingRound: number;
  onCatchFood: (dropId: string) => void;
  isNew?: boolean;
  petBurstNonce?: number;
  onLivePosition: (id: string, x: number, y: number) => void;
  onDragStatusChange: (dragging: boolean, x: number, y: number) => void;
  onPositionChange: (id: string, x: number, y: number) => void;
  onTap: (cat: CatRecord, position: { x: number; y: number }) => void;
}

type CatActionState =
  | 'walking'
  | 'butterfly-chase'
  | 'party-gathering'
  | 'dancing'
  | 'fighting'
  | 'chasing-food'
  | 'going-to-drink'
  | 'drinking'
  | 'idle'
  | 'napping'
  | 'stretching'
  | 'grooming'
  | 'meowing'
  | 'zoomies'
  | 'playing'
  | 'bouncing'
  | 'splashing'
  | 'sniffing'
  | 'scratching'
  | 'hiding'
  | 'warming'
  | 'fishing'
  | 'eating'
  | 'dragging';

const RANDOM_ACTION_BUBBLES: Partial<Record<CatActionState, string[]>> = {
  stretching: ['*biiig stretch*', 'Ooh~ stretch!'],
  grooming: ['*lick lick*', 'Clean paws~'],
  meowing: ['Meow!', 'Mrrp?', 'Purr~ ♪'],
  zoomies: ['Zoomies!!', 'Nyoom!'],
  playing: ['*pounce!*', 'Gotcha!'],
  'butterfly-chase': ['Flutter, flutter!', 'Almost got you!'],
};

const RANDOM_ACTION_SOUNDS: Partial<Record<CatActionState, CatSfxKind>> = {
  napping: 'purr',
  stretching: 'stretch',
  grooming: 'groom',
  meowing: 'meow',
  playing: 'yarn',
  zoomies: 'zoomies',
  'butterfly-chase': 'flutter',
};

function pickWalkableTarget(fromX: number, fromY: number): { x: number; y: number } {
  for (let attempt = 0; attempt < 20; attempt++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 160 + Math.random() * 440;
    const nx = Math.max(130, Math.min(GARDEN_WIDTH - 130, fromX + Math.cos(angle) * dist));
    const ny = Math.max(240, Math.min(GARDEN_HEIGHT - 130, fromY + Math.sin(angle) * dist));
    if (!isPointInPond(nx, ny, 56)) {
      return { x: nx, y: ny };
    }
  }
  return { x: 820, y: 820 };
}

function partyWaypoint(
  from: { x: number; y: number },
  target: { x: number; y: number }
): { x: number; y: number } | null {
  const crossesPond = (start: { x: number; y: number }, end: { x: number; y: number }) => {
    for (let step = 1; step < 64; step++) {
      const progress = step / 64;
      if (
        isPointInPond(
          start.x + (end.x - start.x) * progress,
          start.y + (end.y - start.y) * progress,
          36
        )
      ) {
        return true;
      }
    }
    return false;
  };

  if (!crossesPond(from, target)) return null;

  const margin = 110;
  const candidates = [
    { x: POND_BOUNDS.cx - POND_BOUNDS.rx - margin, y: POND_BOUNDS.cy - POND_BOUNDS.ry - margin },
    { x: POND_BOUNDS.cx + POND_BOUNDS.rx + margin, y: POND_BOUNDS.cy - POND_BOUNDS.ry - margin },
    { x: POND_BOUNDS.cx + POND_BOUNDS.rx + margin, y: POND_BOUNDS.cy + POND_BOUNDS.ry + margin },
    { x: POND_BOUNDS.cx - POND_BOUNDS.rx - margin, y: POND_BOUNDS.cy + POND_BOUNDS.ry + margin },
  ];
  const routes = candidates
    .filter((point) => !crossesPond(from, point) && !crossesPond(point, target))
    .map((point) => ({
      point,
      distance:
        Math.hypot(point.x - from.x, point.y - from.y) +
        Math.hypot(target.x - point.x, target.y - point.y),
    }))
    .sort((a, b) => a.distance - b.distance);

  return routes[0]?.point ?? null;
}

function pickWaterSpot(x: number, y: number): {
  x: number;
  y: number;
  kind: 'pond' | 'beach';
  lookLeft: boolean;
} {
  const angle = Math.atan2(y - POND_BOUNDS.cy, x - POND_BOUNDS.cx) + (Math.random() - 0.5) * 0.45;
  const pondSpot = {
    x: Math.round(POND_BOUNDS.cx + Math.cos(angle) * (POND_BOUNDS.rx + 56)),
    y: Math.round(POND_BOUNDS.cy + Math.sin(angle) * (POND_BOUNDS.ry + 56)),
    kind: 'pond' as const,
    lookLeft: Math.cos(angle) > 0,
  };
  const beachX = Math.round(
    Math.max(120, Math.min(GARDEN_WIDTH - 120, x + (Math.random() - 0.5) * 180))
  );
  const beachSpot = {
    x: beachX,
    y: GARDEN_SEA_LINE - 18,
    kind: 'beach' as const,
    lookLeft: Math.random() < 0.5,
  };

  const pondDist = Math.hypot(pondSpot.x - x, pondSpot.y - y);
  const beachDist = Math.hypot(beachSpot.x - x, beachSpot.y - y);
  return pondDist < beachDist + (Math.random() - 0.5) * 180 ? pondSpot : beachSpot;
}

function canStepSafely(nx: number, ny: number, cx: number, cy: number, pad = 44): boolean {
  if (!isPointInPond(nx, ny, pad)) return true;
  const oldDist = Math.hypot(cx - POND_BOUNDS.cx, cy - POND_BOUNDS.cy);
  const newDist = Math.hypot(nx - POND_BOUNDS.cx, ny - POND_BOUNDS.cy);
  return newDist > oldDist;
}

export const RoamingCat: React.FC<RoamingCatProps> = ({
  cat,
  weather,
  paused = false,
  isSelected = false,
  partyActive = false,
  fightEncounter = null,
  foodDropsRef,
  feedingRound,
  onCatchFood,
  isNew = false,
  petBurstNonce = 0,
  onLivePosition,
  onDragStatusChange,
  onPositionChange,
  onTap,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const spriteWrapRef = useRef<HTMLDivElement | null>(null);
  const shadowRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const isSelectedRef = useRef(isSelected);
  isSelectedRef.current = isSelected;
  const onCatchFoodRef = useRef(onCatchFood);
  onCatchFoodRef.current = onCatchFood;

  const [actionState, setActionState] = useState<CatActionState>('walking');
  const [facingLeft, setFacingLeftState] = useState(false);
  const facingLeftRef = useRef(false);
  const setFacingLeft = (next: boolean) => {
    if (facingLeftRef.current !== next) {
      facingLeftRef.current = next;
      setFacingLeftState(next);
    }
  };
  const [bubbleText, setBubbleText] = useState<string | null>(null);
  const [particleBurst, setParticleBurst] = useState<{ id: number; items: string[] } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const dragMetaRef = useRef<{
    pointerId: number | null;
    startClientX: number;
    startClientY: number;
    startWorldX: number;
    startWorldY: number;
    moved: boolean;
  }>({
    pointerId: null,
    startClientX: 0,
    startClientY: 0,
    startWorldX: cat.x,
    startWorldY: cat.y,
    moved: false,
  });

  const simRef = useRef({
    x: cat.x,
    y: cat.y,
    tx: cat.x,
    ty: cat.y,
    state: 'walking' as CatActionState,
    timer: 0,
    walkPhase: Math.random() * Math.PI * 2,
    hopOffset: 0,
    fishHomeY: cat.y,
    partyTargetX: cat.x,
    partyTargetY: cat.y,
    partyWaypoint: false,
    hasEatenInRound: false,
    drinkTargetX: cat.x,
    drinkTargetY: cat.y,
    drinkKind: 'pond' as 'pond' | 'beach',
    drinkLookLeft: false,
    drinkWaypoint: false,
  });

  const triggerBurst = (items: string[], text?: string) => {
    setParticleBurst({ id: Date.now() + Math.random(), items });
    if (text) {
      setBubbleText(text);
    }
    setTimeout(() => {
      setBubbleText((curr) => (curr === text ? null : curr));
    }, 2200);
    setTimeout(() => {
      setParticleBurst(null);
    }, 1300);
  };

  useEffect(() => {
    if (petBurstNonce > 0) {
      simRef.current.hopOffset = 18;
      gardenAudio.playCatSfx('purr');
      triggerBurst(['♥', '💕', '✨'], 'Purr~ ♥');
    }
  }, [petBurstNonce]);

  useEffect(() => {
    const participants = fightEncounter?.participants;
    if (!participants || !participants.some((participant) => participant.id === cat.id)) return;

    const sim = simRef.current;
    if (
      sim.state === 'dragging' ||
      partyActive ||
      sim.state === 'fishing' ||
      sim.state === 'eating' ||
      sim.state === 'chasing-food' ||
      sim.state === 'going-to-drink' ||
      sim.state === 'drinking'
    )
      return;

    const partner = participants.find((participant) => participant.id !== cat.id);
    if (!partner) return;

    sim.state = 'fighting';
    sim.timer = 3;
    sim.hopOffset = 0;
    setFacingLeft(partner.x < sim.x);
    setActionState('fighting');
    gardenAudio.playCatSfx('fight');
    triggerBurst(['💥', '💫', '🐾'], '*scuffle!*');
  }, [cat.id, fightEncounter?.nonce, partyActive]);

  useEffect(() => {
    const sim = simRef.current;
    if (partyActive) {
      const catSeed = cat.id.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0);
      const angle = (catSeed % 360) * (Math.PI / 180);
      const target = {
        x: FOUNTAIN_POSITION.x + Math.cos(angle) * 68,
        y: FOUNTAIN_POSITION.y + Math.sin(angle) * 68,
      };
      const waypoint = partyWaypoint({ x: sim.x, y: sim.y }, target);
      sim.partyTargetX = target.x;
      sim.partyTargetY = target.y;
      sim.partyWaypoint = waypoint !== null;
      sim.tx = waypoint?.x ?? target.x;
      sim.ty = waypoint?.y ?? target.y;
      sim.state = 'party-gathering';
      setActionState('party-gathering');
      setBubbleText('Party at the fountain!');
    } else if (sim.state === 'party-gathering' || sim.state === 'dancing') {
      const target = pickWalkableTarget(sim.x, sim.y);
      sim.tx = target.x;
      sim.ty = target.y;
      sim.state = 'walking';
      setActionState('walking');
      setBubbleText(null);
    }
  }, [partyActive]);

  useEffect(() => {
    if (feedingRound <= 0) return;
    const sim = simRef.current;
    if (sim.state === 'dragging' || sim.state === 'fishing') return;
    sim.hasEatenInRound = false;
    sim.state = 'chasing-food';
    setActionState('chasing-food');
    setBubbleText('Food rain!! 🐟');
  }, [feedingRound]);

  useEffect(() => {
    const sim = simRef.current;
    if (containerRef.current) {
      containerRef.current.style.transform = `translate3d(${sim.x}px, ${sim.y}px, 0)`;
    }
    const firstTarget = pickWalkableTarget(sim.x, sim.y);
    sim.tx = firstTarget.x;
    sim.ty = firstTarget.y;
    setFacingLeft(sim.tx < sim.x);

    const speedByPersonality: Record<CatRecord['personality'], number> = {
      zoomies: 78,
      curious: 54,
      chill: 38,
      sunbather: 33,
    };
    const baseSpeed = speedByPersonality[cat.personality] ?? 48;

    let rafId = 0;
    let lastTime = performance.now();
    let lastMinimapSync = 0;

    const enterRandomAction = () => {
      const roll = Math.random();
      let next: CatActionState;
      if (roll < 0.22) {
        next = 'napping';
        sim.timer = 4.2 + Math.random() * 3.8;
      } else if (roll < 0.38) {
        next = 'stretching';
        sim.timer = 2.4;
      } else if (roll < 0.54) {
        next = 'grooming';
        sim.timer = 2.8;
      } else if (roll < 0.68) {
        next = 'meowing';
        sim.timer = 2.1;
        sim.hopOffset = 10;
      } else if (roll < 0.8) {
        next = 'playing';
        sim.timer = 2.3;
      } else if (roll < 0.9 && cat.personality !== 'sunbather') {
        next = 'zoomies';
        const dash = pickWalkableTarget(sim.x, sim.y);
        sim.tx = dash.x;
        sim.ty = dash.y;
        setFacingLeft(sim.tx < sim.x);
        sim.timer = 2.6;
      } else if (roll < 0.98) {
        next = 'butterfly-chase';
        const butterfly = GARDEN_BUTTERFLY_SPOTS.reduce((closest, spot) =>
          Math.hypot(spot.x - sim.x, spot.y - sim.y) <
          Math.hypot(closest.x - sim.x, closest.y - sim.y)
            ? spot
            : closest
        );
        sim.tx = butterfly.x + (Math.random() - 0.5) * 70;
        sim.ty = butterfly.y + (Math.random() - 0.5) * 50;
        sim.timer = 18;
        setFacingLeft(sim.tx < sim.x);
      } else {
        next = 'idle';
        sim.timer = 2 + Math.random() * 2;
      }

      sim.state = next;
      setActionState(next);
      const sound = RANDOM_ACTION_SOUNDS[next];
      if (sound) gardenAudio.playCatSfx(sound);

      const phrases = RANDOM_ACTION_BUBBLES[next];
      if (phrases && Math.random() < 0.7) {
        const chosen = phrases[Math.floor(Math.random() * phrases.length)];
        setBubbleText(chosen);
        setTimeout(() => {
          setBubbleText((curr) => (curr === chosen ? null : curr));
        }, 1900);
      }
    };

    const tick = (now: number) => {
      if (pausedRef.current) {
        lastTime = now;
        rafId = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (sim.hopOffset > 0.1) {
        sim.hopOffset *= Math.pow(0.02, dt);
      } else {
        sim.hopOffset = 0;
      }

      if (sim.state === 'dragging') {
        // Position driven directly by pointer move while held
      } else if (sim.state === 'chasing-food') {
        const drops = foodDropsRef.current;
        if (drops.length === 0) {
          if (sim.hasEatenInRound) {
            sim.hasEatenInRound = false;
            const water = pickWaterSpot(sim.x, sim.y);
            const wp = partyWaypoint({ x: sim.x, y: sim.y }, water);
            sim.drinkTargetX = water.x;
            sim.drinkTargetY = water.y;
            sim.drinkKind = water.kind;
            sim.drinkLookLeft = water.lookLeft;
            sim.drinkWaypoint = wp !== null;
            sim.tx = wp?.x ?? water.x;
            sim.ty = wp?.y ?? water.y;
            sim.state = 'going-to-drink';
            setFacingLeft(sim.tx < sim.x);
            setActionState('going-to-drink');
            setBubbleText(water.kind === 'pond' ? 'Off to the pond! 💧' : 'Off to the beach! 🌊');
          } else {
            const target = pickWalkableTarget(sim.x, sim.y);
            sim.tx = target.x;
            sim.ty = target.y;
            sim.state = 'walking';
            setFacingLeft(sim.tx < sim.x);
            setActionState('walking');
          }
        } else {
          const nearest = drops.reduce((best, d) =>
            Math.hypot(d.x - sim.x, d.y - sim.y) < Math.hypot(best.x - sim.x, best.y - sim.y)
              ? d
              : best
          );
          const wp = partyWaypoint({ x: sim.x, y: sim.y }, nearest);
          const goal = wp ?? nearest;
          const dx = goal.x - sim.x;
          const dy = goal.y - sim.y;
          const distGoal = Math.hypot(dx, dy);
          const distFood = Math.hypot(nearest.x - sim.x, nearest.y - sim.y);
          if (Math.abs(dx) > 4) setFacingLeft(dx < 0);

          if (distFood < 34) {
            if (now >= nearest.spawnedAt) {
              onCatchFoodRef.current(nearest.id);
              sim.hasEatenInRound = true;
              sim.state = 'eating';
              sim.timer = 1.15;
              sim.hopOffset = 18;
              setActionState('eating');
              gardenAudio.playCatSfx('purr');
              triggerBurst([nearest.emoji, '✨', '♥'], 'Caught & yum!');
            } else {
              sim.walkPhase += dt * 10;
            }
          } else if (distGoal > 1) {
            const chaseSpeed = baseSpeed * 2.35;
            const step = Math.min(distGoal, chaseSpeed * dt);
            const nx = sim.x + (dx / distGoal) * step;
            const ny = sim.y + (dy / distGoal) * step;
            if (canStepSafely(nx, ny, sim.x, sim.y, 40)) {
              sim.x = nx;
              sim.y = ny;
            } else {
              // Slide tangentially around the pond if straight line touches rim
              const angle = Math.atan2(sim.y - POND_BOUNDS.cy, sim.x - POND_BOUNDS.cx);
              sim.x += -Math.sin(angle) * chaseSpeed * dt * 0.85;
              sim.y += Math.cos(angle) * chaseSpeed * dt * 0.85;
            }
            sim.walkPhase += dt * (chaseSpeed * 0.24);
          }
        }
      } else if (sim.state === 'going-to-drink') {
        const dx = sim.tx - sim.x;
        const dy = sim.ty - sim.y;
        const dist = Math.hypot(dx, dy);
        if (Math.abs(dx) > 4) setFacingLeft(dx < 0);
        if (dist < 18 && sim.drinkWaypoint) {
          sim.drinkWaypoint = false;
          sim.tx = sim.drinkTargetX;
          sim.ty = sim.drinkTargetY;
          setFacingLeft(sim.tx < sim.x);
        } else if (dist < 18) {
          sim.state = 'drinking';
          sim.timer = 3.0;
          setFacingLeft(sim.drinkLookLeft);
          setActionState('drinking');
          gardenAudio.playCatSfx('splash');
          triggerBurst(['💧', '💦', '♥'], '*lap lap* 💧');
        } else {
          const drinkWalkSpeed = baseSpeed * 1.45;
          const step = Math.min(dist, drinkWalkSpeed * dt);
          const nx = sim.x + (dx / dist) * step;
          const ny = sim.y + (dy / dist) * step;
          if (!canStepSafely(nx, ny, sim.x, sim.y, 44)) {
            sim.state = 'drinking';
            sim.timer = 3.0;
            setFacingLeft(sim.drinkLookLeft);
            setActionState('drinking');
            gardenAudio.playCatSfx('splash');
            triggerBurst(['💧', '💦', '♥'], '*lap lap* 💧');
          } else {
            sim.x = nx;
            sim.y = ny;
          }
          sim.walkPhase += dt * (drinkWalkSpeed * 0.24);
        }
      } else if (
        sim.state === 'walking' ||
        sim.state === 'zoomies' ||
        sim.state === 'butterfly-chase' ||
        sim.state === 'party-gathering'
      ) {
        const activeSpeed =
          sim.state === 'zoomies'
            ? baseSpeed * 2.15
            : sim.state === 'butterfly-chase'
              ? baseSpeed * 1.45
              : sim.state === 'party-gathering'
                ? baseSpeed * 1.3
                : baseSpeed;
        const dx = sim.tx - sim.x;
        const dy = sim.ty - sim.y;
        const dist = Math.hypot(dx, dy);

        if (sim.state === 'zoomies' || sim.state === 'butterfly-chase') {
          sim.timer -= dt;
        }

        if (sim.state === 'party-gathering' && dist < 18 && sim.partyWaypoint) {
          sim.partyWaypoint = false;
          sim.tx = sim.partyTargetX;
          sim.ty = sim.partyTargetY;
          setFacingLeft(sim.tx < sim.x);
        } else if (sim.state === 'party-gathering' && dist < 18) {
          sim.state = 'dancing';
          setActionState('dancing');
          gardenAudio.playCatSfx('dance');
          triggerBurst(['🎉', '🎵', '✨'], 'Party time!');
        } else if (
          dist < 10 ||
          ((sim.state === 'zoomies' || sim.state === 'butterfly-chase') && sim.timer <= 0)
        ) {
          enterRandomAction();
        } else {
          const step = Math.min(dist, activeSpeed * dt);
          const nx = sim.x + (dx / dist) * step;
          const ny = sim.y + (dy / dist) * step;

          if (!canStepSafely(nx, ny, sim.x, sim.y, 44)) {
            const waypoint =
              sim.state === 'party-gathering'
                ? partyWaypoint(
                    { x: sim.x, y: sim.y },
                    { x: sim.partyTargetX, y: sim.partyTargetY }
                  )
                : null;
            const alt = waypoint ?? pickWalkableTarget(sim.x, sim.y);
            sim.partyWaypoint = sim.state === 'party-gathering' && waypoint !== null;
            sim.tx = alt.x;
            sim.ty = alt.y;
            setFacingLeft(sim.tx < sim.x);
          } else {
            sim.x = nx;
            sim.y = ny;
          }
          sim.walkPhase += dt * (activeSpeed * 0.24);
        }
      } else if (sim.state === 'dancing') {
        sim.walkPhase += dt * 5;
        sim.hopOffset = 8 + Math.abs(Math.sin(sim.walkPhase * 1.4)) * 14;
      } else if (sim.state === 'fighting') {
        sim.timer -= dt;
        sim.walkPhase += dt * 15;
        sim.hopOffset = Math.abs(Math.sin(sim.walkPhase * 2)) * 7;
        if (sim.timer <= 0) {
          const target = pickWalkableTarget(sim.x, sim.y);
          sim.tx = target.x;
          sim.ty = target.y;
          sim.state = 'walking';
          setFacingLeft(sim.tx < sim.x);
          setActionState('walking');
          setBubbleText(null);
        }
      } else if (sim.state === 'fishing') {
        sim.timer -= dt;
        const elapsed = 2.1 - sim.timer;
        const splashY = GARDEN_SEA_LINE + 18;
        if (elapsed < 0.65) {
          const progress = elapsed / 0.65;
          const eased = 1 - (1 - progress) * (1 - progress);
          sim.y = sim.fishHomeY + (splashY - sim.fishHomeY) * eased;
          sim.hopOffset = Math.sin(progress * Math.PI) * 28;
        } else if (elapsed < 1.15) {
          sim.y = splashY + Math.sin((elapsed - 0.65) * Math.PI * 4) * 2;
          sim.hopOffset = 4;
        } else if (elapsed < 1.8) {
          const progress = (elapsed - 1.15) / 0.65;
          const eased = progress * progress;
          sim.y = splashY + (sim.fishHomeY - splashY) * eased;
          sim.hopOffset = Math.sin(progress * Math.PI) * 26;
        } else {
          sim.y = sim.fishHomeY;
          sim.state = 'eating';
          sim.timer = 1.45;
          setActionState('eating');
          gardenAudio.playCatSfx('fish');
          triggerBurst(['🐟', '✨', '♥'], 'Caught a fish! Yum yum!');
        }
      } else {
        sim.timer -= dt;
        if (sim.timer <= 0) {
          if (sim.state === 'eating' && foodDropsRef.current.length > 0) {
            sim.state = 'chasing-food';
            setActionState('chasing-food');
          } else if (sim.state === 'eating' && sim.hasEatenInRound) {
            sim.hasEatenInRound = false;
            const water = pickWaterSpot(sim.x, sim.y);
            const wp = partyWaypoint({ x: sim.x, y: sim.y }, water);
            sim.drinkTargetX = water.x;
            sim.drinkTargetY = water.y;
            sim.drinkKind = water.kind;
            sim.drinkLookLeft = water.lookLeft;
            sim.drinkWaypoint = wp !== null;
            sim.tx = wp?.x ?? water.x;
            sim.ty = wp?.y ?? water.y;
            sim.state = 'going-to-drink';
            setFacingLeft(sim.tx < sim.x);
            setActionState('going-to-drink');
            setBubbleText(water.kind === 'pond' ? 'Off to the pond! 💧' : 'Off to the beach! 🌊');
          } else {
            const next = pickWalkableTarget(sim.x, sim.y);
            sim.tx = next.x;
            sim.ty = next.y;
            sim.state = 'walking';
            setFacingLeft(sim.tx < sim.x);
            setActionState('walking');
          }
        }
      }

      if (containerRef.current) {
        containerRef.current.style.transform = `translate3d(${sim.x}px, ${sim.y}px, 0)`;
        containerRef.current.style.zIndex =
          isSelectedRef.current
            ? '10001'
            : sim.state === 'dragging'
              ? '9000'
              : String(Math.round(sim.y));
      }

      if (spriteWrapRef.current) {
        if (sim.state === 'dragging') {
          spriteWrapRef.current.style.transform = 'translateY(-28px)';
        } else if (
          sim.state === 'walking' ||
          sim.state === 'zoomies' ||
          sim.state === 'butterfly-chase' ||
          sim.state === 'party-gathering' ||
          sim.state === 'chasing-food' ||
          sim.state === 'going-to-drink'
        ) {
          const bobAmp =
            sim.state === 'zoomies' || sim.state === 'chasing-food'
              ? 12
              : sim.state === 'butterfly-chase'
                ? 11
                : 8;
          const bob = Math.abs(Math.sin(sim.walkPhase)) * bobAmp + sim.hopOffset;
          const waddle =
            Math.sin(sim.walkPhase) *
            (sim.state === 'zoomies' || sim.state === 'chasing-food' ? 6 : 3.8);
          spriteWrapRef.current.style.transform = `translateY(${-bob.toFixed(1)}px) rotate(${waddle.toFixed(2)}deg)`;
        } else {
          spriteWrapRef.current.style.transform = `translateY(${-sim.hopOffset.toFixed(1)}px) rotate(0deg)`;
        }
      }

      if (shadowRef.current) {
        if (sim.state === 'dragging') {
          shadowRef.current.style.transform = 'translateX(-50%) scale(0.72)';
          shadowRef.current.style.opacity = '0.45';
        } else {
          const lift =
            sim.state === 'walking' ||
            sim.state === 'zoomies' ||
            sim.state === 'butterfly-chase' ||
            sim.state === 'party-gathering' ||
            sim.state === 'chasing-food' ||
            sim.state === 'going-to-drink'
              ? Math.abs(Math.sin(sim.walkPhase))
              : sim.state === 'fishing'
                ? Math.min(1, sim.hopOffset / 28)
                : 0;
          const shadowScale = 1 - lift * 0.2;
          shadowRef.current.style.transform = `translateX(-50%) scale(${shadowScale.toFixed(2)})`;
          shadowRef.current.style.opacity = String(1 - lift * 0.3);
        }
      }

      if (now - lastMinimapSync > 250) {
        lastMinimapSync = now;
        onLivePosition(cat.id, sim.x, sim.y);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [cat.id, cat.personality, onLivePosition]);

  // React mildly when weather suddenly turns rainy
  useEffect(() => {
    if (weather === 'rainy' && Math.random() < 0.65) {
      simRef.current.hopOffset = 8;
      triggerBurst(['💧'], 'Brrr~ rain!');
    }
  }, [weather]);

  const applyObstacleReaction = (reaction: ObstacleReaction) => {
    const sim = simRef.current;
    if (reaction === 'bench-nap' || reaction === 'box-loaf') {
      sim.state = 'napping';
      sim.timer = 4.8;
      setActionState('napping');
    } else if (reaction === 'catnip-zoomies') {
      const dash = pickWalkableTarget(sim.x, sim.y);
      sim.tx = dash.x;
      sim.ty = dash.y;
      sim.state = 'zoomies';
      sim.timer = 3.2;
      setFacingLeft(sim.tx < sim.x);
      setActionState('zoomies');
    } else if (reaction === 'yarn-play') {
      sim.state = 'playing';
      sim.timer = 2.6;
      sim.hopOffset = 22;
      setActionState('playing');
    } else if (reaction === 'mushroom-boing') {
      sim.state = 'bouncing';
      sim.timer = 2.2;
      sim.hopOffset = 24;
      setActionState('bouncing');
    } else if (reaction === 'splash') {
      sim.state = 'splashing';
      sim.timer = 2.4;
      sim.hopOffset = 24;
      setActionState('splashing');
    } else if (reaction === 'flower-sniff') {
      sim.state = 'sniffing';
      sim.timer = 2.8;
      setActionState('sniffing');
    } else if (reaction === 'tree-scratch') {
      sim.state = 'scratching';
      sim.timer = 3.1;
      setActionState('scratching');
    } else if (reaction === 'bush-hide') {
      sim.state = 'hiding';
      sim.timer = 2.4;
      setActionState('hiding');
    } else if (reaction === 'lantern-warm') {
      sim.state = 'warming';
      sim.timer = 3.2;
      setActionState('warming');
    } else if (reaction === 'fish-catch') {
      sim.state = 'fishing';
      sim.timer = 2.1;
      sim.fishHomeY = sim.y;
      sim.hopOffset = 0;
      setActionState('fishing');
    } else {
      sim.state = 'meowing';
      sim.timer = 2.4;
      sim.hopOffset = 14;
      setActionState('meowing');
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);

    const sim = simRef.current;
    dragMetaRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startWorldX: sim.x,
      startWorldY: sim.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const meta = dragMetaRef.current;
    if (meta.pointerId !== e.pointerId) return;
    e.stopPropagation();

    const dx = e.clientX - meta.startClientX;
    const dy = e.clientY - meta.startClientY;

    if (!meta.moved && Math.hypot(dx, dy) > 6) {
      meta.moved = true;
      simRef.current.state = 'dragging';
      setIsDragging(true);
      setActionState('dragging');
      gardenAudio.playCatSfx('boing');
      setBubbleText('Wheee!');
    }

    if (meta.moved) {
      const nx = Math.max(90, Math.min(GARDEN_WIDTH - 90, meta.startWorldX + dx));
      const ny = Math.max(190, Math.min(GARDEN_HEIGHT - 90, meta.startWorldY + dy));
      simRef.current.x = nx;
      simRef.current.y = ny;
      setFacingLeft(dx < -4 ? true : dx > 4 ? false : facingLeft);
      onDragStatusChange(true, nx, ny);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const meta = dragMetaRef.current;
    if (meta.pointerId !== e.pointerId) return;
    e.stopPropagation();
    meta.pointerId = null;

    if (!meta.moved) {
      // Pure tap -> open naming / profile modal
      simRef.current.hopOffset = 16;
      gardenAudio.playCatSfx('meow');
      triggerBurst(['♥', '✨']);
      onTap(cat, { x: simRef.current.x, y: simRef.current.y });
      return;
    }

    setIsDragging(false);
    onDragStatusChange(false, simRef.current.x, simRef.current.y);

    const hit = findObstacleAt(simRef.current.x, simRef.current.y);
    if (hit) {
      simRef.current.x = hit.anchorX;
      simRef.current.y = hit.anchorY;
      gardenAudio.playCatSfx(hit.sound);
      triggerBurst(hit.particles, hit.bubble);
      applyObstacleReaction(hit.reaction);
    } else {
      const safe = clampGardenPosition(simRef.current.x, simRef.current.y);
      simRef.current.x = safe.x;
      simRef.current.y = safe.y;
      simRef.current.state = 'idle';
      simRef.current.timer = 1.4;
      simRef.current.hopOffset = 12;
      setBubbleText(null);
      setActionState('idle');
    }
    onPositionChange(cat.id, simRef.current.x, simRef.current.y);
  };

  const displayHeight = 92;
  const displayWidth = Math.max(54, Math.min(138, Math.round(displayHeight * cat.aspectRatio)));

  const imgAnimationByState: Partial<Record<CatActionState, string>> = {
    dragging: 'catDangle 0.45s ease-in-out infinite',
    napping: 'catNapBreathe 2.8s ease-in-out infinite',
    idle: 'catIdleBreathe 2.2s ease-in-out infinite',
    stretching: 'catStretch 2.2s ease-in-out infinite',
    grooming: 'catGroom 1.1s ease-in-out infinite',
    meowing: 'catMeowPop 1.2s ease-in-out infinite',
    playing: 'catPlaySpin 1.1s ease-in-out infinite',
    'butterfly-chase': 'catButterflyPounce 0.72s ease-in-out infinite',
    dancing: 'catPartyDance 0.62s ease-in-out infinite',
    fighting: 'catFightShake 0.38s ease-in-out infinite',
    sniffing: 'catSniff 0.8s ease-in-out infinite',
    scratching: 'catScratch 0.42s ease-in-out infinite',
    hiding: 'catHide 1.2s ease-in-out infinite',
    warming: 'catWarm 1.8s ease-in-out infinite',
    bouncing: 'catBoing 0.62s cubic-bezier(0.28, 0.84, 0.42, 1) infinite',
    splashing: 'catSplash 0.72s ease-in-out infinite',
    fishing: 'catFishDive 2.1s cubic-bezier(0.3, 0.7, 0.4, 1) 1 both',
    eating: 'catFishEat 0.58s ease-in-out infinite',
    drinking: 'catDrink 0.68s ease-in-out infinite',
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      role="button"
      tabIndex={0}
      aria-label={cat.name ? `${cat.name} the street cat` : 'Unnamed street cat, tap to name or drag'}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onTap(cat, { x: simRef.current.x, y: simRef.current.y });
        }
      }}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        zIndex: isSelected ? 10001 : Math.round(cat.y),
        cursor: isDragging ? 'grabbing' : 'grab',
        userSelect: 'none',
        touchAction: 'none',
        pointerEvents: isSelected ? 'none' : 'auto',
      }}
    >
      <div
        style={{
          position: 'relative',
          transform: 'translate(-50%, -92%)',
          animation: isNew ? 'spawnPop 0.65s cubic-bezier(0.2, 0.9, 0.3, 1.15)' : undefined,
        }}
      >
        {/* Emoji / Heart particle burst */}
        {particleBurst &&
          particleBurst.items.map((item, idx) => (
            <div
              key={`${particleBurst.id}-${idx}`}
              style={{
                position: 'absolute',
                left: `${35 + idx * 18}%`,
                top: -18 - (idx % 2) * 10,
                pointerEvents: 'none',
                animation:
                  actionState === 'fighting'
                    ? `fightPop 0.9s ease-out ${idx * 0.06}s both`
                    : 'floatHeart 1.15s ease-out forwards',
                fontSize: actionState === 'fighting' ? 23 : 18,
                textShadow: '0 2px 4px rgba(255,255,255,0.9)',
              }}
            >
              {item}
            </div>
          ))}

        {/* Action speech bubble */}
        {bubbleText && (
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: cat.name ? -34 : -56,
              transform: 'translateX(-50%)',
              background: '#fffaf0',
              border: '1.5px solid #c79b6b',
              borderRadius: 999,
              padding: '3px 10px',
              whiteSpace: 'nowrap',
              fontSize: 11.5,
              fontWeight: 800,
              color: '#3e2817',
              boxShadow: '0 4px 10px rgba(0,0,0,0.16)',
              pointerEvents: 'none',
              animation: 'bubblePop 2.2s ease forwards',
            }}
          >
            {bubbleText}
          </div>
        )}

        {/* Sleepy Zzz when napping */}
        {actionState === 'napping' && (
          <div
            style={{
              position: 'absolute',
              right: -4,
              top: -8,
              pointerEvents: 'none',
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
              fontSize: 13,
              color: '#3e2817',
              textShadow: '0 1px 4px rgba(255,255,255,0.9)',
              animation: 'floatZzz 2.2s ease-in-out infinite',
            }}
          >
            Zzz
          </div>
        )}

        {/* Name badge or Tap to Name cue */}
        {cat.name ? (
          <div
            style={{
              position: 'absolute',
              left: '50%',
              bottom: -24,
              transform: 'translateX(-50%)',
              background: 'rgba(255, 250, 240, 0.95)',
              border: '1.5px solid #c79b6b',
              borderRadius: 999,
              padding: '2px 9px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              whiteSpace: 'nowrap',
              fontSize: 12,
              fontWeight: 800,
              color: '#3e2817',
              boxShadow: '0 3px 8px rgba(0,0,0,0.16)',
            }}
          >
            <Lock size={10} color="#9a6c3e" />
            <span>{cat.name}</span>
          </div>
        ) : (
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: -28,
              transform: 'translateX(-50%)',
              background: '#fef3c7',
              border: '1.5px solid #f59e0b',
              borderRadius: 999,
              padding: '2px 9px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              whiteSpace: 'nowrap',
              fontSize: 11.5,
              fontWeight: 800,
              color: '#92400e',
              boxShadow: '0 3px 8px rgba(0,0,0,0.14)',
              animation: 'badgePulse 1.8s ease-in-out infinite',
            }}
          >
            <Sparkles size={11} />
            <span>Tap to name</span>
          </div>
        )}

        {/* Ground shadow */}
        <div
          ref={shadowRef}
          style={{
            position: 'absolute',
            left: '50%',
            bottom: -4,
            transform: 'translateX(-50%)',
            width: Math.max(46, displayWidth * 0.72),
            height: 14,
            borderRadius: '50%',
            background: 'rgba(23, 52, 18, 0.28)',
            filter: 'blur(1px)',
          }}
        />

        {/* Animated cutout cat sprite */}
        <div
          ref={spriteWrapRef}
          style={{
            width: displayWidth,
            height: displayHeight,
            position: 'relative',
            transformOrigin: '50% 90%',
          }}
        >
          <img
            src={cat.imageUrl}
            alt={cat.name ?? 'Unnamed street cat'}
            draggable={false}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              transform: facingLeft ? 'scaleX(-1)' : 'scaleX(1)',
              transition: 'transform 0.22s ease',
              animation: imgAnimationByState[actionState],
              filter: isDragging
                ? 'drop-shadow(0 12px 14px rgba(0,0,0,0.34))'
                : 'drop-shadow(0 3px 5px rgba(0,0,0,0.2))',
            }}
          />
          {actionState === 'fishing' && (
            <svg
              aria-hidden="true"
              width="42"
              height="30"
              viewBox="0 0 42 30"
              style={{
                position: 'absolute',
                left: '58%',
                top: '68%',
                overflow: 'visible',
                filter: 'drop-shadow(0 3px 4px rgba(0,0,0,0.28))',
                animation: 'fishLeapsToCat 1.05s cubic-bezier(0.24, 0.74, 0.4, 1) 0.5s both',
                pointerEvents: 'none',
              }}
            >
              <path d="M11 15 1 7v16z" fill="#fb923c" stroke="#9a3412" strokeWidth="1.5" />
              <ellipse cx="22" cy="15" rx="14" ry="10" fill="#f97316" stroke="#9a3412" strokeWidth="1.5" />
              <path d="M18 7q5-7 11 0M18 23q5 7 11 0" fill="#fdba74" stroke="#9a3412" strokeWidth="1.2" />
              <path d="M14 13q7-5 15 0M14 18q7 5 15 0" fill="none" stroke="#ffedd5" strokeWidth="1.4" />
              <circle cx="31" cy="12" r="1.8" fill="#fff" />
              <circle cx="31.5" cy="12" r="0.9" fill="#292524" />
            </svg>
          )}
        </div>
      </div>
    </div>
  );
};
