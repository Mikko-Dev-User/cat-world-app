import { AmbienceKind, TimeOfDay, WeatherKind } from '../../shared/types';

export type CatSfxKind =
  | 'meow'
  | 'purr'
  | 'splash'
  | 'boing'
  | 'box'
  | 'yarn'
  | 'stretch'
  | 'groom'
  | 'zoomies'
  | 'flutter'
  | 'dance'
  | 'fight'
  | 'scratch'
  | 'sniff'
  | 'fish'
  | 'rustle'
  | 'party';

class GardenAmbienceEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private partyGain: GainNode | null = null;
  private chirpTimer: number | null = null;
  private partyTimer: number | null = null;
  private partyStep = 0;
  private partyMode = false;
  private lastSfxAt = new Map<CatSfxKind, number>();
  private enabled = false;
  private timeOfDay: TimeOfDay = 'afternoon';
  private weather: WeatherKind = 'sunny';
  private ambience: AmbienceKind = 'calm';

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.setupAmbienceNodes(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private setupAmbienceNodes(ctx: AudioContext): void {
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    this.masterGain = master;

    const partyGain = ctx.createGain();
    partyGain.gain.value = 0.65;
    partyGain.connect(master);
    this.partyGain = partyGain;

    // 2-second seamless noise buffer for wind & rain textures
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.03 * white) / 1.03;
      data[i] = lastOut * 3.2;
    }

    // Gentle wind rustle
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = buffer;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 1.1;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.08;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    windSrc.start();
    this.windGain = windGain;

    // Soft rain patter
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = buffer;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 1400;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    rainSrc.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(master);
    rainSrc.start();
    this.rainGain = rainGain;
  }

  private scheduleChirps(): void {
    if (this.chirpTimer !== null) {
      window.clearInterval(this.chirpTimer);
      this.chirpTimer = null;
    }
    if (!this.enabled) return;

    this.chirpTimer = window.setInterval(() => {
      if (!this.enabled || !this.ctx || !this.masterGain) return;
      if (this.weather === 'rainy' && Math.random() < 0.7) return;

      if (this.timeOfDay === 'night' || this.timeOfDay === 'sunset') {
        this.playCricketChirp();
      } else {
        this.playBirdChirp();
      }
    }, 3200);
  }

  private playBirdChirp(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const base = 1800 + Math.random() * 900;
    for (let i = 0; i < 2; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.11;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 1.28, t + 0.07);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.035, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.1);
    }
  }

  private playCricketChirp(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(3850, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.022, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.045);
    }
  }

  setEnabled(next: boolean): void {
    this.enabled = next;
    const ctx = next ? this.ensureContext() : this.ctx;
    if (ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(next ? 0.85 : 0, ctx.currentTime, 0.25);
    }
    this.applyAtmosphereLevels();
    this.scheduleChirps();
    this.syncPartyMusic();
  }

  setPartyMode(next: boolean): void {
    this.partyMode = next;
    this.syncPartyMusic();
  }

  private syncPartyMusic(): void {
    if (!this.enabled || !this.partyMode) {
      if (this.partyTimer !== null) {
        window.clearInterval(this.partyTimer);
        this.partyTimer = null;
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.partyGain || this.partyTimer !== null) return;

    this.partyStep = 0;
    this.playPartyBeat(ctx);
    this.partyTimer = window.setInterval(() => {
      if (this.enabled && this.partyMode && this.ctx) {
        this.playPartyBeat(this.ctx);
      }
    }, 420);
  }

  private playPartyBeat(ctx: AudioContext): void {
    if (!this.partyGain) return;
    const notes = [392, 523, 659, 523, 440, 523, 784, 659];
    const step = this.partyStep % notes.length;
    const now = ctx.currentTime;
    this.playTone(ctx, notes[step], now, 0.25, 0.2, 'triangle', this.partyGain);
    if (step % 4 === 0) {
      this.playTone(ctx, notes[step] / 2, now, 0.32, 0.13, 'sine', this.partyGain);
    }
    this.partyStep += 1;
  }

  private playTone(
    ctx: AudioContext,
    frequency: number,
    startAt: number,
    duration: number,
    volume: number,
    type: OscillatorType,
    destination: AudioNode,
    endFrequency = frequency
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, startAt);
    if (endFrequency !== frequency) {
      osc.frequency.exponentialRampToValueAtTime(endFrequency, startAt + duration * 0.8);
    }
    gain.gain.setValueAtTime(0.001, startAt);
    gain.gain.linearRampToValueAtTime(volume, startAt + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, startAt + duration);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(startAt);
    osc.stop(startAt + duration + 0.01);
  }

  setAtmosphere(timeOfDay: TimeOfDay, weather: WeatherKind, ambience: AmbienceKind = 'calm'): void {
    this.timeOfDay = timeOfDay;
    this.weather = weather;
    this.ambience = ambience;
    this.applyAtmosphereLevels();
  }

  private applyAtmosphereLevels(): void {
    if (!this.ctx || !this.windGain || !this.rainGain) return;
    const now = this.ctx.currentTime;
    const windLevel =
      this.weather === 'breezy' || this.ambience === 'wind'
        ? 0.18
        : this.weather === 'rainy'
          ? 0.11
          : this.weather === 'foggy' || this.ambience === 'fog'
            ? 0.05
            : 0.07;
    const rainLevel = this.weather === 'rainy' ? 0.16 : 0;
    this.windGain.gain.setTargetAtTime(windLevel, now, 0.4);
    this.rainGain.gain.setTargetAtTime(rainLevel, now, 0.4);
  }

  playCatSfx(kind: CatSfxKind): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const timestamp = performance.now();
    const cooldown = kind === 'fight' || kind === 'dance' || kind === 'purr' ? 320 : 100;
    if (timestamp - (this.lastSfxAt.get(kind) ?? 0) < cooldown) return;
    this.lastSfxAt.set(kind, timestamp);

    if (kind === 'party') {
      const now = ctx.currentTime;
      this.playTone(ctx, 523, now, 0.16, 0.12, 'sine', ctx.destination);
      this.playTone(ctx, 659, now + 0.1, 0.16, 0.12, 'sine', ctx.destination);
      this.playTone(ctx, 784, now + 0.2, 0.22, 0.12, 'sine', ctx.destination);
      return;
    }

    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    g.connect(ctx.destination);
    osc.connect(g);

    if (kind === 'meow') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.09);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.24);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.08, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.start(now);
      osc.stop(now + 0.28);
    } else if (kind === 'purr') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.linearRampToValueAtTime(165, now + 0.2);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.06, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (kind === 'splash') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.18);
      g.gain.setValueAtTime(0.07, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.22);
    } else if (kind === 'boing') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.16);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.22);
    } else if (kind === 'box') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(130, now + 0.1);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.13);
    } else if (kind === 'stretch') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(250, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.18);
      osc.frequency.exponentialRampToValueAtTime(300, now + 0.38);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.035, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc.start(now);
      osc.stop(now + 0.42);
    } else if (kind === 'groom') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(950, now);
      osc.frequency.exponentialRampToValueAtTime(650, now + 0.09);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.025, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.11);
    } else if (kind === 'yarn') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(380, now);
      osc.frequency.exponentialRampToValueAtTime(820, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(300, now + 0.24);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.045, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.start(now);
      osc.stop(now + 0.27);
    } else if (kind === 'zoomies') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.2);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.045, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.23);
    } else if (kind === 'flutter') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1250, now);
      osc.frequency.exponentialRampToValueAtTime(1850, now + 0.07);
      osc.frequency.exponentialRampToValueAtTime(1300, now + 0.16);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.028, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.19);
    } else if (kind === 'dance') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(780, now + 0.12);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.035, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (kind === 'fight') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(250, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.16);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.04, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.19);
    } else if (kind === 'scratch') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.12);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.035, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (kind === 'sniff') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(390, now);
      osc.frequency.exponentialRampToValueAtTime(560, now + 0.07);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.03, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (kind === 'fish') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(720, now);
      osc.frequency.exponentialRampToValueAtTime(1080, now + 0.12);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.04, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.21);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(460, now);
      osc.frequency.exponentialRampToValueAtTime(210, now + 0.11);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.025, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.start(now);
      osc.stop(now + 0.14);
    }
  }
}

export const gardenAudio = new GardenAmbienceEngine();
