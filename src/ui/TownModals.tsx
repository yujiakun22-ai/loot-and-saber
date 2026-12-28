import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  CHAPTER_CONFIG,
  CHAPTER_ORDER,
  DARKGOLD_SET_META,
  DIFFICULTY_CONFIG,
  DRAGON_STAGE_NAMES,
  EQUIP_SLOTS,
  GAMBLE_PITY_MAX,
  RARITY_CONFIG,
  SLOT_LABELS,
} from '../config/constants';
import { DARKGOLD_SET_TEMPLATES, getSetTierSummaries } from '../loot';
import type {
  DarkGoldSetId,
  DifficultyId,
  DragonStage,
  DungeonChapterId,
  EquipSlot,
  ItemInstance,
  RarityTier,
  UiSnapshot,
} from '../types';
import { formatCompactNumber, hexToCss } from '../utils/math';
import {
  GildedButton,
  GildedDivider,
  GildedIcon,
  GildedPanel,
  type GildedIconName,
} from './gildedChrome';
import { ItemTooltip } from './ItemTooltip';
import {
  I3RarityCornerFrame,
  ItemIconSvg,
  getRarityCardStyle,
  itemToIconProps,
} from './itemVisuals';

export type TownModalTab = 'portal' | 'blacksmith' | 'blindbox' | 'altar' | 'dragon';

export interface BlindBoxRevealResult {
  items: ItemInstance[];
  triggeredPity: boolean;
  count: 1 | 10;
  timestamp: number;
}

export interface SlotEnhanceCostPreview {
  gold: number;
  dust: number;
}

export interface SlotEnhanceBonusPreview {
  flatAttack: number;
  flatDefense: number;
  flatHp: number;
  pctMultiplier: number;
}

export interface DarkGoldCraftCostPreview {
  shards: number;
  gold: number;
}

export interface TownEconomyHelpers {
  getSlotEnhanceCost: (currentLevel: number, times?: 1 | 5) => SlotEnhanceCostPreview;
  getSlotEnhanceBonus: (slot: EquipSlot, level: number) => SlotEnhanceBonusPreview;
  getBlindBoxCost: (count: 1 | 10, targetSlot?: EquipSlot, itemLevel?: number) => number;
  getDarkGoldCraftCost: (setId: DarkGoldSetId) => DarkGoldCraftCostPreview;
}

export interface TownModalsProps {
  activeTab: TownModalTab | null;
  snapshot: UiSnapshot;
  economy: TownEconomyHelpers;
  blindBoxReveal: BlindBoxRevealResult | null;
  onSelectTab: (tab: TownModalTab) => void;
  onClose: () => void;
  onEnterDungeon: (chapterId: DungeonChapterId, difficulty: DifficultyId) => void;
  onEnterEndless?: (startFloor?: number) => void;
  onEnhanceSlot: (slot: EquipSlot, times: 1 | 5) => void;
  onOpenBlindBox: (count: 1 | 10, targetSlot?: EquipSlot) => void;
  onDismissBlindBoxReveal: () => void;
  onCraftDarkGoldPiece: (setId: DarkGoldSetId, slot: EquipSlot) => void;
  onFeedDragonJunk: (maxRarity: RarityTier) => void;
  onEquipItem: (uid: string) => void;
  onEquipBestAll: () => void;
}

const DIFFICULTY_ORDER: readonly DifficultyId[] = ['normal', 'hard', 'nightmare', 'abyss'];

const DARKGOLD_SET_ORDER: readonly DarkGoldSetId[] = [
  'dragon_sovereign',
  'astral_saber',
  'celestial_lotus',
  'asgard_thunder',
  'abyss_reaper',
  'greed_dragon',
];

const TAB_CONFIG: readonly { id: TownModalTab; icon: GildedIconName; label: string }[] = [
  { id: 'portal', icon: 'portal', label: '传送门出征' },
  { id: 'blacksmith', icon: 'blacksmith', label: '无损槽位强化' },
  { id: 'blindbox', icon: 'blindbox', label: '神秘十连盲盒' },
  { id: 'altar', icon: 'altar', label: '暗金碎片祭坛' },
  { id: 'dragon', icon: 'dragon', label: '随行小龙养成' },
];

const DRAGON_STAGE_DETAILS: Readonly<
  Record<DragonStage, { color: string; glow: string; desc: string; breath: string }>
> = {
  1: {
    color: '#4ade80',
    glow: 'rgba(74,222,128,0.45)',
    desc: '自动拾取周围金币与装备，战斗中偶发小火球补刀。',
    breath: '幼龙火球 (自动)',
  },
  2: {
    color: '#38bdf8',
    glow: 'rgba(56,189,248,0.5)',
    desc: '全房间瞬吸战利品！每 6 秒喷吐宽幅扇形龙息清小怪。',
    breath: '扇形亚龙吐息 (6s)',
  },
  3: {
    color: '#fb923c',
    glow: 'rgba(251,146,60,0.55)',
    desc: '穿透烈焰真龙吐息！常驻 +15% 全装备爆率光环。',
    breath: '穿透真龙炎息 + 爆率光环',
  },
  4: {
    color: '#f59e0b',
    glow: 'rgba(245,158,11,0.78)',
    desc: '究极星辰彩金神龙！全屏龙吟增伤 + 击杀 BOSS 额外爆出「龙之珍藏宝箱」！',
    breath: '星辰彩金龙息 + BOSS珍藏宝箱',
  },
};

const LockSigil: React.FC<{ className?: string }> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={`inline-block shrink-0 ${className}`}
    aria-hidden="true"
  >
    <path
      d="M7.5 10.5V7.8C7.5 5.2 9.5 3.4 12 3.4C14.5 3.4 16.5 5.2 16.5 7.8V10.5"
      stroke="#b6915a"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
    <rect
      x="5.2"
      y="10.2"
      width="13.6"
      height="10.4"
      rx="2"
      fill="#2b1e15"
      stroke="#b6915a"
      strokeWidth="1.6"
    />
    <circle cx="12" cy="14.8" r="1.4" fill="#e6be6c" />
    <path d="M12 16.2V18" stroke="#e6be6c" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

const UpTrendArrow: React.FC<{ className?: string }> = ({ className = 'h-2.5 w-2.5' }) => (
  <svg
    viewBox="0 0 10 10"
    className={`inline-block shrink-0 ${className}`}
    fill="currentColor"
    aria-hidden="true"
  >
    <polygon points="5,1.2 9.2,8.4 0.8,8.4" />
  </svg>
);

