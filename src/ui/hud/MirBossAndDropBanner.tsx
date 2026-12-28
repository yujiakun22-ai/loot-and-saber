import React from 'react';
import { RARITY_CONFIG } from '../../config/constants';
import type { EnemyTier, LootBannerEvent } from '../../types';
import { GildedIcon } from '../gildedChrome';
import { formatMirExact } from '../itemVisuals';

export interface MirBossSnapshot {
  name: string;
  hp: number;
  maxHp: number;
  tier: EnemyTier;
  phase: number;
}

export interface MirBossAndDropBannerProps {
  boss: MirBossSnapshot | null;
  recentBanners: readonly LootBannerEvent[];
}

/**
 * Top-Center Ornate Dragon-Horned Boss Crest Bar & Server-Wide Epic Drop Announcement Banner.
 */
export const MirBossAndDropBanner: React.FC<MirBossAndDropBannerProps> = React.memo(
  ({ boss, recentBanners }) => {
    const showBoss = boss !== null && boss.tier !== 'dummy';
    const visibleBanners = recentBanners.slice(-2);

    if (!showBoss && visibleBanners.length === 0) {
      return null;
    }

    const hpPct = showBoss
      ? Math.max(0, Math.min(100, (boss.hp / Math.max(1, boss.maxHp)) * 100))
      : 0;
    const bossTag = showBoss
      ? boss.tier === 'boss'
        ? `终极教主 · 阶段${boss.phase}`
        : '变异精英护法'
      : '';

    return (
      <div className="hud-cluster pointer-events-none absolute top-2.5 left-1/2 flex w-[488px] max-w-[44vw] -translate-x-1/2 flex-col items-center gap-1.5">
        {/* Ornate Dragon-Horned Boss HP Crest Bar */}
        {showBoss && (
          <div className="relative flex w-full flex-col items-center">
            {/* Boss Name Title Plate above HP Trough */}
            <div className="z-20 -mb-1 flex items-center gap-2 rounded-t-lg border border-b-0 border-[#dca94c]/80 bg-[linear-gradient(180deg,rgba(36,18,16,0.96)_0%,rgba(16,9,10,0.96)_100%)] px-4 py-0.5 shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
              <GildedIcon name="crown" className="h-3.5 w-3.5" glow />
              <span className="gilded-title max-w-[260px] truncate text-[13px] font-black tracking-wider text-[#fff2cc]">
                {boss.name}
              </span>
              <span className="rounded border border-rose-400/55 bg-rose-950/85 px-1.5 py-[0.5px] text-[9.5px] font-extrabold text-rose-200">
                {bossTag}
              </span>
            </div>

            {/* Dragon-Horned Forged Bar */}
            <div className="relative flex w-full items-center">
              {/* Left Roaring Dragon Horn Medallion */}
              <svg
                viewBox="0 0 42 40"
                className="z-10 -mr-2 h-[38px] w-[40px] shrink-0"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="bossHornGold" x1="2" y1="2" x2="40" y2="38" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#fff3bf" />
                    <stop offset="50%" stopColor="#d99f3e" />
                    <stop offset="100%" stopColor="#5e3a0e" />
                  </linearGradient>
                </defs>
                <path
                  d="M2 20L14 4L28 9L24 15L39 13V27L24 25L28 31L14 36L2 20Z"
                  fill="#231410"
                  stroke="url(#bossHornGold)"
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
                <polygon
                  points="13,20 21,13 27,20 21,27"
                  fill="#dc2626"
                  stroke="#ffe699"
                  strokeWidth="1"
                />
              </svg>

              {/* Central Molten Crimson HP Trough (GPU scaleX only!) */}
              <div className="relative flex-1 rounded-sm border-2 border-[#c89643] bg-[#120809]/96 p-[2.5px] shadow-[0_10px_28px_rgba(0,0,0,0.9),0_0_22px_rgba(220,38,38,0.34),inset_0_1px_0_rgba(255,238,186,0.35)]">
                <div className="relative h-[22px] w-full overflow-hidden rounded-[2px] bg-[#090405] shadow-[inset_0_2px_8px_rgba(0,0,0,0.95)]">
                  <div
                    className="relative h-full w-full origin-left bg-gradient-to-r from-[#6e0b14] via-[#d91c2b] to-[#ff6b2b] will-change-transform"
                    style={{ transform: `scaleX(${hpPct / 100})` }}
                  >
                    <div className="h-[38%] w-full bg-gradient-to-b from-amber-100/32 to-transparent" />
                  </div>

                  {/* Centered Million-Scale HP Readout */}
                  <div className="gilded-num gilded-text-shadow-lg absolute inset-0 flex items-center justify-center px-3 font-mono text-[11px] font-black tracking-wide text-[#fff7e6]">
                    {formatMirExact(Math.ceil(boss.hp))} / {formatMirExact(Math.ceil(boss.maxHp))} (
                    {Math.round(hpPct)}%)
                  </div>
                </div>
              </div>

              {/* Right Dragon Horn Finial */}
              <svg
                viewBox="0 0 42 40"
                className="z-10 -ml-2 h-[38px] w-[40px] shrink-0 -scale-x-100"
                aria-hidden="true"
              >
                <path
                  d="M2 20L14 4L28 9L24 15L39 13V27L24 25L28 31L14 36L2 20Z"
                  fill="#231410"
                  stroke="url(#bossHornGold)"
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
                <polygon
                  points="13,20 21,13 27,20 21,27"
                  fill="#dc2626"
                  stroke="#ffe699"
                  strokeWidth="1"
                />
              </svg>
            </div>
          </div>
        )}

        {/* Server-Wide Epic Drop Announcement Banners */}
        {visibleBanners.length > 0 && (
          <div className="flex w-full flex-col items-center gap-1">
            {visibleBanners.map((banner) => {
              const cfg = RARITY_CONFIG[banner.rarity];
              const isPrismatic = banner.rarity === 'darkgold';
              const isCrimson = banner.rarity === 'red';

              return (
                <div
                  key={banner.id}
                  className={`relative flex max-w-full items-center gap-2 rounded-md px-5 py-1 text-[11.5px] font-black tracking-wide ${
                    isPrismatic ? 'ciying-prismatic-banner' : 'border shadow-[0_6px_22px_rgba(0,0,0,0.88)]'
                  }`}
                  style={
                    isPrismatic
                      ? undefined
                      : {
                          color: cfg.colorHex,
                          borderColor: `${cfg.colorHex}bb`,
                          background: isCrimson
                            ? 'linear-gradient(90deg, rgba(22,8,12,0.5) 0%, rgba(108,14,34,0.94) 20%, rgba(28,10,16,0.97) 50%, rgba(108,14,34,0.94) 80%, rgba(22,8,12,0.5) 100%)'
                            : `linear-gradient(90deg, rgba(14,10,10,0.4) 0%, rgba(22,16,14,0.95) 18%, ${cfg.colorHex}2b 50%, rgba(22,16,14,0.95) 82%, rgba(14,10,10,0.4) 100%)`,
                        }
                  }
                >
                  <GildedIcon
                    name={isPrismatic ? 'star' : 'sparkles'}
                    className="h-3.5 w-3.5 shrink-0"
                    glow={isPrismatic || isCrimson}
                  />
                  <span
                    className={`gilded-title truncate ${
                      isPrismatic ? 'text-[#fff3b0]' : ''
                    }`}
                  >
                    {banner.text.startsWith('★') ? banner.text : `★ 极品爆装：${banner.text}`}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  },
);

MirBossAndDropBanner.displayName = 'MirBossAndDropBanner';
