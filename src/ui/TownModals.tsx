import React, { useEffect, useState } from 'react';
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
import { getSetTierSummaries } from '../loot';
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
import { ItemTooltip } from './ItemTooltip';
import {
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

const TAB_CONFIG: readonly { id: TownModalTab; icon: string; label: string; accent: string }[] = [
  { id: 'portal', icon: '⚔️', label: '传送门出征', accent: 'text-cyan-300' },
  { id: 'blacksmith', icon: '🔨', label: '无损槽位强化', accent: 'text-amber-300' },
  { id: 'blindbox', icon: '🎁', label: '神秘十连盲盒', accent: 'text-fuchsia-300' },
  { id: 'altar', icon: '✦', label: '暗金碎片祭坛', accent: 'text-orange-300' },
  { id: 'dragon', icon: '🐉', label: '随行小龙养成', accent: 'text-emerald-300' },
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
    glow: 'rgba(245,158,11,0.75)',
    desc: '究极星辰彩金神龙！全屏龙吟增伤 + 击杀 BOSS 额外爆出「龙之珍藏宝箱」！',
    breath: '星辰彩金龙息 + BOSS珍藏宝箱',
  },
};

const DragonStageEmblem: React.FC<{ stage: DragonStage; className?: string }> = React.memo(
  ({ stage, className = 'h-20 w-20' }) => {
    const info = DRAGON_STAGE_DETAILS[stage];
    return (
      <svg
        viewBox="0 0 64 64"
        className={className}
        style={{ filter: `drop-shadow(0 0 12px ${info.glow})` }}
      >
        {/* Outer aura ring for Stage 3/4 */}
        {stage >= 3 && (
          <circle
            cx="32"
            cy="32"
            r="28"
            fill="none"
            stroke={info.color}
            strokeWidth={stage === 4 ? '2.4' : '1.6'}
            strokeDasharray={stage === 4 ? '6 4' : 'none'}
            opacity="0.75"
          />
        )}
        {/* Wings */}
        <path
          d={
            stage === 1
              ? 'M20 35 C12 29 10 34 15 41 Z M44 35 C52 29 54 34 49 41 Z'
              : 'M22 33 C9 16 4 21 9 32 C6 36 11 42 21 39 Z M42 33 C55 16 60 21 55 32 C58 36 53 42 43 39 Z'
          }
          fill={info.color}
          opacity="0.85"
        />
        {/* Body */}
        <ellipse cx="32" cy="39" rx="11" ry="12" fill={info.color} stroke="#0f172a" strokeWidth="2" />
        {/* Eggshell bottom for Stage 1 */}
        {stage === 1 && (
          <path
            d="M20 42 L25 46 L29 41 L34 46 L39 41 L44 43 C43 52 21 52 20 42 Z"
            fill="#fef3c7"
            stroke="#d97706"
            strokeWidth="1.5"
          />
        )}
        {/* Head & horns */}
        <circle cx="32" cy="25" r="10.5" fill={info.color} stroke="#0f172a" strokeWidth="2" />
        {stage >= 2 && (
          <>
            <path d="M24 18 L18 9 L28 15 Z" fill={stage === 4 ? '#fef08a' : '#f8fafc'} />
            <path d="M40 18 L46 9 L36 15 Z" fill={stage === 4 ? '#fef08a' : '#f8fafc'} />
          </>
        )}
        {/* Crown jewel for Stage 4 */}
        {stage === 4 && <polygon points="32,8 36,15 32,19 28,15" fill="#fef08a" stroke="#ffffff" strokeWidth="1" />}
        {/* Eyes */}
        <circle cx="28" cy="25" r="2.2" fill="#0f172a" />
        <circle cx="36" cy="25" r="2.2" fill="#0f172a" />
        <circle cx="28.7" cy="24.2" r="0.8" fill="#ffffff" />
        <circle cx="36.7" cy="24.2" r="0.8" fill="#ffffff" />
      </svg>
    );
  },
);
DragonStageEmblem.displayName = 'DragonStageEmblem';