const DragonStageEmblem: React.FC<{ stage: DragonStage; className?: string }> = React.memo(
  ({ stage, className = 'h-20 w-20' }) => {
    const info = DRAGON_STAGE_DETAILS[stage];
    const starCoords = [
      { cx: 14, cy: 13 },
      { cx: 23, cy: 7 },
      { cx: 32, cy: 5 },
      { cx: 41, cy: 7 },
      { cx: 50, cy: 13 },
    ];
    return (
      <svg
        viewBox="0 0 64 64"
        className={className}
        style={{ filter: `drop-shadow(0 0 14px ${info.glow})` }}
        aria-hidden="true"
      >
        {/* Outer gilded aura ring for Stage 3/4 */}
        {stage >= 3 && (
          <circle
            cx="32"
            cy="34"
            r="27"
            fill="none"
            stroke={stage === 4 ? '#fde68a' : info.color}
            strokeWidth={stage === 4 ? '2.2' : '1.5'}
            strokeDasharray={stage === 4 ? '5 3.5' : 'none'}
            opacity="0.72"
          />
        )}
        {/* Stage 4 orbiting 5 golden stars (matching Proposal 1 golden companion) */}
        {stage === 4 &&
          starCoords.map((pt, i) => (
            <polygon
              key={i}
              points={`${pt.cx},${pt.cy - 2.6} ${pt.cx + 0.8},${pt.cy - 0.8} ${pt.cx + 2.6},${pt.cy} ${pt.cx + 0.8},${pt.cy + 0.8} ${pt.cx},${pt.cy + 2.6} ${pt.cx - 0.8},${pt.cy + 0.8} ${pt.cx - 2.6},${pt.cy} ${pt.cx - 0.8},${pt.cy - 0.8}`}
              fill="#fef08a"
              stroke="#b45309"
              strokeWidth="0.45"
            />
          ))}
        {/* Wings */}
        <path
          d={
            stage === 1
              ? 'M20 37 C12 31 10 36 15 43 Z M44 37 C52 31 54 36 49 43 Z'
              : 'M22 35 C9 18 4 23 9 34 C6 38 11 44 21 41 Z M42 35 C55 18 60 23 55 34 C58 38 53 44 43 41 Z'
          }
          fill={info.color}
          stroke={stage === 4 ? '#fef08a' : '#1c120b'}
          strokeWidth="1.2"
          opacity="0.92"
        />
        {/* Body */}
        <ellipse
          cx="32"
          cy="41"
          rx="11"
          ry="12"
          fill={info.color}
          stroke="#1b110a"
          strokeWidth="2"
        />
        {/* Belly gold plating for Stage 2+ */}
        {stage >= 2 && (
          <ellipse cx="32" cy="43" rx="6.2" ry="7.2" fill="#fef3c7" opacity="0.55" />
        )}
        {/* Eggshell bottom for Stage 1 */}
        {stage === 1 && (
          <path
            d="M20 44 L25 48 L29 43 L34 48 L39 43 L44 45 C43 54 21 54 20 44 Z"
            fill="#fef3c7"
            stroke="#b45309"
            strokeWidth="1.5"
          />
        )}
        {/* Head & Horns */}
        <circle cx="32" cy="27" r="10.5" fill={info.color} stroke="#1b110a" strokeWidth="2" />
        {stage >= 2 && (
          <>
            <path
              d="M24 20 L17.5 11 L28 17 Z"
              fill={stage === 4 ? '#fef08a' : '#f7e7c8'}
              stroke="#5c3610"
              strokeWidth="0.9"
            />
            <path
              d="M40 20 L46.5 11 L36 17 Z"
              fill={stage === 4 ? '#fef08a' : '#f7e7c8'}
              stroke="#5c3610"
              strokeWidth="0.9"
            />
          </>
        )}
        {/* Crown jewel for Stage 4 */}
        {stage === 4 && (
          <polygon
            points="32,10 36,16.5 32,20.5 28,16.5"
            fill="#fef08a"
            stroke="#ffffff"
            strokeWidth="1"
          />
        )}
        {/* Expressive Eyes */}
        <circle cx="28" cy="27" r="2.3" fill="#180d07" />
        <circle cx="36" cy="27" r="2.3" fill="#180d07" />
        <circle cx="28.7" cy="26.2" r="0.9" fill="#ffffff" />
        <circle cx="36.7" cy="26.2" r="0.9" fill="#ffffff" />
      </svg>
    );
  },
);
DragonStageEmblem.displayName = 'DragonStageEmblem';

/**
 * Dark Gilded Forge Safe-Town Sanctuary Hub modal suite:
 * Expedition Portal, Lossless Forge Blacksmith, Mystery 10x Blind Box,
 * Dark Gold Relic Altar, and 4-Stage Dragon Sanctuary.
 */
