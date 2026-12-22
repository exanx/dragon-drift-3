import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDragonX,
  computeFairCloudY,
  createInitialState,
  createRunSnapshot,
  getNewlyUnlockedSkin,
  isSkinUnlocked,
  sampleTrail,
  stepSimulation,
} from './rules';
import { DRAGON_MAX_Y, DRAGON_MIN_Y, DRAGON_SKINS, MAX_LIVES, MAGNET_DURATION_TICKS } from './types';

test('hold rises and release sinks while respecting vertical bounds', () => {
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 42 });
  const startY = s.y;

  for (let i = 0; i < 20; i++) {
    stepSimulation(s, true, 360, () => 0.5);
  }
  assert.ok(s.y < startY, 'holding should move the dragon upward');

  for (let i = 0; i < 300; i++) {
    stepSimulation(s, true, 360, () => 0.5);
  }
  assert.equal(s.y, DRAGON_MIN_Y, 'dragon should clamp at top boundary');

  for (let i = 0; i < 400; i++) {
    stepSimulation(s, false, 360, () => 0.5);
  }
  assert.equal(s.y, DRAGON_MAX_Y, 'dragon should clamp at bottom boundary');
});

test('game survives opening seconds with zero player input', () => {
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 1 });
  for (let i = 0; i < 180; i++) {
    stepSimulation(s, false, 360, () => 0.5);
  }
  assert.equal(s.gameOver, false);
  assert.equal(s.lives, MAX_LIVES);
});

test('star pickup increments score, triggers 3-match Harmony bonus, and grows tail at 10 stars', () => {
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 7 });
  s.stars = [];
  const dx = computeDragonX(360);

  // Collect 3 matching amber stars -> 3 base + 5 harmony = 8 score
  for (let i = 0; i < 3; i++) {
    s.stars.push({ id: i + 1, x: dx, y: s.y, col: '#ffb347', phase: 0, pulled: false });
    stepSimulation(s, false, 360, () => 0.5);
  }
  assert.equal(s.score, 8);
  assert.equal(s.comboCount, 1);
  assert.equal(s.combo.length, 0);

  // Collect 7 more alternating stars -> total 10 stars grows 1 tail segment
  for (let i = 0; i < 7; i++) {
    const col = i % 2 === 0 ? '#ff6f91' : '#6ee7d8';
    s.stars.push({ id: 10 + i, x: dx, y: s.y, col, phase: 0, pulled: false });
    stepSimulation(s, false, 360, () => 0.5);
  }
  assert.equal(s.totalStars, 10);
  assert.equal(s.tailSegments.length, 1);
  assert.equal(s.gotForTail, 0);
});

test('pearl activates magnet, heals when injured, and grants +5 bonus at full hearts', () => {
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 3 });
  s.stars = [];
  const dx = computeDragonX(360);

  // Full health pearl grants +5 Light and activates magnet
  s.pearl = { x: dx, y: s.y, baseY: s.y, phase: 0 };
  const r1 = stepSimulation(s, false, 360, () => 0.5);
  assert.equal(s.lives, 3);
  assert.equal(s.score, 5);
  assert.ok(s.magnetTicks > MAGNET_DURATION_TICKS - 5);
  assert.equal(r1.events.some((e) => e.type === 'pearl' && !e.healed && e.bonus === 5), true);

  // Injured pearl restores 1 heart
  s.lives = 1;
  s.pearl = { x: dx, y: s.y, baseY: s.y, phase: 0 };
  const r2 = stepSimulation(s, false, 360, () => 0.5);
  assert.equal(s.lives, 2);
  assert.equal(r2.events.some((e) => e.type === 'pearl' && e.healed), true);
});

test('lantern pickup grants +3 bonus Light', () => {
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 9 });
  const dx = computeDragonX(360);
  s.lantern = { id: 99, x: dx, y: s.y, baseY: s.y, phase: 0, col: '#ffb347' };
  const res = stepSimulation(s, false, 360, () => 0.5);
  assert.equal(s.score, 3);
  assert.equal(s.lanternsCollected, 1);
  assert.equal(s.lantern, null);
  assert.equal(res.events.some((e) => e.type === 'lantern' && e.bonus === 3), true);
});