/**
 * Full Safe-Town Hub modal suite for Phase 2:
 * Dungeon Portal, Lossless Slot Blacksmith, Mystery 10x Blind Box, Dark Gold Shard Altar, and 4-Stage Dragon Pet.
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
      x: number;
      y: number;
    } | null>(null);

    useEffect(() => {
      if (!activeTab) {
        setHoveredItem(null);
      }
    }, [activeTab]);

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
        className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-slate-950/78 p-4 backdrop-blur-sm"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) {
            onClose();
          }
        }}
      >
        <div className="flex max-h-[90vh] w-[1080px] max-w-[96vw] flex-col overflow-hidden rounded-2xl border border-amber-500/45 bg-gradient-to-b from-[#131829] to-[#090d16] shadow-[0_24px_70px_rgba(0,0,0,0.88),0_0_42px_rgba(245,158,11,0.14)]">
          {/* Top Navigation Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-slate-950/80 px-4 py-2.5">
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
                    className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                      isActive
                        ? 'border-amber-400/80 bg-gradient-to-b from-amber-500/25 to-amber-900/35 text-amber-100 shadow-[0_0_14px_rgba(245,158,11,0.3)]'
                        : 'border-slate-700/70 bg-slate-900/70 text-slate-400 hover:border-slate-500 hover:text-slate-100'
                    }`}
                  >
                    <span className="mr-1">{tab.icon}</span>
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3 text-xs">
              <span className="font-mono font-bold text-amber-300">
                金币 {formatCompactNumber(snapshot.gold)}
              </span>
              <span className="font-mono font-bold text-purple-300">
                粉尘 {formatCompactNumber(snapshot.dust)}
              </span>
              <span className="font-mono font-bold text-orange-300">
                暗金碎片 {formatCompactNumber(snapshot.darkGoldShards)}
              </span>
              <button
                type="button"
                data-ui-interactive="true"
                onClick={onClose}
                className="cursor-pointer rounded-lg border border-slate-600 bg-slate-800/85 px-2.5 py-1 text-xs font-bold text-slate-200 hover:border-amber-400 hover:text-white"
              >
                关闭 (Esc)
              </button>
            </div>
          </div>

          {/* ================= TAB CONTENT ================= */}
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {/* ==================== 1. PORTAL ==================== */}
            {activeTab === 'portal' && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_1fr]">
                {/* Chapter Selector */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-black text-amber-200">选择主题地下城章节</h3>
                    <span className="text-[11px] text-slate-400">
                      定向产出对应暗金史诗套装 · 阵亡零损失
                    </span>
                  </div>

                  <div className="space-y-2">
                    {CHAPTER_ORDER.map((chId) => {
                      const ch = CHAPTER_CONFIG[chId];
                      const unlocked = snapshot.unlockedChapters.includes(chId);
                      const sigilCount = snapshot.chapterSigils[chId] ?? 0;
                      const selected = selectedChapter === chId && unlocked;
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
                          className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition ${
                            !unlocked
                              ? 'cursor-not-allowed border-slate-800/80 bg-slate-950/65 opacity-60'
                              : selected
                                ? 'cursor-pointer border-cyan-400/80 bg-gradient-to-r from-cyan-500/20 via-slate-900/90 to-amber-500/12 shadow-[0_0_18px_rgba(34,211,238,0.22)]'
                                : 'cursor-pointer border-slate-700/70 bg-slate-900/70 hover:border-slate-500'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className="rounded px-1.5 py-0.5 font-mono text-[10px] font-black"
                                style={{
                                  color: hexToCss(ch.ambientGlowColor),
                                  backgroundColor: `${hexToCss(ch.ambientGlowColor)}22`,
                                }}
                              >
                                第 {ch.index} 章
                              </span>
                              <span className="font-extrabold text-slate-100">{ch.name}</span>
                              <span className="text-[11px] text-slate-400">
                                装备 Lv.{ch.baseItemLevel}+
                              </span>
                              {sigilCount > 0 && (
                                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                                  ✓ 已通关 ({sigilCount}印记)
                                </span>
                              )}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                              <span>领主 BOSS：{ch.bossName}</span>
                              <span>·</span>
                              <span className="text-amber-300">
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
                            <span className="shrink-0 rounded-full border border-slate-700 bg-slate-900 px-2.5 py-1 text-[10.5px] font-bold text-slate-400">
                              🔒 通关第{ch.index - 1}章解锁
                            </span>
                          ) : selected ? (
                            <span className="shrink-0 rounded-full bg-cyan-400/20 px-2.5 py-1 text-[11px] font-black text-cyan-300">
                              已选
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Difficulty & Launch Panel */}
                <div className="flex flex-col justify-between gap-4 rounded-xl border border-amber-500/25 bg-slate-950/70 p-4">
                  <div className="space-y-3">
                    <div>
                      <h3 className="text-sm font-black text-amber-200">选择挑战难度</h3>
                      <p className="mt-0.5 text-[11px] text-slate-400">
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
                            className={`cursor-pointer rounded-xl border p-2.5 text-left transition ${
                              active
                                ? 'bg-slate-800/95 shadow-lg'
                                : 'border-slate-800 bg-slate-900/65 hover:border-slate-600'
                            }`}
                            style={{
                              borderColor: active ? d.colorHex : undefined,
                              boxShadow: active ? `0 0 14px ${d.colorHex}33` : undefined,
                            }}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-black" style={{ color: d.colorHex }}>
                                {d.label}
                              </span>
                              <span className="font-mono text-xs font-bold text-amber-300">
                                {d.dropRateMultiplier.toFixed(1)}x 爆率
                              </span>
                            </div>
                            <div className="mt-1 text-[10.5px] text-slate-400">
                              怪物血量 ×{d.enemyHpMultiplier}
                              {d.guaranteedDarkGoldShards && (
                                <span className="ml-1.5 font-bold text-orange-300">
                                  · 必掉碎片
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Selected Summary */}
                    <div className="rounded-xl border border-white/8 bg-slate-900/75 p-3 text-xs">
                      <div className="font-bold text-slate-200">
                        出征目标：第{chapterCfg.index}章 · {chapterCfg.name}（
                        {DIFFICULTY_CONFIG[selectedDifficulty].label}）
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        随机拼接地下城（含精英狂欢厅、秘宝藏室与领主魔窟），随时可安全回城保留 100% 战利品。
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-ui-interactive="true"
                    data-testid="launch-dungeon-btn"
                    onClick={() => onEnterDungeon(selectedChapter, selectedDifficulty)}
                    className="w-full cursor-pointer rounded-xl border border-emerald-300/80 bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400 py-3 text-sm font-black tracking-wider text-slate-950 shadow-[0_0_24px_rgba(52,211,153,0.45)] transition hover:brightness-110"
                  >
                    ⚔️ 开启传送门 · 立即进入地下城割草！
                  </button>

                  {/* Endless Abyss Endgame Tower Section */}
                  <div
                    data-testid="endless-abyss-panel"
                    className={`rounded-xl border p-3.5 ${
                      endlessUnlocked
                        ? 'darkgold-glow border-violet-400/70 bg-gradient-to-r from-indigo-950/85 via-purple-950/75 to-amber-950/55'
                        : 'border-slate-800 bg-slate-900/55 opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-sm font-black text-violet-200">
                        <span>🌌</span>
                        <span>终局玩法 · 无尽深渊塔</span>
                      </div>
                      <span
                        data-testid="highest-endless-badge"
                        className="rounded-md bg-violet-500/25 px-2 py-0.5 font-mono text-[11px] font-black text-amber-200"
                      >
                        历史最高 B{snapshot.highestEndlessFloor}F
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-300">
                      高密度跨界割草竞技房，每 5 层刷新跨界强化 BOSS，全暗金套装掉落池 + 更高词条上限！
                    </p>
                    <div className="mt-2.5 flex items-center gap-2">
                      <button
                        type="button"
                        data-ui-interactive="true"
                        data-testid="launch-endless-btn"
                        disabled={!endlessUnlocked || !onEnterEndless}
                        onClick={() => onEnterEndless?.(1)}
                        className={`flex-1 rounded-xl border py-2 text-xs font-black transition ${
                          endlessUnlocked && onEnterEndless
                            ? 'cursor-pointer border-violet-300/80 bg-gradient-to-r from-violet-500 via-fuchsia-500 to-amber-400 text-slate-950 shadow-[0_0_18px_rgba(167,139,250,0.45)] hover:brightness-110'
                            : 'cursor-not-allowed border-slate-700 bg-slate-900 text-slate-500'
                        }`}
                      >
                        {endlessUnlocked
                          ? '🌌 挑战无尽深渊 (B1F)'
                          : '🔒 通关第 5 章《远古真龙圣殿》解锁'}
                      </button>
                      {endlessUnlocked &&
                        onEnterEndless &&
                        snapshot.highestEndlessFloor >= 5 && (
                          <button
                            type="button"
                            data-ui-interactive="true"
                            data-testid="launch-endless-highest-btn"
                            onClick={() =>
                              onEnterEndless(Math.max(1, snapshot.highestEndlessFloor))
                            }
                            className="cursor-pointer rounded-xl border border-amber-400/70 bg-amber-500/20 px-3 py-2 text-xs font-extrabold text-amber-200 hover:bg-amber-500/35"
                          >
                            直达 B{snapshot.highestEndlessFloor}F
                          </button>
                        )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== 2. LOSSLESS BLACKSMITH ==================== */}
            {activeTab === 'blacksmith' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/35 bg-gradient-to-r from-amber-500/15 via-slate-900/85 to-emerald-500/12 px-4 py-2.5">
                  <div>
                    <h3 className="text-sm font-black text-amber-200">
                      无损铁匠铺 · 8 大槽位永久强化
                    </h3>
                    <p className="text-[11px] text-slate-300">
                      强化等级绑定槽位，换上新爆出的光剑/龙甲/暗金套装时 <span className="font-bold text-emerald-300">100% 自动继承</span>！
                    </p>
                  </div>
                  <span className="rounded-full border border-emerald-400/50 bg-emerald-500/20 px-3 py-1 text-xs font-black text-emerald-200">
                    ✓ 100% 成功 · 永不碎装 · 换装无损继承
                  </span>
                </div>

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
                      <div
                        key={slot}
                        data-enhance-slot={slot}
                        className="flex flex-col justify-between gap-2.5 rounded-xl border border-white/10 bg-[#0d1221] p-3"
                      >
                        <div className="flex items-center gap-2.5">
                          <div
                            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border bg-slate-950/80"
                            style={item ? getRarityCardStyle(item.rarity) : { borderColor: '#334155' }}
                          >
                            {item ? (
                              <ItemIconSvg {...itemToIconProps(item)} className="h-8 w-8" />
                            ) : (
                              <ItemIconSvg
                                slot={slot}
                                primaryColor={0x475569}
                                secondaryColor={0x64748b}
                                className="h-7 w-7 opacity-65"
                              />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="truncate text-xs font-extrabold text-slate-100">
                                {SLOT_LABELS[slot]}
                              </span>
                              <span
                                data-testid={`enhance-level-${slot}`}
                                className="rounded-md bg-amber-500/25 px-1.5 py-0.5 font-mono text-xs font-black text-amber-300"
                              >
                                +{level}
                              </span>
                            </div>
                            <div className="mt-0.5 truncate text-[10.5px] text-slate-400">
                              {item ? item.name : '未穿戴（强化依然生效）'}
                            </div>
                          </div>
                        </div>

                        {/* Live Bonus Preview */}
                        <div className="rounded-lg border border-white/6 bg-slate-950/70 px-2.5 py-1.5 text-[11px] space-y-0.5">
                          <div className="flex justify-between text-emerald-300">
                            <span>继承基础加成</span>
                            <span className="font-mono font-bold">
                              +{Math.round(bonus.pctMultiplier * 100)}%
                            </span>
                          </div>
                          {bonus.flatAttack > 0 && (
                            <div className="flex justify-between text-amber-200">
                              <span>槽位攻击力</span>
                              <span className="font-mono font-bold">+{bonus.flatAttack}</span>
                            </div>
                          )}
                          {bonus.flatDefense > 0 && (
                            <div className="flex justify-between text-sky-200">
                              <span>槽位防御力</span>
                              <span className="font-mono font-bold">+{bonus.flatDefense}</span>
                            </div>
                          )}
                          {bonus.flatHp > 0 && (
                            <div className="flex justify-between text-rose-200">
                              <span>槽位生命上限</span>
                              <span className="font-mono font-bold">+{bonus.flatHp}</span>
                            </div>
                          )}
                          {level === 0 && (
                            <div className="text-[10px] text-slate-500">
                              点击下方强化立刻激活永久槽位属性
                            </div>
                          )}
                        </div>

                        {/* +1 and +5 Buttons */}
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            data-ui-interactive="true"
                            data-testid={`enhance-1-${slot}`}
                            disabled={!can1}
                            onClick={() => onEnhanceSlot(slot, 1)}
                            className={`flex flex-col items-center rounded-lg border py-1.5 text-[11px] font-bold transition ${
                              can1
                                ? 'cursor-pointer border-amber-400/70 bg-amber-500/20 text-amber-100 hover:bg-amber-500/35'
                                : 'cursor-not-allowed border-slate-800 bg-slate-900/60 text-slate-600'
                            }`}
                          >
                            <span>+1 强化</span>
                            <span className="font-mono text-[9.5px] opacity-85">
                              {formatCompactNumber(cost1.gold)}金 · {cost1.dust}粉
                            </span>
                          </button>

                          <button
                            type="button"
                            data-ui-interactive="true"
                            data-testid={`enhance-5-${slot}`}
                            disabled={!can5}
                            onClick={() => onEnhanceSlot(slot, 5)}
                            className={`flex flex-col items-center rounded-lg border py-1.5 text-[11px] font-bold transition ${
                              can5
                                ? 'cursor-pointer border-emerald-400/70 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/35'
                                : 'cursor-not-allowed border-slate-800 bg-slate-900/60 text-slate-600'
                            }`}
                          >
                            <span>+5 连强</span>
                            <span className="font-mono text-[9.5px] opacity-85">
                              {formatCompactNumber(cost5.gold)}金 · {cost5.dust}粉
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ==================== 3. MYSTERY BLIND BOX (1x / 10x) ==================== */}
            {activeTab === 'blindbox' && (
              <div className="space-y-4">
                {/* Pity & Slot Selector Bar */}
                <div className="rounded-xl border border-fuchsia-500/35 bg-gradient-to-r from-fuchsia-950/50 via-[#121629] to-amber-950/45 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-black text-amber-200">
                        🎁 神秘赌装铁匠 · 未知暗金盲盒
                      </h3>
                      <p className="text-xs text-slate-300">
                        支持全槽位特惠随机抽，或<span className="font-bold text-cyan-300">指定部位定向赌装</span>精准补齐 6 件暗金套装！
                      </p>
                    </div>

                    {/* Lucky Pity Bar */}
                    <div className="w-64 rounded-xl border border-amber-400/40 bg-slate-950/80 p-2.5">
                      <div className="mb-1 flex items-center justify-between text-[11px]">
                        <span className="font-bold text-amber-300">★ 幸运暗金保底</span>
                        <span
                          data-testid="blindbox-pity"
                          className="font-mono font-black text-amber-100"
                        >
                          {snapshot.gamblePity} / {GAMBLE_PITY_MAX}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full bg-gradient-to-r from-fuchsia-500 via-rose-500 to-amber-400 transition-[width] duration-200"
                          style={{ width: `${pityPct}%` }}
                        />
                      </div>
                      <div className="mt-1 text-[10px] text-slate-400">
                        蓄满 100 幸运必出神话红装或暗金史诗套装！
                      </div>
                    </div>
                  </div>

                  {/* Target Slot Chips */}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      data-ui-interactive="true"
                      data-blindbox-slot="all"
                      onClick={() => setBlindBoxTargetSlot('all')}
                      className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                        blindBoxTargetSlot === 'all'
                          ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                          : 'border-slate-700 bg-slate-900/75 text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      ✦ 全部位随机 (特惠)
                    </button>
                    {EQUIP_SLOTS.map((slot) => {
                      const active = blindBoxTargetSlot === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          data-ui-interactive="true"
                          data-blindbox-slot={slot}
                          onClick={() => setBlindBoxTargetSlot(slot)}
                          className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                            active
                              ? 'border-cyan-400 bg-cyan-500/25 text-cyan-100'
                              : 'border-slate-700 bg-slate-900/75 text-slate-400 hover:text-slate-100'
                          }`}
                        >
                          定向·{SLOT_LABELS[slot].split(' ')[0]}
                        </button>
                      );
                    })}
                  </div>

                  {/* Pull Action Buttons */}
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      data-ui-interactive="true"
                      data-testid="blindbox-pull-1"
                      disabled={snapshot.gold < singleBoxCost}
                      onClick={() => onOpenBlindBox(1, targetSlotArg)}
                      className={`flex items-center gap-2 rounded-xl border px-5 py-2.5 text-sm font-black transition ${
                        snapshot.gold >= singleBoxCost
                          ? 'cursor-pointer border-cyan-400/80 bg-cyan-500/20 text-cyan-100 hover:bg-cyan-500/35'
                          : 'cursor-not-allowed border-slate-700 bg-slate-900/60 text-slate-600'
                      }`}
                    >
                      <span>🔨 单抽锻造</span>
                      <span className="font-mono text-xs text-amber-300">
                        {formatCompactNumber(singleBoxCost)} 金币
                      </span>
                    </button>

                    <button
                      type="button"
                      data-ui-interactive="true"
                      data-testid="blindbox-pull-10"
                      disabled={snapshot.gold < tenBoxCost}
                      onClick={() => onOpenBlindBox(10, targetSlotArg)}
                      className={`flex items-center gap-2.5 rounded-xl border-2 px-6 py-2.5 text-sm font-black transition ${
                        snapshot.gold >= tenBoxCost
                          ? 'darkgold-glow cursor-pointer border-amber-400 bg-gradient-to-r from-amber-500 via-orange-500 to-fuchsia-600 text-slate-950 hover:brightness-110'
                          : 'cursor-not-allowed border-slate-700 bg-slate-900/60 text-slate-600'
                      }`}
                    >
                      <span>🔥 十连锻造（必爆高阶光柱）</span>
                      <span className="rounded bg-black/25 px-2 py-0.5 font-mono text-xs text-amber-100">
                        {formatCompactNumber(tenBoxCost)} 金币
                      </span>
                    </button>
                  </div>
                </div>

                {/* 10-Card Glowing Reveal Panel */}
                {blindBoxReveal ? (
                  <div
                    data-testid="blindbox-reveal"
                    className="rounded-2xl border border-amber-400/50 bg-[radial-gradient(circle_at_50%_0%,rgba(245,158,11,0.22),rgba(9,13,24,0.96)_62%)] p-4 shadow-2xl"
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black text-amber-200">
                          ✨ 铁砧炸裂！本次锻造获得 {blindBoxReveal.items.length} 件装备
                        </span>
                        {blindBoxReveal.triggeredPity && (
                          <span className="darkgold-glow rounded-full border border-amber-400 bg-amber-500/25 px-2.5 py-0.5 text-xs font-black text-amber-200">
                            ★ 幸运保底触发！神装降临！
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          data-ui-interactive="true"
                          onClick={onEquipBestAll}
                          className="cursor-pointer rounded-lg border border-emerald-400/75 bg-emerald-500 px-3 py-1 text-xs font-black text-slate-950 hover:brightness-110"
                        >
                          ⚡ 一键穿最强
                        </button>
                        <button
                          type="button"
                          data-ui-interactive="true"
                          onClick={() => onFeedDragonJunk('blue')}
                          className="cursor-pointer rounded-lg border border-cyan-400/65 bg-cyan-500/20 px-3 py-1 text-xs font-bold text-cyan-200 hover:bg-cyan-500/35"
                        >
                          🐉 低阶一键喂小龙
                        </button>
                        <button
                          type="button"
                          data-ui-interactive="true"
                          onClick={onDismissBlindBoxReveal}
                          className="cursor-pointer rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:text-white"
                        >
                          收起结果
                        </button>
                      </div>
                    </div>

                    <div
                      className={`grid gap-2.5 ${
                        blindBoxReveal.items.length === 1
                          ? 'mx-auto max-w-[220px] grid-cols-1'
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
                              setHoveredItem({ item, x: r.right, y: r.top });
                            }}
                            onMouseLeave={() => setHoveredItem(null)}
                            className={`relative flex cursor-pointer flex-col items-center gap-1.5 overflow-hidden rounded-xl border p-3 text-center transition hover:scale-103 ${
                              item.rarity === 'darkgold' ? 'darkgold-glow' : ''
                            }`}
                            style={getRarityCardStyle(item.rarity)}
                          >
                            {/* Vertical mini beam glow for high-tier pulls */}
                            {isHighTier && (
                              <div
                                className="pointer-events-none absolute inset-x-0 top-0 h-14 opacity-45"
                                style={{
                                  background: `linear-gradient(180deg, ${cfg.colorHex}88 0%, transparent 100%)`,
                                }}
                              />
                            )}

                            <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-lg border border-white/15 bg-slate-950/75">
                              <ItemIconSvg {...itemToIconProps(item)} className="h-9 w-9" />
                            </div>

                            <div
                              className="relative z-10 max-w-full truncate text-xs font-extrabold"
                              style={{ color: cfg.colorHex }}
                            >
                              {item.name}
                            </div>

                            <div className="relative z-10 flex items-center gap-1 text-[10px] text-slate-300">
                              <span>{cfg.label}</span>
                              <span>·</span>
                              <span>{SLOT_LABELS[item.slot].split(' ')[0]}</span>
                            </div>

                            <div className="relative z-10 text-[10px] font-bold">
                              {isNowEquipped ? (
                                <span className="text-emerald-300">✓ 已穿戴</span>
                              ) : !stillInBag ? (
                                <span className="text-slate-500">已分解/喂龙</span>
                              ) : isUpgrade ? (
                                <span className="text-emerald-400">▲ 点击立即穿戴</span>
                              ) : (
                                <span className="text-slate-400">
                                  战力 {formatCompactNumber(item.powerScore)}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700/80 bg-slate-950/45 py-12 text-center">
                    <div className="text-3xl">⚒️</div>
                    <p className="mt-2 text-sm font-bold text-slate-200">
                      点击上方「十连锻造」，让 10 道品质光柱铺满铁砧！
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      全部位抽取性价比最高；缺少某件 6 件套部件时可切换上方定向槽位精准出货。
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* ==================== 4. DARK GOLD SHARD ALTAR ==================== */}
            {activeTab === 'altar' && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-[290px_1fr]">
                {/* Left Set Selector */}
                <div className="space-y-2">
                  <div className="text-xs font-bold text-amber-300">
                    全部 6 大跨界暗金史诗套装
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
                        className={`flex w-full cursor-pointer items-center justify-between rounded-xl border p-2.5 text-left transition ${
                          active
                            ? 'darkgold-glow border-amber-400 bg-amber-950/55'
                            : 'border-slate-700/75 bg-slate-900/70 hover:border-amber-500/45'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: accentHex }}
                            />
                            <span className="truncate text-xs font-extrabold text-amber-200">
                              {meta.name}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-[10px] text-slate-400">
                            觉醒：{meta.awakeningName}
                          </div>
                        </div>
                        <span className="shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10.5px] font-black text-amber-200">
                          {count}/{meta.maxPieces}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Right Set Breakdown & Craftable Pieces */}
                <div className="flex flex-col gap-3 rounded-xl border border-amber-500/35 bg-slate-950/75 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-white/10 pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-black text-amber-300">
                          ★ {altarMeta.name}（{altarMeta.maxPieces} 件套）
                        </h3>
                        <span className="rounded bg-amber-500/20 px-2 py-0.5 font-mono text-xs font-bold text-amber-200">
                          已穿戴 {altarEquippedCount} / {altarMeta.maxPieces}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-cyan-300">
                        专属觉醒大招：【{altarMeta.awakeningName}】（持续 {altarMeta.awakeningDurationSec} 秒无敌清屏）
                      </p>
                    </div>

                    <div className="rounded-lg border border-orange-400/40 bg-orange-950/45 px-3 py-1.5 text-right text-xs">
                      <div className="text-[10px] text-orange-200/80">单件保底兑换消耗</div>
                      <div className="font-mono font-black text-orange-300">
                        {altarCost.shards} 暗金碎片 + {formatCompactNumber(altarCost.gold)} 金币
                      </div>
                    </div>
                  </div>

                  {/* Per-Tier Progressive Bonuses */}
                  <div className="space-y-1 rounded-xl border border-white/8 bg-slate-900/75 p-3">
                    <div className="mb-1 text-[11px] font-bold text-amber-300">
                      逐件阶梯质变效果（每多 1 件战力与光效飙升）：
                    </div>
                    {getSetTierSummaries(selectedAltarSet, altarEquippedCount).map((line) => (
                      <div
                        key={line.pieces}
                        className={`flex items-start gap-1.5 text-xs ${
                          line.unlocked ? 'font-bold text-amber-200' : 'text-slate-400'
                        }`}
                      >
                        <span className="shrink-0 font-mono">
                          {line.unlocked ? '✓' : '○'} ({line.pieces}件)
                        </span>
                        <span>{line.description}</span>
                      </div>
                    ))}
                  </div>

                  {/* Craftable Slot Cards */}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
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
                      return (
                        <div
                          key={slot}
                          className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-[#12101a] p-2.5"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-500/60 bg-amber-950/50">
                              <ItemIconSvg
                                slot={slot}
                                primaryColor={altarMeta.themeColor}
                                secondaryColor={altarMeta.accentColor}
                                glowColor={altarMeta.themeColor}
                                glowIntensity={1.2}
                                className="h-7 w-7"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-xs font-extrabold text-amber-200">
                                {SLOT_LABELS[slot]}
                              </div>
                              <div className="text-[10px]">
                                {owned === 'equipped' ? (
                                  <span className="font-bold text-emerald-400">✓ 已穿戴</span>
                                ) : owned === 'bag' ? (
                                  <span className="font-bold text-cyan-300">✦ 背包已拥有</span>
                                ) : (
                                  <span className="text-slate-500">尚未收集</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            {bagMatch && (
                              <button
                                type="button"
                                data-ui-interactive="true"
                                data-testid={`equip-crafted-${selectedAltarSet}-${slot}`}
                                onClick={() => onEquipItem(bagMatch.uid)}
                                className="cursor-pointer rounded-lg border border-emerald-400/80 bg-emerald-500 px-2 py-1.5 text-[11px] font-black text-slate-950 hover:brightness-110"
                              >
                                穿戴
                              </button>
                            )}
                            <button
                              type="button"
                              data-ui-interactive="true"
                              data-testid={`craft-${selectedAltarSet}-${slot}`}
                              disabled={!canAfford}
                              onClick={() => onCraftDarkGoldPiece(selectedAltarSet, slot)}
                              className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-black transition ${
                                canAfford
                                  ? 'cursor-pointer border-amber-400 bg-gradient-to-b from-amber-400 to-orange-500 text-slate-950 hover:brightness-110'
                                  : 'cursor-not-allowed border-slate-700 bg-slate-900 text-slate-600'
                              }`}
                            >
                              ✦ 兑换
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== 5. 4-STAGE DRAGON PET ==================== */}
            {activeTab === 'dragon' && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-[360px_1fr]">
                {/* Left Dragon Hero Card */}
                <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-[radial-gradient(circle_at_50%_30%,rgba(245,158,11,0.22),rgba(11,15,26,0.96)_72%)] p-5 text-center">
                  <div className="space-y-1">
                    <span className="rounded-full border border-amber-400/50 bg-amber-500/18 px-3 py-0.5 text-xs font-black text-amber-200">
                      {dragonPet.stage} 阶形态 · Lv.{dragonPet.level}
                    </span>
                    <h3
                      data-testid="dragon-stage-title"
                      className="text-xl font-black text-white"
                    >
                      {DRAGON_STAGE_NAMES[dragonPet.stage]}
                    </h3>
                  </div>

                  <DragonStageEmblem stage={dragonPet.stage} className="h-32 w-32" />

                  {/* XP Bar */}
                  <div className="w-full space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300">成长经验</span>
                      <span className="font-mono font-bold text-emerald-300">
                        {dragonPet.stage >= 4
                          ? '已达究极满阶'
                          : `${dragonPet.xp} / ${dragonPet.xpToNext} XP`}
                      </span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full border border-emerald-400/40 bg-slate-950">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 via-cyan-400 to-amber-300 transition-[width] duration-200"
                        style={{ width: `${dragonPet.stage >= 4 ? 100 : dragonXpPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Active Passives */}
                  <div className="grid w-full grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl border border-white/8 bg-slate-950/75 p-2">
                      <div className="text-[10px] text-slate-400">自动吸宝范围</div>
                      <div className="font-mono font-bold text-cyan-300">
                        {dragonPet.stage >= 2 ? '全房间瞬吸' : `${dragonPet.autoLootRadius}px`}
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/8 bg-slate-950/75 p-2">
                      <div className="text-[10px] text-slate-400">装备爆率光环</div>
                      <div className="font-mono font-bold text-amber-300">
                        +{Math.round(dragonPet.magicFindBonus * 100)}%
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/8 bg-slate-950/75 p-2">
                      <div className="text-[10px] text-slate-400">龙吟增伤光环</div>
                      <div className="font-mono font-bold text-rose-300">
                        +{Math.round(dragonPet.damageAuraBonus * 100)}%
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/8 bg-slate-950/75 p-2">
                      <div className="text-[10px] text-slate-400">龙息技能</div>
                      <div className="truncate font-bold text-orange-300">
                        {DRAGON_STAGE_DETAILS[dragonPet.stage].breath}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Evolution Tree & Feeding Actions */}
                <div className="flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <h4 className="text-sm font-black text-amber-200">
                      四阶段外观与战力进化路线
                    </h4>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {([1, 2, 3, 4] as const).map((st) => {
                        const unlocked = dragonPet.stage >= st;
                        const current = dragonPet.stage === st;
                        const detail = DRAGON_STAGE_DETAILS[st];
                        return (
                          <div
                            key={st}
                            className={`flex items-center gap-3 rounded-xl border p-3 ${
                              current
                                ? 'darkgold-glow border-amber-400 bg-amber-950/35'
                                : unlocked
                                  ? 'border-emerald-500/40 bg-emerald-950/20'
                                  : 'border-slate-800 bg-slate-900/55 opacity-70'
                            }`}
                          >
                            <DragonStageEmblem stage={st} className="h-12 w-12 shrink-0" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="text-xs font-black"
                                  style={{ color: detail.color }}
                                >
                                  {st}阶 · {DRAGON_STAGE_NAMES[st]}
                                </span>
                                {current && (
                                  <span className="rounded bg-amber-500/25 px-1 text-[9.5px] font-bold text-amber-200">
                                    当前
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-[11px] leading-snug text-slate-300">
                                {detail.desc}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Junk Gear Feeding Bar */}
                  <div className="rounded-xl border border-emerald-500/30 bg-slate-950/75 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-black text-emerald-300">
                          🍖 喂食多余装备加速小龙进化
                        </h4>
                        <p className="text-[11px] text-slate-400">
                          小龙吞噬背包内低阶装备转化为进化经验，同时 <span className="font-bold text-amber-300">100% 返还金币与强化粉尘</span>！
                        </p>
                      </div>
                      <span className="font-mono text-xs text-slate-300">
                        背包当前 {snapshot.inventory.length} 件
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        data-ui-interactive="true"
                        data-testid="feed-dragon-green"
                        onClick={() => onFeedDragonJunk('green')}
                        className="cursor-pointer rounded-xl border border-emerald-400/70 bg-emerald-500/20 px-4 py-2 text-xs font-black text-emerald-200 hover:bg-emerald-500/35"
                      >
                        🐉 一键喂白/绿装
                      </button>
                      <button
                        type="button"
                        data-ui-interactive="true"
                        data-testid="feed-dragon-blue"
                        onClick={() => onFeedDragonJunk('blue')}
                        className="cursor-pointer rounded-xl border border-sky-400/70 bg-sky-500/20 px-4 py-2 text-xs font-black text-sky-200 hover:bg-sky-500/35"
                      >
                        🐉 一键喂蓝装及以下
                      </button>
                      <button
                        type="button"
                        data-ui-interactive="true"
                        data-testid="feed-dragon-purple"
                        onClick={() => onFeedDragonJunk('purple')}
                        className="cursor-pointer rounded-xl border border-purple-400/70 bg-purple-500/20 px-4 py-2 text-xs font-black text-purple-200 hover:bg-purple-500/35"
                      >
                        🐉 一键喂紫装及以下
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Floating Tooltip for Blind Box Reveal Cards */}
        {hoveredItem && (
          <div
            className="pointer-events-none fixed z-50"
            style={{
              left: Math.min(
                (typeof window !== 'undefined' ? window.innerWidth : 1280) - 320,
                Math.max(16, hoveredItem.x + 10),
              ),
              top: Math.max(
                12,
                Math.min(
                  (typeof window !== 'undefined' ? window.innerHeight : 720) - 460,
                  hoveredItem.y - 10,
                ),
              ),
            }}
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
