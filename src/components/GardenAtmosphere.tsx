import React from 'react';
import { AmbienceKind, TimeOfDay, WeatherKind } from '../../shared/types';

interface GardenAtmosphereProps {
  timeOfDay: TimeOfDay;
  weather: WeatherKind;
  ambience: AmbienceKind;
  partyActive: boolean;
}

const RAIN_DROPS = Array.from({ length: 42 }, (_, i) => ({
  id: i,
  left: ((i * 23.7) % 100).toFixed(1),
  delay: ((i * 0.19) % 1.4).toFixed(2),
  duration: (0.75 + (i % 5) * 0.12).toFixed(2),
}));

const SNOW_FLAKES = Array.from({ length: 34 }, (_, i) => ({
  id: i,
  left: ((i * 29.3) % 100).toFixed(1),
  size: 5 + (i % 4) * 2,
  delay: ((i * 0.43) % 4.5).toFixed(2),
  duration: (5.5 + (i % 5) * 1.1).toFixed(2),
}));

const BREEZE_LEAVES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  top: (8 + ((i * 13.7) % 78)).toFixed(1),
  delay: ((i * 0.65) % 6.2).toFixed(2),
  duration: (5.4 + (i % 4) * 1.1).toFixed(2),
  color: i % 3 === 0 ? '#fbcfe8' : i % 3 === 1 ? '#86efac' : '#fde68a',
}));

const WIND_RIBBONS = Array.from({ length: 7 }, (_, i) => ({
  id: i,
  top: (14 + i * 11.5).toFixed(1),
  width: 150 + (i % 3) * 55,
  delay: (i * 1.1).toFixed(2),
  duration: (4.2 + (i % 3) * 0.9).toFixed(2),
}));

const POLLEN_MOTES = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  left: (5 + ((i * 17.9) % 90)).toFixed(1),
  top: (12 + ((i * 21.3) % 76)).toFixed(1),
  size: 4 + (i % 3) * 2,
  delay: ((i * 0.52) % 3.8).toFixed(2),
  duration: (4.4 + (i % 4) * 0.8).toFixed(2),
}));

const FIREFLIES = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  left: (6 + ((i * 19.3) % 88)).toFixed(1),
  top: (18 + ((i * 17.1) % 72)).toFixed(1),
  delay: ((i * 0.45) % 3.5).toFixed(2),
  duration: (2.8 + (i % 4) * 0.7).toFixed(2),
}));

