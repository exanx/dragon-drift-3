import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARCHITECTURE_THEMES,
  CULTURAL_REALMS,
  DAY_NIGHT_CYCLE_TICKS,
  getActiveBiome,
  getActiveSpectacle,
  getArchitectureForStage,
  getRealmForStage,
  getTerrainForStage,
  NATURAL_INTERLUDES,
  SKY_THEMES,
  STAGE_DURATION_TICKS,
  START_CYCLE_OFFSET,
  TERRAIN_STYLES,
  TOTAL_BACKGROUND_COMBINATIONS,
  WEATHER_MODES,
} from './scenery';

test('background combination pool offers well over 100 distinct variations', () => {
  assert.ok(
    TOTAL_BACKGROUND_COMBINATIONS >= 100,
    `expected >= 100 combinations, got ${TOTAL_BACKGROUND_COMBINATIONS}`
  );
  assert.equal(
    TOTAL_BACKGROUND_COMBINATIONS,
    SKY_THEMES.length * TERRAIN_STYLES.length * ARCHITECTURE_THEMES.length * WEATHER_MODES.length
  );
});

test('getActiveBiome returns valid smooth rgb palettes across transitions', () => {
  for (let tick = 0; tick <= 6000; tick += 375) {
    const b = getActiveBiome(tick, 123.4, false);
    assert.match(b.palette.top, /^rgb\(\d+,\d+,\d+\)$/);
    assert.match(b.palette.mid, /^rgb\(\d+,\d+,\d+\)$/);
    assert.match(b.palette.low, /^rgb\(\d+,\d+,\d+\)$/);
    assert.ok(b.palette.sunProgress >= 0 && b.palette.sunProgress <= 1);
    assert.ok(b.palette.moonProgress >= 0 && b.palette.moonProgress <= 1);
    assert.ok(b.palette.nightAlpha >= 0 && b.palette.nightAlpha <= 1);
    assert.ok(b.palette.daylight >= 0 && b.palette.daylight <= 1);
  }
});

test('day and night strictly track sun and moon rise/set arcs', () => {
  const noonTick = Math.round(((1.25 - START_CYCLE_OFFSET) % 1) * DAY_NIGHT_CYCLE_TICKS);
  const midnightTick = Math.round(((1.75 - START_CYCLE_OFFSET) % 1) * DAY_NIGHT_CYCLE_TICKS);

  const noon = getActiveBiome(noonTick, 42.5, false).palette;
  const midnight = getActiveBiome(midnightTick, 42.5, false).palette;

  assert.ok(noon.sunElevation > 0.98, 'sun should be near zenith at noon');
  assert.ok(noon.moonElevation < -0.98, 'moon should be opposite sun at noon');
  assert.equal(noon.isNight, false);
  assert.ok(noon.daylight > 0.95 && noon.nightAlpha < 0.12, 'midday should be bright');
  assert.ok(noon.moonAlpha < 0.01, 'moon should be hidden below horizon at noon');

  assert.ok(midnight.moonElevation > 0.98, 'moon should be near zenith at midnight');
  assert.ok(midnight.sunElevation < -0.98, 'sun should be opposite moon at midnight');
  assert.equal(midnight.isNight, true);
  assert.ok(midnight.daylight < 0.05 && midnight.nightAlpha > 0.95, 'midnight should be dark');
  assert.ok(midnight.moonAlpha > 0.99, 'moon should be fully visible at midnight');
});

test('different seeds produce varied scenery combinations across stages', () => {
  const seen = new Set<number>();
  for (let seed = 1; seed <= 80; seed++) {
    const b = getActiveBiome(STAGE_DURATION_TICKS + 240, seed * 17.3, false);
    seen.add(b.comboIndex);
  }
  assert.ok(seen.size >= 20, `expected broad variety across seeds, got ${seen.size} unique combos`);
});

test('occasional spectacles schedule cleanly and foreground effects stay clear of play corridor', () => {
  let foundAny = false;
  for (let tick = 0; tick < 8400; tick += 90) {
    const s = getActiveSpectacle(tick, 77.7);
    if (!s) continue;
    foundAny = true;
    assert.ok(s.progress >= 0 && s.progress <= 1);
    if (s.isForeground) {
      assert.ok(s.yNorm >= 0.88 || s.yNorm <= 0.12, 'foreground visuals must stay at viewport edges');
    }
  }
  assert.equal(foundAny, true);
});

