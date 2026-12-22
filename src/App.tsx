import { useEffect, useRef, useState } from 'react';
import { HudOverlay } from './components/HudOverlay';
import { CoatModal, GameOverModal, PauseModal } from './components/StatusModals';
import { TitleOverlay } from './components/TitleOverlay';
import { DragonEngine } from './game/engine';
import { attachNativeLifecycle } from './game/nativeBridge';
import { loadPersistentStats } from './game/storage';
import { DragonSkinId, GameMode, GamePhase, HudState } from './game/types';

function makeInitialHud(): HudState {
  const stats = loadPersistentStats();
  return {
    phase: 'title',
    mode: stats.mode,
    score: 0,
    bestScore: stats.mode === 'classic' ? stats.bestClassic : stats.bestZen,
    bestTail: stats.bestTail,
    tailLength: 0,
    gotForTail: 0,
    lives: 3,
    combo: [],
    comboCount: 0,
    magnetRatio: 0,
    muted: stats.muted,
    skin: stats.skin,
    newSkinUnlocked: null,
    snapshot: null,
    distanceMeters: 0,
  };
}

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<DragonEngine | null>(null);

  const [hud, setHud] = useState<HudState>(makeInitialHud);
  const [coatsOpen, setCoatsOpen] = useState(false);
  const coatsOpenRef = useRef(false);
  const phaseRef = useRef<GamePhase>('title');
  const [highestBest, setHighestBest] = useState<number>(() => {
    const s = loadPersistentStats();
    return Math.max(s.bestClassic, s.bestZen);
  });

  useEffect(() => {
    coatsOpenRef.current = coatsOpen;
  }, [coatsOpen]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const engine = new DragonEngine(container, canvas, {
      onHudUpdate: (nextHud) => {
        phaseRef.current = nextHud.phase;
        setHud(nextHud);
        setHighestBest((prev) => Math.max(prev, nextHud.bestScore, nextHud.score));
      },
    });
    engineRef.current = engine;

    const detachNative = attachNativeLifecycle({
      onPause: () => engine.handleAppBackground(),
      onResume: () => engine.handleAppForeground(),
      onBackButton: () => {
        if (coatsOpenRef.current) {
          setCoatsOpen(false);
          return true;
        }
        const phase = phaseRef.current;
        if (phase === 'playing') {
          engine.pauseGame();
          return true;
        }
        if (phase === 'paused') {
          engine.resumeGame();
          return true;
        }
        if (phase === 'gameover') {
          engine.returnToTitle();
          return true;
        }
        return false;
      },
    });

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startGame(false);
    }

    return () => {
      detachNative();
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = () => {
    setCoatsOpen(false);
    engineRef.current?.startGame();
  };

  const handleModeChange = (mode: GameMode) => {
    engineRef.current?.setMode(mode);
  };

  const handleSelectSkin = (id: DragonSkinId) => {
    engineRef.current?.setSkin(id);
  };

  return (
    <main className="relative w-screen h-[100dvh] overflow-hidden select-none bg-[#161433]">
      {/* Isolated full-bleed canvas host — React HUD updates never tear down the canvas */}
      <div
        ref={containerRef}
        className="absolute inset-0 w-full h-full overflow-hidden"
      >
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          tabIndex={0}
          aria-label="Dragon Drift game sky. Hold anywhere or press Space to rise, release to sink."
          className="block w-full h-full outline-none cursor-pointer"
          style={{ touchAction: 'none' }}
        />
      </div>

      {/* Title Screen */}
      {hud.phase === 'title' && (
        <TitleOverlay
          mode={hud.mode}
          bestScore={hud.bestScore}
          skin={hud.skin}
          muted={hud.muted}
          onStart={handleStart}
          onModeChange={handleModeChange}
          onOpenCoats={() => setCoatsOpen(true)}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {/* Active HUD */}
      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <HudOverlay
          hud={hud}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onPause={() => engineRef.current?.pauseGame()}
        />
      )}

      {/* Pause Modal */}
      {hud.phase === 'paused' && (
        <PauseModal
          score={hud.score}
          tailLength={hud.tailLength}
          onResume={() => engineRef.current?.resumeGame()}
          onRestart={handleStart}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {/* Game Over Modal */}
      {hud.phase === 'gameover' && hud.snapshot && (
        <GameOverModal
          snapshot={hud.snapshot}
          newSkinUnlocked={hud.newSkinUnlocked}
          onPlayAgain={handleStart}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {/* Dragon Coats Modal */}
      {coatsOpen && hud.phase === 'title' && (
        <CoatModal
          selected={hud.skin}
          highestLight={highestBest}
          onSelect={handleSelectSkin}
          onClose={() => setCoatsOpen(false)}
        />
      )}
    </main>
  );
}
