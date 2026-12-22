import { DragonAudio } from './audio';
import { configureNativeDisplay, hideNativeSplash, triggerNativeHaptic } from './nativeBridge';
import { DragonRenderer } from './renderer';
import {
  computeDragonX,
  createInitialState,
  createRunSnapshot,
  getNewlyUnlockedSkin,
  isSkinUnlocked,
  stepSimulation,
} from './rules';
import {
  loadPersistentStats,
  saveBestScore,
  saveBestTail,
  saveMode,
  saveMuted,
  saveSkin,
  saveTotalStars,
} from './storage';
import {
  DragonSkinId,
  GameEvent,
  GameMode,
  GamePhase,
  HudState,
  MAGNET_DURATION_TICKS,
  PersistentStats,
  RunSnapshot,
  SimState,
  WORLD_HEIGHT,
} from './types';

export interface DragonEngineCallbacks {
  onHudUpdate: (hud: HudState) => void;
}

const FIXED_STEP_SEC = 1 / 60;

export class DragonEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private container: HTMLElement;
  private renderer = new DragonRenderer();
  private audio: DragonAudio;
  private callbacks: DragonEngineCallbacks;
  private stats: PersistentStats;

  private phase: GamePhase = 'title';
  private sim: SimState;
  private runStartBest = 0;
  private newlyUnlockedSkin: DragonSkinId | null = null;
  private runSnapshot: RunSnapshot | null = null;
  private gameOverDelayTimer = 0;
  private awaitingGameOverModal = false;

  private hold = false;
  private activePointerIds = new Set<number>();
  private wakeLock: WakeLockSentinel | null = null;
  private worldWidth = 360;
  private viewScale = 1;
  private rafId = 0;
  private lastNow = 0;
  private accumulator = 0;
  private sceneryTick = 0;
  private worldSeed = Math.random() * 1000;
  private dragonGlideX = 0;
  private dragonGlideY = 0;
  private hitstopSec = 0;
  private trauma = 0;
  private resizeObserver: ResizeObserver | null = null;
  private canvasRect: DOMRect | null = null;
  private lastHudKey = '';
  private splashHidden = false;
  private disposed = false;

  constructor(container: HTMLElement, canvas: HTMLCanvasElement, callbacks: DragonEngineCallbacks) {
    this.container = container;
    this.canvas = canvas;
    // desynchronized: true reduces frame latency on Android Chrome/WebView
    const context =
      canvas.getContext('2d', { alpha: false, desynchronized: true }) ??
      canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.stats = loadPersistentStats();
    this.audio = new DragonAudio(this.stats.muted);
    this.sim = createInitialState({
      mode: this.stats.mode,
      bestScore: this.getBestForMode(this.stats.mode),
      seed: this.worldSeed,
    });

    this.handleResize();
    this.attachEvents();
    this.syncBodyState();
    void configureNativeDisplay();
    this.emitHud(true);

    this.lastNow = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private getBestForMode(mode: GameMode): number {
    return mode === 'classic' ? this.stats.bestClassic : this.stats.bestZen;
  }

  private getHighestBest(): number {
    return Math.max(this.stats.bestClassic, this.stats.bestZen);
  }

  public getHudState(): HudState {
    return {
      phase: this.phase,
      mode: this.stats.mode,
      score: this.sim.score,
      bestScore: this.getBestForMode(this.stats.mode),
      bestTail: this.stats.bestTail,
      tailLength: this.sim.tailSegments.length,
      gotForTail: this.sim.gotForTail,
      lives: this.sim.lives,
      combo: [...this.sim.combo],
      comboCount: this.sim.comboCount,
      magnetRatio: Math.max(0, Math.min(1, this.sim.magnetTicks / MAGNET_DURATION_TICKS)),
      muted: this.audio.isMuted(),
      skin: this.stats.skin,
      newSkinUnlocked: this.newlyUnlockedSkin,
      snapshot: this.runSnapshot,
      distanceMeters: Math.floor(this.sim.distance),
    };
  }

  public startGame(fromUserGesture = true): void {
    if (this.phase === 'playing' || this.phase === 'paused') {
      if (this.sim.mode === 'zen' && this.sim.score > 0) {
        this.persistRunRecords();
      }
    }
    if (fromUserGesture) {
      this.audio.playStart();
    }
    this.releaseHeldInputs();
    this.renderer.clearEffects();

    const modeBest = this.getBestForMode(this.stats.mode);
    this.runStartBest = modeBest;
    this.newlyUnlockedSkin = null;
    this.runSnapshot = null;
    this.awaitingGameOverModal = false;
    this.gameOverDelayTimer = 0;
    this.hitstopSec = 0;
    this.trauma = 0;
    this.accumulator = 0;

    const prevPhase = this.phase;
    const prevY =
      prevPhase === 'title'
        ? WORLD_HEIGHT * 0.44 + Math.sin(this.sceneryTick * 0.028) * 26 + Math.sin(this.sceneryTick * 0.056) * 6
        : this.sim.y;
    const prevX = prevPhase === 'title' ? this.worldWidth * 0.5 : computeDragonX(this.worldWidth);

    this.sim = createInitialState({
      mode: this.stats.mode,
      bestScore: modeBest,
      worldWidth: this.worldWidth,
      seed: this.worldSeed,
    });

    // Smoothly glide the dragon from its previous visual spot into the active flight lane
    const nextX = computeDragonX(this.worldWidth);
    this.dragonGlideX = prevX - nextX;
    this.dragonGlideY = prevY - this.sim.y;

    this.phase = 'playing';
    this.syncBodyState();
    this.emitHud(true);
    this.canvas.focus({ preventScroll: true });
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.releaseHeldInputs();
    this.audio.suspend();
    this.syncBodyState();
    this.emitHud(true);
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    this.lastNow = performance.now();
    this.accumulator = 0;
    this.audio.resume();
    this.syncBodyState();
    this.emitHud(true);
    this.canvas.focus({ preventScroll: true });
  }

  /** Called when Android app moves to background (Home button, call, screen lock). */
  public handleAppBackground(): void {
    this.releaseHeldInputs();
    this.releaseWakeLock();
    if (this.phase === 'playing') {
      this.pauseGame();
    } else {
      this.audio.suspend();
    }
  }

  /** Called when Android app returns to foreground. */
  public handleAppForeground(): void {
    this.lastNow = performance.now();
    if (this.phase === 'playing') {
      this.audio.resume();
      void this.acquireWakeLock();
    } else if (this.phase === 'title') {
      this.audio.resume();
    }
  }

  public returnToTitle(): void {
    if (this.sim.mode === 'zen' && this.sim.score > 0) {
      this.persistRunRecords();
    }
    const prevX = computeDragonX(this.worldWidth) + this.dragonGlideX;
    const prevY = this.sim.y + this.dragonGlideY;
    const titleY =
      WORLD_HEIGHT * 0.44 + Math.sin(this.sceneryTick * 0.028) * 26 + Math.sin(this.sceneryTick * 0.056) * 6;
    this.dragonGlideX = prevX - this.worldWidth * 0.5;
    this.dragonGlideY = prevY - titleY;

    this.phase = 'title';
    this.releaseHeldInputs();
    this.renderer.clearEffects();
    this.awaitingGameOverModal = false;
    this.gameOverDelayTimer = 0;
    this.runSnapshot = null;
    this.newlyUnlockedSkin = null;
    this.audio.resume();
    this.sim = createInitialState({
      mode: this.stats.mode,
      bestScore: this.getBestForMode(this.stats.mode),
      worldWidth: this.worldWidth,
      seed: this.worldSeed,
    });
    this.syncBodyState();
    this.emitHud(true);
  }

  public toggleMute(): void {
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    if (!next) {
      this.audio.unlock();
      this.audio.resume();
    }
    this.stats.muted = next;
    saveMuted(next);
    this.emitHud(true);
  }

  public setMode(mode: GameMode): void {
    if (this.stats.mode === mode) return;
    this.stats.mode = mode;
    saveMode(mode);
    if (this.phase === 'title') {
      this.sim.mode = mode;
      this.sim.bestScore = this.getBestForMode(mode);
    }
    this.emitHud(true);
  }

  public setSkin(skinId: DragonSkinId): void {
    if (!isSkinUnlocked(skinId, this.getHighestBest())) return;
    this.stats.skin = skinId;
    saveSkin(skinId);
    this.emitHud(true);
  }

  private syncBodyState(): void {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = this.phase;
    }
    if (this.phase === 'playing') {
      void this.acquireWakeLock();
    } else {
      this.releaseWakeLock();
    }
  }

  private async acquireWakeLock(): Promise<void> {
    if (this.disposed || this.wakeLock || typeof navigator === 'undefined') return;
    if (!('wakeLock' in navigator) || document.hidden) return;
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      if (this.disposed || this.phase !== 'playing') {
        void sentinel.release().catch(() => undefined);
        return;
      }
      this.wakeLock = sentinel;
      sentinel.addEventListener('release', () => {
        if (this.wakeLock === sentinel) {
          this.wakeLock = null;
        }
      });
    } catch {
      // Wake Lock may be denied by battery saver or browser policy
    }
  }

  private releaseWakeLock(): void {
    if (!this.wakeLock) return;
    const sentinel = this.wakeLock;
    this.wakeLock = null;
    void sentinel.release().catch(() => undefined);
  }

  private releaseHeldInputs(): void {
    this.hold = false;
    this.activePointerIds.clear();
  }

  private handleResize = (): void => {
    const rect = this.container.getBoundingClientRect();
    const cssW = Math.max(280, rect.width || window.innerWidth);
    const cssH = Math.max(360, rect.height || window.innerHeight);
    const isCoarseMobile =
      cssW < 768 ||
      (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
    const isLowCore =
      typeof navigator !== 'undefined' &&
      typeof navigator.hardwareConcurrency === 'number' &&
      navigator.hardwareConcurrency <= 4;
    const maxDpr = isCoarseMobile || isLowCore ? 1.5 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    this.canvasRect = this.canvas.getBoundingClientRect();

    // Logical height is fixed at 600; logical width expands naturally with screen aspect ratio
    this.viewScale = cssH / WORLD_HEIGHT;
    this.worldWidth = Math.max(320, cssW / this.viewScale);
    this.ctx.setTransform(dpr * this.viewScale, 0, 0, dpr * this.viewScale, 0, 0);

    // Prevent blank screen if the user rotates their phone or resizes while paused
    if (this.phase === 'paused') {
      this.renderer.render(this.ctx, this.worldWidth, this.sim, {
        isTitle: false,
        hold: false,
        skinId: this.stats.skin,
        sceneryTick: this.sceneryTick,
        shakeX: 0,
        shakeY: 0,
        dragonOffsetX: this.dragonGlideX,
        dragonOffsetY: this.dragonGlideY,
      });
    }
  };

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvasRect ?? this.canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) / Math.max(0.01, this.viewScale),
      y: (clientY - rect.top) / Math.max(0.01, this.viewScale),
    };
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    this.audio.unlock();
    this.activePointerIds.add(e.pointerId);
    this.hold = true;
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }
    const pos = this.screenToWorld(e.clientX, e.clientY);
    this.renderer.spawnTouchRipple(pos.x, pos.y);
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse') {
      this.activePointerIds.clear();
      this.hold = false;
      return;
    }
    this.activePointerIds.delete(e.pointerId);
    this.hold = this.activePointerIds.size > 0;
  };

  private onPointerCancel = (e: PointerEvent): void => {
    this.activePointerIds.delete(e.pointerId);
    this.hold = this.activePointerIds.size > 0;
  };

  private onContextMenu = (e: Event): void => {
    e.preventDefault();
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      if (this.phase === 'playing') {
        e.preventDefault();
        this.audio.unlock();
        this.hold = true;
      } else if (this.phase === 'title' && e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        this.startGame();
      } else if (this.phase === 'gameover' && e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        this.startGame();
      }
      return;
    }

    if (e.code === 'Enter' && !e.repeat) {
      if (this.phase === 'title' || this.phase === 'gameover') {
        e.preventDefault();
        this.startGame();
      } else if (this.phase === 'paused') {
        e.preventDefault();
        this.resumeGame();
      }
      return;
    }

    if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
      if (this.phase === 'playing') {
        e.preventDefault();
        this.pauseGame();
      } else if (this.phase === 'paused') {
        e.preventDefault();
        this.resumeGame();
      }
      return;
    }

    if (e.code === 'KeyM' && !e.repeat) {
      e.preventDefault();
      this.toggleMute();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      this.hold = false;
    }
  };

  private onWindowBlur = (): void => {
    this.releaseHeldInputs();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.releaseHeldInputs();
      this.releaseWakeLock();
    } else {
      this.lastNow = performance.now();
      if (this.phase === 'playing') {
        void this.acquireWakeLock();
      }
    }
  };

  private attachEvents(): void {
    this.canvas.addEventListener('pointerdown', this.onPointerDown, { passive: false });
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerCancel);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.handleResize);
      this.resizeObserver.observe(this.container);
    } else {
      window.addEventListener('resize', this.handleResize);
    }
  }

  private handleEvents(events: GameEvent[]): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'ambient_note':
          this.audio.playAmbientNote(ev.noteIndex);
          break;
        case 'star':
          this.audio.playStar(ev.pitchIndex, ev.comboStep);
          triggerNativeHaptic('orb', 8);
          this.renderer.spawnBurst(ev.x, ev.y, ev.col, 9, 2.7);
          this.renderer.spawnFloatingText(ev.x, ev.y - 12, '+1', '#fffdf4', 15);
          break;
        case 'combo':
          this.audio.playCombo();
          triggerNativeHaptic('combo', [16, 20, 28]);
          this.hitstopSec = Math.max(this.hitstopSec, 0.032);
          this.trauma = Math.min(1, this.trauma + 0.28);
          this.renderer.spawnRing(ev.x, ev.y, ev.col, 96, 3.6);
          this.renderer.spawnBurst(ev.x, ev.y, ev.col, 34, 4.4);
          this.renderer.spawnFloatingText(ev.x + 8, ev.y - 34, 'Harmony +5', ev.col, 22);
          break;
        case 'tail_grow':
          this.audio.playTailGrow();
          this.renderer.spawnRing(ev.x, ev.y, ev.col, 56, 2.2);
          this.renderer.spawnFloatingText(ev.x, ev.y - 26, 'Tail grew', '#ffe8a3', 15);
          break;
        case 'lantern':
          this.audio.playLantern();
          triggerNativeHaptic('lantern', 18);
          this.renderer.spawnRing(ev.x, ev.y, '#ffd166', 76, 3);
          this.renderer.spawnBurst(ev.x, ev.y, '#ffc532', 20, 3.6);
          this.renderer.spawnFloatingText(ev.x, ev.y - 22, '+3', '#ffe08a', 21);
          break;
        case 'pearl':
          this.audio.playPearl();
          triggerNativeHaptic('pearl', [14, 18, 22]);
          this.hitstopSec = Math.max(this.hitstopSec, 0.038);
          this.renderer.spawnRing(ev.x, ev.y, '#bff4ff', 92, 3.5);
          this.renderer.spawnBurst(ev.x, ev.y, '#eafcff', 28, 3.9);
          this.renderer.spawnFloatingText(
            ev.x,
            ev.y - 26,
            ev.healed ? 'Magnet · +1 ♥' : 'Magnet · +5',
            '#d9f8ff',
            18
          );
          break;
        case 'cloud_warn':
          this.audio.playGaleWarn();
          this.renderer.spawnGaleWarning(ev.y);
          break;
        case 'cloud_hit':
          this.audio.playCloudHit(ev.fatal);
          triggerNativeHaptic(ev.fatal ? 'fatal' : 'hit', ev.fatal ? [50, 30, 80] : 48);
          this.hitstopSec = Math.max(this.hitstopSec, ev.fatal ? 0.075 : 0.05);
          this.trauma = Math.min(1, this.trauma + (ev.fatal ? 0.72 : 0.48));
          this.renderer.spawnRing(ev.x, ev.y, '#ff6f91', ev.fatal ? 110 : 72, 3.4);
          this.renderer.spawnBurst(ev.x, ev.y, '#ffb3c6', ev.fatal ? 34 : 18, 4.1);
          if (ev.fatal) {
            this.awaitingGameOverModal = true;
            this.gameOverDelayTimer = 0.55;
            this.hold = false;
            this.persistRunRecords();
          }
          break;
      }
    }
  }

  private persistRunRecords(): void {
    if (this.sim.recordsPersisted) return;
    this.sim.recordsPersisted = true;

    const prevHighest = this.getHighestBest();
    const prevModeBest = this.getBestForMode(this.stats.mode);

    if (this.sim.score > prevModeBest) {
      if (this.stats.mode === 'classic') {
        this.stats.bestClassic = this.sim.score;
      } else {
        this.stats.bestZen = this.sim.score;
      }
      saveBestScore(this.stats.mode, this.sim.score);
    }

    const peakTail = Math.max(this.sim.tailSegments.length, this.sim.peakTail);
    if (peakTail > this.stats.bestTail) {
      this.stats.bestTail = peakTail;
      saveBestTail(peakTail);
    }

    if (this.sim.totalStars > 0) {
      this.stats.totalStars += this.sim.totalStars;
      saveTotalStars(this.stats.totalStars);
    }

    const nextHighest = this.getHighestBest();
    const unlocked = getNewlyUnlockedSkin(prevHighest, nextHighest);
    if (unlocked) {
      this.newlyUnlockedSkin = unlocked;
    }

    this.runSnapshot = createRunSnapshot(this.sim, this.runStartBest);
  }

  private emitHud(force = false): void {
    const magBucket = Math.round((this.sim.magnetTicks / MAGNET_DURATION_TICKS) * 20);
    const key = [
      this.phase,
      this.stats.mode,
      this.sim.score,
      this.sim.bestScore,
      this.sim.tailSegments.length,
      this.sim.gotForTail,
      this.sim.lives,
      this.sim.combo.join(','),
      this.sim.comboCount,
      magBucket,
      this.audio.isMuted() ? 1 : 0,
      this.stats.skin,
      this.newlyUnlockedSkin ?? '',
    ].join('|');

    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;
    this.callbacks.onHudUpdate(this.getHudState());
  }

  private loop = (now: number): void => {
    if (this.disposed) return;

    const rawDt = (now - this.lastNow) / 1000;
    this.lastNow = now;
    if (document.hidden) {
      this.rafId = requestAnimationFrame(this.loop);
      return;
    }
    const clampedDt = Math.max(0, Math.min(rawDt, 0.05));

    // Decay screen shake smoothly in real dt
    this.trauma = Math.max(0, this.trauma - clampedDt * 2.2);
    const shakeMag = this.trauma * this.trauma * 9.5;
    const shakeX = shakeMag > 0.05 ? (Math.random() * 2 - 1) * shakeMag : 0;
    const shakeY = shakeMag > 0.05 ? (Math.random() * 2 - 1) * shakeMag : 0;

    // Exponentially decay any visual dragon glide offset (title <-> play/restart)
    if (Math.abs(this.dragonGlideX) > 0.1 || Math.abs(this.dragonGlideY) > 0.1) {
      const decay = Math.exp(-clampedDt * 8.2);
      this.dragonGlideX *= decay;
      this.dragonGlideY *= decay;
    } else {
      this.dragonGlideX = 0;
      this.dragonGlideY = 0;
    }

    if (this.phase === 'title') {
      this.sceneryTick += clampedDt * 60;
      this.renderer.tickEffects(clampedDt * 60);
    } else if (this.phase === 'playing') {
      this.sceneryTick += clampedDt * 60;
      this.renderer.tickEffects(clampedDt * 60);

      if (this.hitstopSec > 0) {
        this.hitstopSec = Math.max(0, this.hitstopSec - clampedDt);
      } else {
        this.accumulator += clampedDt;
        while (this.accumulator >= FIXED_STEP_SEC) {
          const { events } = stepSimulation(this.sim, this.hold, this.worldWidth);
          this.handleEvents(events);
          this.accumulator -= FIXED_STEP_SEC;
        }
      }

      if (this.awaitingGameOverModal) {
        this.gameOverDelayTimer -= clampedDt;
        if (this.gameOverDelayTimer <= 0) {
          this.awaitingGameOverModal = false;
          this.phase = 'gameover';
          this.syncBodyState();
          this.emitHud(true);
        }
      } else {
        // Persist live best score in Zen mode continuously so it's never lost on leaving
        if (this.stats.mode === 'zen' && this.sim.score > this.stats.bestZen) {
          this.stats.bestZen = this.sim.score;
          saveBestScore('zen', this.stats.bestZen);
        }
        this.emitHud(false);
      }
    } else if (this.phase === 'gameover') {
      this.sceneryTick += clampedDt * 60;
      this.renderer.tickEffects(clampedDt * 60);
    }

    if (this.phase !== 'paused') {
      this.renderer.render(this.ctx, this.worldWidth, this.sim, {
        isTitle: this.phase === 'title',
        hold: this.hold,
        skinId: this.stats.skin,
        sceneryTick: this.sceneryTick,
        shakeX,
        shakeY,
        dragonOffsetX: this.dragonGlideX,
        dragonOffsetY: this.dragonGlideY,
      });
      if (!this.splashHidden) {
        this.splashHidden = true;
        void hideNativeSplash();
      }
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerCancel);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    } else {
      window.removeEventListener('resize', this.handleResize);
    }
    this.releaseWakeLock();
    this.renderer.dispose();
    this.audio.dispose();
  }
}
