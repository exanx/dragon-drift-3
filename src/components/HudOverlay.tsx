import { HudState, MAX_LIVES, STARS_PER_TAIL_SEGMENT } from '../game/types';
import { ComboOrbIcon, HeartSocket, MuteIcon, PauseIcon } from './DragonEmblem';

interface HudOverlayProps {
  hud: HudState;
  onToggleMute: () => void;
  onPause: () => void;
}

export function HudOverlay({ hud, onToggleMute, onPause }: HudOverlayProps) {
  const tailProgress = hud.gotForTail / STARS_PER_TAIL_SEGMENT;
  const magnetPct = Math.round(hud.magnetRatio * 100);

  return (
    <div
      className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between"
      style={{
        paddingTop: 'max(14px, var(--safe-top))',
        paddingBottom: 'max(14px, var(--safe-bottom))',
        paddingLeft: 'max(14px, var(--safe-left))',
        paddingRight: 'max(14px, var(--safe-right))',
      }}
    >
      {/* Top Perimeter Clusters */}
      <div className="flex items-start justify-between gap-3">
        {/* Left: Light score, Best, Hearts / Zen Flight & Harmony sockets */}
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex items-baseline gap-2.5">
            <span
              data-testid="hud-score"
              className="font-bold tabular-nums hud-stroke leading-none"
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(1.9rem, 6.2vw, 2.45rem)',
                color: '#fff9ec',
              }}
            >
              {Math.round(hud.score)}
            </span>
            <span className="text-xs font-semibold text-[#ffe6bc]/90 hud-text-shadow">
              Light
            </span>
            <span className="text-xs font-medium tabular-nums text-[#ffe9cc]/72 hud-text-shadow whitespace-nowrap">
              · Best {Math.round(hud.bestScore)}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {hud.mode === 'classic' ? (
              <div
                className="flex items-center gap-0.5"
                role="img"
                aria-label={`${hud.lives} of ${MAX_LIVES} hearts remaining`}
              >
                {Array.from({ length: MAX_LIVES }, (_, idx) => (
                  <HeartSocket key={idx} filled={idx < hud.lives} />
                ))}
              </div>
            ) : (
              <span className="text-xs font-semibold text-[#c7f9ee] hud-text-shadow whitespace-nowrap">
                Zen Flight
              </span>
            )}

            {/* Active 3-orb Harmony chain sockets separated by hairline */}
            <div
              className="flex items-center gap-1 pl-2.5 border-l border-[#ffe6bc]/28"
              aria-label={`Harmony chain ${hud.combo.length} of 3`}
            >
              {[0, 1, 2].map((slot) => (
                <ComboOrbIcon key={slot} color={hud.combo[slot] ?? null} />
              ))}
            </div>
          </div>
        </div>

        {/* Right: Tail counter with hairline progress + 44x44px Utility Buttons */}
        <div className="flex items-start gap-2 shrink-0">
          <div className="flex flex-col items-end justify-center pt-1 pr-1">
            <div className="flex items-baseline gap-1.5">
              <span className="text-xs font-medium text-[#ffe6bc]/85 hud-text-shadow">
                Tail
              </span>
              <span
                data-testid="hud-tail"
                className="text-lg font-bold tabular-nums leading-none text-[#fff9ec] hud-text-shadow"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {hud.tailLength}
              </span>
            </div>
            <div
              className="mt-1.5 w-14 h-[3px] rounded-full overflow-hidden"
              style={{ backgroundColor: 'rgba(16, 12, 34, 0.56)' }}
              aria-hidden="true"
            >
              <div
                className="h-full rounded-full transition-transform duration-150 origin-left"
                style={{
                  backgroundColor: '#ffd98a',
                  transform: `scaleX(${Math.max(0.06, tailProgress)})`,
                }}
              />
            </div>
          </div>

          <button
            type="button"
            tabIndex={-1}
            aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="pointer-events-auto lacquer-button w-11 h-11 rounded-2xl flex items-center justify-center transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-[#ffd98a] cursor-pointer"
          >
            <MuteIcon muted={hud.muted} />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause game"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="pointer-events-auto lacquer-button w-11 h-11 rounded-2xl flex items-center justify-center transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-[#ffd98a] cursor-pointer"
          >
            <PauseIcon />
          </button>
        </div>
      </div>

      {/* Slim unboxed Pearl Magnet meter (only visible while active) */}
      <div className="flex items-center justify-center h-6">
        {hud.magnetRatio > 0 && (
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-semibold text-[#d4f7ff] hud-text-shadow">
              Magnet
            </span>
            <div className="w-28 h-[3px] rounded-full overflow-hidden bg-[#100c22]/60">
              <div
                className="h-full rounded-full bg-[#bff4ff] origin-left"
                style={{ transform: `scaleX(${hud.magnetRatio})` }}
              />
            </div>
            <span className="text-xs font-medium tabular-nums text-[#d4f7ff] hud-text-shadow">
              {magnetPct}%
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
