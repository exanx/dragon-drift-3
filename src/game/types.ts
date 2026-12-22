export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type GameMode = 'classic' | 'zen';

export type OrbColor = '#ffb347' | '#ff6f91' | '#6ee7d8';

export type CloudKind = 'mist' | 'thunder' | 'gale';

export type WeatherKind = 'clear' | 'petals' | 'snow' | 'rain' | 'fireflies';

export type DragonSkinId =
  | 'vermilion'
  | 'jade'
  | 'lotus'
  | 'indigo'
  | 'sun_phoenix'
  | 'frost_wyrm'
  | 'cloud_kirin'
  | 'eclipse_sovereign'
  | 'tempest_serpent'
  | 'sakura_spirit'
  | 'obsidian_oni'
  | 'coral_leviathan'
  | 'desert_sphinx'
  | 'forest_stag'
  | 'nebula_astral'
  | 'clockwork_drake'
  | 'origami_crane'
  | 'prismatic_celestial';

export type DragonShape =
  | 'classic'
  | 'phoenix'
  | 'crystal'
  | 'kirin'
  | 'eclipse'
  | 'tempest'
  | 'sakura'
  | 'oni'
  | 'leviathan'
  | 'sphinx'
  | 'dryad'
  | 'nebula'
  | 'clockwork'
  | 'origami'
  | 'prismatic';

export type DragonCoatTier = 'classic' | 'mythic';

export interface DragonSkin {
  id: DragonSkinId;
  name: string;
  unlockLight: number;
  tier: DragonCoatTier;
  shape: DragonShape;
  body: string;
  bodyShade: string;
  belly: string;
  crest: string;
  mane: string;
  horn: string;
  glow: string;
  accent?: string;
}

