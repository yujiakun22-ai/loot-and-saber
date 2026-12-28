import React, { useId } from 'react';

/* ============================================================================
 * Scheme M3 × Ten-Color Ciying (暗黑铸金 · 十彩刺影龙纹) Shared Chrome & SVG Icon Kit
 * Pure CSS + lightweight SVG, React.memo optimized for locked 60-120FPS gameplay.
 * ============================================================================ */

export type GildedIconName =
  | 'sword'
  | 'auto_attack'
  | 'auto_skill'
  | 'bag'
  | 'town'
  | 'refresh'
  | 'portal'
  | 'blacksmith'
  | 'blindbox'
  | 'altar'
  | 'dragon'
  | 'sound_on'
  | 'sound_off'
  | 'settings'
  | 'crown'
  | 'shield'
  | 'coin'
  | 'dust'
  | 'shard'
  | 'dps'
  | 'dodge'
  | 'flame_slash'
  | 'awakening'
  | 'treasure'
  | 'star'
  | 'check'
  | 'close'
  | 'save'
  | 'export'
  | 'import'
  | 'warning'
  | 'sparkles';

export interface GildedIconProps {
  name: GildedIconName;
  className?: string;
  glow?: boolean;
}

/**
 * Hand-crafted metallic gold / forged-iron / prismatic gemstone SVG Legend of Mir icon set.
 */
