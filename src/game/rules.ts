import {
  CloudKind,
  COMBO_LENGTH,
  DRAGON_MAX_Y,
  DRAGON_MIN_Y,
  DRAGON_SKINS,
  DragonSkin,
  DragonSkinId,
  GameEvent,
  GameMode,
  MAGNET_DURATION_TICKS,
  MAX_LIVES,
  ORB_COLORS,
  OrbColor,
  RunSnapshot,
  SAFE_DURATION_TICKS,
  SimState,
  SkyPalette,
  StarOrb,
  STARS_PER_TAIL_SEGMENT,
  StormCloud,
  WeatherKind,
  WORLD_HEIGHT,
} from './types';

export type RngFn = () => number;

export function createInitialState(options: {
  mode: GameMode;
  bestScore: number;
  worldWidth?: number;
  seed?: number;
}): SimState {
  const trail = new Array<number>(280).fill(290);
  const w = Math.max(320, options.worldWidth ?? 360);
  const openingOrbs: StarOrb[] = [
    {
      id: 1,
      x: w * 0.66,
      y: 255,
      col: '#ffb347',
      phase: 0.4,
      pulled: false,
    },
    {
      id: 2,
      x: w * 0.92,
      y: 210,
      col: '#ffb347',
      phase: 1.7,
      pulled: false,
    },
    {
      id: 3,
      x: w * 1.18,
      y: 265,
      col: '#6ee7d8',
      phase: 2.9,
      pulled: false,
    },
  ];
  return {
    tick: 0,
    y: 290,
    vy: 0,
    trail,
    trailHead: 0,
    score: 0,
    bestScore: options.bestScore,
    gotForTail: 0,
    totalStars: 0,
    tailSegments: [],
    combo: [],
    comboCount: 0,
    lives: MAX_LIVES,
    safeTicks: SAFE_DURATION_TICKS,
    magnetTicks: 0,
    distance: 0,
    stars: openingOrbs,
    clouds: [],
    lantern: null,
    pearl: null,
    nextCloudTicks: 210, // Generous safe opening runway (~3.5s)
    nextLanternTicks: 480,
    nextEntityId: 4,
    seed: options.seed ?? Math.random() * 1000,
    mode: options.mode,
    gameOver: false,
    gameOverTicks: 0,
    hitFlashTicks: 0,
    ambientNoteCooldown: 75,
    peakTail: 0,
    lanternsCollected: 0,
    pearlsCollected: 0,
    recordsPersisted: false,
  };
}

/** O(1) read of dragon trail history from the circular ring buffer. */
export function sampleTrail(state: SimState, stepsAgo: number): number {
  const len = state.trail.length;
  if (len === 0) return state.y;
  const clamped = Math.max(0, Math.min(len - 1, stepsAgo));
  const idx = (state.trailHead + clamped) % len;
  return state.trail[idx];
}

export function computeDragonX(worldWidth: number): number {
  return Math.round(Math.max(82, Math.min(worldWidth * 0.24, 210)));
}

export function getSkinById(id: DragonSkinId): DragonSkin {
  return DRAGON_SKINS.find((s) => s.id === id) ?? DRAGON_SKINS[0];
}

export function isSkinUnlocked(id: DragonSkinId, highestLight: number): boolean {
  const skin = getSkinById(id);
  return highestLight >= skin.unlockLight;
}

export function getNewlyUnlockedSkin(prevBest: number, nextBest: number): DragonSkinId | null {
  let latest: DragonSkinId | null = null;
  for (const skin of DRAGON_SKINS) {
    if (skin.unlockLight > prevBest && skin.unlockLight <= nextBest) {
      latest = skin.id;
    }
  }
  return latest;
}

export function pickOrbColor(rng: RngFn): OrbColor {
  const idx = Math.floor(rng() * ORB_COLORS.length) % ORB_COLORS.length;
  return ORB_COLORS[idx];
}

/**
 * Ensures newly spawned storm clouds leave a generous navigable lane so
 * impassable vertical walls can never appear.
 */
