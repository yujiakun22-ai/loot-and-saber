import React, { useMemo, useState } from 'react';
import {
  AWAKENING_MAX_ENERGY,
  CHAPTER_CONFIG,
  DARKGOLD_SET_META,
  DIFFICULTY_CONFIG,
  DRAGON_STAGE_NAMES,
  RARITY_CONFIG,
  SLOT_LABELS,
} from '../config/constants';
import type { DragonStage, ItemInstance, MinimapRoomSnapshot, UiSnapshot } from '../types';
import { formatCompactNumber, hexToCss } from '../utils/math';
import type { TownModalTab } from './TownModals';
import {
  GildedButton,
  GildedCornerOrnament,
  GildedIcon,
  GildedPanel,
  type GildedIconName,
} from './gildedChrome';
import {
  I3RarityCornerFrame,
  ItemIconSvg,
  ROOM_TYPE_LABELS,
  getRarityCardStyle,
  itemToIconProps,
} from './itemVisuals';

export interface NearbyTownStation {
  tab: TownModalTab;
  label: string;
}

export interface HudOverlayProps {
  snapshot: UiSnapshot;
  isEquipmentOpen: boolean;
  nearbyTownStation?: NearbyTownStation | null;
  audioMuted?: boolean;
  onToggleAudioMute?: () => void;
  onOpenSettings?: () => void;
  onToggleEquipment: () => void;
  onOpenTownTab?: (tab: TownModalTab) => void;
  onEnterTown?: () => void;
  onAdvanceEndlessFloor?: () => void;
  onToggleAutoAttack: () => void;
  onToggleAutoSkillQ: () => void;
  onRestartDungeon: () => void;
  onTriggerDodge: () => void;
  onTriggerWeaponSkill: () => void;
  onTriggerAwakening: () => void;
  onQuickEquip: (uid: string) => void;
}

export interface UpgradeCandidate {
  item: ItemInstance;
  gain: number;
}

export function findBestUpgrade(snapshot: UiSnapshot): UpgradeCandidate | null {
  let best: UpgradeCandidate | null = null;
  for (let i = 0; i < snapshot.inventory.length; i++) {
    const item = snapshot.inventory[i];
    const equipped = snapshot.equipment[item.slot];
    const gain = item.powerScore - (equipped?.powerScore ?? 0);
    if (gain > 0 && (!best || gain > best.gain)) {
      best = { item, gain };
    }
  }
  return best;
}

function countUpgrades(snapshot: UiSnapshot): number {
  let count = 0;
  for (let i = 0; i < snapshot.inventory.length; i++) {
    const item = snapshot.inventory[i];
    const equipped = snapshot.equipment[item.slot];
    if (item.powerScore > (equipped?.powerScore ?? 0)) {
      count++;
    }
  }
  return count;
}

/* ============================================================================
 * Forged-Gold Crimson Liquid Heart Orb (Top-Left Vitality Centerpiece)
 * ============================================================================ */

const HeroHeartOrb: React.FC<{
  hpPct: number;
  hasShield: boolean;
}> = React.memo(({ hpPct, hasShield }) => {
  const clampedHp = Math.max(0, Math.min(100, hpPct));
  return (
    <div className="relative z-10 flex h-[70px] w-[70px] shrink-0 items-center justify-center">
      {/* Ornate Forged-Gold Filigree Outer Frame */}
      <svg
        viewBox="0 0 84 84"
        fill="none"
        className="pointer-events-none absolute -inset-1.5 h-[82px] w-[82px]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="orbGoldBezel" x1="10" y1="6" x2="74" y2="78" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fff2c2" />
            <stop offset="45%" stopColor="#d6a548" />
            <stop offset="100%" stopColor="#6f4a19" />
          </linearGradient>
        </defs>
        {/* Top Crown Finial & Bottom Scroll Spike */}
        <path
          d="M42 2L46.5 9.5L42 12.5L37.5 9.5L42 2Z"
          fill="url(#orbGoldBezel)"
          stroke="#231409"
          strokeWidth="1"
        />
        <path
          d="M42 82L47 73.5L42 70.5L37 73.5L42 82Z"
          fill="url(#orbGoldBezel)"
          stroke="#231409"
          strokeWidth="1"
        />
        <path
          d="M3 42L10.5 37.5L13 42L10.5 46.5L3 42Z"
          fill="url(#orbGoldBezel)"
          stroke="#231409"
          strokeWidth="1"
        />
        {/* Sculpted Beveled Metal Ring */}
        <circle cx="42" cy="42" r="34.5" stroke="#18100b" strokeWidth="6" />
        <circle cx="42" cy="42" r="34.5" stroke="url(#orbGoldBezel)" strokeWidth="3.2" />
        {/* Arcane Sapphire/Cyan Inner Shield Rim */}
        <circle
          cx="42"
          cy="42"
          r="30.6"
          stroke={hasShield ? '#7dd3fc' : '#38bdf8'}
          strokeWidth={hasShield ? '2.4' : '1.4'}
          opacity={hasShield ? '0.96' : '0.68'}
        />
      </svg>

      {/* Recessed Glass Globe with Liquid Crimson Vitality & Heart Core */}
      <div
        className={`relative h-[58px] w-[58px] overflow-hidden rounded-full border bg-[#1b080a] ${
          hasShield
            ? 'border-cyan-300/90 shadow-[0_0_16px_rgba(56,189,248,0.65),inset_0_0_12px_rgba(0,0,0,0.85)]'
            : 'border-sky-400/55 shadow-[0_0_10px_rgba(56,189,248,0.32),inset_0_0_12px_rgba(0,0,0,0.85)]'
        }`}
      >
        {/* Dynamic Liquid Fill (GPU-composited scaleY) */}
        <div
          className="gilded-orb-liquid absolute inset-0 origin-bottom transition-transform duration-150"
          style={{ transform: `scaleY(${clampedHp / 100})` }}
        >
          {/* Bright molten meniscus edge */}
          <div className="h-[3px] w-full bg-gradient-to-r from-red-400/50 via-orange-200/85 to-red-400/50" />
        </div>

        {/* Sculpted Crimson Heart Silhouette & Glass Sheen */}
        <svg
          viewBox="0 0 48 48"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <path
            d="M24 38.5C24 38.5 10.5 30.2 10.5 19.6C10.5 14.8 14.1 11.4 18.4 11.4C21.1 11.4 23 12.9 24 14.8C25 12.9 26.9 11.4 29.6 11.4C33.9 11.4 37.5 14.8 37.5 19.6C37.5 30.2 24 38.5 24 38.5Z"
            fill="rgba(220, 38, 38, 0.28)"
            stroke="rgba(255, 226, 200, 0.42)"
            strokeWidth="1.2"
          />
          {/* Specular upper-left crystal highlight */}
          <path
            d="M14.5 16.5C15.5 12.5 19.5 10 24.5 9.8"
            stroke="rgba(255, 248, 235, 0.58)"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="15.5" cy="21" r="1.4" fill="rgba(255,245,230,0.45)" />
        </svg>
      </div>
    </div>
  );
});

HeroHeartOrb.displayName = 'HeroHeartOrb';

/* ============================================================================
 * Gilded Circular Dragon Pet Medallion (Top-Left Right Anchor)
 * ============================================================================ */

const DRAGON_STAGE_PALETTE: Readonly<
  Record<DragonStage, { ring: string; bg: string; eye: string; crest: string }>
> = {
  1: { ring: '#c7a055', bg: '#1c241b', eye: '#4ade80', crest: '#fde68a' },
  2: { ring: '#d8ab54', bg: '#16212b', eye: '#38bdf8', crest: '#e2e8f0' },
  3: { ring: '#f59e0b', bg: '#2b120e', eye: '#f97316', crest: '#fed7aa' },
  4: { ring: '#fde047', bg: '#2a1b0b', eye: '#fef08a', crest: '#fffbeb' },
};

