import React from 'react';

/** Spiky yellow starburst outlined in electric violet (#7B4EFF) matching screenshot 2 */
export const StarburstBadge: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const points = 24;
  const cx = 100;
  const cy = 100;
  const outer = 94;
  const inner = 73;
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const angle = (Math.PI * i) / points - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }

  return (
    <div className="relative w-40 h-40 sm:w-44 sm:h-44 mx-auto flex items-center justify-center">
      <svg viewBox="0 0 200 200" className="absolute inset-0 w-full h-full drop-shadow-sm" aria-hidden="true">
        <polygon
          points={pts.join(' ')}
          fill="#FFC800"
          stroke="#7B4EFF"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      </svg>
      <div className="relative z-10 w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center">
        {children}
      </div>
    </div>
  );
};

/** 4 retro rubberhose characters for Less Tech, Less Prep, More Fun, More Play */
export const FeatureMascot: React.FC<{ kind: 'tech' | 'prep' | 'fun' | 'play' }> = ({ kind }) => {
  if (kind === 'tech') {
    // Happy running yellow smiley with cap
    return (
      <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
        {/* Arms */}
        <path d="M36 62 Q20 55 15 62" stroke="#1E1B2E" strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M84 62 Q100 55 105 62" stroke="#1E1B2E" strokeWidth="4" fill="none" strokeLinecap="round" />
        {/* Legs & shoes */}
        <path d="M52 78 Q46 95 36 102" stroke="#1E1B2E" strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M68 78 Q72 95 84 102" stroke="#1E1B2E" strokeWidth="5" fill="none" strokeLinecap="round" />
        <ellipse cx="32" cy="104" rx="10" ry="6" fill="#F5495C" stroke="#1E1B2E" strokeWidth="2.5" />
        <ellipse cx="88" cy="104" rx="10" ry="6" fill="#F5495C" stroke="#1E1B2E" strokeWidth="2.5" />
        {/* Cap */}
        <path d="M38 35 Q60 12 82 35 Z" fill="#1D7BE8" stroke="#1E1B2E" strokeWidth="2.5" />
        <path d="M36 33 Q24 36 36 42 Z" fill="#F5495C" stroke="#1E1B2E" strokeWidth="2.5" />
        {/* Body/head */}
        <circle cx="60" cy="56" r="28" fill="#FBBF24" stroke="#1E1B2E" strokeWidth="3" />
        {/* Pie eyes */}
        <ellipse cx="50" cy="51" rx="5.5" ry="9" fill="#FFFFFF" stroke="#1E1B2E" strokeWidth="2" />
        <ellipse cx="60" cy="51" rx="5.5" ry="9" fill="#FFFFFF" stroke="#1E1B2E" strokeWidth="2" />
        <ellipse cx="70" cy="51" rx="5.5" ry="9" fill="#FFFFFF" stroke="#1E1B2E" strokeWidth="2" />
        <circle cx="51" cy="52" r="2.6" fill="#1E1B2E" />
        <circle cx="61" cy="52" r="2.6" fill="#1E1B2E" />
        <circle cx="71" cy="52" r="2.6" fill="#1E1B2E" />
        {/* Smile */}
        <path d="M48 64 Q60 76 72 64 Z" fill="#1E1B2E" />
        <path d="M53 69 Q60 74 67 69 Z" fill="#F5495C" />
      </svg>
    );
  }
  if (kind === 'prep') {
    // Cheerful pink flower in soil
    return (
      <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
        <ellipse cx="60" cy="102" rx="18" ry="6" fill="#1E1B2E" />
        <path d="M60 100 L60 66" stroke="#059669" strokeWidth="4.5" strokeLinecap="round" />
        <ellipse cx="48" cy="84" rx="10" ry="5" transform="rotate(-25 48 84)" fill="#10B981" stroke="#1E1B2E" strokeWidth="2" />
        <ellipse cx="72" cy="80" rx="10" ry="5" transform="rotate(20 72 80)" fill="#10B981" stroke="#1E1B2E" strokeWidth="2" />
        {[0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((deg) => (
          <ellipse
            key={deg}
            cx="60"
            cy="26"
            rx="8.5"
            ry="15"
            transform={`rotate(${deg} 60 46)`}
            fill="#FB7185"
            stroke="#1E1B2E"
            strokeWidth="2.2"
          />
        ))}
        <circle cx="60" cy="46" r="18" fill="#FBBF24" stroke="#1E1B2E" strokeWidth="2.5" />
        <ellipse cx="53" cy="43" rx="4.5" ry="7" fill="#FFFFFF" stroke="#1E1B2E" strokeWidth="1.8" />
        <ellipse cx="67" cy="43" rx="4.5" ry="7" fill="#FFFFFF" stroke="#1E1B2E" strokeWidth="1.8" />
        <circle cx="54" cy="44" r="2.2" fill="#1E1B2E" />
        <circle cx="68" cy="44" r="2.2" fill="#1E1B2E" />
        <path d="M51 54 Q60 62 69 54" stroke="#1E1B2E" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'fun') {
    // Pink cube character skateboarding
    return (
      <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
        <path d="M28 96 Q60 105 92 96" stroke="#FF9F43" strokeWidth="7" strokeLinecap="round" fill="none" />
        <circle cx="44" cy="102" r="4" fill="#1D7BE8" />
        <circle cx="76" cy="102" r="4" fill="#1D7BE8" />
        {/* Hair tuft */}
        <path d="M52 24 Q60 8 68 24 Q74 14 78 28 L44 28 Z" fill="#3B82F6" stroke="#1E1B2E" strokeWidth="2.2" />
        {/* Arms */}
        <path d="M36 56 Q20 44 16 32" stroke="#1E1B2E" strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M84 56 Q98 46 104 34" stroke="#1E1B2E" strokeWidth="4" fill="none" strokeLinecap="round" />
        {/* Legs */}
        <path d="M48 76 L46 93" stroke="#1E1B2E" strokeWidth="4.5" strokeLinecap="round" />
        <path d="M72 76 L74 93" stroke="#1E1B2E" strokeWidth="4.5" strokeLinecap="round" />
        {/* Cube body */}
        <rect x="34" y="28" width="52" height="48" rx="14" fill="#FBCFE8" stroke="#1E1B2E" strokeWidth="3" />
        <ellipse cx="50" cy="48" rx="6.5" ry="10" fill="#FFFFFF" stroke="#1E1B2E" strokeWidth="2" />
        <ellipse cx="70" cy="48" rx="6.5" ry="10" fill="#FFFFFF" stroke="#1E1B2E" strokeWidth="2" />
        <circle cx="51" cy="49" r="3" fill="#1E1B2E" />
        <circle cx="69" cy="49" r="3" fill="#1E1B2E" />
        <circle cx="40" cy="58" r="4" fill="#FB7185" opacity="0.65" />
        <circle cx="80" cy="58" r="4" fill="#FB7185" opacity="0.65" />
        <path d="M50 61 Q60 70 70 61" stroke="#1E1B2E" strokeWidth="2.8" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  // Happy jumping mint pickle character
  return (
    <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
      {/* Hair/crown */}
      <path d="M48 22 L53 12 L60 20 L67 12 L72 22 Z" fill="#FBBF24" stroke="#1E1B2E" strokeWidth="2" />
      {/* Arms */}
      <path d="M44 50 Q26 42 20 26" stroke="#10B981" strokeWidth="5.5" fill="none" strokeLinecap="round" />
      <path d="M76 50 Q94 58 100 72" stroke="#10B981" strokeWidth="5.5" fill="none" strokeLinecap="round" />
      {/* Legs */}
      <path d="M53 78 L42 104" stroke="#1E1B2E" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M67 78 L78 102" stroke="#1E1B2E" strokeWidth="4.5" strokeLinecap="round" />
      <ellipse cx="38" cy="105" rx="9" ry="5" fill="#1D7BE8" stroke="#1E1B2E" strokeWidth="2" />
      <ellipse cx="82" cy="103" rx="9" ry="5" fill="#F5495C" stroke="#1E1B2E" strokeWidth="2" />
      {/* Body */}
      <rect x="44" y="22" width="32" height="58" rx="16" fill="#34D399" stroke="#1E1B2E" strokeWidth="3" />
      <ellipse cx="54" cy="44" rx="5" ry="8" fill="#FFFFFF" stroke="#1E1B2E" strokeWidth="2" />
      <ellipse cx="66" cy="44" rx="5" ry="8" fill="#FFFFFF" stroke="#1E1B2E" strokeWidth="2" />
      <circle cx="55" cy="45" r="2.5" fill="#1E1B2E" />
      <circle cx="65" cy="45" r="2.5" fill="#1E1B2E" />
      <path d="M52 58 Q60 66 68 58" stroke="#1E1B2E" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  );
};

/** Cute sticker illustrations shown inside revealed/cleared board tiles (matching screenshot 4) */
export const TileSticker: React.FC<{ index: number }> = ({ index }) => {
  const kind = index % 6;
  if (kind === 0) {
    // Purple balloon dog
    return (
      <svg viewBox="0 0 80 80" className="w-14 h-14 sm:w-16 sm:h-16" aria-hidden="true">
        <ellipse cx="22" cy="24" rx="7" ry="12" fill="#A855F7" stroke="#1E1B2E" strokeWidth="2.5" />
        <ellipse cx="32" cy="24" rx="7" ry="12" fill="#C084FC" stroke="#1E1B2E" strokeWidth="2.5" />
        <ellipse cx="20" cy="36" rx="12" ry="7" fill="#A855F7" stroke="#1E1B2E" strokeWidth="2.5" />
        <ellipse cx="44" cy="46" rx="15" ry="8" fill="#9333EA" stroke="#1E1B2E" strokeWidth="2.5" />
        <ellipse cx="32" cy="60" rx="6" ry="11" fill="#A855F7" stroke="#1E1B2E" strokeWidth="2.5" />
        <ellipse cx="56" cy="60" rx="6" ry="11" fill="#C084FC" stroke="#1E1B2E" strokeWidth="2.5" />
        <circle cx="62" cy="35" r="7" fill="#C084FC" stroke="#1E1B2E" strokeWidth="2.5" />
      </svg>
    );
  }
  if (kind === 1) {
    // Cute corgi face
    return (
      <svg viewBox="0 0 80 80" className="w-14 h-14 sm:w-16 sm:h-16" aria-hidden="true">
        <polygon points="18,34 24,10 38,26" fill="#F59E0B" stroke="#1E1B2E" strokeWidth="2.5" strokeLinejoin="round" />
        <polygon points="62,34 56,10 42,26" fill="#F59E0B" stroke="#1E1B2E" strokeWidth="2.5" strokeLinejoin="round" />
        <circle cx="40" cy="44" r="22" fill="#FBBF24" stroke="#1E1B2E" strokeWidth="2.5" />
        <ellipse cx="40" cy="52" rx="13" ry="11" fill="#FFFFFF" />
        <circle cx="31" cy="40" r="3.5" fill="#1E1B2E" />
        <circle cx="49" cy="40" r="3.5" fill="#1E1B2E" />
        <ellipse cx="40" cy="47" rx="4" ry="3" fill="#1E1B2E" />
        <path d="M35 53 Q40 59 45 53" stroke="#1E1B2E" strokeWidth="2.2" fill="#FB7185" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 2) {
    // Sunglasses cool cat/wolf
    return (
      <svg viewBox="0 0 80 80" className="w-14 h-14 sm:w-16 sm:h-16" aria-hidden="true">
        <polygon points="20,30 24,12 36,24" fill="#2DD4BF" stroke="#1E1B2E" strokeWidth="2.5" />
        <polygon points="60,30 56,12 44,24" fill="#2DD4BF" stroke="#1E1B2E" strokeWidth="2.5" />
        <circle cx="40" cy="44" r="22" fill="#FFFFFF" stroke="#1E1B2E" strokeWidth="2.5" />
        <path d="M22 28 Q40 16 58 28 Z" fill="#C026D3" stroke="#1E1B2E" strokeWidth="2.5" />
        <rect x="22" y="37" width="16" height="10" rx="4" fill="#1E1B2E" />
        <rect x="42" y="37" width="16" height="10" rx="4" fill="#1E1B2E" />
        <line x1="38" y1="42" x2="42" y2="42" stroke="#1E1B2E" strokeWidth="3" />
        <path d="M33 56 Q40 62 47 56" stroke="#1E1B2E" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 3) {
    // Smiling pink flamingo tube
    return (
      <svg viewBox="0 0 80 80" className="w-14 h-14 sm:w-16 sm:h-16" aria-hidden="true">
        <ellipse cx="40" cy="54" rx="26" ry="12" fill="#F472B6" stroke="#1E1B2E" strokeWidth="2.5" />
        <ellipse cx="40" cy="52" rx="12" ry="5" fill="#FBCFE8" stroke="#1E1B2E" strokeWidth="2" />
        <path d="M22 50 Q16 26 28 20 Q34 18 32 28 Q26 30 30 48" fill="#EC4899" stroke="#1E1B2E" strokeWidth="2.5" />
        <circle cx="48" cy="36" r="10" fill="#FFFFFF" stroke="#1E1B2E" strokeWidth="2.2" />
        <circle cx="45" cy="35" r="2.2" fill="#1E1B2E" />
        <circle cx="51" cy="35" r="2.2" fill="#1E1B2E" />
        <path d="M45 41 Q48 44 51 41" stroke="#1E1B2E" strokeWidth="1.8" fill="none" />
      </svg>
    );
  }
  if (kind === 4) {
    // Cheerful golden star sticker
    return (
      <svg viewBox="0 0 80 80" className="w-14 h-14 sm:w-16 sm:h-16" aria-hidden="true">
        <polygon
          points="40,8 49,28 71,30 54,45 59,67 40,56 21,67 26,45 9,30 31,28"
          fill="#FFC800"
          stroke="#1E1B2E"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <circle cx="33" cy="38" r="3" fill="#1E1B2E" />
        <circle cx="47" cy="38" r="3" fill="#1E1B2E" />
        <path d="M33 47 Q40 53 47 47" stroke="#1E1B2E" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  // Happy blue pup
  return (
    <svg viewBox="0 0 80 80" className="w-14 h-14 sm:w-16 sm:h-16" aria-hidden="true">
      <ellipse cx="22" cy="40" rx="8" ry="15" transform="rotate(-15 22 40)" fill="#3B82F6" stroke="#1E1B2E" strokeWidth="2.5" />
      <ellipse cx="58" cy="40" rx="8" ry="15" transform="rotate(15 58 40)" fill="#3B82F6" stroke="#1E1B2E" strokeWidth="2.5" />
      <circle cx="40" cy="42" r="20" fill="#60A5FA" stroke="#1E1B2E" strokeWidth="2.5" />
      <ellipse cx="33" cy="37" rx="4" ry="6" fill="#FFFFFF" stroke="#1E1B2E" strokeWidth="1.8" />
      <ellipse cx="47" cy="37" rx="4" ry="6" fill="#FFFFFF" stroke="#1E1B2E" strokeWidth="1.8" />
      <circle cx="34" cy="38" r="2" fill="#1E1B2E" />
      <circle cx="46" cy="38" r="2" fill="#1E1B2E" />
      <ellipse cx="40" cy="45" rx="4" ry="2.8" fill="#1E1B2E" />
      <path d="M36 51 Q40 58 44 51" fill="#FB7185" stroke="#1E1B2E" strokeWidth="1.8" />
    </svg>
  );
};