export function computeFairCloudY(
  existingClouds: readonly StormCloud[],
  worldWidth: number,
  rng: RngFn
): number {
  const minY = 66;
  const maxY = WORLD_HEIGHT - 88;
  const minVerticalGap = 112;
  const nearRight = existingClouds.filter((c) => c.x > worldWidth - 200);

  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = minY + rng() * (maxY - minY);
    const blocked = nearRight.some((c) => Math.abs(c.baseY - candidate) < minVerticalGap);
    if (!blocked) return candidate;
  }

  // Fallback: pick whichever third is least crowded
  const thirds = [125, 290, 445];
  let bestY = thirds[0];
  let bestDist = -1;
  for (const target of thirds) {
    const nearest = nearRight.reduce(
      (min, c) => Math.min(min, Math.abs(c.baseY - target)),
      Infinity
    );
    if (nearest > bestDist) {
      bestDist = nearest;
      bestY = target;
    }
  }
  return bestY;
}

export function stepSimulation(
  state: SimState,
  hold: boolean,
  worldWidth: number,
  rng: RngFn = Math.random
): { events: GameEvent[] } {
  const events: GameEvent[] = [];

  if (state.gameOver) {
    state.gameOverTicks += 1;
    return { events };
  }

  state.tick += 1;
  if (state.hitFlashTicks > 0) state.hitFlashTicks -= 1;
  if (state.safeTicks > 0) state.safeTicks -= 1;
  if (state.magnetTicks > 0) state.magnetTicks -= 1;

  // Smooth buoyant flight physics inspired by the original feel, slightly crisper on touch
  const accel = hold ? -0.155 : 0.118;
  state.vy = Math.max(-3.35, Math.min(3.2, state.vy + accel));
  // Subtle damping near release makes hovering feel silkier
  if (!hold && state.vy < 0) state.vy *= 0.985;
  state.y += state.vy;

  if (state.y < DRAGON_MIN_Y) {
    state.y = DRAGON_MIN_Y;
    state.vy = Math.max(0, state.vy * -0.12);
  }
  if (state.y > DRAGON_MAX_Y) {
    state.y = DRAGON_MAX_Y;
    state.vy = Math.min(0, state.vy * -0.12);
  }

  const tLen = state.trail.length;
  state.trailHead = (state.trailHead - 1 + tLen) % tLen;
  state.trail[state.trailHead] = state.y;

  const speedFactor = 1 + Math.min(state.score / 135, 1.05);
  state.distance += 2.2 * speedFactor * 0.045;
  const dragonX = computeDragonX(worldWidth);

  // Ambient soft pentatonic chime timer
  if (--state.ambientNoteCooldown <= 0) {
    state.ambientNoteCooldown = 62 + Math.floor(rng() * 38);
    events.push({ type: 'ambient_note', noteIndex: Math.floor(rng() * 5) });
  }

  // Spawn Spirit Orbs (scaled gently with wider screens so skies stay balanced)
  const orbInterval = worldWidth > 650 ? 44 : 52;
  if (state.tick % orbInterval === 0) {
    const col =
      state.combo.length === 2 && rng() < 0.42
        ? state.combo[0] // Gentle nudge toward satisfying harmony trios
        : pickOrbColor(rng);
    state.stars.push({
      id: state.nextEntityId++,
      x: worldWidth + 28,
      y: 62 + rng() * (WORLD_HEIGHT - 144),
      col,
      phase: rng() * Math.PI * 2,
      pulled: false,
    });
  }

  // Spawn bonus Golden Festival Lantern
  if (--state.nextLanternTicks <= 0 && !state.lantern) {
    const baseY = 92 + rng() * (WORLD_HEIGHT - 210);
    state.lantern = {
      id: state.nextEntityId++,
      x: worldWidth + 46,
      y: baseY,
      baseY,
      phase: rng() * Math.PI * 2,
      col: pickOrbColor(rng),
    };
    state.nextLanternTicks = 640 + Math.floor(rng() * 320);
  }

  // Spawn luminous Sky Pearl (Magnet + Heal)
  if (state.tick > 0 && state.tick % 920 === 460 && !state.pearl) {
    const baseY = 95 + rng() * (WORLD_HEIGHT - 215);
    state.pearl = {
      x: worldWidth + 40,
      y: baseY,
      baseY,
      phase: rng() * Math.PI * 2,
    };
  }

  // Spawn Storm Clouds (classic mode only; Zen mode keeps skies serene)
  if (state.mode === 'classic' && --state.nextCloudTicks <= 0) {
    const baseY = computeFairCloudY(state.clouds, worldWidth, rng);
    let kind: CloudKind = 'mist';
    let speedMul = 1;
    let scale = 0.92 + rng() * 0.24;

    if (state.score >= 45 && rng() < 0.26) {
      kind = 'gale';
      speedMul = 1.65;
      scale = 0.88;
    } else if (state.score >= 18 && rng() < 0.48) {
      kind = 'thunder';
      speedMul = 1.05;
      scale = 1.04;
    }

    const spawnOffset = kind === 'gale' ? 145 : 58;
    state.clouds.push({
      id: state.nextEntityId++,
      x: worldWidth + spawnOffset,
      y: baseY,
      baseY,
      kind,
      phase: rng() * Math.PI * 2,
      speedMul,
      scale,
      warned: kind !== 'gale',
    });

    const minDelay = worldWidth > 650 ? 52 : 66;
    const baseDelay = 175 - state.score * 0.95;
    state.nextCloudTicks = Math.max(minDelay, Math.round(baseDelay + (rng() * 24 - 12)));
  }

  // Update Pearl pickup
  if (state.pearl) {
    state.pearl.x -= 2.25 * (0.92 + speedFactor * 0.14);
    state.pearl.y = state.pearl.baseY + Math.sin(state.tick * 0.045 + state.pearl.phase) * 14;
    if (Math.hypot(state.pearl.x - dragonX, state.pearl.y - state.y) < 34) {
      const healed = state.mode === 'classic' && state.lives < MAX_LIVES;
      let bonus = 0;
      state.magnetTicks = MAGNET_DURATION_TICKS;
      state.pearlsCollected += 1;
      if (healed) {
        state.lives = Math.min(MAX_LIVES, state.lives + 1);
      } else {
        bonus = 5;
        state.score += bonus;
      }
      events.push({
        type: 'pearl',
        x: state.pearl.x,
        y: state.pearl.y,
        healed,
        bonus,
      });
      state.pearl = null;
    } else if (state.pearl.x < -36) {
      state.pearl = null;
    }
  }

  // Update Golden Festival Lantern pickup (+3 Light!)
  if (state.lantern) {
    state.lantern.x -= 1.85 * speedFactor;
    state.lantern.y =
      state.lantern.baseY + Math.sin(state.tick * 0.032 + state.lantern.phase) * 18;
    if (Math.hypot(state.lantern.x - dragonX, state.lantern.y - state.y) < 35) {
      const bonus = 3;
      state.score += bonus;
      state.lanternsCollected += 1;
      events.push({
        type: 'lantern',
        x: state.lantern.x,
        y: state.lantern.y,
        col: state.lantern.col,
        bonus,
      });
      state.lantern = null;
    } else if (state.lantern.x < -44) {
      state.lantern = null;
    }
  }

  // Update Spirit Orbs in-place (zero per-tick array allocation)
  const magnetRange = Math.max(230, worldWidth * 0.56);
  let starWrite = 0;
  for (let i = 0; i < state.stars.length; i++) {
    const orb = state.stars[i];
    orb.x -= 2.1 * speedFactor;
    orb.pulled = false;

    if (state.magnetTicks > 0 && orb.x < dragonX + magnetRange && orb.x > dragonX - 50) {
      orb.pulled = true;
      orb.x += (dragonX - orb.x) * 0.075;
      orb.y += (state.y - orb.y) * 0.095;
    }

    const dxOrb = orb.x - dragonX;
    const dyOrb = orb.y - state.y;
    if (dxOrb * dxOrb + dyOrb * dyOrb < 900) { // radius 30 squared — avoids Math.hypot
      state.score += 1;
      state.gotForTail += 1;
      state.totalStars += 1;

      const matchesPrev = state.combo.length > 0 && state.combo[0] === orb.col;
      state.combo = matchesPrev ? [...state.combo, orb.col] : [orb.col];

      events.push({
        type: 'star',
        x: orb.x,
        y: orb.y,
        col: orb.col,
        comboStep: state.combo.length,
        pitchIndex: (state.totalStars - 1) % 5,
      });

      if (state.combo.length >= COMBO_LENGTH) {
        const bonus = 5;
        state.score += bonus;
        state.comboCount += 1;
        state.combo = [];
        events.push({
          type: 'combo',
          x: dragonX,
          y: state.y,
          col: orb.col,
          bonus,
        });
      }

      if (state.gotForTail >= STARS_PER_TAIL_SEGMENT) {
        state.gotForTail = 0;
        state.tailSegments.push(orb.col);
        if (state.tailSegments.length > state.peakTail) {
          state.peakTail = state.tailSegments.length;
        }
        events.push({
          type: 'tail_grow',
          x: dragonX - 24,
          y: state.y,
          col: orb.col,
          tailLength: state.tailSegments.length,
        });
      }
      continue;
    }

    if (orb.x > -34) {
      state.stars[starWrite++] = orb;
    }
  }
  state.stars.length = starWrite;

  // Update Storm Clouds in-place (zero per-tick array allocation)
  let cloudWrite = 0;
  for (let i = 0; i < state.clouds.length; i++) {
    const cloud = state.clouds[i];
    cloud.x -= 1.6 * speedFactor * cloud.speedMul;

    if (cloud.kind === 'gale' && !cloud.warned && cloud.x <= worldWidth + 95) {
      cloud.warned = true;
      events.push({ type: 'cloud_warn', y: cloud.baseY });
    }

    if (cloud.kind === 'thunder') {
      cloud.y = cloud.baseY + Math.sin(state.tick * 0.036 + cloud.phase) * 34;
    } else if (cloud.kind === 'gale') {
      cloud.y = cloud.baseY + Math.sin(state.tick * 0.06 + cloud.phase) * 8;
    } else {
      cloud.y = cloud.baseY + Math.sin(state.tick * 0.016 + cloud.phase) * 5;
    }

    const hitX = 36 * cloud.scale;
    const hitY = 23 * cloud.scale;
    if (
      state.mode === 'classic' &&
      state.safeTicks <= 0 &&
      Math.abs(cloud.x - dragonX) < hitX &&
      Math.abs(cloud.y - state.y) < hitY
    ) {
      const lostTail = state.tailSegments.length > 0;
      if (lostTail) state.tailSegments.pop();
      state.combo = [];
      state.safeTicks = SAFE_DURATION_TICKS;
      state.hitFlashTicks = 12;
      state.lives = Math.max(0, state.lives - 1);
      const fatal = state.lives <= 0;

      events.push({
        type: 'cloud_hit',
        x: dragonX,
        y: state.y,
        lostTail,
        fatal,
        livesLeft: state.lives,
      });

      if (fatal) {
        state.gameOver = true;
        state.gameOverTicks = 0;
      }
    }

    if (cloud.x > -90) {
      state.clouds[cloudWrite++] = cloud;
    }
  }
  state.clouds.length = cloudWrite;

  if (state.score > state.bestScore) {
    state.bestScore = state.score;
  }

  return { events };
}

