import React from 'react';
import {
  GARDEN_HEIGHT,
  GARDEN_SEA_LINE,
  GARDEN_WIDTH,
  POND_BOUNDS,
  TimeOfDay,
  WeatherKind,
} from '../../shared/types';
import { GardenProp, GARDEN_BUTTERFLY_SPOTS } from '../utils/gardenObstacles';

interface GardenBackdropProps {
  timeOfDay: TimeOfDay;
  weather: WeatherKind;
  isDraggingCat: boolean;
  hoveredObstacleId: string | null;
}

const BUTTERFLIES = GARDEN_BUTTERFLY_SPOTS.map((spot, index) => ({
  ...spot,
  id: `bf${index + 1}`,
  color: ['#fbbf24', '#f472b6', '#60a5fa', '#fb923c'][index],
  delay: `${[0, 1.8, 0.9, 2.7][index]}s`,
}));

const STARS = Array.from({ length: 48 }, (_, i) => ({
  x: ((i * 211) % (GARDEN_WIDTH - 80)) + 40,
  y: ((i * 67) % 130) + 14,
  r: (i % 3) + 1.2,
}));

export const GardenBackdrop: React.FC<GardenBackdropProps> = ({
  timeOfDay,
  weather,
  isDraggingCat,
  hoveredObstacleId,
}) => {
  const skyByTime: Record<TimeOfDay, string> = {
    morning: 'linear-gradient(180deg, #fde68a 0%, #dbeafe 65%, rgba(167,226,125,0) 100%)',
    afternoon: 'linear-gradient(180deg, #bae6fd 0%, #dcfce7 88%, rgba(167,226,125,0) 100%)',
    sunset: 'linear-gradient(180deg, #fb7185 0%, #fdba74 62%, rgba(167,226,125,0) 100%)',
    night: 'linear-gradient(180deg, #0f172a 0%, #1e293b 72%, rgba(109,185,83,0) 100%)',
  };

  const lawnGradient =
    weather === 'snowy'
      ? 'radial-gradient(circle at 30% 25%, #d9f99d 0%, #bbf7d0 48%, #a7f3d0 100%)'
      : 'radial-gradient(circle at 30% 25%, #a7e27d 0%, #86ce64 48%, #6db953 100%)';

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        width: GARDEN_WIDTH,
        height: GARDEN_HEIGHT,
        pointerEvents: 'none',
        overflow: 'hidden',
        background: lawnGradient,
        transition: 'background 1.5s ease',
      }}
    >
      {/* Sky & horizon band */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 195,
          background: skyByTime[timeOfDay],
          transition: 'background 1.5s ease',
        }}
      />

      {/* Twinkling stars & moon at night */}
      {timeOfDay === 'night' && (
        <svg
          width={GARDEN_WIDTH}
          height={180}
          style={{ position: 'absolute', top: 0, left: 0 }}
        >
          {STARS.map((s, idx) => (
            <circle key={idx} cx={s.x} cy={s.y} r={s.r} fill="#fef9c3" opacity="0.85" />
          ))}
          <circle cx="2720" cy="68" r="28" fill="#fef08a" />
          <circle cx="2732" cy="60" r="24" fill="#0f172a" />
        </svg>
      )}

      {/* Drifting clouds */}
      {[120, 920, 1780, 2560].map((left, idx) => (
        <div
          key={left}
          style={{
            position: 'absolute',
            top: 24 + (idx % 2) * 28,
            left,
            opacity: timeOfDay === 'night' ? 0.25 : 0.78,
            animation: `floatCloud ${95 + idx * 18}s linear infinite`,
          }}
        >
          <svg width="170" height="64" viewBox="0 0 170 64" fill="none">
            <ellipse cx="62" cy="40" rx="46" ry="18" fill="#ffffff" />
            <ellipse cx="98" cy="34" rx="38" ry="22" fill="#ffffff" />
            <ellipse cx="128" cy="43" rx="28" ry="14" fill="#ffffff" />
          </svg>
        </div>
      ))}

      {/* Rolling hills, fence, cobblestone path, pond, daisies */}
      <svg
        width={GARDEN_WIDTH}
        height={GARDEN_HEIGHT}
        viewBox={`0 0 ${GARDEN_WIDTH} ${GARDEN_HEIGHT}`}
        style={{ position: 'absolute', inset: 0 }}
      >
        <defs>
          <linearGradient id="gardenSeaGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#0284c7" />
          </linearGradient>
          <radialGradient id="pondWaterGrad" cx="42%" cy="38%" r="65%">
            <stop offset="0%" stopColor="#7dd3fc" />
            <stop offset="62%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#0284c7" />
          </radialGradient>
        </defs>

        {/* Soft distant rolling meadow hills behind the fence */}
        <path
          d="M0,190 Q420,120 860,185 T1760,170 T2640,185 T3200,165 L3200,260 L0,260 Z"
          fill="#74c358"
          opacity="0.55"
        />
        <path
          d="M0,260 Q580,190 1160,260 T2320,240 T3200,255 L3200,1800 L0,1800 Z"
          fill={weather === 'snowy' ? '#dcfce7' : '#94d86f'}
          opacity="0.72"
        />
        <ellipse cx="760" cy="860" rx="520" ry="260" fill="#b4eb8c" opacity="0.46" />
        <ellipse cx="2040" cy="700" rx="560" ry="240" fill="#b4eb8c" opacity="0.42" />
        <ellipse cx="1620" cy="650" rx="280" ry="150" fill="#c2f19d" opacity="0.44" />
        <ellipse cx="1360" cy="1420" rx="640" ry="250" fill="#7ac55b" opacity="0.42" />

        {/* Wooden garden picket fence along y=195 with climbing vine accents */}
        <g opacity="0.94">
          <rect x="0" y="168" width={GARDEN_WIDTH} height="8" fill="#c79b6b" />
          <rect x="0" y="196" width={GARDEN_WIDTH} height="8" fill="#b68757" />
          {Array.from({ length: 64 }).map((_, i) => {
            const x = i * 50 + 10;
            return (
              <g key={x}>
                <path
                  d={`M${x},148 L${x + 12},134 L${x + 24},148 L${x + 24},215 L${x},215 Z`}
                  fill="#f4e6cf"
                  stroke="#c79b6b"
                  strokeWidth="2"
                />
                {i % 5 === 2 && (
                  <g transform={`translate(${x + 12}, 178)`}>
                    <circle cx="-6" cy="4" r="7" fill="#4ade80" />
                    <circle cx="7" cy="2" r="6" fill="#22c55e" />
                    <circle cx="0" cy="-2" r="5" fill="#fb7185" />
                    <circle cx="9" cy="6" r="4" fill="#fda4af" />
                  </g>
                )}
              </g>
            );
          })}
        </g>

        {/* Winding cobblestone garden path + stepping stones */}
        <path
          d="M 120 880 C 460 760, 740 980, 1120 860 C 1480 740, 1690 1050, 2060 940 C 2420 830, 2720 1080, 3080 960"
          fill="none"
          stroke="#d6c5a3"
          strokeWidth="112"
          strokeLinecap="round"
          opacity="0.65"
        />
        <path
          d="M 120 880 C 460 760, 740 980, 1120 860 C 1480 740, 1690 1050, 2060 940 C 2420 830, 2720 1080, 3080 960"
          fill="none"
          stroke="#ebe0c7"
          strokeWidth="94"
          strokeLinecap="round"
          opacity="0.82"
        />
        <path
          d="M 120 880 C 460 760, 740 980, 1120 860 C 1480 740, 1690 1050, 2060 940 C 2420 830, 2720 1080, 3080 960"
          fill="none"
          stroke="#cbb692"
          strokeWidth="72"
          strokeDasharray="14 30"
          strokeLinecap="round"
          opacity="0.72"
        />
        {/* Stepping stones branching to the stone fountain */}
        {[
          { x: 1470, y: 810 },
          { x: 1525, y: 765 },
          { x: 1575, y: 720 },
        ].map((st, i) => (
          <ellipse
            key={i}
            cx={st.x}
            cy={st.y}
            rx="24"
            ry="13"
            fill="#e2d4b7"
            stroke="#bfa882"
            strokeWidth="2"
          />
        ))}

        {/* Cozy sunlit picnic blanket */}
        <g transform="translate(650, 905) rotate(-5)">
          <rect x="0" y="0" width="128" height="84" rx="10" fill="#fef2f2" stroke="#fca5a5" strokeWidth="2.5" />
          <rect x="0" y="0" width="128" height="28" rx="6" fill="#fda4af" opacity="0.45" />
          <rect x="0" y="56" width="128" height="28" rx="6" fill="#fda4af" opacity="0.45" />
          <rect x="42" y="0" width="44" height="84" fill="#fb7185" opacity="0.28" />
          <ellipse cx="96" cy="26" rx="14" ry="10" fill="#d97706" stroke="#92400e" strokeWidth="1.5" />
          <circle cx="34" cy="48" r="9" fill="#fffbeb" stroke="#e5e7eb" strokeWidth="1.5" />
          <circle cx="34" cy="48" r="4" fill="#f43f5e" />
        </g>

        {/* Rose-covered wooden garden arch over the path */}
        <g transform="translate(1055, 750)">
          <rect x="6" y="34" width="12" height="106" rx="4" fill="#7c4f2b" />
          <rect x="114" y="34" width="12" height="106" rx="4" fill="#7c4f2b" />
          <path d="M4,42 Q66,-18 128,42" fill="none" stroke="#8b5a2b" strokeWidth="14" strokeLinecap="round" />
          <path d="M12,44 Q66,-8 120,44" fill="none" stroke="#a86d40" strokeWidth="7" strokeLinecap="round" />
          <circle cx="24" cy="26" r="13" fill="#22c55e" />
          <circle cx="66" cy="4" r="15" fill="#16a34a" />
          <circle cx="108" cy="26" r="13" fill="#22c55e" />
          <circle cx="22" cy="22" r="6" fill="#fb7185" />
          <circle cx="56" cy="3" r="6.5" fill="#f43f5e" />
          <circle cx="76" cy="5" r="6" fill="#fda4af" />
          <circle cx="110" cy="22" r="6" fill="#fb7185" />
        </g>

        {/* Koi & Lilypad Pond */}
        <g>
          <ellipse
            cx={POND_BOUNDS.cx}
            cy={POND_BOUNDS.cy}
            rx={POND_BOUNDS.rx + 24}
            ry={POND_BOUNDS.ry + 20}
            fill="#a8a29e"
          />
          <ellipse
            cx={POND_BOUNDS.cx}
            cy={POND_BOUNDS.cy}
            rx={POND_BOUNDS.rx + 9}
            ry={POND_BOUNDS.ry + 7}
            fill="#78716c"
          />
          <ellipse
            cx={POND_BOUNDS.cx}
            cy={POND_BOUNDS.cy}
            rx={POND_BOUNDS.rx}
            ry={POND_BOUNDS.ry}
            fill="url(#pondWaterGrad)"
          />
          <ellipse
            cx={POND_BOUNDS.cx - 28}
            cy={POND_BOUNDS.cy - 18}
            rx={POND_BOUNDS.rx - 52}
            ry={POND_BOUNDS.ry - 42}
            fill="#bae6fd"
            opacity="0.38"
          />
          {/* Swimming Koi Fish inside the pond */}
          <g transform={`translate(${POND_BOUNDS.cx - 50}, ${POND_BOUNDS.cy + 14})`}>
            <g style={{ animation: 'koiSwimA 14s ease-in-out infinite' }}>
              <ellipse cx="0" cy="0" rx="14" ry="6" fill="#fb923c" />
              <circle cx="4" cy="-1" r="3.5" fill="#fff7ed" />
              <polygon points="-13,0 -22,-6 -20,0 -22,6" fill="#f97316" />
            </g>
          </g>
          <g transform={`translate(${POND_BOUNDS.cx + 42}, ${POND_BOUNDS.cy - 22})`}>
            <g style={{ animation: 'koiSwimB 11s ease-in-out infinite' }}>
              <ellipse cx="0" cy="0" rx="12" ry="5" fill="#fde047" />
              <circle cx="-3" cy="1" r="3" fill="#ffffff" />
              <polygon points="-11,0 -19,-5 -17,0 -19,5" fill="#facc15" />
            </g>
          </g>
          <g transform={`translate(${POND_BOUNDS.cx - 95}, ${POND_BOUNDS.cy - 30})`}>
            <path d="M0,0 L24,-10 A26,18 0 1,0 24,10 Z" fill="#4ade80" stroke="#16a34a" strokeWidth="2" />
            <circle cx="-4" cy="-2" r="7" fill="#fbcfe8" />
            <circle cx="-4" cy="-2" r="3" fill="#f472b6" />
          </g>
          <g transform={`translate(${POND_BOUNDS.cx + 85}, ${POND_BOUNDS.cy + 40})`}>
            <path d="M0,0 L-22,-10 A24,16 0 1,1 -22,10 Z" fill="#4ade80" stroke="#16a34a" strokeWidth="2" />
            <circle cx="4" cy="0" r="5" fill="#fef08a" />
          </g>

          {/* Drop highlight around pond while dragging a cat */}
          {isDraggingCat && (
            <ellipse
              cx={POND_BOUNDS.cx}
              cy={POND_BOUNDS.cy}
              rx={POND_BOUNDS.rx + 18}
              ry={POND_BOUNDS.ry + 14}
              fill={hoveredObstacleId === 'pond' ? 'rgba(56, 189, 248, 0.25)' : 'none'}
              stroke={hoveredObstacleId === 'pond' ? '#fef08a' : 'rgba(255,255,255,0.65)'}
              strokeWidth={hoveredObstacleId === 'pond' ? '5' : '3'}
              strokeDasharray="12 8"
            />
          )}
        </g>

        {/* Swaying grass tufts & wildflowers */}
        {Array.from({ length: 42 }).map((_, idx) => {
          const cx = ((idx * 317) % (GARDEN_WIDTH - 200)) + 100;
          const cy = ((idx * 491) % (GARDEN_HEIGHT - 360)) + 260;
          return (
            <g key={idx} transform={`translate(${cx}, ${cy})`} opacity="0.78">
              <path d="M-10,4 Q-13,-5 -16,-7 M-4,5 Q-4,-5 -2,-9" stroke="#3f8f38" strokeWidth="2" fill="none" />
              <circle cx="4" cy="0" r="4.8" fill="#fffbeb" />
              <circle cx="4" cy="0" r="2.1" fill="#f59e0b" />
            </g>
          );
        })}

        {/* Sandy coast and fishable sea along the south edge */}
        <path
          d="M0,1600 C420,1574 720,1634 1120,1608 S1840,1580 2240,1612 S2820,1640 3200,1610 L3200,1682 C2760,1660 2440,1696 2010,1672 S1220,1654 820,1680 S300,1662 0,1688 Z"
          fill="#f3d9a1"
        />
        <path
          d="M0,1644 C420,1618 720,1678 1120,1652 S1840,1624 2240,1656 S2820,1684 3200,1654 L3200,1800 L0,1800 Z"
          fill="url(#gardenSeaGradient)"
        />
        <path
          d="M0,1644 C420,1618 720,1678 1120,1652 S1840,1624 2240,1656 S2820,1684 3200,1654"
          fill="none"
          stroke="#e0fbff"
          strokeWidth="12"
          strokeLinecap="round"
          opacity="0.88"
        />
        <path
          d="M80,1718 Q260,1698 440,1718 M780,1760 Q960,1740 1140,1760 M1900,1718 Q2080,1698 2260,1718 M2660,1760 Q2840,1740 3020,1760"
          fill="none"
          stroke="#bae6fd"
          strokeWidth="8"
          strokeLinecap="round"
          opacity="0.8"
          style={{ animation: 'seaShimmer 4.5s ease-in-out infinite' }}
        />
        <g transform="translate(500 1738)" opacity="0.8">
          <path d="M0,0 L22,-10 A20,14 0 1,0 22,10 Z" fill="#fb923c" />
          <circle cx="-4" cy="-2" r="2.5" fill="#fff" />
        </g>
        <g transform="translate(2490 1750)" opacity="0.72">
          <path d="M0,0 L20,-9 A18,13 0 1,0 20,9 Z" fill="#f472b6" />
          <circle cx="-4" cy="-2" r="2.2" fill="#fff" />
        </g>
        {isDraggingCat && (
          <path
            d="M0,1644 C420,1618 720,1678 1120,1652 S1840,1624 2240,1656 S2820,1684 3200,1654"
            fill="none"
            stroke={hoveredObstacleId === 'sea' ? '#fef08a' : 'rgba(255,255,255,0.8)'}
            strokeWidth={hoveredObstacleId === 'sea' ? 8 : 4}
            strokeDasharray="18 12"
          />
        )}
        <text
          x={GARDEN_WIDTH / 2}
          y={GARDEN_HEIGHT - 30}
          textAnchor="middle"
          fill="#f0f9ff"
          fontSize="24"
          fontWeight="800"
          letterSpacing="4"
          paintOrder="stroke"
          stroke="#075985"
          strokeWidth="5"
          opacity="0.88"
        >
          FISHING SHORE
        </text>
      </svg>

      {/* Pond water ripple */}
      <div
        style={{
          position: 'absolute',
          left: POND_BOUNDS.cx - 120,
          top: POND_BOUNDS.cy - 65,
          width: 240,
          height: 130,
          borderRadius: '50%',
          border: '2px solid rgba(255,255,255,0.55)',
          animation: 'waterRipple 4.2s ease-in-out infinite',
        }}
      />

      {/* Falling cherry petals near trees */}
      {[320, 1940, 2840].map((x, idx) => (
        <div
          key={x}
          style={{
            position: 'absolute',
            left: x,
            top: idx === 2 ? 1120 : 240,
            width: 11,
            height: 8,
            borderRadius: '70% 20% 70% 20%',
            background: '#fbcfe8',
            animation: `petalFall ${7 + idx * 1.6}s ease-in-out ${idx * 1.4}s infinite`,
          }}
        />
      ))}

      {/* Daytime fluttering butterflies */}
      {timeOfDay !== 'night' &&
        weather !== 'rainy' &&
        weather !== 'snowy' &&
        BUTTERFLIES.map((bf) => (
          <div
            key={bf.id}
            style={{
              position: 'absolute',
              left: bf.x,
              top: bf.y,
              animation: `butterflyFlutter 7.5s ease-in-out ${bf.delay} infinite`,
            }}
          >
            <svg
              width="24"
              height="20"
              viewBox="0 0 24 20"
              style={{ animation: 'wingBeat 0.34s ease-in-out infinite' }}
            >
              <ellipse cx="7" cy="8" rx="6" ry="5" fill={bf.color} />
              <ellipse cx="17" cy="8" rx="6" ry="5" fill={bf.color} />
              <ellipse cx="8" cy="14" rx="4" ry="3.5" fill={bf.color} opacity="0.85" />
              <ellipse cx="16" cy="14" rx="4" ry="3.5" fill={bf.color} opacity="0.85" />
              <rect x="11" y="5" width="2" height="11" rx="1" fill="#3e2817" />
            </svg>
          </div>
        ))}
    </div>
  );
};