export const GardenAtmosphere: React.FC<GardenAtmosphereProps> = ({
  timeOfDay,
  weather,
  ambience,
  partyActive,
}) => {
  const tintByTime: Record<TimeOfDay, string> = {
    morning: 'linear-gradient(180deg, rgba(254, 249, 195, 0.18) 0%, rgba(255, 255, 255, 0) 60%)',
    afternoon: 'rgba(0, 0, 0, 0)',
    sunset:
      'linear-gradient(180deg, rgba(251, 146, 60, 0.25) 0%, rgba(244, 114, 182, 0.14) 52%, rgba(88, 28, 135, 0.15) 100%)',
    night:
      'linear-gradient(180deg, rgba(15, 23, 42, 0.46) 0%, rgba(30, 41, 59, 0.34) 100%)',
  };

  const showFog = weather === 'foggy' || ambience === 'fog';
  const showWind = weather === 'breezy' || ambience === 'wind';
  const showSunbeams =
    (timeOfDay === 'morning' || timeOfDay === 'sunset' || ambience === 'sunbeams') &&
    weather !== 'rainy';

  const weatherTint =
    weather === 'rainy'
      ? 'rgba(30, 58, 95, 0.16)'
      : weather === 'snowy'
        ? 'rgba(224, 242, 254, 0.14)'
        : showFog
          ? 'rgba(241, 245, 249, 0.18)'
          : 'transparent';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 250,
        overflow: 'hidden',
      }}
    >
      {/* Time-of-day atmospheric color grade */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: tintByTime[timeOfDay],
          transition: 'background 1.6s ease',
        }}
      />

      {/* Weather / fog ambient tint */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: weatherTint,
          transition: 'background 1.4s ease',
        }}
      />

      {partyActive && (
        <div
          style={{
            position: 'absolute',
            inset: '-25%',
            background:
              'radial-gradient(ellipse at 18% 42%, rgba(244,114,182,0.2), transparent 28%), radial-gradient(ellipse at 82% 32%, rgba(96,165,250,0.22), transparent 30%), radial-gradient(ellipse at 52% 82%, rgba(250,204,21,0.16), transparent 26%)',
            backgroundSize: '150% 150%',
            mixBlendMode: 'screen',
            animation: 'discoGlow 2.4s ease-in-out infinite alternate',
          }}
        />
      )}

      {/* Soft diagonal sunbeams & floating golden pollen */}
      {showSunbeams && (
        <>
          <div
            style={{
              position: 'absolute',
              inset: '-20% -10%',
              background:
                timeOfDay === 'sunset'
                  ? 'repeating-linear-gradient(118deg, rgba(253,186,116,0.14) 0px, rgba(253,186,116,0.14) 64px, transparent 64px, transparent 180px)'
                  : 'repeating-linear-gradient(118deg, rgba(254,240,138,0.13) 0px, rgba(254,240,138,0.13) 56px, transparent 56px, transparent 170px)',
              opacity: 0.78,
            }}
          />
          {ambience === 'sunbeams' &&
            POLLEN_MOTES.map((m) => (
              <div
                key={m.id}
                style={{
                  position: 'absolute',
                  left: `${m.left}%`,
                  top: `${m.top}%`,
                  width: m.size,
                  height: m.size,
                  borderRadius: '50%',
                  background: 'rgba(254, 249, 195, 0.85)',
                  boxShadow: '0 0 8px rgba(253, 224, 71, 0.7)',
                  animation: `pollenFloat ${m.duration}s ease-in-out ${m.delay}s infinite`,
                }}
              />
            ))}
        </>
      )}

      {/* Drifting garden fog / mist layers */}
      {showFog && (
        <>
          <div
            style={{
              position: 'absolute',
              inset: '-10% -25%',
              background:
                'radial-gradient(ellipse 46% 32% at 24% 32%, rgba(255,255,255,0.52), transparent 72%), radial-gradient(ellipse 52% 36% at 72% 68%, rgba(248,250,252,0.48), transparent 74%)',
              filter: 'blur(26px)',
              animation: 'fogDriftSlow 22s ease-in-out infinite',
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: '-10% -25%',
              background:
                'radial-gradient(ellipse 50% 34% at 62% 26%, rgba(241,245,249,0.46), transparent 72%), radial-gradient(ellipse 48% 36% at 32% 78%, rgba(255,255,255,0.44), transparent 74%)',
              filter: 'blur(30px)',
              animation: 'fogDriftAlt 28s ease-in-out infinite',
            }}
          />
        </>
      )}

      {/* Sweeping wind gusts & blowing leaves/petals */}
      {showWind && (
        <>
          {WIND_RIBBONS.map((w) => (
            <svg
              key={w.id}
              width={w.width}
              height="32"
              viewBox={`0 0 ${w.width} 32`}
              style={{
                position: 'absolute',
                left: 0,
                top: `${w.top}%`,
                animation: `windStream ${w.duration}s linear ${w.delay}s infinite`,
              }}
            >
              <path
                d={`M0,18 Q${w.width * 0.35},4 ${w.width * 0.7},18 T${w.width - 14},14 C${w.width},12 ${w.width},2 ${w.width - 16},4`}
                fill="none"
                stroke="rgba(255, 255, 255, 0.55)"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          ))}
          {BREEZE_LEAVES.map((leaf) => (
            <div
              key={leaf.id}
              style={{
                position: 'absolute',
                left: 0,
                top: `${leaf.top}%`,
                width: 12,
                height: 8,
                borderRadius: '70% 10% 70% 10%',
                background: leaf.color,
                animation: `breezeLeaf ${leaf.duration}s linear ${leaf.delay}s infinite`,
              }}
            />
          ))}
        </>
      )}

      {/* Fireflies during sunset & night */}
      {(timeOfDay === 'night' || timeOfDay === 'sunset') &&
        weather !== 'rainy' &&
        FIREFLIES.map((f) => (
          <div
            key={f.id}
            style={{
              position: 'absolute',
              left: `${f.left}%`,
              top: `${f.top}%`,
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: '#fef08a',
              boxShadow: '0 0 12px 4px rgba(250, 204, 21, 0.8)',
              animation: `fireflyGlow ${f.duration}s ease-in-out ${f.delay}s infinite`,
            }}
          />
        ))}

      {/* Gentle rain */}
      {weather === 'rainy' &&
        RAIN_DROPS.map((drop) => (
          <div
            key={drop.id}
            style={{
              position: 'absolute',
              left: `${drop.left}%`,
              top: 0,
              width: 2,
              height: 22,
              borderRadius: 2,
              background: 'linear-gradient(180deg, rgba(186,230,253,0), rgba(186,230,253,0.85))',
              animation: `rainFall ${drop.duration}s linear ${drop.delay}s infinite`,
            }}
          />
        ))}

      {/* Soft snow flurries */}
      {weather === 'snowy' &&
        SNOW_FLAKES.map((flake) => (
          <div
            key={flake.id}
            style={{
              position: 'absolute',
              left: `${flake.left}%`,
              top: 0,
              width: flake.size,
              height: flake.size,
              borderRadius: '50%',
              background: 'rgba(255,255,255,0.9)',
              boxShadow: '0 0 6px rgba(255,255,255,0.8)',
              animation: `snowDrift ${flake.duration}s linear ${flake.delay}s infinite`,
            }}
          />
        ))}
    </div>
  );
};