export function createRunSnapshot(state: SimState, previousBest: number): RunSnapshot {
  return {
    score: state.score,
    bestScore: Math.max(state.bestScore, previousBest),
    isNewBest: state.score > previousBest && state.score > 0,
    tailLength: Math.max(state.tailSegments.length, state.peakTail),
    harmonyCount: state.comboCount,
    starsCollected: state.totalStars,
    lanternsCollected: state.lanternsCollected,
    distanceMeters: Math.floor(state.distance),
    mode: state.mode,
  };
}

// Color mixing utilities for painterly sky transitions
const SKY_PHASES = [
  // Dusk (original signature opening palette)
  {
    top: '#2e2a62',
    mid: '#6f4a82',
    low: '#e89582',
    landFar: '#52345e',
    landNear: '#321e42',
    water: '#241534',
  },
  // Golden Morning / Jade Day
  {
    top: '#1d5696',
    mid: '#4d92be',
    low: '#f0cfa0',
    landFar: '#2e5d6a',
    landNear: '#1e3e44',
    water: '#162d36',
  },
  // Vermilion Sunset
  {
    top: '#341c54',
    mid: '#943c65',
    low: '#ea724f',
    landFar: '#462247',
    landNear: '#2a1430',
    water: '#1c0c23',
  },
  // Deep Celestial Night
  {
    top: '#090c26',
    mid: '#1b2050',
    low: '#313469',
    landFar: '#161736',
    landNear: '#0d0d22',
    water: '#080818',
  },
] as const;

function hexToRgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

function mixHex(a: string, b: string, f: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const r = Math.round(r1 * (1 - f) + r2 * f);
  const g = Math.round(g1 * (1 - f) + g2 * f);
  const bl = Math.round(b1 * (1 - f) + b2 * f);
  return `rgb(${r},${g},${bl})`;
}

export function getSkyPalette(tick: number): SkyPalette {
  const p = (tick / 7600 + 0.06) % 1;
  const scaled = p * 4;
  const q = Math.floor(scaled) % 4;
  const next = (q + 1) % 4;
  const f = scaled - Math.floor(scaled);
  // Smooth ease between sky phases
  const eased = f * f * (3 - 2 * f);

  const cur = SKY_PHASES[q];
  const nxt = SKY_PHASES[next];

  const angle = p * Math.PI * 2;
  const sunElevation = Math.sin(angle);
  const moonElevation = -sunElevation;
  const sunProgress = 0.5 - 0.5 * Math.cos(angle);
  const moonProgress = 0.5 + 0.5 * Math.cos(angle);
  const daylightT = Math.max(0, Math.min(1, (sunElevation + 0.18) / 0.62));
  const daylight = daylightT * daylightT * (3 - 2 * daylightT);
  const nightAlpha = Math.max(0.06, Math.min(0.98, 1 - daylight * 0.94));
  const moonT = Math.max(0, Math.min(1, (moonElevation + 0.16) / 0.24));
  const moonAlpha = moonT * moonT * (3 - 2 * moonT);
  const isNight = sunElevation < -0.02;

  return {
    top: mixHex(cur.top, nxt.top, eased),
    mid: mixHex(cur.mid, nxt.mid, eased),
    low: mixHex(cur.low, nxt.low, eased),
    landFar: mixHex(cur.landFar, nxt.landFar, eased),
    landNear: mixHex(cur.landNear, nxt.landNear, eased),
    water: mixHex(cur.water, nxt.water, eased),
    nightAlpha,
    moonAlpha,
    sunProgress,
    sunElevation,
    moonProgress,
    moonElevation,
    daylight,
    isNight,
    phaseIndex: q,
  };
}

export function seededRand(i: number, k: number, seed: number): number {
  const n = Math.sin(i * 127.1 + k * 311.7 + seed) * 43758.5453;
  return n - Math.floor(n);
}

export function getWeatherForTick(tick: number, seed: number): { kind: WeatherKind; alpha: number } {
  const windowLen = 1500;
  const w = Math.floor(tick / windowLen);
  const ph = tick % windowLen;
  const kinds: readonly WeatherKind[] = ['fireflies', 'petals', 'clear', 'snow', 'rain'];
  const idx = Math.floor(seededRand(w, 7, seed) * kinds.length) % kinds.length;
  const kind = kinds[idx];
  if (kind === 'clear') return { kind, alpha: 0 };
  const fade = Math.min(1, ph / 220, (windowLen - ph) / 220);
  return { kind, alpha: fade * 0.82 };
}