export const TownModals: React.FC<TownModalsProps> = React.memo(
  ({
    activeTab,
    snapshot,
    economy,
    blindBoxReveal,
    onSelectTab,
    onClose,
    onEnterDungeon,
    onEnterEndless,
    onEnhanceSlot,
    onOpenBlindBox,
    onDismissBlindBoxReveal,
    onCraftDarkGoldPiece,
    onFeedDragonJunk,
    onEquipItem,
    onEquipBestAll,
  }) => {
    const [selectedChapter, setSelectedChapter] = useState<DungeonChapterId>(
      snapshot.chapterId,
    );
    const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyId>(
      snapshot.difficulty,
    );
    const [blindBoxTargetSlot, setBlindBoxTargetSlot] = useState<EquipSlot | 'all'>('all');
    const [selectedAltarSet, setSelectedAltarSet] = useState<DarkGoldSetId>('dragon_sovereign');
    const [hoveredItem, setHoveredItem] = useState<{
      item: ItemInstance;
      left: number;
      x: number;
      y: number;
    } | null>(null);
    const revealTooltipRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
      if (!activeTab) {
        setHoveredItem(null);
      }
    }, [activeTab]);

    useLayoutEffect(() => {
      const el = revealTooltipRef.current;
      if (!hoveredItem || !el || typeof window === 'undefined') return;
      const margin = 12;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const rect = el.getBoundingClientRect();

      let left = hoveredItem.x + margin;
      if (left + rect.width > vw - margin) {
        left = Math.max(margin, hoveredItem.left - rect.width - margin);
      }
      left = Math.max(margin, Math.min(vw - margin - rect.width, left));

      let top = hoveredItem.y - margin;
      if (top + rect.height > vh - margin) {
        top = vh - margin - rect.height;
      }
      top = Math.max(margin, top);

      el.style.left = `${Math.round(left)}px`;
      el.style.top = `${Math.round(top)}px`;
    }, [hoveredItem, snapshot.equipment, snapshot.enhancements, snapshot.playerStats.activeSets]);

    useEffect(() => {
      if (!snapshot.unlockedChapters.includes(selectedChapter)) {
        setSelectedChapter(snapshot.unlockedChapters[0] ?? 'ch1_goblin_mine');
      }
    }, [snapshot.unlockedChapters, selectedChapter]);

    if (!activeTab) {
      return null;
    }

    const endlessUnlocked =
      (snapshot.chapterSigils.ch5_dragon_sanctum ?? 0) > 0 ||
      snapshot.highestEndlessFloor > 0;

    const chapterCfg = CHAPTER_CONFIG[selectedChapter];
    const currentItemLevel = CHAPTER_CONFIG[snapshot.chapterId].baseItemLevel;
    const targetSlotArg = blindBoxTargetSlot === 'all' ? undefined : blindBoxTargetSlot;
    const singleBoxCost = economy.getBlindBoxCost(1, targetSlotArg, currentItemLevel);
    const tenBoxCost = economy.getBlindBoxCost(10, targetSlotArg, currentItemLevel);
    const pityPct = Math.min(100, (snapshot.gamblePity / GAMBLE_PITY_MAX) * 100);

    const altarMeta = DARKGOLD_SET_META[selectedAltarSet];
    const altarCost = economy.getDarkGoldCraftCost(selectedAltarSet);
    const altarActive = snapshot.playerStats.activeSets.find(
      (s) => s.setId === selectedAltarSet,
    );
    const altarEquippedCount = altarActive?.equippedCount ?? 0;

    const { dragonPet } = snapshot;
    const dragonXpPct =
      dragonPet.xpToNext > 0
        ? Math.min(100, (dragonPet.xp / dragonPet.xpToNext) * 100)
        : 100;

    const isSetSlotOwned = (setId: DarkGoldSetId, slot: EquipSlot): 'equipped' | 'bag' | 'none' => {
      if (snapshot.equipment[slot]?.setId === setId) return 'equipped';
      if (snapshot.inventory.some((it) => it.setId === setId && it.slot === slot)) return 'bag';
      return 'none';
    };

    return (
      <div
        data-ui-interactive="true"
        data-testid="town-modal"
        className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#060403]/82 p-4 backdrop-blur-sm"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) {
            onClose();
          }
        }}
      >
        <GildedPanel
          variant="modal"
          ornateCorners
          className="flex max-h-[91vh] w-[1100px] max-w-[96vw] flex-col overflow-hidden"
        >
          {/* Forged-Gold Top Sanctuary Chamber Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#8c6630]/45 bg-[linear-gradient(180deg,rgba(44,31,22,0.94)_0%,rgba(19,14,11,0.97)_100%)] px-4 py-2.5 shadow-[inset_0_1px_0_rgba(247,222,154,0.22)]">
            <div className="flex flex-wrap items-center gap-1.5">
              {TAB_CONFIG.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-ui-interactive="true"
                    data-town-tab={tab.id}
                    onClick={() => {
                      setHoveredItem(null);
                      onSelectTab(tab.id);
                    }}
                    className={`relative inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-extrabold transition-all duration-150 ${
                      isActive
                        ? 'border-[#f5d589]/85 bg-[linear-gradient(180deg,rgba(154,78,24,0.62)_0%,rgba(68,31,13,0.92)_100%)] text-[#fff3cc] shadow-[0_0_16px_rgba(214,169,84,0.34),inset_0_1px_0_rgba(255,248,215,0.45)]'
                        : 'border-[#6b4f27]/50 bg-[#1a130f]/85 text-[#b9a384] hover:border-[#c89643]/80 hover:bg-[#271c15] hover:text-[#f7de9a]'
                    }`}
                  >
                    <GildedIcon name={tab.icon} className="h-4 w-4" glow={isActive} />
                    <span className={isActive ? 'gilded-title' : ''}>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2.5 text-xs">
              <div className="gilded-inset flex items-center gap-3 rounded-lg px-3 py-1.5">
                <span className="gilded-num inline-flex items-center gap-1.5 font-mono font-bold text-[#f7de9a]">
                  <GildedIcon name="coin" className="h-3.5 w-3.5" />
                  <span>{formatCompactNumber(snapshot.gold)}</span>
                </span>
                <span className="h-3.5 w-px bg-[#8c6630]/40" aria-hidden="true" />
                <span className="gilded-num inline-flex items-center gap-1.5 font-mono font-bold text-purple-300">
                  <GildedIcon name="dust" className="h-3.5 w-3.5" />
                  <span>{formatCompactNumber(snapshot.dust)}</span>
                </span>
                <span className="h-3.5 w-px bg-[#8c6630]/40" aria-hidden="true" />
                <span className="gilded-num inline-flex items-center gap-1.5 font-mono font-bold text-amber-300">
                  <GildedIcon name="shard" className="h-3.5 w-3.5" />
                  <span>{formatCompactNumber(snapshot.darkGoldShards)}</span>
                </span>
              </div>

              <GildedButton variant="iron" size="xs" onClick={onClose}>
                <GildedIcon name="close" className="h-3.5 w-3.5 text-[#e8c67a]" />
                <span>关闭 (Esc)</span>
              </GildedButton>
            </div>
          </div>

          {/* ================= CHAMBER CONTENT ================= */}
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {/* ==================== 1. EXPEDITION WAR-TABLE PORTAL ==================== */}
            {activeTab === 'portal' && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_1fr]">
                {/* War-Table Chapter Selector */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <GildedIcon name="portal" className="h-4 w-4" glow />
                      <h3 className="gilded-title text-sm font-black text-[#f7de9a]">
                        远征战桌 · 选择地下城章节
                      </h3>
                    </div>
                    <span className="text-[11px] text-[#a69276]">
                      定向产出对应暗金史诗套装 · 阵亡零损失
                    </span>
                  </div>

                  <div className="space-y-2">
                    {CHAPTER_ORDER.map((chId) => {
                      const ch = CHAPTER_CONFIG[chId];
                      const unlocked = snapshot.unlockedChapters.includes(chId);
                      const sigilCount = snapshot.chapterSigils[chId] ?? 0;
                      const selected = selectedChapter === chId && unlocked;
                      const glowHex = hexToCss(ch.ambientGlowColor);

                      return (
                        <button
                          key={chId}
                          type="button"
                          data-ui-interactive="true"
                          data-chapter-id={chId}
                          data-chapter-locked={!unlocked ? 'true' : 'false'}
                          disabled={!unlocked}
                          onClick={() => {
                            if (unlocked) setSelectedChapter(chId);
                          }}
                          className={`relative flex w-full items-center justify-between gap-3 overflow-hidden rounded-xl border p-3 text-left transition-all duration-150 ${
                            !unlocked
                              ? 'gilded-inset cursor-not-allowed border-[#4a3620]/40 opacity-60'
                              : selected
                                ? 'cursor-pointer border-[#e9bd62] bg-[linear-gradient(105deg,rgba(124,52,18,0.42)_0%,rgba(28,20,15,0.96)_58%,rgba(168,118,44,0.18)_100%)] shadow-[0_0_20px_rgba(214,169,84,0.26),inset_0_1px_0_rgba(254,240,138,0.38)]'
                                : 'cursor-pointer border-[#755529]/55 bg-[linear-gradient(180deg,rgba(32,23,18,0.92)_0%,rgba(18,13,10,0.96)_100%)] hover:border-[#c89643]/85'
                          }`}
                        >
                          {/* Chapter Theme Left Accent Strip */}
                          <span
                            className="pointer-events-none absolute inset-y-2 left-0 w-1 rounded-r-full"
                            style={{ backgroundColor: unlocked ? glowHex : '#4b3b2c' }}
                            aria-hidden="true"
                          />

                          <div className="min-w-0 pl-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className="gilded-num rounded border px-1.5 py-0.5 font-mono text-[10px] font-black"
                                style={{
                                  color: glowHex,
                                  borderColor: `${glowHex}66`,
                                  backgroundColor: `${glowHex}1c`,
                                }}
                              >
                                第 {ch.index} 章
                              </span>
                              <span className="gilded-title font-black text-[#f7ebd4]">
                                {ch.name}
                              </span>
                              <span className="gilded-num text-[11px] font-semibold text-[#a69276]">
                                装备 Lv.{ch.baseItemLevel}+
                              </span>
                              {sigilCount > 0 && (
                                <span className="inline-flex items-center gap-1 rounded border border-emerald-400/45 bg-emerald-950/75 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                                  <GildedIcon name="check" className="h-2.5 w-2.5" />
                                  <span>已通关 ({sigilCount}印记)</span>
                                </span>
                              )}
                            </div>

                            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#b4a083]">
                              <span className="inline-flex items-center gap-1">
                                <GildedIcon name="crown" className="h-3 w-3" />
                                <span>领主：{ch.bossName}</span>
                              </span>
                              <span className="text-[#6e5535]">·</span>
                              <span className="font-semibold text-[#f3cb74]">
                                定向套装：
                                {ch.targetSets
                                  .map(
                                    (s) =>
                                      `${DARKGOLD_SET_META[s].name}(${DARKGOLD_SET_META[s].maxPieces}件)`,
                                  )
                                  .join(' / ')}
                              </span>
                            </div>
                          </div>

                          {!unlocked ? (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#6a4e2a]/55 bg-[#16100c] px-2.5 py-1 text-[10.5px] font-bold text-[#9c876c]">
                              <LockSigil className="h-3 w-3" />
                              <span>通关第{ch.index - 1}章解锁</span>
                            </span>
                          ) : selected ? (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#f5d589]/75 bg-[linear-gradient(180deg,#d8a243_0%,#8b5c1a_100%)] px-2.5 py-0.5 text-[10.5px] font-black text-[#1d1004] shadow">
                              <GildedIcon name="star" className="h-3 w-3" />
                              <span>已定目标</span>
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Difficulty Seals & Expedition Launch Altar */}
                <GildedPanel variant="iron" ornateCorners className="flex flex-col justify-between gap-3.5 p-4">
                  <div className="space-y-3">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <GildedIcon name="shield" className="h-4 w-4" />
                        <h3 className="gilded-title text-sm font-black text-[#f7de9a]">
                          选择挑战难度印玺
                        </h3>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#a69276]">
                        更高难度大幅拉升传说/神话/暗金掉率，深渊难度必掉暗金碎片！
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {DIFFICULTY_ORDER.map((diffId) => {
                        const d = DIFFICULTY_CONFIG[diffId];
                        const active = selectedDifficulty === diffId;
                        return (
                          <button
                            key={diffId}
                            type="button"
                            data-ui-interactive="true"
                            data-difficulty-id={diffId}
                            onClick={() => setSelectedDifficulty(diffId)}
                            className={`relative cursor-pointer rounded-xl border p-2.5 text-left transition-all duration-150 ${
                              active
                                ? 'bg-[linear-gradient(160deg,rgba(46,32,22,0.98)_0%,rgba(20,14,10,0.98)_100%)]'
                                : 'gilded-inset border-[#6b4f27]/45 hover:border-[#b88940]/80'
                            }`}
                            style={{
                              borderColor: active ? d.colorHex : undefined,
                              boxShadow: active
                                ? `0 0 16px ${d.colorHex}36, inset 0 1px 0 rgba(254,240,138,0.28)`
                                : undefined,
                            }}
                          >
                            <div className="flex items-center justify-between">
                              <span
                                className="gilded-title text-sm font-black"
                                style={{ color: d.colorHex }}
                              >
                                {d.label}
                              </span>
                              <span className="gilded-num font-mono text-xs font-black text-[#f7de9a]">
                                {d.dropRateMultiplier.toFixed(1)}x 爆率
                              </span>
                            </div>
                            <div className="mt-1 text-[10.5px] text-[#a69276]">
                              怪物血量 ×{d.enemyHpMultiplier}
                              {d.guaranteedDarkGoldShards && (
                                <span className="ml-1.5 font-extrabold text-amber-300">
                                  · 必掉碎片
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Selected Expedition Summary Plaque */}
                    <GildedPanel variant="inset" className="p-3 text-xs">
                      <div className="font-extrabold text-[#f5ead4]">
                        出征目标：第{chapterCfg.index}章 · {chapterCfg.name}（
                        {DIFFICULTY_CONFIG[selectedDifficulty].label}）
                      </div>
                      <div className="mt-1 text-[11px] leading-relaxed text-[#a69276]">
                        随机拼接地下城（含精英狂欢厅、秘宝藏室与领主魔窟），随时可安全回城保留 100% 战利品。
                      </div>
                    </GildedPanel>
                  </div>

                  <GildedButton
                    variant="gold"
                    size="md"
                    data-testid="launch-dungeon-btn"
                    onClick={() => onEnterDungeon(selectedChapter, selectedDifficulty)}
                    className="w-full py-3 tracking-wider"
                  >
                    <GildedIcon name="sword" className="h-4 w-4" />
                    <span className="gilded-title">开启传送门 · 立即进入地下城割草！</span>
                  </GildedButton>

                  <GildedDivider className="my-0.5" tone="crimson" />

                  {/* Endless Abyss Endgame Portal Plaque */}
                  <GildedPanel
                    variant={endlessUnlocked ? 'darkgold' : 'inset'}
                    ornateCorners={endlessUnlocked}
                    data-testid="endless-abyss-panel"
                    className={`p-3.5 ${endlessUnlocked ? '' : 'opacity-75'}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-sm font-black text-[#fde68a]">
                        <GildedIcon name="awakening" className="h-4 w-4" glow={endlessUnlocked} />
                        <span className="gilded-title">终局玩法 · 无尽深渊塔</span>
                      </div>
                      <span
                        data-testid="highest-endless-badge"
                        className="gilded-num rounded border border-amber-400/55 bg-[#1c100a]/85 px-2 py-0.5 font-mono text-[11px] font-black text-[#f7de9a]"
                      >
                        历史最高 B{snapshot.highestEndlessFloor}F
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#e6d5b8]/90">
                      高密度跨界割草竞技房，每 5 层刷新跨界强化 BOSS，全暗金套装掉落池 + 更高词条上限！
                    </p>
                    <div className="mt-2.5 flex items-center gap-2">
                      <GildedButton
                        variant={endlessUnlocked ? 'crimson' : 'iron'}
                        size="sm"
                        data-testid="launch-endless-btn"
                        disabled={!endlessUnlocked || !onEnterEndless}
                        onClick={() => onEnterEndless?.(1)}
                        className="flex-1 py-2"
                      >
                        {endlessUnlocked ? (
                          <>
                            <GildedIcon name="portal" className="h-3.5 w-3.5" glow />
                            <span>挑战无尽深渊 (B1F)</span>
                          </>
                        ) : (
                          <>
                            <LockSigil className="h-3.5 w-3.5" />
                            <span>通关第 5 章《远古真龙圣殿》解锁</span>
                          </>
                        )}
                      </GildedButton>

                      {endlessUnlocked &&
                        onEnterEndless &&
                        snapshot.highestEndlessFloor >= 5 && (
                          <GildedButton
                            variant="gold"
                            size="sm"
                            data-testid="launch-endless-highest-btn"
                            onClick={() =>
                              onEnterEndless(Math.max(1, snapshot.highestEndlessFloor))
                            }
                            className="py-2"
                          >
                            <span>直达 B{snapshot.highestEndlessFloor}F</span>
                          </GildedButton>
                        )}
                    </div>
                  </GildedPanel>
                </GildedPanel>
              </div>
            )}

            {/* ==================== 2. FORGE ANVIL LOSSLESS BLACKSMITH ==================== */}
            {activeTab === 'blacksmith' && (
              <div className="space-y-3.5">
                <GildedPanel
                  variant="iron"
                  ornateCorners
                  className="flex flex-wrap items-center justify-between gap-2.5 bg-[linear-gradient(100deg,rgba(124,45,18,0.42)_0%,rgba(24,17,13,0.96)_58%,rgba(16,80,58,0.28)_100%)] px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="gilded-bevel-gold flex h-10 w-10 items-center justify-center rounded-xl bg-[radial-gradient(circle_at_35%_25%,rgba(249,115,22,0.34),rgba(20,13,10,0.96)_72%)]">
                      <GildedIcon name="blacksmith" className="h-5 w-5" glow />
                    </div>
                    <div>
                      <h3 className="gilded-title text-sm font-black text-[#f7de9a]">
                        炽金锻炉 · 8 大槽位永久无损强化
                      </h3>
                      <p className="text-[11px] text-[#d6c5a6]">
                        强化等级永久绑定槽位，换上新爆出的光剑/龙甲/暗金套装时{' '}
                        <span className="font-extrabold text-emerald-300">100% 自动继承</span>！
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/55 bg-emerald-950/75 px-3 py-1 text-xs font-extrabold text-emerald-200 shadow-[inset_0_1px_0_rgba(167,243,208,0.25)]">
                    <GildedIcon name="check" className="h-3.5 w-3.5" />
                    <span>100% 成功 · 永不碎装 · 换装无损继承</span>
                  </span>
                </GildedPanel>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {EQUIP_SLOTS.map((slot) => {
                    const level = snapshot.enhancements[slot] ?? 0;
                    const item = snapshot.equipment[slot];
                    const bonus = economy.getSlotEnhanceBonus(slot, level);
                    const cost1 = economy.getSlotEnhanceCost(level, 1);
                    const cost5 = economy.getSlotEnhanceCost(level, 5);
                    const can1 = snapshot.gold >= cost1.gold && snapshot.dust >= cost1.dust;
                    const can5 = snapshot.gold >= cost5.gold && snapshot.dust >= cost5.dust;

                    return (
                      <GildedPanel
                        key={slot}
                        variant="iron"
                        data-enhance-slot={slot}
                        className="flex flex-col justify-between gap-2.5 p-3"
                      >
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`relative flex h-13 w-13 shrink-0 items-center justify-center rounded-xl border bg-[#120d0a] ${
                              item?.rarity === 'darkgold' ? 'darkgold-glow' : ''
                            }`}
                            style={
                              item
                                ? getRarityCardStyle(item.rarity)
                                : { borderColor: 'rgba(138, 102, 48, 0.45)' }
                            }
                          >
                            {item ? (
                              <>
                                <I3RarityCornerFrame rarity={item.rarity} size="xs" />
                                <ItemIconSvg
                                  {...itemToIconProps(item)}
                                  className="relative z-10 h-11 w-11"
                                />
                              </>
                            ) : (
                              <ItemIconSvg
                                slot={slot}
                                isEmpty
                                className="relative z-10 h-9 w-9 opacity-75"
                              />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="truncate text-xs font-extrabold text-[#f5ead4]">
                                {SLOT_LABELS[slot]}
                              </span>
                              <span
                                data-testid={`enhance-level-${slot}`}
                                className="gilded-num rounded-full border border-[#f5d589]/75 bg-[linear-gradient(180deg,#e4b457_0%,#9c6419_100%)] px-2 py-[1px] font-mono text-[11px] font-black text-[#1d1004] shadow"
                              >
                                +{level}
                              </span>
                            </div>
                            <div className="mt-0.5 truncate text-[10.5px] text-[#a69276]">
                              {item ? item.name : '未穿戴（强化依然生效）'}
                            </div>
                          </div>
                        </div>

                        {/* Live Forged Bonus Readout */}
                        <GildedPanel variant="inset" className="space-y-0.5 px-2.5 py-1.5 text-[11px]">
                          <div className="flex justify-between text-emerald-300">
                            <span>继承基础加成</span>
                            <span className="gilded-num font-mono font-bold">
                              +{Math.round(bonus.pctMultiplier * 100)}%
                            </span>
                          </div>
                          {bonus.flatAttack > 0 && (
                            <div className="flex justify-between text-[#f7de9a]">
                              <span>槽位攻击力</span>
                              <span className="gilded-num font-mono font-bold">
                                +{bonus.flatAttack}
                              </span>
                            </div>
                          )}
                          {bonus.flatDefense > 0 && (
                            <div className="flex justify-between text-sky-200">
                              <span>槽位防御力</span>
                              <span className="gilded-num font-mono font-bold">
                                +{bonus.flatDefense}
                              </span>
                            </div>
                          )}
                          {bonus.flatHp > 0 && (
                            <div className="flex justify-between text-rose-200">
                              <span>槽位生命上限</span>
                              <span className="gilded-num font-mono font-bold">
                                +{bonus.flatHp}
                              </span>
                            </div>
                          )}
                          {level === 0 && (
                            <div className="text-[10px] text-[#8a765e]">
                              点击下方锻打立刻激活永久槽位属性
                            </div>
                          )}
                        </GildedPanel>

                        {/* +1 and +5 Forged Upgrade Buttons */}
                        <div className="grid grid-cols-2 gap-1.5">
                          <GildedButton
                            variant="gold"
                            size="xs"
                            data-testid={`enhance-1-${slot}`}
                            disabled={!can1}
                            onClick={() => onEnhanceSlot(slot, 1)}
                            className="flex-col gap-0.5 py-1.5"
                          >
                            <span className="text-[11px] font-black">+1 锻打</span>
                            <span className="gilded-num font-mono text-[9.5px] opacity-90">
                              {formatCompactNumber(cost1.gold)}金 · {cost1.dust}粉
                            </span>
                          </GildedButton>

                          <GildedButton
                            variant="emerald"
                            size="xs"
                            data-testid={`enhance-5-${slot}`}
                            disabled={!can5}
                            onClick={() => onEnhanceSlot(slot, 5)}
                            className="flex-col gap-0.5 py-1.5"
                          >
                            <span className="text-[11px] font-black">+5 连强</span>
                            <span className="gilded-num font-mono text-[9.5px] opacity-90">
                              {formatCompactNumber(cost5.gold)}金 · {cost5.dust}粉
                            </span>
                          </GildedButton>
                        </div>
                      </GildedPanel>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ==================== 3. TREASURE-VAULT GAMBLE ALTAR (BLIND BOX) ==================== */}
            {activeTab === 'blindbox' && (
              <div className="space-y-4">
                <GildedPanel
                  variant="darkgold"
                  ornateCorners
                  className="bg-[radial-gradient(ellipse_at_50%_0%,rgba(245,158,11,0.22),rgba(32,16,16,0.95)_62%)] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="gilded-bevel-gold flex h-11 w-11 items-center justify-center rounded-xl bg-[radial-gradient(circle_at_35%_25%,rgba(251,191,36,0.38),rgba(48,16,28,0.95)_75%)]">
                        <GildedIcon name="blindbox" className="h-6 w-6" glow />
                      </div>
                      <div>
                        <h3 className="gilded-title text-base font-black text-[#fde68a]">
                          宝库赌装圣坛 · 神秘未知暗金盲盒
                        </h3>
                        <p className="text-xs text-[#e5d2b3]">
                          支持全槽位特惠随机抽，或
                          <span className="font-extrabold text-[#f7de9a]">指定部位定向赌装</span>
                          精准补齐 6 件暗金套装！
                        </p>
                      </div>
                    </div>

                    {/* Gilded Lucky Pity Meter */}
                    <GildedPanel variant="inset" className="w-68 border-[#d6a954]/55 p-2.5">
                      <div className="mb-1 flex items-center justify-between text-[11px]">
                        <span className="inline-flex items-center gap-1 font-extrabold text-[#f7de9a]">
                          <GildedIcon name="star" className="h-3.5 w-3.5" glow />
                          <span>幸运暗金保底</span>
                        </span>
                        <span
                          data-testid="blindbox-pity"
                          className="gilded-num font-mono font-black text-amber-200"
                        >
                          {snapshot.gamblePity} / {GAMBLE_PITY_MAX}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#8c6630]/55 bg-[#0e0a08] p-[1px]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#b91c1c] via-[#f97316] to-[#fde047] shadow-[0_0_10px_rgba(245,158,11,0.65)] transition-[width] duration-200"
                          style={{ width: `${pityPct}%` }}
                        />
                      </div>
                      <div className="mt-1 text-[10px] text-[#a69276]">
                        蓄满 100 幸运必出神话红装或暗金史诗套装！
                      </div>
                    </GildedPanel>
                  </div>

                  {/* Target Slot Chips */}
                  <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                    <GildedButton
                      variant={blindBoxTargetSlot === 'all' ? 'gold' : 'iron'}
                      size="xs"
                      active={blindBoxTargetSlot === 'all'}
                      data-blindbox-slot="all"
                      onClick={() => setBlindBoxTargetSlot('all')}
                    >
                      <GildedIcon name="sparkles" className="h-3 w-3" />
                      <span>全部位随机 (特惠)</span>
                    </GildedButton>
                    {EQUIP_SLOTS.map((slot) => {
                      const active = blindBoxTargetSlot === slot;
                      return (
                        <GildedButton
                          key={slot}
                          variant={active ? 'darkgold' : 'iron'}
                          size="xs"
                          active={active}
                          data-blindbox-slot={slot}
                          onClick={() => setBlindBoxTargetSlot(slot)}
                        >
                          <span>定向·{SLOT_LABELS[slot].split(' ')[0]}</span>
                        </GildedButton>
                      );
                    })}
                  </div>

                  {/* Pull Action Buttons */}
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <GildedButton
                      variant="iron"
                      size="md"
                      data-testid="blindbox-pull-1"
                      disabled={snapshot.gold < singleBoxCost}
                      onClick={() => onOpenBlindBox(1, targetSlotArg)}
                      className="px-5 py-2.5"
                    >
                      <GildedIcon name="blacksmith" className="h-4 w-4" />
                      <span>单抽锻造</span>
                      <span className="gilded-num inline-flex items-center gap-1 rounded border border-[#8c6630]/55 bg-[#120c09]/80 px-2 py-0.5 font-mono text-xs text-[#f7de9a]">
                        <GildedIcon name="coin" className="h-3.5 w-3.5" />
                        <span>{formatCompactNumber(singleBoxCost)}</span>
                      </span>
                    </GildedButton>

                    <GildedButton
                      variant="gold"
                      size="md"
                      data-testid="blindbox-pull-10"
                      disabled={snapshot.gold < tenBoxCost}
                      onClick={() => onOpenBlindBox(10, targetSlotArg)}
                      className={`px-6 py-2.5 ${snapshot.gold >= tenBoxCost ? 'darkgold-glow' : ''}`}
                    >
                      <GildedIcon name="awakening" className="h-4 w-4" />
                      <span className="gilded-title">十连锻造（必爆高阶光柱）</span>
                      <span className="gilded-num inline-flex items-center gap-1 rounded bg-[#231204]/85 px-2 py-0.5 font-mono text-xs text-[#fde68a]">
                        <GildedIcon name="coin" className="h-3.5 w-3.5" />
                        <span>{formatCompactNumber(tenBoxCost)}</span>
                      </span>
                    </GildedButton>
                  </div>
                </GildedPanel>

                {/* 10-Card Epic Reveal Showcase */}
                {blindBoxReveal ? (
                  <GildedPanel
                    variant="iron"
                    ornateCorners
                    data-testid="blindbox-reveal"
                    className="bg-[radial-gradient(ellipse_at_50%_0%,rgba(245,158,11,0.22),rgba(14,10,8,0.97)_62%)] p-4"
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#8c6630]/35 pb-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <GildedIcon name="sparkles" className="h-4 w-4" glow />
                        <span className="gilded-title text-sm font-black text-[#fde68a]">
                          铁砧炸裂！本次锻造获得 {blindBoxReveal.items.length} 件装备
                        </span>
                        {blindBoxReveal.triggeredPity && (
                          <span className="darkgold-glow inline-flex items-center gap-1 rounded-full border border-amber-400 bg-amber-950/85 px-2.5 py-0.5 text-xs font-black text-[#fde68a]">
                            <GildedIcon name="crown" className="h-3.5 w-3.5" glow />
                            <span>幸运保底触发！神装降临！</span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <GildedButton variant="gold" size="xs" onClick={onEquipBestAll}>
                          <GildedIcon name="dps" className="h-3.5 w-3.5" />
                          <span>一键穿最强</span>
                        </GildedButton>
                        <GildedButton
                          variant="emerald"
                          size="xs"
                          onClick={() => onFeedDragonJunk('blue')}
                        >
                          <GildedIcon name="dragon" className="h-3.5 w-3.5" />
                          <span>低阶一键喂小龙</span>
                        </GildedButton>
                        <GildedButton
                          variant="iron"
                          size="xs"
                          onClick={onDismissBlindBoxReveal}
                        >
                          <span>收起结果</span>
                        </GildedButton>
                      </div>
                    </div>

                    <div
                      className={`grid gap-2.5 ${
                        blindBoxReveal.items.length === 1
                          ? 'mx-auto max-w-[228px] grid-cols-1'
                          : 'grid-cols-2 sm:grid-cols-5'
                      }`}
                    >
                      {blindBoxReveal.items.map((item) => {
                        const cfg = RARITY_CONFIG[item.rarity];
                        const equipped = snapshot.equipment[item.slot];
                        const isUpgrade = item.powerScore > (equipped?.powerScore ?? 0);
                        const stillInBag = snapshot.inventory.some((b) => b.uid === item.uid);
                        const isNowEquipped = snapshot.equipment[item.slot]?.uid === item.uid;
                        const isHighTier =
                          item.rarity === 'orange' ||
                          item.rarity === 'red' ||
                          item.rarity === 'darkgold';

                        return (
                          <button
                            key={item.uid}
                            type="button"
                            data-ui-interactive="true"
                            data-reveal-card={item.uid}
                            onClick={() => {
                              if (stillInBag) onEquipItem(item.uid);
                            }}
                            onMouseEnter={(e) => {
                              const r = e.currentTarget.getBoundingClientRect();
                              setHoveredItem({ item, left: r.left, x: r.right, y: r.top });
                            }}
                            onMouseLeave={() => setHoveredItem(null)}
                            className={`relative flex cursor-pointer flex-col items-center gap-1.5 overflow-hidden rounded-xl border p-3 text-center transition-all duration-150 hover:scale-[1.03] hover:brightness-110 ${
                              item.rarity === 'darkgold' ? 'darkgold-glow' : ''
                            }`}
                            style={getRarityCardStyle(item.rarity)}
                          >
                            {isHighTier && (
                              <div
                                className="pointer-events-none absolute inset-x-0 top-0 h-16 opacity-50"
                                style={{
                                  background: `linear-gradient(180deg, ${cfg.colorHex}88 0%, transparent 100%)`,
                                }}
                              />
                            )}
                            <I3RarityCornerFrame rarity={item.rarity} size="md" />

                            <div
                              className="relative z-10 flex h-14 w-14 items-center justify-center rounded-xl border bg-[#120d0a]/90 shadow-[inset_0_2px_8px_rgba(0,0,0,0.88)]"
                              style={{
                                borderColor:
                                  item.rarity === 'darkgold' ? '#eab342' : `${cfg.colorHex}88`,
                              }}
                            >
                              <I3RarityCornerFrame rarity={item.rarity} size="xs" />
                              <ItemIconSvg
                                {...itemToIconProps(item)}
                                className="relative z-10 h-12 w-12"
                              />
                            </div>

                            <div
                              className="gilded-title relative z-10 max-w-full truncate text-xs font-black"
                              style={{
                                color: item.rarity === 'darkgold' ? '#fde68a' : cfg.colorHex,
                              }}
                            >
                              {item.name}
                            </div>

                            <div className="relative z-10 flex items-center gap-1 text-[10px] text-[#d6c5a6]">
                              <span>{cfg.label}</span>
                              <span>·</span>
                              <span>{SLOT_LABELS[item.slot].split(' ')[0]}</span>
                            </div>

                            <div className="relative z-10 text-[10px] font-extrabold">
                              {isNowEquipped ? (
                                <span className="inline-flex items-center gap-0.5 text-emerald-300">
                                  <GildedIcon name="check" className="h-3 w-3" />
                                  <span>已穿戴</span>
                                </span>
                              ) : !stillInBag ? (
                                <span className="text-[#87745d]">已分解/喂龙</span>
                              ) : isUpgrade ? (
                                <span className="inline-flex items-center gap-0.5 text-emerald-400">
                                  <UpTrendArrow className="h-2.5 w-2.5" />
                                  <span>点击立即穿戴</span>
                                </span>
                              ) : (
                                <span className="gilded-num text-[#a69276]">
                                  战力 {formatCompactNumber(item.powerScore)}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </GildedPanel>
                ) : (
                  <GildedPanel
                    variant="inset"
                    className="flex flex-col items-center justify-center border-dashed border-[#8c6630]/50 py-12 text-center"
                  >
                    <div className="gilded-bevel-gold flex h-16 w-16 items-center justify-center rounded-2xl bg-[radial-gradient(circle_at_35%_25%,rgba(245,158,11,0.3),rgba(20,14,10,0.96)_72%)]">
                      <GildedIcon name="blacksmith" className="h-9 w-9" glow />
                    </div>
                    <p className="gilded-title mt-3 text-sm font-black text-[#f7de9a]">
                      点击上方「十连锻造」，让 10 道品质光柱铺满圣坛铁砧！
                    </p>
                    <p className="mt-1 text-xs text-[#a69276]">
                      全部位抽取性价比最高；缺少某件 6 件套部件时可切换上方定向槽位精准出货。
                    </p>
                  </GildedPanel>
                )}
              </div>
            )}

            {/* ==================== 4. DARK GOLD RELIC SHARD ALTAR ==================== */}
            {activeTab === 'altar' && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-[296px_1fr]">
                {/* Left Set Plaque Selector */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#f7de9a]">
                    <GildedIcon name="altar" className="h-4 w-4" glow />
                    <span className="gilded-title">6 大跨界暗金史诗套装</span>
                  </div>
                  {DARKGOLD_SET_ORDER.map((setId) => {
                    const meta = DARKGOLD_SET_META[setId];
                    const active = selectedAltarSet === setId;
                    const count =
                      snapshot.playerStats.activeSets.find((s) => s.setId === setId)
                        ?.equippedCount ?? 0;
                    const accentHex = hexToCss(meta.themeColor);

                    return (
                      <button
                        key={setId}
                        type="button"
                        data-ui-interactive="true"
                        data-altar-set={setId}
                        onClick={() => setSelectedAltarSet(setId)}
                        className={`flex w-full cursor-pointer items-center justify-between rounded-xl border p-2.5 text-left transition-all duration-150 ${
                          active
                            ? 'darkgold-glow border-amber-400 bg-[linear-gradient(135deg,rgba(124,45,18,0.62)_0%,rgba(24,15,10,0.96)_100%)]'
                            : 'border-[#6b4f27]/55 bg-[linear-gradient(180deg,rgba(31,23,18,0.9)_0%,rgba(18,13,10,0.95)_100%)] hover:border-[#c89643]/85'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rotate-45 border border-white/60"
                              style={{
                                backgroundColor: accentHex,
                                boxShadow: `0 0 8px ${accentHex}`,
                              }}
                            />
                            <span className="gilded-title truncate text-xs font-black text-[#fde68a]">
                              {meta.name}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate pl-4.5 text-[10px] text-[#a69276]">
                            觉醒：{meta.awakeningName}
                          </div>
                        </div>
                        <span className="gilded-num shrink-0 rounded border border-amber-400/45 bg-amber-950/85 px-1.5 py-0.5 font-mono text-[10.5px] font-black text-amber-200">
                          {count}/{meta.maxPieces}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Right Solemn Relic Crafting Sanctum */}
                <GildedPanel variant="iron" ornateCorners className="flex flex-col gap-3 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2.5">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <GildedIcon name="crown" className="h-5 w-5" glow />
                        <h3 className="gilded-title text-base font-black text-[#fde68a]">
                          {altarMeta.name}（{altarMeta.maxPieces} 件套）
                        </h3>
                        <span className="gilded-num rounded border border-amber-400/50 bg-amber-950/80 px-2 py-0.5 font-mono text-xs font-bold text-amber-200">
                          已穿戴 {altarEquippedCount} / {altarMeta.maxPieces}
                        </span>
                      </div>
                      <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold text-orange-200">
                        <GildedIcon name="awakening" className="h-3.5 w-3.5" />
                        <span>
                          专属觉醒大招：【{altarMeta.awakeningName}】（持续{' '}
                          {altarMeta.awakeningDurationSec} 秒无敌清屏）
                        </span>
                      </p>
                    </div>

                    <GildedPanel
                      variant="inset"
                      className="border-amber-500/45 px-3 py-1.5 text-right text-xs"
                    >
                      <div className="text-[10px] text-[#b49d7e]">单件保底兑换消耗</div>
                      <div className="gilded-num mt-0.5 flex items-center justify-end gap-2 font-mono font-black text-amber-300">
                        <span className="inline-flex items-center gap-1">
                          <GildedIcon name="shard" className="h-3.5 w-3.5" />
                          <span>{altarCost.shards}</span>
                        </span>
                        <span className="text-[#6e5535]">+</span>
                        <span className="inline-flex items-center gap-1 text-[#f7de9a]">
                          <GildedIcon name="coin" className="h-3.5 w-3.5" />
                          <span>{formatCompactNumber(altarCost.gold)}</span>
                        </span>
                      </div>
                    </GildedPanel>
                  </div>

                  <GildedDivider className="my-0.5" tone="crimson" />

                  {/* Per-Tier Progressive Bonuses Scroll */}
                  <GildedPanel variant="inset" className="space-y-1 p-3">
                    <div className="mb-1 flex items-center gap-1.5 text-[11px] font-extrabold text-[#f7de9a]">
                      <GildedIcon name="star" className="h-3.5 w-3.5" />
                      <span>逐件阶梯质变效果（每多 1 件战力与光效飙升）：</span>
                    </div>
                    {getSetTierSummaries(selectedAltarSet, altarEquippedCount).map((line) => (
                      <div
                        key={line.pieces}
                        className={`flex items-start gap-2 text-xs ${
                          line.unlocked ? 'font-bold text-[#fbe4b5]' : 'text-[#87745d]'
                        }`}
                      >
                        <span className="gilded-num mt-0.5 inline-flex shrink-0 items-center gap-1 font-mono">
                          {line.unlocked ? (
                            <GildedIcon name="check" className="h-3 w-3" />
                          ) : (
                            <span
                              className="inline-block h-2 w-2 rotate-45 border border-[#6e5638]"
                              aria-hidden="true"
                            />
                          )}
                          <span>({line.pieces}件)</span>
                        </span>
                        <span>{line.description}</span>
                      </div>
                    ))}
                  </GildedPanel>

                  {/* Craftable Slot Forge Tiles */}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {altarMeta.slots.map((slot) => {
                      const owned = isSetSlotOwned(selectedAltarSet, slot);
                      const bagMatch =
                        owned === 'bag'
                          ? snapshot.inventory.find(
                              (it) => it.setId === selectedAltarSet && it.slot === slot,
                            )
                          : undefined;
                      const canAfford =
                        snapshot.darkGoldShards >= altarCost.shards &&
                        snapshot.gold >= altarCost.gold;
                      const pieceTpl = DARKGOLD_SET_TEMPLATES.find(
                        (tpl) => tpl.setId === selectedAltarSet && tpl.slot === slot,
                      );
                      return (
                        <div
                          key={slot}
                          className="flex items-center justify-between gap-2.5 rounded-xl border border-[#b47c2e]/55 bg-[linear-gradient(155deg,rgba(46,24,14,0.86)_0%,rgba(17,12,10,0.96)_100%)] p-2.5 shadow-[inset_0_1px_0_rgba(247,222,154,0.18)]"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div
                              className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border"
                              style={getRarityCardStyle('darkgold')}
                            >
                              <I3RarityCornerFrame rarity="darkgold" size="xs" />
                              <ItemIconSvg
                                slot={slot}
                                weaponArchetype={pieceTpl?.weaponArchetype}
                                modelId={pieceTpl?.visual.modelId}
                                motif={pieceTpl?.visual.motif}
                                rarity="darkgold"
                                setId={selectedAltarSet}
                                primaryColor={pieceTpl?.visual.primaryColor ?? altarMeta.themeColor}
                                secondaryColor={
                                  pieceTpl?.visual.secondaryColor ?? altarMeta.accentColor
                                }
                                glowColor={pieceTpl?.visual.glowColor ?? altarMeta.themeColor}
                                glowIntensity={pieceTpl?.visual.glowIntensity ?? 1.45}
                                className="relative z-10 h-11 w-11"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="whitespace-nowrap text-xs font-extrabold text-[#fde68a]">
                                {SLOT_LABELS[slot]}
                              </div>
                              <div className="mt-0.5 text-[10.5px] whitespace-nowrap">
                                {owned === 'equipped' ? (
                                  <span className="inline-flex items-center gap-0.5 whitespace-nowrap font-bold text-emerald-400">
                                    <GildedIcon name="check" className="h-2.5 w-2.5" />
                                    <span>已穿戴</span>
                                  </span>
                                ) : owned === 'bag' ? (
                                  <span className="inline-flex items-center gap-0.5 whitespace-nowrap font-bold text-sky-300">
                                    <GildedIcon name="sparkles" className="h-2.5 w-2.5" />
                                    <span>背包已拥有</span>
                                  </span>
                                ) : (
                                  <span className="whitespace-nowrap text-[#87745d]">尚未收集</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {bagMatch && (
                              <GildedButton
                                variant="emerald"
                                size="xs"
                                data-testid={`equip-crafted-${selectedAltarSet}-${slot}`}
                                onClick={() => onEquipItem(bagMatch.uid)}
                              >
                                <span>穿戴</span>
                              </GildedButton>
                            )}
                            <GildedButton
                              variant="gold"
                              size="xs"
                              data-testid={`craft-${selectedAltarSet}-${slot}`}
                              disabled={!canAfford}
                              onClick={() => onCraftDarkGoldPiece(selectedAltarSet, slot)}
                            >
                              <GildedIcon name="altar" className="h-3 w-3" />
                              <span>兑换</span>
                            </GildedButton>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </GildedPanel>
              </div>
            )}

            {/* ==================== 5. DRAGON CREST SANCTUARY ==================== */}
            {activeTab === 'dragon' && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-[368px_1fr]">
                {/* Left Gilded Dragon-Crest Pedestal */}
                <GildedPanel
                  variant="iron"
                  ornateCorners
                  className="flex flex-col items-center justify-between gap-3 bg-[radial-gradient(ellipse_at_50%_30%,rgba(245,158,11,0.24)_0%,rgba(20,14,11,0.97)_70%)] p-5 text-center"
                >
                  <div className="space-y-1.5">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f5d589]/65 bg-[#332111]/85 px-3 py-0.5 text-xs font-black text-[#fde68a]">
                      <GildedIcon name="dragon" className="h-3.5 w-3.5" glow />
                      <span className="gilded-num">
                        {dragonPet.stage} 阶形态 · Lv.{dragonPet.level}
                      </span>
                    </span>
                    <h3
                      data-testid="dragon-stage-title"
                      className="gilded-title text-xl font-black text-[#fff5dc]"
                    >
                      {DRAGON_STAGE_NAMES[dragonPet.stage]}
                    </h3>
                  </div>

                  {/* Dragon Pedestal Crest Stage */}
                  <div className="relative flex h-36 w-36 items-center justify-center">
                    <svg
                      viewBox="0 0 144 144"
                      className="pointer-events-none absolute inset-0 h-full w-full"
                      aria-hidden="true"
                    >
                      <circle
                        cx="72"
                        cy="72"
                        r="66"
                        fill="rgba(20,14,10,0.65)"
                        stroke="#d6a954"
                        strokeOpacity="0.55"
                        strokeWidth="1.5"
                      />
                      <circle
                        cx="72"
                        cy="72"
                        r="58"
                        fill="none"
                        stroke="#f59e0b"
                        strokeOpacity="0.35"
                        strokeWidth="1"
                        strokeDasharray="6 4"
                      />
                    </svg>
                    <DragonStageEmblem stage={dragonPet.stage} className="relative z-10 h-32 w-32" />
                  </div>

                  {/* Forged Growth XP Bar */}
                  <div className="w-full space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-[#cbb899]">成长经验</span>
                      <span className="gilded-num font-mono font-bold text-emerald-300">
                        {dragonPet.stage >= 4
                          ? '已达究极满阶'
                          : `${dragonPet.xp} / ${dragonPet.xpToNext} XP`}
                      </span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full border border-[#8c6630]/65 bg-[#0e0a08] p-[1px]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-amber-400 to-[#fef08a] shadow-[0_0_10px_rgba(245,158,11,0.5)] transition-[width] duration-200"
                        style={{ width: `${dragonPet.stage >= 4 ? 100 : dragonXpPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Active Dragon Passives */}
                  <div className="grid w-full grid-cols-2 gap-2 text-xs">
                    <GildedPanel variant="inset" className="p-2">
                      <div className="text-[10px] text-[#a69276]">自动吸宝范围</div>
                      <div className="gilded-num mt-0.5 font-mono font-bold text-sky-300">
                        {dragonPet.stage >= 2 ? '全房间瞬吸' : `${dragonPet.autoLootRadius}px`}
                      </div>
                    </GildedPanel>
                    <GildedPanel variant="inset" className="p-2">
                      <div className="text-[10px] text-[#a69276]">装备爆率光环</div>
                      <div className="gilded-num mt-0.5 font-mono font-bold text-[#f7de9a]">
                        +{Math.round(dragonPet.magicFindBonus * 100)}%
                      </div>
                    </GildedPanel>
                    <GildedPanel variant="inset" className="p-2">
                      <div className="text-[10px] text-[#a69276]">龙吟增伤光环</div>
                      <div className="gilded-num mt-0.5 font-mono font-bold text-rose-300">
                        +{Math.round(dragonPet.damageAuraBonus * 100)}%
                      </div>
                    </GildedPanel>
                    <GildedPanel variant="inset" className="p-2">
                      <div className="text-[10px] text-[#a69276]">龙息技能</div>
                      <div className="mt-0.5 truncate font-bold text-amber-300">
                        {DRAGON_STAGE_DETAILS[dragonPet.stage].breath}
                      </div>
                    </GildedPanel>
                  </div>
                </GildedPanel>

                {/* Right 4-Stage Evolution Tracker & Feeding Altar */}
                <div className="flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2">
                      <GildedIcon name="crown" className="h-4 w-4" glow />
                      <h4 className="gilded-title text-sm font-black text-[#f7de9a]">
                        四阶段外观与战力进化路线
                      </h4>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {([1, 2, 3, 4] as const).map((st) => {
                        const unlocked = dragonPet.stage >= st;
                        const current = dragonPet.stage === st;
                        const detail = DRAGON_STAGE_DETAILS[st];
                        return (
                          <div
                            key={st}
                            className={`relative flex items-center gap-3 rounded-xl border p-3 transition ${
                              current
                                ? 'darkgold-glow border-amber-400 bg-[linear-gradient(140deg,rgba(124,45,18,0.48)_0%,rgba(22,15,11,0.96)_100%)]'
                                : unlocked
                                  ? 'border-emerald-500/45 bg-[linear-gradient(140deg,rgba(12,68,48,0.34)_0%,rgba(19,14,11,0.95)_100%)]'
                                  : 'gilded-inset border-[#5a4225]/45 opacity-70'
                            }`}
                          >
                            <DragonStageEmblem stage={st} className="h-12 w-12 shrink-0" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="gilded-title text-xs font-black"
                                  style={{ color: detail.color }}
                                >
                                  {st}阶 · {DRAGON_STAGE_NAMES[st]}
                                </span>
                                {current && (
                                  <span className="rounded border border-amber-400/55 bg-amber-950/85 px-1.5 text-[9.5px] font-extrabold text-[#fde68a]">
                                    当前
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-[11px] leading-snug text-[#d8c7aa]">
                                {detail.desc}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Junk Gear Feeding Sanctuary */}
                  <GildedPanel variant="iron" ornateCorners className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="gilded-bevel-gold flex h-9 w-9 items-center justify-center rounded-lg bg-[#1c140e]">
                          <GildedIcon name="treasure" className="h-5 w-5" glow />
                        </div>
                        <div>
                          <h4 className="gilded-title text-sm font-black text-emerald-300">
                            喂食多余装备加速小龙进化
                          </h4>
                          <p className="text-[11px] text-[#a69276]">
                            小龙吞噬背包内低阶装备转化为进化经验，同时{' '}
                            <span className="font-extrabold text-[#f7de9a]">
                              100% 返还金币与强化粉尘
                            </span>
                            ！
                          </p>
                        </div>
                      </div>
                      <span className="gilded-inset gilded-num rounded-md px-2.5 py-1 font-mono text-xs font-bold text-[#e5d2b3]">
                        背包当前 {snapshot.inventory.length} 件
                      </span>
                    </div>

                    <div className="mt-3.5 flex flex-wrap gap-2">
                      <GildedButton
                        variant="emerald"
                        size="sm"
                        data-testid="feed-dragon-green"
                        onClick={() => onFeedDragonJunk('green')}
                        className="px-4 py-2"
                      >
                        <GildedIcon name="dragon" className="h-4 w-4" />
                        <span>一键喂白/绿装</span>
                      </GildedButton>
                      <GildedButton
                        variant="iron"
                        size="sm"
                        data-testid="feed-dragon-blue"
                        onClick={() => onFeedDragonJunk('blue')}
                        className="border-sky-400/65 px-4 py-2 text-sky-200 hover:border-sky-300"
                      >
                        <GildedIcon name="dragon" className="h-4 w-4" />
                        <span>一键喂蓝装及以下</span>
                      </GildedButton>
                      <GildedButton
                        variant="darkgold"
                        size="sm"
                        data-testid="feed-dragon-purple"
                        onClick={() => onFeedDragonJunk('purple')}
                        className="border-purple-400/65 px-4 py-2 text-purple-200"
                      >
                        <GildedIcon name="dragon" className="h-4 w-4" />
                        <span>一键喂紫装及以下</span>
                      </GildedButton>
                    </div>
                  </GildedPanel>
                </div>
              </div>
            )}
          </div>
        </GildedPanel>

        {/* Floating Tooltip for Blind Box Reveal Cards */}
        {hoveredItem && (
          <div
            ref={revealTooltipRef}
            className="pointer-events-none fixed top-3 left-3 z-50 max-h-[calc(100vh-24px)]"
          >
            <ItemTooltip
              item={hoveredItem.item}
              equippedItem={snapshot.equipment[hoveredItem.item.slot]}
              slotEnhancement={snapshot.enhancements[hoveredItem.item.slot]}
              activeSets={snapshot.playerStats.activeSets}
              hintText="点击即可立即穿戴"
            />
          </div>
        )}
      </div>
    );
  },
);

TownModals.displayName = 'TownModals';