test('cloud hit costs 1 life, pops tail segment, grants invulnerability, and triggers gameover at 0', () => {
  const s = createInitialState({ mode: 'classic', bestScore: 0, seed: 5 });
  const dx = computeDragonX(360);
  s.safeTicks = 0;
  s.tailSegments = ['#ffb347', '#6ee7d8'];
  s.combo = ['#ffb347'];
  s.clouds.push({
    id: 1,
    x: dx,
    y: s.y,
    baseY: s.y,
    kind: 'mist',
    phase: 0,
    speedMul: 1,
    scale: 1,
    warned: true,
  });

  stepSimulation(s, false, 360, () => 0.5);
  assert.equal(s.lives, 2);
  assert.equal(s.tailSegments.length, 1);
  assert.equal(s.combo.length, 0);
  assert.ok(s.safeTicks > 0);

  // During invulnerability, overlapping cloud does not cause second hit
  stepSimulation(s, false, 360, () => 0.5);
  assert.equal(s.lives, 2);

  // Drop remaining lives
  s.safeTicks = 0;
  s.lives = 1;
  s.clouds = [
    {
      id: 2,
      x: dx,
      y: s.y,
      baseY: s.y,
      kind: 'mist',
      phase: 0,
      speedMul: 1,
      scale: 1,
      warned: true,
    },
  ];
  const finalStep = stepSimulation(s, false, 360, () => 0.5);
  assert.equal(s.lives, 0);
  assert.equal(s.gameOver, true);
  assert.equal(finalStep.events.some((e) => e.type === 'cloud_hit' && e.fatal), true);
});

test('zen mode does not take cloud damage or spawn storm clouds', () => {
  const s = createInitialState({ mode: 'zen', bestScore: 0, seed: 11 });
  for (let i = 0; i < 600; i++) {
    stepSimulation(s, i % 60 < 30, 360, () => 0.5);
  }
  assert.equal(s.clouds.length, 0);
  assert.equal(s.lives, MAX_LIVES);
  assert.equal(s.gameOver, false);
});

test('fair cloud spawner maintains vertical clearance gap', () => {
  const existing = [
    { id: 1, x: 350, y: 120, baseY: 120, kind: 'mist' as const, phase: 0, speedMul: 1, scale: 1, warned: true },
    { id: 2, x: 340, y: 280, baseY: 280, kind: 'mist' as const, phase: 0, speedMul: 1, scale: 1, warned: true },
  ];
  const y = computeFairCloudY(existing, 360, () => 0.1);
  assert.ok(y >= 390 || Math.abs(y - 120) >= 112, `expected clear lane away from 120 & 280, got ${y}`);
});

test('skin unlock thresholds and run snapshot behave accurately', () => {
  assert.equal(isSkinUnlocked('vermilion', 0), true);
  assert.equal(isSkinUnlocked('jade', 24), false);
  assert.equal(isSkinUnlocked('jade', 25), true);
  assert.equal(getNewlyUnlockedSkin(20, 30), 'jade');
  assert.equal(getNewlyUnlockedSkin(26, 35), null);

  const classicMaxCost = Math.max(...DRAGON_SKINS.filter((s) => s.tier === 'classic').map((s) => s.unlockLight));
  const mythics = DRAGON_SKINS.filter((s) => s.tier === 'mythic');
  assert.equal(mythics.length, 14);
  for (let i = 0; i < mythics.length; i++) {
    const skin = mythics[i];
    assert.ok(skin.unlockLight > classicMaxCost, `${skin.id} should cost more than regular coats`);
    assert.notEqual(skin.shape, 'classic', `${skin.id} should use a non-classic shape`);
    if (i > 0) {
      assert.ok(skin.unlockLight > mythics[i - 1].unlockLight, `${skin.id} cost should ascend smoothly`);
    }
  }
  assert.equal(isSkinUnlocked('sun_phoenix', 149), false);
  assert.equal(isSkinUnlocked('sun_phoenix', 150), true);
  assert.equal(isSkinUnlocked('eclipse_sovereign', 399), false);
  assert.equal(isSkinUnlocked('eclipse_sovereign', 400), true);
  assert.equal(isSkinUnlocked('prismatic_celestial', 1499), false);
  assert.equal(isSkinUnlocked('prismatic_celestial', 1500), true);

  const s = createInitialState({ mode: 'classic', bestScore: 15, seed: 1 });
  s.score = 22;
  s.bestScore = 22;
  s.peakTail = 3;
  const snap = createRunSnapshot(s, 15);
  assert.equal(snap.isNewBest, true);
  assert.equal(snap.score, 22);
  assert.equal(snap.tailLength, 3);
});

test('sampleTrail reads newest position first across ring-buffer wrap-around and recordsPersisted defaults false', () => {
  const s = createInitialState({ mode: 'zen', bestScore: 0, seed: 13 });
  assert.equal(s.recordsPersisted, false);
  const recorded: number[] = [];

  for (let i = 0; i < 320; i++) {
    stepSimulation(s, i % 40 < 20, 360, () => 0.5);
    recorded.push(s.y);
  }

  assert.equal(sampleTrail(s, 0), recorded[recorded.length - 1], 'step 0 should equal most recent y');
  assert.equal(sampleTrail(s, 4), recorded[recorded.length - 5], 'step 4 should match 4 ticks ago');
  assert.equal(sampleTrail(s, 60), recorded[recorded.length - 61], 'step 60 should survive wrap-around');
});

