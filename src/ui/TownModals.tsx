import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type {
  DarkGoldSetId,
  DifficultyId,
  DungeonChapterId,
  EquipSlot,
  ItemInstance,
  RarityTier,
  UiSnapshot,
} from '../types';
import {
  GildedButton,
  GildedIcon,
  GildedPanel,
  type GildedIconName,
} from './gildedChrome';
import { ItemTooltip } from './ItemTooltip';
import { formatMirWan } from './itemVisuals';
import { MirDivineBeastPanel } from './town/MirDivineBeastPanel';
import { MirForgePanel } from './town/MirForgePanel';
import { MirPortalPanel } from './town/MirPortalPanel';
import { MirSynthesisAltarPanel } from './town/MirSynthesisAltarPanel';
import { MirTreasureBoxPanel } from './town/MirTreasureBoxPanel';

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

const MENGZHONG_NPC_TABS: readonly {
  id: TownModalTab;
  icon: GildedIconName;
  label: string;
}[] = [
  { id: 'portal', icon: 'portal', label: '激情打宝传送阵' },
  { id: 'blacksmith', icon: 'blacksmith', label: '皇冠至尊锻造炉' },
  { id: 'blindbox', icon: 'blindbox', label: '天关元宝寻宝匣' },
  { id: 'altar', icon: 'altar', label: '特戒神装合成炉' },
  { id: 'dragon', icon: 'dragon', label: '圣龙神兽驯养使' },
];

/**
 * Mengzhong Safe Town (`盟重省·土城安全区`) Modular NPC Modal Router Shell.
 * Routes cleanly to the 5 isolated `src/ui/town/*` panels while keeping `TownModalsProps` 100% compatible with `App.tsx`.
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

    if (!activeTab) {
      return null;
    }

    return (
      <div
        data-ui-interactive="true"
        data-testid="town-modal"
        className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#050306]/84 p-3.5 backdrop-blur-sm"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) {
            onClose();
          }
        }}
      >
        <GildedPanel
          variant="modal"
          ornateCorners
          className="flex max-h-[92vh] w-[1136px] max-w-[96vw] flex-col overflow-hidden"
        >
          {/* Mengzhong Town 5-NPC Tab Header */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#946b31]/50 bg-[linear-gradient(180deg,rgba(42,29,21,0.96)_0%,rgba(17,12,12,0.98)_100%)] px-4 py-2.5 shadow-[inset_0_1px_0_rgba(255,230,153,0.25)]">
            <div className="flex flex-wrap items-center gap-1.5">
              {MENGZHONG_NPC_TABS.map((tab) => {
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
                    className={`relative inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-black transition-all duration-150 ${
                      isActive
                        ? tab.id === 'altar'
                          ? 'ciying-prismatic-socket text-[#fff8dc]'
                          : 'border-[#ffe28a] bg-[linear-gradient(180deg,rgba(162,78,24,0.68)_0%,rgba(68,28,14,0.95)_100%)] text-[#fff5d1] shadow-[0_0_16px_rgba(220,169,76,0.38)]'
                        : 'border-[#6e5028]/55 bg-[#181210]/88 text-[#bda889] hover:border-[#dca94c]/85 hover:bg-[#261c16] hover:text-[#ffe699]'
                    }`}
                  >
                    <GildedIcon name={tab.icon} className="h-4 w-4" glow={isActive} />
                    <span className={isActive ? 'gilded-title' : ''}>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Currency Ledger & Close */}
            <div className="flex items-center gap-2.5 text-xs">
              <div className="gilded-inset flex items-center gap-3 rounded-lg px-3 py-1.5">
                <span
                  title="元宝"
                  className="gilded-num inline-flex items-center gap-1.5 font-mono font-black text-[#ffe48f]"
                >
                  <GildedIcon name="coin" className="h-3.5 w-3.5" />
                  <span>{formatMirWan(snapshot.gold, 1)}</span>
                </span>
                <span className="h-3.5 w-px bg-[#8c6630]/40" aria-hidden="true" />
                <span
                  title="黑铁精粹"
                  className="gilded-num inline-flex items-center gap-1.5 font-mono font-bold text-purple-300"
                >
                  <GildedIcon name="dust" className="h-3.5 w-3.5" />
                  <span>{formatMirWan(snapshot.dust, 1)}</span>
                </span>
                <span className="h-3.5 w-px bg-[#8c6630]/40" aria-hidden="true" />
                <span
                  title="十彩神石"
                  className="gilded-num inline-flex items-center gap-1.5 font-mono font-black text-[#7ef9ff]"
                >
                  <GildedIcon name="shard" className="h-3.5 w-3.5" />
                  <span>{formatMirWan(snapshot.darkGoldShards, 1)}</span>
                </span>
              </div>

              <GildedButton variant="iron" size="xs" onClick={onClose}>
                <GildedIcon name="close" className="h-3.5 w-3.5 text-[#ffe082]" />
                <span>关闭 (Esc)</span>
              </GildedButton>
            </div>
          </div>

          {/* Active Mengzhong NPC Chamber */}
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {activeTab === 'portal' && (
              <MirPortalPanel
                snapshot={snapshot}
                onEnterDungeon={onEnterDungeon}
                onEnterEndless={onEnterEndless}
              />
            )}

            {activeTab === 'blacksmith' && (
              <MirForgePanel
                snapshot={snapshot}
                economy={economy}
                onEnhanceSlot={onEnhanceSlot}
              />
            )}

            {activeTab === 'blindbox' && (
              <MirTreasureBoxPanel
                snapshot={snapshot}
                economy={economy}
                blindBoxReveal={blindBoxReveal}
                onOpenBlindBox={onOpenBlindBox}
                onDismissBlindBoxReveal={onDismissBlindBoxReveal}
                onEquipItem={onEquipItem}
                onEquipBestAll={onEquipBestAll}
                onFeedDragonJunk={onFeedDragonJunk}
                onHoverItem={setHoveredItem}
              />
            )}

            {activeTab === 'altar' && (
              <MirSynthesisAltarPanel
                snapshot={snapshot}
                economy={economy}
                onCraftDarkGoldPiece={onCraftDarkGoldPiece}
                onEquipItem={onEquipItem}
              />
            )}

            {activeTab === 'dragon' && (
              <MirDivineBeastPanel
                snapshot={snapshot}
                onFeedDragonJunk={onFeedDragonJunk}
              />
            )}
          </div>
        </GildedPanel>

        {/* Floating Tooltip for Treasure Box Reveal Cards */}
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
              hintText="点击即可立即穿戴神装"
            />
          </div>
        )}
      </div>
    );
  },
);

TownModals.displayName = 'TownModals';