export const DRAGON_SKINS: readonly DragonSkin[] = [
  {
    id: 'vermilion',
    name: 'Vermilion',
    unlockLight: 0,
    tier: 'classic',
    shape: 'classic',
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
    tier: 'classic',
    shape: 'classic',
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
    tier: 'classic',
    shape: 'classic',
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
    tier: 'classic',
    shape: 'classic',
    body: '#3b4f9e',
    bodyShade: '#24326b',
    belly: '#e6f0ff',
    crest: '#bfe0ff',
    mane: '#8ea8ff',
    horn: '#e6f4ff',
    glow: 'rgba(191, 224, 255, 0.38)',
  },
  {
    id: 'sun_phoenix',
    name: 'Solar Phoenix',
    unlockLight: 150,
    tier: 'mythic',
    shape: 'phoenix',
    body: '#e85d22',
    bodyShade: '#9e2612',
    belly: '#fff1b8',
    crest: '#ffd24d',
    mane: '#ff9e2c',
    horn: '#fff4c7',
    glow: 'rgba(255, 196, 66, 0.48)',
    accent: '#fff6d6',
  },
  {
    id: 'frost_wyrm',
    name: 'Glacier Wyrm',
    unlockLight: 220,
    tier: 'mythic',
    shape: 'crystal',
    body: '#3d9ad1',
    bodyShade: '#1d4d82',
    belly: '#e8faff',
    crest: '#b9f3ff',
    mane: '#72d5ff',
    horn: '#eefcff',
    glow: 'rgba(148, 234, 255, 0.48)',
    accent: '#d9fbff',
  },
  {
    id: 'cloud_kirin',
    name: 'Imperial Kirin',
    unlockLight: 300,
    tier: 'mythic',
    shape: 'kirin',
    body: '#f2ead8',
    bodyShade: '#9c8b70',
    belly: '#fffdf5',
    crest: '#f0b849',
    mane: '#45bfa8',
    horn: '#ffd978',
    glow: 'rgba(255, 220, 130, 0.5)',
    accent: '#f087a6',
  },
  {
    id: 'eclipse_sovereign',
    name: 'Eclipse Sovereign',
    unlockLight: 400,
    tier: 'mythic',
    shape: 'eclipse',
    body: '#1b1433',
    bodyShade: '#0d081c',
    belly: '#f7d57a',
    crest: '#ffd15c',
    mane: '#7a45d6',
    horn: '#ffe28f',
    glow: 'rgba(255, 206, 86, 0.55)',
    accent: '#ffe9ab',
  },
  {
    id: 'tempest_serpent',
    name: 'Tempest Serpent',
    unlockLight: 480,
    tier: 'mythic',
    shape: 'tempest',
    body: '#2a4d7d',
    bodyShade: '#142647',
    belly: '#dcf4ff',
    crest: '#5ef2ff',
    mane: '#3ea4ff',
    horn: '#baf8ff',
    glow: 'rgba(94, 242, 255, 0.52)',
    accent: '#e8fcff',
  },
  {
    id: 'sakura_spirit',
    name: 'Sakura Kitsune',
    unlockLight: 560,
    tier: 'mythic',
    shape: 'sakura',
    body: '#faf0f4',
    bodyShade: '#c2839b',
    belly: '#fff9fb',
    crest: '#f7a1ba',
    mane: '#e65a86',
    horn: '#ffd691',
    glow: 'rgba(255, 168, 198, 0.52)',
    accent: '#d93d68',
  },
  {
    id: 'obsidian_oni',
    name: 'Crimson Oni',
    unlockLight: 650,
    tier: 'mythic',
    shape: 'oni',
    body: '#2c222e',
    bodyShade: '#160e19',
    belly: '#d9a46c',
    crest: '#d93232',
    mane: '#ff692e',
    horn: '#f2e0be',
    glow: 'rgba(255, 92, 56, 0.5)',
    accent: '#ffb357',
  },
  {
    id: 'coral_leviathan',
    name: 'Reef Leviathan',
    unlockLight: 750,
    tier: 'mythic',
    shape: 'leviathan',
    body: '#116d78',
    bodyShade: '#083a47',
    belly: '#d1fff7',
    crest: '#ff8a80',
    mane: '#42e6d6',
    horn: '#ffc4b8',
    glow: 'rgba(66, 230, 214, 0.52)',
    accent: '#ffe3dc',
  },
  {
    id: 'desert_sphinx',
    name: 'Sun Sphinx',
    unlockLight: 860,
    tier: 'mythic',
    shape: 'sphinx',
    body: '#d4a34a',
    bodyShade: '#82581d',
    belly: '#fff0c4',
    crest: '#2759a8',
    mane: '#1d458a',
    horn: '#ffd86b',
    glow: 'rgba(255, 212, 102, 0.52)',
    accent: '#5be0e8',
  },
  {
    id: 'forest_stag',
    name: 'Verdant Dryad',
    unlockLight: 980,
    tier: 'mythic',
    shape: 'dryad',
    body: '#2f6e49',
    bodyShade: '#19402a',
    belly: '#ebf5c9',
    crest: '#9be060',
    mane: '#5ea84f',
    horn: '#8a623c',
    glow: 'rgba(164, 232, 104, 0.48)',
    accent: '#ffe680',
  },
  {
    id: 'nebula_astral',
    name: 'Nebula Astral',
    unlockLight: 1100,
    tier: 'mythic',
    shape: 'nebula',
    body: '#48297a',
    bodyShade: '#201040',
    belly: '#f5e8ff',
    crest: '#ff70c8',
    mane: '#60e8ff',
    horn: '#e6d4ff',
    glow: 'rgba(196, 128, 255, 0.56)',
    accent: '#fff5b8',
  },
  {
    id: 'clockwork_drake',
    name: 'Brass Automaton',
    unlockLight: 1220,
    tier: 'mythic',
    shape: 'clockwork',
    body: '#b8823c',
    bodyShade: '#5c3b14',
    belly: '#f0d8a8',
    crest: '#5eb8a6',
    mane: '#418a7d',
    horn: '#e8c474',
    glow: 'rgba(255, 192, 78, 0.5)',
    accent: '#ffaa33',
  },
  {
    id: 'origami_crane',
    name: 'Folded Origami',
    unlockLight: 1360,
    tier: 'mythic',
    shape: 'origami',
    body: '#f7f0e3',
    bodyShade: '#c7baa3',
    belly: '#fffdf9',
    crest: '#d93832',
    mane: '#b82520',
    horn: '#f0c45e',
    glow: 'rgba(255, 224, 150, 0.46)',
    accent: '#4f5d75',
  },
  {
    id: 'prismatic_celestial',
    name: 'Prismatic Sovereign',
    unlockLight: 1500,
    tier: 'mythic',
    shape: 'prismatic',
    body: '#f5f0ff',
    bodyShade: '#9682c4',
    belly: '#ffffff',
    crest: '#ffd866',
    mane: '#8cf5e8',
    horn: '#ffe899',
    glow: 'rgba(255, 232, 168, 0.6)',
    accent: '#ff94c8',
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
