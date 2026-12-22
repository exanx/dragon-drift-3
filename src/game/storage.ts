import { DRAGON_SKINS, DragonSkinId, GameMode, PersistentStats } from './types';

const STORAGE_KEYS = {
  legacyBest: 'dd-best',
  bestClassic: 'dd-best-classic',
  bestZen: 'dd-best-zen',
  bestTail: 'dd-best-tail',
  totalStars: 'dd-total-stars',
  muted: 'dd-mute',
  mode: 'dd-mode',
  skin: 'dd-skin',
} as const;

function readStorage(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota or privacy errors
  }
}

function parseNonNegInt(raw: string | null): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function isValidSkin(value: string | null): value is DragonSkinId {
  return DRAGON_SKINS.some((s) => s.id === value);
}

export function loadPersistentStats(): PersistentStats {
  const legacyBest = parseNonNegInt(readStorage(STORAGE_KEYS.legacyBest));
  const storedClassic = parseNonNegInt(readStorage(STORAGE_KEYS.bestClassic));
  const bestClassic = Math.max(legacyBest, storedClassic);

  if (legacyBest > storedClassic) {
    writeStorage(STORAGE_KEYS.bestClassic, String(bestClassic));
  }

  const bestZen = parseNonNegInt(readStorage(STORAGE_KEYS.bestZen));
  const bestTail = parseNonNegInt(readStorage(STORAGE_KEYS.bestTail));
  const totalStars = parseNonNegInt(readStorage(STORAGE_KEYS.totalStars));
  const muted = readStorage(STORAGE_KEYS.muted) === '1';
  const rawMode = readStorage(STORAGE_KEYS.mode);
  const mode: GameMode = rawMode === 'zen' ? 'zen' : 'classic';
  const rawSkin = readStorage(STORAGE_KEYS.skin);
  let skin: DragonSkinId = isValidSkin(rawSkin) ? rawSkin : 'vermilion';

  const unlockRef = Math.max(bestClassic, bestZen);
  const skinDef = DRAGON_SKINS.find((s) => s.id === skin);
  if (!skinDef || unlockRef < skinDef.unlockLight) {
    skin = 'vermilion';
  }

  return {
    bestClassic,
    bestZen,
    bestTail,
    totalStars,
    muted,
    mode,
    skin,
  };
}

export function saveBestScore(mode: GameMode, score: number): void {
  const clean = Math.max(0, Math.floor(score));
  if (mode === 'classic') {
    writeStorage(STORAGE_KEYS.bestClassic, String(clean));
    writeStorage(STORAGE_KEYS.legacyBest, String(clean));
  } else {
    writeStorage(STORAGE_KEYS.bestZen, String(clean));
  }
}

export function saveBestTail(tail: number): void {
  writeStorage(STORAGE_KEYS.bestTail, String(Math.max(0, Math.floor(tail))));
}

export function saveTotalStars(total: number): void {
  writeStorage(STORAGE_KEYS.totalStars, String(Math.max(0, Math.floor(total))));
}

export function saveMuted(muted: boolean): void {
  writeStorage(STORAGE_KEYS.muted, muted ? '1' : '0');
}

export function saveMode(mode: GameMode): void {
  writeStorage(STORAGE_KEYS.mode, mode);
}

export function saveSkin(skin: DragonSkinId): void {
  writeStorage(STORAGE_KEYS.skin, skin);
}
