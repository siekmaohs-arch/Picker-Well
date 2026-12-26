import React from 'react';
import { ToolId } from '../types/wheel';

interface ToolIconProps {
  toolId: ToolId;
  size?: number;
}

export const PickerWheelLogo: React.FC<{ size?: number }> = ({ size = 32 }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <circle cx="18" cy="18" r="17" fill="#FFFFFF" />
    {/* Top-left forest green */}
    <path d="M18 18 L18 2 A16 16 0 0 0 2 18 Z" fill="#959F36" />
    {/* Top-right warm gold */}
    <path d="M18 18 L34 18 A16 16 0 0 0 18 2 Z" fill="#F7B917" />
    {/* Bottom-right soft cream */}
    <path d="M18 18 L18 34 A16 16 0 0 0 34 18 Z" fill="#FCEB8C" />
    {/* Bottom-left deep forest */}
    <path d="M18 18 L2 18 A16 16 0 0 0 18 34 Z" fill="#245308" />
    {/* Center PW hub */}
    <circle cx="18" cy="18" r="6.2" fill="#1E201D" stroke="#FFFFFF" strokeWidth="1.2" />
    <text
      x="18"
      y="20"
      textAnchor="middle"
      fill="#FFFFFF"
      fontSize="5.4"
      fontWeight="700"
      fontFamily="Outfit, sans-serif"
    >
      PW
    </text>
  </svg>
);

