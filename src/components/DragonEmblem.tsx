import { DragonSkin, OrbColor } from '../game/types';

export function TitleCrest() {
  return (
    <div className="flex flex-col items-center select-none animate-float">
      {/* Bespoke celestial compass, cloud scroll, and vermilion lantern seal */}
      <svg
        viewBox="0 0 180 56"
        className="w-40 h-12 mb-1.5"
        aria-hidden="true"
        fill="none"
      >
        <path
          d="M12 31 H52 C59 31 62 21 71 21 C76 21 79 25 83 27 L97 27 C101 25 104 21 109 21 C118 21 121 31 128 31 H168"
          stroke="#ffd98a"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeOpacity="0.65"
        />
        <path
          d="M34 36 C42 36 46 31 54 31 M126 31 C134 31 138 36 146 36"
          stroke="#ffd98a"
          strokeWidth="1"
          strokeLinecap="round"
          strokeOpacity="0.45"
        />
        <circle cx="90" cy="27" r="15.5" stroke="#ffd98a" strokeWidth="1" strokeOpacity="0.42" />
        <circle cx="90" cy="27" r="11.5" fill="#c92329" stroke="#ffd98a" strokeWidth="1.5" />
        <path
          d="M90 17.6 L92.6 24.4 L99.4 27 L92.6 29.6 L90 36.4 L87.4 29.6 L80.6 27 L87.4 24.4 Z"
          fill="#fff7e2"
        />
        <path d="M90 5 V9 M90 45 V49" stroke="#ffd98a" strokeWidth="1.1" strokeLinecap="round" strokeOpacity="0.55" />
        <circle cx="8" cy="31" r="1.6" fill="#ffd98a" fillOpacity="0.65" />
        <circle cx="172" cy="31" r="1.6" fill="#ffd98a" fillOpacity="0.65" />
      </svg>

      <h1
        className="text-center font-bold tracking-tight hud-stroke"
        style={{
          fontFamily: 'var(--font-display)',
          fontSize: 'clamp(2.9rem, 9vw, 4.5rem)',
          lineHeight: 0.96,
          color: '#fff8ea',
          textWrap: 'balance',
        }}
      >
        Dragon Drift
      </h1>

      <div className="mt-2 flex items-center gap-3 text-[#ffe6bc]/80 hud-text-shadow" aria-hidden="true">
        <span className="h-px w-7 bg-[#ffd98a]/45" />
        <span className="text-xs font-medium tracking-wide">Celestial flight across ancient skies</span>
        <span className="h-px w-7 bg-[#ffd98a]/45" />
      </div>
    </div>
  );
}

export function HeartSocket({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-[22px] h-[22px]" aria-hidden="true">
      <path
        d="M12 20.6 C11.4 20.6 3.2 15.1 3.2 8.7 C3.2 5.7 5.5 3.6 8.3 3.6 C10 3.6 11.4 4.5 12 5.8 C12.6 4.5 14 3.6 15.7 3.6 C18.5 3.6 20.8 5.7 20.8 8.7 C20.8 15.1 12.6 20.6 12 20.6 Z"
        fill={filled ? '#ff6f91' : 'rgba(16, 12, 34, 0.56)'}
        stroke={filled ? '#2b1029' : 'rgba(255, 224, 210, 0.44)'}
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      {filled && (
        <path
          d="M6.5 8.1 C6.5 6.8 7.6 5.9 8.8 5.9"
          stroke="#ffd4df"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
        />
      )}
    </svg>
  );
}

export function ComboOrbIcon({ color }: { color: OrbColor | null }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
      <circle
        cx="12"
        cy="12"
        r="8.8"
        fill={color ?? 'rgba(16, 12, 34, 0.48)'}
        stroke={color ? 'rgba(28, 16, 40, 0.68)' : 'rgba(255, 232, 198, 0.38)'}
        strokeWidth="1.6"
      />
      {color === '#ffb347' && (
        <path
          d="M12 6.4 L13.5 10.5 L17.6 12 L13.5 13.5 L12 17.6 L10.5 13.5 L6.4 12 L10.5 10.5 Z"
          fill="#fffdf4"
        />
      )}
      {color === '#ff6f91' && (
        <g fill="#fffdf4">
          <circle cx="12" cy="10.2" r="2.6" />
          <circle cx="9.4" cy="13.7" r="2.1" />
          <circle cx="14.6" cy="13.7" r="2.1" />
        </g>
      )}
      {color === '#6ee7d8' && (
        <path d="M12 6.7 L16.1 12 L12 17.3 L7.9 12 Z" fill="#fffdf4" />
      )}
    </svg>
  );
}

export function DragonSwatch({ skin }: { skin: DragonSkin }) {
  return (
    <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
      <circle cx="12" cy="20" r="6" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.2" />
      <circle cx="21" cy="17" r="7.2" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.2" />
      <circle cx="31" cy="18" r="8.4" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.2" />
      <polygon points="10,13 12,8 15,13" fill={skin.crest} />
      <polygon points="19,9 21,4 24,9" fill={skin.crest} />
      <polygon points="29,9 31,4 34,9" fill={skin.crest} />
      <circle cx="38" cy="16" r="5" fill={skin.mane} />
      <path d="M40 12 Q37 4 30 3" stroke={skin.horn} strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <circle cx="44" cy="18" r="9.2" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.2" />
      <ellipse cx="52" cy="20" rx="6.4" ry="5.2" fill={skin.body} />
      <ellipse cx="52" cy="23.5" rx="4.2" ry="2.2" fill={skin.belly} />
      <circle cx="47" cy="15.4" r="3" fill="#fff" />
      <circle cx="48" cy="15.4" r="1.4" fill="#1b1030" />
    </svg>
  );
}

export function MuteIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
      <path
        d="M4.5 9.5 H8.2 L13.5 5 V19 L8.2 14.5 H4.5 Z"
        fill="rgba(255, 244, 224, 0.92)"
        stroke="#241536"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      {muted ? (
        <path
          d="M16.5 9.5 L20.5 14.5 M20.5 9.5 L16.5 14.5"
          stroke="#ff8fab"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M16.5 9.2 C18 10.6 18 13.4 16.5 14.8 M19 6.8 C21.8 9.6 21.8 14.4 19 17.2"
          stroke="#ffd98a"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
      <rect x="6.2" y="5" width="4.2" height="14" rx="1.4" fill="#fff4e0" stroke="#241536" strokeWidth="1.1" />
      <rect x="13.6" y="5" width="4.2" height="14" rx="1.4" fill="#fff4e0" stroke="#241536" strokeWidth="1.1" />
    </svg>
  );
}

export function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
      <path
        d="M6.5 6.5 L17.5 17.5 M17.5 6.5 L6.5 17.5"
        stroke="#ffe6bc"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}