export const GildedIcon: React.FC<GildedIconProps> = React.memo(
  ({ name, className = 'h-4 w-4', glow = false }) => {
    const uid = useId().replace(/:/g, '');
    const goldId = `gf-${uid}`;
    const emberId = `ge-${uid}`;
    const cyanId = `gc-${uid}`;
    const prismId = `gp-${uid}`;
    const glowId = `gg-${uid}`;

    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`inline-block shrink-0 ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={goldId} x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fff4c7" />
            <stop offset="45%" stopColor="#e4af4e" />
            <stop offset="100%" stopColor="#85561a" />
          </linearGradient>
          <linearGradient id={emberId} x1="4" y1="2" x2="20" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="45%" stopColor="#f97316" />
            <stop offset="100%" stopColor="#be123c" />
          </linearGradient>
          <linearGradient id={cyanId} x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#e0f9ff" />
            <stop offset="50%" stopColor="#00e5ff" />
            <stop offset="100%" stopColor="#0369a1" />
          </linearGradient>
          <linearGradient id={prismId} x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffe066" />
            <stop offset="28%" stopColor="#ff2e93" />
            <stop offset="58%" stopColor="#00f0ff" />
            <stop offset="82%" stopColor="#10f59a" />
            <stop offset="100%" stopColor="#a855f7" />
          </linearGradient>
          {glow && (
            <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fde68a" stopOpacity="0.48" />
              <stop offset="60%" stopColor="#f59e0b" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
            </radialGradient>
          )}
        </defs>
        {glow && <circle cx="12" cy="12" r="11" fill={`url(#${glowId})`} />}

        {name === 'sword' && (
          <>
            <path
              d="M20.5 3.5L15.2 5.2L8.4 12L12 15.6L18.8 8.8L20.5 3.5Z"
              fill={`url(#${goldId})`}
              stroke="#2a1b10"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path d="M18.6 5.4L10.6 13.4" stroke="#fff9e2" strokeWidth="1.2" strokeLinecap="round" />
            <path
              d="M6.8 11.4L12.6 17.2"
              stroke={`url(#${goldId})`}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path d="M9.4 14.6L5 19" stroke="#9c6f2f" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="4.5" cy="19.5" r="1.7" fill={`url(#${goldId})`} stroke="#2a1b10" strokeWidth="0.9" />
            <circle cx="9.7" cy="14.3" r="1.2" fill="#ff2e63" />
          </>
        )}

        {name === 'auto_attack' && (
          <>
            <path
              d="M19.8 3.6L16.2 4.8L6.5 14.5L9.5 17.5L19.2 7.8L19.8 3.6Z"
              fill={`url(#${goldId})`}
              stroke="#22160d"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <path
              d="M4.2 3.6L7.8 4.8L17.5 14.5L14.5 17.5L4.8 7.8L4.2 3.6Z"
              fill={`url(#${goldId})`}
              stroke="#22160d"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <path d="M6 14L10 18M18 14L14 18" stroke="#f7de9a" strokeWidth="2.1" strokeLinecap="round" />
            <path d="M7.6 16.4L4.5 19.5M16.4 16.4L19.5 19.5" stroke="#8a5d22" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="12" cy="11.5" r="1.5" fill="#ff2e93" stroke="#fff1bf" strokeWidth="0.7" />
          </>
        )}

        {name === 'auto_skill' && (
          <>
            <path
              d="M12 2.5L21 12L12 21.5L3 12L12 2.5Z"
              stroke={`url(#${goldId})`}
              strokeWidth="1.6"
              fill="rgba(214,169,84,0.14)"
            />
            <circle cx="12" cy="12" r="5" stroke={`url(#${goldId})`} strokeWidth="1.3" />
            <path
              d="M13 6.8L9.2 12.6H12.2L11 17.2L14.8 11.4H11.8L13 6.8Z"
              fill={`url(#${emberId})`}
              stroke="#fffbeb"
              strokeWidth="0.6"
              strokeLinejoin="round"
            />
          </>
        )}

        {name === 'bag' && (
          <>
            <path
              d="M8.5 7V5.8C8.5 4.2 10 3 12 3C14 3 15.5 4.2 15.5 5.8V7"
              stroke={`url(#${goldId})`}
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <path
              d="M5.2 8.8C5.2 7.5 6.3 6.6 7.6 6.6H16.4C17.7 6.6 18.8 7.5 18.8 8.8L19.6 18.2C19.8 19.8 18.5 21 17 21H7C5.5 21 4.2 19.8 4.4 18.2L5.2 8.8Z"
              fill="#5d3b20"
              stroke={`url(#${goldId})`}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M5.4 10.6C7.6 12.4 16.4 12.4 18.6 10.6"
              stroke={`url(#${goldId})`}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <rect x="10.2" y="10.2" width="3.6" height="4.2" rx="0.9" fill={`url(#${goldId})`} stroke="#24150a" strokeWidth="0.9" />
            <circle cx="12" cy="12.3" r="0.8" fill="#ff2e63" />
          </>
        )}

        {name === 'town' && (
          <>
            <path
              d="M4 20.5H20M5.5 20.5V8.5L7.5 5H10V7.5H14V5H16.5L18.5 8.5V20.5"
              fill="#2f2116"
              stroke={`url(#${goldId})`}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M9 20.5V14.2C9 12.4 10.3 11 12 11C13.7 11 15 12.4 15 14.2V20.5"
              fill={`url(#${emberId})`}
              stroke={`url(#${goldId})`}
              strokeWidth="1.3"
            />
            <path d="M12 11V20.5M9.5 15.5H14.5" stroke="#2a160c" strokeWidth="1" opacity="0.7" />
            <path d="M12 2.8L13.4 4.8L12 6.5L10.6 4.8L12 2.8Z" fill="#f7de9a" />
          </>
        )}

        {name === 'refresh' && (
          <>
            <path
              d="M19.2 11A7.3 7.3 0 1 1 16.7 5.7"
              stroke={`url(#${goldId})`}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <path
              d="M16.8 2.8L18.6 7.4L13.8 6.8L16.8 2.8Z"
              fill={`url(#${goldId})`}
              stroke="#24160c"
              strokeWidth="0.7"
              strokeLinejoin="round"
            />
            <circle cx="12" cy="12" r="2" fill={`url(#${emberId})`} />
          </>
        )}

        {name === 'portal' && (
          <>
            <ellipse cx="12" cy="12.5" rx="6.8" ry="8.8" fill="rgba(0,229,255,0.16)" stroke={`url(#${goldId})`} strokeWidth="1.8" />
            <ellipse cx="12" cy="12.5" rx="4.2" ry="6" fill={`url(#${cyanId})`} opacity="0.88" />
            <path d="M12 6.8C13.8 9.2 13.8 15.8 12 18.2C10.2 15.8 10.2 9.2 12 6.8Z" fill="#f0f9ff" />
            <path d="M7.2 4.6L9.2 6.2M16.8 4.6L14.8 6.2M6 20.8H18" stroke={`url(#${goldId})`} strokeWidth="1.6" strokeLinecap="round" />
          </>
        )}

        {name === 'blacksmith' && (
          <>
            <path
              d="M4 13.5H17.5L21 11.2H16.8V9.8H7.2V11.2H3.5L4 13.5Z"
              fill={`url(#${goldId})`}
              stroke="#24160c"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
            <path
              d="M7.5 13.5L6.2 19.5H17.8L16.2 13.5H7.5Z"
              fill="#4a3728"
              stroke={`url(#${goldId})`}
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <path d="M12 3.2L13.4 6.2L16.2 5.4L13.8 7.8L12 9.2L10.2 7.8L7.8 5.4L10.6 6.2L12 3.2Z" fill={`url(#${emberId})`} />
          </>
        )}

        {name === 'blindbox' && (
          <>
            <path
              d="M4 10H20V19C20 20.1 19.1 21 18 21H6C4.9 21 4 20.1 4 19V10Z"
              fill="#4d2038"
              stroke={`url(#${goldId})`}
              strokeWidth="1.5"
            />
            <path
              d="M3.2 7.5C3.2 6.4 4.1 5.5 5.2 5.5H18.8C19.9 5.5 20.8 6.4 20.8 7.5V10H3.2V7.5Z"
              fill="#722952"
              stroke={`url(#${goldId})`}
              strokeWidth="1.5"
            />
            <path d="M12 5.5V21" stroke={`url(#${goldId})`} strokeWidth="2.2" />
            <path d="M9 5.5C7.6 3.5 9.8 2.2 12 4.5C14.2 2.2 16.4 3.5 15 5.5" stroke="#f7de9a" strokeWidth="1.5" strokeLinecap="round" />
            <rect x="10.2" y="10.2" width="3.6" height="3.6" rx="0.8" fill={`url(#${prismId})`} stroke="#fff1bf" strokeWidth="0.8" />
          </>
        )}

        {name === 'altar' && (
          <>
            <path d="M12 2.4L16.2 8.2L12 13.6L7.8 8.2L12 2.4Z" fill={`url(#${prismId})`} stroke="#fff1bf" strokeWidth="1.1" />
            <path d="M12 4.6L14 8.2L12 11.4L10 8.2L12 4.6Z" fill="#fffbeb" opacity="0.78" />
            <path d="M6.5 16.2H17.5L19.5 20.5H4.5L6.5 16.2Z" fill="#3a2417" stroke={`url(#${goldId})`} strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M4.2 12.2L6.2 14M19.8 12.2L17.8 14" stroke="#00f0ff" strokeWidth="1.3" strokeLinecap="round" />
          </>
        )}

        {name === 'dragon' && (
          <>
            <path
              d="M5.5 17.5C5.2 13 7.4 8.8 11.5 6.8L9.6 3.2L13.8 5.6L17.6 3.4L16.4 7.4C18.8 8.8 20 11.2 20 13.6L16.5 15L18.4 17.2L13.5 19.6L9.4 18.8L7.2 20.6L5.5 17.5Z"
              fill={`url(#${goldId})`}
              stroke="#2a160c"
              strokeWidth="1.15"
              strokeLinejoin="round"
            />
            <path d="M13.2 10.6L16.4 10L15 12.2L13.2 10.6Z" fill="#dc2626" />
            <circle cx="14.7" cy="10.9" r="0.6" fill="#fef08a" />
            <path d="M8.5 14.5C10.5 13.6 12.8 14.2 14.5 15.8" stroke="#5b3412" strokeWidth="1.1" strokeLinecap="round" />
          </>
        )}

        {name === 'sound_on' && (
          <>
            <path
              d="M4.2 9.4H7.8L12.8 5.2V18.8L7.8 14.6H4.2V9.4Z"
              fill={`url(#${goldId})`}
              stroke="#26180d"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path d="M15.8 8.6C17.2 10 17.2 14 15.8 15.4" stroke={`url(#${goldId})`} strokeWidth="1.8" strokeLinecap="round" />
            <path d="M18.4 6.2C21 8.8 21 15.2 18.4 17.8" stroke="#f7de9a" strokeWidth="1.6" strokeLinecap="round" opacity="0.85" />
          </>
        )}

        {name === 'sound_off' && (
          <>
            <path
              d="M4.2 9.4H7.8L12.8 5.2V18.8L7.8 14.6H4.2V9.4Z"
              fill="#7b5e42"
              stroke="#26180d"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path d="M15.6 9.2L20.4 14.8M20.4 9.2L15.6 14.8" stroke="#f87171" strokeWidth="2.1" strokeLinecap="round" />
          </>
        )}

        {name === 'settings' && (
          <>
            <path
              d="M10.4 3.2H13.6L14.2 5.7C15 6 15.7 6.4 16.3 6.9L18.7 6L20.3 8.8L18.4 10.6C18.5 11.1 18.6 11.5 18.6 12C18.6 12.5 18.5 12.9 18.4 13.4L20.3 15.2L18.7 18L16.3 17.1C15.7 17.6 15 18 14.2 18.3L13.6 20.8H10.4L9.8 18.3C9 18 8.3 17.6 7.7 17.1L5.3 18L3.7 15.2L5.6 13.4C5.5 12.9 5.4 12.5 5.4 12C5.4 11.5 5.5 11.1 5.6 10.6L3.7 8.8L5.3 6L7.7 6.9C8.3 6.4 9 6 9.8 5.7L10.4 3.2Z"
              fill={`url(#${goldId})`}
              stroke="#24160c"
              strokeWidth="1.15"
              strokeLinejoin="round"
            />
            <circle cx="12" cy="12" r="3" fill="#17110d" stroke="#f7de9a" strokeWidth="1.1" />
          </>
        )}

        {name === 'crown' && (
          <>
            <path
              d="M3.2 17.5L5 8.2L9.4 12L12 5.2L14.6 12L19 8.2L20.8 17.5H3.2Z"
              fill={`url(#${goldId})`}
              stroke="#26160b"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <rect x="4" y="17.5" width="16" height="2.6" rx="1" fill="#8c5e24" stroke="#f7de9a" strokeWidth="0.9" />
            <circle cx="12" cy="14.2" r="1.4" fill="#ff2e63" stroke="#fef08a" strokeWidth="0.6" />
            <circle cx="7.4" cy="15" r="0.9" fill="#00f0ff" />
            <circle cx="16.6" cy="15" r="0.9" fill="#10f59a" />
          </>
        )}

        {name === 'shield' && (
          <>
            <path
              d="M12 2.8L19.6 5.8V12.2C19.6 16.8 16.4 20 12 21.6C7.6 20 4.4 16.8 4.4 12.2V5.8L12 2.8Z"
              fill={`url(#${cyanId})`}
              stroke={`url(#${goldId})`}
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
            <path d="M12 5.5V18.8M7.5 10.6H16.5" stroke="#e0f2fe" strokeWidth="1.2" opacity="0.85" />
          </>
        )}

        {name === 'coin' && (
          <>
            {/* Classic Legend of Mir Golden Ingot (元宝) */}
            <path
              d="M3.2 12.2C3.2 16.8 6.8 19.5 12 19.5C17.2 19.5 20.8 16.8 20.8 12.2L18.2 9.4C16.8 11.4 14.6 12.4 12 12.4C9.4 12.4 7.2 11.4 5.8 9.4L3.2 12.2Z"
              fill={`url(#${goldId})`}
              stroke="#452b0e"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />
            <ellipse
              cx="12"
              cy="9.8"
              rx="4.4"
              ry="2.6"
              fill="#fff3bf"
              stroke="#8c5b19"
              strokeWidth="1.1"
            />
            <path
              d="M6.4 14.6C8.6 16.2 15.4 16.2 17.6 14.6"
              stroke="#fff8db"
              strokeWidth="1"
              strokeLinecap="round"
              opacity="0.75"
            />
          </>
        )}

        {name === 'dust' && (
          <>
            {/* Black-Iron Essence Crystal (黑铁精粹) */}
            <polygon
              points="12,2.6 18.6,9.2 15.8,20.4 8.2,20.4 5.4,9.2"
              fill="#8b5cf6"
              stroke="#e9d5ff"
              strokeWidth="1.15"
              strokeLinejoin="round"
            />
            <polygon points="12,2.6 15.4,10.2 12,19.2 8.6,10.2" fill="#ddd6fe" opacity="0.7" />
            <path d="M5.6 9.4H18.4" stroke="#3b0764" strokeWidth="1" opacity="0.75" />
          </>
        )}

        {name === 'shard' && (
          <>
            {/* Ten-Color Divine Stone (十彩神石) */}
            <polygon
              points="12,2.2 18.8,7.6 16.8,19.4 12,22 7.2,19.4 5.2,7.6"
              fill={`url(#${prismId})`}
              stroke="#fff7cc"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <polygon points="12,4.4 15.2,9.2 12,18.4 8.8,9.2" fill="#ffffff" opacity="0.58" />
          </>
        )}

        {name === 'dps' && (
          <path
            d="M14.2 2.4L5.8 13.2H11.4L9.8 21.6L18.4 10.6H12.8L14.2 2.4Z"
            fill={`url(#${emberId})`}
            stroke="#fff1bf"
            strokeWidth="1"
            strokeLinejoin="round"
          />
        )}

        {name === 'dodge' && (
          <>
            <path
              d="M4.5 14.5C6.4 9.5 11.4 6.5 17 7.8C19.8 8.5 21 11 19.6 13.4C18.3 15.6 15 16.5 11.5 15.8"
              stroke={`url(#${emberId})`}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M4 18.2C7.4 18.8 11.8 18.6 15.6 17.2"
              stroke="#fde68a"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M6.8 10.2C9.4 8.4 13.2 8.2 16 9.8"
              stroke="#fffbeb"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </>
        )}

        {name === 'flame_slash' && (
          <>
            <path
              d="M4.5 16.8C4.8 9.2 10.6 4.4 18.6 4.6C14 7.6 11.2 11.6 11.8 17.5C8.4 18.8 5.6 18.5 4.5 16.8Z"
              fill={`url(#${emberId})`}
              opacity="0.78"
            />
            <path
              d="M19.8 4.2L15.4 6.2L9.4 12.6L12.2 15.4L18.2 9.4L19.8 4.2Z"
              fill={`url(#${goldId})`}
              stroke="#2a1206"
              strokeWidth="1"
            />
            <path d="M18.4 5.8L11.2 13" stroke="#fffbeb" strokeWidth="1.2" strokeLinecap="round" />
            <path d="M7.6 12.2L12.4 17M9.6 15L6 18.8" stroke={`url(#${goldId})`} strokeWidth="2.1" strokeLinecap="round" />
          </>
        )}

        {name === 'awakening' && (
          <>
            <circle cx="12" cy="12" r="9.2" stroke={`url(#${prismId})`} strokeWidth="1.9" strokeDasharray="3.5 2" />
            <path
              d="M12 3.6L14.6 7.4L18.8 6.2L16.4 10.4L19.8 13.2L15.4 15.2L14.8 19.6L12 17.2L9.2 19.6L8.6 15.2L4.2 13.2L7.6 10.4L5.2 6.2L9.4 7.4L12 3.6Z"
              fill={`url(#${prismId})`}
              stroke="#fffbeb"
              strokeWidth="0.95"
              strokeLinejoin="round"
            />
            <circle cx="12" cy="12" r="2.3" fill="#fffbeb" />
          </>
        )}

        {name === 'treasure' && (
          <>
            <path
              d="M3.8 10.2H20.2V18.8C20.2 19.8 19.4 20.6 18.4 20.6H5.6C4.6 20.6 3.8 19.8 3.8 18.8V10.2Z"
              fill="#61371a"
              stroke={`url(#${goldId})`}
              strokeWidth="1.5"
            />
            <path
              d="M4.2 10.2C4.2 6.8 7 4.8 12 4.8C17 4.8 19.8 6.8 19.8 10.2H4.2Z"
              fill="#844a20"
              stroke={`url(#${goldId})`}
              strokeWidth="1.5"
            />
            <path d="M8 5.4V20.4M16 5.4V20.4" stroke={`url(#${goldId})`} strokeWidth="1.4" />
            <rect x="10.2" y="9.2" width="3.6" height="4.2" rx="0.8" fill={`url(#${goldId})`} stroke="#2b1709" strokeWidth="0.9" />
          </>
        )}

        {name === 'star' && (
          <path
            d="M12 2.4L14.7 8.4L21.2 9.1L16.3 13.5L17.7 20L12 16.6L6.3 20L7.7 13.5L2.8 9.1L9.3 8.4L12 2.4Z"
            fill={`url(#${goldId})`}
            stroke="#3a220b"
            strokeWidth="1"
            strokeLinejoin="round"
          />
        )}

        {name === 'check' && (
          <path
            d="M4.8 12.4L9.8 17.4L19.4 6.8"
            stroke={`url(#${goldId})`}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {name === 'close' && (
          <path
            d="M6 6L18 18M18 6L6 18"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        )}

        {name === 'save' && (
          <>
            <path
              d="M5 4.2H16.2L19.5 7.5V19.2C19.5 19.9 18.9 20.5 18.2 20.5H5.8C5.1 20.5 4.5 19.9 4.5 19.2V5.5C4.5 4.8 4.7 4.2 5 4.2Z"
              fill="#2f2218"
              stroke={`url(#${goldId})`}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <rect x="7.5" y="4.5" width="7.2" height="4.8" rx="0.6" fill={`url(#${goldId})`} />
            <rect x="7.5" y="12.6" width="9" height="5.4" rx="0.8" fill="#140f0c" stroke="#b68942" strokeWidth="1" />
          </>
        )}

        {name === 'export' && (
          <>
            <path d="M12 15.2V4.2M7.6 8.6L12 4.2L16.4 8.6" stroke={`url(#${goldId})`} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M4.8 14.5V18.8C4.8 19.6 5.4 20.2 6.2 20.2H17.8C18.6 20.2 19.2 19.6 19.2 18.8V14.5" stroke={`url(#${goldId})`} strokeWidth="1.8" strokeLinecap="round" />
          </>
        )}

        {name === 'import' && (
          <>
            <path d="M12 4.2V15.2M7.6 10.8L12 15.2L16.4 10.8" stroke={`url(#${goldId})`} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M4.8 14.5V18.8C4.8 19.6 5.4 20.2 6.2 20.2H17.8C18.6 20.2 19.2 19.6 19.2 18.8V14.5" stroke={`url(#${goldId})`} strokeWidth="1.8" strokeLinecap="round" />
          </>
        )}

        {name === 'warning' && (
          <>
            <path
              d="M12 3.2L21 19.6H3L12 3.2Z"
              fill="#581012"
              stroke={`url(#${emberId})`}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path d="M12 9.4V14" stroke="#fef08a" strokeWidth="2.1" strokeLinecap="round" />
            <circle cx="12" cy="16.9" r="1.15" fill="#fef08a" />
          </>
        )}

        {name === 'sparkles' && (
          <>
            <path
              d="M12 2.4L13.9 8.6L20.2 10.5L13.9 12.4L12 18.6L10.1 12.4L3.8 10.5L10.1 8.6L12 2.4Z"
              fill={`url(#${goldId})`}
              stroke="#fffbeb"
              strokeWidth="0.7"
              strokeLinejoin="round"
            />
            <path d="M18.4 3.6L19.1 5.6L21.1 6.3L19.1 7L18.4 9L17.7 7L15.7 6.3L17.7 5.6L18.4 3.6Z" fill="#00f0ff" />
            <path d="M5.6 15.6L6.2 17.2L7.8 17.8L6.2 18.4L5.6 20L5 18.4L3.4 17.8L5 17.2L5.6 15.6Z" fill="#ff2e93" />
          </>
        )}
      </svg>
    );
  },
);

GildedIcon.displayName = 'GildedIcon';

/* ============================================================================
 * GildedCornerOrnament — Beveled dragon-gold & prismatic corner filigree
 * ============================================================================ */

export interface GildedCornerOrnamentProps {
  size?: 'sm' | 'md' | 'lg';
  tone?: 'gold' | 'crimson' | 'emerald' | 'darkgold' | 'prismatic';
}

const CORNER_TONES = {
  gold: { stroke: '#dca94c', highlight: '#ffe699', rivet: '#b45309', gem: '#fbbf24' },
  crimson: { stroke: '#d89b48', highlight: '#f5d284', rivet: '#881337', gem: '#ff2e63' },
  emerald: { stroke: '#cfa14e', highlight: '#f7de9a', rivet: '#065f46', gem: '#10f59a' },
  darkgold: { stroke: '#ffe066', highlight: '#fffbeb', rivet: '#9d174d', gem: '#00f0ff' },
  prismatic: { stroke: '#ffe066', highlight: '#00f0ff', rivet: '#a855f7', gem: '#ff2e93' },
} as const;

const CORNER_SIZES = {
  sm: 14,
  md: 20,
  lg: 28,
} as const;

export const GildedCornerOrnament: React.FC<GildedCornerOrnamentProps> = React.memo(
  ({ size = 'md', tone = 'gold' }) => {
    const px = CORNER_SIZES[size];
    const palette = CORNER_TONES[tone];

    const renderCorner = (posClass: string, transform?: string) => (
      <svg
        width={px}
        height={px}
        viewBox="0 0 24 24"
        fill="none"
        className={`pointer-events-none absolute ${posClass}`}
        style={transform ? { transform } : undefined}
        aria-hidden="true"
      >
        <path
          d="M2 22V6C2 3.8 3.8 2 6 2H22"
          stroke={palette.stroke}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M5 17V7.5C5 6.1 6.1 5 7.5 5H17"
          stroke={palette.highlight}
          strokeWidth="0.95"
          strokeLinecap="round"
          opacity="0.78"
        />
        <circle cx="5.2" cy="5.2" r="2.1" fill={palette.rivet} stroke={palette.highlight} strokeWidth="0.9" />
        <circle cx="5.2" cy="5.2" r="0.85" fill={palette.gem} />
      </svg>
    );

    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
        {renderCorner('top-0 left-0')}
        {renderCorner('top-0 right-0', 'scaleX(-1)')}
        {renderCorner('bottom-0 left-0', 'scaleY(-1)')}
        {renderCorner('bottom-0 right-0', 'scale(-1, -1)')}
      </div>
    );
  },
);

GildedCornerOrnament.displayName = 'GildedCornerOrnament';

/* ============================================================================
 * GildedPanel — Forged obsidian-iron panel with double-bevel dragon-gold framing
 * ============================================================================ */

export interface GildedPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'iron' | 'modal' | 'crimson' | 'darkgold' | 'prismatic' | 'inset';
  ornateCorners?: boolean;
}

