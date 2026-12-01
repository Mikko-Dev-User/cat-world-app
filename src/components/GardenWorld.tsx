import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CloudFog,
  CloudRain,
  CloudSnow,
  Compass,
  Lock,
  Moon,
  PartyPopper,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Upload,
  Utensils,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import {
  AmbienceKind,
  CatRecord,
  clampGardenPosition,
  FoodDrop,
  GARDEN_HEIGHT,
  GARDEN_SEA_LINE,
  GARDEN_WIDTH,
  isPointInPond,
  POND_BOUNDS,
  TimeOfDay,
  WeatherKind,
} from '../../shared/types';
import { gardenAudio } from '../utils/ambienceAudio';
import { loadImageFileToCanvas } from '../utils/cutout';
import { findObstacleAt, GARDEN_PROPS } from '../utils/gardenObstacles';
import { GardenAtmosphere } from './GardenAtmosphere';
import { GardenBackdrop, GardenPropItem } from './GardenScenery';
import { CatFightEncounter, RoamingCat } from './RoamingCat';

interface GardenWorldProps {
  cats: CatRecord[];
  paused?: boolean;
  selectedCatId: string | null;
  newlyPlacedId: string | null;
  petBurstMap: Record<string, number>;
  onOpenCamera: () => void;
  onUploadPhoto: (canvas: HTMLCanvasElement) => void;
  onUploadError?: (msg: string) => void;
  onSelectCat: (cat: CatRecord, screenPosition: { x: number; y: number }) => void;
  onMoveCat: (catId: string, x: number, y: number) => void;
  viewportCenterRef: React.MutableRefObject<{ x: number; y: number }>;
}

const MINIMAP_W = 168;
const MINIMAP_H = Math.round((GARDEN_HEIGHT / GARDEN_WIDTH) * MINIMAP_W);

const TIMES: TimeOfDay[] = ['morning', 'afternoon', 'sunset', 'night'];
const WEATHERS: WeatherKind[] = ['sunny', 'breezy', 'rainy', 'snowy', 'foggy'];
const AMBIENCES: AmbienceKind[] = ['calm', 'fog', 'wind', 'sunbeams'];

function pickDifferent<T>(options: T[], current: T): T {
  const alternatives = options.filter((option) => option !== current);
  return alternatives[Math.floor(Math.random() * alternatives.length)];
}

const TIME_META: Record<TimeOfDay, { label: string; icon: React.ReactNode }> = {
  morning: { label: 'Morning', icon: <Sunrise size={14} color="#d97706" /> },
  afternoon: { label: 'Afternoon', icon: <Sun size={14} color="#f59e0b" /> },
  sunset: { label: 'Sunset', icon: <Sunset size={14} color="#ea580c" /> },
  night: { label: 'Night', icon: <Moon size={14} color="#6366f1" /> },
};

const WEATHER_META: Record<WeatherKind, { label: string; icon: React.ReactNode }> = {
  sunny: { label: 'Clear', icon: <Sun size={14} color="#f59e0b" /> },
  breezy: { label: 'Breezy', icon: <Wind size={14} color="#16a34a" /> },
  rainy: { label: 'Rainy', icon: <CloudRain size={14} color="#0284c7" /> },
  snowy: { label: 'Snowy', icon: <CloudSnow size={14} color="#38bdf8" /> },
  foggy: { label: 'Foggy', icon: <CloudFog size={14} color="#64748b" /> },
};

const AMBIENCE_LABEL: Record<AmbienceKind, string> = {
  calm: 'Calm',
  fog: 'Mist',
  wind: 'Wind Gusts',
  sunbeams: 'Sunbeams',
};

