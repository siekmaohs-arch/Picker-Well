import React from 'react';
import { FormBannerId } from '../../data/formPresets';

interface FormBannerSvgProps {
  bannerId: FormBannerId;
  accent: string;
}

export const FormBannerSvg: React.FC<FormBannerSvgProps> = ({ bannerId, accent }) => {
  if (bannerId === 'minimal') {
    return null;
  }

  if (bannerId === 'mountain') {
    // Matches the attached Exit Ticket hikers & mountain peaks illustration
    return (
      <div className="w-full overflow-hidden rounded-lg border border-[#D8E2D4] bg-[#B4E8CB]">
        <svg
          viewBox="0 0 800 180"
          className="block w-full h-[135px] sm:h-[168px]"
          preserveAspectRatio="xMidYMid slice"
          role="img"
          aria-label="Mountain hiking trail banner"
        >
          {/* Soft mint sky */}
          <rect width="800" height="180" fill="#B6E6CB" />
          {/* Gentle stylized clouds */}
          <g fill="#DCF5E6" opacity="0.9">
            <path d="M58 58h48a10 10 0 0 0 0-20h-4a13 13 0 0 0-24-4 11 11 0 0 0-20 8 9 9 0 0 0 0 16Z" />
            <path d="M625 46h54a9 9 0 0 0 0-18h-6a12 12 0 0 0-22-4 10 10 0 0 0-18 6 8 8 0 0 0-8 16Z" />
            <path d="M180 38h36a7 7 0 0 0 0-14h-4a9 9 0 0 0-18-3 8 8 0 0 0-14 17Z" />
            <path d="M510 74h34a7 7 0 0 0 0-14h-5a9 9 0 0 0-16-2 7 7 0 0 0-13 16Z" />
          </g>

          {/* Back snow-capped mountain peaks */}
          <polygon points="0,165 88,52 186,165" fill="#F2F7F4" />
          <polygon points="88,52 132,165 186,165" fill="#E1EDE6" />
          <path d="M60,88 q10,7 18,0 q10,7 18,0 q8,7 16,0" stroke="#9ED3B6" strokeWidth="2.4" fill="none" strokeLinecap="round" />

          <polygon points="155,168 258,42 365,168" fill="#F6FAF7" />
          <polygon points="258,42 308,168 365,168" fill="#DCE9E2" />
          <path d="M226,82 q12,8 22,0 q10,8 22,0 q10,8 18,0" stroke="#A6D9BD" strokeWidth="2.4" fill="none" strokeLinecap="round" />

          <polygon points="445,168 552,44 656,168" fill="#F6FAF7" />
          <polygon points="552,44 602,168 656,168" fill="#DDEAE3" />
          <path d="M518,84 q11,8 22,0 q11,8 20,0 q10,8 18,0" stroke="#A6D9BD" strokeWidth="2.4" fill="none" strokeLinecap="round" />

          <polygon points="615,168 712,48 800,152 800,168" fill="#F2F7F4" />
          <polygon points="712,48 762,168 800,168 800,152" fill="#DCE8E1" />
          <path d="M680,88 q11,7 22,0 q11,7 20,0 q9,7 18,0" stroke="#9ED3B6" strokeWidth="2.4" fill="none" strokeLinecap="round" />

          {/* Back evergreen pine row */}
          <g fill="#258017">
            {[
              16, 48, 82, 118, 152, 188, 224, 260, 296, 504, 540, 576, 612, 648, 684, 720, 756, 788,
            ].map((x, idx) => {
              const h = 42 + (idx % 3) * 10;
              return (
                <polygon
                  key={`bg-tree-${x}`}
                  points={`${x},${165 - h} ${x - 24},178 ${x + 24},178`}
                />
              );
            })}
          </g>

          {/* Foreground brighter pine forest */}
          <g fill="#42A61E">
            {[
              0, 34, 68, 102, 136, 170, 206, 240, 276, 312, 488, 524, 560, 594, 630, 664, 700, 734, 770, 800,
            ].map((x, idx) => {
              const h = 30 + (idx % 4) * 6;
              return (
                <polygon
                  key={`fg-tree-${x}`}
                  points={`${x},${175 - h} ${x - 20},184 ${x + 20},184`}
                />
              );
            })}
          </g>
          <rect x="0" y="164" width="800" height="20" fill="#5CB82E" />

          {/* Center signpost wooden pole */}
          <rect x="389" y="12" width="22" height="168" fill="#5C3A21" />
          <rect x="389" y="12" width="7" height="168" fill="#462B17" />

          {/* Dark green trail signboard */}
          <rect
            x="312"
            y="26"
            width="176"
            height="118"
            rx="14"
            fill="#1D4A1F"
            stroke="#133214"
            strokeWidth="4"
          />
          <rect
            x="320"
            y="34"
            width="160"
            height="102"
            rx="9"
            fill="none"
            stroke="#2E6B31"
            strokeWidth="2"
            opacity="0.7"
          />

          {/* Left hiker silhouette */}
          <g fill="#F4FBF5">
            <circle cx="372" cy="57" r="7.5" />
            {/* Backpack */}
            <rect x="351" y="69" width="10" height="20" rx="3" transform="rotate(-12 356 79)" />
            {/* Torso */}
            <path d="M363 69 L378 69 L374 96 L360 95 Z" />
            {/* Legs */}
            <path d="M362 94 L353 122 L360 124 L368 98 Z" />
            <path d="M372 95 L380 122 L373 124 L366 99 Z" />
            {/* Arm & hiking pole */}
            <path d="M376 74 L388 86" stroke="#F4FBF5" strokeWidth="5" strokeLinecap="round" />
            <line x1="388" y1="82" x2="393" y2="124" stroke="#F4FBF5" strokeWidth="3.2" strokeLinecap="round" />
          </g>

          {/* Right hiker silhouette */}
          <g fill="#F4FBF5">
            <circle cx="426" cy="57" r="7.5" />
            {/* Backpack */}
            <rect x="405" y="69" width="10" height="20" rx="3" transform="rotate(-10 410 79)" />
            {/* Torso */}
            <path d="M417 69 L432 69 L429 96 L414 95 Z" />
            {/* Legs */}
            <path d="M417 94 L408 122 L415 124 L423 98 Z" />
            <path d="M426 95 L435 122 L428 124 L420 99 Z" />
            {/* Arm & hiking pole */}
            <path d="M430 74 L443 86" stroke="#F4FBF5" strokeWidth="5" strokeLinecap="round" />
            <line x1="443" y1="82" x2="447" y2="124" stroke="#F4FBF5" strokeWidth="3.2" strokeLinecap="round" />
          </g>
        </svg>
      </div>
    );
  }

  if (bannerId === 'classroom') {
    return (
      <div className="w-full overflow-hidden rounded-lg border border-[#DCD6EA] bg-[#EDE7F6]">
        <svg
          viewBox="0 0 800 165"
          className="block w-full h-[126px] sm:h-[154px]"
          preserveAspectRatio="xMidYMid slice"
          role="img"
          aria-label="Classroom stationery banner"
        >
          <rect width="800" height="165" fill="#EDE7F6" />
          <circle cx="135" cy="145" r="95" fill="#D9CCF0" opacity="0.65" />
          <circle cx="685" cy="25" r="110" fill="#D9CCF0" opacity="0.65" />
          {/* Open notebook */}
          <rect x="260" y="34" width="280" height="106" rx="8" fill="#FFFFFF" stroke="#B39DDB" strokeWidth="2.5" />
          <line x1="400" y1="34" x2="400" y2="140" stroke="#D1C4E9" strokeWidth="2" />
          {[56, 74, 92, 110].map((y) => (
            <g key={y}>
              <line x1="286" y1={y} x2="378" y2={y} stroke="#E1D8F3" strokeWidth="4" strokeLinecap="round" />
              <line x1="422" y1={y} x2="514" y2={y} stroke="#E1D8F3" strokeWidth="4" strokeLinecap="round" />
            </g>
          ))}
          {/* Pencil */}
          <g transform="translate(565,52) rotate(32)">
            <rect x="0" y="0" width="90" height="14" rx="2" fill="#F59E0B" />
            <rect x="0" y="0" width="14" height="14" rx="2" fill="#EC4899" />
            <polygon points="90,0 108,7 90,14" fill="#FDE68A" />
            <polygon points="102,4.5 108,7 102,9.5" fill="#1E293B" />
          </g>
          {/* Checkmark emblem */}
          <circle cx="205" cy="88" r="28" fill={accent} />
          <path d="M192 89 L201 98 L219 79" fill="none" stroke="#FFFFFF" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    );
  }

  return (
    <div className="w-full overflow-hidden rounded-lg border border-[#C9DCEB] bg-[#DCEEFB]">
      <svg
        viewBox="0 0 800 160"
        className="block w-full h-[120px] sm:h-[148px]"
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="Calm wave banner"
      >
        <rect width="800" height="160" fill="#DCEEFB" />
        <circle cx="640" cy="48" r="32" fill="#FEF3C7" />
        <path d="M0,104 C180,62 320,136 500,96 C640,66 720,90 800,76 L800,160 L0,160 Z" fill="#93C5FD" opacity="0.65" />
        <path d="M0,122 C160,96 340,152 520,114 C650,86 730,118 800,108 L800,160 L0,160 Z" fill={accent} opacity="0.28" />
        <path d="M0,136 C210,112 360,156 580,126 C690,112 750,134 800,126 L800,160 L0,160 Z" fill={accent} opacity="0.52" />
      </svg>
    </div>
  );
};
