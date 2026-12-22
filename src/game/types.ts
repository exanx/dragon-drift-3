export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type GameMode = 'classic' | 'zen';

export type OrbColor = '#ffb347' | '#ff6f91' | '#6ee7d8';

export type CloudKind = 'mist' | 'thunder' | 'gale';

export type WeatherKind = 'clear' | 'petals' | 'snow' | 'rain' | 'fireflies';

export type DragonSkinId = 'vermilion' | 'jade' | 'lotus' | 'indigo';

export interface DragonSkin {
  id: DragonSkinId;
  name: string;
  unlockLight: number;
  body: string;
  bodyShade: string;
  belly: string;
  crest: string;
  mane: string;
  horn: string;
  glow: string;
}

export const DRAGON_SKINS: readonly DragonSkin[] = [
  {
    id: 'vermilion',
    name: 'Vermilion',
    unlockLight: 0,
    body: '#d7262b',
    bodyShade: '#a41b22',
    belly: '#ffe08a',
    crest: '#ffc532',
    mane: '#ff8a1f',
    horn: '#ffd666',
    glow: 'rgba(255, 197, 50, 0.35)',
  },
  {
    id: 'jade',
    name: 'Jade River',
    unlockLight: 25,
    body: '#1f8a70',
    bodyShade: '#14614f',
    belly: '#d6f5e3',
    crest: '#ffe08a',
    mane: '#5de2c5',
    horn: '#ffe8a3',
    glow: 'rgba(110, 231, 216, 0.35)',
  },
  {
    id: 'lotus',
    name: 'Lotus Dawn',
    unlockLight: 60,
    body: '#c84b7a',
    bodyShade: '#8f2e55',
    belly: '#ffebd6',
    crest: '#ffd166',
    mane: '#ff9ebb',
    horn: '#ffe6a7',
    glow: 'rgba(255, 143, 179, 0.38)',
  },
  {
    id: 'indigo',
    name: 'Moonlit Sky',
    unlockLight: 100,
    body: '#3b4f9e',
    bodyShade: '#24326b',
    belly: '#e6f0ff',
    crest: '#bfe0ff',
    mane: '#8ea8ff',
    horn: '#e6f4ff',
    glow: 'rgba(191, 224, 255, 0.38)',
  },
];

export const ORB_COLORS: readonly OrbColor[] = ['#ffb347', '#ff6f91', '#6ee7d8'];

export const WORLD_HEIGHT = 600;
export const DRAGON_MIN_Y = 38;
export const DRAGON_MAX_Y = 548;
export const MAX_LIVES = 3;
export const MAX_VISIBLE_TAIL_EXTRA = 12;
export const MAGNET_DURATION_TICKS = 380; // ~6.3s at 60Hz
export const SAFE_DURATION_TICKS = 96; // ~1.6s at 60Hz
export const COMBO_LENGTH = 3;
export const STARS_PER_TAIL_SEGMENT = 10;

export interface StarOrb {
  id: number;
  x: number;
  y: number;
  col: OrbColor;
  phase: number;
  pulled: boolean;
}

export interface LanternPickup {
  id: number;
  x: number;
  y: number;
  baseY: number;
  phase: number;
  col: OrbColor;
}

export interface PearlPickup {
  x: number;
  y: number;
  baseY: number;
  phase: number;
}

export interface StormCloud {
  id: number;
  x: number;
  y: number;
  baseY: number;
  kind: CloudKind;
  phase: number;
  speedMul: number;
  scale: number;
  warned: boolean;
}

export interface SimState {
  tick: number;
  y: number;
  vy: number;
  trail: number[];
  trailHead: number;
  score: number;
  bestScore: number;
  gotForTail: number;
  totalStars: number;
  tailSegments: OrbColor[];
  combo: OrbColor[];
  comboCount: number;
  lives: number;
  safeTicks: number;
  magnetTicks: number;
  distance: number;
  stars: StarOrb[];
  clouds: StormCloud[];
  lantern: LanternPickup | null;
  pearl: PearlPickup | null;
  nextCloudTicks: number;
  nextLanternTicks: number;
  nextEntityId: number;
  seed: number;
  mode: GameMode;
  gameOver: boolean;
  gameOverTicks: number;
  hitFlashTicks: number;
  ambientNoteCooldown: number;
  peakTail: number;
  lanternsCollected: number;
  pearlsCollected: number;
  recordsPersisted: boolean;
}

export type GameEvent =
  | { type: 'star'; x: number; y: number; col: OrbColor; comboStep: number; pitchIndex: number }
  | { type: 'combo'; x: number; y: number; col: OrbColor; bonus: number }
  | { type: 'tail_grow'; x: number; y: number; col: OrbColor; tailLength: number }
  | { type: 'lantern'; x: number; y: number; col: OrbColor; bonus: number }
  | { type: 'pearl'; x: number; y: number; healed: boolean; bonus: number }
  | { type: 'cloud_warn'; y: number }
  | { type: 'cloud_hit'; x: number; y: number; lostTail: boolean; fatal: boolean; livesLeft: number }
  | { type: 'ambient_note'; noteIndex: number };

export interface RunSnapshot {
  score: number;
  bestScore: number;
  isNewBest: boolean;
  tailLength: number;
  harmonyCount: number;
  starsCollected: number;
  lanternsCollected: number;
  distanceMeters: number;
  mode: GameMode;
}

export interface HudState {
  phase: GamePhase;
  mode: GameMode;
  score: number;
  bestScore: number;
  bestTail: number;
  tailLength: number;
  gotForTail: number;
  lives: number;
  combo: OrbColor[];
  comboCount: number;
  magnetRatio: number;
  muted: boolean;
  skin: DragonSkinId;
  newSkinUnlocked: DragonSkinId | null;
  snapshot: RunSnapshot | null;
  distanceMeters: number;
}

export interface PersistentStats {
  bestClassic: number;
  bestZen: number;
  bestTail: number;
  totalStars: number;
  muted: boolean;
  mode: GameMode;
  skin: DragonSkinId;
}

export interface SkyPalette {
  top: string;
  mid: string;
  low: string;
  landFar: string;
  landNear: string;
  water: string;
  nightAlpha: number;
  moonAlpha: number; // 0 = below horizon, 1 = visible above horizon
  sunProgress: number; // 0..1 across sun arc (0 = sunrise left, 0.5 = noon, 1 = sunset right)
  sunElevation: number; // -1..1 (positive when sun is above horizon)
  moonProgress: number; // 0..1 across moon arc (0 = moonrise left, 0.5 = midnight, 1 = moonset right)
  moonElevation: number; // -1..1 (positive when moon is above horizon)
  daylight: number; // 0..1 smooth sky brightness driven by sun elevation
  isNight: boolean;
  phaseIndex: number;
}