const PANEL_VARIANT_CLASSES: Record<NonNullable<GildedPanelProps['variant']>, string> = {
  iron: 'gilded-panel rounded-xl',
  modal: 'gilded-modal rounded-2xl',
  crimson:
    'rounded-xl border border-rose-500/65 bg-[linear-gradient(180deg,rgba(54,12,20,0.95)_0%,rgba(21,8,11,0.98)_100%)] shadow-[0_12px_32px_rgba(0,0,0,0.82),0_0_22px_rgba(212,30,58,0.28),inset_0_1px_0_rgba(247,204,132,0.3)]',
  darkgold: 'darkgold-glow rounded-xl',
  prismatic: 'ciying-prismatic-socket rounded-xl',
  inset: 'gilded-inset rounded-lg',
};

export const GildedPanel = React.forwardRef<HTMLDivElement, GildedPanelProps>(
  ({ variant = 'iron', ornateCorners, className = '', children, ...rest }, ref) => {
    const showCorners = ornateCorners ?? variant === 'modal';
    const cornerTone =
      variant === 'crimson'
        ? 'crimson'
        : variant === 'darkgold' || variant === 'prismatic'
          ? 'prismatic'
          : 'gold';
    const cornerSize = variant === 'modal' ? 'lg' : variant === 'inset' ? 'sm' : 'md';

    return (
      <div
        ref={ref}
        className={`relative ${PANEL_VARIANT_CLASSES[variant]} ${className}`}
        {...rest}
      >
        {showCorners && <GildedCornerOrnament size={cornerSize} tone={cornerTone} />}
        {children}
      </div>
    );
  },
);