test('scene transitions smoothly interpolate across stage and full day-night cycle boundaries', () => {
  const before = getActiveBiome(STAGE_DURATION_TICKS - 1, 42.5, false);
  const after = getActiveBiome(STAGE_DURATION_TICKS, 42.5, false);

  assert.equal(before.palette.top, after.palette.top, 'sky top should match seamlessly across stage boundary');
  assert.equal(before.palette.mid, after.palette.mid, 'sky mid should match seamlessly across stage boundary');
  assert.equal(before.palette.low, after.palette.low, 'sky low should match seamlessly across stage boundary');
  assert.equal(before.mistTint, after.mistTint, 'mist tint should match seamlessly across stage boundary');
  assert.equal(before.auroraColors[0], after.auroraColors[0], 'aurora band 0 should match across stage boundary');
  assert.equal(before.auroraColors[1], after.auroraColors[1], 'aurora band 1 should match across stage boundary');
  assert.ok(Math.abs(before.palette.moonAlpha - after.palette.moonAlpha) < 0.01, 'moon alpha should vary smoothly');

  const wrapBefore = getActiveBiome(DAY_NIGHT_CYCLE_TICKS - 1, 42.5, false);
  const wrapAfter = getActiveBiome(DAY_NIGHT_CYCLE_TICKS, 42.5, false);
  assert.equal(wrapBefore.palette.top, wrapAfter.palette.top, 'sky top should match seamlessly across cycle wrap');
  assert.equal(wrapBefore.palette.low, wrapAfter.palette.low, 'sky low should match seamlessly across cycle wrap');

  const terrain0 = getTerrainForStage(0, 42.5);
  assert.ok(TERRAIN_STYLES.includes(terrain0));
  assert.equal(terrain0, getTerrainForStage(0, 42.5), 'terrain per stage should be deterministic');
  assert.equal(before.terrainBlend, 0, 'far mountains must not morph over time');

  const arch0 = getArchitectureForStage(0, 42.5);
  assert.ok(ARCHITECTURE_THEMES.includes(arch0));
  assert.equal(arch0, getArchitectureForStage(0, 42.5), 'architecture per stage should be deterministic');
  assert.equal(getActiveBiome(0, 42.5, true).skyIndex, getActiveBiome(0, 42.5, false).skyIndex, 'title and play share starting sky');
});

test('each realm lasts at least 90 seconds and all 50 realms strictly alternate culture and nature', () => {
  assert.ok(
    STAGE_DURATION_TICKS >= 5400,
    `expected STAGE_DURATION_TICKS >= 5400 (90s at 60fps), got ${STAGE_DURATION_TICKS}`
  );
  assert.equal(CULTURAL_REALMS.length, 30);
  assert.equal(NATURAL_INTERLUDES.length, 20);
  assert.equal(ARCHITECTURE_THEMES.length, 50);

  for (const id of [
    'battleground',
    'windmill_meadows',
    'easter_moai',
    'medieval_castle',
    'persian_oasis',
    'great_wall',
    'ocean_ships',
    'medieval_fort',
    'farmland_crops',
    'viking_harbor',
    'himalayan_monasteries',
    'bosphorus_domes',
    'venetian_lagoon',
    'moroccan_kasbah',
    'polynesian_atoll',
    'mekong_village',
    'misty_swamp',
    'red_dunes',
    'volcanic_caldera',
    'bamboo_marsh',
    'autumn_valley',
    'bamboo_forest',
    'archipelago',
    'cactus_desert',
    'salt_flats',
    'redwood_forest',
    'basalt_stacks',
    'northern_taiga',
  ] as const) {
    assert.ok(ARCHITECTURE_THEMES.includes(id), `expected realm ${id} to be registered`);
  }

  const stage0 = getRealmForStage(0, 123.4);
  assert.equal(stage0.id, 'pagoda');
  assert.equal(stage0.isNature, false);

  for (let stage = 0; stage < 64; stage++) {
    const realm = getRealmForStage(stage, 123.4);
    assert.equal(
      realm.isNature,
      stage % 2 === 1,
      `stage ${stage} (${realm.id}) should alternate culture (even) and nature (odd)`
    );
  }

  const seenCultures = new Set<string>();
  for (let i = 0; i < CULTURAL_REALMS.length; i++) {
    seenCultures.add(getRealmForStage((i + 1) * 2, 123.4).id);
  }
  assert.equal(seenCultures.size, 30, 'every cultural realm should appear once per full cultural deck');

  const seenNature = new Set<string>();
  for (let i = 0; i < NATURAL_INTERLUDES.length; i++) {
    seenNature.add(getRealmForStage(i * 2 + 1, 123.4).id);
  }
  assert.equal(seenNature.size, 20, 'every natural interlude should appear once per full nature deck');

  assert.notEqual(
    getRealmForStage(0, 123.4).id,
    getRealmForStage(2, 123.4).id,
    'first shuffled cultural realm after stage 0 should not immediately repeat pagoda'
  );
});