export const ToolIcon: React.FC<ToolIconProps> = ({ toolId, size = 28 }) => {
  switch (toolId) {
    case 'picker':
      return <PickerWheelLogo size={size} />;

    case 'team':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="12.5" height="12.5" rx="1.5" fill="#245308" />
          <rect x="16.5" y="3" width="12.5" height="12.5" rx="1.5" fill="#F7B917" />
          <rect x="3" y="16.5" width="12.5" height="12.5" rx="1.5" fill="#959F36" />
          <rect x="16.5" y="16.5" width="12.5" height="12.5" rx="1.5" fill="#FCEB8C" />
          {[
            [9.2, 8],
            [22.7, 8],
            [9.2, 21.5],
            [22.7, 21.5],
          ].map(([cx, cy], idx) => (
            <g key={idx}>
              <circle cx={cx} cy={cy - 1} r="2" fill={idx === 0 ? '#FFFFFF' : '#245308'} />
              <path
                d={`M${cx - 3.2} ${cy + 4.2} C${cx - 3.2} ${cy + 2} ${cx + 3.2} ${cy + 2} ${cx + 3.2} ${cy + 4.2}`}
                fill={idx === 0 ? '#FFFFFF' : '#245308'}
              />
            </g>
          ))}
        </svg>
      );

    case 'yesno':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <rect x="2" y="5" width="17" height="11" rx="5.5" fill="#245308" />
          <path d="M7 15 L5 19 L11 16 Z" fill="#245308" />
          <text x="10.5" y="12.5" textAnchor="middle" fill="#FFFFFF" fontSize="6" fontWeight="700">
            YES
          </text>
          <rect x="13" y="15" width="17" height="11" rx="5.5" fill="#F7B917" />
          <path d="M24 25 L26 29 L20 26 Z" fill="#F7B917" />
          <text x="21.5" y="22.5" textAnchor="middle" fill="#FFFFFF" fontSize="6" fontWeight="700">
            NO
          </text>
        </svg>
      );

    case 'number':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <rect x="3" y="4" width="12" height="11" rx="1.5" fill="#245308" />
          <rect x="16.5" y="4" width="12" height="11" rx="1.5" fill="#959F36" />
          <rect x="3" y="17" width="12" height="11" rx="1.5" fill="#FCEB8C" stroke="#959F36" strokeWidth="0.8" />
          <rect x="16.5" y="17" width="12" height="11" rx="1.5" fill="#F7B917" />
          <text x="9" y="12" textAnchor="middle" fill="#FFFFFF" fontSize="7" fontWeight="700">1</text>
          <text x="22.5" y="12" textAnchor="middle" fill="#FFFFFF" fontSize="7" fontWeight="700">2</text>
          <text x="9" y="25" textAnchor="middle" fill="#245308" fontSize="7" fontWeight="700">3</text>
          <text x="22.5" y="25" textAnchor="middle" fill="#FFFFFF" fontSize="7" fontWeight="700">4</text>
        </svg>
      );

    case 'letter':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="14" fill="#245308" />
          <text x="16" y="13.5" textAnchor="middle" fill="#FCEB8C" fontSize="9.5" fontWeight="800">A</text>
          <text x="10.5" y="23.5" textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="700">B</text>
          <text x="21" y="23.5" textAnchor="middle" fill="#F7B917" fontSize="8.5" fontWeight="700">C</text>
        </svg>
      );

    case 'country':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="13.5" fill="#FFFFFF" stroke="#245308" strokeWidth="1.5" />
          <path d="M8 12 C11 8, 17 8, 19 12 C18 16, 13 18, 10 15 Z" fill="#959F36" />
          <path d="M19 15 C23 13, 27 16, 25 22 C21 24, 17 20, 19 15 Z" fill="#245308" />
          <path d="M8 20 C11 19, 13 23, 11 26 C8 25, 7 22, 8 20 Z" fill="#F7B917" />
        </svg>
      );

    case 'state':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="13.5" fill="#FFFFFF" stroke="#245308" strokeWidth="1.5" />
          <path
            d="M16 6 C11.8 6 8.5 9.3 8.5 13.5 C8.5 18.8 16 26.5 16 26.5 C16 26.5 23.5 18.8 23.5 13.5 C23.5 9.3 20.2 6 16 6 Z"
            fill="#245308"
          />
          <circle cx="16" cy="13.2" r="3.4" fill="#FFFFFF" />
        </svg>
      );

    case 'color':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="13.5" fill="#245308" />
          <path d="M11 14 L18 7 L24 13 L17 20 Z" fill="#FFFFFF" />
          <path d="M10 18 C8 20 8 23 10.5 23 C12.5 23 12.5 20 10 18 Z" fill="#F7B917" />
        </svg>
      );

    case 'image':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="13.5" fill="#FFFFFF" stroke="#245308" strokeWidth="1.5" />
          <circle cx="11.5" cy="12" r="2.3" fill="#F7B917" />
          <path d="M5.5 23 L12.5 14.5 L17.5 20 L21 16 L26.5 23 Z" fill="#245308" />
        </svg>
      );

    case 'date':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="13.5" fill="#FFFFFF" stroke="#959F36" strokeWidth="1.5" />
          <rect x="8" y="9" width="16" height="15" rx="2" fill="#FFFFFF" stroke="#245308" strokeWidth="1.5" />
          <rect x="8" y="9" width="16" height="4.5" rx="1" fill="#245308" />
          <rect x="11" y="16" width="2.5" height="2" fill="#F7B917" />
          <rect x="15" y="16" width="2.5" height="2" fill="#959F36" />
          <rect x="19" y="16" width="2.5" height="2" fill="#959F36" />
          <rect x="11" y="20" width="2.5" height="2" fill="#959F36" />
          <rect x="15" y="20" width="2.5" height="2" fill="#245308" />
        </svg>
      );

    case 'instagram':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="13.5" fill="#FFFFFF" stroke="#959F36" strokeWidth="1.5" />
          <rect x="9" y="9" width="14" height="12" rx="3" fill="#F7B917" stroke="#245308" strokeWidth="1.4" />
          <path d="M13 21 L11 24.5 L16 21 Z" fill="#F7B917" />
          <circle cx="16" cy="15" r="3" fill="none" stroke="#FFFFFF" strokeWidth="1.6" />
        </svg>
      );

    case 'mlb':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="13.5" fill="#959F36" stroke="#245308" strokeWidth="1.5" />
          <circle cx="16" cy="16" r="9.5" fill="#FCEB8C" />
          <path d="M11 8.5 C14 13, 14 19, 11 23.5" stroke="#245308" strokeWidth="1.5" strokeDasharray="2 1.5" />
          <path d="M21 8.5 C18 13, 18 19, 21 23.5" stroke="#245308" strokeWidth="1.5" strokeDasharray="2 1.5" />
        </svg>
      );

    case 'nba':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="13.5" fill="#F7B917" />
          <circle cx="16" cy="16" r="10.5" fill="#245308" />
          <path d="M6 16 H26 M16 5.5 V26.5" stroke="#F7B917" strokeWidth="1.4" />
          <path d="M9.5 8.5 C14 13, 14 19, 9.5 23.5" stroke="#F7B917" strokeWidth="1.4" fill="none" />
          <path d="M22.5 8.5 C18 13, 18 19, 22.5 23.5" stroke="#F7B917" strokeWidth="1.4" fill="none" />
        </svg>
      );

    case 'nfl':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="13.5" fill="#245308" />
          <ellipse cx="16" cy="16" rx="10" ry="6.2" transform="rotate(-35 16 16)" fill="#FFFFFF" />
          <path d="M12.5 18.5 L19.5 13.5" stroke="#245308" strokeWidth="1.6" />
          <path d="M14 15.5 L15.5 17.5 M16 14 L17.5 16 M18 12.5 L19.5 14.5" stroke="#245308" strokeWidth="1.4" />
        </svg>
      );

    case 'flag':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <rect x="4" y="6" width="24" height="20" rx="2" fill="#FFFFFF" stroke="#245308" strokeWidth="1.5" />
          <circle cx="16" cy="16" r="7" fill="#959F36" opacity="0.35" />
          <rect x="7" y="12" width="18" height="8" rx="1" fill="#245308" />
          <text x="16" y="18.2" textAnchor="middle" fill="#FFFFFF" fontSize="6.5" fontWeight="800">
            QUIZ
          </text>
        </svg>
      );

    case 'truth':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="13.5" fill="#245308" />
          <path d="M16 16 L16 4 A12 12 0 0 1 28 16 Z" fill="#F7B917" />
          <path d="M16 16 L28 16 A12 12 0 0 1 16 28 Z" fill="#959F36" />
          <circle cx="16" cy="16" r="6" fill="#FFFFFF" />
          <text x="12.5" y="18.2" textAnchor="middle" fill="#245308" fontSize="7" fontWeight="800">?</text>
          <text x="22" y="14" textAnchor="middle" fill="#245308" fontSize="6.5" fontWeight="800">!</text>
        </svg>
      );

    case 'animal':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="13.5" fill="#959F36" stroke="#245308" strokeWidth="1.5" />
          <ellipse cx="16" cy="17.5" rx="7" ry="5.5" fill="#FFFFFF" />
          <circle cx="12" cy="12" r="2.6" fill="#FFFFFF" />
          <circle cx="20" cy="12" r="2.6" fill="#FFFFFF" />
          <circle cx="13.8" cy="16.5" r="1.1" fill="#245308" />
          <circle cx="18.2" cy="16.5" r="1.1" fill="#245308" />
          <ellipse cx="16" cy="19.5" rx="2" ry="1.3" fill="#245308" />
        </svg>
      );

    case 'fishing':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="13.5" fill="#176B87" stroke="#245308" strokeWidth="1.5" />
          {/* Gentle water ripple */}
          <path d="M5.5 11.5 C8.5 9.8, 12.5 13.2, 16 11.5 C19.5 9.8, 23.5 13.2, 26.5 11.5" stroke="#B8E0EC" strokeWidth="1.3" strokeLinecap="round" fill="none" />
          {/* Fishing line & hook */}
          <path d="M20 4.5 V13.5 C20 15.2, 18.8 16.2, 17.5 15.6" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" fill="none" />
          {/* Golden fish body */}
          <ellipse cx="15" cy="19.5" rx="6.2" ry="3.8" fill="#F7B917" />
          <path d="M9.4 19.5 L5.6 16.2 V22.8 Z" fill="#F7B917" />
          <path d="M13.5 15.9 C14.5 13.8, 17.2 13.8, 17.8 16" fill="#FCEB8C" />
          <circle cx="18.2" cy="18.8" r="1.1" fill="#1E231B" />
          <circle cx="18.5" cy="18.5" r="0.35" fill="#FFFFFF" />
        </svg>
      );

    case 'reading':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="13.5" fill="#FFFFFF" stroke="#245308" strokeWidth="1.5" />
          {/* Open book pages */}
          <path d="M7 10.5 C10 9.5, 13.5 10, 16 11.8 L16 23 C13.5 21.4, 10 21, 7 22 Z" fill="#F8FAF6" stroke="#245308" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M25 10.5 C22 9.5, 18.5 10, 16 11.8 L16 23 C18.5 21.4, 22 21, 25 22 Z" fill="#F8FAF6" stroke="#245308" strokeWidth="1.2" strokeLinejoin="round" />
          {/* Color-coded reading lines */}
          <line x1="9" y1="13.8" x2="14" y2="14.2" stroke="#DC2626" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="9" y1="17" x2="14" y2="17.4" stroke="#2563EB" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="18" y1="14.2" x2="23" y2="13.8" stroke="#16A34A" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="18" y1="17.4" x2="23" y2="17" stroke="#D97706" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    case 'timer':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <rect x="13" y="3" width="6" height="2.4" rx="1" fill="#245308" />
          <line x1="16" y1="5.4" x2="16" y2="7.2" stroke="#245308" strokeWidth="2" />
          <path d="M23.5 7.5 L26 10" stroke="#F7B917" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="16" cy="18" r="11" fill="#FFFFFF" stroke="#245308" strokeWidth="2" />
          <circle cx="16" cy="18" r="8.2" fill="#F7FAF4" />
          <path d="M16 18 L16 11.8" stroke="#245308" strokeWidth="2" strokeLinecap="round" />
          <path d="M16 18 L21.2 19.6" stroke="#DC2626" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="16" cy="18" r="1.5" fill="#181C16" />
        </svg>
      );

    case 'menti':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="13.5" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="1.5" />
          <rect x="7.5" y="15.5" width="4.5" height="8" rx="1" fill="#2563EB" />
          <rect x="13.75" y="8.5" width="4.5" height="15" rx="1" fill="#245308" />
          <rect x="20" y="12.5" width="4.5" height="11" rx="1" fill="#F7B917" />
        </svg>
      );

    case 'kahoot':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="13.5" fill="#46178F" />
          <rect x="6.5" y="6.5" width="8.5" height="8.5" rx="1.6" fill="#E21B3C" />
          <polygon points="10.75,8.6 13.1,12.8 8.4,12.8" fill="#FFFFFF" />
          <rect x="17" y="6.5" width="8.5" height="8.5" rx="1.6" fill="#1368CE" />
          <polygon points="21.25,8.4 23.4,10.75 21.25,13.1 19.1,10.75" fill="#FFFFFF" />
          <rect x="6.5" y="17" width="8.5" height="8.5" rx="1.6" fill="#D89E00" />
          <circle cx="10.75" cy="21.25" r="2.2" fill="#FFFFFF" />
          <rect x="17" y="17" width="8.5" height="8.5" rx="1.6" fill="#26890C" />
          <rect x="19.1" y="19.1" width="4.3" height="4.3" rx="0.5" fill="#FFFFFF" />
        </svg>
      );

    case 'forms':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <rect x="5" y="3" width="22" height="26" rx="4" fill="#673AB7" />
          <rect x="5" y="3" width="22" height="5.5" rx="2" fill="#1F6E0A" />
          <circle cx="10.5" cy="14" r="1.6" fill="#FFFFFF" />
          <rect x="14" y="12.8" width="8.5" height="2.4" rx="1.2" fill="#FFFFFF" />
          <circle cx="10.5" cy="19" r="1.6" fill="#FFFFFF" />
          <rect x="14" y="17.8" width="8.5" height="2.4" rx="1.2" fill="#FFFFFF" />
          <circle cx="10.5" cy="24" r="1.6" fill="#FFFFFF" />
          <rect x="14" y="22.8" width="6.5" height="2.4" rx="1.2" fill="#FFFFFF" />
        </svg>
      );
  }
};