GildedPanel.displayName = 'GildedPanel';

/* ============================================================================
 * GildedButton — Tactile beveled metallic Legend of Mir RPG button
 * ============================================================================ */

export interface GildedButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'gold' | 'crimson' | 'emerald' | 'iron' | 'ghost' | 'darkgold' | 'prismatic';
  size?: 'xs' | 'sm' | 'md';
  active?: boolean;
}

const BUTTON_SIZE_CLASSES: Record<NonNullable<GildedButtonProps['size']>, string> = {
  xs: 'px-2 py-1 text-[11px] gap-1 rounded-md',
  sm: 'px-3 py-1.5 text-xs gap-1.5 rounded-lg',
  md: 'px-4 py-2 text-sm gap-2 rounded-xl',
};

const BUTTON_VARIANT_CLASSES: Record<NonNullable<GildedButtonProps['variant']>, string> = {
  gold:
    'border border-[#ffe599]/90 bg-[linear-gradient(180deg,#f2cc72_0%,#c99132_52%,#875615_100%)] text-[#1b1004] font-black shadow-[0_4px_14px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,250,224,0.75),inset_0_-1px_0_rgba(74,44,10,0.88)] hover:brightness-110',
  crimson:
    'border border-[#e4a654]/80 bg-[linear-gradient(180deg,#b51d34_0%,#7e1122_55%,#470812_100%)] text-[#fff3d6] font-extrabold shadow-[0_4px_14px_rgba(0,0,0,0.62),0_0_12px_rgba(212,30,58,0.3),inset_0_1px_0_rgba(254,215,170,0.38)] hover:brightness-115',
  emerald:
    'border border-[#5eead4]/70 bg-[linear-gradient(180deg,#0d826e_0%,#065f46_55%,#043427_100%)] text-[#ecfdf5] font-extrabold shadow-[0_4px_14px_rgba(0,0,0,0.58),0_0_12px_rgba(16,185,129,0.28),inset_0_1px_0_rgba(167,243,208,0.4)] hover:brightness-115',
  iron:
    'border border-[#966e35]/70 bg-[linear-gradient(180deg,#2b201b_0%,#191312_58%,#100c0d_100%)] text-[#f2e4c8] font-bold shadow-[0_3px_10px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,230,153,0.22)] hover:border-[#e2b254]/90 hover:text-[#fff6df] hover:brightness-110',
  ghost:
    'border border-[#8c6630]/38 bg-[#161010]/78 text-[#d5c29c] font-bold hover:border-[#dca94c]/75 hover:bg-[#261c17]/90 hover:text-[#fff4d4]',
  darkgold:
    'darkgold-glow text-[#fff5cc] font-black hover:brightness-115',
  prismatic:
    'ciying-prismatic-socket text-[#fff8dc] font-black hover:brightness-115',
};

