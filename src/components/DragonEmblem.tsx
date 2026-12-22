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
  if (skin.shape === 'phoenix') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <path d="M12 20 Q5 15 1 13 Q7 19 10 22 Z" fill={skin.mane} />
        <path d="M12 20 Q4 20 0 21 Q6 24 11 22 Z" fill={skin.crest} />
        <path d="M30 16 Q21 3 10 6 Q18 13 24 17 Z" fill={skin.mane} />
        <path d="M31 15 Q24 6 16 8 Q22 14 26 17 Z" fill={skin.crest} />
        <ellipse cx="14" cy="21" rx="6.2" ry="4.5" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <ellipse cx="23" cy="18" rx="7.2" ry="5.4" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <ellipse cx="33" cy="18" rx="8.4" ry="6.4" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <path d="M40 12 Q30 4 21 8 Q32 10 38 14 Z" fill={skin.crest} />
        <ellipse cx="44" cy="18" rx="8.6" ry="7.8" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <path d="M49 15 Q58 17 61 21 Q55 24 47 22 Z" fill={skin.crest} />
        <circle cx="46.8" cy="15.6" r="2.8" fill="#fff7d4" />
        <circle cx="47.8" cy="15.6" r="1.3" fill="#1b1030" />
      </svg>
    );
  }
  if (skin.shape === 'crystal') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <polygon points="10,20 3,15 0,20 3,25" fill={skin.crest} />
        <polygon points="10,15 12,8 15,15" fill={skin.crest} />
        <polygon points="20,13 22,5 25,13" fill={skin.crest} />
        <polygon points="30,12 32,4 35,12" fill={skin.crest} />
        <polygon points="8,20 12,15 19,17 20,21 15,25 10,24" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <polygon points="17,18 22,12 30,15 31,19 25,24 19,23" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <polygon points="27,18 32,11 40,14 41,19 35,25 29,24" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <polygon points="39,14 31,2 37,11 43,1 46,12" fill={skin.horn} />
        <polygon points="36,16 44,10 59,19 55,26 39,26" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <polygon points="44,21 55,21 52,25 44,25" fill={skin.belly} opacity="0.82" />
        <circle cx="47" cy="15.8" r="2.7" fill="#fff" />
        <circle cx="48" cy="15.8" r="1.3" fill="#124070" />
      </svg>
    );
  }
  if (skin.shape === 'kirin') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <path d="M32 16 Q21 7 12 20 Q7 25 2 18" stroke={skin.accent ?? '#f087a6'} strokeWidth="2.1" strokeLinecap="round" fill="none" />
        <circle cx="42" cy="17.5" r="12.5" stroke={skin.crest} strokeWidth="1.6" fill="none" />
        <circle cx="6" cy="20" r="4.5" fill={skin.mane} />
        <circle cx="13" cy="20" r="5.8" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <circle cx="22" cy="18" r="6.9" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <circle cx="32" cy="18" r="8" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <circle cx="38" cy="16" r="5.2" fill={skin.mane} />
        <path d="M40 12 Q37 4 29 3 M44 12 Q45 4 38 1" stroke={skin.horn} strokeWidth="2.1" strokeLinecap="round" fill="none" />
        <circle cx="44" cy="18" r="8.8" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <ellipse cx="52" cy="20" rx="6.2" ry="5" fill={skin.body} />
        <ellipse cx="52" cy="23.2" rx="4" ry="2.1" fill={skin.belly} />
        <circle cx="47" cy="15.5" r="2.8" fill="#fff" />
        <circle cx="48" cy="15.5" r="1.3" fill="#1d5c50" />
      </svg>
    );
  }
  if (skin.shape === 'eclipse') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <path d="M8 14 A6 6 0 1 0 8 26 A4.5 4.5 0 1 1 8 14 Z" fill={skin.crest} />
        <circle cx="43" cy="17.5" r="12" fill={skin.crest} />
        <circle cx="41.8" cy="17.2" r="10.4" fill={skin.bodyShade} />
        <polygon points="15,12 17,9 19,12 17,15" fill={skin.crest} />
        <polygon points="24,10 26,7 28,10 26,13" fill={skin.crest} />
        <circle cx="15" cy="20" r="6" fill={skin.body} stroke={skin.crest} strokeWidth="1.3" />
        <circle cx="24" cy="18" r="7.1" fill={skin.body} stroke={skin.crest} strokeWidth="1.3" />
        <circle cx="33" cy="18" r="8" fill={skin.body} stroke={skin.crest} strokeWidth="1.3" />
        <path d="M40 12 Q32 4 27 8 Q34 9 37 13 Z" fill={skin.horn} />
        <path d="M42 11 Q41 2 34 1 Q39 5 40 11 Z" fill={skin.horn} />
        <path d="M38 11 L49 12 L59 19 L54 25 L41 26 Z" fill={skin.body} stroke={skin.crest} strokeWidth="1.2" />
        <ellipse cx="47.5" cy="16" rx="3.2" ry="2" fill={skin.crest} />
        <ellipse cx="48" cy="16" rx="0.9" ry="1.8" fill="#140c29" />
      </svg>
    );
  }
  if (skin.shape === 'tempest') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <path d="M12 20 L6 15 L1 22 M6 20 L1 27" stroke={skin.crest} strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <polygon points="10,14 14,7 13,12 17,9 15,15" fill={skin.crest} />
        <polygon points="21,12 25,4 24,10 28,7 26,14" fill={skin.crest} />
        <ellipse cx="15" cy="20" rx="6.5" ry="5" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <ellipse cx="25" cy="18" rx="7.6" ry="5.8" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <ellipse cx="35" cy="18" rx="8.2" ry="6.2" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <path d="M42 11 L35 3 L38 5 L29 1" stroke={skin.horn} strokeWidth="2" strokeLinecap="round" fill="none" />
        <polygon points="36,16 44,10 59,19 54,25 40,25" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <ellipse cx="47.5" cy="15.8" rx="3.2" ry="2" fill={skin.crest} />
        <ellipse cx="48" cy="15.8" rx="0.9" ry="1.8" fill="#140c29" />
      </svg>
    );
  }
  if (skin.shape === 'sakura') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <path d="M13 20 Q5 12 1 15 Q7 20 11 22 Z" fill={skin.body} stroke={skin.bodyShade} strokeWidth="0.8" />
        <path d="M13 20 Q4 19 0 21 Q6 24 12 22 Z" fill={skin.crest} />
        <path d="M13 20 Q6 27 2 26 Q8 26 12 22 Z" fill={skin.mane} />
        <circle cx="15" cy="20" r="6" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <circle cx="24" cy="18" r="7" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <circle cx="33" cy="18" r="7.8" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <polygon points="38,13 33,2 44,12" fill={skin.body} stroke={skin.bodyShade} strokeWidth="0.9" />
        <polygon points="42,12 40,1 48,12" fill={skin.body} stroke={skin.bodyShade} strokeWidth="0.9" />
        <polygon points="40,11 36,4 43,11" fill={skin.crest} />
        <circle cx="44" cy="18" r="8.6" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <ellipse cx="52" cy="20" rx="6.2" ry="4.8" fill={skin.body} />
        <circle cx="47" cy="15.5" r="2.7" fill="#fff" />
        <circle cx="48" cy="15.5" r="1.3" fill="#521d33" />
      </svg>
    );
  }
  if (skin.shape === 'oni') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <path d="M12 20 Q4 11 0 19 Q5 19 6 24 Z" fill={skin.crest} />
        <polygon points="10,14 14,7 17,15" fill={skin.crest} />
        <polygon points="21,12 25,4 28,13" fill={skin.crest} />
        <polygon points="30,12 34,4 37,13" fill={skin.crest} />
        <polygon points="9,20 12,14 20,15 21,21 16,25 10,24" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <polygon points="18,18 22,12 31,13 32,20 26,25 19,24" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <polygon points="28,18 32,11 40,13 41,20 35,25 29,24" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <path d="M40 12 Q33 4 40 1 Q41 7 44 12 Z" fill={skin.horn} />
        <path d="M44 12 Q50 5 57 6 Q51 11 47 13 Z" fill={skin.horn} />
        <polygon points="36,15 44,10 59,19 54,26 39,26" fill={skin.body} stroke={skin.crest} strokeWidth="1.2" />
        <polygon points="50,24 54,19 53,25" fill={skin.horn} />
        <ellipse cx="47.5" cy="15.8" rx="3.1" ry="1.9" fill={skin.crest} />
        <ellipse cx="48" cy="15.8" rx="0.9" ry="1.7" fill="#140c29" />
      </svg>
    );
  }
  if (skin.shape === 'leviathan') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <path d="M12 20 Q5 10 0 13 Q6 20 0 27 Q5 30 12 20 Z" fill={skin.mane} />
        <path d="M31 16 Q22 3 12 8 Q19 14 25 18 Z" fill={skin.mane} opacity="0.88" />
        <circle cx="15" cy="20" r="6" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <circle cx="24" cy="18" r="7" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <circle cx="33" cy="18" r="7.8" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <path d="M40 12 Q34 5 27 6 M44 12 Q42 4 38 1" stroke={skin.crest} strokeWidth="2.1" strokeLinecap="round" fill="none" />
        <circle cx="44" cy="18" r="8.6" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <ellipse cx="52" cy="20" rx="6.2" ry="4.8" fill={skin.body} />
        <circle cx="24" cy="17" r="1.4" fill={skin.mane} />
        <circle cx="33" cy="17" r="1.6" fill={skin.mane} />
        <circle cx="47" cy="15.4" r="2.8" fill="#fff" />
        <circle cx="48" cy="15.4" r="1.3" fill="#083a47" />
      </svg>
    );
  }
  if (skin.shape === 'sphinx') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <polygon points="10,20 3,15 0,20 3,25" fill={skin.horn} />
        <rect x="9" y="14" width="11" height="12" rx="2" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <rect x="13" y="14" width="3" height="12" fill={skin.crest} />
        <rect x="19" y="12" width="12" height="14" rx="2" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <rect x="23.5" y="12" width="3" height="14" fill={skin.crest} />
        <rect x="30" y="11" width="11" height="15" rx="2" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <circle cx="44" cy="5.5" r="3.6" fill={skin.horn} />
        <polygon points="44,10 31,9 30,27 41,26" fill={skin.crest} />
        <line x1="32" y1="14" x2="40" y2="14" stroke={skin.horn} strokeWidth="1.4" />
        <line x1="31.5" y1="20" x2="40" y2="20" stroke={skin.horn} strokeWidth="1.4" />
        <circle cx="45" cy="18" r="8.2" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <ellipse cx="52" cy="20" rx="5.8" ry="4.5" fill={skin.body} />
        <circle cx="47.5" cy="15.5" r="2.7" fill="#fff" />
        <circle cx="48.5" cy="15.5" r="1.3" fill="#1d458a" />
      </svg>
    );
  }
  if (skin.shape === 'dryad') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <path d="M12 20 Q5 20 1 18" stroke={skin.horn} strokeWidth="1.8" fill="none" />
        <ellipse cx="5" cy="16" rx="4" ry="2.2" transform="rotate(-28 5 16)" fill={skin.crest} />
        <ellipse cx="4" cy="23" rx="4" ry="2.2" transform="rotate(24 4 23)" fill={skin.crest} />
        <circle cx="15" cy="20" r="6" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <circle cx="24" cy="18" r="7" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <circle cx="33" cy="18" r="7.8" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <circle cx="24" cy="16.5" r="1.6" fill={skin.accent ?? '#ffe680'} />
        <circle cx="33" cy="16.5" r="1.6" fill={skin.accent ?? '#ffe680'} />
        <path d="M40 12 Q34 5 27 5 M43 12 Q43 4 38 1" stroke={skin.horn} strokeWidth="2" strokeLinecap="round" fill="none" />
        <circle cx="27" cy="5" r="2.2" fill={skin.crest} />
        <circle cx="38" cy="1.8" r="2.2" fill={skin.crest} />
        <circle cx="44" cy="18" r="8.6" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <ellipse cx="52" cy="20" rx="6.2" ry="4.8" fill={skin.body} />
        <circle cx="47" cy="15.5" r="2.7" fill="#fff" />
        <circle cx="48" cy="15.5" r="1.3" fill="#19402a" />
      </svg>
    );
  }
  if (skin.shape === 'nebula') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <path d="M12 20 Q4 12 0 16 M12 20 Q4 28 0 24" stroke={skin.crest} strokeWidth="2" strokeLinecap="round" fill="none" />
        <ellipse cx="22" cy="18" rx="11" ry="3.2" transform="rotate(-18 22 18)" stroke={skin.crest} strokeWidth="1.2" fill="none" />
        <circle cx="15" cy="20" r="5.6" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <circle cx="24" cy="18" r="6.8" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <circle cx="33" cy="18" r="7.5" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <circle cx="24" cy="17.5" r="1.5" fill={skin.accent ?? '#fff5b8'} />
        <circle cx="33" cy="17.5" r="1.5" fill={skin.accent ?? '#fff5b8'} />
        <ellipse cx="43" cy="17" rx="14" ry="4.8" transform="rotate(-16 43 17)" stroke={skin.crest} strokeWidth="1.4" fill="none" />
        <polygon points="39,12 31,2 37,10 43,1 46,12" fill={skin.horn} />
        <circle cx="44" cy="18" r="8.2" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <ellipse cx="52" cy="20" rx="6" ry="4.5" fill={skin.body} />
        <circle cx="47" cy="15.5" r="2.7" fill="#fff" />
        <circle cx="48" cy="15.5" r="1.3" fill="#201040" />
      </svg>
    );
  }
  if (skin.shape === 'clockwork') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <line x1="10" y1="20" x2="5" y2="20" stroke={skin.horn} strokeWidth="2" />
        <circle cx="3.5" cy="17" r="2.4" stroke={skin.horn} strokeWidth="1.4" fill="none" />
        <circle cx="3.5" cy="23" r="2.4" stroke={skin.horn} strokeWidth="1.4" fill="none" />
        <circle cx="15" cy="12" r="3" fill={skin.crest} />
        <circle cx="25" cy="10" r="3" fill={skin.crest} />
        <rect x="10" y="14" width="11" height="12" rx="2" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <rect x="19" y="12" width="12" height="14" rx="2" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <rect x="29" y="12" width="12" height="14" rx="2" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1" />
        <polygon points="39,13 31,3 35,2 44,12" fill={skin.horn} />
        <circle cx="44" cy="18" r="8.4" fill={skin.body} stroke={skin.bodyShade} strokeWidth="1.1" />
        <ellipse cx="52" cy="20" rx="6" ry="4.5" fill={skin.body} />
        <circle cx="47.2" cy="15.8" r="2.9" fill={skin.accent ?? '#ffaa33'} />
        <circle cx="48" cy="14.9" r="0.9" fill="#fff8dc" />
      </svg>
    );
  }
  if (skin.shape === 'origami') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <polygon points="10,20 1,14 5,20 1,26" fill={skin.body} stroke={skin.crest} strokeWidth="1" />
        <polygon points="30,17 17,3 25,18" fill={skin.body} stroke={skin.crest} strokeWidth="1" />
        <polygon points="8,20 14,12 21,20 14,25" fill={skin.body} stroke={skin.crest} strokeWidth="0.9" />
        <polygon points="18,18 24,9 32,18 24,25" fill={skin.body} stroke={skin.crest} strokeWidth="0.9" />
        <polygon points="28,18 34,9 41,18 34,25" fill={skin.body} stroke={skin.crest} strokeWidth="0.9" />
        <polygon points="39,13 32,2 38,10 43,1 46,12" fill={skin.crest} />
        <polygon points="36,16 44,10 59,19 54,25 39,25" fill={skin.body} stroke={skin.crest} strokeWidth="1" />
        <circle cx="47" cy="15.8" r="2.5" fill="#fff" />
        <circle cx="48" cy="15.8" r="1.2" fill="#2c3545" />
      </svg>
    );
  }
  if (skin.shape === 'prismatic') {
    return (
      <svg viewBox="0 0 64 36" className="w-16 h-9 shrink-0" aria-hidden="true">
        <path d="M12 20 Q4 12 0 15" stroke="#ff94c8" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <path d="M12 20 Q4 20 0 21" stroke="#ffd866" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <path d="M12 20 Q4 28 0 26" stroke="#78e8ff" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <polygon points="43,4 45,14 55,10 47,17 55,24 45,20 43,30 41,20 31,24 39,17 31,10 41,14" fill="#ffe899" opacity="0.72" />
        <circle cx="15" cy="20" r="6" fill="#ff9ec8" stroke={skin.crest} strokeWidth="1.2" />
        <circle cx="24" cy="18" r="7" fill="#ffe28c" stroke={skin.crest} strokeWidth="1.2" />
        <circle cx="33" cy="18" r="8" fill="#8cf5e8" stroke={skin.crest} strokeWidth="1.2" />
        <circle cx="44" cy="18" r="8.6" fill={skin.body} stroke={skin.crest} strokeWidth="1.2" />
        <ellipse cx="52" cy="20" rx="6" ry="4.6" fill={skin.body} />
        <circle cx="47" cy="15.5" r="2.8" fill="#fff" />
        <circle cx="48" cy="15.5" r="1.3" fill="#3b266e" />
      </svg>
    );
  }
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
