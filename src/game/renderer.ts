import { computeDragonX, getSkinById, sampleTrail, seededRand } from './rules';
import {
  ActiveBiome,
  ActiveSpectacle,
  ArchitectureTheme,
  FAR_MOUNTAIN_STAGE_SPAN,
  FAR_SCROLL_SPEED,
  getActiveBiome,
  getActiveSpectacle,
  getArchitectureForStage,
  getTerrainForStage,
  NEAR_SCROLL_SPEED,
  STAGE_DURATION_TICKS,
  TerrainStyle,
} from './scenery';
import {
  DragonSkinId,
  MAX_VISIBLE_TAIL_EXTRA,
  OrbColor,
  SimState,
  StormCloud,
  WeatherKind,
  WORLD_HEIGHT,
} from './types';

interface PooledSpark {
  active: boolean;
  x: number;
  y: number;
  dx: number;
  dy: number;
  size: number;
  life: number;
  maxLife: number;
  col: string;
  gravity: number;
}

interface PooledRing {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  col: string;
  lineWidth: number;
}

interface PooledText {
  active: boolean;
  x: number;
  y: number;
  dy: number;
  text: string;
  col: string;
  life: number;
  maxLife: number;
  size: number;
}

interface TouchRipple {
  active: boolean;
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

interface GaleWarning {
  y: number;
  life: number;
  maxLife: number;
}

const SPARK_POOL_SIZE = 180;
const RING_POOL_SIZE = 24;
const TEXT_POOL_SIZE = 24;
const RIPPLE_POOL_SIZE = 6;

function wrap(v: number, m: number): number {
  return ((v % m) + m) % m;
}

function parseRgb(color: string): [number, number, number] {
  const m = color.match(/\d+/g);
  if (m && m.length >= 3) {
    return [Number(m[0]), Number(m[1]), Number(m[2])];
  }
  const hex = color.replace('#', '');
  if (hex.length === 6) {
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ];
  }
  return [40, 28, 60];
}

function blendRgb(base: string, target: string, amount: number): string {
  const t = Math.max(0, Math.min(1, amount));
  const [r1, g1, b1] = parseRgb(base);
  const [r2, g2, b2] = parseRgb(target);
  return `rgb(${Math.round(r1 + (r2 - r1) * t)},${Math.round(g1 + (g2 - g1) * t)},${Math.round(b1 + (b2 - b1) * t)})`;
}

const FAR_TERRAIN_BLEND_SPAN = 420; // Wide spatial blend for serene, gradual horizon transitions
const SPIRE_STEP = 86;
const FJORD_STEP = 112;
const ANDES_STEP = 96;
const HIMALAYA_STEP = 94;

function smooth01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function sampleTerrainY(worldX: number, style: TerrainStyle, seed: number): number {
  if (style === 'himalaya') {
    // Sweeping jagged Himalayan ridge line with soaring asymmetric snow peaks
    const f = worldX / HIMALAYA_STEP;
    const i = Math.floor(f);
    const u = f - i;
    const skew = 0.42 + seededRand(i, 13, seed) * 0.16;
    const dist = u < skew ? (skew - u) / skew : (u - skew) / (1 - skew);
    const peak = Math.pow(Math.max(0, 1 - dist), 0.88);
    const shoulder = Math.sin(u * Math.PI * 3 + i) * 7 * (1 - peak);
    const h = 96 + seededRand(i, 1, seed) * 126;
    const ridgeBase = 514 - (0.5 + 0.5 * Math.sin(worldX * 0.008 + seed * 0.21)) * 16;
    return ridgeBase - peak * h + shoulder;
  }
  if (style === 'bosphorus') {
    // Gentle rolling strait shores arching calmly above the Bosphorus channel
    const w1 = (0.5 + 0.5 * Math.sin(worldX * 0.0072 + seed * 0.17)) * 42;
    const w2 = (0.5 + 0.5 * Math.cos(worldX * 0.018 + seed * 0.29)) * 16;
    return 534 - w1 - w2;
  }
  if (style === 'lagoon') {
    // Very low distant Venetian barrier islands hugging a calm mirrored lagoon
    const step = 200;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    const hasBank = seededRand(i, 29, seed) > 0.34;
    const mound = hasBank ? Math.pow(Math.max(0, 1 - Math.abs(u - 0.5) / 0.42), 1.6) : 0;
    const h = 14 + seededRand(i, 1, seed) * 20;
    return 552 - mound * h;
  }
  if (style === 'kasbah_hills') {
    // Dry terraced Atlas foothills and broad desert ridges
    const step = 148;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    let ridge = 0;
    if (u >= 0.26 && u <= 0.74) ridge = 1;
    else if (u > 0.08 && u < 0.26) ridge = smooth01((u - 0.08) / 0.18);
    else if (u > 0.74 && u < 0.92) ridge = smooth01((0.92 - u) / 0.18);
    const h = 34 + seededRand(i, 1, seed) * 58;
    const base = 524 - (0.5 + 0.5 * Math.sin(worldX * 0.01 + seed * 0.19)) * 12;
    return base - ridge * h;
  }
  if (style === 'salt_flats') {
    // Vast glass-flat horizon with rare whisper-low distant volcanic domes
    const step = 280;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    const hasPeak = seededRand(i, 41, seed) > 0.62;
    const dome = hasPeak ? Math.pow(Math.max(0, 1 - Math.abs(u - 0.5) / 0.3), 1.8) : 0;
    const h = 14 + seededRand(i, 1, seed) * 24;
    return 558 - dome * h;
  }
  if (style === 'redwoods') {
    // Soft undulating coastal ridge behind giant vertical redwood trunks
    const w1 = (0.5 + 0.5 * Math.sin(worldX * 0.009 + seed * 0.14)) * 38;
    const w2 = (0.5 + 0.5 * Math.cos(worldX * 0.024 + seed * 0.31)) * 18;
    const w3 = (0.5 + 0.5 * Math.sin(worldX * 0.052 - seed * 0.2)) * 8;
    return 526 - w1 - w2 - w3;
  }
  if (style === 'basalt_coast') {
    // Stepped angular headland cliffs and stark vertical sea stacks
    const step = 126;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    const hasStack = seededRand(i, 43, seed) > 0.28;
    let stack = 0;
    if (hasStack) {
      if (u >= 0.28 && u <= 0.72) stack = 1;
      else if (u > 0.19 && u < 0.28) stack = smooth01((u - 0.19) / 0.09);
      else if (u > 0.72 && u < 0.81) stack = smooth01((0.81 - u) / 0.09);
    }
    const notch = seededRand(i, 47, seed) > 0.5 ? 0.78 : 1;
    const h = 58 + seededRand(i, 1, seed) * 86;
    return 548 - stack * notch * h;
  }
  if (style === 'taiga') {
    // Calm rolling subarctic hills fading into wide tundra horizons
    const w1 = (0.5 + 0.5 * Math.sin(worldX * 0.0068 + seed * 0.23)) * 34;
    const w2 = (0.5 + 0.5 * Math.cos(worldX * 0.017 - seed * 0.19)) * 14;
    return 534 - w1 - w2;
  }
  if (style === 'islands') {
    // Low calm ocean broken by irregularly spaced distant volcanic island humps
    const step = 190;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    const hasIsland = seededRand(i, 31, seed) > 0.38;
    const dome = hasIsland ? Math.pow(Math.max(0, 1 - Math.abs(u - 0.5) / 0.36), 1.45) : 0;
    const h = 24 + seededRand(i, 1, seed) * 62;
    const sea = 550 + Math.sin(worldX * 0.014 + seed * 0.1) * 4;
    return sea - dome * h;
  }
  if (style === 'desert_mesa') {
    // Wide flat desert plain with rare stark flat-topped mesas
    const step = 210;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    const hasMesa = seededRand(i, 37, seed) > 0.58;
    let mesa = 0;
    if (hasMesa) {
      if (u >= 0.28 && u <= 0.72) mesa = 1;
      else if (u > 0.14 && u < 0.28) mesa = smooth01((u - 0.14) / 0.14);
      else if (u > 0.72 && u < 0.86) mesa = smooth01((0.86 - u) / 0.14);
    }
    const base = 532 + Math.sin(worldX * 0.008 + seed * 0.15) * 6;
    const h = 38 + seededRand(i, 1, seed) * 56;
    return base - mesa * h;
  }
  if (style === 'farmland') {
    // Gentle wide agricultural patchwork swells
    const w1 = (0.5 + 0.5 * Math.sin(worldX * 0.0055 + seed * 0.12)) * 32;
    const w2 = (0.5 + 0.5 * Math.cos(worldX * 0.014 + seed * 0.33)) * 12;
    return 540 - w1 - w2;
  }
  if (style === 'battlefield') {
    // Low scarred earth ridges and gentle sunken barrows
    const w1 = (0.5 + 0.5 * Math.sin(worldX * 0.009 + seed * 0.21)) * 28;
    const w2 = (0.5 + 0.5 * Math.cos(worldX * 0.025 + seed * 0.43)) * 12;
    const scar = Math.sin(worldX * 0.048 - seed * 0.3) * 4;
    return 534 - w1 - w2 + scar;
  }
  if (style === 'meadow') {
    // Broad peaceful pastoral slopes (windmill meadows & autumn valley)
    const w1 = (0.5 + 0.5 * Math.sin(worldX * 0.0065 + seed * 0.14)) * 44;
    const w2 = (0.5 + 0.5 * Math.sin(worldX * 0.015 + seed * 0.36)) * 16;
    return 534 - w1 - w2;
  }
  if (style === 'caldera') {
    // Jagged dark volcanic crater rim with flat sunken lava basin stretches
    const step = 184;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    const rim = Math.max(0, 1 - Math.abs(u - 0.5) / 0.46);
    const jagged = 0.85 + 0.15 * Math.sin(worldX * 0.08 + i * 3.1);
    const profile = Math.pow(Math.min(rim, 0.82) / 0.82, 1.15);
    const h = 58 + seededRand(i, 1, seed) * 94;
    const base = 538 - (0.5 + 0.5 * Math.cos(worldX * 0.01 + seed * 0.18)) * 10;
    return base - profile * jagged * h;
  }
  if (style === 'swamp') {
    // Very low misty bayou bank with soft cypress tree-line swells
    const w1 = (0.5 + 0.5 * Math.sin(worldX * 0.012 + seed * 0.27)) * 18;
    const w2 = (0.5 + 0.5 * Math.cos(worldX * 0.034 + seed * 0.61)) * 9;
    return 546 - w1 - w2;
  }
  if (style === 'marsh') {
    // Wide open flooded wetlands framed by soft distant ridges
    const w1 = (0.5 + 0.5 * Math.sin(worldX * 0.0075 + seed * 0.19)) * 30;
    const w2 = Math.sin(worldX * 0.022 - seed * 0.11) * 7;
    return 544 - w1 + w2;
  }
  if (style === 'canyon') {
    // Dramatic flat-topped red-rock sandstone canyon walls & wide mesas (Petra & Red Canyon)
    const step = 156;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    let butte = 0;
    if (u >= 0.2 && u <= 0.8) butte = 1;
    else if (u > 0.08 && u < 0.2) butte = smooth01((u - 0.08) / 0.12);
    else if (u > 0.8 && u < 0.92) butte = smooth01((0.92 - u) / 0.12);
    const shelf = 0.72 + (seededRand(i, 19, seed) > 0.45 ? 0.28 : 0);
    const base = 524 - (0.5 + 0.5 * Math.sin(worldX * 0.011 + seed * 0.12)) * 12;
    const h = 58 + seededRand(i, 1, seed) * 68;
    return base - butte * shelf * h;
  }
  if (style === 'glacier') {
    // Jagged angular Arctic icebergs & crystal glacial walls
    const step = 104;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    const tri = Math.max(0, 1 - Math.abs(u - 0.5) / 0.44);
    const ridge = Math.pow(tri, 0.78);
    const h = 48 + seededRand(i, 1, seed) * 102;
    const sea = 548 - (0.5 + 0.5 * Math.cos(worldX * 0.015 + seed * 0.2)) * 6;
    return sea - ridge * h;
  }
  if (style === 'palace_hills') {
    // Soft serene North Indian river valley hills
    const w1 = (0.5 + 0.5 * Math.sin(worldX * 0.008 + seed * 0.15)) * 46;
    const w2 = (0.5 + 0.5 * Math.cos(worldX * 0.02 + seed * 0.3)) * 18;
    return 534 - w1 - w2;
  }
  if (style === 'desert_steppe') {
    // Wide Mesopotamian stepped plateau & sweeping low horizon
    const w1 = Math.sin(worldX * 0.007 + seed * 0.1) * 24;
    const w2 = Math.cos(worldX * 0.016 - seed * 0.25) * 11;
    return 516 - Math.abs(w1 * 0.5) - w2 * 0.5;
  }
  if (style === 'roman_hills') {
    // Graceful rolling Seven Hills of Rome
    const w1 = (0.5 + 0.5 * Math.sin(worldX * 0.012 + seed * 0.2)) * 52;
    const w2 = (0.5 + 0.5 * Math.sin(worldX * 0.026 + seed * 0.5)) * 14;
    return 532 - w1 - w2;
  }
  if (style === 'ocean') {
    // Low, serene rolling open-ocean swell horizon so jumping dolphins shine in clear sky
    return (
      550 +
      Math.sin(worldX * 0.014 + seed * 0.1) * 5 +
      Math.sin(worldX * 0.031 - seed * 0.05) * 2.5
    );
  }
  if (style === 'dunes') {
    // Sweeping sinuous Egyptian desert sand dunes
    const w1 = Math.sin(worldX * 0.0085 + seed * 0.2) * 34;
    const w2 = Math.sin(worldX * 0.019 + seed * 0.7) * 16;
    const w3 = Math.cos(worldX * 0.0042 - seed * 0.1) * 12;
    return 508 - Math.abs(w1 * 0.45 + w2 * 0.25) - w1 * 0.35 + w3 * 0.45;
  }
  if (style === 'savanna') {
    // Broad African flat-topped mesas & wide open savanna plains
    const step = 180;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    const hasMesa = seededRand(i, 7, seed) > 0.32;
    let mesa = 0;
    if (hasMesa) {
      if (u >= 0.24 && u <= 0.76) mesa = 1;
      else if (u > 0.1 && u < 0.24) mesa = smooth01((u - 0.1) / 0.14);
      else if (u > 0.76 && u < 0.9) mesa = smooth01((0.9 - u) / 0.14);
    }
    const plainBase = 528 - (0.5 + 0.5 * Math.sin(worldX * 0.007 + seed * 0.1)) * 10;
    const mesaH = 38 + seededRand(i, 1, seed) * 48;
    return plainBase - mesa * mesaH;
  }
  if (style === 'volcano') {
    // Lush Mesoamerican lowland with occasional grand misty volcano cone
    const step = 220;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    const dist = Math.abs(u - 0.5);
    const cone = Math.max(0, 1 - dist / 0.44);
    const craterFlat = Math.min(cone, 0.91) / 0.91;
    const profile = Math.pow(craterFlat, 1.35);
    const isTall = seededRand(i, 11, seed) > 0.3;
    const peakH = isTall ? 105 + seededRand(i, 1, seed) * 62 : 42 + seededRand(i, 1, seed) * 32;
    const canopyBase = 524 - (0.5 + 0.5 * Math.sin(worldX * 0.018 + seed * 0.15)) * 14;
    return canopyBase - profile * peakH;
  }
  if (style === 'aegean') {
    // Graceful Mediterranean rocky coastal headlands sloping into calm bays
    const step = 136;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    const mound = Math.pow(0.5 - 0.5 * Math.cos(u * Math.PI * 2), 0.95);
    const peakH = 44 + seededRand(i, 1, seed) * 76;
    const bayBase = 536 - (0.5 + 0.5 * Math.cos(worldX * 0.012 + seed * 0.2)) * 10;
    return bayBase - mound * peakH;
  }
  if (style === 'jungle') {
    // Dense undulating Angkor tropical canopy hills
    const w1 = (0.5 + 0.5 * Math.sin(worldX * 0.011 + seed * 0.18)) * 42;
    const w2 = (0.5 + 0.5 * Math.sin(worldX * 0.032 + seed * 0.42)) * 16;
    const w3 = (0.5 + 0.5 * Math.cos(worldX * 0.058 + seed * 0.9)) * 7;
    return 534 - w1 - w2 - w3;
  }
  if (style === 'fjord') {
    // Dramatic steep-walled Nordic fjord peaks & deep glacial valleys
    const f = worldX / FJORD_STEP;
    const i = Math.floor(f);
    const u = f - i;
    const tri = Math.max(0, 1 - Math.abs(u - 0.5) / 0.46);
    const ridge = Math.pow(tri, 0.92);
    const peakH = 78 + seededRand(i, 1, seed) * 124;
    const seaBase = 538 - (0.5 + 0.5 * Math.sin(worldX * 0.009 + seed * 0.11)) * 12;
    return seaBase - ridge * peakH;
  }
  if (style === 'andes') {
    // Soaring angular Andean peaks (Machu Picchu backdrop)
    const f = worldX / ANDES_STEP;
    const i = Math.floor(f);
    const u = f - i;
    const tri = Math.max(0, 1 - Math.abs(u - 0.5) / 0.48);
    const peak = Math.pow(tri, 1.05);
    const peakH = 92 + seededRand(i, 1, seed) * 128;
    const ridgeBase = 516 - (0.5 + 0.5 * Math.cos(worldX * 0.012 + seed * 0.23)) * 18;
    return ridgeBase - peak * peakH;
  }
  if (style === 'karst') {
    const step = 74;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    const dome = Math.pow(0.5 - 0.5 * Math.cos(u * Math.PI * 2), 1.3);
    const peakH = 68 + seededRand(i, 1, seed) * 136;
    const base = 520 - (0.5 + 0.5 * Math.sin(worldX * 0.011 + seed * 0.13)) * 16;
    return base - dome * peakH;
  }
  if (style === 'spires') {
    const f = worldX / SPIRE_STEP;
    const i = Math.floor(f);
    const u = f - i;
    const tri = Math.max(0, 1 - Math.abs(u - 0.5) / 0.42);
    const spire = Math.pow(tri, 1.15);
    const peakH = 85 + seededRand(i, 1, seed) * 148;
    const valleyBase = 524 - (0.5 + 0.5 * Math.sin(worldX * 0.014)) * 20;
    return valleyBase - spire * peakH;
  }
  if (style === 'terraced') {
    const step = 92;
    const f = worldX / step;
    const i = Math.floor(f);
    const u = f - i;
    let terrace = 0;
    if (u >= 0.32 && u <= 0.68) {
      terrace = 1;
    } else if (u > 0.12 && u < 0.32) {
      terrace = smooth01((u - 0.12) / 0.2);
    } else if (u > 0.68 && u < 0.88) {
      terrace = smooth01((0.88 - u) / 0.2);
    }
    const base = 528 - (0.5 + 0.5 * Math.cos(worldX * 0.009 + seed * 0.17)) * 12;
    const peakH = 54 + seededRand(i, 1, seed) * 94;
    return base - terrace * peakH;
  }
  // Rolling silk hills
  const step = 108;
  const f = worldX / step;
  const i = Math.floor(f);
  const u = f - i;
  const ease = 0.5 - 0.5 * Math.cos(u * Math.PI);
  const y0 = 468 - seededRand(i, 1, seed) * 96;
  const y1 = 468 - seededRand(i + 1, 1, seed) * 96;
  return y0 * (1 - ease) + y1 * ease;
}

/**
 * Time-invariant world-space height query for the single far-horizon silhouette layer.
 * Realm transitions are strictly anchored in world X so visible peaks never morph or bob.
 */
function sampleFarMountainY(worldX: number, seed: number): number {
  const safeX = Math.max(0, worldX);
  const stage = Math.floor(safeX / FAR_MOUNTAIN_STAGE_SPAN);
  const localX = safeX - stage * FAR_MOUNTAIN_STAGE_SPAN;
  const styleA = getTerrainForStage(stage, seed);
  const yA = sampleTerrainY(safeX, styleA, seed);
  const blendStart = FAR_MOUNTAIN_STAGE_SPAN - FAR_TERRAIN_BLEND_SPAN;
  if (localX <= blendStart) {
    return yA;
  }
  const styleB = getTerrainForStage(stage + 1, seed);
  if (styleB === styleA) {
    return yA;
  }
  const t = smooth01((localX - blendStart) / FAR_TERRAIN_BLEND_SPAN);
  const yB = sampleTerrainY(safeX, styleB, seed);
  return yA * (1 - t) + yB * t;
}

/** Returns cell step size for sharp-peaked terrains so exact apex vertices can be injected. */
function getSharpPeakStep(worldX: number, seed: number): number | null {
  const stage = Math.max(0, Math.floor(worldX / FAR_MOUNTAIN_STAGE_SPAN));
  const a = getTerrainForStage(stage, seed);
  const b = getTerrainForStage(stage + 1, seed);
  if (a === 'spires' || b === 'spires') return SPIRE_STEP;
  if (a === 'fjord' || b === 'fjord') return FJORD_STEP;
  if (a === 'andes' || b === 'andes') return ANDES_STEP;
  if (a === 'himalaya' || b === 'himalaya') return HIMALAYA_STEP;
  return null;
}

export class DragonRenderer {
  private sparks: PooledSpark[];
  private sparkCursor = 0;
  private rings: PooledRing[];
  private ringCursor = 0;
  private texts: PooledText[];
  private textCursor = 0;
  private ripples: TouchRipple[];
  private rippleCursor = 0;
  private galeWarnings: GaleWarning[] = [];
  private blinkTimer = 140;
  private blinkFrame = 0;
  private glowCache = new Map<string, HTMLCanvasElement>();
  private skyGrad: CanvasGradient | null = null;
  private skyGradKey = '';
  private cirrusGrad: CanvasGradient | null = null;
  private cirrusGradKey = '';
  private mountainGrad: CanvasGradient | null = null;
  private mountainGradKey = '';
  private mistGrad: CanvasGradient | null = null;
  private mistGradKey = '';
  private waterDepthGrad: CanvasGradient | null = null;
  private galeGrad: CanvasGradient | null = null;
  private galeGradWidth = -1;
  private cachedStarSeed = Number.NaN;
  private cachedStars: { xNorm: number; y: number; r: number; phase: number }[] = [];
  private cachedWeatherSeed = Number.NaN;
  private cachedWeather: { xNorm: number; yNorm: number }[] = [];

  constructor() {
    this.sparks = Array.from({ length: SPARK_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      dx: 0,
      dy: 0,
      size: 2,
      life: 0,
      maxLife: 40,
      col: '#fff',
      gravity: 0,
    }));

