import { getSkinById } from '../game/rules';
import { DragonSkinId, GameMode } from '../game/types';
import { MuteIcon, TitleCrest } from './DragonEmblem';

interface TitleOverlayProps {
  mode: GameMode;
  bestScore: number;
  skin: DragonSkinId;
  muted: boolean;
  onStart: () => void;
  onModeChange: (mode: GameMode) => void;
  onOpenCoats: () => void;
  onToggleMute: () => void;
}

export function TitleOverlay({
  mode,
  bestScore,
  skin,
  muted,
  onStart,
  onModeChange,
  onOpenCoats,
  onToggleMute,
}: TitleOverlayProps) {
  const activeSkin = getSkinById(skin);

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col items-center justify-between pointer-events-none"
      style={{
        paddingTop: 'max(18px, var(--safe-top))',
        paddingBottom: 'max(22px, var(--safe-bottom))',
        paddingLeft: 'max(18px, var(--safe-left))',
        paddingRight: 'max(18px, var(--safe-right))',
      }}
    >
      {/* Top Bar: Quiet unboxed Best score + 44x44px Mute button */}
      <div className="w-full flex items-center justify-between max-w-5xl">
        <div className="flex items-baseline gap-2 hud-text-shadow min-h-[24px]">
          {bestScore > 0 && (
            <>
              <span className="text-xs font-medium text-[#ffe6bc]/80">Best</span>
              <span
                className="text-base font-bold tabular-nums text-[#fff6e5]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {bestScore}
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          tabIndex={-1}
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className="pointer-events-auto lacquer-button w-11 h-11 rounded-2xl flex items-center justify-center transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-[#ffd98a] cursor-pointer"
        >
          <MuteIcon muted={muted} />
        </button>
      </div>

      {/* Upper calm negative-space lockup — keeps center sky open for the live dragon */}
      <div className="flex flex-col items-center -mt-2 sm:-mt-6">
        <TitleCrest />
      </div>

      {/* Open sky breathing room for the gliding dragon */}
      <div className="flex-1 min-h-[104px]" aria-hidden="true" />

      {/* Lower Thumb-Zone Action Cluster */}
      <div className="flex flex-col items-center gap-3 w-full max-w-[310px] pointer-events-auto">
        <button
          type="button"
          data-start="true"
          onClick={(e) => {
            e.currentTarget.blur();
            onStart();
          }}
          className="vermilion-cta w-full min-h-[56px] px-8 rounded-2xl text-xl font-bold tracking-wide transition-transform active:scale-[0.98] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffe5a8] cursor-pointer whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Play
        </button>

        {/* Sleek mode switcher + Coats selector */}
        <div className="flex items-center justify-center gap-2.5 w-full">
          <div
            className="lacquer-button flex items-center p-1 rounded-2xl flex-1"
            role="tablist"
            aria-label="Flight mode"
          >
            {(['classic', 'zen'] as const).map((m) => {
              const active = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onModeChange(m)}
                  className="flex-1 min-h-[42px] px-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: active ? '#ffd98a' : 'transparent',
                    color: active ? '#21132e' : '#fff0d8',
                  }}
                >
                  {m === 'classic' ? 'Classic' : 'Zen'}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onOpenCoats}
            className="lacquer-button min-h-[50px] px-4 rounded-2xl text-sm font-semibold text-[#fff2dc] flex items-center gap-2.5 transition-transform hover:brightness-110 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
          >
            <span
              className="w-3.5 h-3.5 rounded-full border border-[#fff2dc]/70 shrink-0"
              style={{ backgroundColor: activeSkin.body }}
              aria-hidden="true"
            />
            Coats
          </button>
        </div>

        {/* Quiet unboxed hint */}
        <p className="mt-1 text-xs font-medium text-[#fff2db]/82 hud-text-shadow text-center whitespace-nowrap">
          Hold to rise · Release to sink · Match 3 orbs
        </p>
      </div>
    </div>
  );
}