export const GardenWorld: React.FC<GardenWorldProps> = ({
  cats,
  paused = false,
  selectedCatId,
  newlyPlacedId,
  petBurstMap,
  onOpenCamera,
  onUploadPhoto,
  onUploadError,
  onSelectCat,
  onMoveCat,
  viewportCenterRef,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const livePosRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const activeFightRef = useRef<{ key: string; nonce: number } | null>(null);
  const foughtPairsRef = useRef(new Set<string>());
  const fightNonceRef = useRef(0);
  const fightTimerRef = useRef<number | null>(null);
  const isDraggingCatRef = useRef(false);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    scrollLeft: 0,
    scrollTop: 0,
    moved: false,
  });

  const [isDraggingGarden, setIsDraggingGarden] = useState(false);
  const [isDraggingCat, setIsDraggingCat] = useState(false);
  const [hoveredObstacleId, setHoveredObstacleId] = useState<string | null>(null);

  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(
    () => TIMES[Math.floor(Math.random() * TIMES.length)]
  );
  const [weather, setWeather] = useState<WeatherKind>(
    () => WEATHERS[Math.floor(Math.random() * WEATHERS.length)]
  );
  const [ambience, setAmbience] = useState<AmbienceKind>(
    () => AMBIENCES[Math.floor(Math.random() * AMBIENCES.length)]
  );
  const [ambienceOn, setAmbienceOn] = useState(false);
  const [partyActive, setPartyActive] = useState(false);
  const [fightEncounter, setFightEncounter] = useState<CatFightEncounter | null>(null);
  const [foodDrops, setFoodDrops] = useState<FoodDrop[]>([]);
  const [feedingRound, setFeedingRound] = useState(0);
  const foodDropsRef = useRef<FoodDrop[]>([]);
  const partyActiveRef = useRef(partyActive);
  partyActiveRef.current = partyActive;

  const [viewBox, setViewBox] = useState({ left: 800, top: 450, width: 1200, height: 700 });
  const [minimapCats, setMinimapCats] = useState<
    Array<{ id: string; x: number; y: number; named: boolean }>
  >([]);

  // Sync audio ambience with time, weather, & garden ambience
  useEffect(() => {
    gardenAudio.setAtmosphere(timeOfDay, weather, ambience);
  }, [timeOfDay, weather, ambience]);

  useEffect(() => {
    return () => {
      gardenAudio.setPartyMode(false);
      gardenAudio.setEnabled(false);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (fightTimerRef.current !== null) {
        window.clearTimeout(fightTimerRef.current);
      }
    };
  }, []);

  // Automatically & randomly shift weather, time of day, and garden ambience (no manual control)
  useEffect(() => {
    const timeWeatherTimer = window.setInterval(() => {
      setTimeOfDay((prev) => pickDifferent(TIMES, prev));
      setWeather((prev) => pickDifferent(WEATHERS, prev));
    }, 45000);
    const ambienceTimer = window.setInterval(() => {
      setAmbience((prev) => pickDifferent(AMBIENCES, prev));
    }, 28000);
    return () => {
      window.clearInterval(timeWeatherTimer);
      window.clearInterval(ambienceTimer);
    };
  }, []);

  const toggleAmbience = () => {
    setAmbienceOn((prev) => {
      const next = !prev;
      gardenAudio.setEnabled(next);
      return next;
    });
  };

  const toggleCatParty = () => {
    const next = !partyActive;
    setPartyActive(next);
    gardenAudio.setPartyMode(next);
    if (next) gardenAudio.playCatSfx('party');
  };

  const handleFeedingTime = () => {
    const emojis = ['🐟', '🍗', '🍤', '🍪', '🥫'];
    const count = Math.max(8, cats.length * 3);
    const center = viewportCenterRef.current;
    const now = performance.now();

    const spawned: FoodDrop[] = Array.from({ length: count }, (_, idx) => {
      const rawX = center.x + (Math.random() - 0.5) * 820;
      const rawY = Math.min(GARDEN_SEA_LINE - 70, center.y + (Math.random() - 0.5) * 520);
      let safe = clampGardenPosition(rawX, rawY);
      if (isPointInPond(safe.x, safe.y, 58)) {
        const angle = Math.atan2(safe.y - POND_BOUNDS.cy, safe.x - POND_BOUNDS.cx);
        safe = {
          x: Math.round(POND_BOUNDS.cx + Math.cos(angle) * (POND_BOUNDS.rx + 74)),
          y: Math.round(POND_BOUNDS.cy + Math.sin(angle) * (POND_BOUNDS.ry + 74)),
        };
      }
      return {
        id: `food-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        x: safe.x,
        y: Math.min(GARDEN_SEA_LINE - 65, safe.y),
        emoji: emojis[idx % emojis.length],
        spawnedAt: now + 320 + Math.min(260, idx * 25),
      };
    });

    foodDropsRef.current = [...foodDropsRef.current, ...spawned];
    setFoodDrops(foodDropsRef.current);
    setFeedingRound((r) => r + 1);
    gardenAudio.playCatSfx('meow');

    if (cats.length === 0) {
      window.setTimeout(() => {
        const ids = new Set(spawned.map((d) => d.id));
        const next = foodDropsRef.current.filter((d) => !ids.has(d.id));
        foodDropsRef.current = next;
        setFoodDrops(next);
      }, 4500);
    }
  };

  const handleCatchFood = useCallback((dropId: string) => {
    const next = foodDropsRef.current.filter((d) => d.id !== dropId);
    foodDropsRef.current = next;
    setFoodDrops(next);
  }, []);

  const syncViewportMetrics = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const left = el.scrollLeft;
    const top = el.scrollTop;
    const width = el.clientWidth;
    const height = el.clientHeight;
    viewportCenterRef.current = {
      x: Math.round(left + width / 2),
      y: Math.round(top + height / 2),
    };
    setViewBox({ left, top, width, height });
  }, [viewportCenterRef]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollLeft = Math.max(0, Math.round(GARDEN_WIDTH * 0.42 - el.clientWidth / 2));
    el.scrollTop = Math.max(0, Math.round(GARDEN_HEIGHT * 0.48 - el.clientHeight / 2));
    syncViewportMetrics();

    const onResize = () => syncViewportMetrics();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [syncViewportMetrics]);

  useEffect(() => {
    const activeIds = new Set(cats.map((c) => c.id));
    for (const id of livePosRef.current.keys()) {
      if (!activeIds.has(id)) {
        livePosRef.current.delete(id);
      }
    }

    const updateDots = () => {
      setMinimapCats(
        cats.map((c) => {
          const live = livePosRef.current.get(c.id);
          return {
            id: c.id,
            x: live ? live.x : c.x,
            y: live ? live.y : c.y,
            named: c.name !== null,
          };
        })
      );
    };
    updateDots();
    const timer = setInterval(updateDots, 320);
    return () => clearInterval(timer);
  }, [cats]);

  const handleLivePosition = useCallback((id: string, x: number, y: number) => {
    const position = { x, y };
    livePosRef.current.set(id, position);

    for (const pairKey of foughtPairsRef.current) {
      const [firstId, secondId] = pairKey.split('|');
      const first = livePosRef.current.get(firstId);
      const second = livePosRef.current.get(secondId);
      if (!first || !second || Math.hypot(first.x - second.x, first.y - second.y) > 190) {
        foughtPairsRef.current.delete(pairKey);
      }
    }

    if (partyActiveRef.current || isDraggingCatRef.current || activeFightRef.current) return;

    for (const [otherId, otherPosition] of livePosRef.current) {
      if (otherId === id || Math.hypot(x - otherPosition.x, y - otherPosition.y) > 110) continue;

      const key = [id, otherId].sort().join('|');
      if (foughtPairsRef.current.has(key)) continue;
      foughtPairsRef.current.add(key);

      const encounter: CatFightEncounter = {
        participants: [
          { id, ...position },
          { id: otherId, ...otherPosition },
        ],
        nonce: ++fightNonceRef.current,
      };
      activeFightRef.current = { key, nonce: encounter.nonce };
      setFightEncounter(encounter);
      fightTimerRef.current = window.setTimeout(() => {
        if (activeFightRef.current?.nonce === encounter.nonce) {
          activeFightRef.current = null;
          setFightEncounter(null);
        }
      }, 3000);
      return;
    }
  }, []);

  const handleCatDragStatus = useCallback((dragging: boolean, x: number, y: number) => {
    isDraggingCatRef.current = dragging;
    setIsDraggingCat(dragging);
    if (!dragging) {
      setHoveredObstacleId(null);
      return;
    }
    const hit = findObstacleAt(x, y);
    setHoveredObstacleId(hit?.id ?? null);
  }, []);

  const handleSelectCat = useCallback(
    (cat: CatRecord, position: { x: number; y: number }) => {
      const el = scrollRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      onSelectCat(cat, {
        x: rect.left + position.x - el.scrollLeft,
        y: rect.top + position.y - el.scrollTop,
      });
    },
    [onSelectCat]
  );

  const scrollToWorldPoint = (wx: number, wy: number) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({
      left: Math.max(0, Math.min(GARDEN_WIDTH - el.clientWidth, wx - el.clientWidth / 2)),
      top: Math.max(0, Math.min(GARDEN_HEIGHT - el.clientHeight, wy - el.clientHeight / 2)),
      behavior: 'smooth',
    });
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || isDraggingCat) return;
    const el = scrollRef.current;
    if (!el) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: el.scrollLeft,
      scrollTop: el.scrollTop,
      moved: false,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    const el = scrollRef.current;
    if (!drag.active || !el || isDraggingCat) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 5) {
      drag.moved = true;
      setIsDraggingGarden(true);
    }
    if (drag.moved) {
      el.scrollLeft = drag.scrollLeft - dx;
      el.scrollTop = drag.scrollTop - dy;
    }
  };

  const endDrag = () => {
    dragStateRef.current.active = false;
    setIsDraggingGarden(false);
  };

  const handleMinimapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    scrollToWorldPoint(rx * GARDEN_WIDTH, ry * GARDEN_HEIGHT);
  };

  const handleDirectUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const canvas = await loadImageFileToCanvas(file);
      onUploadPhoto(canvas);
    } catch (err) {
      onUploadError?.(err instanceof Error ? err.message : 'Could not load that image file.');
    }
  };

  const namedCount = cats.filter((c) => c.name !== null).length;

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      {/* Scrollable Garden Viewport */}
      <div
        ref={scrollRef}
        className="garden-scroll"
        onScroll={syncViewportMetrics}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={endDrag}
        onMouseLeave={endDrag}
        style={{
          width: '100%',
          height: '100%',
          overflow: 'auto',
          cursor: isDraggingGarden ? 'grabbing' : 'grab',
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'relative',
            width: GARDEN_WIDTH,
            height: GARDEN_HEIGHT,
          }}
        >
          <GardenBackdrop
            timeOfDay={timeOfDay}
            weather={weather}
            isDraggingCat={isDraggingCat}
            hoveredObstacleId={hoveredObstacleId}
          />

          {/* Depth-sorted garden trees, benches, toys, flowers, bushes */}
          {GARDEN_PROPS.map((prop) => (
            <GardenPropItem
              key={prop.id}
              prop={prop}
              timeOfDay={timeOfDay}
              isDraggingCat={isDraggingCat}
              isHighlighted={hoveredObstacleId === prop.id}
              isPartyActive={partyActive}
            />
          ))}

          {/* Raining cat food treats */}
          {foodDrops.map((drop) => (
            <div
              key={drop.id}
              style={{
                position: 'absolute',
                left: drop.x,
                top: drop.y,
                zIndex: Math.round(drop.y),
                pointerEvents: 'none',
                transform: 'translate(-50%, -50%)',
                animation: 'foodRainFall 0.85s cubic-bezier(0.22, 0.88, 0.35, 1) both',
              }}
            >
              <div
                style={{
                  fontSize: 26,
                  filter: 'drop-shadow(0 4px 5px rgba(0,0,0,0.22))',
                }}
              >
                {drop.emoji}
              </div>
              <div
                style={{
                  width: 22,
                  height: 7,
                  borderRadius: '50%',
                  background: 'rgba(20, 48, 16, 0.25)',
                  margin: '-4px auto 0',
                }}
              />
            </div>
          ))}

          {/* Roaming cut-out cats */}
          {cats.map((cat) => (
            <RoamingCat
              key={cat.id}
              cat={cat}
              weather={weather}
              paused={paused}
              isSelected={cat.id === selectedCatId}
              partyActive={partyActive}
              fightEncounter={fightEncounter}
              foodDropsRef={foodDropsRef}
              feedingRound={feedingRound}
              onCatchFood={handleCatchFood}
              isNew={cat.id === newlyPlacedId}
              petBurstNonce={petBurstMap[cat.id] ?? 0}
              onLivePosition={handleLivePosition}
              onDragStatusChange={handleCatDragStatus}
              onPositionChange={onMoveCat}
              onTap={handleSelectCat}
            />
          ))}
        </div>
      </div>

      {/* Weather, Time of Day & Ambience Atmosphere Layer (paused while camera/cutout modal is open for smooth video FPS) */}
      {!paused && (
        <GardenAtmosphere
          timeOfDay={timeOfDay}
          weather={weather}
          ambience={ambience}
          partyActive={partyActive}
        />
      )}

      {/* Top Responsive Garden HUD (Header, Cat Chips, Atmosphere & Actions) */}
      <div className="garden-top-hud">
        <div className="garden-top-left">
          <div
            className="garden-header-pill"
            style={{
              pointerEvents: 'auto',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 16px',
              borderRadius: 20,
              background: 'rgba(255, 250, 240, 0.92)',
              backdropFilter: 'blur(8px)',
              border: '2px solid #d9c3a3',
              boxShadow: '0 8px 24px rgba(34, 48, 22, 0.16)',
              width: 'fit-content',
              maxWidth: '100%',
            }}
          >
            <span style={{ fontSize: 22 }} aria-hidden="true">
              🌿
            </span>
            <div style={{ minWidth: 0 }}>
              <h1
                style={{
                  margin: 0,
                  fontFamily: 'var(--font-display)',
                  fontSize: 19,
                  lineHeight: 1.1,
                  color: '#3e2817',
                }}
              >
                Whisker Meadow
              </h1>
              <div
                className="garden-header-subtitle"
                style={{ fontSize: 12, fontWeight: 700, color: '#6b4c32' }}
              >
                {cats.length === 0
                  ? 'Scroll or drag to explore the garden'
                  : `${cats.length} ${cats.length === 1 ? 'cat' : 'cats'} roaming · ${namedCount} named · Drag cats onto toys or shore!`}
              </div>
            </div>
          </div>

          {/* Quick-find cat chips */}
          {cats.length > 0 && (
            <div className="garden-cat-chips">
              {cats.map((cat) => {
                const live = livePosRef.current.get(cat.id) ?? { x: cat.x, y: cat.y };
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => scrollToWorldPoint(live.x, live.y)}
                    title={
                      cat.spottedLocation
                        ? `Spotted at: ${cat.spottedLocation}`
                        : 'Jump to this cat in the garden'
                    }
                    style={{
                      padding: '4px 10px 4px 6px',
                      borderRadius: 999,
                      border: cat.name ? '1.5px solid #c79b6b' : '1.5px solid #f59e0b',
                      background: 'rgba(255, 250, 240, 0.92)',
                      color: '#3e2817',
                      fontSize: 12,
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      boxShadow: '0 3px 10px rgba(0,0,0,0.1)',
                    }}
                  >
                    <img
                      src={cat.imageUrl}
                      alt=""
                      style={{ width: 20, height: 20, objectFit: 'contain' }}
                    />
                    {cat.name ? (
                      <>
                        <span>{cat.name}</span>
                        <Lock size={10} color="#9a6c3e" />
                      </>
                    ) : (
                      <span style={{ color: '#b45309' }}>Unnamed</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="garden-top-right">
          <div
            aria-label={`Garden atmosphere: ${TIME_META[timeOfDay].label}, ${WEATHER_META[weather].label}, ${AMBIENCE_LABEL[ambience]}`}
            style={{
              pointerEvents: 'auto',
              padding: '7px 12px',
              borderRadius: 999,
              border: '2px solid #d9c3a3',
              background: 'rgba(255, 250, 240, 0.92)',
              backdropFilter: 'blur(8px)',
              color: '#3e2817',
              fontSize: 12,
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              boxShadow: '0 6px 18px rgba(0,0,0,0.14)',
              userSelect: 'none',
            }}
          >
            {TIME_META[timeOfDay].icon}
            <span>{TIME_META[timeOfDay].label}</span>
            <span style={{ opacity: 0.4 }}>·</span>
            {WEATHER_META[weather].icon}
            <span>{WEATHER_META[weather].label}</span>
            <span style={{ opacity: 0.4 }}>·</span>
            <span style={{ color: '#6b4c32' }}>{AMBIENCE_LABEL[ambience]}</span>
          </div>

          <div className="garden-controls-row">
            <button
              type="button"
              onClick={toggleAmbience}
              aria-pressed={ambienceOn}
              title="Toggle garden ambience and cat action sound effects"
              style={{
                padding: '7px 12px',
                borderRadius: 999,
                border: ambienceOn ? '2px solid #3f7d44' : '2px solid #d9c3a3',
                background: ambienceOn ? '#e3f4df' : 'rgba(255, 250, 240, 0.92)',
                color: ambienceOn ? '#234f27' : '#5a3e28',
                fontSize: 12,
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                boxShadow: '0 6px 16px rgba(0,0,0,0.12)',
              }}
            >
              {ambienceOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
              <span>{ambienceOn ? 'Sound On' : 'Sound Off'}</span>
            </button>

            <button
              type="button"
              onClick={toggleCatParty}
              aria-pressed={partyActive}
              style={{
                padding: '7px 12px',
                borderRadius: 999,
                border: partyActive ? '2px solid #a855f7' : '2px solid #d9c3a3',
                background: partyActive
                  ? 'linear-gradient(135deg, #f0abfc, #c084fc)'
                  : 'rgba(255, 250, 240, 0.92)',
                color: partyActive ? '#581c87' : '#5a3e28',
                fontSize: 12,
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                boxShadow: '0 6px 16px rgba(0,0,0,0.12)',
              }}
            >
              <PartyPopper size={14} />
              <span>{partyActive ? 'End Cat Party' : 'Start Cat Party'}</span>
            </button>

            <button
              type="button"
              onClick={handleFeedingTime}
              style={{
                padding: '7px 12px',
                borderRadius: 999,
                border: '2px solid #f59e0b',
                background: 'linear-gradient(135deg, #fde68a, #fbbf24)',
                color: '#451a03',
                fontSize: 12,
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                boxShadow: '0 6px 16px rgba(217, 119, 6, 0.24)',
              }}
            >
              <Utensils size={14} />
              <span>Feeding Time</span>
            </button>
          </div>
        </div>
      </div>

      {/* Empty garden welcoming card */}
      {cats.length === 0 && (
        <div
          style={{
            position: 'fixed',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -62%)',
            zIndex: 350,
            pointerEvents: 'none',
            maxWidth: 370,
            width: 'calc(100vw - 40px)',
            background: 'rgba(255, 250, 240, 0.92)',
            backdropFilter: 'blur(8px)',
            border: '2px solid #d9c3a3',
            borderRadius: 24,
            padding: '18px 20px',
            textAlign: 'center',
            boxShadow: '0 14px 36px rgba(24, 48, 16, 0.18)',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontFamily: 'var(--font-display)',
              fontSize: 18,
              color: '#3e2817',
              marginBottom: 6,
            }}
          >
            <Sparkles size={18} color="#f59e0b" />
            Spot a Street Cat!
          </div>
          <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.45, color: '#5a3e28' }}>
            Snap a live photo or upload a cat picture below, cut it out, add where you spotted it,
            and drag your cat onto boxes, yarn, benches, the pond, or the sea to catch fish!
          </p>
        </div>
      )}

      {/* Bottom-Center Primary Camera & Upload CTAs */}
      <div className="garden-action-bar">
        <button
          type="button"
          className="garden-cta-btn"
          onClick={onOpenCamera}
          style={{
            background: 'linear-gradient(135deg, #f59e0b, #ea580c)',
            boxShadow: '0 12px 28px rgba(180, 83, 9, 0.38)',
          }}
        >
          <Camera size={20} />
          Picture a Cat
        </button>

        <button
          type="button"
          className="garden-cta-btn"
          onClick={() => uploadInputRef.current?.click()}
          style={{
            background: 'linear-gradient(135deg, #439a4b, #2f7536)',
            boxShadow: '0 12px 26px rgba(47, 117, 54, 0.34)',
          }}
        >
          <Upload size={18} />
          Upload Photo
        </button>

        <input
          ref={uploadInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => void handleDirectUpload(e)}
          style={{ display: 'none' }}
        />
      </div>

      {/* Bottom-Right Interactive Garden Minimap */}
      <div className="garden-minimap">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 10.5,
            fontWeight: 800,
            color: '#6b4c32',
            marginBottom: 4,
            paddingInline: 2,
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Compass size={11} />
            Garden Map
          </span>
          <span>Tap to pan</span>
        </div>

        <div
          onClick={handleMinimapClick}
          title="Click anywhere on the map to scroll the garden"
          style={{
            position: 'relative',
            width: MINIMAP_W,
            height: MINIMAP_H,
            borderRadius: 10,
            overflow: 'hidden',
            background: 'linear-gradient(180deg, #bbf7d0 0%, #7ad15c 24%, #65b74a 100%)',
            border: '1px solid #96c47e',
            cursor: 'pointer',
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: (POND_BOUNDS.cx / GARDEN_WIDTH) * MINIMAP_W,
              top: (POND_BOUNDS.cy / GARDEN_HEIGHT) * MINIMAP_H,
              width: ((POND_BOUNDS.rx * 2) / GARDEN_WIDTH) * MINIMAP_W,
              height: ((POND_BOUNDS.ry * 2) / GARDEN_HEIGHT) * MINIMAP_H,
              transform: 'translate(-50%, -50%)',
              borderRadius: '50%',
              background: '#38bdf8',
              opacity: 0.85,
            }}
          />

          {minimapCats.map((c) => (
            <div
              key={c.id}
              style={{
                position: 'absolute',
                left: (c.x / GARDEN_WIDTH) * MINIMAP_W,
                top: (c.y / GARDEN_HEIGHT) * MINIMAP_H,
                width: 7,
                height: 7,
                transform: 'translate(-50%, -50%)',
                borderRadius: '50%',
                background: c.named ? '#e11d48' : '#f59e0b',
                border: '1.5px solid #fff',
                boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
              }}
            />
          ))}

          <div
            style={{
              position: 'absolute',
              left: (viewBox.left / GARDEN_WIDTH) * MINIMAP_W,
              top: (viewBox.top / GARDEN_HEIGHT) * MINIMAP_H,
              width: Math.max(18, (viewBox.width / GARDEN_WIDTH) * MINIMAP_W),
              height: Math.max(12, (viewBox.height / GARDEN_HEIGHT) * MINIMAP_H),
              border: '2px solid #3e2817',
              background: 'rgba(255, 255, 255, 0.22)',
              borderRadius: 4,
              pointerEvents: 'none',
            }}
          />
        </div>
      </div>
    </div>
  );
};