export const GildedButton = React.forwardRef<HTMLButtonElement, GildedButtonProps>(
  (
    {
      variant = 'iron',
      size = 'sm',
      active = false,
      type = 'button',
      className = '',
      children,
      disabled,
      ...rest
    },
    ref,
  ) => {
    const activeClasses = active
      ? 'ring-1 ring-[#ffe699]/85 border-[#ecc268] shadow-[0_0_16px_rgba(220,169,76,0.48),inset_0_1px_0_rgba(255,248,220,0.52)]'
      : '';

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled}
        data-ui-interactive="true"
        className={`inline-flex cursor-pointer items-center justify-center tracking-wide transition-all duration-150 active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:brightness-100 ${BUTTON_SIZE_CLASSES[size]} ${BUTTON_VARIANT_CLASSES[variant]} ${activeClasses} ${className}`}
        {...rest}
      >
        {children}
      </button>
    );
  },
);

GildedButton.displayName = 'GildedButton';

/* ============================================================================
 * GildedDivider — Ornate horizontal dragon-gold / prismatic divider
 * ============================================================================ */

export interface GildedDividerProps {
  className?: string;
  tone?: 'gold' | 'crimson' | 'prismatic';
}

export const GildedDivider: React.FC<GildedDividerProps> = React.memo(
  ({ className = '', tone = 'gold' }) => {
    const lineGrad =
      tone === 'prismatic'
        ? 'from-transparent via-[#ff2e93]/75 to-transparent'
        : tone === 'crimson'
          ? 'from-transparent via-[#d4364e]/75 to-transparent'
          : 'from-transparent via-[#cfa04a]/78 to-transparent';
    const gemBg =
      tone === 'prismatic'
        ? 'bg-gradient-to-br from-[#ffe066] via-[#ff2e93] to-[#00f0ff] border-white/85 shadow-[0_0_8px_rgba(0,240,255,0.65)]'
        : tone === 'crimson'
          ? 'bg-gradient-to-br from-rose-300 via-red-600 to-rose-950 border-amber-300/80 shadow-[0_0_8px_rgba(239,68,68,0.65)]'
          : 'bg-gradient-to-br from-amber-100 via-amber-500 to-amber-900 border-amber-200/85 shadow-[0_0_8px_rgba(245,158,11,0.55)]';

    return (
      <div className={`relative my-2 flex items-center justify-center ${className}`} aria-hidden="true">
        <div className={`h-px w-full bg-gradient-to-r ${lineGrad}`} />
        <div className="absolute flex items-center gap-1.5 bg-transparent px-1">
          <span className="h-1 w-1 rotate-45 bg-[#dca94c]/85" />
          <span className={`h-2 w-2 rotate-45 border ${gemBg}`} />
          <span className="h-1 w-1 rotate-45 bg-[#dca94c]/85" />
        </div>
      </div>
    );
  },
);

GildedDivider.displayName = 'GildedDivider';
