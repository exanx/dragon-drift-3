import { getSkinById, isSkinUnlocked } from '../game/rules';
import { DRAGON_SKINS, DragonSkinId, RunSnapshot } from '../game/types';
import { CloseIcon, DragonSwatch } from './DragonEmblem';

interface PauseModalProps {
  score: number;
  tailLength: number;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({ score, tailLength, onResume, onRestart, onTitle }: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-5"
      style={{ backgroundColor: 'rgba(10, 7, 24, 0.66)' }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        className="lacquer-panel w-full max-w-[320px] rounded-3xl p-6 text-center animate-modal"
      >
        <h2
          id="pause-title"
          className="text-3xl font-bold text-[#fff6e5]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Paused
        </h2>
        <p className="mt-1.5 text-sm font-medium text-[#ffe6bc]/78 tabular-nums">
          Light {score} · Tail {tailLength}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="vermilion-cta w-full min-h-[50px] rounded-2xl text-base font-bold transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="lacquer-button w-full min-h-[48px] rounded-2xl text-sm font-semibold text-[#fff2db] cursor-pointer transition-colors hover:bg-white/10 whitespace-nowrap"
          >
            Restart
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full min-h-[44px] rounded-2xl text-sm font-medium text-[#ffe6bc]/80 cursor-pointer transition-colors hover:text-[#fff8ec] whitespace-nowrap"
          >
            Title
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  snapshot: RunSnapshot;
  newSkinUnlocked: DragonSkinId | null;
  onPlayAgain: () => void;
  onTitle: () => void;
}

export function GameOverModal({
  snapshot,
  newSkinUnlocked,
  onPlayAgain,
  onTitle,
}: GameOverModalProps) {
  const unlockedSkin = newSkinUnlocked ? getSkinById(newSkinUnlocked) : null;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-5"
      style={{ backgroundColor: 'rgba(8, 5, 20, 0.72)' }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gameover-title"
        className="lacquer-panel w-full max-w-[348px] rounded-3xl p-6 text-center animate-modal"
      >
        <h2
          id="gameover-title"
          className="text-3xl font-bold text-[#fff6e5]"
          style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
        >
          The dragon rests
        </h2>

        {snapshot.isNewBest && (
          <p className="mt-1.5 text-sm font-semibold text-[#ffd98a]">
            New best Light
          </p>
        )}

        {/* Single-row stat strip with hairline dividers — zero nested card boxes */}
        <div className="mt-5 py-3.5 border-y border-[#ffd98a]/20 grid grid-cols-3 divide-x divide-[#ffd98a]/18">
          <div className="px-2">
            <div
              className="text-2xl font-bold tabular-nums text-[#fff9ec]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {snapshot.score}
            </div>
            <div className="mt-0.5 text-xs font-medium text-[#ffe6bc]/75">
              Light
            </div>
          </div>
          <div className="px-2">
            <div
              className="text-2xl font-bold tabular-nums text-[#ffd98a]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {snapshot.bestScore}
            </div>
            <div className="mt-0.5 text-xs font-medium text-[#ffe6bc]/75">
              Best
            </div>
          </div>
          <div className="px-2">
            <div
              className="text-2xl font-bold tabular-nums text-[#6ee7d8]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {snapshot.tailLength}
            </div>
            <div className="mt-0.5 text-xs font-medium text-[#ffe6bc]/75">
              Tail
            </div>
          </div>
        </div>

        <p className="mt-3.5 text-xs font-medium text-[#ffe6bc]/78 tabular-nums">
          {snapshot.harmonyCount} Harmony · {snapshot.lanternsCollected} Lanterns · {snapshot.distanceMeters}m
        </p>

        {unlockedSkin && (
          <div className="mt-4 pt-3.5 border-t border-[#ffd98a]/20 flex items-center justify-center gap-3">
            <DragonSwatch skin={unlockedSkin} />
            <div className="text-left">
              <div className="text-xs font-medium text-[#ffd98a]">Unlocked coat</div>
              <div className="text-sm font-bold text-[#fff8ec]">{unlockedSkin.name}</div>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="vermilion-cta w-full min-h-[52px] rounded-2xl text-lg font-bold transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Fly again
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full min-h-[44px] rounded-2xl text-sm font-medium text-[#ffe6bc]/82 cursor-pointer transition-colors hover:text-[#fff8ec] whitespace-nowrap"
          >
            Title
          </button>
        </div>
      </div>
    </div>
  );
}

interface CoatModalProps {
  selected: DragonSkinId;
  highestLight: number;
  onSelect: (id: DragonSkinId) => void;
  onClose: () => void;
}

export function CoatModal({ selected, highestLight, onSelect, onClose }: CoatModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-end sm:items-center justify-center p-4 sm:p-5"
      style={{
        backgroundColor: 'rgba(8, 5, 20, 0.7)',
        paddingBottom: 'max(16px, var(--safe-bottom))',
      }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="coats-title"
        className="lacquer-panel w-full max-w-[360px] rounded-3xl p-5 sm:p-6 animate-modal max-h-[85dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-[#ffd98a]/20">
          <div>
            <h2
              id="coats-title"
              className="text-2xl font-bold text-[#fff6e5] leading-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Dragon Coats
            </h2>
            <p className="text-xs font-medium tabular-nums text-[#ffe6bc]/72 mt-0.5">
              Best {highestLight} Light
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close coats"
            className="w-11 h-11 rounded-2xl flex items-center justify-center transition-colors hover:bg-white/10 active:scale-95 cursor-pointer shrink-0"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="mt-2 overflow-y-auto pr-0.5">
          {(['classic', 'mythic'] as const).map((tier) => {
            const tierSkins = DRAGON_SKINS.filter((s) => s.tier === tier);
            return (
              <div key={tier} className={tier === 'mythic' ? 'mt-3 pt-3 border-t border-[#ffd98a]/22' : ''}>
                {tier === 'mythic' && (
                  <div className="px-2.5 pb-1.5 flex items-baseline justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#ffd98a]">
                      Mythic Forms
                    </span>
                    <span className="text-[11px] text-[#ffe6bc]/60">Unique shapes</span>
                  </div>
                )}
                <div className="divide-y divide-[#ffd98a]/12">
                  {tierSkins.map((skin) => {
                    const unlocked = isSkinUnlocked(skin.id, highestLight);
                    const isActive = skin.id === selected;
                    return (
                      <button
                        key={skin.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => {
                          onSelect(skin.id);
                          onClose();
                        }}
                        className="w-full min-h-[64px] px-2.5 py-2.5 rounded-xl flex items-center gap-3.5 text-left transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                        style={{
                          backgroundColor: isActive ? 'rgba(255, 217, 138, 0.14)' : 'transparent',
                        }}
                      >
                        <DragonSwatch skin={skin} />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-bold text-[#fff8ec] truncate">{skin.name}</div>
                          <div className="text-xs text-[#ffe6bc]/72 mt-0.5">
                            {unlocked ? (isActive ? 'Equipped' : 'Unlocked') : `Reach ${skin.unlockLight} Light`}
                          </div>
                        </div>
                        {isActive && (
                          <span
                            className="w-2.5 h-2.5 rounded-full bg-[#ffd98a] shrink-0 mr-1"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full min-h-[48px] rounded-2xl text-sm font-bold text-[#21132e] cursor-pointer transition-transform active:scale-[0.98] whitespace-nowrap"
          style={{ backgroundColor: '#ffd98a' }}
        >
          Done
        </button>
      </div>
    </div>
  );
}