interface GardenPropItemProps {
  prop: GardenProp;
  timeOfDay: TimeOfDay;
  isDraggingCat: boolean;
  isHighlighted: boolean;
  isPartyActive: boolean;
}

export const GardenPropItem: React.FC<GardenPropItemProps> = ({
  prop,
  timeOfDay,
  isDraggingCat,
  isHighlighted,
  isPartyActive,
}) => {
  const scale = prop.scale ?? 1;

  const renderGraphic = () => {
    switch (prop.kind) {
      case 'tree-cherry':
        return (
          <svg width="210" height="230" viewBox="0 0 210 230">
            <ellipse cx="105" cy="212" rx="74" ry="18" fill="rgba(25, 58, 22, 0.22)" />
            <path d="M92,212 Q95,155 86,115 L118,115 Q112,160 118,212 Z" fill="#7c4f2b" />
            <path d="M100,206 Q102,160 98,125" stroke="#5a361a" strokeWidth="3" fill="none" opacity="0.45" />
            <g style={{ transformOrigin: '105px 120px', animation: 'swayGentle 6s ease-in-out infinite' }}>
              <circle cx="105" cy="76" r="56" fill="#f9a8d4" />
              <circle cx="64" cy="96" r="42" fill="#f472b6" />
              <circle cx="146" cy="96" r="42" fill="#fbcfe8" />
              <circle cx="105" cy="52" r="42" fill="#fbcfe8" />
              <circle cx="88" cy="64" r="18" fill="#fdf2f8" opacity="0.65" />
              <circle cx="132" cy="82" r="4" fill="#fff1f2" />
              <circle cx="76" cy="88" r="3.5" fill="#fff1f2" />
            </g>
          </svg>
        );
      case 'tree-oak':
        return (
          <svg width="220" height="240" viewBox="0 0 220 240">
            <ellipse cx="110" cy="220" rx="78" ry="18" fill="rgba(25, 58, 22, 0.24)" />
            <path d="M95,220 Q98,158 88,118 L126,118 Q118,162 124,220 Z" fill="#6b4226" />
            <path d="M105,212 Q107,164 103,128" stroke="#4a2b15" strokeWidth="3.5" fill="none" opacity="0.45" />
            <g style={{ transformOrigin: '110px 120px', animation: 'swayGentle 6.8s ease-in-out infinite' }}>
              <circle cx="110" cy="82" r="58" fill="#2e7d32" />
              <circle cx="66" cy="102" r="44" fill="#388e3c" />
              <circle cx="152" cy="100" r="45" fill="#43a047" />
              <circle cx="108" cy="56" r="44" fill="#4caf50" />
              <circle cx="94" cy="66" r="20" fill="#81c784" opacity="0.55" />
            </g>
          </svg>
        );
      case 'bench':
        return (
          <svg width="136" height="78" viewBox="0 0 136 78">
            <ellipse cx="68" cy="68" rx="58" ry="9" fill="rgba(25,58,22,0.22)" />
            <rect x="20" y="42" width="8" height="24" rx="2" fill="#4e342e" />
            <rect x="108" y="42" width="8" height="24" rx="2" fill="#4e342e" />
            <rect x="12" y="14" width="112" height="10" rx="3" fill="#b87a4b" stroke="#7c4f2b" strokeWidth="1.5" />
            <rect x="12" y="27" width="112" height="10" rx="3" fill="#a86d40" stroke="#7c4f2b" strokeWidth="1.5" />
            <rect x="10" y="42" width="116" height="11" rx="3" fill="#c98b5b" stroke="#7c4f2b" strokeWidth="1.5" />
          </svg>
        );
      case 'box':
        return (
          <svg width="96" height="74" viewBox="0 0 96 74">
            <ellipse cx="48" cy="64" rx="40" ry="8" fill="rgba(25,58,22,0.22)" />
            <polygon points="16,24 48,14 80,24 48,34" fill="#d9a566" stroke="#8b5a2b" strokeWidth="1.5" />
            <polygon points="16,24 48,34 48,62 16,52" fill="#c68d4e" stroke="#8b5a2b" strokeWidth="1.5" />
            <polygon points="80,24 48,34 48,62 80,52" fill="#b3783b" stroke="#8b5a2b" strokeWidth="1.5" />
            <polygon points="22,25 48,18 74,25 48,32" fill="#7c4f2b" opacity="0.55" />
            <polygon points="6,20 16,24 24,16 14,12" fill="#e5b87e" stroke="#8b5a2b" strokeWidth="1.2" />
            <polygon points="90,20 80,24 72,16 82,12" fill="#e5b87e" stroke="#8b5a2b" strokeWidth="1.2" />
          </svg>
        );
      case 'yarn':
        return (
          <svg width="78" height="68" viewBox="0 0 78 68">
            <ellipse cx="39" cy="58" rx="30" ry="7" fill="rgba(25,58,22,0.2)" />
            <path d="M52,54 Q66,62 72,54" stroke="#f43f5e" strokeWidth="3.5" fill="none" strokeLinecap="round" />
            <circle cx="38" cy="34" r="24" fill="#fb7185" stroke="#e11d48" strokeWidth="2" />
            <path d="M18,26 Q38,16 58,28" stroke="#fecdd3" strokeWidth="2.5" fill="none" />
            <path d="M16,38 Q38,28 59,40" stroke="#be123c" strokeWidth="2.2" fill="none" />
            <path d="M26,14 Q36,34 28,55" stroke="#fecdd3" strokeWidth="2.2" fill="none" />
            <path d="M44,12 Q52,34 42,56" stroke="#be123c" strokeWidth="2" fill="none" />
          </svg>
        );
      case 'catnip':
        return (
          <svg width="112" height="66" viewBox="0 0 112 66">
            <ellipse cx="56" cy="55" rx="48" ry="10" fill="rgba(25,58,22,0.18)" />
            {[24, 44, 62, 82].map((x, i) => (
              <g key={x} transform={`translate(${x}, ${44 + (i % 2) * 4})`}>
                <path d="M0,10 Q-4,-6 0,-18" stroke="#15803d" strokeWidth="3" fill="none" />
                <ellipse cx="-7" cy="-8" rx="7" ry="4" transform="rotate(-25 -7 -8)" fill="#4ade80" stroke="#16a34a" strokeWidth="1.2" />
                <ellipse cx="7" cy="-10" rx="7" ry="4" transform="rotate(25 7 -10)" fill="#4ade80" stroke="#16a34a" strokeWidth="1.2" />
                <circle cx="0" cy="-18" r="4" fill="#a78bfa" />
              </g>
            ))}
          </svg>
        );
      case 'flowers-tulip':
        return (
          <svg width="110" height="58" viewBox="0 0 110 58">
            <ellipse cx="55" cy="48" rx="46" ry="9" fill="rgba(25,58,22,0.16)" />
            {[22, 44, 66, 86].map((x, i) => (
              <g key={x} transform={`translate(${x}, ${i % 2 === 0 ? 34 : 38})`}>
                <path d="M0,12 Q-2,2 0,-12" stroke="#2f855a" strokeWidth="3" fill="none" />
                <path
                  d="M-7,-12 C-7,-22 7,-22 7,-12 C7,-5 -7,-5 -7,-12 Z"
                  fill={i % 2 === 0 ? '#f43f5e' : '#fbbf24'}
                />
              </g>
            ))}
          </svg>
        );
      case 'flowers-lavender':
        return (
          <svg width="112" height="60" viewBox="0 0 112 60">
            <ellipse cx="56" cy="50" rx="46" ry="9" fill="rgba(25,58,22,0.16)" />
            {[20, 38, 56, 74, 92].map((x, i) => (
              <g key={x} transform={`translate(${x}, ${36 + (i % 2) * 3})`}>
                <line x1="0" y1="12" x2="0" y2="-14" stroke="#3f7d44" strokeWidth="2.5" />
                <ellipse cx="0" cy="-14" rx="4.5" ry="9" fill="#a855f7" />
                <ellipse cx="0" cy="-18" rx="3.5" ry="6" fill="#c084fc" />
              </g>
            ))}
          </svg>
        );
      case 'bush':
        return (
          <svg width="120" height="78" viewBox="0 0 120 78">
            <ellipse cx="60" cy="68" rx="48" ry="10" fill="rgba(25,58,22,0.2)" />
            <circle cx="38" cy="48" r="24" fill="#388e3c" />
            <circle cx="82" cy="48" r="24" fill="#43a047" />
            <circle cx="60" cy="36" r="28" fill="#4caf50" />
            <circle cx="46" cy="34" r="4" fill="#fda4af" />
            <circle cx="76" cy="42" r="4" fill="#fde047" />
          </svg>
        );
      case 'lantern': {
        const lit = timeOfDay === 'night' || timeOfDay === 'sunset';
        return (
          <svg width="96" height="112" viewBox="0 0 96 112" style={{ overflow: 'visible' }}>
            {lit && (
              <circle cx="48" cy="58" r="48" fill="rgba(253, 224, 71, 0.34)" />
            )}
            <ellipse cx="48" cy="100" rx="22" ry="7" fill="rgba(25,58,22,0.22)" />
            <rect x="40" y="68" width="16" height="32" rx="3" fill="#a8a29e" />
            <rect x="34" y="46" width="28" height="22" rx="3" fill="#d6d3d1" />
            <rect x="40" y="51" width="16" height="12" rx="2" fill={lit ? '#fef08a' : '#fde68a'} />
            <path d="M26,46 L48,28 L70,46 Z" fill="#78716c" />
          </svg>
        );
      }
      case 'mushrooms':
        return (
          <svg width="68" height="44" viewBox="0 0 68 44">
            <ellipse cx="34" cy="38" rx="26" ry="6" fill="rgba(25,58,22,0.16)" />
            <rect x="18" y="22" width="7" height="14" rx="3" fill="#fef3c7" />
            <path d="M10,24 C10,12 33,12 33,24 Z" fill="#ef4444" />
            <circle cx="18" cy="18" r="2" fill="#fff" />
            <circle cx="25" cy="20" r="1.7" fill="#fff" />
            <rect x="42" y="26" width="6" height="11" rx="2.5" fill="#fef3c7" />
            <path d="M35,28 C35,18 55,18 55,28 Z" fill="#f97316" />
          </svg>
        );
      case 'fountain':
        return (
          <svg width="220" height="184" viewBox="0 0 220 184" style={{ overflow: 'visible' }}>
            {isPartyActive && (
              <ellipse
                cx="110"
                cy="142"
                rx="104"
                ry="84"
                fill="rgba(217,70,239,0.22)"
                style={{ animation: 'discoGlow 1.5s ease-in-out infinite alternate' }}
              />
            )}
            <ellipse cx="110" cy="166" rx="96" ry="15" fill="rgba(25,58,22,0.24)" />
            <ellipse cx="110" cy="140" rx="90" ry="29" fill="#64748b" stroke="#475569" strokeWidth="4" />
            <ellipse cx="110" cy="134" rx="76" ry="20" fill="#38bdf8" stroke="#cbd5e1" strokeWidth="5" />
            <path d="M56 133q54 18 108 0" fill="none" stroke="#e0f2fe" strokeWidth="3" opacity="0.8" />
            <path d="M110 128V80" stroke="#7dd3fc" strokeWidth="8" strokeLinecap="round" />
            <path d="M76 100q34 15 68 0" fill="none" stroke="#bae6fd" strokeWidth="6" strokeLinecap="round" />
            <path d="M88 79h44l-8 12H96z" fill="#94a3b8" stroke="#475569" strokeWidth="3" />
            <path d="M70 116h80l-8 13H78z" fill="#a8b4c5" stroke="#475569" strokeWidth="3" />
            <circle cx="110" cy="70" r="13" fill="#7dd3fc" style={{ animation: 'fountainJet 0.7s ease-in-out infinite alternate' }} />
            <circle cx="78" cy="112" r="5" fill="#e0f2fe" style={{ animation: 'fountainJet 0.9s ease-in-out infinite alternate' }} />
            <circle cx="144" cy="109" r="4" fill="#e0f2fe" style={{ animation: 'fountainJet 0.8s ease-in-out infinite alternate' }} />
            {isPartyActive && (
              <text
                x="110"
                y="28"
                textAnchor="middle"
                fill="#fff7ed"
                stroke="#7e22ce"
                strokeWidth="4"
                paintOrder="stroke"
                fontSize="16"
                fontWeight="900"
              >
                CAT PARTY!
              </text>
            )}
          </svg>
        );
    }
  };

  return (
    <div
      style={{
        position: 'absolute',
        left: prop.x,
        top: prop.y,
        transform: `translate(-50%, -90%) scale(${scale})`,
        zIndex: Math.round(prop.y),
        pointerEvents: 'none',
      }}
    >
      {/* Interactive obstacle drop target halo while dragging a cat */}
      {isDraggingCat && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            bottom: -10,
            transform: 'translateX(-50%)',
            width: prop.hitRadius * 1.45,
            height: prop.hitRadius * 0.72,
            borderRadius: '50%',
            border: isHighlighted
              ? '3px solid #fef08a'
              : '2px dashed rgba(255, 250, 240, 0.72)',
            background: isHighlighted ? 'rgba(254, 240, 138, 0.28)' : 'rgba(255,255,255,0.08)',
            boxShadow: isHighlighted ? '0 0 18px rgba(250, 204, 21, 0.75)' : 'none',
          }}
        >
          {isHighlighted && (
            <span
              style={{
                position: 'absolute',
                left: '50%',
                top: -24,
                transform: 'translateX(-50%)',
                background: '#3e2817',
                color: '#fef3c7',
                fontSize: 11,
                fontWeight: 800,
                padding: '2px 8px',
                borderRadius: 999,
                whiteSpace: 'nowrap',
              }}
            >
              Drop on {prop.label}!
            </span>
          )}
        </div>
      )}

      {renderGraphic()}
    </div>
  );
};