const DragonPortraitMedallion: React.FC<{
  stage: DragonStage;
  level: number;
  onClick?: () => void;
}> = React.memo(({ stage, level, onClick }) => {
  const pal = DRAGON_STAGE_PALETTE[stage];
  const stageName = DRAGON_STAGE_NAMES[stage];

  return (
    <button
      type="button"
      data-ui-interactive="true"
      onClick={onClick}
      title={`点击打开随行小龙养成 (${stage}阶·${stageName} Lv.${level})`}
      className="group flex shrink-0 cursor-pointer flex-col items-center transition hover:brightness-110"
    >
      <div
        className="relative flex h-[48px] w-[48px] items-center justify-center rounded-full border-2 shadow-[0_4px_14px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,248,215,0.5)] transition group-hover:scale-105"
        style={{
          borderColor: pal.ring,
          background: `radial-gradient(circle at 35% 30%, ${pal.ring}33 0%, ${pal.bg} 72%, #0c0907 100%)`,
          boxShadow:
            stage >= 4
              ? '0 0 14px rgba(251, 191, 36, 0.45), inset 0 1px 0 rgba(255,250,220,0.6)'
              : undefined,
        }}
      >
        <svg viewBox="0 0 36 36" className="h-9 w-9" aria-hidden="true">
          {/* Heraldic Dragon Bust */}
          <path
            d="M8 26C8.5 19.5 11.5 13 17.5 10.5L14.8 5.2L20.5 8.8L26.2 5.4L24.5 11.2C28.2 13.4 29.8 17 29.2 20.5L24.2 22.4L26.5 25.5L20 29L13.5 28L10.5 30.2L8 26Z"
            fill={pal.ring}
            stroke="#241509"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Inner Scales Highlight */}
          <path
            d="M12.5 23C14 17.5 17.5 13.8 22.5 12.6L25 16.5L19.5 19.2L21.8 23.4L16 25.2L12.5 23Z"
            fill={pal.crest}
            opacity="0.38"
          />
          {/* Glowing Dragon Eye */}
          <path d="M19.8 15.6L24.4 14.8L22.5 17.8L19.8 15.6Z" fill={pal.eye} />
          <circle cx="22.1" cy="16" r="0.8" fill="#ffffff" />
          {/* Stage 4 Crown Star Glints */}
          {stage >= 4 && (
            <>
              <circle cx="11" cy="9.5" r="1.2" fill="#fef08a" />
              <circle cx="27.5" cy="9.5" r="1.2" fill="#fef08a" />
              <circle cx="19" cy="4.2" r="1.3" fill="#fffbeb" />
            </>
          )}
        </svg>
      </div>
      <div className="gilded-text-shadow mt-0.5 whitespace-nowrap text-center text-[9.5px] leading-tight font-bold text-[#f0dab0]">
        {stageName}
      </div>
      <div className="gilded-num gilded-text-shadow whitespace-nowrap text-[9px] leading-tight font-black text-[#e8be66]">
        {stage}阶 · Lv.{level}
      </div>
    </button>
  );
});

DragonPortraitMedallion.displayName = 'DragonPortraitMedallion';

/* ============================================================================
 * Engraved Square Metallic Action Tile (Auto-Attack, Auto-Skill, Bag, Town)
 * ============================================================================ */

const ActionPlateButton: React.FC<{
  icon: GildedIconName;
  label: string;
  active?: boolean;
  tone?: 'gold' | 'emerald' | 'cyan' | 'iron';
  badgeText?: string;
  title?: string;
  testId?: string;
  onClick: () => void;
}> = React.memo(
  ({
    icon,
    label,
    active = false,
    tone = 'iron',
    badgeText,
    title,
    testId,
    onClick,
  }) => {
    const borderGlow = active
      ? tone === 'emerald'
        ? 'border-[#e5bd67] shadow-[0_0_12px_rgba(245,185,76,0.42),inset_0_1px_0_rgba(255,244,200,0.45)]'
        : tone === 'cyan'
          ? 'border-[#7dd3fc]/85 shadow-[0_0_12px_rgba(56,189,248,0.38),inset_0_1px_0_rgba(224,242,254,0.4)]'
          : 'border-[#f0c56c] shadow-[0_0_14px_rgba(245,158,11,0.42),inset_0_1px_0_rgba(255,244,200,0.45)]'
      : 'border-[#7d5b2c]/70 hover:border-[#d6a954] shadow-[0_4px_10px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(247,222,154,0.18)]';

    const bgGrad = active
      ? 'bg-[radial-gradient(circle_at_50%_35%,rgba(214,169,84,0.24)_0%,rgba(28,19,14,0.96)_76%)]'
      : 'bg-[linear-gradient(180deg,rgba(35,26,20,0.95)_0%,rgba(16,12,10,0.97)_100%)]';

    return (
      <button
        type="button"
        data-ui-interactive="true"
        data-testid={testId}
        title={title}
        onClick={onClick}
        className="group flex cursor-pointer flex-col items-center gap-0.5 transition active:translate-y-[1px]"
      >
        <div
          className={`relative flex h-[44px] w-[48px] items-center justify-center rounded-lg border transition group-hover:brightness-115 ${borderGlow} ${bgGrad}`}
        >
          {/* Subtle inner beveled frame */}
          <div className="pointer-events-none absolute inset-[2px] rounded-[5px] border border-[#f7de9a]/12" />
          <GildedIcon name={icon} className="h-[22px] w-[22px]" glow={active} />

          {/* Active status jewel dot */}
          {active && (
            <span
              className={`absolute bottom-1 right-1 h-1.5 w-1.5 rounded-full ${
                tone === 'cyan'
                  ? 'bg-cyan-300 shadow-[0_0_6px_#38bdf8]'
                  : 'bg-emerald-300 shadow-[0_0_6px_#34d399]'
              }`}
            />
          )}

          {/* Upgrade / Count Crimson-Gold Medallion */}
          {badgeText && (
            <span className="gilded-num absolute -top-1.5 -right-1.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full border border-[#fde68a]/90 bg-gradient-to-b from-red-500 to-rose-800 px-1 text-[9.5px] font-black text-amber-50 shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
              {badgeText}
            </span>
          )}
        </div>
        <span
          className={`gilded-text-shadow text-[9.5px] leading-tight font-bold tracking-tight ${
            active ? 'text-[#f5dfa8]' : 'text-[#baa788] group-hover:text-[#efe0be]'
          }`}
        >
          {label}
        </span>
      </button>
    );
  },
);

ActionPlateButton.displayName = 'ActionPlateButton';

/* ============================================================================
 * Antique Bronze-Framed Parchment/Stone Dungeon Minimap (Top-Right)
 * ============================================================================ */

