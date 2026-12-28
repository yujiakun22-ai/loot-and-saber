import React, { useMemo } from 'react';
import {
  CHAPTER_CONFIG,
  DARKGOLD_SET_META,
  DIFFICULTY_CONFIG,
  DRAGON_STAGE_NAMES,
} from '../../config/constants';
import type { DragonStage, UiSnapshot } from '../../types';
import { hexToCss } from '../../utils/math';
import type { TownModalTab } from '../TownModals';
import { GildedButton, GildedIcon, GildedPanel } from '../gildedChrome';
import {
  formatMirWan,
  getMirCombatPower,
  getMirHeroTitle,
} from '../itemVisuals';

export interface MirPowerCrownBadgeProps {
  snapshot: UiSnapshot;
  onToggleEquipment: () => void;
  onOpenTownTab?: (tab: TownModalTab) => void;
}

const DRAGON_STAGE_COLORS: Readonly<Record<DragonStage, string>> = {
  1: '#4ade80',
  2: '#00e5ff',
  3: '#c084fc',
  4: '#ffd700',
};

/**
 * Top-Left Scheme M3 Dragon Crown Combat Power Badge + Shanda Crown Title + Town Quick-Nav.
 */
export const MirPowerCrownBadge: React.FC<MirPowerCrownBadgeProps> = React.memo(
  ({ snapshot, onToggleEquipment, onOpenTownTab }) => {
    const isTown = snapshot.mode === 'town';
    const isEndless = snapshot.mode === 'endless';
    const combatPower = getMirCombatPower(snapshot);
    const rawTitle = getMirHeroTitle(snapshot);
    const cleanTitle = rawTitle.replace(/^[👑★☆\s]+/u, '');
    const isSupremeCrown = rawTitle.includes('皇冠') || rawTitle.includes('开天');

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

    const chapterCfg = CHAPTER_CONFIG[snapshot.chapterId];
    const diffCfg = DIFFICULTY_CONFIG[snapshot.difficulty];
    const { dragonPet } = snapshot;
    const beastColor = DRAGON_STAGE_COLORS[dragonPet.stage];

    return (
      <div className="hud-cluster pointer-events-auto absolute top-2.5 left-2.5 flex max-w-[440px] flex-col gap-1.5">
        {/* Main Embossed Roaring-Dragon Combat Power Plaque */}
        <div className="relative flex items-center">
          {/* Sculpted Golden Dragon Crest Medallion */}
          <button
            type="button"
            data-ui-interactive="true"
            onClick={onToggleEquipment}
            title="点击打开传奇人物内观神装台 (快捷键 B)"
            className="group relative z-10 flex h-[64px] w-[64px] shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-[#ffe28a] bg-[radial-gradient(circle_at_35%_28%,#5a2810_0%,#21100a_65%,#0d0807_100%)] shadow-[0_6px_18px_rgba(0,0,0,0.88),0_0_16px_rgba(245,158,11,0.38),inset_0_1px_0_rgba(255,248,214,0.65)] transition hover:scale-105"
          >
            <svg viewBox="0 0 64 64" className="h-[54px] w-[54px]" aria-hidden="true">
              <defs>
                <linearGradient id="mirCrestDragonGold" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#fff7d1" />
                  <stop offset="42%" stopColor="#f0b949" />
                  <stop offset="82%" stopColor="#a66718" />
                  <stop offset="100%" stopColor="#4f2d08" />
                </linearGradient>
              </defs>
              {/* Outer Beveled Filigree Ring */}
              <circle cx="32" cy="32" r="28" fill="none" stroke="url(#mirCrestDragonGold)" strokeWidth="2.2" />
              <circle cx="32" cy="32" r="24.2" fill="none" stroke="#ff2e63" strokeOpacity="0.45" strokeWidth="1" />
              {/* Embossed Roaring Imperial Dragon Head */}
              <path
                d="M13 44C12.5 33 17 22 27 17.5L22.5 8.5L32.5 14.5L43 9L40 19C46.5 22.8 49.5 29 48.2 35.5L40 38.5L44 43.8L33 49.5L22 47.8L17 51.2L13 44Z"
                fill="url(#mirCrestDragonGold)"
                stroke="#1d1006"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              {/* Dragon Horn & Mane Highlights */}
              <path
                d="M20 39C22.5 30 28 24 37 21.8L41 28L32 32.5L36 39.5L26 42.5L20 39Z"
                fill="#fff6cc"
                opacity="0.38"
              />
              {/* Blazing Ruby Dragon Eye */}
              <polygon points="34,26.5 41.5,25.2 38.5,30" fill="#ff1e56" />
              <circle cx="37.8" cy="27.2" r="1.2" fill="#fffbeb" />
            </svg>
          </button>

          {/* Wing-Tipped Obsidian-Gold Power & Crown Title Banner */}
          <div className="gilded-panel -ml-4 flex min-w-0 flex-1 items-center gap-2 rounded-r-xl rounded-l-md py-1.5 pr-2.5 pl-6">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              {/* Bold Glowing Million-Scale Combat Power Line */}
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-1.5">
                  <span className="gilded-title text-xs font-black tracking-wider text-[#f3ca74]">
                    战力
                  </span>
                  <span
                    data-testid="mir-combat-power"
                    className="gilded-num mir-power-text text-[21px] leading-none font-black tracking-tight"
                  >
                    {formatMirWan(combatPower, 1)}
                  </span>
                </div>

                <span
                  title={`峰值秒伤: ${formatMirWan(snapshot.dpsMeter.peakDps, 1)}`}
                  className="gilded-num inline-flex shrink-0 items-center gap-0.5 text-[10px] font-bold text-[#d8c4a0]"
                >
                  <GildedIcon name="dps" className="h-3 w-3" />
                  <span>秒伤 {formatMirWan(snapshot.dpsMeter.currentDps, 1)}</span>
                </span>
              </div>

              {/* Shanda Crown Title Pill + Active Set Counter */}
              <div className="flex flex-wrap items-center gap-1">
                <span
                  className={`inline-flex items-center gap-1 rounded px-1.5 py-[1px] text-[10px] font-black ${
                    isSupremeCrown
                      ? 'ciying-prismatic-socket text-[#fff6c4]'
                      : 'border border-[#dca94c]/65 bg-[#261910]/90 text-[#ffe299]'
                  }`}
                >
                  <GildedIcon name="crown" className="h-3 w-3" glow={isSupremeCrown} />
                  <span className="truncate">{cleanTitle}</span>
                </span>

                {topActiveSet ? (
                  <button
                    type="button"
                    data-ui-interactive="true"
                    onClick={onToggleEquipment}
                    className="gilded-num inline-flex cursor-pointer items-center gap-1 rounded border px-1.5 py-[1px] text-[10px] font-black transition hover:brightness-115"
                    style={{
                      color: '#fff2bd',
                      borderColor: `${hexToCss(DARKGOLD_SET_META[topActiveSet.setId].themeColor)}99`,
                      backgroundColor: 'rgba(42, 18, 24, 0.85)',
                    }}
                  >
                    <span className="max-w-[96px] truncate">
                      {DARKGOLD_SET_META[topActiveSet.setId].name.split('·')[0]}
                    </span>
                    <span className="text-[#00f0ff]">
                      {topActiveSet.equippedCount}/{topActiveSet.maxPieces}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    data-ui-interactive="true"
                    onClick={onToggleEquipment}
                    className="cursor-pointer rounded border border-[#755529]/50 bg-[#17110e]/85 px-1.5 py-[1px] text-[9.5px] font-semibold text-[#a89478] hover:border-[#dca94c]/75 hover:text-[#ffe699]"
                  >
                    散人打宝装
                  </button>
                )}
              </div>
            </div>

            {/* Divine Beast Mini Medallion */}
            <button
              type="button"
              data-ui-interactive="true"
              onClick={() => onOpenTownTab?.('dragon')}
              title={`点击打开圣龙神兽驯养 (${dragonPet.stage}阶·${DRAGON_STAGE_NAMES[dragonPet.stage]} Lv.${dragonPet.level})`}
              className="group flex shrink-0 cursor-pointer flex-col items-center rounded-lg border border-[#8c6630]/55 bg-[#150f0d]/90 px-1.5 py-1 transition hover:border-[#ffe066]"
            >
              <div className="flex items-center gap-1">
                <GildedIcon name="dragon" className="h-3.5 w-3.5" glow={dragonPet.stage >= 3} />
                <span
                  className="gilded-num text-[10px] font-black"
                  style={{ color: beastColor }}
                >
                  {dragonPet.stage}阶圣兽
                </span>
              </div>
              <span className="max-w-[68px] truncate text-[9px] font-bold text-[#d8c4a3]">
                {DRAGON_STAGE_NAMES[dragonPet.stage].replace(/^\d阶·/, '')}
              </span>
            </button>
          </div>
        </div>

        {/* Sub-Strip: Mengzhong Town 5-NPC Quick Bar OR Active Holy Ground / Endless Plaque */}
        {isTown && onOpenTownTab ? (
          <GildedPanel
            variant="iron"
            data-testid="town-quick-nav"
            className="flex flex-wrap items-center gap-1 rounded-lg px-2 py-1"
          >
            <GildedButton
              variant="gold"
              size="xs"
              data-testid="town-nav-portal"
              onClick={() => onOpenTownTab('portal')}
              className="px-2 py-0.5 text-[10.5px]"
            >
              <GildedIcon name="portal" className="h-3 w-3" />
              <span>激情打宝</span>
            </GildedButton>
            <GildedButton
              variant="iron"
              size="xs"
              data-testid="town-nav-blacksmith"
              onClick={() => onOpenTownTab('blacksmith')}
              className="px-1.5 py-0.5 text-[10.5px]"
            >
              <GildedIcon name="blacksmith" className="h-3 w-3" />
              <span>皇冠强化</span>
            </GildedButton>
            <GildedButton
              variant="iron"
              size="xs"
              data-testid="town-nav-blindbox"
              onClick={() => onOpenTownTab('blindbox')}
              className="border-pink-400/55 px-1.5 py-0.5 text-[10.5px] text-pink-200 hover:border-pink-300"
            >
              <GildedIcon name="blindbox" className="h-3 w-3" />
              <span>天关寻宝</span>
            </GildedButton>
            <GildedButton
              variant="prismatic"
              size="xs"
              data-testid="town-nav-altar"
              onClick={() => onOpenTownTab('altar')}
              className="px-1.5 py-0.5 text-[10.5px]"
            >
              <GildedIcon name="altar" className="h-3 w-3" />
              <span>在线合成</span>
            </GildedButton>
            <GildedButton
              variant="emerald"
              size="xs"
              data-testid="town-nav-dragon"
              onClick={() => onOpenTownTab('dragon')}
              className="px-1.5 py-0.5 text-[10.5px]"
            >
              <GildedIcon name="dragon" className="h-3 w-3" />
              <span>圣龙使</span>
            </GildedButton>
          </GildedPanel>
        ) : isEndless ? (
          <div className="gilded-panel flex items-center justify-between gap-2 rounded-lg px-2.5 py-1 text-[10.5px]">
            <div className="flex min-w-0 items-center gap-1.5">
              <GildedIcon name="portal" className="h-3.5 w-3.5" glow />
              <span
                data-testid="endless-floor-badge"
                className="truncate font-black text-[#e9d5ff]"
              >
                疯狂打宝·通天幻境 第 B{snapshot.endlessFloor} 层
              </span>
              <span className="gilded-num shrink-0 rounded border border-amber-400/50 bg-amber-950/75 px-1.5 py-[0.5px] text-[9.5px] font-bold text-[#ffe680]">
                最高 B{snapshot.highestEndlessFloor}F
              </span>
            </div>
            {snapshot.room && (
              <span className="gilded-num shrink-0 text-[10px] font-extrabold text-emerald-300">
                {snapshot.room.cleared ? '本层清空' : `妖魔 ${snapshot.room.enemiesRemaining}`}
              </span>
            )}
          </div>
        ) : (
          <div className="gilded-panel flex items-center justify-between gap-2 rounded-lg px-2.5 py-1 text-[10.5px]">
            <div className="flex min-w-0 items-center gap-1.5">
              <GildedIcon name="sword" className="h-3.5 w-3.5" />
              <span className="truncate font-extrabold text-[#ffe8b3]">
                {chapterCfg.name}
              </span>
              <span
                className="shrink-0 rounded border px-1.5 py-[0.5px] text-[9.5px] font-black"
                style={{
                  color: diffCfg.colorHex,
                  borderColor: `${diffCfg.colorHex}66`,
                  backgroundColor: `${diffCfg.colorHex}1c`,
                }}
              >
                {diffCfg.label} · {diffCfg.dropRateMultiplier.toFixed(1)}x爆率
              </span>
            </div>
            {snapshot.room && (
              <span className="gilded-num shrink-0 text-[10px] font-bold text-[#d5c29c]">
                殿 {snapshot.room.index + 1}/{snapshot.room.totalRooms}
              </span>
            )}
          </div>
        )}
      </div>
    );
  },
);

MirPowerCrownBadge.displayName = 'MirPowerCrownBadge';