    this.rings = Array.from({ length: RING_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      radius: 8,
      maxRadius: 60,
      life: 0,
      maxLife: 28,
      col: '#fff',
      lineWidth: 2,
    }));

    this.texts = Array.from({ length: TEXT_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      dy: -0.9,
      text: '',
      col: '#fff',
      life: 0,
      maxLife: 45,
      size: 16,
    }));

    this.ripples = Array.from({ length: RIPPLE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      life: 0,
      maxLife: 26,
    }));
  }

  private getGlowSprite(color: string): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const existing = this.glowCache.get(color);
    if (existing) return existing;

    const size = 96;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    if (!gctx) return null;

    const half = size / 2;
    const grad = gctx.createRadialGradient(half, half, 4, half, half, half);
    grad.addColorStop(0, color);
    grad.addColorStop(0.45, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    gctx.fillStyle = grad;
    gctx.globalAlpha = 1;
    gctx.fillRect(0, 0, size, size);

    // Smooth falloff mask for crisp soft halo
    const soft = gctx.createRadialGradient(half, half, 2, half, half, half);
    soft.addColorStop(0, 'rgba(255,255,255,1)');
    soft.addColorStop(0.38, 'rgba(255,255,255,0.46)');
    soft.addColorStop(1, 'rgba(255,255,255,0)');
    gctx.globalCompositeOperation = 'destination-in';
    gctx.fillStyle = soft;
    gctx.fillRect(0, 0, size, size);

    this.glowCache.set(color, c);
    return c;
  }

  private drawGlow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, alpha = 0.65): void {
    const sprite = this.getGlowSprite(color);
    if (!sprite) return;
    const prevAlpha = ctx.globalAlpha;
    ctx.globalAlpha = prevAlpha * alpha;
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
    ctx.globalAlpha = prevAlpha;
  }

  public clearEffects(): void {
    for (const s of this.sparks) s.active = false;
    for (const r of this.rings) r.active = false;
    for (const t of this.texts) t.active = false;
    for (const rp of this.ripples) rp.active = false;
    this.galeWarnings = [];
  }

  public dispose(): void {
    this.clearEffects();
    this.glowCache.clear();
    this.skyGrad = null;
    this.skyGradKey = '';
    this.cirrusGrad = null;
    this.cirrusGradKey = '';
    this.mountainGrad = null;
    this.mountainGradKey = '';
    this.mistGrad = null;
    this.mistGradKey = '';
    this.waterDepthGrad = null;
    this.galeGrad = null;
    this.galeGradWidth = -1;
  }

  public spawnBurst(x: number, y: number, col: string, count: number, speed = 3.2): void {
    for (let i = 0; i < count; i++) {
      const s = this.sparks[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % SPARK_POOL_SIZE;
      const angle = (Math.PI * 2 * i) / Math.max(1, count) + (Math.random() - 0.5) * 0.6;
      const mag = (0.35 + Math.random() * 0.85) * speed;
      s.active = true;
      s.x = x;
      s.y = y;
      s.dx = Math.cos(angle) * mag;
      s.dy = Math.sin(angle) * mag;
      s.size = 1.8 + Math.random() * 2.4;
      s.maxLife = 26 + Math.random() * 24;
      s.life = s.maxLife;
      s.col = col;
      s.gravity = 0.028;
    }
  }

  public spawnRing(x: number, y: number, col: string, maxRadius = 68, lineWidth = 2.6): void {
    const r = this.rings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % RING_POOL_SIZE;
    r.active = true;
    r.x = x;
    r.y = y;
    r.radius = 8;
    r.maxRadius = maxRadius;
    r.maxLife = 30;
    r.life = r.maxLife;
    r.col = col;
    r.lineWidth = lineWidth;
  }

  public spawnFloatingText(x: number, y: number, text: string, col: string, size = 16): void {
    const t = this.texts[this.textCursor];
    this.textCursor = (this.textCursor + 1) % TEXT_POOL_SIZE;
    t.active = true;
    t.x = x;
    t.y = y;
    t.dy = -1.05;
    t.text = text;
    t.col = col;
    t.maxLife = 50;
    t.life = t.maxLife;
    t.size = size;
  }

  public spawnTouchRipple(x: number, y: number): void {
    const rp = this.ripples[this.rippleCursor];
    this.rippleCursor = (this.rippleCursor + 1) % RIPPLE_POOL_SIZE;
    rp.active = true;
    rp.x = x;
    rp.y = y;
    rp.maxLife = 24;
    rp.life = rp.maxLife;
  }

  public spawnGaleWarning(y: number): void {
    this.galeWarnings.push({ y, life: 42, maxLife: 42 });
  }

  public tickEffects(dtScale: number): void {
    for (const s of this.sparks) {
      if (!s.active) continue;
      s.x += s.dx * dtScale;
      s.y += s.dy * dtScale;
      s.dy += s.gravity * dtScale;
      s.dx *= 0.985;
      s.life -= dtScale;
      if (s.life <= 0) s.active = false;
    }

    for (const r of this.rings) {
      if (!r.active) continue;
      const progress = 1 - r.life / r.maxLife;
      r.radius = 8 + (r.maxRadius - 8) * (1 - (1 - progress) * (1 - progress));
      r.life -= dtScale;
      if (r.life <= 0) r.active = false;
    }

    for (const t of this.texts) {
      if (!t.active) continue;
      t.y += t.dy * dtScale;
      t.dy *= 0.96;
      t.life -= dtScale;
      if (t.life <= 0) t.active = false;
    }

    for (const rp of this.ripples) {
      if (!rp.active) continue;
      rp.life -= dtScale;
      if (rp.life <= 0) rp.active = false;
    }

    for (let i = this.galeWarnings.length - 1; i >= 0; i--) {
      this.galeWarnings[i].life -= dtScale;
      if (this.galeWarnings[i].life <= 0) {
        this.galeWarnings.splice(i, 1);
      }
    }

    if (--this.blinkTimer <= 0) {
      this.blinkFrame = 8;
      this.blinkTimer = 150 + Math.random() * 140;
    } else if (this.blinkFrame > 0) {
      this.blinkFrame -= 1;
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    worldWidth: number,
    state: SimState,
    options: {
      isTitle: boolean;
      hold: boolean;
      skinId: DragonSkinId;
      sceneryTick: number;
      shakeX: number;
      shakeY: number;
      dragonOffsetX?: number;
      dragonOffsetY?: number;
    }
  ): void {
    const tick = options.sceneryTick;
    const biome = getActiveBiome(tick, state.seed, options.isTitle);
    const sky = biome.palette;
    const spectacle = getActiveSpectacle(tick, state.seed);
    const baseDragonX = options.isTitle ? worldWidth * 0.5 : computeDragonX(worldWidth);
    const baseDragonY = options.isTitle
      ? WORLD_HEIGHT * 0.44 + Math.sin(tick * 0.028) * 26 + Math.sin(tick * 0.056) * 6
      : state.y;
    const dragonX = baseDragonX + (options.dragonOffsetX ?? 0);
    const dragonY = baseDragonY + (options.dragonOffsetY ?? 0);

    ctx.save();
    ctx.translate(options.shakeX, options.shakeY);

    // 1. Painterly cycling sky gradient (cached per palette state)
    const skyKey = `${sky.top}|${sky.mid}|${sky.low}`;
    if (!this.skyGrad || this.skyGradKey !== skyKey) {
      const grad = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
      grad.addColorStop(0, sky.top);
      grad.addColorStop(0.54, sky.mid);
      grad.addColorStop(1, sky.low);
      this.skyGrad = grad;
      this.skyGradKey = skyKey;
    }
    ctx.fillStyle = this.skyGrad;
    ctx.fillRect(-16, -16, worldWidth + 32, WORLD_HEIGHT + 32);

    // 2. Twinkling celestial stars (cached anchors eliminate per-frame seededRand cost on Android)
    const starAlpha = smooth01((sky.nightAlpha - 0.16) / 0.64);
    if (starAlpha > 0.01) {
      if (this.cachedStarSeed !== state.seed) {
        this.cachedStarSeed = state.seed;
        this.cachedStars = Array.from({ length: 95 }, (_, i) => ({
          xNorm: seededRand(i, 4, state.seed),
          y: seededRand(i, 5, state.seed) * (WORLD_HEIGHT * 0.7),
          r: seededRand(i, 6, state.seed) * 1.15 + 0.42,
          phase: i * 2.1,
        }));
      }
      const maxStars = worldWidth <= 440 ? 58 : 95;
      const starCount = Math.min(maxStars, Math.floor(worldWidth * 0.14) + 28);
      ctx.fillStyle = '#fff9eb';
      for (let i = 0; i < starCount; i++) {
        const st = this.cachedStars[i];
        const sx = wrap(st.xNorm * (worldWidth + 60) - tick * 0.06, worldWidth + 60) - 30;
        const twinkle = 0.5 + 0.5 * Math.sin(tick * 0.04 + st.phase);
        ctx.globalAlpha = starAlpha * twinkle * (1 - st.y / (WORLD_HEIGHT * 0.86));
        ctx.beginPath();
        ctx.arc(sx, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // 3. Opposing Sun & Moon orbital arcs behind clouds & mountains
    const horizonY = WORLD_HEIGHT * 0.8;
    const arcHeight = WORLD_HEIGHT * 0.63;
    const sunX = 52 + (worldWidth - 104) * sky.sunProgress;
    const sunY = horizonY - arcHeight * sky.sunElevation;
    const moonX = 52 + (worldWidth - 104) * sky.moonProgress;
    const moonY = horizonY - arcHeight * sky.moonElevation;
    const sunAlpha = smooth01((sky.sunElevation + 0.16) / 0.24);
    const moonAlpha = sky.moonAlpha;

    // Warm horizon glow bloom tracking the rising or setting sun (fixed cache key prevents memory churn)
    const horizonGlowStrength =
      sky.sunElevation > -0.35 && sky.sunElevation < 0.75
        ? Math.sin(smooth01((sky.sunElevation + 0.35) / 1.1) * Math.PI)
        : 0;
    if (horizonGlowStrength > 0.02) {
      const glowRadius = Math.min(340, worldWidth * 0.65);
      const glowY = Math.min(horizonY + 12, Math.max(sunY + 18, horizonY - 60));
      this.drawGlow(ctx, sunX, glowY, glowRadius, '#ffb46e', horizonGlowStrength * 0.46);
    }

    if (sunAlpha > 0.01) {
      const warmth = 1 - smooth01((sky.sunElevation - 0.05) / 0.55);
      const diskColor = blendRgb('#fff6d6', '#ffb46e', warmth * 0.65);
      ctx.globalAlpha = 0.94 * sunAlpha;
      this.drawGlow(ctx, sunX, sunY, 96, '#fff6d6', 0.44 * (1 - warmth * 0.5));
      if (warmth > 0.02) {
        this.drawGlow(ctx, sunX, sunY, 96, '#ffb46e', 0.44 * warmth);
      }
      ctx.fillStyle = diskColor;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 252, 240, 0.42)';
      ctx.beginPath();
      ctx.arc(sunX - 5, sunY - 5, 16, 0, Math.PI * 2);
      ctx.fill();
    }

    if (moonAlpha > 0.01) {
      ctx.globalAlpha = 0.92 * moonAlpha;
      this.drawGlow(ctx, moonX, moonY, 84, '#c8dcff', 0.36);
      ctx.fillStyle = '#e8eeff';
      ctx.beginPath();
      ctx.arc(moonX, moonY, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(156, 170, 214, 0.42)';
      ctx.beginPath();
      ctx.arc(moonX - 7, moonY - 5, 5.5, 0, Math.PI * 2);
      ctx.moveTo(moonX + 11.8, moonY + 6);
      ctx.arc(moonX + 8, moonY + 6, 3.8, 0, Math.PI * 2);
      ctx.moveTo(moonX + 5.6, moonY - 9);
      ctx.arc(moonX + 3, moonY - 9, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 4. Deep-sky occasional spectacles (Aurora ribbon, Shooting stars — fade gracefully in daylight)
    if (spectacle && (spectacle.kind === 'aurora' || (spectacle.kind === 'shooting_star' && sky.nightAlpha > 0.32))) {
      this.drawSpectacle(ctx, worldWidth, tick, spectacle, biome);
    }

    // 5. Soft distant horizon cirrus ribbons (opaque sky-matched gradient so sun/moon cleanly tuck behind)
    this.drawCirrusClouds(ctx, worldWidth, tick, biome);

    // 6. Far mountains (100% opaque sky-matched gradient so sun, moon, halo & stars never bleed through)
    this.drawFarMountains(ctx, worldWidth, tick, state.seed, biome);

    // 7. Mid-sky spectacles (Migrating cranes & warm lantern clusters behind near hills)
    if (spectacle && (spectacle.kind === 'cranes' || spectacle.kind === 'lantern_cluster')) {
      this.drawSpectacle(ctx, worldWidth, tick, spectacle, biome);
    }

    // 8. Distant atmospheric floating Sky Lanterns
    this.drawBackgroundLanterns(ctx, worldWidth, tick, state.seed, sky.nightAlpha);

    // 9. Near parallax silhouettes (4 architecture themes) & reflective bottom water
    this.drawNearLandscapeAndWater(ctx, worldWidth, tick, state.seed, biome, spectacle);

    // 10. Ambient biome weather (petals / snow / rain / fireflies)
    this.drawWeather(ctx, worldWidth, tick, state.seed, biome.weather, biome.weatherAlpha);

    // 8. Gameplay entities (hidden during serene title showcase)
    if (!options.isTitle) {
      // Gale squall wind warning telegraphs along right screen edge
      if (this.galeWarnings.length > 0) {
        if (!this.galeGrad || this.galeGradWidth !== worldWidth) {
          const grad = ctx.createLinearGradient(worldWidth - 110, 0, worldWidth, 0);
          grad.addColorStop(0, 'rgba(191, 224, 255, 0)');
          grad.addColorStop(1, 'rgba(191, 224, 255, 0.65)');
          this.galeGrad = grad;
          this.galeGradWidth = worldWidth;
        }
        ctx.strokeStyle = '#e6f4ff';
        ctx.lineWidth = 2;
        for (const warn of this.galeWarnings) {
          const a = Math.sin((warn.life / warn.maxLife) * Math.PI);
          ctx.globalAlpha = a * 0.85;
          ctx.fillStyle = this.galeGrad;
          ctx.fillRect(worldWidth - 110, warn.y - 18, 110, 36);
          ctx.beginPath();
          ctx.moveTo(worldWidth - 34, warn.y);
          ctx.lineTo(worldWidth - 14, warn.y - 8);
          ctx.moveTo(worldWidth - 34, warn.y);
          ctx.lineTo(worldWidth - 14, warn.y + 8);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // Spirit Orbs (colorblind-friendly distinct inner emblems!)
      if (state.magnetTicks > 0) {
        ctx.strokeStyle = 'rgba(191, 244, 255, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (const orb of state.stars) {
          if (orb.pulled) {
            ctx.moveTo(orb.x, orb.y);
            ctx.lineTo(dragonX, dragonY);
          }
        }
        ctx.stroke();
      }
      for (const orb of state.stars) {
        this.drawSpiritOrb(ctx, orb.x, orb.y + Math.sin(tick * 0.06 + orb.phase) * 3, orb.col, tick + orb.phase * 10);
      }

      // Golden Festival Lantern pickup (+3 Light)
      if (state.lantern) {
        this.drawPickupLantern(ctx, state.lantern.x, state.lantern.y, state.lantern.col, tick);
      }

      // Luminous Sky Pearl pickup (Magnet + Heal)
      if (state.pearl) {
        this.drawPearl(ctx, state.pearl.x, state.pearl.y, tick);
      }

      // Storm Clouds (3 distinct archetypes)
      for (const cloud of state.clouds) {
        this.drawStormCloud(ctx, cloud, tick);
      }
    }

    // 9. Magnet aura ring around the dragon
    if (!options.isTitle && state.magnetTicks > 0) {
      const pulse = 1 + Math.sin(tick * 0.14) * 0.08;
      const fade = Math.min(1, state.magnetTicks / 50);
      ctx.save();
      ctx.globalAlpha = fade * 0.55;
      ctx.strokeStyle = '#bff4ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(dragonX, dragonY, 36 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = fade * 0.25;
      ctx.beginPath();
      ctx.arc(dragonX, dragonY, 54 * (1 + Math.cos(tick * 0.1) * 0.06), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 10. Touch ripple & subtle silk updraft lines when holding
    ctx.strokeStyle = '#ffe9b8';
    for (const rp of this.ripples) {
      if (!rp.active) continue;
      const p = 1 - rp.life / rp.maxLife;
      ctx.globalAlpha = (1 - p) * 0.42;
      ctx.lineWidth = 2 * (1 - p * 0.6);
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, 12 + p * 38, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    if (!options.isTitle && options.hold) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 232, 168, 0.26)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const offset = ((tick * 3 + i * 19) % 34);
        const wx = dragonX - 18 - i * 18;
        const wy = dragonY + 14 + offset * 0.9;
        ctx.globalAlpha = (1 - offset / 34) * 0.45;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx - 10, wy + 8);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 11. The Chinese Dragon!
    this.drawDragon(ctx, state, dragonX, dragonY, tick, options.skinId, options.isTitle, options.dragonOffsetY ?? 0);

    // 12. Shockwave rings
    for (const r of this.rings) {
      if (!r.active) continue;
      const alpha = r.life / r.maxLife;
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = r.col;
      ctx.lineWidth = r.lineWidth * alpha;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 13. Pooled sparks
    for (const s of this.sparks) {
      if (!s.active) continue;
      const alpha = Math.min(1, (s.life / s.maxLife) * 1.25);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.col;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * (0.45 + 0.55 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 14. Floating score / combo callouts
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of this.texts) {
      if (!t.active) continue;
      const alpha = Math.min(1, (t.life / t.maxLife) * 1.6);
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${t.size}px "Fraunces", Georgia, serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(20, 12, 36, 0.72)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.col;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;

    // 15. Subtle non-intrusive foreground lower water border (strictly y >= 566, below DRAGON_MAX_Y=548)
    this.drawForegroundEdge(ctx, worldWidth, tick, state.seed, biome);
    if (spectacle && spectacle.kind === 'foreground_petals') {
      this.drawSpectacle(ctx, worldWidth, tick, spectacle, biome);
    }

    // 16. Brief soft damage vignette flash on cloud hit
    if (!options.isTitle && state.hitFlashTicks > 0) {
      ctx.globalAlpha = (state.hitFlashTicks / 12) * 0.24;
      ctx.fillStyle = '#ff6f91';
      ctx.fillRect(-16, -16, worldWidth + 32, WORLD_HEIGHT + 32);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  private drawCirrusClouds(
    ctx: CanvasRenderingContext2D,
    worldWidth: number,
    tick: number,
    biome: ActiveBiome
  ): void {
    // Opaque vertical gradient matched to the sky with a soft airy lift so clouds look delicate
    // against open sky while cleanly obscuring the sun, moon, and stars passing behind them.
    const sky = biome.palette;
    const liftTint = blendRgb('#b0c0ec', '#ffefd9', sky.daylight);
    const liftAmount = 0.1 + sky.daylight * 0.08;
    const cirrusKey = `${sky.top}|${sky.mid}|${sky.low}|${liftTint}`;
    if (!this.cirrusGrad || this.cirrusGradKey !== cirrusKey) {
      const grad = ctx.createLinearGradient(0, 100, 0, 370);
      grad.addColorStop(0, blendRgb(blendRgb(sky.top, sky.mid, 0.31), liftTint, liftAmount));
      grad.addColorStop(0.83, blendRgb(sky.mid, liftTint, liftAmount));
      grad.addColorStop(1, blendRgb(blendRgb(sky.mid, sky.low, 0.17), liftTint, liftAmount));
      this.cirrusGrad = grad;
      this.cirrusGradKey = cirrusKey;
    }

    const span = Math.max(worldWidth + 360, 760);
    const banks = [
      { y: 118, w: 96, h: 12, speed: 0.1, offset: 0.08 },
      { y: 196, w: 118, h: 14, speed: 0.14, offset: 0.48 },
      { y: 274, w: 86, h: 10, speed: 0.08, offset: 0.78 },
      { y: 348, w: 132, h: 15, speed: 0.11, offset: 0.28 },
    ];
    ctx.globalAlpha = 1;
    ctx.fillStyle = this.cirrusGrad;
    ctx.beginPath();
    for (const b of banks) {
      const cx = wrap(b.offset * span - tick * b.speed, span) - 180;
      ctx.roundRect(cx - b.w / 2, b.y, b.w, b.h, b.h / 2);
      ctx.roundRect(cx - b.w * 0.28, b.y - b.h * 0.55, b.w * 0.48, b.h * 0.9, b.h / 2);
      ctx.roundRect(cx + b.w * 0.06, b.y - b.h * 0.35, b.w * 0.36, b.h * 0.75, b.h / 2);
    }
    ctx.fill();
  }

  private drawBackgroundLanterns(
    ctx: CanvasRenderingContext2D,
    worldWidth: number,
    tick: number,
    seed: number,
    nightAlpha: number
  ): void {
    const maxLanterns = worldWidth <= 440 ? 6 : 10;
    const count = Math.min(maxLanterns, Math.floor(worldWidth / 85) + 3);
    for (let i = 0; i < count; i++) {
      const baseX = seededRand(i, 12, seed) * (worldWidth + 100);
      const speed = 0.22 + seededRand(i, 13, seed) * 0.2;
      const lx = wrap(baseX - tick * speed, worldWidth + 100) - 50;
      const ly =
        wrap(
          seededRand(i, 14, seed) * 340 - tick * (0.06 + seededRand(i, 15, seed) * 0.05),
          380
        ) + 95;
      const sway = Math.sin(tick * 0.025 + i * 1.9) * 6;
      const scale = 0.34 + seededRand(i, 16, seed) * 0.22;
      const alpha = (0.34 + nightAlpha * 0.44) * (scale / 0.56);
      this.drawMiniLantern(ctx, lx + sway, ly, scale, alpha);
    }
  }

  private drawMiniLantern(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    alpha: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    this.drawGlow(ctx, 0, 0, 32, '#ffc86e', 0.72);

    ctx.fillStyle = '#ffaa4c';
    ctx.beginPath();
    ctx.roundRect(-9, -12, 18, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#fff5cc';
    ctx.beginPath();
    ctx.arc(0, 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawSpectacle(
    ctx: CanvasRenderingContext2D,
    worldWidth: number,
    tick: number,
    spectacle: ActiveSpectacle,
    biome: ActiveBiome
  ): void {
    const fade = Math.sin(spectacle.progress * Math.PI);
    if (fade <= 0.02) return;

    if (spectacle.kind === 'aurora') {
      ctx.save();
      ctx.globalAlpha = fade * (biome.palette.isNight ? 0.34 : 0.16);
      const baseY = WORLD_HEIGHT * (0.14 + spectacle.yNorm * 0.35);
      const colors = biome.auroraColors;
      for (let band = 0; band < 2; band++) {
        ctx.strokeStyle = colors[band];
        ctx.lineWidth = 22 - band * 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        const segs = 12;
        for (let i = 0; i <= segs; i++) {
          const x = (i / segs) * (worldWidth + 60) - 30;
          const y =
            baseY +
            band * 24 +
            Math.sin(i * 0.62 + tick * 0.015 + band * 1.4) * 18 +
            Math.cos(i * 0.28 - tick * 0.01) * 10;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    if (spectacle.kind === 'shooting_star') {
      // Swift diagonal stardust streak across high sky (only visible during first 35% of window)
      if (spectacle.progress > 0.38) return;
      const p = spectacle.progress / 0.38;
      const headX = worldWidth * (0.85 - p * 0.68);
      const headY = WORLD_HEIGHT * (spectacle.yNorm + p * 0.22);
      const tailLen = 92;
      const tailX = headX + tailLen;
      const tailY = headY - tailLen * 0.34;
      const a = Math.sin(p * Math.PI);
      ctx.save();
      ctx.globalAlpha = a * 0.85;
      const g = ctx.createLinearGradient(headX, headY, tailX, tailY);
      g.addColorStop(0, '#fff9e6');
      g.addColorStop(0.35, 'rgba(255, 224, 150, 0.52)');
      g.addColorStop(1, 'rgba(255, 224, 150, 0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(headX, headY);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();
      this.drawGlow(ctx, headX, headY, 12, '#fff5cc', a * 0.8);
      ctx.restore();
      return;
    }

    if (spectacle.kind === 'cranes') {
      // V-formation of delicate silhouetted cranes gliding across the distant sky & moon
      const startX = -70;
      const endX = worldWidth + 90;
      const cx = startX + (endX - startX) * spectacle.progress;
      const cy = WORLD_HEIGHT * spectacle.yNorm;
      ctx.save();
      ctx.globalAlpha = fade * 0.62;
      ctx.strokeStyle = biome.palette.landFar;
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      const offsets: [number, number][] = [
        [0, 0],
        [-16, -9],
        [-17, 10],
        [-31, -17],
        [-33, 18],
      ];
      offsets.forEach(([ox, oy], idx) => {
        const bx = cx + ox;
        const by = cy + oy + Math.sin(tick * 0.04 + idx) * 2.5;
        const flap = Math.sin(tick * 0.13 + idx * 0.7) * 5.2;
        ctx.beginPath();
        ctx.moveTo(bx - 7, by + flap);
        ctx.quadraticCurveTo(bx - 2, by - 3, bx, by);
        ctx.quadraticCurveTo(bx + 2, by - 3, bx + 7, by + flap);
        ctx.stroke();
      });
      ctx.restore();
      return;
    }

    if (spectacle.kind === 'lantern_cluster') {
      // Quiet celebratory cluster of warm sky lanterns rising softly in the distance
      const baseX = worldWidth * (0.28 + spectacle.variant * 0.45);
      const baseY = WORLD_HEIGHT * 0.78 - spectacle.progress * WORLD_HEIGHT * 0.56;
      const offsets: [number, number, number][] = [
        [0, 0, 0.56],
        [-26, 22, 0.42],
        [28, 18, 0.45],
        [-12, -26, 0.36],
        [18, -14, 0.38],
        [44, -4, 0.32],
      ];
      for (let i = 0; i < offsets.length; i++) {
        const [ox, oy, sc] = offsets[i];
        const sway = Math.sin(tick * 0.025 + i * 1.4) * 5;
        this.drawMiniLantern(ctx, baseX + ox + sway, baseY + oy, sc, fade * 0.72);
      }
      return;
    }

    if (spectacle.kind === 'river_boat') {
      // Tiny glowing sampan gliding serenely across the dark bottom reflective water
      const bx = -60 + (worldWidth + 120) * spectacle.progress;
      const by = 576 + Math.sin(tick * 0.05) * 1.1;
      ctx.save();
      ctx.globalAlpha = fade * 0.92;
      // Boat hull silhouette
      ctx.fillStyle = biome.palette.landNear;
      ctx.beginPath();
      ctx.moveTo(bx - 24, by);
      ctx.quadraticCurveTo(bx, by + 9, bx + 24, by);
      ctx.lineTo(bx + 18, by + 5);
      ctx.lineTo(bx - 18, by + 5);
      ctx.closePath();
      ctx.fill();
      // Curved bamboo canopy
      ctx.beginPath();
      ctx.arc(bx - 2, by, 9, Math.PI, 0);
      ctx.fill();
      // Bow pole + glowing paper lantern + water reflection
      ctx.strokeStyle = biome.palette.landNear;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(bx + 17, by + 1);
      ctx.lineTo(bx + 21, by - 12);
      ctx.stroke();
      this.drawGlow(ctx, bx + 21, by - 10, 14, '#ffca6b', 0.85);
      ctx.fillStyle = '#ffe59c';
      ctx.beginPath();
      ctx.arc(bx + 21, by - 10, 2.8, 0, Math.PI * 2);
      ctx.fill();
      // Gentle reflection ripple
      ctx.fillStyle = 'rgba(255, 214, 128, 0.35)';
      ctx.fillRect(bx + 14, by + 8, 14, 1.8);
      ctx.restore();
      return;
    }

    if (spectacle.kind === 'foreground_petals') {
      // Soft sweeping luminous petals strictly along the far lower border (y >= 560, below DRAGON_MAX_Y=548)
      const prevAlpha = ctx.globalAlpha;
      ctx.globalAlpha = prevAlpha * fade * 0.48;
      const count = 12;
      ctx.fillStyle = '#ffd0dc';
      ctx.beginPath();
      for (let i = 0; i < count; i += 2) {
        const px = wrap(worldWidth * 1.2 - spectacle.progress * worldWidth * 1.5 - i * 48, worldWidth + 80) - 40;
        const py = 562 + (i % 4) * 8 + Math.sin(tick * 0.08 + i) * 4;
        const rot = tick * 0.05 + i;
        ctx.moveTo(px + Math.cos(rot) * 5.2, py + Math.sin(rot) * 5.2);
        ctx.ellipse(px, py, 5.2, 2.4, rot, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.fillStyle = '#fff0c8';
      ctx.beginPath();
      for (let i = 1; i < count; i += 2) {
        const px = wrap(worldWidth * 1.2 - spectacle.progress * worldWidth * 1.5 - i * 48, worldWidth + 80) - 40;
        const py = 562 + (i % 4) * 8 + Math.sin(tick * 0.08 + i) * 4;
        const rot = tick * 0.05 + i;
        ctx.moveTo(px + Math.cos(rot) * 4.8, py + Math.sin(rot) * 4.8);
        ctx.ellipse(px, py, 4.8, 2.2, rot, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.globalAlpha = prevAlpha;
    }
  }

  private drawForegroundEdge(
    ctx: CanvasRenderingContext2D,
    worldWidth: number,
    tick: number,
    seed: number,
    biome: ActiveBiome
  ): void {
    // Cached subtle grounding shadow band along the very bottom rim (y: 568..602)
    if (!this.waterDepthGrad) {
      const grad = ctx.createLinearGradient(0, 566, 0, WORLD_HEIGHT);
      grad.addColorStop(0, 'rgba(8, 5, 18, 0)');
      grad.addColorStop(1, 'rgba(8, 5, 18, 0.42)');
      this.waterDepthGrad = grad;
    }
    ctx.fillStyle = this.waterDepthGrad;
    ctx.fillRect(0, 566, worldWidth, 36);

    // Sparse, swaying foreground riverside reeds & floating lotus pads strictly below playfield (skip over open ocean)
    const fgShift = tick * 1.18;
    const nearShift = tick * NEAR_SCROLL_SPEED;
    const stageScrollSpan = STAGE_DURATION_TICKS * NEAR_SCROLL_SPEED;
    const step = 112;
    const first = Math.floor(fgShift / step) - 1;
    ctx.fillStyle = blendRgb(biome.palette.water, biome.palette.landNear, 0.62);
    ctx.globalAlpha = 1;
    ctx.beginPath();
    for (let i = first; i * step - fgShift < worldWidth + step; i++) {
      const px = i * step - fgShift;
      if (px < -40 || px > worldWidth + 40) continue;
      const worldNearX = px + nearShift;
      const slotStage = Math.max(0, Math.floor(worldNearX / stageScrollSpan));
      const slotArch = getArchitectureForStage(slotStage, seed);
      if (
        slotArch === 'ocean_dolphins' ||
        slotArch === 'ocean_ships' ||
        slotArch === 'archipelago' ||
        slotArch === 'tropical_lagoon' ||
        slotArch === 'arctic_glaciers' ||
        slotArch === 'blank_desert' ||
        slotArch === 'red_dunes' ||
        slotArch === 'cactus_desert' ||
        slotArch === 'volcanic_caldera'
      ) {
        continue;
      }
      const roll = seededRand(i, 21, seed);
      if (roll < 0.48) {
        // Soft floating lotus pad right along the foreground water surface
        const ly = 584 + seededRand(i, 22, seed) * 10;
        const lw = 11 + seededRand(i, 23, seed) * 8;
        ctx.moveTo(px, ly);
        ctx.ellipse(px, ly, lw, 3.2, 0, 0.18, Math.PI * 1.9);
        ctx.closePath();
      } else {
        // Low foreground reed tuft anchored at bottom border (peaks stay below y = 562)
        const sway = Math.sin(tick * 0.03 + i * 1.7) * 3.5;
        const h1 = 22 + seededRand(i, 24, seed) * 14;
        const h2 = 16 + seededRand(i, 25, seed) * 10;
        ctx.moveTo(px - 2, WORLD_HEIGHT + 2);
        ctx.quadraticCurveTo(px - 4 + sway * 0.4, WORLD_HEIGHT - h1 * 0.6, px - 6 + sway, WORLD_HEIGHT - h1);
        ctx.quadraticCurveTo(px - 1 + sway * 0.4, WORLD_HEIGHT - h1 * 0.55, px + 1.5, WORLD_HEIGHT + 2);
        ctx.moveTo(px + 3, WORLD_HEIGHT + 2);
        ctx.quadraticCurveTo(px + 5 + sway * 0.5, WORLD_HEIGHT - h2 * 0.5, px + 9 + sway * 1.1, WORLD_HEIGHT - h2);
        ctx.quadraticCurveTo(px + 6 + sway * 0.4, WORLD_HEIGHT - h2 * 0.5, px + 6.5, WORLD_HEIGHT + 2);
      }
    }
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  private traceWorldLockedMountainPath(
    ctx: CanvasRenderingContext2D,
    worldWidth: number,
    scrollX: number,
    seed: number,
    worldStep: number
  ): void {
    const startWx = Math.floor((scrollX - 24) / worldStep) * worldStep;
    const endWx = Math.ceil((scrollX + worldWidth + 32) / worldStep) * worldStep;

    ctx.beginPath();
    ctx.moveTo(startWx - scrollX, WORLD_HEIGHT + 4);

    for (let wx = startWx; wx <= endWx; wx += worldStep) {
      ctx.lineTo(wx - scrollX, sampleFarMountainY(wx, seed));

      // Inject exact peak apexes for sharp-ridged realms so tips never wobble or clip between grid steps
      const peakStep = getSharpPeakStep(wx, seed);
      if (peakStep !== null) {
        const nextWx = wx + worldStep;
        const apexCell = Math.floor((wx - peakStep * 0.5) / peakStep) + 1;
        const apexWx = (apexCell + 0.5) * peakStep;
        if (apexWx > wx && apexWx < nextWx) {
          ctx.lineTo(apexWx - scrollX, sampleFarMountainY(apexWx, seed));
        }
      }
    }

    ctx.lineTo(endWx - scrollX, WORLD_HEIGHT + 4);
    ctx.closePath();
  }

  private drawFarMountains(
    ctx: CanvasRenderingContext2D,
    worldWidth: number,
    tick: number,
    seed: number,
    biome: ActiveBiome
  ): void {
    const sky = biome.palette;
    ctx.globalAlpha = 1;

    // Single opaque, world-locked horizon silhouette layer (aligned to realm stages, zero morphing or double ridges)
    const far = tick * FAR_SCROLL_SPEED;
    const mountainKey = `${sky.landFar}|${sky.mid}|${sky.low}`;
    if (!this.mountainGrad || this.mountainGradKey !== mountainKey) {
      const grad = ctx.createLinearGradient(0, 260, 0, WORLD_HEIGHT);
      grad.addColorStop(0, blendRgb(sky.mid, sky.landFar, 0.72));
      grad.addColorStop(0.55, blendRgb(blendRgb(sky.mid, sky.low, 0.45), sky.landFar, 0.72));
      grad.addColorStop(1, blendRgb(sky.low, sky.landFar, 0.72));
      this.mountainGrad = grad;
      this.mountainGradKey = mountainKey;
    }
    ctx.fillStyle = this.mountainGrad;
    this.traceWorldLockedMountainPath(ctx, worldWidth, far, seed, worldWidth <= 440 ? 8 : 6);
    ctx.fill();

    // Soft mist ribbon between far horizon and near shoreline (cached per mist tint)
    if (!this.mistGrad || this.mistGradKey !== biome.mistTint) {
      const grad = ctx.createLinearGradient(0, 456, 0, 566);
      grad.addColorStop(0, 'rgba(255, 228, 214, 0)');
      grad.addColorStop(1, biome.mistTint);
      this.mistGrad = grad;
      this.mistGradKey = biome.mistTint;
    }
    ctx.fillStyle = this.mistGrad;
    ctx.fillRect(0, 456, worldWidth, 110);
  }

  private drawDatePalm(
    ctx: CanvasRenderingContext2D,
    px: number,
    height: number,
    sway: number,
    color: string
  ): void {
    const topX = px + sway + 8;
    const topY = 568 - height;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px, 574);
    ctx.quadraticCurveTo(px + 6 + sway * 0.4, 572 - height * 0.52, topX, topY);
    ctx.stroke();

    ctx.fillStyle = color;
    const angles = [-2.6, -2.05, -1.2, -0.5, 0.12, 0.58];
    for (const ang of angles) {
      const len = 16 + (Math.abs(Math.sin(ang)) > 0.7 ? 4 : 0);
      const ex = topX + Math.cos(ang) * len;
      const ey = topY + Math.sin(ang) * len + 4;
      const cx = topX + Math.cos(ang) * len * 0.55;
      const cy = topY + Math.sin(ang) * len * 0.55 - 4;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(cx, cy, ex, ey);
      ctx.quadraticCurveTo(cx, cy + 5, topX, topY + 2);
      ctx.fill();
    }
  }

  private drawOceanDolphinsSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    waterColor: string,
    highlightColor: string
  ): void {
    // Sculpted rolling ocean swell crest
    const swellPhase = tick * 0.035 + i * 1.1;
    const crestY = 566 + Math.sin(swellPhase) * 3;
    ctx.fillStyle = blendRgb(waterColor, landNear, 0.45);
    ctx.beginPath();
    ctx.moveTo(px - 46, 582);
    ctx.quadraticCurveTo(px - 10, crestY - 10, px + 14, crestY - 2);
    ctx.quadraticCurveTo(px + 34, crestY + 4, px + 52, 582);
    ctx.closePath();
    ctx.fill();

    // Soft sea-foam rim highlight along wave crest
    ctx.strokeStyle = highlightColor;
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.moveTo(px - 32, crestY - 1);
    ctx.quadraticCurveTo(px - 8, crestY - 9, px + 16, crestY - 1);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Graceful jumping dolphin arcing above the waves on selected slots
    if (i % 3 === 1 || seededRand(i, 73, seed) > 0.72) {
      const period = 165;
      const phaseOffset = Math.floor(seededRand(i, 74, seed) * period);
      const local = (tick + phaseOffset) % period;
      const activeDur = 76;

      if (local < activeDur) {
        const t = local / activeDur; // 0..1 across jump arc
        const arcSpan = 62;
        const arcH = 44 + seededRand(i, 75, seed) * 18;
        const dx = px - arcSpan * 0.5 + t * arcSpan;
        const dy = 570 - Math.sin(t * Math.PI) * arcH;
        const vx = arcSpan;
        const vy = -Math.PI * arcH * Math.cos(t * Math.PI);
        const angle = Math.atan2(vy, vx);
        const dolphinCol = blendRgb(landNear, '#2e516b', 0.28);

        ctx.save();
        ctx.translate(dx, dy);
        ctx.rotate(angle);
        ctx.fillStyle = dolphinCol;
        // Sleek streamlined body
        ctx.beginPath();
        ctx.moveTo(-18, 1);
        ctx.quadraticCurveTo(-5, -8, 12, -3.5);
        ctx.quadraticCurveTo(18, -1.2, 22, 1); // rostrum/beak
        ctx.quadraticCurveTo(16, 4.5, 6, 4.5);
        ctx.quadraticCurveTo(-8, 4.5, -18, 1);
        ctx.closePath();
        ctx.fill();
        // Curved dorsal fin
        ctx.beginPath();
        ctx.moveTo(-4, -5);
        ctx.quadraticCurveTo(-6, -13, -10.5, -11.5);
        ctx.quadraticCurveTo(-8, -6.5, -7, -4.5);
        ctx.closePath();
        ctx.fill();
        // Swept tail flukes
        ctx.beginPath();
        ctx.moveTo(-16, 1);
        ctx.lineTo(-24, -5.5);
        ctx.lineTo(-21, 1);
        ctx.lineTo(-24, 6.5);
        ctx.closePath();
        ctx.fill();
        // Belly rim gleam reflecting sky light
        ctx.strokeStyle = highlightColor;
        ctx.lineWidth = 1.2;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.moveTo(-6, 3.5);
        ctx.quadraticCurveTo(6, 3.5, 16, 1.5);
        ctx.stroke();
        ctx.restore();

        // Delicate water splash droplets at takeoff & re-entry
        const splashProgress = t < 0.28 ? t / 0.28 : t > 0.72 ? (t - 0.72) / 0.28 : -1;
        if (splashProgress >= 0) {
          const sx = t < 0.28 ? px - arcSpan * 0.5 : px + arcSpan * 0.5;
          ctx.fillStyle = highlightColor;
          ctx.globalAlpha = (1 - splashProgress) * 0.65;
          for (let d = -2; d <= 2; d++) {
            const dropX = sx + d * (6 + splashProgress * 9);
            const dropY = 568 - Math.sin(splashProgress * Math.PI) * (10 + (2 - Math.abs(d)) * 4);
            ctx.beginPath();
            ctx.arc(dropX, dropY, 1.6, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  private drawAfricanSavannaSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    nightAlpha: number
  ): void {
    const kind = i % 4;
    if (kind === 0) {
      // Iconic flat-topped umbrella acacia tree
      ctx.strokeStyle = landNear;
      ctx.lineWidth = 3.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px, 576);
      ctx.quadraticCurveTo(px - 4, 540, px + 2, 514);
      ctx.moveTo(px - 1, 536);
      ctx.lineTo(px - 22, 516);
      ctx.moveTo(px + 1, 532);
      ctx.lineTo(px + 23, 514);
      ctx.stroke();

      ctx.fillStyle = landNear;
      ctx.beginPath();
      ctx.ellipse(px, 511, 36, 7.5, 0, 0, Math.PI * 2);
      ctx.ellipse(px - 18, 514, 18, 5.2, -0.05, 0, Math.PI * 2);
      ctx.ellipse(px + 20, 512, 18, 5, 0.04, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 1) {
      // Silhouetted giraffe strolling beneath the dusk/dawn sky
      const bob = Math.sin(tick * 0.05 + i) * 1.6;
      ctx.fillStyle = landNear;
      // Grounding grass mound
      ctx.beginPath();
      ctx.ellipse(px, 573, 38, 9, 0, Math.PI, 0);
      ctx.fill();
      // Legs
      ctx.fillRect(px - 9, 544, 2.4, 26);
      ctx.fillRect(px - 4, 546, 2.2, 24);
      ctx.fillRect(px + 5, 544, 2.4, 26);
      ctx.fillRect(px + 9.5, 546, 2.2, 24);
      // Body & sloping back
      ctx.beginPath();
      ctx.ellipse(px + 1, 543, 12, 7.5, -0.22, 0, Math.PI * 2);
      ctx.fill();
      // Long graceful neck
      ctx.beginPath();
      ctx.moveTo(px + 8, 540);
      ctx.lineTo(px + 16, 504 + bob);
      ctx.lineTo(px + 20.5, 505 + bob);
      ctx.lineTo(px + 13.5, 544);
      ctx.closePath();
      ctx.fill();
      // Head & tiny ossicones
      ctx.beginPath();
      ctx.ellipse(px + 22, 503.5 + bob, 6.2, 3, 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(px + 16.5, 497 + bob, 1.4, 5);
      ctx.fillRect(px + 19, 497.5 + bob, 1.4, 4.5);
    } else if (kind === 2) {
      // Sculptural baobab tree
      ctx.fillStyle = landNear;
      ctx.beginPath();
      ctx.moveTo(px - 10, 576);
      ctx.quadraticCurveTo(px - 12, 546, px - 7, 520);
      ctx.lineTo(px - 22, 508);
      ctx.lineTo(px - 18, 504);
      ctx.lineTo(px - 3, 514);
      ctx.lineTo(px + 2, 502);
      ctx.lineTo(px + 6, 513);
      ctx.lineTo(px + 22, 506);
      ctx.lineTo(px + 24, 511);
      ctx.lineTo(px + 9, 522);
      ctx.quadraticCurveTo(px + 13, 548, px + 10, 576);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(px, 504, 24, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Elephant silhouette with curved trunk
      const trunkSwing = Math.sin(tick * 0.04 + i) * 3;
      ctx.fillStyle = landNear;
      ctx.beginPath();
      ctx.ellipse(px, 573, 40, 8, 0, Math.PI, 0);
      ctx.fill();
      // Legs
      ctx.fillRect(px - 14, 550, 5.2, 20);
      ctx.fillRect(px - 6, 552, 4.6, 18);
      ctx.fillRect(px + 5, 550, 5.2, 20);
      ctx.fillRect(px + 12, 552, 4.5, 18);
      // Body & head
      ctx.beginPath();
      ctx.ellipse(px - 1, 545, 18, 13, 0, 0, Math.PI * 2);
      ctx.arc(px + 17, 542, 9.5, 0, Math.PI * 2);
      ctx.fill();
      // Curved trunk
      ctx.strokeStyle = landNear;
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px + 23, 544);
      ctx.quadraticCurveTo(px + 30 + trunkSwing * 0.4, 554, px + 26 + trunkSwing, 563);
      ctx.stroke();
      if (nightAlpha > 0.35 && seededRand(i, 79, seed) > 0.65) {
        this.drawGlow(ctx, px - 24, 566, 11, '#ffaf4c', 0.42);
      }
    }
  }

  private drawEgyptPyramidsSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    skyLow: string,
    nightAlpha: number
  ): void {
    const kind = i % 4;
    const litFace = blendRgb(landNear, skyLow, 0.24);
    if (kind === 0 || kind === 2) {
      // Monumental Giza pyramid with crisp dual-tone lit/shaded facets
      const pW = kind === 0 ? 78 : 58;
      const pH = kind === 0 ? 84 : 62;
      const baseY = 572;
      ctx.fillStyle = landNear;
      ctx.beginPath();
      ctx.moveTo(px - pW * 0.55, baseY);
      ctx.lineTo(px, baseY - pH);
      ctx.lineTo(px + pW * 0.55, baseY);
      ctx.closePath();
      ctx.fill();
      // Sunward/moonward facet highlight
      ctx.fillStyle = litFace;
      ctx.beginPath();
      ctx.moveTo(px - pW * 0.55, baseY);
      ctx.lineTo(px, baseY - pH);
      ctx.lineTo(px + pW * 0.14, baseY);
      ctx.closePath();
      ctx.fill();
      if (nightAlpha > 0.3) {
        this.drawGlow(ctx, px - 14, baseY - 6, 9, '#ffc45a', 0.35);
      }
    } else if (kind === 1) {
      // Crouching Great Sphinx silhouette & flanking obelisk
      const baseY = 572;
      ctx.fillStyle = landNear;
      // Body & paws
      ctx.beginPath();
      ctx.moveTo(px - 28, baseY);
      ctx.lineTo(px - 24, baseY - 18);
      ctx.quadraticCurveTo(px - 6, baseY - 24, px + 6, baseY - 18);
      ctx.lineTo(px + 12, baseY - 36);
      ctx.quadraticCurveTo(px + 18, baseY - 40, px + 24, baseY - 34);
      ctx.lineTo(px + 26, baseY - 20);
      ctx.lineTo(px + 38, baseY - 9);
      ctx.lineTo(px + 38, baseY);
      ctx.closePath();
      ctx.fill();
      // Slender obelisk
      ctx.beginPath();
      ctx.moveTo(px - 42, baseY);
      ctx.lineTo(px - 39.5, baseY - 52);
      ctx.lineTo(px - 36, baseY - 61);
      ctx.lineTo(px - 32.5, baseY - 52);
      ctx.lineTo(px - 30, baseY);
      ctx.closePath();
      ctx.fill();
      if (nightAlpha > 0.25) {
        ctx.fillStyle = '#ffcf6b';
        ctx.fillRect(px - 37.5, baseY - 59, 3, 4);
      }
    } else {
      // Swaying oasis date palm pair
      const sway = Math.sin(tick * 0.02 + i) * 3.5;
      this.drawDatePalm(ctx, px - 12, 54 + (seededRand(i, 3, seed) * 20), sway, landNear);
      this.drawDatePalm(ctx, px + 14, 42 + (seededRand(i, 5, seed) * 18), sway * 0.85, landNear);
    }
  }

  private drawMayanAztecSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    skyLow: string,
    nightAlpha: number
  ): void {
    if (i % 3 === 0) {
      // Stepped Mesoamerican pyramid (Chichén Itzá / Teotihuacán)
      const baseY = 572;
      const tiers = 4;
      ctx.fillStyle = landNear;
      for (let t = 0; t < tiers; t++) {
        const w = 78 - t * 14;
        const h = 14;
        const ty = baseY - (t + 1) * h;
        ctx.beginPath();
        ctx.moveTo(px - w * 0.54, ty + h);
        ctx.lineTo(px - w * 0.44, ty);
        ctx.lineTo(px + w * 0.44, ty);
        ctx.lineTo(px + w * 0.54, ty + h);
        ctx.closePath();
        ctx.fill();
      }
      // Rooftop sanctuary temple
      const topY = baseY - tiers * 14;
      ctx.fillRect(px - 14, topY - 14, 28, 14);
      ctx.fillRect(px - 16, topY - 17, 32, 3.5);
      // Central grand staircase highlight line
      ctx.fillStyle = blendRgb(landNear, skyLow, 0.22);
      ctx.beginPath();
      ctx.moveTo(px - 9, baseY);
      ctx.lineTo(px - 5, topY);
      ctx.lineTo(px + 5, topY);
      ctx.lineTo(px + 9, baseY);
      ctx.closePath();
      ctx.fill();
      if (nightAlpha > 0.18) {
        ctx.fillStyle = '#ffb84d';
        ctx.fillRect(px - 3, topY - 9, 6, 8);
        this.drawGlow(ctx, px - 12, topY - 16, 10, '#ff9d3b', 0.5);
        this.drawGlow(ctx, px + 12, topY - 16, 10, '#ff9d3b', 0.5);
      }
    } else if (i % 3 === 1) {
      // Feathery rainforest palms flanking jungle mound
      ctx.fillStyle = landNear;
      ctx.beginPath();
      ctx.ellipse(px, 574, 42, 16, 0, Math.PI, 0);
      ctx.fill();
      const sway = Math.sin(tick * 0.022 + i) * 3.5;
      this.drawDatePalm(ctx, px - 10, 56 + seededRand(i, 3, seed) * 20, sway, landNear);
    } else {
      // Dense rounded rainforest canopy cluster
      ctx.fillStyle = landNear;
      ctx.beginPath();
      ctx.arc(px - 18, 566, 22, Math.PI, 0);
      ctx.arc(px + 4, 558, 28, Math.PI, 0);
      ctx.arc(px + 26, 566, 20, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(px - 40, 566, 86, 14);
    }
  }

  private drawGreekTemplesSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    seed: number,
    landNear: string,
    nightAlpha: number
  ): void {
    const kind = i % 3;
    const baseY = 572;
    ctx.fillStyle = landNear;
    if (kind === 0) {
      // Parthenon-inspired columned acropolis temple
      ctx.fillRect(px - 36, baseY - 6, 72, 8);
      ctx.fillRect(px - 32, baseY - 10, 64, 5);
      // 6 fluted columns
      for (let c = 0; c < 6; c++) {
        const cx = px - 26 + c * 10.4;
        ctx.fillRect(cx - 2.2, baseY - 40, 4.4, 31);
      }
      // Entablature & triangular pediment roof
      ctx.fillRect(px - 34, baseY - 45, 68, 6);
      ctx.beginPath();
      ctx.moveTo(px - 37, baseY - 45);
      ctx.lineTo(px, baseY - 61);
      ctx.lineTo(px + 37, baseY - 45);
      ctx.closePath();
      ctx.fill();
      if (nightAlpha > 0.25) {
        this.drawGlow(ctx, px, baseY - 24, 18, '#ffd27a', 0.36);
      }
    } else if (kind === 1) {
      // Slender dark Mediterranean cypress trees
      for (let c = 0; c < 2; c++) {
        const cx = px - 10 + c * 22;
        const ch = 46 + seededRand(i + c, 12, seed) * 26;
        ctx.beginPath();
        ctx.moveTo(cx, baseY - ch);
        ctx.quadraticCurveTo(cx + 8, baseY - ch * 0.4, cx + 4, baseY - 4);
        ctx.lineTo(cx - 4, baseY - 4);
        ctx.quadraticCurveTo(cx - 8, baseY - ch * 0.4, cx, baseY - ch);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillRect(px - 36, baseY - 3, 72, 10);
    } else {
      // Classical ruined stone arch / aqueduct
      ctx.fillRect(px - 30, baseY - 36, 10, 38);
      ctx.fillRect(px + 20, baseY - 36, 10, 38);
      ctx.beginPath();
      ctx.moveTo(px - 32, baseY - 36);
      ctx.lineTo(px + 32, baseY - 36);
      ctx.lineTo(px + 32, baseY - 22);
      ctx.lineTo(px + 20, baseY - 22);
      ctx.arc(px, baseY - 22, 20, 0, Math.PI, true);
      ctx.lineTo(px - 32, baseY - 22);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawAngkorJungleSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    landNear: string,
    nightAlpha: number
  ): void {
    ctx.fillStyle = landNear;
    const baseY = 572;
    if (i % 3 === 0) {
      // Iconic Angkor Wat triple lotus-bud prang towers
      const drawPrang = (cx: number, h: number, w: number) => {
        ctx.fillRect(cx - w * 0.65, baseY - h * 0.45, w * 1.3, h * 0.48);
        ctx.beginPath();
        ctx.moveTo(cx - w * 0.56, baseY - h * 0.45);
        ctx.quadraticCurveTo(cx - w * 0.48, baseY - h * 0.85, cx, baseY - h);
        ctx.quadraticCurveTo(cx + w * 0.48, baseY - h * 0.85, cx + w * 0.56, baseY - h * 0.45);
        ctx.closePath();
        ctx.fill();
      };
      drawPrang(px - 26, 48, 16);
      drawPrang(px + 26, 48, 16);
      drawPrang(px, 76, 22);
      ctx.fillRect(px - 42, baseY - 16, 84, 18);
      if (nightAlpha > 0.22) {
        ctx.fillStyle = '#ffc957';
        ctx.fillRect(px - 3, baseY - 22, 6, 10);
      }
    } else {
      // Lush Khmer jungle canopy
      ctx.beginPath();
      ctx.arc(px - 20, 566, 20, Math.PI, 0);
      ctx.arc(px + 2, 558, 25, Math.PI, 0);
      ctx.arc(px + 24, 566, 18, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(px - 40, 566, 82, 12);
    }
  }

  private drawNordicFjordsSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    nightAlpha: number
  ): void {
    const baseY = 572;
    ctx.fillStyle = landNear;
    const kind = i % 3;
    if (kind === 0) {
      // Steep multi-tiered Viking stave church silhouette
      ctx.fillRect(px - 18, baseY - 26, 36, 28);
      // Lower flared gable roof
      ctx.beginPath();
      ctx.moveTo(px - 26, baseY - 24);
      ctx.lineTo(px, baseY - 46);
      ctx.lineTo(px + 26, baseY - 24);
      ctx.closePath();
      ctx.fill();
      // Upper belfry & spire
      ctx.fillRect(px - 9, baseY - 56, 18, 14);
      ctx.beginPath();
      ctx.moveTo(px - 15, baseY - 52);
      ctx.lineTo(px, baseY - 76);
      ctx.lineTo(px + 15, baseY - 52);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(px - 1.2, baseY - 84, 2.4, 10);
      if (nightAlpha > 0.18) {
        ctx.fillStyle = '#ffd178';
        ctx.fillRect(px - 3, baseY - 14, 6, 8);
      }
    } else if (kind === 1) {
      // Viking dragon-prow longship with striped sail gliding along the fjord
      const bob = Math.sin(tick * 0.04 + i) * 1.4;
      const sy = 569 + bob;
      ctx.beginPath();
      ctx.moveTo(px - 26, sy - 8);
      ctx.quadraticCurveTo(px - 16, sy + 7, px + 18, sy + 4);
      ctx.quadraticCurveTo(px + 28, sy - 4, px + 26, sy - 14); // curved dragon prow
      ctx.lineTo(px + 22, sy - 10);
      ctx.quadraticCurveTo(px + 18, sy, px + 10, sy);
      ctx.lineTo(px - 14, sy);
      ctx.quadraticCurveTo(px - 20, sy - 2, px - 22, sy - 10);
      ctx.closePath();
      ctx.fill();
      // Mast & gently billowing square sail
      ctx.fillRect(px - 1, sy - 34, 2.2, 34);
      ctx.beginPath();
      ctx.moveTo(px - 14, sy - 30);
      ctx.quadraticCurveTo(px, sy - 33, px + 14, sy - 30);
      ctx.quadraticCurveTo(px + 18, sy - 19, px + 12, sy - 10);
      ctx.quadraticCurveTo(px, sy - 12, px - 12, sy - 10);
      ctx.quadraticCurveTo(px - 9, sy - 20, px - 14, sy - 30);
      ctx.closePath();
      ctx.fill();
      if (nightAlpha > 0.3) {
        this.drawGlow(ctx, px + 18, sy - 6, 9, '#ffbf5e', 0.42);
      }
    } else {
      // Layered dark Nordic pine/spruce silhouettes
      for (let t = 0; t < 2; t++) {
        const tx = px - 12 + t * 22;
        const th = 42 + seededRand(i + t, 17, seed) * 24;
        for (let tier = 0; tier < 3; tier++) {
          const w = 16 - tier * 3.8;
          const ty = baseY - 12 - tier * (th * 0.24);
          ctx.beginPath();
          ctx.moveTo(tx - w, ty);
          ctx.lineTo(tx, ty - th * 0.34);
          ctx.lineTo(tx + w, ty);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillRect(tx - 2, baseY - 14, 4, 16);
      }
    }
  }

  private drawIncaAndesSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    tick: number,
    landNear: string,
    skyLow: string,
    nightAlpha: number
  ): void {
    const baseY = 572;
    ctx.fillStyle = landNear;
    if (i % 3 === 0) {
      // Terraced Andean stone citadel (Machu Picchu)
      ctx.fillRect(px - 40, baseY - 12, 80, 14);
      ctx.fillRect(px - 32, baseY - 24, 64, 13);
      ctx.fillRect(px - 22, baseY - 34, 44, 11);
      // Terrace lip accents
      ctx.fillStyle = blendRgb(landNear, skyLow, 0.18);
      ctx.fillRect(px - 40, baseY - 12, 80, 2);
      ctx.fillRect(px - 32, baseY - 24, 64, 2);
      ctx.fillStyle = landNear;
      // Gabled stone houses atop terrace
      ctx.fillRect(px - 18, baseY - 46, 16, 12);
      ctx.beginPath();
      ctx.moveTo(px - 20, baseY - 46);
      ctx.lineTo(px - 10, baseY - 56);
      ctx.lineTo(px, baseY - 46);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(px + 4, baseY - 44, 14, 10);
      ctx.beginPath();
      ctx.moveTo(px + 2, baseY - 44);
      ctx.lineTo(px + 11, baseY - 53);
      ctx.lineTo(px + 20, baseY - 44);
      ctx.closePath();
      ctx.fill();
      if (nightAlpha > 0.25) {
        ctx.fillStyle = '#ffc957';
        ctx.fillRect(px - 12, baseY - 42, 4, 5);
        ctx.fillRect(px + 9, baseY - 40, 3.5, 4.5);
      }
    } else if (i % 3 === 1) {
      // Grazing llama silhouette on grassy shoulder
      const headDip = Math.sin(tick * 0.03 + i) > 0.4 ? 4 : 0;
      ctx.beginPath();
      ctx.ellipse(px, 573, 38, 12, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(px - 9, 550, 2.5, 16);
      ctx.fillRect(px + 6, 550, 2.5, 16);
      ctx.beginPath();
      ctx.ellipse(px, 548, 10.5, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(px + 6, 532 + headDip, 4, 16 - headDip);
      ctx.beginPath();
      ctx.ellipse(px + 10, 531 + headDip, 4.8, 2.8, 0.1, 0, Math.PI * 2);
      ctx.fill();
      // Pointed ears
      ctx.fillRect(px + 7.5, 526 + headDip, 1.4, 5);
    } else {
      ctx.beginPath();
      ctx.moveTo(px - 44, 576);
      ctx.quadraticCurveTo(px, 530, px + 44, 576);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawHimalayanMonasteriesSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    highlightCol: string,
    nightAlpha: number
  ): void {
    const baseY = 572;
    const mod = ((i % 3) + 3) % 3;
    ctx.fillStyle = landNear;
    if (mod === 0) {
      // Cliffside whitewashed dzong / monastery silhouette perched on stepped rock
      ctx.beginPath();
      ctx.moveTo(px - 36, baseY + 2);
      ctx.lineTo(px - 28, baseY - 26);
      ctx.lineTo(px + 28, baseY - 26);
      ctx.lineTo(px + 36, baseY + 2);
      ctx.closePath();
      ctx.fill();
      // Tapered monastery tiers
      ctx.beginPath();
      ctx.moveTo(px - 24, baseY - 26);
      ctx.lineTo(px - 20, baseY - 56);
      ctx.lineTo(px + 20, baseY - 56);
      ctx.lineTo(px + 24, baseY - 26);
      ctx.closePath();
      ctx.fill();
      // Slanted monastery roof & golden finial spire
      ctx.beginPath();
      ctx.moveTo(px - 25, baseY - 54);
      ctx.quadraticCurveTo(px, baseY - 68, px + 25, baseY - 54);
      ctx.lineTo(px + 20, baseY - 52);
      ctx.lineTo(px - 20, baseY - 52);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(px - 1.5, baseY - 76, 3, 14);
      ctx.beginPath();
      ctx.arc(px, baseY - 77, 2.5, 0, Math.PI * 2);
      ctx.fill();
      // Subtle rim band & glowing slit windows
      ctx.fillStyle = highlightCol;
      ctx.globalAlpha = 0.24;
      ctx.fillRect(px - 20, baseY - 46, 40, 2);
      ctx.globalAlpha = 1;
      if (nightAlpha > 0.14) {
        ctx.fillStyle = '#ffd166';
        for (let w = -12; w <= 12; w += 8) {
          ctx.fillRect(px + w - 1.8, baseY - 40, 3.6, 5.5);
        }
        ctx.fillRect(px - 2, baseY - 20, 4, 6);
      }
    } else if (mod === 1) {
      // Tiered Himalayan stupa with sweeping prayer-flag line
      ctx.fillRect(px - 22, baseY - 12, 44, 14);
      ctx.fillRect(px - 16, baseY - 22, 32, 11);
      ctx.beginPath();
      ctx.arc(px, baseY - 22, 13, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(px - 4, baseY - 41, 8, 8);
      ctx.beginPath();
      ctx.moveTo(px - 5, baseY - 41);
      ctx.lineTo(px, baseY - 62);
      ctx.lineTo(px + 5, baseY - 41);
      ctx.closePath();
      ctx.fill();
      // Prayer-flag string draping to right ridge pole
      const poleX = px + 34;
      const poleTop = baseY - 34;
      ctx.fillRect(poleX - 1, poleTop, 2.2, 36);
      const sway = Math.sin(tick * 0.045 + i) * 2.5;
      ctx.strokeStyle = highlightCol;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px + 3, baseY - 50);
      ctx.quadraticCurveTo(px + 18, baseY - 36 + sway, poleX, poleTop + 4);
      ctx.stroke();
      ctx.globalAlpha = 1;
      const flagCols = ['#4d88ff', '#fff4e0', '#e04f4f', '#3fa876', '#f4c542'];
      for (let f = 0; f < 5; f++) {
        const t = (f + 0.5) / 5.5;
        const fx = (px + 3) * (1 - t) + poleX * t;
        const fy = (baseY - 50) * (1 - t) + (poleTop + 4) * t + Math.sin(t * Math.PI) * (5 + sway * 0.6);
        ctx.fillStyle = flagCols[f];
        ctx.globalAlpha = nightAlpha > 0.55 ? 0.55 : 0.8;
        ctx.fillRect(fx - 2.2, fy, 4.4, 5.2);
      }
      ctx.globalAlpha = 1;
    } else {
      // Craggy rocky ridge shoulder with lone prayer cairn
      const rh = 18 + seededRand(i, 19, seed) * 24;
      ctx.beginPath();
      ctx.moveTo(px - 42, baseY + 2);
      ctx.quadraticCurveTo(px - 6, baseY - rh, px + 42, baseY + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(px - 6, baseY - rh - 10, 12, 10);
      ctx.fillRect(px - 1, baseY - rh - 24, 2, 16);
    }
  }

  private drawBosphorusDomesSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    tick: number,
    landNear: string,
    nightAlpha: number
  ): void {
    const baseY = 572;
    const mod = ((i % 3) + 3) % 3;
    ctx.fillStyle = landNear;
    if (mod === 0) {
      // Grand Ottoman-style central dome, flanking semi-domes, and twin slender minarets
      ctx.fillRect(px - 30, baseY - 24, 60, 26);
      // Central dome
      ctx.beginPath();
      ctx.arc(px, baseY - 24, 20, Math.PI, 0);
      ctx.fill();
      // Flanking semi-domes
      ctx.beginPath();
      ctx.arc(px - 19, baseY - 22, 10, Math.PI, 0);
      ctx.arc(px + 19, baseY - 22, 10, Math.PI, 0);
      ctx.fill();
      // Dome finial
      ctx.fillRect(px - 1, baseY - 52, 2, 10);
      // Twin slender minarets
      for (const side of [-1, 1]) {
        const mx = px + side * 31;
        ctx.fillRect(mx - 2.6, baseY - 72, 5.2, 74);
        ctx.fillRect(mx - 4.2, baseY - 54, 8.4, 2.6); // balcony
        ctx.beginPath();
        ctx.moveTo(mx - 3, baseY - 72);
        ctx.lineTo(mx, baseY - 90);
        ctx.lineTo(mx + 3, baseY - 72);
        ctx.closePath();
        ctx.fill();
        if (nightAlpha > 0.25) {
          this.drawGlow(ctx, mx, baseY - 55, 7, '#ffd166', 0.45);
        }
      }
      if (nightAlpha > 0.14) {
        ctx.fillStyle = '#ffc957';
        for (let w = -16; w <= 16; w += 8) {
          ctx.fillRect(px + w - 1.8, baseY - 14, 3.6, 6);
        }
      }
    } else if (mod === 1) {
      // Waterfront palace colonnade
      ctx.fillRect(px - 34, baseY - 22, 68, 24);
      ctx.fillRect(px - 36, baseY - 24, 72, 3);
      ctx.beginPath();
      ctx.arc(px, baseY - 22, 11, Math.PI, 0);
      ctx.fill();
      if (nightAlpha > 0.15) {
        ctx.fillStyle = '#ffcb66';
        for (let w = -26; w <= 26; w += 10.4) {
          ctx.fillRect(px + w - 2, baseY - 15, 4, 7);
        }
      }
    } else {
      // Graceful Bosphorus caique boat gliding along the strait
      const bob = Math.sin(tick * 0.036 + i) * 1.2;
      const by = 569 + bob;
      ctx.beginPath();
      ctx.moveTo(px - 22, by - 5);
      ctx.quadraticCurveTo(px, by + 5, px + 22, by - 5);
      ctx.quadraticCurveTo(px + 20, by, px - 20, by);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(px - 6, by - 10, 12, 6);
      if (nightAlpha > 0.25) {
        this.drawGlow(ctx, px + 14, by - 5, 7, '#ffc957', 0.42);
      }
    }
  }

  private drawVenetianLagoonSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    tick: number,
    landNear: string,
    nightAlpha: number
  ): void {
    const baseY = 572;
    const mod = ((i % 3) + 3) % 3;
    ctx.fillStyle = landNear;
    if (mod === 0) {
      // Tall slender Venetian campanile bell tower & adjacent basilica dome
      ctx.fillRect(px - 10, baseY - 70, 16, 72);
      ctx.fillRect(px - 12, baseY - 72, 20, 3);
      ctx.beginPath();
      ctx.moveTo(px - 10, baseY - 72);
      ctx.lineTo(px - 2, baseY - 94);
      ctx.lineTo(px + 6, baseY - 72);
      ctx.closePath();
      ctx.fill();
      // Neighboring low dome
      ctx.fillRect(px + 8, baseY - 22, 26, 24);
      ctx.beginPath();
      ctx.arc(px + 21, baseY - 22, 12, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(px + 20, baseY - 40, 2, 8);
      if (nightAlpha > 0.14) {
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(px - 6, baseY - 66, 3, 7);
        ctx.fillRect(px - 1, baseY - 66, 3, 7);
        ctx.fillRect(px + 15, baseY - 12, 4, 6);
        ctx.fillRect(px + 23, baseY - 12, 4, 6);
      }
    } else if (mod === 1) {
      // Arched stone canal bridge silhouette
      ctx.beginPath();
      ctx.moveTo(px - 36, baseY + 2);
      ctx.lineTo(px - 36, baseY - 10);
      ctx.quadraticCurveTo(px, baseY - 30, px + 36, baseY - 10);
      ctx.lineTo(px + 36, baseY + 2);
      ctx.lineTo(px + 20, baseY + 2);
      ctx.arc(px, baseY + 2, 20, 0, Math.PI, true);
      ctx.closePath();
      ctx.fill();
      if (nightAlpha > 0.25) {
        this.drawGlow(ctx, px, baseY - 22, 8, '#ffc957', 0.4);
      }
    } else {
      // Gliding gondola with curved prow and standing gondolier pole
      const bob = Math.sin(tick * 0.035 + i) * 1.1;
      const gy = 569 + bob;
      ctx.beginPath();
      ctx.moveTo(px - 26, gy - 8);
      ctx.quadraticCurveTo(px - 14, gy + 5, px + 14, gy + 4);
      ctx.quadraticCurveTo(px + 26, gy - 2, px + 28, gy - 12);
      ctx.lineTo(px + 24, gy - 9);
      ctx.quadraticCurveTo(px + 16, gy - 1, px - 14, gy - 1);
      ctx.quadraticCurveTo(px - 22, gy - 3, px - 26, gy - 8);
      ctx.closePath();
      ctx.fill();
      // Gondolier silhouette & angled oar
      ctx.fillRect(px - 12, gy - 18, 3.6, 16);
      ctx.beginPath();
      ctx.arc(px - 10.2, gy - 20, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = landNear;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(px - 11, gy - 14);
      ctx.lineTo(px - 26, gy + 5);
      ctx.stroke();
      if (nightAlpha > 0.28) {
        this.drawGlow(ctx, px + 20, gy - 5, 7, '#ffcb66', 0.46);
      }
    }
  }

  private drawMoroccanKasbahSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    nightAlpha: number
  ): void {
    const baseY = 572;
    const mod = ((i % 3) + 3) % 3;
    ctx.fillStyle = landNear;
    if (mod === 0) {
      // Tapered earthen kasbah fortress with crenellated corner towers
      ctx.fillRect(px - 30, baseY - 30, 60, 32);
      for (const side of [-1, 1]) {
        const tx = px + side * 24;
        ctx.beginPath();
        ctx.moveTo(tx - 10, baseY + 2);
        ctx.lineTo(tx - 7.5, baseY - 56);
        ctx.lineTo(tx + 7.5, baseY - 56);
        ctx.lineTo(tx + 10, baseY + 2);
        ctx.closePath();
        ctx.fill();
        // Crenellations (notched parapet)
        for (let c = -6; c <= 6; c += 6) {
          ctx.fillRect(tx + c - 1.8, baseY - 62, 3.6, 6);
        }
      }
      // Central crenellated roofline
      for (let c = -12; c <= 12; c += 8) {
        ctx.fillRect(px + c - 2, baseY - 35, 4, 5);
      }
      if (nightAlpha > 0.14) {
        ctx.fillStyle = '#ffc957';
        ctx.beginPath();
        ctx.arc(px, baseY - 12, 4.5, Math.PI, 0);
        ctx.fillRect(px - 4.5, baseY - 12, 9, 8);
        ctx.fill();
        ctx.fillRect(px - 26, baseY - 44, 3.5, 5.5);
        ctx.fillRect(px + 22.5, baseY - 44, 3.5, 5.5);
      }
    } else if (mod === 1) {
      // Stepped mud-brick dwellings on gentle ridge
      ctx.fillRect(px - 28, baseY - 20, 26, 22);
      ctx.fillRect(px - 4, baseY - 30, 30, 32);
      ctx.fillRect(px + 10, baseY - 40, 14, 12);
      if (nightAlpha > 0.18) {
        ctx.fillStyle = '#ffcb66';
        ctx.fillRect(px - 18, baseY - 13, 4, 5);
        ctx.fillRect(px + 6, baseY - 22, 4.5, 6);
      }
    } else {
      // Low desert mound with swaying date palms
      const sway = Math.sin(tick * 0.02 + i) * 3;
      ctx.beginPath();
      ctx.ellipse(px, baseY + 2, 34, 11, 0, Math.PI, 0);
      ctx.fill();
      this.drawDatePalm(ctx, px - 10, 34 + seededRand(i, 13, seed) * 16, sway, landNear);
      this.drawDatePalm(ctx, px + 12, 26 + seededRand(i, 17, seed) * 14, -sway * 0.7, landNear);
    }
  }

  private drawPolynesianAtollSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    nightAlpha: number
  ): void {
    const baseY = 572;
    const mod = ((i % 3) + 3) % 3;
    ctx.fillStyle = landNear;
    if (mod === 0) {
      // Steep-pitched carved thatched meeting house (fale) & glowing tiki torches
      ctx.beginPath();
      ctx.ellipse(px, baseY + 2, 42, 10, 0, Math.PI, 0);
      ctx.fill();
      // Posts & raised platform
      ctx.fillRect(px - 22, baseY - 18, 4, 16);
      ctx.fillRect(px + 18, baseY - 18, 4, 16);
      ctx.fillRect(px - 24, baseY - 8, 48, 6);
      // High sweeping curved thatched roof
      ctx.beginPath();
      ctx.moveTo(px - 30, baseY - 16);
      ctx.quadraticCurveTo(px, baseY - 56, px + 30, baseY - 16);
      ctx.closePath();
      ctx.fill();
      // Ridge finial
      ctx.fillRect(px - 1.5, baseY - 46, 3, 12);
      // Shoreline torches
      for (const side of [-1, 1]) {
        const tx = px + side * 34;
        ctx.fillRect(tx - 1.2, baseY - 22, 2.4, 20);
        this.drawGlow(ctx, tx, baseY - 24, nightAlpha > 0.35 ? 12 : 7, '#ffaa44', nightAlpha > 0.35 ? 0.65 : 0.35);
      }
      if (nightAlpha > 0.14) {
        ctx.fillStyle = '#ffc957';
        ctx.fillRect(px - 8, baseY - 15, 16, 7);
      }
    } else if (mod === 1) {
      // Outrigger canoe with iconic crab-claw triangular sail
      const bob = Math.sin(tick * 0.042 + i) * 1.6;
      const sy = 569 + bob;
      ctx.beginPath();
      ctx.moveTo(px - 24, sy - 4);
      ctx.quadraticCurveTo(px, sy + 5, px + 26, sy - 6);
      ctx.quadraticCurveTo(px + 20, sy - 1, px - 22, sy - 1);
      ctx.closePath();
      ctx.fill();
      // Tall swept crab-claw sail
      ctx.beginPath();
      ctx.moveTo(px - 2, sy - 4);
      ctx.quadraticCurveTo(px - 12, sy - 32, px + 10, sy - 44);
      ctx.quadraticCurveTo(px + 4, sy - 24, px + 18, sy - 10);
      ctx.closePath();
      ctx.fill();
    } else {
      // Volcanic sea outcrop with swaying palms
      const sway = Math.sin(tick * 0.022 + i) * 3.8;
      ctx.beginPath();
      ctx.moveTo(px - 28, baseY + 2);
      ctx.quadraticCurveTo(px - 8, baseY - 24, px + 6, baseY - 20);
      ctx.quadraticCurveTo(px + 22, baseY - 12, px + 28, baseY + 2);
      ctx.closePath();
      ctx.fill();
      this.drawDatePalm(ctx, px - 4, 34 + seededRand(i, 23, seed) * 18, sway, landNear);
    }
  }

  private drawMekongVillageSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    nightAlpha: number
  ): void {
    const baseY = 572;
    const mod = ((i % 3) + 3) % 3;
    ctx.fillStyle = landNear;
    if (mod === 0) {
      // Wooden stilt house perched over the misty river channel
      for (let s = -18; s <= 18; s += 12) {
        ctx.fillRect(px + s - 1.5, baseY - 24, 3, 26);
      }
      ctx.fillRect(px - 22, baseY - 40, 44, 18);
      // Curved peaked thatched roof
      ctx.beginPath();
      ctx.moveTo(px - 28, baseY - 38);
      ctx.quadraticCurveTo(px, baseY - 56, px + 28, baseY - 38);
      ctx.closePath();
      ctx.fill();
      if (nightAlpha > 0.14) {
        ctx.fillStyle = '#ffc957';
        ctx.fillRect(px - 12, baseY - 34, 8, 7);
        ctx.fillRect(px + 4, baseY - 34, 8, 7);
        this.drawGlow(ctx, px, baseY - 28, 10, '#ffbd4a', 0.35);
      }
    } else if (mod === 1) {
      // Curved wooden sampan with conical-hatted rower & bow lantern
      const bob = Math.sin(tick * 0.038 + i) * 1.3;
      const sy = 569 + bob;
      ctx.beginPath();
      ctx.moveTo(px - 28, sy - 6);
      ctx.quadraticCurveTo(px, sy + 6, px + 28, sy - 7);
      ctx.quadraticCurveTo(px + 20, sy, px - 20, sy);
      ctx.closePath();
      ctx.fill();
      // Rower & conical hat
      ctx.fillRect(px - 6, sy - 12, 4, 10);
      ctx.beginPath();
      ctx.moveTo(px - 11, sy - 12);
      ctx.lineTo(px - 4, sy - 18);
      ctx.lineTo(px + 3, sy - 12);
      ctx.closePath();
      ctx.fill();
      if (nightAlpha > 0.2) {
        this.drawGlow(ctx, px + 21, sy - 6, 8, '#ffc957', 0.55);
      }
    } else {
      // Palm-fringed riverbank tufts
      const sway = Math.sin(tick * 0.019 + i) * 3.2;
      ctx.beginPath();
      ctx.ellipse(px, baseY + 2, 32, 9, 0, Math.PI, 0);
      ctx.fill();
      this.drawDatePalm(ctx, px - 6, 30 + seededRand(i, 31, seed) * 16, sway, landNear);
      this.drawDatePalm(ctx, px + 14, 24 + seededRand(i, 37, seed) * 12, -sway * 0.7, landNear);
    }
  }

  private drawSaltFlatsSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    seed: number,
    landNear: string,
    highlightCol: string
  ): void {
    // Ultra-serene glass-flat salt crust ridges & rare tiny mirrored cairns
    const r = seededRand(i, 29, seed);
    ctx.strokeStyle = highlightCol;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px - 32, 567);
    ctx.lineTo(px + 32, 567);
    ctx.stroke();
    ctx.globalAlpha = 1;

    if (r > 0.78) {
      // Minimalist distant stone cairn mirrored softly below the waterline
      const h = 10 + seededRand(i, 33, seed) * 10;
      ctx.fillStyle = landNear;
      ctx.beginPath();
      ctx.moveTo(px - 10, 568);
      ctx.lineTo(px - 3, 568 - h);
      ctx.lineTo(px + 3, 568 - h);
      ctx.lineTo(px + 10, 568);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawRedwoodForestSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    seed: number,
    landNear: string,
    highlightCol: string
  ): void {
    const baseY = 574;
    ctx.fillStyle = landNear;
    // Soft fern understory mound
    ctx.beginPath();
    ctx.ellipse(px, baseY, 36, 12 + seededRand(i, 11, seed) * 10, 0, Math.PI, 0);
    ctx.fill();

    // 2 towering ancient redwood trunks with gentle taper & upper canopy boughs
    const count = seededRand(i, 13, seed) > 0.4 ? 2 : 1;
    for (let t = 0; t < count; t++) {
      const tx = px + (count === 2 ? (t === 0 ? -16 : 16) : 0);
      const trunkW = 7.5 + seededRand(i + t * 5, 17, seed) * 5;
      const topY = 446 + seededRand(i + t * 7, 19, seed) * 38;
      ctx.beginPath();
      ctx.moveTo(tx - trunkW, baseY);
      ctx.lineTo(tx - trunkW * 0.62, topY);
      ctx.lineTo(tx + trunkW * 0.62, topY);
      ctx.lineTo(tx + trunkW, baseY);
      ctx.closePath();
      ctx.fill();
      // Subtle atmospheric bark rim highlight
      ctx.fillStyle = highlightCol;
      ctx.globalAlpha = 0.14;
      ctx.fillRect(tx - trunkW * 0.56, topY + 6, 1.8, baseY - topY - 12);
      ctx.globalAlpha = 1;
      ctx.fillStyle = landNear;
      // Layered high boughs
      for (let b = 0; b < 3; b++) {
        const by = topY + b * 14;
        const bw = 20 + b * 5;
        ctx.beginPath();
        ctx.ellipse(tx, by, bw, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawBasaltStacksSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    tick: number,
    seed: number,
    landNear: string,
    highlightCol: string
  ): void {
    const baseY = 572;
    const mod = ((i % 3) + 3) % 3;
    ctx.fillStyle = landNear;
    if (mod === 1) {
      // Natural basalt sea arch silhouette rising from open water
      ctx.beginPath();
      ctx.moveTo(px - 34, baseY + 2);
      ctx.lineTo(px - 30, baseY - 54);
      ctx.lineTo(px - 14, baseY - 62);
      ctx.lineTo(px + 14, baseY - 62);
      ctx.lineTo(px + 30, baseY - 50);
      ctx.lineTo(px + 34, baseY + 2);
      ctx.lineTo(px + 14, baseY + 2);
      ctx.arc(px, baseY + 2, 14, 0, Math.PI, true);
      ctx.closePath();
      ctx.fill();
    } else {
      // Cluster of stepped hexagonal vertical basalt columns
      for (let c = 0; c < 5; c++) {
        const cx = px - 24 + c * 12;
        const cw = 10.5;
        const ch = 26 + seededRand(i * 5 + c, 23, seed) * 58;
        ctx.fillRect(cx - cw / 2, baseY - ch, cw, ch + 4);
        ctx.fillStyle = highlightCol;
        ctx.globalAlpha = 0.2;
        ctx.fillRect(cx - cw / 2, baseY - ch, cw, 2);
        ctx.globalAlpha = 1;
        ctx.fillStyle = landNear;
      }
    }
    // Misty white surf puff along base of stacks
    const surf = 0.14 + Math.sin(tick * 0.05 + i) * 0.05;
    ctx.fillStyle = highlightCol;
    ctx.globalAlpha = surf;
    ctx.beginPath();
    ctx.ellipse(px, 569, 32, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  private drawNorthernTaigaSlot(
    ctx: CanvasRenderingContext2D,
    px: number,
    i: number,
    seed: number,
    landNear: string,
    highlightCol: string
  ): void {
    const baseY = 574;
    ctx.fillStyle = landNear;
    // Soft rolling snow-rimmed tundra mound
    ctx.beginPath();
    ctx.ellipse(px, baseY, 40, 12, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = highlightCol;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(px, baseY, 39, Math.PI + 0.15, -0.15);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Alternating slender birch trunks (with pale bark dashes) and subarctic spruces
    for (let t = 0; t < 2; t++) {
      const tx = px - 13 + t * 26;
      const isBirch = (i + t) % 2 === 0;
      const th = 36 + seededRand(i + t * 3, 29, seed) * 28;
      if (isBirch) {
        ctx.fillStyle = landNear;
        ctx.fillRect(tx - 1.6, baseY - th, 3.2, th);
        // Subtle pale birch bark accent
        ctx.fillStyle = highlightCol;
        ctx.globalAlpha = 0.36;
        for (let b = 8; b < th - 10; b += 9) {
          ctx.fillRect(tx - 1.2, baseY - b, 2.4, 3);
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = landNear;
        ctx.beginPath();
        ctx.ellipse(tx, baseY - th - 4, 8, 12, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        for (let tier = 0; tier < 3; tier++) {
          const w = 13 - tier * 3;
          const ty = baseY - 12 - tier * (th * 0.25);
          ctx.beginPath();
          ctx.moveTo(tx - w, ty);
          ctx.lineTo(tx, ty - th * 0.36);
          ctx.lineTo(tx + w, ty);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillRect(tx - 1.8, baseY - 14, 3.6, 16);
      }
    }
  }

  private drawNearLandscapeAndWater(
    ctx: CanvasRenderingContext2D,
    worldWidth: number,
    tick: number,
    seed: number,
    biome: ActiveBiome,
    spectacle: ActiveSpectacle | null
  ): void {
    const landNear = biome.palette.landNear;
    const nightAlpha = biome.palette.nightAlpha;
    const highlightCol = nightAlpha > 0.45 ? '#cddeff' : '#ffe5b8';

    const near = tick * NEAR_SCROLL_SPEED;
    const stepNear = 70;
    const stageScrollSpan = STAGE_DURATION_TICKS * NEAR_SCROLL_SPEED;
    ctx.fillStyle = landNear;

    for (let i = Math.floor(near / stepNear) - 1; i * stepNear - near < worldWidth + stepNear * 2; i++) {
      const px = i * stepNear - near;
      if (px < -75 || px > worldWidth + 75) continue;
      // Assign realm from each slot's spatial stage so visible silhouettes never pop or morph on screen
      const slotStage = Math.max(0, Math.floor((i * stepNear) / stageScrollSpan));
      const arch: ArchitectureTheme = getArchitectureForStage(slotStage, seed);
      const roll = seededRand(Math.floor(i / 6), 2, seed);
      const h = 38 + seededRand(i, 3, seed) * 52;
      ctx.fillStyle = landNear;

      if (arch === 'ocean_dolphins' || arch === 'tropical_lagoon') {
        this.drawOceanDolphinsSlot(ctx, px, i, tick, seed, landNear, biome.palette.water, highlightCol);
        const rIslet = seededRand(i, 41, seed);
        if (arch === 'tropical_lagoon' && rIslet > 0.72 && seededRand(i - 1, 41, seed) <= 0.72) {
          const sway = Math.sin(tick * 0.02 + i) * 3.5;
          const iw = 20 + seededRand(i, 42, seed) * 24;
          ctx.fillStyle = landNear;
          ctx.beginPath();
          ctx.ellipse(px, 574, iw, 7 + seededRand(i, 43, seed) * 4, 0, Math.PI, 0);
          ctx.fill();
          const palmCount = rIslet > 0.88 ? 2 : 1;
          for (let p = 0; p < palmCount; p++) {
            this.drawDatePalm(
              ctx,
              px + (palmCount === 2 ? (p === 0 ? -9 : 9) : -2),
              34 + seededRand(i + p * 7, 3, seed) * 22,
              sway * (p === 0 ? 1 : -0.8),
              landNear
            );
          }
        }
        continue;
      }
      if (arch === 'blank_desert') {
        // Pure empty rolling desert dunes with organic heights & wind-swept crests
        const duneH = 14 + seededRand(i, 3, seed) * 30;
        const duneW = 46 + seededRand(i, 4, seed) * 26;
        const crestShift = (seededRand(i, 5, seed) - 0.5) * 24;
        ctx.beginPath();
        ctx.moveTo(px - duneW, 578);
        ctx.quadraticCurveTo(px + crestShift, 574 - duneH, px + duneW, 578);
        ctx.closePath();
        ctx.fill();
        if (seededRand(i, 6, seed) > 0.35) {
          ctx.strokeStyle = highlightCol;
          ctx.globalAlpha = 0.2;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(px + crestShift - 22, 572 - duneH * 0.45);
          ctx.quadraticCurveTo(px + crestShift, 573 - duneH, px + crestShift + 20, 572 - duneH * 0.45);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        continue;
      }
      if (arch === 'wild_jungle') {
        // Pure dense rainforest canopy with organic heights and occasional emergent palms
        const rH = seededRand(i, 7, seed);
        ctx.beginPath();
        ctx.arc(px - 22, 562 - rH * 6, 20 + seededRand(i, 8, seed) * 10, Math.PI, 0);
        ctx.arc(px + 2, 548 - seededRand(i, 11, seed) * 14, 24 + seededRand(i, 12, seed) * 12, Math.PI, 0);
        ctx.arc(px + 26, 562 - seededRand(i, 13, seed) * 6, 18 + seededRand(i, 14, seed) * 10, Math.PI, 0);
        ctx.fill();
        ctx.fillRect(px - 46, 562, 92, 18);
        if (seededRand(i, 15, seed) > 0.66) {
          const sway = Math.sin(tick * 0.025 + i) * 3.5;
          this.drawDatePalm(ctx, px + (seededRand(i, 16, seed) - 0.5) * 32, 52 + seededRand(i, 9, seed) * 26, sway, landNear);
        }
        continue;
      }
      if (arch === 'arctic_glaciers') {
        // Sculpted floating icebergs with wide open sea channels between them
        if (seededRand(i, 17, seed) < 0.24) continue;
        const iceCol = blendRgb(landNear, '#dceeff', 0.42);
        const shadeCol = blendRgb(landNear, '#8fb4d4', 0.28);
        const bergH = 18 + seededRand(i, 3, seed) * 52;
        const bergW = 24 + seededRand(i, 4, seed) * 22;
        const bob = Math.sin(tick * 0.02 + i) * 1.6;
        const baseY = 573 + bob;
        ctx.fillStyle = shadeCol;
        ctx.beginPath();
        ctx.moveTo(px - bergW, baseY);
        ctx.lineTo(px - bergW * 0.5, baseY - bergH * 0.72);
        ctx.lineTo(px + (seededRand(i, 5, seed) - 0.5) * 12, baseY - bergH);
        ctx.lineTo(px + bergW * 0.52, baseY - bergH * 0.58);
        ctx.lineTo(px + bergW, baseY);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = iceCol;
        ctx.beginPath();
        ctx.moveTo(px - bergW, baseY);
        ctx.lineTo(px - bergW * 0.5, baseY - bergH * 0.72);
        ctx.lineTo(px + (seededRand(i, 5, seed) - 0.5) * 12, baseY - bergH);
        ctx.lineTo(px + 4, baseY);
        ctx.closePath();
        ctx.fill();
        continue;
      }
      if (arch === 'red_canyon') {
        // Sculpted sandstone canyon mesas, thin spires & occasional natural rock arch
        const baseY = 574;
        ctx.fillStyle = landNear;
        const rollC = seededRand(i, 18, seed);
        if (rollC > 0.8 && seededRand(i - 1, 18, seed) <= 0.8) {
          ctx.beginPath();
          ctx.moveTo(px - 36, baseY);
          ctx.lineTo(px - 26, baseY - 36 - seededRand(i, 4, seed) * 14);
          ctx.quadraticCurveTo(px, baseY - 52, px + 26, baseY - 36);
          ctx.lineTo(px + 36, baseY);
          ctx.lineTo(px + 18, baseY);
          ctx.arc(px, baseY, 18, 0, Math.PI, true);
          ctx.closePath();
          ctx.fill();
        } else if (rollC > 0.58) {
          // Tall narrow desert hoodoo / spire
          const sh = 38 + seededRand(i, 5, seed) * 34;
          ctx.fillRect(px - 9, baseY - sh, 18, sh);
          ctx.beginPath();
          ctx.ellipse(px, baseY - sh, 13, 6, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const ch = 20 + seededRand(i, 3, seed) * 40;
          const mw = 28 + seededRand(i, 6, seed) * 20;
          ctx.beginPath();
          ctx.moveTo(px - mw - 10, baseY);
          ctx.lineTo(px - mw + 6, baseY - ch);
          ctx.lineTo(px + mw - 6, baseY - ch);
          ctx.lineTo(px + mw + 10, baseY);
          ctx.closePath();
          ctx.fill();
        }
        continue;
      }
      if (arch === 'alpine_peaks') {
        // Organic evergreen timberline clusters with varied densities
        const baseY = 574;
        ctx.fillStyle = landNear;
        const count = seededRand(i, 16, seed) > 0.6 ? 3 : seededRand(i, 16, seed) > 0.25 ? 2 : 1;
        for (let t = 0; t < count; t++) {
          const tx = px + (t - (count - 1) * 0.5) * (18 + seededRand(i + t, 19, seed) * 10);
          const th = 28 + seededRand(i + t, 17, seed) * 36;
          for (let tier = 0; tier < 3; tier++) {
            const w = (12 + seededRand(i + t, 20, seed) * 6) - tier * 3.5;
            const ty = baseY - 6 - tier * (th * 0.24);
            ctx.beginPath();
            ctx.moveTo(tx - w, ty);
            ctx.lineTo(tx, ty - th * 0.36);
            ctx.lineTo(tx + w, ty);
            ctx.closePath();
            ctx.fill();
          }
        }
        continue;
      }
      if (arch === 'petra_canyons') {
        // Organic rose canyon cliffs with rare carved temple facades & columned tombs
        const baseY = 572;
        ctx.fillStyle = landNear;
        const pRoll = seededRand(i, 21, seed);
        if (pRoll > 0.78 && seededRand(i - 1, 21, seed) <= 0.78) {
          if (seededRand(i, 22, seed) > 0.45) {
            // Grand Treasury rock-cut facade
            ctx.fillRect(px - 36, baseY - 78, 72, 80);
            ctx.fillStyle = blendRgb(landNear, biome.palette.low, 0.22);
            ctx.fillRect(px - 26, baseY - 66, 52, 68);
            ctx.fillStyle = landNear;
            ctx.fillRect(px - 8, baseY - 22, 16, 22);
            ctx.fillRect(px - 18, baseY - 38, 36, 4);
            ctx.beginPath();
            ctx.moveTo(px - 22, baseY - 38);
            ctx.lineTo(px, baseY - 52);
            ctx.lineTo(px + 22, baseY - 38);
            ctx.closePath();
            ctx.fill();
            if (nightAlpha > 0.2) {
              this.drawGlow(ctx, px, baseY - 12, 14, '#ffb85c', 0.48);
            }
          } else {
            // Stepped Nabataean crowstep tomb carved into rock face
            ctx.fillRect(px - 30, baseY - 62, 60, 64);
            ctx.fillRect(px - 20, baseY - 72, 40, 12);
            ctx.fillRect(px - 10, baseY - 80, 20, 10);
            ctx.fillStyle = blendRgb(landNear, biome.palette.low, 0.16);
            ctx.fillRect(px - 6, baseY - 20, 12, 20);
            ctx.fillStyle = landNear;
          }
        } else {
          ctx.fillRect(px - 44, baseY - 26 - seededRand(i, 3, seed) * 34, 88, 66);
        }
        continue;
      }
      if (arch === 'indian_palaces') {
        // Varied palaces, lotus pavilions, chhatri domes & palm riverbanks (no mechanical repeat)
        const baseY = 572;
        ctx.fillStyle = landNear;
        const rInd = seededRand(i, 23, seed);
        if (rInd > 0.78 && seededRand(i - 1, 23, seed) <= 0.78) {
          const variant = seededRand(i, 24, seed);
          if (variant > 0.5) {
            // Grand domed palace with flanking minarets
            ctx.fillRect(px - 32, baseY - 28, 64, 30);
            ctx.beginPath();
            ctx.moveTo(px - 18, baseY - 28);
            ctx.quadraticCurveTo(px - 24, baseY - 54, px, baseY - 70);
            ctx.quadraticCurveTo(px + 24, baseY - 54, px + 18, baseY - 28);
            ctx.closePath();
            ctx.fill();
            ctx.fillRect(px - 1.2, baseY - 78, 2.4, 10);
            for (const ox of [-22, 22]) {
              ctx.beginPath();
              ctx.arc(px + ox, baseY - 30, 8, Math.PI, 0);
              ctx.fill();
            }
            for (const mx of [-40, 40]) {
              ctx.fillRect(px + mx - 2.5, baseY - 58, 5, 60);
              ctx.beginPath();
              ctx.arc(px + mx, baseY - 58, 4, Math.PI, 0);
              ctx.fill();
            }
          } else {
            // Riverside arched chhatri pavilion
            ctx.fillRect(px - 18, baseY - 10, 36, 12);
            ctx.fillRect(px - 14, baseY - 28, 4, 18);
            ctx.fillRect(px + 10, baseY - 28, 4, 18);
            ctx.fillRect(px - 20, baseY - 30, 40, 4);
            ctx.beginPath();
            ctx.arc(px, baseY - 30, 14, Math.PI, 0);
            ctx.fill();
            ctx.fillRect(px - 1, baseY - 50, 2, 8);
          }
          if (nightAlpha > 0.22) {
            ctx.fillStyle = '#ffd178';
            ctx.fillRect(px - 4, baseY - 16, 8, 12);
          }
        } else if (rInd > 0.34) {
          const sway = Math.sin(tick * 0.02 + i) * 3;
          this.drawDatePalm(ctx, px + (seededRand(i, 25, seed) - 0.5) * 28, 42 + seededRand(i, 3, seed) * 22, sway, landNear);
        } else {
          ctx.beginPath();
          ctx.ellipse(px, 574, 34, 10 + seededRand(i, 4, seed) * 8, 0, Math.PI, 0);
          ctx.fill();
        }
        continue;
      }
      if (arch === 'babylon_gardens') {
        // Organic hanging terraces, rare ziggurat, solitary arches & palm groves
        const baseY = 572;
        ctx.fillStyle = landNear;
        const bRoll = seededRand(i, 26, seed);
        if (bRoll > 0.8 && seededRand(i - 1, 26, seed) <= 0.8) {
          ctx.fillRect(px - 38, baseY - 18, 76, 20);
          ctx.fillRect(px - 28, baseY - 36, 56, 19);
          ctx.fillRect(px - 18, baseY - 52, 36, 17);
          const sway = Math.sin(tick * 0.025 + i) * 2.5;
          this.drawDatePalm(ctx, px - 28, 30, sway, landNear);
          this.drawDatePalm(ctx, px + 24, 28, sway * 0.9, landNear);
          if (nightAlpha > 0.2) {
            ctx.fillStyle = '#ffc55c';
            ctx.fillRect(px - 4, baseY - 12, 8, 10);
            ctx.fillRect(px - 3, baseY - 30, 6, 7);
          }
        } else if (bRoll > 0.52) {
          // Stepped garden wall arch draped with foliage
          ctx.fillRect(px - 26, baseY - 24, 52, 24);
          ctx.beginPath();
          ctx.arc(px - 10, baseY - 24, 12, Math.PI, 0);
          ctx.arc(px + 12, baseY - 26, 10, Math.PI, 0);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.ellipse(px, 574, 40, 12 + seededRand(i, 3, seed) * 10, 0, Math.PI, 0);
          ctx.fill();
        }
        continue;
      }
      if (arch === 'roman_aqueduct') {
        // Multi-tier viaduct stretches broken organically by ruined arches, cypress & umbrella pines
        const baseY = 572;
        ctx.fillStyle = landNear;
        const rRoll = seededRand(i, 27, seed);
        if (rRoll > 0.42 && rRoll < 0.86) {
          // Continuous classical aqueduct segment (intact or half-ruined)
          const topY = baseY - 54;
          const intact = rRoll > 0.52;
          ctx.fillRect(px - 36, topY, intact ? 72 : 44, 10);
          ctx.fillRect(px - 36, baseY - 28, 72, 7);
          for (let a = -24; a <= 24; a += 24) {
            if (!intact && a > 12) continue;
            ctx.fillRect(px + a - 12, topY + 8, 6, 48);
            ctx.fillRect(px + a + 6, topY + 8, 6, 48);
            ctx.beginPath();
            ctx.arc(px + a, baseY - 14, 9, Math.PI, 0);
            ctx.strokeStyle = landNear;
            ctx.lineWidth = 4;
            ctx.stroke();
          }
        } else if (rRoll >= 0.86) {
          // Lone tall cypress trio & ruined marble column
          ctx.fillRect(px - 22, baseY - 38, 6, 38);
          ctx.beginPath();
          ctx.ellipse(px + 2, baseY - 26, 6, 26, 0, 0, Math.PI * 2);
          ctx.ellipse(px + 18, baseY - 20, 5, 20, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Umbrella pines across rolling Roman hills
          ctx.strokeStyle = landNear;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(px - 8, baseY);
          ctx.lineTo(px - 6, baseY - 36 - seededRand(i, 4, seed) * 12);
          ctx.moveTo(px + 12, baseY);
          ctx.lineTo(px + 14, baseY - 28 - seededRand(i, 5, seed) * 10);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(px - 6, baseY - 40, 20, 7, 0, 0, Math.PI * 2);
          ctx.ellipse(px + 14, baseY - 32, 16, 6, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        continue;
      }
      if (arch === 'battleground') {
        // Organic ancient after-battle field with wide scarred plains and rare varied remnants
        const baseY = 574;
        ctx.fillStyle = landNear;
        ctx.beginPath();
        ctx.moveTo(px - 46, baseY + 6);
        ctx.quadraticCurveTo(px, baseY - 8 - seededRand(i, 3, seed) * 14, px + 46, baseY + 6);
        ctx.closePath();
        ctx.fill();

        const bRoll = seededRand(i, 29, seed);
        if (bRoll < 0.36) {
          // Quiet windswept ash hillock — lets landmarks breathe
          if (seededRand(i, 30, seed) > 0.55) {
            const ex = px + (seededRand(i, 31, seed) - 0.5) * 32;
            const ey = baseY - 12 - ((tick * 0.28 + i * 19) % 36);
            ctx.fillStyle = '#ff965a';
            ctx.globalAlpha = Math.max(0, 0.48 - ((baseY - ey) / 50) * 0.48);
            ctx.beginPath();
            ctx.arc(ex, ey, 1.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          }
          continue;
        }
        if (bRoll < 0.54) {
          // Leaning tattered battle standard swaying in the wind
          const poleH = 38 + seededRand(i, 4, seed) * 26;
          const lean = (seededRand(i, 5, seed) - 0.35) * 16;
          const sway = Math.sin(tick * 0.045 + i * 1.9) * 5;
          ctx.strokeStyle = landNear;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(px - 4, baseY - 2);
          ctx.lineTo(px + lean, baseY - poleH);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(px + lean, baseY - poleH);
          ctx.quadraticCurveTo(px + lean + 14 + sway * 0.5, baseY - poleH + 5, px + lean + 24 + sway, baseY - poleH + 14);
          ctx.lineTo(px + lean + 16 + sway * 0.7, baseY - poleH + 19);
          ctx.lineTo(px + lean + 20 + sway, baseY - poleH + 26);
          ctx.lineTo(px + lean - 1, baseY - poleH + 19);
          ctx.closePath();
          ctx.fill();
        } else if (bRoll < 0.7) {
          // Ruined stone parapet wall or broken archway
          if (seededRand(i, 6, seed) > 0.5) {
            ctx.fillRect(px - 22, baseY - 24, 44, 24);
            ctx.fillRect(px - 22, baseY - 34, 12, 10);
            ctx.fillRect(px + 10, baseY - 38, 12, 14);
          } else {
            ctx.fillRect(px - 18, baseY - 40, 8, 40);
            ctx.fillRect(px + 10, baseY - 28, 8, 28);
            ctx.beginPath();
            ctx.arc(px, baseY - 34, 14, Math.PI, Math.PI * 1.65);
            ctx.strokeStyle = landNear;
            ctx.lineWidth = 6;
            ctx.stroke();
          }
        } else if (bRoll < 0.86) {
          // Planted spears & discarded round shields
          ctx.strokeStyle = landNear;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px - 14, baseY);
          ctx.lineTo(px - 24, baseY - 34 - seededRand(i, 7, seed) * 14);
          ctx.moveTo(px + 2, baseY);
          ctx.lineTo(px + 10, baseY - 40 - seededRand(i, 8, seed) * 14);
          ctx.moveTo(px + 16, baseY);
          ctx.lineTo(px + 26, baseY - 28);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(px - 4, baseY - 8, 9, 10, -0.35, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Stone cairn & broken siege cart wheel
          ctx.beginPath();
          ctx.arc(px - 10, baseY - 10, 10 + seededRand(i, 9, seed) * 4, Math.PI, 0);
          ctx.fill();
          ctx.strokeStyle = landNear;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(px + 14, baseY - 9, 9, 0, Math.PI * 2);
          ctx.stroke();
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(px + 5, baseY - 9);
          ctx.lineTo(px + 23, baseY - 9);
          ctx.moveTo(px + 14, baseY - 18);
          ctx.lineTo(px + 14, baseY);
          ctx.stroke();
        }
        continue;
      }
      if (arch === 'windmill_meadows') {
        // Organic meadows: occasional unique windmills spaced far apart with cottages, hedges & groves
        const baseY = 574;
        ctx.fillStyle = landNear;
        ctx.beginPath();
        ctx.moveTo(px - 48, baseY + 6);
        ctx.quadraticCurveTo(px, baseY - 12 - seededRand(i, 3, seed) * 14, px + 48, baseY + 6);
        ctx.closePath();
        ctx.fill();

        const wRoll = seededRand(i, 33, seed);
        const prevWasMill = seededRand(i - 1, 33, seed) > 0.8 || seededRand(i - 2, 33, seed) > 0.8;
        if (wRoll > 0.8 && !prevWasMill) {
          // Unique windmill height, width, sail length, rotation speed & style
          const isPostMill = seededRand(i, 34, seed) > 0.62;
          const th = 50 + seededRand(i, 4, seed) * 28;
          const tw = isPostMill ? 12 : 14 + seededRand(i, 5, seed) * 7;
          const topY = baseY - th;
          if (isPostMill) {
            ctx.fillRect(px - 4, baseY - 22, 8, 22);
            ctx.fillRect(px - tw, topY, tw * 2, th - 20);
          } else {
            ctx.beginPath();
            ctx.moveTo(px - tw, baseY);
            ctx.lineTo(px - tw * 0.56, topY + 6);
            ctx.arc(px, topY + 6, tw * 0.56, Math.PI, 0);
            ctx.lineTo(px + tw, baseY);
            ctx.closePath();
            ctx.fill();
          }

          const hubX = px;
          const hubY = topY + 8;
          const sailLen = 24 + seededRand(i, 6, seed) * 12;
          const speed = 0.008 + seededRand(i, 7, seed) * 0.01;
          const angle = tick * speed + seededRand(i, 8, seed) * Math.PI * 2;
          ctx.save();
          ctx.translate(hubX, hubY);
          ctx.rotate(angle);
          ctx.fillStyle = landNear;
          for (let b = 0; b < 4; b++) {
            ctx.rotate(Math.PI / 2);
            ctx.fillRect(-1.7, -sailLen, 3.4, sailLen);
            ctx.globalAlpha = 0.84;
            ctx.fillRect(1.7, -sailLen + 2, 7.2, sailLen * 0.68);
            ctx.globalAlpha = 1;
          }
          ctx.restore();

          if (nightAlpha > 0.25) {
            ctx.fillStyle = '#ffd580';
            ctx.globalAlpha = Math.min(0.85, nightAlpha * 0.9);
            ctx.fillRect(px - 2.5, baseY - 22, 5, 6);
            ctx.globalAlpha = 1;
          }
        } else if (wRoll > 0.62 && seededRand(i - 1, 33, seed) <= 0.62) {
          // Varied rural cottage or barn
          const cw = 26 + seededRand(i, 35, seed) * 16;
          const ch = 16 + seededRand(i, 36, seed) * 10;
          ctx.fillRect(px - cw / 2, baseY - ch, cw, ch);
          ctx.beginPath();
          ctx.moveTo(px - cw / 2 - 4, baseY - ch);
          ctx.lineTo(px, baseY - ch - 12 - seededRand(i, 37, seed) * 8);
          ctx.lineTo(px + cw / 2 + 4, baseY - ch);
          ctx.closePath();
          ctx.fill();
          if (nightAlpha > 0.25) {
            ctx.fillStyle = '#ffe08a';
            ctx.globalAlpha = Math.min(0.8, nightAlpha * 0.85);
            ctx.fillRect(px - 5, baseY - ch + 5, 5, 5);
            ctx.globalAlpha = 1;
          }
        } else if (wRoll > 0.28) {
          // Scattered rounded meadow tree cluster
          const tCount = wRoll > 0.46 ? 2 : 1;
          for (let t = 0; t < tCount; t++) {
            const tx = px + (t === 0 ? -10 : 12) + (seededRand(i + t, 38, seed) - 0.5) * 12;
            const tr = 9 + seededRand(i + t, 39, seed) * 8;
            ctx.beginPath();
            ctx.arc(tx, baseY - tr - 4, tr, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        continue;
      }
      if (arch === 'easter_moai') {
        // Coastal cliffs with solitary or small clusters of varied Moai statues (never uniform)
        const baseY = 574;
        ctx.fillStyle = landNear;
        ctx.fillRect(px - 38, baseY - 8 - seededRand(i, 3, seed) * 6, 76, 18);
        const mRoll = seededRand(i, 40, seed);
        if (mRoll > 0.66 && seededRand(i - 1, 40, seed) <= 0.66) {
          const count = mRoll > 0.88 ? 3 : mRoll > 0.78 ? 2 : 1;
          for (let m = 0; m < count; m++) {
            const mx = px + (m - (count - 1) * 0.5) * 22;
            const mh = 34 + seededRand(i + m * 3, 6, seed) * 32;
            const tilt = (seededRand(i + m * 5, 7, seed) - 0.5) * 0.14;
            const facing = seededRand(i + m, 8, seed) > 0.5 ? 1 : -1;
            ctx.save();
            ctx.translate(mx, baseY - 8);
            ctx.rotate(tilt);
            ctx.scale(facing, 1);
            ctx.beginPath();
            ctx.moveTo(-9, 0);
            ctx.lineTo(-7, -mh + 16);
            ctx.lineTo(-11, -mh + 12);
            ctx.lineTo(-6, -mh);
            ctx.lineTo(6, -mh + 2);
            ctx.lineTo(7, -mh + 18);
            ctx.lineTo(9, 0);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        } else if (mRoll > 0.25) {
          ctx.beginPath();
          ctx.moveTo(px - 22, baseY - 8);
          ctx.lineTo(px - 10, baseY - 16 - seededRand(i, 9, seed) * 14);
          ctx.lineTo(px + 8, baseY - 14);
          ctx.lineTo(px + 20, baseY - 8);
          ctx.closePath();
          ctx.fill();
        }
        continue;
      }
      if (arch === 'medieval_castle') {
        // Rare varied castles (twin-turret keep, square tower, ruined watchtower, arched bridge, pines)
        const baseY = 574;
        ctx.fillStyle = landNear;
        const cRoll = seededRand(i, 42, seed);
        const recentCastle = seededRand(i - 1, 42, seed) > 0.8 || seededRand(i - 2, 42, seed) > 0.8;
        if (cRoll > 0.8 && !recentCastle) {
          const styleC = seededRand(i, 43, seed);
          if (styleC > 0.62) {
            // Grand twin-turret highland keep
            ctx.fillRect(px - 26, baseY - 42, 52, 42);
            ctx.fillRect(px - 34, baseY - 64, 18, 64);
            ctx.fillRect(px + 16, baseY - 56, 18, 56);
            ctx.beginPath();
            ctx.moveTo(px - 36, baseY - 64);
            ctx.lineTo(px - 25, baseY - 86);
            ctx.lineTo(px - 14, baseY - 64);
            ctx.moveTo(px + 14, baseY - 56);
            ctx.lineTo(px + 25, baseY - 76);
            ctx.lineTo(px + 36, baseY - 56);
            ctx.closePath();
            ctx.fill();
            const sway = Math.sin(tick * 0.05 + i) * 3.5;
            ctx.strokeStyle = landNear;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(px - 25, baseY - 86);
            ctx.lineTo(px - 25, baseY - 98);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(px - 25, baseY - 98);
            ctx.lineTo(px - 11 + sway, baseY - 94);
            ctx.lineTo(px - 25, baseY - 91);
            ctx.closePath();
            ctx.fill();
            for (let b = -20; b <= 12; b += 10) {
              ctx.fillRect(px + b, baseY - 47, 6, 5);
            }
          } else if (styleC > 0.3) {
            // Tall solitary Norman square citadel
            const kh = 54 + seededRand(i, 44, seed) * 24;
            ctx.fillRect(px - 18, baseY - kh, 36, kh);
            ctx.fillRect(px - 28, baseY - 28, 56, 28);
            for (let b = -18; b <= 12; b += 8) {
              ctx.fillRect(px + b, baseY - kh - 6, 5, 6);
            }
          } else {
            // Weathered ruined hilltop watchtower
            ctx.fillRect(px - 14, baseY - 46, 28, 46);
            ctx.fillRect(px - 14, baseY - 56, 12, 10);
            ctx.fillRect(px + 4, baseY - 52, 10, 6);
          }
          if (nightAlpha > 0.25) {
            ctx.fillStyle = '#ffd166';
            ctx.globalAlpha = Math.min(0.85, nightAlpha * 0.9);
            ctx.fillRect(px - 3, baseY - 28, 6, 8);
            ctx.globalAlpha = 1;
          }
        } else if (cRoll > 0.56 && seededRand(i - 1, 42, seed) <= 0.56) {
          // Arched stone causeway bridge
          ctx.fillRect(px - 36, baseY - 22, 72, 8);
          ctx.fillRect(px - 36, baseY - 14, 10, 14);
          ctx.fillRect(px - 5, baseY - 14, 10, 14);
          ctx.fillRect(px + 26, baseY - 14, 10, 14);
          ctx.strokeStyle = landNear;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(px - 16, baseY - 6, 12, Math.PI, 0);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(px + 16, baseY - 6, 12, Math.PI, 0);
          ctx.stroke();
        } else if (cRoll > 0.22) {
          // Highland pines
          ctx.beginPath();
          ctx.moveTo(px - 12, baseY);
          ctx.lineTo(px, baseY - 36 - seededRand(i, 45, seed) * 18);
          ctx.lineTo(px + 12, baseY);
          ctx.moveTo(px + 10, baseY);
          ctx.lineTo(px + 20, baseY - 26 - seededRand(i, 46, seed) * 12);
          ctx.lineTo(px + 30, baseY);
          ctx.closePath();
          ctx.fill();
        }
        continue;
      }
      if (arch === 'persian_oasis') {
        // Organic oasis: turquoise domes, windcatchers, desert walls & scattered date palms
        const baseY = 574;
        ctx.fillStyle = landNear;
        const pRoll = seededRand(i, 47, seed);
        if (pRoll > 0.8 && seededRand(i - 1, 47, seed) <= 0.8) {
          ctx.fillRect(px - 28, baseY - 26, 56, 26);
          ctx.beginPath();
          ctx.moveTo(px - 20, baseY - 26);
          ctx.quadraticCurveTo(px - 22, baseY - 56, px, baseY - 68);
          ctx.quadraticCurveTo(px + 22, baseY - 56, px + 20, baseY - 26);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = blendRgb(landNear, '#48c6b8', 0.34);
          ctx.beginPath();
          ctx.arc(px, baseY - 42, 13, Math.PI, 0);
          ctx.fill();
          ctx.fillStyle = landNear;
          ctx.fillRect(px - 1, baseY - 78, 2, 12);
          ctx.fillRect(px - 34, baseY - 64 - seededRand(i, 4, seed) * 12, 6, 76);
          ctx.fillRect(px + 28, baseY - 64, 6, 66);
        } else if (pRoll > 0.6 && seededRand(i - 1, 47, seed) <= 0.6) {
          ctx.fillRect(px - 16, baseY - 44, 32, 44);
          ctx.fillRect(px - 12, baseY - 62, 24, 18);
          ctx.strokeStyle = highlightCol;
          ctx.globalAlpha = 0.28;
          ctx.lineWidth = 1.4;
          for (let v = -8; v <= 8; v += 4) {
            ctx.beginPath();
            ctx.moveTo(px + v, baseY - 59);
            ctx.lineTo(px + v, baseY - 47);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        } else if (pRoll > 0.26) {
          const sway = Math.sin(tick * 0.022 + i) * 3;
          this.drawDatePalm(ctx, px + (seededRand(i, 48, seed) - 0.5) * 26, 42 + seededRand(i, 5, seed) * 24, sway, landNear);
        }
        continue;
      }
      if (arch === 'great_wall') {
        // Winding Great Wall of China undulating over mountain ridges with irregular watchtowers
        const baseY = 574;
        const wallY = baseY - 26 - Math.sin(i * 0.55 + seed * 0.3) * 16;
        const nextWallY = baseY - 26 - Math.sin((i + 1) * 0.55 + seed * 0.3) * 16;
        ctx.fillStyle = landNear;
        ctx.beginPath();
        ctx.moveTo(px - 36, baseY + 4);
        ctx.lineTo(px - 36, wallY);
        ctx.lineTo(px + 36, nextWallY);
        ctx.lineTo(px + 36, baseY + 4);
        ctx.closePath();
        ctx.fill();
        // Crenellated wall parapet along the ridge
        ctx.strokeStyle = landNear;
        ctx.lineWidth = 4;
        for (let b = -30; b <= 26; b += 14) {
          const t = (b + 36) / 72;
          const cy = wallY * (1 - t) + nextWallY * t;
          ctx.fillRect(px + b, cy - 6, 7, 6);
        }
        // Irregularly spaced square watchtowers (never every Nth tile)
        const twRoll = seededRand(i, 51, seed);
        if (twRoll > 0.72 && seededRand(i - 1, 51, seed) <= 0.72) {
          const towerH = 28 + seededRand(i, 52, seed) * 18;
          ctx.fillRect(px - 15, wallY - towerH, 30, towerH + 14);
          // Slightly curved watchtower roof cap
          ctx.beginPath();
          ctx.moveTo(px - 19, wallY - towerH);
          ctx.lineTo(px, wallY - towerH - 8);
          ctx.lineTo(px + 19, wallY - towerH);
          ctx.closePath();
          ctx.fill();
          if (nightAlpha > 0.22) {
            ctx.fillStyle = '#ffd580';
            ctx.globalAlpha = Math.min(0.85, nightAlpha * 0.9);
            ctx.fillRect(px - 8, wallY - towerH + 6, 4, 6);
            ctx.fillRect(px + 4, wallY - towerH + 6, 4, 6);
            ctx.globalAlpha = 1;
          }
          // Subtle beacon smoke puff on occasional watchtowers
          if (twRoll > 0.88) {
            ctx.fillStyle = highlightCol;
            ctx.globalAlpha = 0.14;
            const drift = Math.sin(tick * 0.02 + i) * 6;
            ctx.beginPath();
            ctx.arc(px + drift, wallY - towerH - 22, 8, 0, Math.PI * 2);
            ctx.arc(px + drift * 1.4 + 6, wallY - towerH - 34, 11, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          }
        }
        continue;
      }
      if (arch === 'ocean_ships') {
        // Open ocean with varied ancient sailing ships (galleon, junk, caravel, skiff) & buoy rock
        const sRoll = seededRand(i, 55, seed);
        if (sRoll > 0.74 && seededRand(i - 1, 55, seed) <= 0.74) {
          const bob = Math.sin(tick * 0.028 + i * 1.7) * 2.8;
          const tilt = Math.cos(tick * 0.028 + i * 1.7) * 0.04;
          const baseY = 570 + bob;
          const variant = seededRand(i, 56, seed);
          ctx.save();
          ctx.translate(px, baseY);
          ctx.rotate(tilt);
          ctx.fillStyle = landNear;
          if (variant > 0.66) {
            // Three-masted wooden galleon with billowing square sails
            ctx.beginPath();
            ctx.moveTo(-34, -8);
            ctx.lineTo(-26, 6);
            ctx.lineTo(24, 6);
            ctx.lineTo(36, -12);
            ctx.lineTo(22, -10);
            ctx.lineTo(-22, -10);
            ctx.closePath();
            ctx.fill();
            for (const mx of [-16, 0, 16]) {
              const mh = mx === 0 ? 52 : 40;
              ctx.fillRect(mx - 1.4, -mh, 2.8, mh - 8);
              ctx.beginPath();
              ctx.moveTo(mx - 10, -mh + 10);
              ctx.quadraticCurveTo(mx + 2, -mh + 18, mx - 9, -mh + 26);
              ctx.lineTo(mx + 8, -mh + 24);
              ctx.quadraticCurveTo(mx + 14, -mh + 16, mx + 7, -mh + 8);
              ctx.closePath();
              ctx.fill();
            }
          } else if (variant > 0.34) {
            // Eastern battened-sail junk vessel
            ctx.beginPath();
            ctx.moveTo(-28, -8);
            ctx.quadraticCurveTo(-12, 8, 18, 6);
            ctx.lineTo(32, -14);
            ctx.lineTo(14, -9);
            ctx.closePath();
            ctx.fill();
            ctx.fillRect(-3, -52, 2.6, 44);
            ctx.beginPath();
            ctx.moveTo(-3, -48);
            ctx.lineTo(18, -42);
            ctx.lineTo(20, -14);
            ctx.lineTo(-3, -14);
            ctx.closePath();
            ctx.fill();
          } else {
            // Small single-sail merchant skiff
            ctx.beginPath();
            ctx.moveTo(-18, -5);
            ctx.quadraticCurveTo(0, 6, 20, -5);
            ctx.closePath();
            ctx.fill();
            ctx.fillRect(-1, -34, 2, 30);
            ctx.beginPath();
            ctx.moveTo(0, -32);
            ctx.lineTo(14, -8);
            ctx.lineTo(0, -8);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        } else if (sRoll > 0.56) {
          // Gentle ocean swells
          ctx.strokeStyle = highlightCol;
          ctx.globalAlpha = 0.24;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(px - 26, 574);
          ctx.quadraticCurveTo(px, 569, px + 26, 574);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        continue;
      }
      if (arch === 'medieval_fort') {
        // Varied fortified bastions: curtain walls, gatehouses, palisades, trebuchet & watchtowers
        const baseY = 574;
        ctx.fillStyle = landNear;
        const fRoll = seededRand(i, 59, seed);
        if (fRoll > 0.78 && seededRand(i - 1, 59, seed) <= 0.78) {
          const styleF = seededRand(i, 60, seed);
          if (styleF > 0.5) {
            // Wide stone fort gatehouse with portcullis arch
            ctx.fillRect(px - 36, baseY - 34, 72, 34);
            ctx.fillRect(px - 36, baseY - 52, 16, 18);
            ctx.fillRect(px + 20, baseY - 52, 16, 18);
            for (let b = -34; b <= 30; b += 10) {
              ctx.fillRect(px + b, baseY - 56, 6, 4);
            }
            ctx.fillStyle = biome.palette.water;
            ctx.beginPath();
            ctx.arc(px, baseY - 12, 10, Math.PI, 0);
            ctx.fillRect(px - 10, baseY - 12, 20, 12);
            ctx.fill();
            ctx.fillStyle = landNear;
          } else {
            // Wooden siege trebuchet silhouette on hillock
            ctx.beginPath();
            ctx.moveTo(px - 22, baseY);
            ctx.lineTo(px, baseY - 32);
            ctx.lineTo(px + 22, baseY);
            ctx.strokeStyle = landNear;
            ctx.lineWidth = 3.2;
            ctx.stroke();
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(px - 28, baseY - 12);
            ctx.lineTo(px + 24, baseY - 46);
            ctx.stroke();
            ctx.fillRect(px - 30, baseY - 18, 10, 12);
          }
        } else if (fRoll > 0.52) {
          // Pointed timber palisade wall
          for (let p = -28; p <= 28; p += 8) {
            const ph = 20 + seededRand(i + p, 61, seed) * 10;
            ctx.beginPath();
            ctx.moveTo(px + p - 3, baseY);
            ctx.lineTo(px + p - 3, baseY - ph);
            ctx.lineTo(px + p, baseY - ph - 6);
            ctx.lineTo(px + p + 3, baseY - ph);
            ctx.lineTo(px + p + 3, baseY);
            ctx.closePath();
            ctx.fill();
          }
        } else if (fRoll > 0.34) {
          // Low stone curtain wall segment with banner
          ctx.fillRect(px - 36, baseY - 22, 72, 22);
          for (let b = -32; b <= 24; b += 12) {
            ctx.fillRect(px + b, baseY - 28, 7, 6);
          }
        }
        continue;
      }
      if (arch === 'farmland_crops') {
        // Patchwork crop rows, haystacks, wooden fences, scarecrow & occasional barn/silo
        const baseY = 576;
        const fieldWarm = blendRgb(landNear, '#b89440', 0.28);
        ctx.fillStyle = landNear;
        ctx.beginPath();
        ctx.moveTo(px - 48, baseY);
        ctx.quadraticCurveTo(px, baseY - 10 - seededRand(i, 3, seed) * 10, px + 48, baseY);
        ctx.closePath();
        ctx.fill();
        const farmRoll = seededRand(i, 63, seed);
        if (farmRoll > 0.82 && seededRand(i - 1, 63, seed) <= 0.82) {
          // Rustic wooden barn & cylindrical grain silo
          ctx.fillRect(px - 22, baseY - 26, 40, 26);
          ctx.beginPath();
          ctx.moveTo(px - 26, baseY - 26);
          ctx.lineTo(px - 14, baseY - 40);
          ctx.lineTo(px + 10, baseY - 40);
          ctx.lineTo(px + 22, baseY - 26);
          ctx.closePath();
          ctx.fill();
          ctx.fillRect(px + 22, baseY - 44, 14, 44);
          ctx.beginPath();
          ctx.arc(px + 29, baseY - 44, 7, Math.PI, 0);
          ctx.fill();
          if (nightAlpha > 0.25) {
            ctx.fillStyle = '#ffd580';
            ctx.fillRect(px - 6, baseY - 18, 8, 8);
            ctx.fillStyle = landNear;
          }
        } else if (farmRoll > 0.56) {
          // Swaying golden wheat / corn crop stalks
          const sway = Math.sin(tick * 0.032 + i * 1.1) * 3;
          ctx.strokeStyle = fieldWarm;
          ctx.lineWidth = 1.6;
          for (let c = -28; c <= 28; c += 7) {
            const ch = 14 + seededRand(i + c, 64, seed) * 14;
            ctx.beginPath();
            ctx.moveTo(px + c, baseY);
            ctx.quadraticCurveTo(px + c + sway * 0.5, baseY - ch * 0.55, px + c + sway, baseY - ch);
            ctx.stroke();
          }
        } else if (farmRoll > 0.34) {
          // Rounded haystacks & split-rail fence
          ctx.fillStyle = fieldWarm;
          ctx.beginPath();
          ctx.arc(px - 14, baseY - 6, 10, Math.PI, 0);
          ctx.arc(px + 8, baseY - 6, 12, Math.PI, 0);
          ctx.fill();
          ctx.fillStyle = landNear;
          ctx.fillRect(px - 30, baseY - 12, 2, 12);
          ctx.fillRect(px + 24, baseY - 12, 2, 12);
          ctx.fillRect(px - 30, baseY - 8, 56, 2);
        } else if (farmRoll > 0.2) {
          // Lone wooden scarecrow overlooking the fields
          ctx.strokeStyle = landNear;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px, baseY);
          ctx.lineTo(px, baseY - 26);
          ctx.moveTo(px - 10, baseY - 18);
          ctx.lineTo(px + 10, baseY - 18);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(px, baseY - 29, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        continue;
      }
      if (arch === 'viking_harbor') {
        // Nordic timber longhouses, dragon-prow longships, wooden piers & pine bluffs
        const baseY = 574;
        ctx.fillStyle = landNear;
        const vRoll = seededRand(i, 66, seed);
        if (vRoll > 0.78 && seededRand(i - 1, 66, seed) <= 0.78) {
          // Dragon-prow Viking longship gliding offshore
          const bob = Math.sin(tick * 0.03 + i) * 2.2;
          ctx.beginPath();
          ctx.moveTo(px - 32, baseY - 14 + bob);
          ctx.quadraticCurveTo(px - 22, baseY + bob, px, baseY + bob);
          ctx.quadraticCurveTo(px + 22, baseY + bob, px + 34, baseY - 18 + bob);
          ctx.lineTo(px + 28, baseY - 16 + bob);
          ctx.lineTo(px - 24, baseY - 8 + bob);
          ctx.closePath();
          ctx.fill();
          ctx.fillRect(px - 1.5, baseY - 40 + bob, 3, 36);
          ctx.beginPath();
          ctx.moveTo(px - 16, baseY - 34 + bob);
          ctx.quadraticCurveTo(px, baseY - 24 + bob, px + 16, baseY - 34 + bob);
          ctx.lineTo(px + 14, baseY - 12 + bob);
          ctx.lineTo(px - 14, baseY - 12 + bob);
          ctx.closePath();
          ctx.fill();
        } else if (vRoll > 0.56) {
          // Timber Nordic longhouse with curved peaked roof
          ctx.beginPath();
          ctx.moveTo(px - 28, baseY);
          ctx.lineTo(px - 22, baseY - 22);
          ctx.quadraticCurveTo(px, baseY - 36, px + 22, baseY - 22);
          ctx.lineTo(px + 28, baseY);
          ctx.closePath();
          ctx.fill();
          if (nightAlpha > 0.25) {
            ctx.fillStyle = '#ffbe66';
            ctx.fillRect(px - 4, baseY - 12, 8, 8);
            ctx.fillStyle = landNear;
          }
        } else if (vRoll > 0.26) {
          // Coastal spruce pine cluster
          ctx.beginPath();
          ctx.moveTo(px - 10, baseY);
          ctx.lineTo(px, baseY - 36 - seededRand(i, 67, seed) * 18);
          ctx.lineTo(px + 10, baseY);
          ctx.closePath();
          ctx.fill();
        }
        continue;
      }
      if (arch === 'bamboo_forest') {
        // Towering layered swaying bamboo culms of varied heights & airy leaf canopies
        const baseY = 576;
        const bambooCol = blendRgb(landNear, '#427c5e', 0.28);
        const culmCount = 3 + Math.floor(seededRand(i, 70, seed) * 4);
        for (let c = 0; c < culmCount; c++) {
          const bx = px - 28 + c * (56 / Math.max(1, culmCount - 1)) + (seededRand(i + c, 71, seed) - 0.5) * 8;
          const bh = 62 + seededRand(i + c * 3, 72, seed) * 66;
          const sway = Math.sin(tick * 0.02 + i + c * 0.8) * (4 + seededRand(i + c, 73, seed) * 3);
          ctx.strokeStyle = c % 2 === 0 ? landNear : bambooCol;
          ctx.lineWidth = 2.6 + seededRand(i + c, 74, seed) * 2.4;
          ctx.beginPath();
          ctx.moveTo(bx, baseY);
          ctx.quadraticCurveTo(bx + sway * 0.4, baseY - bh * 0.5, bx + sway, baseY - bh);
          ctx.stroke();
          // Airy bamboo leaf clusters near top
          ctx.fillStyle = c % 2 === 0 ? landNear : bambooCol;
          ctx.beginPath();
          ctx.ellipse(bx + sway + 7, baseY - bh + 8, 12, 3.2, 0.3, 0, Math.PI * 2);
          ctx.ellipse(bx + sway - 8, baseY - bh + 16, 10, 2.8, -0.35, 0, Math.PI * 2);
          ctx.fill();
        }
        continue;
      }
      if (arch === 'archipelago') {
        // Scattered volcanic & forested islands separated by open sea channels
        const aRoll = seededRand(i, 75, seed);
        if (aRoll < 0.46) continue; // Wide calm sea channels
        const baseY = 576;
        const iw = 24 + seededRand(i, 76, seed) * 38;
        const ih = 20 + seededRand(i, 77, seed) * 44;
        ctx.fillStyle = landNear;
        ctx.beginPath();
        ctx.moveTo(px - iw, baseY);
        ctx.quadraticCurveTo(px - iw * 0.35, baseY - ih, px, baseY - ih * 0.92);
        ctx.quadraticCurveTo(px + iw * 0.45, baseY - ih * 0.72, px + iw, baseY);
        ctx.closePath();
        ctx.fill();
        if (aRoll > 0.78) {
          // Lone cliff pine or palm cresting the island
          const sway = Math.sin(tick * 0.024 + i) * 3;
          this.drawDatePalm(ctx, px - 4, 24 + seededRand(i, 78, seed) * 18, sway, landNear);
        }
        continue;
      }
      if (arch === 'cactus_desert') {
        // Sweeping arid basins with varied saguaro cacti, prickly pears & sun-bleached boulders
        const baseY = 575;
        ctx.fillStyle = landNear;
        ctx.beginPath();
        ctx.moveTo(px - 44, baseY + 4);
        ctx.quadraticCurveTo(px, baseY - 6 - seededRand(i, 3, seed) * 8, px + 44, baseY + 4);
        ctx.closePath();
        ctx.fill();
        const kRoll = seededRand(i, 80, seed);
        if (kRoll > 0.48) {
          // Saguaro cactus with organic height & random arm arrangement
          const ch = 28 + seededRand(i, 81, seed) * 36;
          const cw = 5.5 + seededRand(i, 82, seed) * 2.5;
          ctx.fillStyle = blendRgb(landNear, '#3e6e48', 0.24);
          ctx.beginPath();
          ctx.roundRect(px - cw / 2, baseY - ch, cw, ch, cw / 2);
          ctx.fill();
          if (seededRand(i, 83, seed) > 0.22) {
            const leftArmY = baseY - ch * (0.45 + seededRand(i, 84, seed) * 0.25);
            const leftArmH = 12 + seededRand(i, 85, seed) * 12;
            ctx.beginPath();
            ctx.roundRect(px - 15, leftArmY - 3, 15, 4.8, 2.4);
            ctx.roundRect(px - 15, leftArmY - leftArmH, 4.8, leftArmH, 2.4);
            ctx.fill();
          }
          if (seededRand(i, 86, seed) > 0.34) {
            const rightArmY = baseY - ch * (0.35 + seededRand(i, 87, seed) * 0.28);
            const rightArmH = 10 + seededRand(i, 88, seed) * 14;
            ctx.beginPath();
            ctx.roundRect(px, rightArmY - 3, 14, 4.8, 2.4);
            ctx.roundRect(px + 9.5, rightArmY - rightArmH, 4.8, rightArmH, 2.4);
            ctx.fill();
          }
        } else if (kRoll > 0.24) {
          // Low prickly-pear cluster & boulder
          ctx.fillStyle = landNear;
          ctx.beginPath();
          ctx.ellipse(px - 10, baseY - 6, 14, 7, 0, Math.PI, 0);
          ctx.fill();
          ctx.fillStyle = blendRgb(landNear, '#42704a', 0.22);
          ctx.beginPath();
          ctx.ellipse(px + 12, baseY - 8, 5.5, 7.5, -0.25, 0, Math.PI * 2);
          ctx.ellipse(px + 18, baseY - 12, 4.5, 6.5, 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
        continue;
      }
      if (arch === 'misty_swamp') {
        // Gnarled bald cypress trees with organic spacing & open misty bayou stretches
        const baseY = 576;
        const swRoll = seededRand(i, 89, seed);
        ctx.fillStyle = landNear;
        ctx.beginPath();
        ctx.ellipse(px, baseY, 26 + seededRand(i, 3, seed) * 18, 7, 0, Math.PI, 0);
        ctx.fill();
        if (swRoll > 0.36) {
          const th = 46 + seededRand(i, 4, seed) * 44;
          ctx.beginPath();
          ctx.moveTo(px - 14, baseY);
          ctx.quadraticCurveTo(px - 4, baseY - 18, px - 3, baseY - th);
          ctx.lineTo(px + 3, baseY - th);
          ctx.quadraticCurveTo(px + 4, baseY - 18, px + 14, baseY);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(px, baseY - th + 4, 24 + seededRand(i, 5, seed) * 12, 9, 0, 0, Math.PI * 2);
          ctx.ellipse(px - 14, baseY - th + 12, 16, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          const sway = Math.sin(tick * 0.02 + i * 1.4) * 3;
          ctx.strokeStyle = landNear;
          ctx.lineWidth = 1.6;
          for (let m = -20; m <= 18; m += 9) {
            const mLen = 12 + seededRand(i + m, 8, seed) * 20;
            ctx.beginPath();
            ctx.moveTo(px + m, baseY - th + 9);
            ctx.quadraticCurveTo(px + m + sway * 0.5, baseY - th + 9 + mLen * 0.5, px + m + sway, baseY - th + 9 + mLen);
            ctx.stroke();
          }
        }
        continue;
      }
      if (arch === 'red_dunes') {
        // Endless crimson-tinted wind-swept desert ergs & rare natural rock arch
        const baseY = 578;
        const crimsonDune = blendRgb(landNear, '#8b3e2f', 0.34);
        ctx.fillStyle = crimsonDune;
        const duneH = 16 + seededRand(i, 3, seed) * 32;
        ctx.beginPath();
        ctx.moveTo(px - 56, baseY);
        ctx.quadraticCurveTo(px + (seededRand(i, 4, seed) - 0.5) * 28, baseY - duneH, px + 56, baseY);
        ctx.closePath();
        ctx.fill();
        if (seededRand(i, 91, seed) > 0.86 && seededRand(i - 1, 91, seed) <= 0.86) {
          ctx.strokeStyle = crimsonDune;
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.arc(px, baseY - 12, 22, Math.PI, 0);
          ctx.stroke();
        }
        continue;
      }
      if (arch === 'volcanic_caldera') {
        // Dark volcanic crags with organic magma fissures
        const baseY = 576;
        ctx.fillStyle = landNear;
        const vh = 24 + seededRand(i, 4, seed) * 48;
        ctx.beginPath();
        ctx.moveTo(px - 42, baseY);
        ctx.lineTo(px - 16, baseY - vh);
        ctx.lineTo(px + 2, baseY - vh * (0.65 + seededRand(i, 5, seed) * 0.25));
        ctx.lineTo(px + 18, baseY - vh * 0.94);
        ctx.lineTo(px + 42, baseY);
        ctx.closePath();
        ctx.fill();
        if (seededRand(i, 92, seed) > 0.42) {
          const pulse = 0.3 + 0.28 * Math.sin(tick * 0.045 + i * 2.3);
          ctx.fillStyle = '#ff6b35';
          ctx.globalAlpha = pulse;
          ctx.beginPath();
          ctx.ellipse(px - 4, baseY - 4, 14 + seededRand(i, 6, seed) * 12, 3.5, 0, Math.PI, 0);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        continue;
      }
      if (arch === 'bamboo_marsh') {
        // Mirror wetlands with sedge tufts and rare wading heron silhouettes
        const baseY = 574;
        ctx.fillStyle = landNear;
        ctx.beginPath();
        ctx.ellipse(px, baseY + 2, 22 + seededRand(i, 3, seed) * 18, 5, 0, Math.PI, 0);
        ctx.fill();
        const sway = Math.sin(tick * 0.03 + i) * 2.5;
        ctx.strokeStyle = landNear;
        ctx.lineWidth = 1.8;
        for (let r = -18; r <= 18; r += 9) {
          if (seededRand(i + r, 93, seed) < 0.25) continue;
          const rh = 16 + seededRand(i + r, 7, seed) * 20;
          ctx.beginPath();
          ctx.moveTo(px + r, baseY);
          ctx.quadraticCurveTo(px + r + sway * 0.5, baseY - rh * 0.5, px + r + sway, baseY - rh);
          ctx.stroke();
        }
        if (seededRand(i, 94, seed) > 0.8 && seededRand(i - 1, 94, seed) <= 0.8) {
          const hx = px + 6;
          ctx.strokeStyle = landNear;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(hx - 2, baseY);
          ctx.lineTo(hx - 2, baseY - 12);
          ctx.moveTo(hx + 2, baseY);
          ctx.lineTo(hx + 2, baseY - 12);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(hx, baseY - 14, 6, 3.2, -0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(hx + 4, baseY - 15);
          ctx.quadraticCurveTo(hx + 9, baseY - 22, hx + 6, baseY - 27);
          ctx.lineTo(hx + 11, baseY - 26);
          ctx.stroke();
        }
        continue;
      }
      if (arch === 'autumn_valley') {
        // Warm russet/amber autumn foliage hills with varied deciduous tree clusters
        const baseY = 576;
        const autumnWarm = blendRgb(landNear, '#b35a2a', 0.34);
        const autumnGold = blendRgb(landNear, '#c98932', 0.28);
        ctx.fillStyle = landNear;
        ctx.beginPath();
        ctx.moveTo(px - 48, baseY);
        ctx.quadraticCurveTo(px, baseY - 14 - seededRand(i, 3, seed) * 14, px + 48, baseY);
        ctx.closePath();
        ctx.fill();
        if (seededRand(i, 95, seed) > 0.24) {
          const aCount = 1 + Math.floor(seededRand(i, 96, seed) * 3);
          for (let t = 0; t < aCount; t++) {
            const tx = px + (t - (aCount - 1) * 0.5) * 20;
            const tr = 11 + seededRand(i + t, 97, seed) * 10;
            ctx.fillStyle = (i + t) % 2 === 0 ? autumnWarm : autumnGold;
            ctx.beginPath();
            ctx.arc(tx, baseY - tr - 4, tr, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        continue;
      }
      if (arch === 'african_savanna') {
        this.drawAfricanSavannaSlot(ctx, px, i, tick, seed, landNear, nightAlpha);
        continue;
      }
      if (arch === 'egypt_pyramids') {
        this.drawEgyptPyramidsSlot(ctx, px, i, tick, seed, landNear, biome.palette.low, nightAlpha);
        continue;
      }
      if (arch === 'mayan_aztec') {
        this.drawMayanAztecSlot(ctx, px, i, tick, seed, landNear, biome.palette.low, nightAlpha);
        continue;
      }
      if (arch === 'greek_temples') {
        this.drawGreekTemplesSlot(ctx, px, i, seed, landNear, nightAlpha);
        continue;
      }
      if (arch === 'angkor_jungle') {
        this.drawAngkorJungleSlot(ctx, px, i, landNear, nightAlpha);
        continue;
      }
      if (arch === 'nordic_fjords') {
        this.drawNordicFjordsSlot(ctx, px, i, tick, seed, landNear, nightAlpha);
        continue;
      }
      if (arch === 'inca_andes') {
        this.drawIncaAndesSlot(ctx, px, i, tick, landNear, biome.palette.low, nightAlpha);
        continue;
      }
      if (arch === 'himalayan_monasteries') {
        this.drawHimalayanMonasteriesSlot(ctx, px, i, tick, seed, landNear, highlightCol, nightAlpha);
        continue;
      }
      if (arch === 'bosphorus_domes') {
        this.drawBosphorusDomesSlot(ctx, px, i, tick, landNear, nightAlpha);
        continue;
      }
      if (arch === 'venetian_lagoon') {
        this.drawVenetianLagoonSlot(ctx, px, i, tick, landNear, nightAlpha);
        continue;
      }
      if (arch === 'moroccan_kasbah') {
        this.drawMoroccanKasbahSlot(ctx, px, i, tick, seed, landNear, nightAlpha);
        continue;
      }
      if (arch === 'polynesian_atoll') {
        this.drawPolynesianAtollSlot(ctx, px, i, tick, seed, landNear, nightAlpha);
        continue;
      }
      if (arch === 'mekong_village') {
        this.drawMekongVillageSlot(ctx, px, i, tick, seed, landNear, nightAlpha);
        continue;
      }
      if (arch === 'salt_flats') {
        this.drawSaltFlatsSlot(ctx, px, i, seed, landNear, highlightCol);
        continue;
      }
      if (arch === 'redwood_forest') {
        this.drawRedwoodForestSlot(ctx, px, i, seed, landNear, highlightCol);
        continue;
      }
      if (arch === 'basalt_stacks') {
        this.drawBasaltStacksSlot(ctx, px, i, tick, seed, landNear, highlightCol);
        continue;
      }
      if (arch === 'northern_taiga') {
        this.drawNorthernTaigaSlot(ctx, px, i, seed, landNear, highlightCol);
        continue;
      }

      // East Asian classic motifs (pagoda, bamboo, shrine, lantern_village)
      const drawPagoda = (arch === 'pagoda' && i % 3 === 0) || (roll < 0.22 && i % 4 === 0);
      const drawBamboo = (arch === 'bamboo' && i % 2 === 0) || (roll >= 0.22 && roll < 0.5);
      const drawShrine = arch === 'shrine' && i % 4 === 0;
      const drawHouse = (arch === 'lantern_village' && i % 2 === 0) || roll >= 0.72;

      if (drawPagoda) {
        for (let j = 0; j < 3; j++) {
          const baseY = 562 - j * 25;
          const tierW = 24 - j * 4;
          ctx.fillStyle = landNear;
          ctx.fillRect(px - tierW / 2, baseY - 14, tierW, 15);
          ctx.beginPath();
          ctx.moveTo(px - 32 + j * 6, baseY - 14);
          ctx.quadraticCurveTo(px, baseY - 26, px + 32 - j * 6, baseY - 14);
          ctx.lineTo(px + 22 - j * 5, baseY - 12);
          ctx.lineTo(px - 22 + j * 5, baseY - 12);
          ctx.closePath();
          ctx.fill();
          if (nightAlpha > 0.14) {
            ctx.fillStyle = '#ffc54a';
            ctx.fillRect(px - 2.5, baseY - 10, 5, 6);
          }
        }
        ctx.fillStyle = landNear;
        ctx.fillRect(px - 1.5, 470, 3, 24);
      } else if (drawShrine) {
        // Hilltop vermilion/ink Torii or Moon-Gate silhouette
        const topY = 520;
        ctx.fillRect(px - 14, topY, 4.5, 58);
        ctx.fillRect(px + 10, topY, 4.5, 58);
        ctx.fillRect(px - 19, topY + 11, 38, 4);
        ctx.beginPath();
        ctx.moveTo(px - 25, topY - 2);
        ctx.quadraticCurveTo(px, topY + 4, px + 25, topY - 2);
        ctx.lineTo(px + 22, topY + 5);
        ctx.quadraticCurveTo(px, topY + 8, px - 22, topY + 5);
        ctx.closePath();
        ctx.fill();
        if (nightAlpha > 0.25) {
          this.drawGlow(ctx, px, topY + 26, 12, '#ffb347', 0.48);
        }
      } else if (drawBamboo) {
        for (let j = 0; j < 2; j++) {
          const a = px + j * 18;
          const topY = 562 - (36 + h * 0.62 * (j === 0 ? 1 : 0.78));
          const sway = Math.sin(tick * 0.018 + i + j * 1.4) * 4;
          const midY = (578 + topY) * 0.5;
          ctx.strokeStyle = landNear;
          ctx.lineWidth = 2.8 - j * 0.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(a, 578);
          ctx.quadraticCurveTo(a + sway * 0.4 + 2, midY, a + sway + 6, topY);
          ctx.stroke();

          ctx.fillStyle = landNear;
          const tipX = a + sway + 6;
          const leaves: [number, number, number, number][] = [
            [tipX, topY + 2, -16, -6],
            [tipX, topY + 2, 17, -4],
            [tipX, topY + 4, 13, 7],
            [a + sway * 0.5 + 2, midY - 6, -13, -5],
            [a + sway * 0.5 + 2, midY - 2, 12, -3],
          ];
          for (const [lx, ly, dx, dy] of leaves) {
            ctx.beginPath();
            ctx.moveTo(lx, ly);
            ctx.quadraticCurveTo(lx + dx * 0.55, ly + dy - 4, lx + dx, ly + dy);
            ctx.quadraticCurveTo(lx + dx * 0.45, ly + dy + 2, lx, ly);
            ctx.fill();
          }
        }
      } else if (drawHouse) {
        const roofY = 568 - h * 0.44;
        const houseW = 42;
        ctx.fillRect(px, roofY + 2, houseW, h * 0.44 + 12);
        ctx.beginPath();
        ctx.moveTo(px - 12, roofY - 2);
        ctx.quadraticCurveTo(px - 2, roofY + 3, px + houseW * 0.5, roofY - 15);
        ctx.quadraticCurveTo(px + houseW + 2, roofY + 3, px + houseW + 12, roofY - 2);
        ctx.quadraticCurveTo(px + houseW * 0.5, roofY + 6, px - 12, roofY - 2);
        ctx.closePath();
        ctx.fill();
        if (nightAlpha > 0.1 || seededRand(i, 19, seed) > 0.3) {
          ctx.fillStyle = '#ffc94d';
          ctx.fillRect(px + 14, roofY + 10, 14, 10);
          ctx.fillStyle = landNear;
          ctx.fillRect(px + 20.5, roofY + 10, 1.3, 10);
          ctx.fillRect(px + 14, roofY + 14.5, 14, 1.3);
        }
      } else {
        ctx.beginPath();
        ctx.moveTo(px - 46, 578);
        ctx.quadraticCurveTo(px, 578 - h * 0.88, px + 46, 578);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Calm dark reflective water band along bottom horizon (glassy sky mirror during Salt Flats)
    if (biome.architecture === 'salt_flats') {
      const mirrorGrad = ctx.createLinearGradient(0, 568, 0, 602);
      mirrorGrad.addColorStop(0, blendRgb(biome.palette.low, biome.palette.water, 0.25));
      mirrorGrad.addColorStop(1, blendRgb(biome.palette.mid, biome.palette.water, 0.55));
      ctx.fillStyle = mirrorGrad;
    } else {
      ctx.fillStyle = biome.palette.water;
    }
    ctx.fillRect(0, 568, worldWidth, 34);

    if (biome.architecture === 'salt_flats') {
      // Draw inverted cairn reflections directly on top of the glassy mirror water band
      ctx.fillStyle = landNear;
      ctx.globalAlpha = 0.34;
      for (let i = Math.floor(near / stepNear) - 1; i * stepNear - near < worldWidth + stepNear * 2; i++) {
        const px = i * stepNear - near;
        if (px < -75 || px > worldWidth + 75) continue;
        const slotStage = Math.max(0, Math.floor((i * stepNear) / stageScrollSpan));
        if (getArchitectureForStage(slotStage, seed) !== 'salt_flats') continue;
        if (seededRand(i, 29, seed) <= 0.78) continue;
        const h = 10 + seededRand(i, 33, seed) * 10;
        ctx.beginPath();
        ctx.moveTo(px - 10, 569);
        ctx.lineTo(px - 3, 569 + h * 0.85);
        ctx.lineTo(px + 3, 569 + h * 0.85);
        ctx.lineTo(px + 10, 569);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Subtle sun/moon shimmer column reflecting directly beneath the active celestial body
    const sky = biome.palette;
    const reflectSun = sky.sunElevation > -0.1;
    const reflectAlpha = reflectSun
      ? smooth01((sky.sunElevation + 0.1) / 0.45) * 0.34
      : smooth01((sky.moonElevation + 0.1) / 0.45) * 0.28;
    if (reflectAlpha > 0.02) {
      const rxCenter = 52 + (worldWidth - 104) * (reflectSun ? sky.sunProgress : sky.moonProgress);
      ctx.strokeStyle = reflectSun ? '#ffe2a3' : '#cddeff';
      ctx.lineWidth = 1.8;
      ctx.globalAlpha = reflectAlpha;
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const w = 44 - i * 6 + Math.sin(tick * 0.06 + i * 1.4) * 5;
        const ry = 572 + i * 5.2;
        ctx.moveTo(rxCenter - w * 0.5, ry);
        ctx.lineTo(rxCenter + w * 0.5, ry);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.strokeStyle = nightAlpha > 0.45 ? 'rgba(186, 206, 255, 0.16)' : 'rgba(255, 224, 178, 0.18)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rx = wrap(i * (worldWidth / 7) - tick * 0.55, worldWidth + 60) - 30;
      const ry = 576 + (i % 3) * 7;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + 26 + (i % 2) * 14, ry);
    }
    ctx.stroke();

    // Occasional serene drifting river boat spectacle along the calm water band
    if (spectacle && spectacle.kind === 'river_boat') {
      this.drawSpectacle(ctx, worldWidth, tick, spectacle, biome);
    }
  }

  private drawWeather(
    ctx: CanvasRenderingContext2D,
    worldWidth: number,
    tick: number,
    seed: number,
    kind: WeatherKind,
    alpha: number
  ): void {
    if (kind === 'clear' || alpha <= 0.01) return;

    if (this.cachedWeatherSeed !== seed) {
      this.cachedWeatherSeed = seed;
      this.cachedWeather = Array.from({ length: 54 }, (_, i) => ({
        xNorm: seededRand(i, 8, seed),
        yNorm: seededRand(i, 9, seed),
      }));
    }

    const maxCount = worldWidth <= 440 ? 36 : 54;
    const count = Math.min(maxCount, Math.floor(worldWidth * 0.08) + 22);
    ctx.globalAlpha = alpha;

    if (kind === 'petals') {
      ctx.fillStyle = '#ffbfd0';
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const w = this.cachedWeather[i];
        const sway = Math.sin(tick * 0.025 + i * 1.3) * 16;
        const x = wrap(w.xNorm * worldWidth - tick * 0.9 + sway, worldWidth + 20) - 10;
        const y = wrap(w.yNorm * WORLD_HEIGHT + tick * 0.65, WORLD_HEIGHT + 20) - 10;
        const rot = tick * 0.03 + i;
        ctx.moveTo(x + Math.cos(rot) * 3.8, y + Math.sin(rot) * 3.8);
        ctx.ellipse(x, y, 3.8, 2.1, rot, 0, Math.PI * 2);
      }
      ctx.fill();
    } else if (kind === 'snow') {
      ctx.fillStyle = '#f2f7ff';
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const w = this.cachedWeather[i];
        const sway = Math.sin(tick * 0.025 + i * 1.3) * 16;
        const x = wrap(w.xNorm * worldWidth - tick * 0.25 + sway * 0.7, worldWidth);
        const y = wrap(w.yNorm * WORLD_HEIGHT + tick * 0.75, WORLD_HEIGHT);
        const r = 1.5 + (i % 2) * 0.8;
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
      ctx.fill();
    } else if (kind === 'rain') {
      ctx.fillStyle = 'rgba(196, 224, 255, 0.72)';
      for (let i = 0; i < count; i++) {
        const w = this.cachedWeather[i];
        const x = wrap(w.xNorm * worldWidth - tick * 2.3, worldWidth);
        const y = wrap(w.yNorm * WORLD_HEIGHT + tick * 7.2, WORLD_HEIGHT);
        ctx.fillRect(x, y, 1.4, 12);
      }
    } else {
      // Fireflies
      ctx.fillStyle = '#ecff82';
      for (let i = 0; i < count; i++) {
        const w = this.cachedWeather[i];
        const sway = Math.sin(tick * 0.025 + i * 1.3) * 16;
        const x = wrap(w.xNorm * worldWidth + sway, worldWidth);
        const y = 330 + w.yNorm * 235 + Math.cos(tick * 0.028 + i) * 14;
        const pulse = 0.4 + 0.6 * Math.sin(tick * 0.08 + i * 2.4);
        ctx.globalAlpha = alpha * pulse;
        ctx.beginPath();
        ctx.arc(x, y, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawSpiritOrb(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    col: OrbColor,
    phase: number
  ): void {
    ctx.save();
    ctx.translate(x, y);

    this.drawGlow(ctx, 0, 0, 22, col, 0.85);

    // Dark crisp rim for daylight readability
    ctx.fillStyle = 'rgba(22, 14, 38, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, 10.6, 0, Math.PI * 2);
    ctx.fill();

    // Glowing orb core
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(0, 0, 9.2, 0, Math.PI * 2);
    ctx.fill();

    // Colorblind-friendly distinct inner emblem per color
    ctx.fillStyle = '#fffdf4';
    ctx.save();
    ctx.rotate(Math.sin(phase * 0.04) * 0.14);
    if (col === '#ffb347') {
      // Amber: 4-point celestial star
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 5.6 : 2.1;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
    } else if (col === '#ff6f91') {
      // Rose: tiny lotus blossom dot triad
      ctx.beginPath();
      ctx.arc(0, -1.6, 2.7, 0, Math.PI * 2);
      ctx.moveTo(-0.4, 1.8);
      ctx.arc(-2.6, 1.8, 2.2, 0, Math.PI * 2);
      ctx.moveTo(4.8, 1.8);
      ctx.arc(2.6, 1.8, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Jade: crisp diamond
      ctx.beginPath();
      ctx.moveTo(0, -5.2);
      ctx.lineTo(4.2, 0);
      ctx.lineTo(0, 5.2);
      ctx.lineTo(-4.2, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.restore();
  }

  private drawPickupLantern(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    col: OrbColor,
    tick: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(tick * 0.05) * 0.1);

    this.drawGlow(ctx, 0, 0, 34, '#ffdc78', 0.78);

    // Tassel cord
    ctx.strokeStyle = '#ffc532';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(Math.sin(tick * 0.09) * 3, 25);
    ctx.stroke();

    // Body
    ctx.fillStyle = '#ff9d3b';
    ctx.strokeStyle = '#5a2018';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-11, -13, 22, 26, 9);
    ctx.fill();
    ctx.stroke();

    // Ribs
    ctx.strokeStyle = 'rgba(255, 232, 168, 0.6)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-4, -12);
    ctx.lineTo(-4, 12);
    ctx.moveTo(4, -12);
    ctx.lineTo(4, 12);
    ctx.stroke();

    // Caps
    ctx.fillStyle = '#3c1e44';
    ctx.fillRect(-6, -16, 12, 4);
    ctx.fillRect(-6, 12, 12, 4);

    // Inner candle glow
    ctx.fillStyle = '#fff9d6';
    ctx.beginPath();
    ctx.arc(0, 1, 4.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawPearl(ctx: CanvasRenderingContext2D, x: number, y: number, tick: number): void {
    const pulse = 1 + Math.sin(tick * 0.09) * 0.08;
    ctx.save();
    ctx.translate(x, y);

    this.drawGlow(ctx, 0, 0, 34 * pulse, '#bff4ff', 0.88);

    ctx.fillStyle = '#eafcff';
    ctx.beginPath();
    ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
    ctx.fill();

    // Specular pearl gleam
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-4, -4, 4, 0, Math.PI * 2);
    ctx.fill();

    // Orbiting cyan ring
    ctx.strokeStyle = 'rgba(191, 244, 255, 0.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 6, tick * 0.04, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  private drawStormCloud(ctx: CanvasRenderingContext2D, cloud: StormCloud, tick: number): void {
    ctx.save();
    ctx.translate(cloud.x, cloud.y);
    ctx.scale(cloud.scale, cloud.scale);

    const isThunder = cloud.kind === 'thunder';
    const isGale = cloud.kind === 'gale';
    const baseCol = isThunder ? '#4f4372' : isGale ? '#52658a' : '#8d88b0';
    const highlightCol = isThunder ? '#7b6ea3' : isGale ? '#8aa6cf' : '#bab4d6';
    const rimCol = isThunder ? '#2a1f45' : isGale ? '#273652' : '#4a436d';

    // Trailing wind streaks for Gale Squall
    if (isGale) {
      ctx.strokeStyle = 'rgba(205, 232, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(28, i * 10);
        ctx.lineTo(52 + Math.sin(tick * 0.2 + i) * 8, i * 10);
        ctx.stroke();
      }
    }

    // Drop shadow base
    ctx.fillStyle = rimCol;
    ctx.beginPath();
    ctx.arc(0, 4, 21, 0, Math.PI * 2);
    ctx.moveTo(-7, 9);
    ctx.arc(-22, 9, 15, 0, Math.PI * 2);
    ctx.moveTo(37.5, 9);
    ctx.arc(22, 9, 15.5, 0, Math.PI * 2);
    ctx.fill();

    // Main body puffs
    ctx.fillStyle = baseCol;
    ctx.beginPath();
    ctx.arc(0, 0, 20.5, 0, Math.PI * 2);
    ctx.moveTo(-7.5, 6);
    ctx.arc(-22, 6, 14.5, 0, Math.PI * 2);
    ctx.moveTo(37, 6);
    ctx.arc(22, 6, 15, 0, Math.PI * 2);
    ctx.fill();

    // Top moonlight highlight cap
    ctx.fillStyle = highlightCol;
    ctx.beginPath();
    ctx.arc(-4, -5, 13, 0, Math.PI * 2);
    ctx.moveTo(23, -1);
    ctx.arc(13, -1, 10, 0, Math.PI * 2);
    ctx.moveTo(-9.5, 2);
    ctx.arc(-18, 2, 8.5, 0, Math.PI * 2);
    ctx.fill();

    // Subtle lightning crackle telegraph inside Thunderhead
    if (isThunder && Math.sin(tick * 0.12 + cloud.phase) > 0.65) {
      ctx.strokeStyle = '#ffe082';
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-2, 4);
      ctx.lineTo(-8, 15);
      ctx.lineTo(1, 14);
      ctx.lineTo(-4, 27);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawDragon(
    ctx: CanvasRenderingContext2D,
    state: SimState,
    headX: number,
    headY: number,
    tick: number,
    skinId: DragonSkinId,
    isTitle: boolean,
    offsetY = 0
  ): void {
    const skin = getSkinById(skinId);
    const shape = skin.shape;
    const blinkSafe = !isTitle && state.safeTicks > 0 && state.safeTicks < 88 && state.safeTicks % 10 >= 6;
    const extraCount = isTitle ? 5 : Math.min(state.tailSegments.length, MAX_VISIBLE_TAIL_EXTRA);
    const totalSegments = 5 + extraCount;

    // Gentle body segments back-to-front
    for (let i = totalSegments - 1; i >= 0; i--) {
      const segColor =
        i < 5
          ? skin.body
          : isTitle
          ? ['#ffb347', '#ff6f91', '#6ee7d8', '#ffb347', '#ff6f91'][i - 5] ?? skin.body
          : state.tailSegments[Math.min(state.tailSegments.length - 1, i - 5)];

      const spacing = shape === 'phoenix' ? 8.8 : 8.4;
      const px = headX - 11 - i * spacing;
      const wave = Math.sin(tick * 0.115 - i * 0.68) * (4.6 + Math.min(i * 0.28, 3.2));
      const py = isTitle
        ? headY + wave + Math.sin((tick - i * 8) * 0.028) * 20 - Math.sin(tick * 0.028) * 20
        : sampleTrail(state, (i + 1) * 4) + offsetY + wave;
      const r = Math.max(4.4, 11.4 - i * 0.36);

      // Soft ambient glow behind collected orb segments (and mythic core shimmer)
      if (i >= 5) {
        this.drawGlow(ctx, px, py, r * 2.1, segColor, 0.35);
      } else if (shape === 'eclipse' && i % 2 === 0) {
        this.drawGlow(ctx, px, py, r * 1.9, skin.crest, 0.28);
      }

      if (shape === 'phoenix') {
        // Layered feathered dorsal wing-fins that gently beat on the forward torso
        if (i === 1 || i === 2) {
          const flap = Math.sin(tick * 0.18 - i * 0.7) * 5;
          const wingH = i === 1 ? 26 : 19;
          ctx.fillStyle = skin.mane;
          ctx.beginPath();
          ctx.moveTo(px + 2, py - r * 0.3);
          ctx.quadraticCurveTo(px - 8, py - wingH - flap, px - 24, py - wingH + 6 - flap * 1.15);
          ctx.quadraticCurveTo(px - 14, py - wingH * 0.35 - flap * 0.3, px - 8, py - r * 0.2);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = skin.crest;
          ctx.beginPath();
          ctx.moveTo(px + 1, py - r * 0.4);
          ctx.quadraticCurveTo(px - 6, py - wingH * 0.74 - flap * 0.75, px - 17, py - wingH * 0.62 - flap * 0.9);
          ctx.quadraticCurveTo(px - 9, py - r * 0.35, px - 5, py - r * 0.25);
          ctx.closePath();
          ctx.fill();
        }
        // Flame-plume dorsal crest
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.moveTo(px - 5, py - r * 0.55);
        ctx.quadraticCurveTo(px - 1, py - r - 8, px + 4.5, py - r * 0.5);
        ctx.quadraticCurveTo(px + 1, py - r - 2, px - 5, py - r * 0.55);
        ctx.closePath();
        ctx.fill();

        // Sleeker tapered oval feathered segment
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.ellipse(px, py + 1.2, r * 1.16, r * 0.88, -0.05, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.ellipse(px, py, r * 1.12, r * 0.84, -0.05, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = skin.belly;
        ctx.beginPath();
        ctx.ellipse(px, py + r * 0.34, r * 0.72, r * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();

        // Triple flowing phoenix tail plumes
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.16) * 6;
          const plumes: [number, number, string][] = [
            [-14, 29, skin.mane],
            [0, 34, skin.crest],
            [12, 26, skin.accent ?? skin.belly],
          ];
          for (const [angY, len, col] of plumes) {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.moveTo(px - 1, py);
            ctx.quadraticCurveTo(px - len * 0.55, py + angY * 0.65 + flutter * 0.6, px - len, py + angY + flutter);
            ctx.quadraticCurveTo(px - len * 0.45, py + angY * 0.15 + flutter * 0.4, px - 1, py + 2.5);
            ctx.closePath();
            ctx.fill();
          }
          this.drawGlow(ctx, px - 28, py + flutter * 0.8, 12, skin.crest, 0.42);
        }
      } else if (shape === 'crystal') {
        // Tall jagged glacier crystal dorsal shard
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.moveTo(px - 5.2, py - r * 0.4);
        ctx.lineTo(px - 2.4, py - r - 9.5);
        ctx.lineTo(px + 2.2, py - r - 3.5);
        ctx.lineTo(px + 5.2, py - r * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = skin.accent ?? '#fff';
        ctx.beginPath();
        ctx.moveTo(px - 2.4, py - r - 9.5);
        ctx.lineTo(px - 0.5, py - r * 0.6);
        ctx.lineTo(px - 4.6, py - r * 0.48);
        ctx.closePath();
        ctx.fill();

        // Faceted diamond/hex armor plate
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.moveTo(px - r * 1.15, py + 1.2);
        ctx.lineTo(px - r * 0.35, py - r * 0.9 + 1.2);
        ctx.lineTo(px + r * 0.95, py - r * 0.58 + 1.2);
        ctx.lineTo(px + r * 1.15, py + 1.2);
        ctx.lineTo(px + r * 0.55, py + r * 0.92 + 1.2);
        ctx.lineTo(px - r * 0.72, py + r * 0.82 + 1.2);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.moveTo(px - r * 1.1, py);
        ctx.lineTo(px - r * 0.35, py - r * 0.9);
        ctx.lineTo(px + r * 0.92, py - r * 0.56);
        ctx.lineTo(px + r * 1.08, py);
        ctx.lineTo(px + r * 0.52, py + r * 0.88);
        ctx.lineTo(px - r * 0.7, py + r * 0.78);
        ctx.closePath();
        ctx.fill();

        // Frosted inner crystal facet sheen
        ctx.fillStyle = skin.belly;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.moveTo(px - r * 0.65, py + r * 0.25);
        ctx.lineTo(px + r * 0.5, py + r * 0.2);
        ctx.lineTo(px + r * 0.28, py + r * 0.76);
        ctx.lineTo(px - r * 0.45, py + r * 0.68);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;

        // Crystalline spear-diamond tail tip
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.14) * 3;
          ctx.fillStyle = skin.crest;
          ctx.beginPath();
          ctx.moveTo(px - 2, py);
          ctx.lineTo(px - 12, py - 9 + flutter * 0.5);
          ctx.lineTo(px - 29, py + flutter);
          ctx.lineTo(px - 12, py + 9 + flutter * 0.5);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = 0.65;
          ctx.beginPath();
          ctx.moveTo(px - 4, py);
          ctx.lineTo(px - 12, py - 4 + flutter * 0.5);
          ctx.lineTo(px - 24, py + flutter);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      } else if (shape === 'kirin') {
        // Flowing silk celestial ribbon streamer off the neck/mid-body
        if (i === 1) {
          ctx.strokeStyle = skin.accent ?? '#f087a6';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(px + 2, py - r * 0.3);
          ctx.bezierCurveTo(
            px - 22,
            py - 18 + Math.sin(tick * 0.12) * 8,
            px - 42,
            py + 12 + Math.cos(tick * 0.12) * 9,
            px - 62,
            py - 4 + Math.sin(tick * 0.15) * 10
          );
          ctx.stroke();
        }
        // Ornamental scalloped gold dorsal crest
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.arc(px, py - r * 0.72, 4.4, Math.PI, 0);
        ctx.lineTo(px + 4.4, py - r * 0.3);
        ctx.lineTo(px - 4.4, py - r * 0.3);
        ctx.closePath();
        ctx.fill();

        // Pearl ivory scaled segment with gilded collar trim
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.arc(px, py + 1.1, r + 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        // Gilded armor band arc
        ctx.strokeStyle = skin.crest;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(px - 1, py, r * 0.76, -0.8, 0.85);
        ctx.stroke();
        ctx.fillStyle = skin.belly;
        ctx.beginPath();
        ctx.ellipse(px, py + r * 0.45, r * 0.66, r * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();

        // Flowing cloud-fan teal tail tuft
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.14) * 5;
          ctx.fillStyle = skin.mane;
          ctx.beginPath();
          ctx.arc(px - 11, py - 4 + flutter * 0.6, 7.2, 0, Math.PI * 2);
          ctx.arc(px - 18, py + 2 + flutter, 8.2, 0, Math.PI * 2);
          ctx.arc(px - 9, py + 6 + flutter * 0.5, 6.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = skin.crest;
          ctx.beginPath();
          ctx.arc(px - 16, py + 1 + flutter * 0.8, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (shape === 'eclipse') {
        // Floating detached planetary diamond dorsal fin
        const hover = Math.sin(tick * 0.15 - i) * 2.2;
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.moveTo(px, py - r - 11 + hover);
        ctx.lineTo(px + 3.6, py - r - 5.5 + hover);
        ctx.lineTo(px, py - r - 1 + hover);
        ctx.lineTo(px - 3.6, py - r - 5.5 + hover);
        ctx.closePath();
        ctx.fill();

        // Golden solar-eclipse rimmed obsidian core segment
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.arc(px, py, r + 1.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.arc(px, py, r - 0.5, 0, Math.PI * 2);
        ctx.fill();
        // Glowing crescent underside
        ctx.fillStyle = skin.belly;
        ctx.beginPath();
        ctx.ellipse(px, py + r * 0.42, r * 0.68, r * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();

        // Luminous crescent-moon comet tail
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.13) * 4;
          this.drawGlow(ctx, px - 14, py + flutter, 16, skin.crest, 0.45);
          ctx.fillStyle = skin.crest;
          ctx.beginPath();
          ctx.arc(px - 14, py + flutter, 10, 0.55, Math.PI * 2 - 0.55);
          ctx.arc(px - 9.5, py + flutter, 7.6, Math.PI * 2 - 0.55, 0.55, true);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = skin.mane;
          ctx.beginPath();
          ctx.moveTo(px - 2, py);
          ctx.lineTo(px - 12, py - 4 + flutter * 0.5);
          ctx.lineTo(px - 12, py + 4 + flutter * 0.5);
          ctx.closePath();
          ctx.fill();
        }
      } else if (shape === 'tempest') {
        // Jagged bolt-crest dorsal fins & lightning-arc core segments
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.moveTo(px - 3, py - r * 0.45);
        ctx.lineTo(px + 2, py - r - 9);
        ctx.lineTo(px - 2, py - r - 5);
        ctx.lineTo(px + 3, py - r - 12);
        ctx.lineTo(px + 5.5, py - r * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.ellipse(px, py + 1.2, r * 1.12, r * 0.86, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.ellipse(px, py, r * 1.08, r * 0.82, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = skin.crest;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(px - r * 0.6, py);
        ctx.lineTo(px - 1, py - 2.5);
        ctx.lineTo(px + 2.5, py + 2);
        ctx.lineTo(px + r * 0.65, py - 0.5);
        ctx.stroke();
        if (i === totalSegments - 1) {
          const z = Math.sin(tick * 0.24) * 4;
          this.drawGlow(ctx, px - 18, py + z * 0.5, 14, skin.crest, 0.45);
          ctx.strokeStyle = skin.crest;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(px - 2, py);
          ctx.lineTo(px - 11, py - 7 + z);
          ctx.lineTo(px - 20, py + 2 - z * 0.5);
          ctx.lineTo(px - 29, py - 5 + z);
          ctx.moveTo(px - 11, py + 2);
          ctx.lineTo(px - 22, py + 9 + z * 0.6);
          ctx.stroke();
        }
      } else if (shape === 'sakura') {
        // Blossom-petal dorsal crest & porcelain rounded petal segments
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.ellipse(px, py - r - 2.5, 4.2, 6, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.arc(px, py + 1.1, r + 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        // Tiny pink petal mark on flank
        ctx.fillStyle = skin.mane;
        ctx.beginPath();
        ctx.ellipse(px + 1, py - 1, r * 0.34, r * 0.2, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = skin.belly;
        ctx.beginPath();
        ctx.ellipse(px, py + r * 0.44, r * 0.62, r * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();
        // Fanning kitsune blossom-petal triple tail
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.14) * 4.5;
          const petals: [number, number, string][] = [
            [-11, 24, skin.body],
            [0, 28, skin.crest],
            [11, 23, skin.mane],
          ];
          for (const [pyOff, len, col] of petals) {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.moveTo(px - 2, py);
            ctx.quadraticCurveTo(px - len * 0.6, py + pyOff * 1.15 + flutter, px - len, py + pyOff * 0.6 + flutter * 0.7);
            ctx.quadraticCurveTo(px - len * 0.5, py + pyOff * 0.1, px - 2, py + 2);
            ctx.closePath();
            ctx.fill();
          }
        }
      } else if (shape === 'oni') {
        // Heavy armored chevron plates & ember crimson spikes
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.moveTo(px - 5, py - r * 0.3);
        ctx.lineTo(px + 2, py - r - 9);
        ctx.lineTo(px + 6, py - r * 0.25);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.moveTo(px - r * 1.1, py + 1.5);
        ctx.lineTo(px - r * 0.3, py - r * 0.95);
        ctx.lineTo(px + r, py - r * 0.8);
        ctx.lineTo(px + r * 1.15, py + 2);
        ctx.lineTo(px + r * 0.4, py + r * 0.95);
        ctx.lineTo(px - r * 0.8, py + r * 0.9);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.moveTo(px - r, py);
        ctx.lineTo(px - r * 0.28, py - r * 0.9);
        ctx.lineTo(px + r * 0.92, py - r * 0.74);
        ctx.lineTo(px + r * 1.05, py + 1);
        ctx.lineTo(px + r * 0.38, py + r * 0.88);
        ctx.lineTo(px - r * 0.74, py + r * 0.82);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = skin.belly;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(px - r * 0.2, py - r * 0.6);
        ctx.lineTo(px + r * 0.3, py + r * 0.6);
        ctx.stroke();
        // Curved crimson halberd crescent tail blade
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.14) * 3.5;
          ctx.fillStyle = skin.crest;
          ctx.beginPath();
          ctx.moveTo(px - 2, py);
          ctx.quadraticCurveTo(px - 18, py - 14 + flutter, px - 27, py - 2 + flutter);
          ctx.quadraticCurveTo(px - 16, py - 3 + flutter * 0.5, px - 14, py + 6 + flutter);
          ctx.quadraticCurveTo(px - 20, py + 12 + flutter, px - 2, py + 4);
          ctx.closePath();
          ctx.fill();
        }
      } else if (shape === 'leviathan') {
        // Sweeping manta/fin pectoral wings on front segments
        if (i === 1 || i === 2) {
          const flap = Math.sin(tick * 0.12 - i * 0.6) * 4.5;
          const wh = i === 1 ? 24 : 16;
          ctx.fillStyle = skin.mane;
          ctx.globalAlpha = 0.84;
          ctx.beginPath();
          ctx.moveTo(px + 4, py);
          ctx.quadraticCurveTo(px - 6, py - wh - flap, px - 25, py - wh + 9 - flap);
          ctx.quadraticCurveTo(px - 12, py - 4, px - 8, py + 2);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        // Scalloped coral sea-fan dorsal ridge
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.arc(px, py - r * 0.6, 5.4, Math.PI, 0);
        ctx.arc(px + 4, py - r * 0.55, 3.8, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.ellipse(px, py + 1.2, r * 1.08, r * 0.94, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.ellipse(px, py, r * 1.05, r * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();
        // Bioluminescent aqua spot
        ctx.fillStyle = skin.mane;
        ctx.beginPath();
        ctx.arc(px + 1, py - 1.5, Math.max(1.4, r * 0.2), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = skin.belly;
        ctx.beginPath();
        ctx.ellipse(px, py + r * 0.44, r * 0.68, r * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
        // Twin-lobed whale fluke tail
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.13) * 4.5;
          ctx.fillStyle = skin.mane;
          ctx.beginPath();
          ctx.moveTo(px - 1, py);
          ctx.quadraticCurveTo(px - 13, py - 15 + flutter, px - 26, py - 11 + flutter);
          ctx.quadraticCurveTo(px - 16, py + flutter * 0.3, px - 13, py + flutter * 0.2);
          ctx.quadraticCurveTo(px - 16, py + 4 + flutter * 0.3, px - 26, py + 12 + flutter);
          ctx.quadraticCurveTo(px - 13, py + 14 + flutter, px - 1, py + 2);
          ctx.closePath();
          ctx.fill();
        }
      } else if (shape === 'sphinx') {
        // Scarab-winged pectoral fins & gilded trapezoidal segments
        if (i === 1) {
          const flap = Math.sin(tick * 0.14) * 3.8;
          ctx.fillStyle = skin.crest;
          ctx.beginPath();
          ctx.moveTo(px + 2, py - r * 0.3);
          ctx.lineTo(px - 22, py - 24 - flap);
          ctx.lineTo(px - 12, py - 6 - flap * 0.4);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = skin.horn;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        // Trapezoidal chiseled golden plate
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.roundRect(px - r * 0.92, py - r * 0.78 + 1.2, r * 1.84, r * 1.56, 2.5);
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.roundRect(px - r * 0.9, py - r * 0.78, r * 1.8, r * 1.52, 2.5);
        ctx.fill();
        // Lapis stripe band
        ctx.fillStyle = skin.crest;
        ctx.fillRect(px - 2.2, py - r * 0.78, 4.4, r * 1.52);
        // Sun-dot crest
        ctx.fillStyle = skin.accent ?? '#5be0e8';
        ctx.beginPath();
        ctx.arc(px, py - r - 3.2, 2.8, 0, Math.PI * 2);
        ctx.fill();
        // Lotus spear tail
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.14) * 3.5;
          ctx.fillStyle = skin.horn;
          ctx.beginPath();
          ctx.moveTo(px - 2, py);
          ctx.lineTo(px - 15, py - 9 + flutter);
          ctx.lineTo(px - 26, py + flutter);
          ctx.lineTo(px - 15, py + 9 + flutter);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = skin.crest;
          ctx.beginPath();
          ctx.arc(px - 14, py + flutter * 0.8, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (shape === 'dryad') {
        // Layered fern-leaf dorsal crest & mossy organic segments
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.moveTo(px - 1, py - r * 0.6);
        ctx.quadraticCurveTo(px - 7, py - r - 10, px + 3, py - r - 8);
        ctx.quadraticCurveTo(px + 5, py - r - 1, px - 1, py - r * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.arc(px, py + 1.2, r + 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        // Tiny golden pollen bud on alternating segments
        if (i % 2 === 0) {
          ctx.fillStyle = skin.accent ?? '#ffe680';
          ctx.beginPath();
          ctx.arc(px, py - r * 0.25, 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = skin.belly;
        ctx.beginPath();
        ctx.ellipse(px, py + r * 0.44, r * 0.64, r * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
        // Twin ivy-leaf vine tail
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.13) * 4.5;
          ctx.strokeStyle = skin.horn;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px - 2, py);
          ctx.quadraticCurveTo(px - 14, py + flutter, px - 26, py - 2 + flutter);
          ctx.stroke();
          ctx.fillStyle = skin.crest;
          ctx.beginPath();
          ctx.ellipse(px - 18, py - 6 + flutter, 7, 3.6, -0.5, 0, Math.PI * 2);
          ctx.ellipse(px - 21, py + 5 + flutter, 7, 3.6, 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (shape === 'nebula') {
        // Galaxy wings on front segments + translucent ringed stardust orb segments
        if (i === 1) {
          const flap = Math.sin(tick * 0.12) * 5;
          ctx.fillStyle = skin.mane;
          ctx.globalAlpha = 0.72;
          ctx.beginPath();
          ctx.moveTo(px + 2, py);
          ctx.quadraticCurveTo(px - 8, py - 28 - flap, px - 28, py - 18 - flap);
          ctx.quadraticCurveTo(px - 14, py - 4, px - 8, py + 2);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        // Subtle tilted planetary ring every other segment
        if (i % 2 === 0) {
          ctx.strokeStyle = skin.crest;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(px, py, r * 1.42, r * 0.36, -0.35, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.arc(px, py + 0.8, r + 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        // Twinkling star core
        ctx.fillStyle = skin.accent ?? '#fff5b8';
        ctx.beginPath();
        ctx.arc(px + 1, py - 1, Math.max(1.5, r * 0.24), 0, Math.PI * 2);
        ctx.fill();
        // Swirling twin comet-ribbon tail
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.16) * 5.5;
          this.drawGlow(ctx, px - 20, py + flutter * 0.6, 15, skin.crest, 0.45);
          ctx.strokeStyle = skin.crest;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(px - 2, py - 1);
          ctx.quadraticCurveTo(px - 16, py - 12 + flutter, px - 30, py - 4 + flutter);
          ctx.stroke();
          ctx.strokeStyle = skin.mane;
          ctx.beginPath();
          ctx.moveTo(px - 2, py + 1);
          ctx.quadraticCurveTo(px - 16, py + 12 - flutter * 0.6, px - 28, py + 5 + flutter);
          ctx.stroke();
        }
      } else if (shape === 'clockwork') {
        // Rotating micro-cog dorsal crest & riveted brass gear-plate segment
        const rot = tick * 0.06 + i * 0.6;
        ctx.save();
        ctx.translate(px, py - r * 0.82);
        ctx.rotate(rot);
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
        ctx.fill();
        for (let t = 0; t < 4; t++) {
          ctx.rotate(Math.PI / 2);
          ctx.fillRect(-1.2, -6.2, 2.4, 12.4);
        }
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        // Brass mechanical wing vane on segment 1
        if (i === 1) {
          const flap = Math.sin(tick * 0.15) * 3.2;
          ctx.fillStyle = skin.horn;
          ctx.beginPath();
          ctx.moveTo(px + 2, py - 2);
          ctx.lineTo(px - 18, py - 24 - flap);
          ctx.lineTo(px - 24, py - 14 - flap);
          ctx.lineTo(px - 6, py - 1);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.roundRect(px - r * 0.96, py - r * 0.8 + 1.2, r * 1.92, r * 1.6, 3);
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.roundRect(px - r * 0.92, py - r * 0.78, r * 1.84, r * 1.54, 3);
        ctx.fill();
        // Brass corner rivets
        ctx.fillStyle = skin.belly;
        ctx.fillRect(px - r * 0.52, py - r * 0.42, 2, 2);
        ctx.fillRect(px + r * 0.34, py - r * 0.42, 2, 2);
        ctx.fillRect(px - r * 0.52, py + r * 0.28, 2, 2);
        ctx.fillRect(px + r * 0.34, py + r * 0.28, 2, 2);
        // Wind-up key tail tip
        if (i === totalSegments - 1) {
          ctx.strokeStyle = skin.horn;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(px - 2, py);
          ctx.lineTo(px - 13, py);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(px - 17, py - 5, 4.4, 0, Math.PI * 2);
          ctx.arc(px - 17, py + 5, 4.4, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (shape === 'origami') {
        // Folded polygonal paper-crane wings on front torso
        if (i === 1) {
          const flap = Math.sin(tick * 0.16) * 5;
          ctx.fillStyle = skin.body;
          ctx.beginPath();
          ctx.moveTo(px + 4, py);
          ctx.lineTo(px - 22, py - 26 - flap);
          ctx.lineTo(px - 12, py - 2);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = skin.crest;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
        // Crisp faceted folded triangle/kite segment
        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.moveTo(px - r * 1.1, py + 1);
        ctx.lineTo(px - 1, py - r - 6);
        ctx.lineTo(px + r * 1.1, py + 1);
        ctx.lineTo(px + 1, py + r * 0.9);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.moveTo(px - r * 1.05, py);
        ctx.lineTo(px - 1, py - r - 5);
        ctx.lineTo(px + r * 0.25, py + 1);
        ctx.lineTo(px - 1, py + r * 0.85);
        ctx.closePath();
        ctx.fill();
        // Vermilion fold edge crease
        ctx.strokeStyle = skin.crest;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(px - 1, py - r - 5);
        ctx.lineTo(px - 1, py + r * 0.85);
        ctx.stroke();
        // Dart-folded swallowtail
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.14) * 3;
          ctx.fillStyle = skin.body;
          ctx.beginPath();
          ctx.moveTo(px - 1, py);
          ctx.lineTo(px - 26, py - 10 + flutter);
          ctx.lineTo(px - 16, py + flutter * 0.4);
          ctx.lineTo(px - 26, py + 10 + flutter);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = skin.crest;
          ctx.lineWidth = 1.3;
          ctx.stroke();
        }
      } else if (shape === 'prismatic') {
        // Soft opalescent rainbow tint shifting gracefully across every segment
        const hue = (tick * 1.2 + i * 28) % 360;
        const prismCol = i < 5 ? `hsl(${hue}, 86%, 76%)` : segColor;
        const prismDeep = `hsl(${(hue + 28) % 360}, 78%, 62%)`;
        if (i === 1 || i === 2) {
          const flap = Math.sin(tick * 0.16 - i * 0.6) * 5;
          const wh = i === 1 ? 29 : 21;
          ctx.fillStyle = prismDeep;
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.moveTo(px + 2, py - 2);
          ctx.quadraticCurveTo(px - 8, py - wh - flap, px - 28, py - wh + 8 - flap);
          ctx.quadraticCurveTo(px - 14, py - 6, px - 8, py + 2);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        // Lotus-diamond gold-trimmed crown dorsal plate
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.moveTo(px, py - r - 9);
        ctx.lineTo(px + 4.5, py - r * 0.6);
        ctx.lineTo(px - 4.5, py - r * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.arc(px, py, r + 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = prismCol;
        ctx.beginPath();
        ctx.arc(px, py, r - 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(px, py + r * 0.42, r * 0.66, r * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
        // Triple aurora-ribbon tail
        if (i === totalSegments - 1) {
          const flutter = Math.sin(tick * 0.15) * 6;
          for (let t = 0; t < 3; t++) {
            const off = (t - 1) * 11;
            ctx.strokeStyle = `hsl(${(hue + t * 55) % 360}, 92%, 74%)`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(px - 2, py + off * 0.2);
            ctx.quadraticCurveTo(px - 18, py + off + flutter, px - 34, py + off * 0.8 - flutter * 0.5);
            ctx.stroke();
          }
        }
      } else {
        // Classic round pearl segment (Vermilion, Jade River, Lotus Dawn, Moonlit Sky)
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.moveTo(px - 4, py - r * 0.6);
        ctx.lineTo(px - 1, py - r - 5);
        ctx.lineTo(px + 4, py - r * 0.55);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = skin.bodyShade;
        ctx.beginPath();
        ctx.arc(px, py + 1.2, r + 0.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = segColor;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = skin.belly;
        ctx.beginPath();
        ctx.ellipse(px, py + r * 0.44, r * 0.68, r * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();

        if (i === totalSegments - 1) {
          ctx.fillStyle = skin.mane;
          ctx.beginPath();
          ctx.moveTo(px - 2, py - r * 0.6);
          ctx.quadraticCurveTo(px - 18, py - 8 + Math.sin(tick * 0.16) * 5, px - 22, py + Math.sin(tick * 0.14) * 7);
          ctx.quadraticCurveTo(px - 14, py + 9 + Math.sin(tick * 0.16) * 4, px - 2, py + r * 0.6);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // Small orbiting combo motes near the dragon's crown when building a Harmony chain
    if (!isTitle && state.combo.length > 0) {
      for (let c = 0; c < state.combo.length; c++) {
        const ang = tick * 0.08 + c * ((Math.PI * 2) / Math.max(2, state.combo.length));
        const mx = headX + Math.cos(ang) * 24;
        const my = headY - 6 + Math.sin(ang) * 14;
        ctx.fillStyle = state.combo[c];
        ctx.beginPath();
        ctx.arc(mx, my, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(mx, my, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (blinkSafe) return;

    // Dragon Head (tilts slightly with flight velocity)
    const tilt = isTitle
      ? Math.cos(tick * 0.028) * 0.16
      : Math.max(-0.34, Math.min(0.32, state.vy * 0.095));

    ctx.save();
    ctx.translate(headX, headY);
    ctx.rotate(tilt);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    this.drawGlow(ctx, 0, 0, shape === 'classic' ? 32 : 40, skin.crest, shape === 'classic' ? 0.38 : 0.46);

    // Special crown halos drawn behind the head for Kirin and Eclipse Sovereign
    if (shape === 'kirin') {
      ctx.save();
      ctx.translate(-3, -2);
      ctx.rotate(Math.sin(tick * 0.04) * 0.08);
      ctx.strokeStyle = skin.crest;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (shape === 'eclipse') {
      // Glowing solar-eclipse corona disc behind the crown
      this.drawGlow(ctx, -2, -2, 28, skin.crest, 0.52);
      ctx.fillStyle = skin.crest;
      ctx.beginPath();
      ctx.arc(-2, -2, 18.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = skin.bodyShade;
      ctx.beginPath();
      ctx.arc(-3.5, -2.5, 16.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === 'nebula') {
      // Tilted glowing cosmic halo ring around the neck/crown
      ctx.save();
      ctx.translate(-2, -2);
      ctx.rotate(-0.28 + Math.sin(tick * 0.04) * 0.06);
      ctx.strokeStyle = skin.crest;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 25, 8.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (shape === 'prismatic') {
      // Radiant six-rayed star-halo crown behind the head
      ctx.save();
      ctx.translate(-2, -2);
      ctx.rotate(tick * 0.015);
      this.drawGlow(ctx, 0, 0, 32, '#fff5cc', 0.48);
      for (let s = 0; s < 6; s++) {
        ctx.rotate(Math.PI / 3);
        ctx.fillStyle = `hsl(${(tick * 2 + s * 60) % 360}, 92%, 78%)`;
        ctx.beginPath();
        ctx.moveTo(-2.5, 0);
        ctx.lineTo(0, -26);
        ctx.lineTo(2.5, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Horns / Crown Plumes by shape
    if (shape === 'phoenix') {
      // Three sweeping royal crest feathers
      const crestCols = [skin.crest, skin.mane, skin.accent ?? skin.belly];
      for (let f = 0; f < 3; f++) {
        const sway = Math.sin(tick * 0.14 + f * 0.8) * 2.2;
        ctx.fillStyle = crestCols[f];
        ctx.beginPath();
        ctx.moveTo(0 - f * 2.5, -10 + f * 2);
        ctx.quadraticCurveTo(-14 - f * 4, -28 + f * 5 + sway, -30 - f * 2, -22 + f * 7 + sway);
        ctx.quadraticCurveTo(-14, -14 + f * 3, -2, -6 + f * 2);
        ctx.closePath();
        ctx.fill();
      }
      // Fanned feather collar ruff
      for (let rIdx = 0; rIdx < 4; rIdx++) {
        const ang = 2.3 + rIdx * 0.38;
        ctx.fillStyle = rIdx % 2 === 0 ? skin.mane : skin.crest;
        ctx.beginPath();
        ctx.ellipse(
          Math.cos(ang) * 14,
          Math.sin(ang) * 13 + 1,
          8.5,
          3.4,
          ang + Math.sin(tick * 0.14 + rIdx) * 0.08,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    } else if (shape === 'crystal') {
      // Twin swept glacial crystal crown horns + frosted neck spikes
      ctx.fillStyle = skin.horn;
      ctx.beginPath();
      ctx.moveTo(-4, -9);
      ctx.lineTo(-22, -33);
      ctx.lineTo(-8, -16);
      ctx.lineTo(-1, -36);
      ctx.lineTo(6, -10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin.mane;
      for (const [sx, sy, ax, ay] of [
        [-10, -8, -24, -12],
        [-11, 0, -25, 2],
        [-9, 8, -22, 14],
        [-3, 12, -13, 21],
      ] as [number, number, number, number][]) {
        ctx.beginPath();
        ctx.moveTo(sx, sy - 4);
        ctx.lineTo(ax, ay);
        ctx.lineTo(sx, sy + 4);
        ctx.closePath();
        ctx.fill();
      }
    } else if (shape === 'kirin') {
      // Tall majestic branching stag-crown antlers
      ctx.strokeStyle = skin.horn;
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(-2, -10);
      ctx.quadraticCurveTo(-8, -28, -22, -34);
      ctx.moveTo(-10, -24);
      ctx.lineTo(-4, -34);
      ctx.moveTo(4, -10);
      ctx.quadraticCurveTo(6, -29, -4, -37);
      ctx.moveTo(3, -24);
      ctx.lineTo(13, -30);
      ctx.stroke();
      // Swirling cloud-scroll teal mane puffs
      ctx.fillStyle = skin.mane;
      const kirinMane: [number, number, number][] = [
        [-13, -9, 7.2],
        [-17, -1, 6.8],
        [-12, 9, 6.8],
        [-4, 13, 5.6],
      ];
      for (const [mx, my, mr] of kirinMane) {
        ctx.beginPath();
        ctx.arc(mx, my + Math.sin(tick * 0.12 + my) * 1.3, mr, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (shape === 'eclipse') {
      // Swept twin crescent-moon crown horns
      ctx.fillStyle = skin.horn;
      ctx.beginPath();
      ctx.moveTo(-3, -11);
      ctx.quadraticCurveTo(-18, -28, -26, -18);
      ctx.quadraticCurveTo(-16, -20, -8, -9);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(2, -11);
      ctx.quadraticCurveTo(0, -34, -14, -38);
      ctx.quadraticCurveTo(-4, -27, -2, -11);
      ctx.closePath();
      ctx.fill();
      // Cosmic violet flame mane ribbons
      ctx.fillStyle = skin.mane;
      for (let m = 0; m < 4; m++) {
        const my = -8 + m * 6.5;
        ctx.beginPath();
        ctx.moveTo(-8, my - 3);
        ctx.quadraticCurveTo(-20, my - 4 + Math.sin(tick * 0.15 + m) * 2.5, -24, my + 2);
        ctx.quadraticCurveTo(-15, my + 4, -8, my + 3);
        ctx.closePath();
        ctx.fill();
      }
    } else if (shape === 'tempest') {
      // Forked lightning-bolt storm horns & surging cyan mane spikes
      ctx.strokeStyle = skin.horn;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-2, -10);
      ctx.lineTo(-10, -22);
      ctx.lineTo(-4, -24);
      ctx.lineTo(-18, -36);
      ctx.moveTo(4, -10);
      ctx.lineTo(1, -22);
      ctx.lineTo(-7, -28);
      ctx.stroke();
      ctx.fillStyle = skin.mane;
      for (let m = 0; m < 4; m++) {
        const my = -8 + m * 6.5;
        ctx.beginPath();
        ctx.moveTo(-8, my - 3);
        ctx.lineTo(-22, my + Math.sin(tick * 0.22 + m) * 2.5);
        ctx.lineTo(-8, my + 3.5);
        ctx.closePath();
        ctx.fill();
      }
    } else if (shape === 'sakura') {
      // Tall porcelain fox-spirit ears & drifting sakura petal mane
      for (const [ex, tipX, tipY] of [
        [-4, -18, -30],
        [4, -5, -35],
      ] as [number, number, number][]) {
        ctx.fillStyle = skin.body;
        ctx.beginPath();
        ctx.moveTo(ex - 5, -9);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(ex + 5, -9);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = skin.crest;
        ctx.beginPath();
        ctx.moveTo(ex - 2.4, -10);
        ctx.lineTo(tipX + 2, tipY + 6);
        ctx.lineTo(ex + 2.4, -10);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = skin.mane;
      for (let p = 0; p < 4; p++) {
        ctx.beginPath();
        ctx.ellipse(-13, -7 + p * 6.5, 6.2, 3.8, -0.5 + p * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (shape === 'oni') {
      // Thick curved bull-oni horns & bristling ember mane
      ctx.fillStyle = skin.horn;
      ctx.beginPath();
      ctx.moveTo(-3, -10);
      ctx.quadraticCurveTo(-15, -24, -2, -35);
      ctx.quadraticCurveTo(-3, -24, 5, -11);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(4, -9);
      ctx.quadraticCurveTo(10, -24, 21, -24);
      ctx.quadraticCurveTo(12, -16, 8, -8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin.mane;
      for (let m = 0; m < 4; m++) {
        const my = -9 + m * 7;
        ctx.beginPath();
        ctx.moveTo(-9, my - 4);
        ctx.lineTo(-24, my + Math.sin(tick * 0.18 + m) * 2);
        ctx.lineTo(-9, my + 4);
        ctx.closePath();
        ctx.fill();
      }
    } else if (shape === 'leviathan') {
      // Branching coral-antler crown & flowing seafoam gill ruff
      ctx.strokeStyle = skin.crest;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(-2, -10);
      ctx.quadraticCurveTo(-10, -24, -22, -26);
      ctx.moveTo(-12, -21);
      ctx.lineTo(-10, -32);
      ctx.moveTo(3, -10);
      ctx.quadraticCurveTo(2, -25, -4, -34);
      ctx.moveTo(1, -22);
      ctx.lineTo(10, -28);
      ctx.stroke();
      ctx.fillStyle = skin.mane;
      for (let g = 0; g < 3; g++) {
        const gy = -6 + g * 7;
        ctx.beginPath();
        ctx.ellipse(-13, gy, 8.2, 3.2, -0.3 + g * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (shape === 'sphinx') {
      // Sun-disc uraeus crown & striped lapis-gold pharaoh nemes hood
      ctx.fillStyle = skin.horn;
      ctx.beginPath();
      ctx.arc(0, -24, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = skin.crest;
      ctx.beginPath();
      ctx.moveTo(-2, -12);
      ctx.lineTo(-20, -14);
      ctx.lineTo(-22, 16);
      ctx.lineTo(-5, 14);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = skin.horn;
      ctx.lineWidth = 2;
      for (let y = -7; y <= 10; y += 6) {
        ctx.beginPath();
        ctx.moveTo(-19, y);
        ctx.lineTo(-7, y + 1);
        ctx.stroke();
      }
    } else if (shape === 'dryad') {
      // Towering mossy branch antlers with glowing leaf buds
      ctx.strokeStyle = skin.horn;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(-2, -10);
      ctx.quadraticCurveTo(-8, -28, -22, -32);
      ctx.moveTo(-11, -24);
      ctx.lineTo(-14, -34);
      ctx.moveTo(4, -10);
      ctx.quadraticCurveTo(6, -28, -4, -36);
      ctx.moveTo(3, -24);
      ctx.lineTo(13, -30);
      ctx.stroke();
      ctx.fillStyle = skin.crest;
      for (const [bx, by] of [
        [-22, -32],
        [-14, -34],
        [-4, -36],
        [13, -30],
      ] as [number, number][]) {
        ctx.beginPath();
        ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = skin.mane;
      for (let m = 0; m < 3; m++) {
        ctx.beginPath();
        ctx.ellipse(-13, -5 + m * 7, 7, 3.6, -0.35 + m * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (shape === 'nebula') {
      // Swept celestial tiara horns & shimmering stardust mane
      ctx.fillStyle = skin.horn;
      ctx.beginPath();
      ctx.moveTo(-3, -10);
      ctx.lineTo(-22, -32);
      ctx.lineTo(-10, -14);
      ctx.lineTo(-2, -36);
      ctx.lineTo(5, -10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin.mane;
      for (let m = 0; m < 4; m++) {
        ctx.beginPath();
        ctx.arc(-13, -8 + m * 6.5 + Math.sin(tick * 0.14 + m) * 1.4, 5.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (shape === 'clockwork') {
      // Swept brass exhaust-pipe horns & geared copper collar
      ctx.fillStyle = skin.horn;
      ctx.beginPath();
      ctx.moveTo(-4, -10);
      ctx.lineTo(-20, -28);
      ctx.lineTo(-14, -31);
      ctx.lineTo(2, -12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin.mane;
      ctx.beginPath();
      ctx.arc(-11, 1, 11.5, Math.PI * 0.5, Math.PI * 1.5);
      ctx.fill();
      ctx.fillStyle = skin.accent ?? '#ffaa33';
      ctx.beginPath();
      ctx.arc(-17, -28, 2.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === 'origami') {
      // Sharp folded diamond origami crown crest & crisp collar triangle
      ctx.fillStyle = skin.crest;
      ctx.beginPath();
      ctx.moveTo(-2, -10);
      ctx.lineTo(-18, -32);
      ctx.lineTo(-6, -15);
      ctx.lineTo(2, -34);
      ctx.lineTo(7, -10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin.bodyShade;
      ctx.beginPath();
      ctx.moveTo(-8, -10);
      ctx.lineTo(-22, 0);
      ctx.lineTo(-8, 12);
      ctx.closePath();
      ctx.fill();
    } else if (shape === 'prismatic') {
      // Radiant winged crown antlers & iridescent mane puffs
      ctx.strokeStyle = skin.horn;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-2, -10);
      ctx.quadraticCurveTo(-10, -28, -24, -30);
      ctx.moveTo(4, -10);
      ctx.quadraticCurveTo(6, -30, -8, -38);
      ctx.stroke();
      for (let m = 0; m < 4; m++) {
        ctx.fillStyle = `hsl(${(tick * 2 + m * 65) % 360}, 90%, 78%)`;
        ctx.beginPath();
        ctx.arc(-13, -8 + m * 6.5 + Math.sin(tick * 0.14 + m) * 1.4, 5.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Classic antlers & round mane puffs
      ctx.strokeStyle = skin.horn;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-2, -10);
      ctx.quadraticCurveTo(-7, -25, -19, -28);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(4, -10);
      ctx.quadraticCurveTo(4, -25, -6, -32);
      ctx.stroke();
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(1, -21);
      ctx.lineTo(8, -26);
      ctx.stroke();

      ctx.fillStyle = skin.mane;
      const manePuffs: [number, number, number][] = [
        [-12, -8, 6.8],
        [-15, 0, 6.4],
        [-11, 9, 6.5],
        [-4, 12, 5.2],
      ];
      for (const [mx, my, mr] of manePuffs) {
        ctx.beginPath();
        ctx.arc(mx, my + Math.sin(tick * 0.14 + my) * 1.4, mr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Head silhouette & snout sculpted per dragon shape
    if (shape === 'phoenix') {
      // Tapered avian crest skull & crisp hooked beak-snout
      ctx.fillStyle = skin.bodyShade;
      ctx.beginPath();
      ctx.ellipse(0, 1.2, 13.8, 12.2, -0.05, 0, Math.PI * 2);
      ctx.moveTo(6, -5);
      ctx.quadraticCurveTo(22, -2, 26, 6);
      ctx.quadraticCurveTo(18, 11, 4, 11);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = skin.body;
      ctx.beginPath();
      ctx.ellipse(0, 0, 13.4, 11.8, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = skin.crest;
      ctx.beginPath();
      ctx.moveTo(10, -3.5);
      ctx.quadraticCurveTo(23, -1, 26.5, 5.5);
      ctx.quadraticCurveTo(19, 9.5, 8, 8.2);
      ctx.closePath();
      ctx.fill();
    } else if (shape === 'crystal') {
      // Sleek angular wyrm head & faceted snout
      ctx.fillStyle = skin.bodyShade;
      ctx.beginPath();
      ctx.moveTo(-14, -5);
      ctx.lineTo(0, -13);
      ctx.lineTo(25, 2.5);
      ctx.lineTo(19, 12);
      ctx.lineTo(-9, 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin.body;
      ctx.beginPath();
      ctx.moveTo(-13.5, -5.8);
      ctx.lineTo(0, -13.8);
      ctx.lineTo(24.5, 1.2);
      ctx.lineTo(18, 10.2);
      ctx.lineTo(-9, 10.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin.belly;
      ctx.beginPath();
      ctx.moveTo(2, 6);
      ctx.lineTo(20, 4.5);
      ctx.lineTo(16, 10.2);
      ctx.lineTo(2, 10);
      ctx.closePath();
      ctx.fill();
    } else if (shape === 'eclipse') {
      // Sculpted obsidian dragon head with radiant gold edge trim
      ctx.fillStyle = skin.crest;
      ctx.beginPath();
      ctx.arc(0, 0, 14.8, 0, Math.PI * 2);
      ctx.moveTo(6, -6);
      ctx.lineTo(24.5, 2.5);
      ctx.lineTo(19, 11.2);
      ctx.lineTo(4, 11.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin.body;
      ctx.beginPath();
      ctx.arc(0, 0, 13.4, 0, Math.PI * 2);
      ctx.moveTo(6, -4.8);
      ctx.lineTo(23, 2.5);
      ctx.lineTo(18, 9.8);
      ctx.lineTo(4, 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin.belly;
      ctx.beginPath();
      ctx.ellipse(12, 8.8, 6.2, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === 'origami' || shape === 'tempest' || shape === 'oni') {
      // Angular sculpted skull & jaw for origami, tempest, and oni
      ctx.fillStyle = shape === 'oni' ? skin.crest : skin.bodyShade;
      ctx.beginPath();
      ctx.moveTo(-13, -6);
      ctx.lineTo(1, -13);
      ctx.lineTo(24.5, 2.5);
      ctx.lineTo(18, 11.5);
      ctx.lineTo(-9, 11.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = skin.body;
      ctx.beginPath();
      ctx.moveTo(-12.5, -5.5);
      ctx.lineTo(1, -12.5);
      ctx.lineTo(23.5, 1.5);
      ctx.lineTo(17, 10);
      ctx.lineTo(-8.5, 10);
      ctx.closePath();
      ctx.fill();
      if (shape === 'oni') {
        // Curved ivory lower tusk
        ctx.fillStyle = skin.horn;
        ctx.beginPath();
        ctx.moveTo(14, 9);
        ctx.lineTo(19, 2);
        ctx.lineTo(18, 10.5);
        ctx.closePath();
        ctx.fill();
      } else if (shape === 'origami') {
        ctx.strokeStyle = skin.crest;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-12.5, -5.5);
        ctx.lineTo(23.5, 1.5);
        ctx.stroke();
      }
    } else {
      // Classic & Kirin cranium & rounded snout
      ctx.fillStyle = skin.bodyShade;
      ctx.beginPath();
      ctx.arc(0, 1.4, 14.2, 0, Math.PI * 2);
      ctx.moveTo(13 + Math.cos(0.05) * 10, 4.4 + Math.sin(0.05) * 10);
      ctx.ellipse(13, 4.4, 10, 8.2, 0.05, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = skin.body;
      ctx.beginPath();
      ctx.arc(0, 0, 13.8, 0, Math.PI * 2);
      ctx.moveTo(13 + Math.cos(0.05) * 9.6, 3.2 + Math.sin(0.05) * 9.6);
      ctx.ellipse(13, 3.2, 9.6, 8, 0.05, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = skin.belly;
      ctx.beginPath();
      ctx.ellipse(12, 9.2, 6.4, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Brow ridge
    ctx.strokeStyle = skin.crest;
    ctx.lineWidth = shape === 'classic' ? 2.4 : 2.6;
    ctx.beginPath();
    ctx.moveTo(-2, -9.5);
    ctx.quadraticCurveTo(4, shape === 'crystal' ? -13.5 : -12, 9.5, -7.8);
    ctx.stroke();

    // Expressive eye (custom luminous iris for mythic shapes, gentle blink for all)
    const isBlinking = this.blinkFrame > 0;
    if (isBlinking) {
      ctx.strokeStyle = shape === 'eclipse' ? skin.crest : '#1b1030';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-0.5, -4.2);
      ctx.lineTo(7.5, -4.2);
      ctx.stroke();
    } else if (shape === 'eclipse' || shape === 'tempest' || shape === 'oni' || shape === 'clockwork') {
      ctx.fillStyle = shape === 'clockwork' ? (skin.accent ?? '#ffaa33') : skin.crest;
      ctx.beginPath();
      ctx.ellipse(4, -4.2, 5.2, 3.4, -0.15, 0, Math.PI * 2);
      ctx.fill();
      if (shape !== 'clockwork') {
        ctx.fillStyle = '#140c29';
        ctx.beginPath();
        ctx.ellipse(5, -4.2, 1.5, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fff8dc';
      ctx.beginPath();
      ctx.arc(6.2, -5.2, 0.9, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = shape === 'phoenix' ? '#fff7d4' : '#fff';
      ctx.beginPath();
      ctx.arc(3.5, -4.4, 4.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shape === 'crystal' ? '#124070' : shape === 'kirin' ? '#1d5c50' : '#1b1030';
      ctx.beginPath();
      ctx.arc(5, -4.4, 2.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(5.9, -5.6, 0.95, 0, Math.PI * 2);
      ctx.fill();
    }

    // Nostril
    if (shape !== 'phoenix') {
      ctx.fillStyle = shape === 'eclipse' ? skin.crest : '#2a0f18';
      ctx.beginPath();
      ctx.arc(19.5, 0.4, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Long animated silk whiskers (skipped on phoenix's beak for crisp avian silhouette)
    if (shape !== 'phoenix') {
      ctx.strokeStyle = shape === 'eclipse' ? skin.crest : skin.belly;
      ctx.lineWidth = shape === 'kirin' ? 2 : 1.7;
      ctx.beginPath();
      ctx.moveTo(18, 5.2);
      ctx.quadraticCurveTo(32, 1.5 + Math.sin(tick * 0.1) * 5, 25, 19);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(15, 8.2);
      ctx.quadraticCurveTo(21, 22, 6, 24 + Math.sin(tick * 0.1 + 1) * 4);
      ctx.stroke();
    }

    ctx.restore();
  }
}