const MinimapWidget: React.FC<{
  rooms: readonly MinimapRoomSnapshot[];
  cleared: boolean;
  enemiesRemaining: number;
}> = React.memo(({ rooms, cleared, enemiesRemaining }) => {
  const { minX, maxX, minY, maxY } = useMemo(() => {
    let mnX = 0;
    let mxX = 0;
    let mnY = 0;
    let mxY = 0;
    for (let i = 0; i < rooms.length; i++) {
      const r = rooms[i];
      if (i === 0) {
        mnX = mxX = r.gridX;
        mnY = mxY = r.gridY;
      } else {
        if (r.gridX < mnX) mnX = r.gridX;
        if (r.gridX > mxX) mxX = r.gridX;
        if (r.gridY < mnY) mnY = r.gridY;
        if (r.gridY > mxY) mxY = r.gridY;
      }
    }
    return { minX: mnX, maxX: mxX, minY: mnY, maxY: mxY };
  }, [rooms]);

  const cols = Math.max(1, maxX - minX + 1);
  const rows = Math.max(1, maxY - minY + 1);
  const roomByKey = useMemo(() => {
    const map = new Map<string, MinimapRoomSnapshot>();
    for (const r of rooms) {
      map.set(`${r.gridX},${r.gridY}`, r);
    }
    return map;
  }, [rooms]);

  const cellSize = 24;
  const gap = 8;
  const width = cols * cellSize + (cols - 1) * gap;
  const height = rows * cellSize + (rows - 1) * gap;

  return (
    <div className="gilded-panel relative rounded-xl p-2">
      <GildedCornerOrnament size="sm" tone="gold" />

      {/* Top Center Ruby Crest */}
      <div className="pointer-events-none absolute -top-1.5 left-1/2 -translate-x-1/2">
        <div className="h-3 w-3 rotate-45 border border-[#f7de9a]/90 bg-gradient-to-br from-rose-400 via-red-700 to-rose-950 shadow-[0_0_8px_rgba(220,38,38,0.75)]" />
      </div>

      {/* Recessed Stone/Parchment Map Well */}
      <div className="gilded-parchment-map relative overflow-hidden rounded-lg border border-[#735428]/70 px-3 py-2.5 shadow-[inset_0_2px_10px_rgba(0,0,0,0.85)]">
        <div className="relative mx-auto" style={{ width, height }}>
          <svg
            width={width}
            height={height}
            className="pointer-events-none absolute inset-0"
          >
            {rooms.map((r) => {
              const x1 = (r.gridX - minX) * (cellSize + gap) + cellSize / 2;
              const y1 = (r.gridY - minY) * (cellSize + gap) + cellSize / 2;
              const lines: React.ReactNode[] = [];
              const right = roomByKey.get(`${r.gridX + 1},${r.gridY}`);
              if (right) {
                const x2 = (right.gridX - minX) * (cellSize + gap) + cellSize / 2;
                lines.push(
                  <line
                    key={`${r.id}-e`}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y1}
                    stroke={r.visited || right.visited ? '#a67f45' : '#4a3a2a'}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />,
                );
              }
              const down = roomByKey.get(`${r.gridX},${r.gridY + 1}`);
              if (down) {
                const y2 = (down.gridY - minY) * (cellSize + gap) + cellSize / 2;
                lines.push(
                  <line
                    key={`${r.id}-s`}
                    x1={x1}
                    y1={y1}
                    x2={x1}
                    y2={y2}
                    stroke={r.visited || down.visited ? '#a67f45' : '#4a3a2a'}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />,
                );
              }
              return lines;
            })}
          </svg>

          {rooms.map((r) => {
            const left = (r.gridX - minX) * (cellSize + gap);
            const top = (r.gridY - minY) * (cellSize + gap);

            let nodeStyle =
              'bg-[#221a14]/90 border-[#695032]/70 text-[#8b775c]';
            if (r.current) {
              nodeStyle =
                'bg-[#0d3b52] border-cyan-300 text-cyan-100 shadow-[0_0_12px_rgba(56,189,248,0.85)]';
            } else if (r.type === 'boss') {
              nodeStyle = r.cleared
                ? 'bg-emerald-950/85 border-emerald-400/75 text-emerald-300'
                : 'bg-[#461114] border-rose-500/90 text-rose-300 shadow-[0_0_8px_rgba(225,29,72,0.55)]';
            } else if (r.type === 'treasure') {
              nodeStyle = r.cleared
                ? 'bg-amber-950/60 border-amber-600/50 text-amber-300/65'
                : 'bg-amber-900/55 border-amber-400/90 text-amber-200 shadow-[0_0_8px_rgba(245,158,11,0.45)]';
            } else if (r.type === 'elite') {
              nodeStyle = r.cleared
                ? 'bg-emerald-950/75 border-emerald-500/60 text-emerald-300'
                : 'bg-purple-950/85 border-purple-400/85 text-purple-200';
            } else if (r.cleared) {
              nodeStyle = 'bg-emerald-950/80 border-emerald-500/65 text-emerald-300';
            } else if (r.visited) {
              nodeStyle = 'bg-[#36291e]/95 border-[#a88248]/80 text-[#e8d2a6]';
            }

            return (
              <div
                key={r.id}
                title={ROOM_TYPE_LABELS[r.type]}
                style={{ left, top, width: cellSize, height: cellSize }}
                className={`absolute flex items-center justify-center rounded-[5px] border transition-colors ${nodeStyle}`}
              >
                {r.current ? (
                  <span className="h-2.5 w-2.5 rounded-full bg-cyan-200 shadow-[0_0_8px_#38bdf8]" />
                ) : r.type === 'boss' ? (
                  <GildedIcon name="crown" className="h-3.5 w-3.5" />
                ) : r.type === 'treasure' ? (
                  <GildedIcon name="treasure" className="h-3.5 w-3.5" />
                ) : r.type === 'elite' ? (
                  <GildedIcon name="star" className="h-3 w-3" />
                ) : r.cleared ? (
                  <GildedIcon name="check" className="h-3 w-3" />
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#7c6548]" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Engraved Map Footer */}
      <div className="mt-1.5 flex items-center justify-between gap-2 px-0.5 text-[10px]">
        <span className="font-bold tracking-wider text-[#d9b874]">地下城地图</span>
        <span
          className={`gilded-num font-bold ${
            cleared ? 'text-emerald-300' : 'text-rose-300'
          }`}
        >
          {cleared ? '传送门已开' : `敌军 ${enemiesRemaining}`}
        </span>
      </div>
    </div>
  );
});

MinimapWidget.displayName = 'MinimapWidget';

/* ============================================================================
 * Grand Forged-Iron Dragon-Crest Boss HP Bar (Top-Center)
 * ============================================================================ */

const BossCrestBar: React.FC<{
  name: string;
  hp: number;
  maxHp: number;
  tier: string;
  phase: number;
}> = React.memo(({ name, hp, maxHp, tier, phase }) => {
  const pct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
  const subtitle = tier === 'boss' ? `领主 · 阶段${phase}` : '精英首领';

  return (
    <div className="relative flex w-[456px] max-w-[44vw] flex-col items-center pt-3">
      {/* Top Centered Dragon Crest Crown Ornament */}
      <svg
        viewBox="0 0 120 26"
        className="pointer-events-none absolute top-0 left-1/2 z-20 h-[24px] w-[112px] -translate-x-1/2"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="bossCrestGold" x1="15" y1="2" x2="105" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#9c7134" />
            <stop offset="50%" stopColor="#f7de9a" />
            <stop offset="100%" stopColor="#855a22" />
          </linearGradient>
        </defs>
        <path
          d="M12 22L36 16L48 6L55 13L60 2L65 13L72 6L84 16L108 22L82 23H38L12 22Z"
          fill="url(#bossCrestGold)"
          stroke="#1e120a"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <polygon points="60,11 64,16 60,21 56,16" fill="#dc2626" stroke="#fef08a" strokeWidth="0.9" />
      </svg>

      {/* Main Forged-Iron Bar with Pointed Wing Endcaps */}
      <div className="relative flex w-full items-center">
        {/* Left Wing Finial */}
        <svg viewBox="0 0 28 38" className="h-[38px] w-[24px] shrink-0 -mr-1.5 z-10" aria-hidden="true">
          <path
            d="M2 19L16 4L27 9V29L16 34L2 19Z"
            fill="#271c15"
            stroke="#c69645"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <polygon points="10,19 17,13 21,19 17,25" fill="#991b1b" stroke="#f7de9a" strokeWidth="0.9" />
        </svg>

        {/* Central Recessed Molten HP Trough */}
        <div className="relative flex-1 rounded-sm border-2 border-[#b5873e] bg-[#130b09]/95 p-[3px] shadow-[0_10px_28px_rgba(0,0,0,0.85),0_0_24px_rgba(200,34,38,0.34),inset_0_1px_0_rgba(255,240,195,0.32)]">
          <div className="relative h-[26px] w-full overflow-hidden rounded-[2px] bg-[#0a0505] shadow-[inset_0_2px_8px_rgba(0,0,0,0.95)]">
            {/* Molten Crimson-to-Gold Bar (GPU-composited scaleX) */}
            <div
              className="relative h-full w-full origin-left bg-gradient-to-r from-[#6b0d12] via-[#cc2222] to-[#f97316] will-change-transform"
              style={{ transform: `scaleX(${pct / 100})` }}
            >
              {/* Top specular metallic glass line */}
              <div className="h-[35%] w-full bg-gradient-to-b from-amber-100/25 to-transparent" />
            </div>

            {/* Boss Name, Phase & Tabular HP Overlay */}
            <div className="gilded-text-shadow-lg absolute inset-0 flex items-center justify-between px-3 text-[11.5px] font-black">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="gilded-title truncate text-[#fff3d6]">{name}</span>
                <span className="shrink-0 rounded border border-amber-300/35 bg-black/45 px-1.5 py-[1px] text-[9.5px] font-bold text-amber-200">
                  {subtitle}
                </span>
              </div>
              <span className="gilded-num shrink-0 font-mono text-[10.5px] font-extrabold text-[#ffedd5]">
                {formatCompactNumber(Math.ceil(hp))} / {formatCompactNumber(Math.ceil(maxHp))} (
                {Math.round(pct)}%)
              </span>
            </div>
          </div>
        </div>

        {/* Right Wing Finial */}
        <svg viewBox="0 0 28 38" className="h-[38px] w-[24px] shrink-0 -ml-1.5 z-10 scale-x-[-1]" aria-hidden="true">
          <path
            d="M2 19L16 4L27 9V29L16 34L2 19Z"
            fill="#271c15"
            stroke="#c69645"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <polygon points="10,19 17,13 21,19 17,25" fill="#991b1b" stroke="#f7de9a" strokeWidth="0.9" />
        </svg>
      </div>
    </div>
  );
});

BossCrestBar.displayName = 'BossCrestBar';

/* ============================================================================
 * Main Throttled 10Hz Dark Gilded Forge HUD Overlay
 * ============================================================================ */

/**
 * Throttled 10Hz combat & Town Hub HUD overlay for 《龙窟光刃：跨界打宝录》.
 * Styled in Dark Gilded Forge (暗黑铸金 · 史诗浮雕风).
 * Outer wrapper is strictly `pointer-events-none`; only interactive controls use `pointer-events-auto`.
 */
export const HudOverlay: React.FC<HudOverlayProps> = React.memo(
  ({
    snapshot,
    isEquipmentOpen,
    nearbyTownStation,
    audioMuted = false,
    onToggleAudioMute,
    onOpenSettings,
    onToggleEquipment,
    onOpenTownTab,
    onEnterTown,
    onAdvanceEndlessFloor,
    onToggleAutoAttack,
    onToggleAutoSkillQ,
    onRestartDungeon,
    onTriggerDodge,
    onTriggerWeaponSkill,
    onTriggerAwakening,
    onQuickEquip,
  }) => {
    const [dismissedUpgradeUid, setDismissedUpgradeUid] = useState<string | null>(null);

    const isTown = snapshot.mode === 'town';
    const isEndless = snapshot.mode === 'endless';
    const hpPct = Math.max(
      0,
      Math.min(100, (snapshot.playerHp / Math.max(1, snapshot.playerMaxHp)) * 100),
    );
    const shieldPct = Math.max(
      0,
      Math.min(100, (snapshot.playerShield / Math.max(1, snapshot.playerMaxHp)) * 100),
    );

    const chapterCfg = CHAPTER_CONFIG[snapshot.chapterId];
    const diffCfg = DIFFICULTY_CONFIG[snapshot.difficulty];

    const bestUpgrade = useMemo(() => findBestUpgrade(snapshot), [snapshot]);
    const upgradeCount = useMemo(() => countUpgrades(snapshot), [snapshot]);
    const showQuickEquip =
      !isEquipmentOpen &&
      bestUpgrade !== null &&
      bestUpgrade.item.uid !== dismissedUpgradeUid;

    // Pick strongest active Dark Gold set for the gilded altar resonance crest
    const topActiveSet = useMemo(() => {
      const sets = snapshot.playerStats.activeSets;
      if (!sets || sets.length === 0) return null;
      let best = sets[0];
      for (let i = 1; i < sets.length; i++) {
        const cand = sets[i];
        if (
          cand.equippedCount > best.equippedCount ||
          (cand.equippedCount === best.equippedCount &&
            Number(cand.ultimateUnlocked) > Number(best.ultimateUnlocked))
        ) {
          best = cand;
        }
      }
      return best.equippedCount > 0 ? best : null;
    }, [snapshot.playerStats.activeSets]);

    const { skills, perf, boss, room, dragonPet } = snapshot;
    const dodgePct =
      skills.dodgeMaxCooldown > 0
        ? Math.min(100, (skills.dodgeCooldown / skills.dodgeMaxCooldown) * 100)
        : 0;
    const qPct =
      skills.weaponSkillMaxCooldown > 0
        ? Math.min(100, (skills.weaponSkillCooldown / skills.weaponSkillMaxCooldown) * 100)
        : 0;
    const awakeningPct = Math.max(
      0,
      Math.min(100, (skills.awakeningEnergy / AWAKENING_MAX_ENERGY) * 100),
    );
    const awakeningReady = awakeningPct >= 100 || skills.awakeningActive;
    const awakeningSetMeta = skills.awakeningSetId
      ? DARKGOLD_SET_META[skills.awakeningSetId]
      : null;
    const awakeningAccent = awakeningSetMeta ? hexToCss(awakeningSetMeta.themeColor) : '#f59e0b';

    // Circular SVG ring stroke math for Awakening medallion (r=33 -> circumference ~ 207.35)
    const awakeningRingRadius = 33;
    const awakeningRingCirc = 2 * Math.PI * awakeningRingRadius;
    const awakeningDashOffset =
      awakeningRingCirc * (1 - (skills.awakeningActive ? 100 : awakeningPct) / 100);

    const fpsColor =
      perf.fps >= 55
        ? 'text-emerald-300'
        : perf.fps >= 40
          ? 'text-amber-300'
          : 'text-rose-400';

    const qualityBadge =
      perf.vfxQuality === 'high'
        ? 'border-amber-400/45 bg-amber-500/15 text-amber-200'
        : perf.vfxQuality === 'medium'
          ? 'border-orange-400/45 bg-orange-500/15 text-orange-200'
          : 'border-rose-400/45 bg-rose-500/15 text-rose-200';

    return (
      <div className="pointer-events-none absolute inset-0 z-20 select-none overflow-hidden">
        {/* ======================== TOP-LEFT: FORGED HERO VITALITY FRAME & ACTION PLATES ======================== */}
        <div className="hud-cluster pointer-events-auto absolute top-3 left-3 flex w-[350px] max-w-[32vw] flex-col gap-1.5">
          {/* Forged Dark-Iron & Gold-Filigree Hero Frame */}
          <div className="relative flex items-center">
            {/* Left Crimson Liquid Heart Orb */}
            <HeroHeartOrb hpPct={hpPct} hasShield={snapshot.playerShield > 0} />

            {/* Sculpted Forged-Iron Main Bar & Currency Plate */}
            <div className="gilded-panel -ml-4 flex min-w-0 flex-1 items-center gap-1.5 rounded-r-xl rounded-l-md py-1.5 pr-2 pl-5">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                {/* Sculpted Beveled HP Bar */}
                <div className="relative h-[22px] w-full overflow-hidden rounded-[4px] border border-[#c69546]/80 bg-[#0d0606] shadow-[inset_0_2px_6px_rgba(0,0,0,0.92)]">
                  <div
                    className="relative h-full w-full origin-left bg-gradient-to-r from-[#7a1116] via-[#d32626] to-[#f46424] will-change-transform"
                    style={{ transform: `scaleX(${hpPct / 100})` }}
                  >
                    <div className="h-[36%] w-full bg-gradient-to-b from-amber-100/28 to-transparent" />
                  </div>
                  {shieldPct > 0 && (
                    <div
                      className="absolute inset-0 origin-left bg-cyan-400/30 will-change-transform"
                      style={{ transform: `scaleX(${shieldPct / 100})` }}
                    />
                  )}
                  <div className="gilded-num gilded-text-shadow absolute inset-0 flex items-center justify-between px-2 text-[10px] font-black">
                    <span className="truncate text-[#fff5e2]">
                      HP{' '}
                      {snapshot.playerMaxHp >= 100000
                        ? formatCompactNumber(Math.ceil(snapshot.playerHp))
                        : Math.ceil(snapshot.playerHp).toLocaleString()}{' '}
                      /{' '}
                      {snapshot.playerMaxHp >= 100000
                        ? formatCompactNumber(Math.ceil(snapshot.playerMaxHp))
                        : Math.ceil(snapshot.playerMaxHp).toLocaleString()}
                    </span>
                    {snapshot.playerShield > 0 && (
                      <span className="ml-1 inline-flex shrink-0 items-center gap-0.5 text-[9.5px] text-cyan-200">
                        <GildedIcon name="shield" className="h-3 w-3" />
                        +{formatCompactNumber(Math.round(snapshot.playerShield))}
                      </span>
                    )}
                  </div>
                </div>

                {/* Arcane Shield Rim Accent Line */}
                <div className="h-[4px] w-full overflow-hidden rounded-full border border-sky-900/80 bg-[#09121a]">
                  <div
                    className={`h-full w-full origin-left will-change-transform ${
                      shieldPct > 0
                        ? 'bg-gradient-to-r from-sky-400 via-cyan-300 to-white'
                        : 'bg-gradient-to-r from-sky-600/55 via-cyan-400/55 to-sky-700/40'
                    }`}
                    style={{ transform: `scaleX(${shieldPct > 0 ? shieldPct / 100 : 1})` }}
                  />
                </div>

                {/* Engraved Currency Strip (Gold / Dust / Dark Gold Shards) */}
                <div className="gilded-inset flex items-center justify-between gap-1 rounded px-1.5 py-[3px] text-[10.5px]">
                  <span
                    title="金币"
                    className="gilded-num inline-flex items-center gap-1 font-extrabold text-[#f7de9a]"
                  >
                    <GildedIcon name="coin" className="h-3.5 w-3.5" />
                    {formatCompactNumber(snapshot.gold)}
                  </span>
                  <span
                    title="分解粉尘"
                    className="gilded-num inline-flex items-center gap-1 font-bold text-[#dcc0ff]"
                  >
                    <GildedIcon name="dust" className="h-3.5 w-3.5" />
                    {formatCompactNumber(snapshot.dust)}
                  </span>
                  <span
                    title="暗金碎片"
                    className="gilded-num inline-flex items-center gap-1 font-extrabold text-[#fdba74]"
                  >
                    <GildedIcon name="shard" className="h-3.5 w-3.5" />
                    {formatCompactNumber(snapshot.darkGoldShards)}
                  </span>
                </div>

                {/* DPS Engraved Strip */}
                <div
                  title={`峰值 DPS: ${formatCompactNumber(snapshot.dpsMeter.peakDps)}`}
                  className="flex items-center justify-between gap-1 px-0.5 text-[10px]"
                >
                  <span className="gilded-num inline-flex items-center gap-1 font-black text-[#f5dfb0]">
                    <GildedIcon name="dps" className="h-3 w-3" />
                    <span className="text-[#a89272]">{isTown ? '木桩 DPS' : 'DPS'}</span>
                    <span className="text-[#fde68a]">
                      {formatCompactNumber(snapshot.dpsMeter.currentDps)}
                    </span>
                  </span>
                  <span className="gilded-num text-[9.5px] font-semibold text-[#9a866a]">
                    峰值 {formatCompactNumber(snapshot.dpsMeter.peakDps)}
                  </span>
                </div>
              </div>

              {/* Gilded Dragon Pet Medallion */}
              <DragonPortraitMedallion
                stage={dragonPet.stage}
                level={dragonPet.level}
                onClick={() => onOpenTownTab?.('dragon')}
              />
            </div>
          </div>

          {/* Chapter / Difficulty / Room Engraved Plaque */}
          <div className="gilded-panel flex items-center justify-between gap-2 rounded-lg px-2.5 py-1 text-[10.5px]">
            {isTown ? (
              <>
                <div className="flex min-w-0 items-center gap-1.5">
                  <GildedIcon name="town" className="h-3.5 w-3.5" />
                  <span className="truncate font-extrabold text-[#f5dfa8]">
                    安全主城 · 龙窟整备广场
                  </span>
                </div>
                <span className="shrink-0 rounded border border-emerald-400/45 bg-emerald-950/60 px-1.5 py-[1px] text-[9.5px] font-bold text-emerald-300">
                  安全区
                </span>
              </>
            ) : isEndless ? (
              <>
                <div className="flex min-w-0 items-center gap-1.5">
                  <GildedIcon name="portal" className="h-3.5 w-3.5" />
                  <span
                    data-testid="endless-floor-badge"
                    className="truncate font-extrabold text-violet-200"
                  >
                    无尽深渊 · 第 B{snapshot.endlessFloor} 层
                  </span>
                  <span className="gilded-num shrink-0 rounded border border-violet-400/45 bg-violet-950/70 px-1.5 py-[1px] text-[9.5px] font-bold text-amber-200">
                    最高 B{snapshot.highestEndlessFloor}F
                  </span>
                </div>
                {room && (
                  <span className="gilded-num shrink-0 text-[10px] font-bold text-[#d5c29c]">
                    {room.cleared ? '已通关' : `敌军 ${room.enemiesRemaining}`}
                  </span>
                )}
              </>
            ) : (
              <>
                <div className="flex min-w-0 items-center gap-1.5">
                  <GildedIcon name="sword" className="h-3.5 w-3.5" />
                  <span className="truncate font-extrabold text-[#f5dfa8]">
                    第{chapterCfg.index}章 · {chapterCfg.name}
                  </span>
                  <span
                    className="shrink-0 rounded border px-1.5 py-[1px] text-[9.5px] font-bold"
                    style={{
                      color: diffCfg.colorHex,
                      borderColor: `${diffCfg.colorHex}66`,
                      backgroundColor: `${diffCfg.colorHex}18`,
                    }}
                  >
                    {diffCfg.label}
                  </span>
                </div>
                {room && (
                  <span className="gilded-num shrink-0 text-[10px] font-semibold text-[#c5b08d]">
                    房 {room.index + 1}/{room.totalRooms} · {ROOM_TYPE_LABELS[room.type]}
                  </span>
                )}
              </>
            )}
          </div>

          {/* 4+ Engraved Metallic Square Icon Toggle Plates */}
          <div className="flex items-start gap-2 pl-1">
            <ActionPlateButton
              icon="auto_attack"
              label={snapshot.autoAttackEnabled ? '自动攻击' : '手动攻击'}
              active={snapshot.autoAttackEnabled}
              tone="emerald"
              title="切换自动攻击 (快捷键 T)"
              onClick={onToggleAutoAttack}
            />

            <ActionPlateButton
              icon="auto_skill"
              label={snapshot.autoSkillQEnabled ? '自动战技' : '手动战技'}
              active={snapshot.autoSkillQEnabled}
              tone="cyan"
              title="切换自动释放 Q 武器战技"
              onClick={onToggleAutoSkillQ}
            />

            <ActionPlateButton
              icon="bag"
              label="背包(B)"
              active={isEquipmentOpen}
              tone="gold"
              badgeText={upgradeCount > 0 ? `+${upgradeCount}` : undefined}
              title="打开装备换装与 60 格背包 (快捷键 B)"
              onClick={onToggleEquipment}
            />

            {!isTown && onEnterTown && (
              <ActionPlateButton
                icon="town"
                label="安全回城"
                tone="iron"
                testId="return-town-btn"
                title="安全返回主城，100% 保留本局全部装备、金币与暗金碎片"
                onClick={onEnterTown}
              />
            )}

            {isTown && onOpenTownTab && (
              <ActionPlateButton
                icon="portal"
                label="出征"
                active
                tone="gold"
                title="打开地下城传送门出征"
                onClick={() => onOpenTownTab('portal')}
              />
            )}

            {!isTown && !isEndless && (
              <ActionPlateButton
                icon="refresh"
                label="重新开刷"
                tone="iron"
                title="重新生成本章地下城"
                onClick={onRestartDungeon}
              />
            )}
          </div>
        </div>

        {/* ======================== TOP-CENTER: TOWN QUICK-NAV / BOSS CREST BAR / LOOT BANNERS ======================== */}
        <div className="hud-cluster pointer-events-none absolute top-3 left-1/2 flex w-auto max-w-[536px] -translate-x-1/2 flex-col items-center gap-2">
          {/* Forged-Gold Safe Town Hub Quick-Nav Bar */}
          {isTown && onOpenTownTab && (
            <GildedPanel
              variant="iron"
              ornateCorners
              data-testid="town-quick-nav"
              className="pointer-events-auto flex flex-wrap items-center justify-center gap-1 rounded-xl px-2.5 py-1.5"
            >
              <GildedButton
                variant="gold"
                size="xs"
                data-testid="town-nav-portal"
                onClick={() => onOpenTownTab('portal')}
                className="px-2 py-1 text-[11.5px]"
              >
                <GildedIcon name="portal" className="h-3.5 w-3.5" />
                <span>进入地下城</span>
              </GildedButton>
              <GildedButton
                variant="iron"
                size="xs"
                data-testid="town-nav-blacksmith"
                onClick={() => onOpenTownTab('blacksmith')}
                className="px-2 py-1 text-[11.5px]"
              >
                <GildedIcon name="blacksmith" className="h-3.5 w-3.5" />
                <span>无损强化</span>
              </GildedButton>
              <GildedButton
                variant="iron"
                size="xs"
                data-testid="town-nav-blindbox"
                onClick={() => onOpenTownTab('blindbox')}
                className="border-fuchsia-400/50 px-2 py-1 text-[11.5px] text-fuchsia-200 hover:border-fuchsia-300"
              >
                <GildedIcon name="blindbox" className="h-3.5 w-3.5" />
                <span>神秘十连盲盒</span>
              </GildedButton>
              <GildedButton
                variant="darkgold"
                size="xs"
                data-testid="town-nav-altar"
                onClick={() => onOpenTownTab('altar')}
                className="px-2 py-1 text-[11.5px]"
              >
                <GildedIcon name="altar" className="h-3.5 w-3.5" />
                <span>暗金碎片祭坛</span>
              </GildedButton>
              <GildedButton
                variant="emerald"
                size="xs"
                data-testid="town-nav-dragon"
                onClick={() => onOpenTownTab('dragon')}
                className="px-2 py-1 text-[11.5px]"
              >
                <GildedIcon name="dragon" className="h-3.5 w-3.5" />
                <span>随行小龙</span>
              </GildedButton>
            </GildedPanel>
          )}

          {/* Grand Forged-Iron Dragon-Crest Boss HP Bar */}
          {boss && boss.tier !== 'dummy' && (
            <BossCrestBar
              name={boss.name}
              hp={boss.hp}
              maxHp={boss.maxHp}
              tier={boss.tier}
              phase={boss.phase}
            />
          )}

          {/* Ornate Forged-Gold Epic Loot Drop & Evolution Banners */}
          {snapshot.recentBanners.length > 0 && (
            <div className="flex w-full flex-col items-center gap-1.5">
              {snapshot.recentBanners.slice(-3).map((banner) => {
                const cfg = RARITY_CONFIG[banner.rarity];
                const isDarkGold = banner.rarity === 'darkgold';
                const isEpic = isDarkGold || banner.rarity === 'red';
                return (
                  <div
                    key={banner.id}
                    className={`relative flex max-w-full items-center gap-2 px-6 py-1.5 text-xs font-extrabold tracking-wide shadow-[0_6px_22px_rgba(0,0,0,0.85)] ${
                      isDarkGold ? 'darkgold-glow rounded-md border' : 'rounded-md border'
                    }`}
                    style={{
                      color: isDarkGold ? '#fde68a' : cfg.colorHex,
                      borderColor: isDarkGold ? '#e5a336' : `${cfg.colorHex}aa`,
                      background: isDarkGold
                        ? 'linear-gradient(90deg, rgba(24,13,9,0.2) 0%, rgba(92,34,12,0.92) 18%, rgba(28,16,10,0.96) 50%, rgba(92,34,12,0.92) 82%, rgba(24,13,9,0.2) 100%)'
                        : `linear-gradient(90deg, rgba(16,12,10,0.25) 0%, rgba(22,16,13,0.94) 16%, ${cfg.colorHex}26 50%, rgba(22,16,13,0.94) 84%, rgba(16,12,10,0.25) 100%)`,
                    }}
                  >
                    {/* Hairline gilded top & bottom filigree shimmer lines */}
                    <span
                      className="pointer-events-none absolute inset-x-4 top-0 h-[1px]"
                      style={{
                        background: `linear-gradient(90deg, transparent, ${cfg.colorHex}, transparent)`,
                      }}
                    />
                    <span
                      className="pointer-events-none absolute inset-x-4 bottom-0 h-[1px]"
                      style={{
                        background: `linear-gradient(90deg, transparent, ${cfg.colorHex}, transparent)`,
                      }}
                    />
                    <GildedIcon
                      name={isDarkGold ? 'star' : 'sparkles'}
                      className="h-3.5 w-3.5"
                      glow={isEpic}
                    />
                    <span className="gilded-title truncate">{banner.text}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ======================== TOP-RIGHT: AUDIO/SETTINGS, BRONZE MINIMAP & PERF TELEMETRY ======================== */}
        <div className="hud-cluster pointer-events-auto absolute top-3 right-3 flex flex-col items-end gap-2">
          <div className="flex items-start gap-2">
            {/* Ornate Stacked Metallic Square Audio & Settings Buttons */}
            <div className="flex flex-col gap-1.5">
              {onToggleAudioMute && (
                <button
                  type="button"
                  data-ui-interactive="true"
                  data-testid="audio-toggle-btn"
                  title={audioMuted ? '点击开启音效' : '点击静音'}
                  aria-label={audioMuted ? '开启音效' : '静音'}
                  onClick={onToggleAudioMute}
                  className={`gilded-panel flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition hover:brightness-115 active:translate-y-[1px] ${
                    audioMuted
                      ? 'border-rose-500/70 text-rose-300'
                      : 'border-[#c69546]/80 text-[#f7de9a]'
                  }`}
                >
                  <GildedIcon
                    name={audioMuted ? 'sound_off' : 'sound_on'}
                    className="h-[19px] w-[19px]"
                    glow={!audioMuted}
                  />
                </button>
              )}

              {onOpenSettings && (
                <button
                  type="button"
                  data-ui-interactive="true"
                  data-testid="settings-btn"
                  title="存档管理 / 音效 / 画质设置"
                  aria-label="存档与设置"
                  onClick={onOpenSettings}
                  className="gilded-panel flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border-[#c69546]/80 text-[#f7de9a] transition hover:border-[#f7de9a] hover:brightness-115 active:translate-y-[1px]"
                >
                  <GildedIcon name="settings" className="h-[19px] w-[19px]" />
                </button>
              )}
            </div>

            {/* Antique Bronze-Framed Dungeon Minimap */}
            {!isTown && !isEndless && room && room.gridRooms.length > 0 && (
              <MinimapWidget
                rooms={room.gridRooms}
                cleared={room.cleared}
                enemiesRemaining={room.enemiesRemaining}
              />
            )}
          </div>

          {/* Discreet Dark-Metal FPS Telemetry Plaque */}
          <div
            data-testid="perf-telemetry"
            className="gilded-panel gilded-num rounded-lg px-2.5 py-1 font-mono text-[10.5px]"
          >
            <div className="flex items-center justify-end gap-2">
              <span className={`font-black ${fpsColor}`}>{perf.fps} FPS</span>
              <span className="text-[#c5b08d]">{perf.frameTimeMs.toFixed(1)}ms</span>
              <span className="text-[#f0c774]">P:{perf.activeParticles}</span>
              <span
                className={`rounded border px-1 py-[1px] text-[9px] font-bold uppercase ${qualityBadge}`}
              >
                {perf.vfxQuality}
              </span>
            </div>
            <div className="mt-0.5 flex items-center justify-between gap-2.5 text-[9.5px] text-[#9c886b]">
              <span>怪:{perf.activeEnemies}</span>
              <span>光柱:{perf.activeLootBeams}</span>
              <span>击杀:{snapshot.runStats.kills}</span>
            </div>
          </div>
        </div>

        {/* ======================== BOTTOM-CENTER: PROMPTS, QUICK-EQUIP & SCULPTED SKILL ALTAR ======================== */}
        <div className="hud-cluster pointer-events-none absolute bottom-2.5 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2">
          {/* Endless Abyss Next Floor Quick Advance */}
          {isEndless && room?.cleared && onAdvanceEndlessFloor && (
            <button
              type="button"
              data-ui-interactive="true"
              data-testid="next-endless-floor-btn"
              onClick={onAdvanceEndlessFloor}
              className="darkgold-glow pointer-events-auto flex cursor-pointer items-center gap-2 rounded-full border-2 border-[#f7de9a] bg-gradient-to-r from-[#581c87] via-[#9a3412] to-[#b45309] px-5 py-1.5 text-xs font-black text-[#fff7df] shadow-[0_0_24px_rgba(245,158,11,0.55)] transition hover:scale-105"
            >
              <GildedIcon name="portal" className="h-4 w-4" glow />
              <span>本层已清空！立即进入第 B{snapshot.endlessFloor + 1} 层</span>
              <span className="rounded border border-amber-200/30 bg-black/35 px-1.5 py-0.5 text-[10px] text-amber-100">
                或穿过北方传送门
              </span>
            </button>
          )}

          {/* In-World Town Station [F] Prompt */}
          {isTown && nearbyTownStation && onOpenTownTab && (
            <button
              type="button"
              data-ui-interactive="true"
              onClick={() => onOpenTownTab(nearbyTownStation.tab)}
              className="gilded-panel pointer-events-auto flex cursor-pointer items-center gap-2 rounded-full border-[#e6be6c]/85 px-4 py-1.5 text-xs font-black text-[#fff1cb] shadow-[0_0_22px_rgba(214,169,84,0.42)] transition hover:scale-105"
            >
              <span className="rounded border border-[#fff3c4] bg-gradient-to-b from-[#f0c76b] to-[#a16c21] px-1.5 py-0.5 font-mono text-[11px] font-black text-[#1a0f05]">
                F
              </span>
              <span>点击或按 F 打开「{nearbyTownStation.label}」</span>
            </button>
          )}

          {/* Quick-Equip Upgrade Toast */}
          {showQuickEquip && bestUpgrade && (
            <GildedPanel
              variant={bestUpgrade.item.rarity === 'darkgold' ? 'darkgold' : 'iron'}
              data-ui-interactive="true"
              className="pointer-events-auto flex items-center gap-2.5 px-3 py-2"
              style={{
                borderColor: `${RARITY_CONFIG[bestUpgrade.item.rarity].colorHex}cc`,
              }}
            >
              <div
                className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border"
                style={getRarityCardStyle(bestUpgrade.item.rarity)}
              >
                <I3RarityCornerFrame rarity={bestUpgrade.item.rarity} size="xs" />
                <ItemIconSvg
                  {...itemToIconProps(bestUpgrade.item)}
                  className="relative z-10 h-10 w-10"
                />
              </div>

              <div className="min-w-[132px] max-w-[205px]">
                <div className="gilded-num flex items-center gap-1 text-[10px] font-bold text-emerald-300">
                  <span>▲ 发现更强装备 (+{formatCompactNumber(bestUpgrade.gain)}战力)</span>
                </div>
                <div
                  className="truncate text-xs font-extrabold"
                  style={{ color: RARITY_CONFIG[bestUpgrade.item.rarity].colorHex }}
                >
                  {bestUpgrade.item.name}
                </div>
                <div className="text-[10px] text-[#b49f7f]">
                  {SLOT_LABELS[bestUpgrade.item.slot]} · Lv.{bestUpgrade.item.itemLevel}
                </div>
              </div>

              <GildedButton
                variant="emerald"
                size="xs"
                onClick={() => onQuickEquip(bestUpgrade.item.uid)}
                className="px-2.5 py-1.5 text-xs"
              >
                立即穿戴 (E)
              </GildedButton>

              <button
                type="button"
                data-ui-interactive="true"
                onClick={() => setDismissedUpgradeUid(bestUpgrade.item.uid)}
                aria-label="忽略提示"
                className="cursor-pointer rounded p-1 text-[#b49f7f] transition hover:bg-amber-500/15 hover:text-[#fff3d4]"
              >
                <GildedIcon name="close" className="h-3.5 w-3.5" />
              </button>
            </GildedPanel>
          )}

          {/* Sculpted Forged-Gold Curved Altar Dock + Active Set Resonance Crest */}
          <div className="flex items-end justify-center gap-3">
            {/* Main Curved Altar Pedestal holding the 3 Circular Skill Medallions */}
            <div className="pointer-events-auto relative flex items-end gap-4 px-7 pt-3 pb-2">
              {/* Sculpted Curved Iron-and-Gold Pedestal Backdrop SVG */}
              <svg
                viewBox="0 0 380 96"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-[82px] w-full"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="altarIron" x1="0" y1="0" x2="0" y2="96" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#261c16" stopOpacity="0.96" />
                    <stop offset="100%" stopColor="#0d0907" stopOpacity="0.98" />
                  </linearGradient>
                  <linearGradient id="altarGold" x1="0" y1="0" x2="380" y2="0" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#7a5422" />
                    <stop offset="25%" stopColor="#e6bd6b" />
                    <stop offset="50%" stopColor="#fff0bd" />
                    <stop offset="75%" stopColor="#e6bd6b" />
                    <stop offset="100%" stopColor="#7a5422" />
                  </linearGradient>
                </defs>
                <path
                  d="M6 94 L28 34 Q46 18 76 18 H304 Q334 18 352 34 L374 94 Z"
                  fill="url(#altarIron)"
                  stroke="url(#altarGold)"
                  strokeWidth="2.2"
                />
                <path
                  d="M16 90 L34 38 Q48 25 76 25 H304 Q332 25 346 38 L364 90"
                  fill="none"
                  stroke="#f7de9a"
                  strokeWidth="0.9"
                  opacity="0.32"
                />
                {/* Flanking Crimson Corner Rubies */}
                <polygon points="34,36 40,42 34,48 28,42" fill="#b91c1c" stroke="#f7de9a" strokeWidth="1" />
                <polygon points="346,36 352,42 346,48 340,42" fill="#b91c1c" stroke="#f7de9a" strokeWidth="1" />
              </svg>

              {/* Socket 1 (Left): Dodge — SHIFT / 右键 */}
              <button
                type="button"
                data-ui-interactive="true"
                onClick={onTriggerDodge}
                title="疾风闪避 (Shift / 鼠标右键)"
                className="group relative z-10 flex cursor-pointer flex-col items-center transition active:scale-95"
              >
                <div className="relative flex h-[56px] w-[56px] items-center justify-center rounded-full border-2 border-[#d6a954] bg-[radial-gradient(circle_at_35%_30%,#1e4c73_0%,#0c2238_65%,#07111c_100%)] shadow-[0_6px_16px_rgba(0,0,0,0.85),inset_0_0_12px_rgba(56,189,248,0.4)] transition group-hover:border-[#fde68a] group-hover:brightness-115">
                  <div className="pointer-events-none absolute inset-[3px] rounded-full border border-sky-300/45" />
                  <GildedIcon name="dodge" className="h-7 w-7" glow={skills.dodgeCooldown <= 0.05} />

                  {/* Cooldown Curtain & Numeric Countdown */}
                  {skills.dodgeCooldown > 0.05 && (
                    <div className="absolute inset-0 z-20 flex items-center justify-center overflow-hidden rounded-full bg-[#090707]/85">
                      <div
                        className="pointer-events-none absolute inset-0 origin-bottom bg-sky-400/25 will-change-transform"
                        style={{ transform: `scaleY(${dodgePct / 100})` }}
                      />
                      <span className="gilded-num gilded-text-shadow relative z-10 font-mono text-sm font-black text-sky-100">
                        {skills.dodgeCooldown.toFixed(1)}s
                      </span>
                    </div>
                  )}
                </div>

                {/* Keycap & Label */}
                <span className="-mt-2 z-20 rounded border border-[#c69546] bg-[#16100d] px-1.5 py-[0.5px] font-mono text-[9px] font-black tracking-wider text-[#f7de9a] shadow">
                  SHIFT
                </span>
                <span className="gilded-text-shadow mt-0.5 text-[10.5px] font-extrabold text-[#efe0be]">
                  疾风闪避
                </span>
              </button>

              {/* Socket 2 (Middle): Weapon Skill — Q + AUTO Pill */}
              <button
                type="button"
                data-ui-interactive="true"
                onClick={onTriggerWeaponSkill}
                title={`武器战技：${skills.weaponSkillName} (Q)`}
                className="group relative z-10 flex w-[76px] cursor-pointer flex-col items-center transition active:scale-95"
              >
                <div className="relative flex h-[56px] w-[56px] items-center justify-center rounded-full border-2 border-[#e0b25a] bg-[radial-gradient(circle_at_35%_30%,#6e2b14_0%,#2b120a_65%,#120806_100%)] shadow-[0_6px_16px_rgba(0,0,0,0.85),inset_0_0_12px_rgba(249,115,22,0.42)] transition group-hover:border-[#fef08a] group-hover:brightness-115">
                  <div className="pointer-events-none absolute inset-[3px] rounded-full border border-amber-300/45" />
                  <GildedIcon
                    name="flame_slash"
                    className="h-7 w-7"
                    glow={skills.weaponSkillCooldown <= 0.05}
                  />

                  {/* Cooldown Curtain & Numeric Countdown */}
                  {skills.weaponSkillCooldown > 0.05 && (
                    <div className="absolute inset-0 z-20 flex items-center justify-center overflow-hidden rounded-full bg-[#090707]/85">
                      <div
                        className="pointer-events-none absolute inset-0 origin-bottom bg-amber-400/25 will-change-transform"
                        style={{ transform: `scaleY(${qPct / 100})` }}
                      />
                      <span className="gilded-num gilded-text-shadow relative z-10 font-mono text-sm font-black text-amber-100">
                        {skills.weaponSkillCooldown.toFixed(1)}s
                      </span>
                    </div>
                  )}

                  {/* Bronze AUTO Pill */}
                  {snapshot.autoSkillQEnabled && (
                    <span className="absolute -right-2.5 bottom-0 z-30 rounded border border-[#e6be6c] bg-[#1b130d] px-1 py-[0.5px] font-mono text-[8px] font-black tracking-wider text-[#fde68a] shadow">
                      AUTO
                    </span>
                  )}
                </div>

                {/* Keycap & Weapon Skill Name */}
                <span className="-mt-2 z-20 rounded border border-[#c69546] bg-[#16100d] px-2 py-[0.5px] font-mono text-[9px] font-black text-[#f7de9a] shadow">
                  Q
                </span>
                <span className="gilded-text-shadow mt-0.5 max-w-[78px] truncate text-[10.5px] font-extrabold text-[#efe0be]">
                  {skills.weaponSkillName}
                </span>
              </button>

              {/* Socket 3 (Right Grand Centerpiece): Dark Gold Awakening — SPACE / R */}
              <button
                type="button"
                data-ui-interactive="true"
                data-testid="awakening-skill-btn"
                onClick={onTriggerAwakening}
                title={`${skills.awakeningName} (Space / R)`}
                className="group relative z-10 -mt-5 flex w-[112px] cursor-pointer flex-col items-center transition active:scale-95"
              >
                <div
                  className={`relative flex h-[74px] w-[74px] items-center justify-center rounded-full border-2 transition ${
                    awakeningReady
                      ? 'gilded-awakening-blaze border-[#fef08a]'
                      : 'border-[#c69546] hover:border-[#f7de9a]'
                  }`}
                  style={{
                    background: awakeningReady
                      ? `radial-gradient(circle at 50% 42%, #fff3b0 0%, ${awakeningAccent} 48%, #58100c 88%, #1c0806 100%)`
                      : 'radial-gradient(circle at 50% 40%, #4d2210 0%, #1d0e09 68%, #0e0807 100%)',
                    boxShadow: awakeningReady
                      ? `0 0 26px ${awakeningAccent}aa, inset 0 0 18px rgba(255,245,200,0.45)`
                      : '0 8px 20px rgba(0,0,0,0.88), inset 0 0 14px rgba(0,0,0,0.75)',
                  }}
                >
                  {/* Blazing Molten Flame Halo Crest when Awakening Ready / Active */}
                  {awakeningReady && (
                    <svg
                      viewBox="0 0 96 96"
                      className="pointer-events-none absolute -inset-[11px] h-[96px] w-[96px] opacity-90"
                      aria-hidden="true"
                    >
                      <path
                        d="M48 2C52 10 58 8 61 15C68 12 72 19 73 25C82 26 84 35 82 42C90 46 89 55 83 60C87 68 81 76 74 77C74 85 65 89 58 86C54 93 43 93 38 86C31 89 22 85 22 77C15 76 9 68 13 60C7 55 6 46 14 42C12 35 14 26 23 25C24 19 28 12 35 15C38 8 44 10 48 2Z"
                        fill="none"
                        stroke="#fb923c"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <circle
                        cx="48"
                        cy="48"
                        r="41"
                        fill="none"
                        stroke="#fde68a"
                        strokeWidth="1.2"
                        strokeDasharray="6 4"
                        opacity="0.75"
                      />
                    </svg>
                  )}
                  {/* Circular Charge Progress Ring */}
                  <svg
                    viewBox="0 0 74 74"
                    className="pointer-events-none absolute -inset-[2px] h-[74px] w-[74px] -rotate-90"
                    aria-hidden="true"
                  >
                    <circle
                      cx="37"
                      cy="37"
                      r={awakeningRingRadius}
                      fill="none"
                      stroke="rgba(18, 12, 9, 0.75)"
                      strokeWidth="3.5"
                    />
                    <circle
                      cx="37"
                      cy="37"
                      r={awakeningRingRadius}
                      fill="none"
                      stroke={awakeningReady ? '#fef08a' : awakeningAccent}
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeDasharray={awakeningRingCirc}
                      strokeDashoffset={awakeningDashOffset}
                    />
                  </svg>

                  {/* Center Dragon Awakening Icon */}
                  <GildedIcon
                    name="awakening"
                    className={`h-10 w-10 transition-transform ${
                      awakeningReady ? 'scale-105' : 'opacity-85 group-hover:opacity-100'
                    }`}
                    glow={awakeningReady}
                  />

                  {/* Numeric Charge / Active Timer Pill inside Top Rim */}
                  <span className="gilded-num absolute -top-2 rounded-full border border-[#f5d589]/80 bg-[#180d09]/95 px-1.5 py-[0.5px] font-mono text-[9px] font-black text-[#fde68a] shadow">
                    {skills.awakeningActive
                      ? `${skills.awakeningRemaining.toFixed(1)}s`
                      : awakeningReady
                        ? 'MAX'
                        : `${Math.floor(awakeningPct)}%`}
                  </span>
                </div>

                {/* Keycap & Awakening Skill Name */}
                <span className="-mt-2.5 z-20 rounded border border-[#f5d589] bg-gradient-to-b from-[#332013] to-[#140c08] px-2.5 py-[0.5px] font-mono text-[9.5px] font-black tracking-wider text-[#fff2c6] shadow">
                  SPACE
                </span>
                <span className="gilded-text-shadow-lg mt-0.5 max-w-[116px] truncate text-[10.5px] font-black text-[#fde68a]">
                  {skills.awakeningName}
                </span>
              </button>
            </div>

            {/* Gilded Hexagonal Active Dark Gold Set Resonance Badge (Gracefully hidden if no set equipped) */}
            {topActiveSet && (
              <button
                type="button"
                data-ui-interactive="true"
                onClick={onToggleEquipment}
                title={`当前激活套装：${topActiveSet.name} (${topActiveSet.equippedCount}/${topActiveSet.maxPieces}) — 点击查看套装效果`}
                className="gilded-panel pointer-events-auto group mb-1 flex cursor-pointer flex-col items-center rounded-xl border-[#d6a954]/85 px-2.5 py-1.5 transition hover:border-[#fef08a] hover:brightness-115 active:translate-y-[1px]"
              >
                {/* Miniature Glowing Hexagonal Crest */}
                <div className="relative flex h-8 w-8 items-center justify-center">
                  <svg viewBox="0 0 36 36" className="h-8 w-8" aria-hidden="true">
                    <polygon
                      points="18,2 32,10 32,26 18,34 4,26 4,10"
                      fill="#26160c"
                      stroke={hexToCss(DARKGOLD_SET_META[topActiveSet.setId].themeColor)}
                      strokeWidth="2.2"
                    />
                    <polygon
                      points="18,6 28,12 28,24 18,30 8,24 8,12"
                      fill={`${hexToCss(DARKGOLD_SET_META[topActiveSet.setId].themeColor)}2e`}
                      stroke="#fde68a"
                      strokeWidth="0.9"
                    />
                  </svg>
                  <GildedIcon
                    name="crown"
                    className="absolute h-4 w-4"
                    glow={topActiveSet.awakeningUnlocked}
                  />
                </div>
                <span className="mt-0.5 max-w-[74px] truncate text-[10px] leading-tight font-extrabold text-[#f7de9a]">
                  {topActiveSet.name.replace(/武装$|财宝套$/, '')}
                </span>
                <span className="gilded-num font-mono text-[11px] leading-tight font-black text-amber-300">
                  {topActiveSet.equippedCount}/{topActiveSet.maxPieces}
                </span>
              </button>
            )}
          </div>

          {/* Subtle Engraved Control Hint Strip */}
          <div className="rounded-full border border-[#7c5a2b]/30 bg-[#0d0907]/75 px-3 py-[2px] text-[9.5px] text-[#9b896f]">
            {isTown
              ? 'WASD 走近主城设施按 F 交互 · 广场木桩可随时测伤蓄满觉醒 · B 换装'
              : 'WASD 移动 · 左键/J 手动攻击(+10%攻速) · 右键/Shift 闪避 · Q 战技 · Space 觉醒 · B 换装'}
          </div>
        </div>
      </div>
    );
  },
);

HudOverlay.displayName = 'HudOverlay';
