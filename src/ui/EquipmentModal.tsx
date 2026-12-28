import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  DARKGOLD_SET_META,
  INVENTORY_CAPACITY,
  RARITY_CONFIG,
} from '../config/constants';
import type {
  ActiveSetBonus,
  EquipSlot,
  EquipmentLoadout,
  ItemInstance,
  RarityTier,
  UiSnapshot,
} from '../types';
import {
  GildedButton,
  GildedCornerOrnament,
  GildedIcon,
  GildedPanel,
} from './gildedChrome';
import { ItemTooltip } from './ItemTooltip';
import {
  I3RarityCornerFrame,
  ItemIconSvg,
  MIR_SLOT_LABELS,
  formatMirExact,
  formatMirWan,
  getMirCombatPower,
  getMirHeroTitle,
  getRarityCardStyle,
  isItemPrismatic,
  isZeroTwoSecPrismatic,
  itemToIconProps,
} from './itemVisuals';

export type PaperDollPortraitRenderer = (
  canvas: HTMLCanvasElement,
  loadout: EquipmentLoadout,
  elapsedSec: number,
  activeSets?: ActiveSetBonus[],
) => void;

export interface EquipmentModalProps {
  isOpen: boolean;
  snapshot: UiSnapshot;
  renderPortrait?: PaperDollPortraitRenderer;
  onClose: () => void;
  onEquipItem: (uid: string) => void;
  onUnequipSlot: (slot: EquipSlot) => void;
  onEquipBestAll: () => void;
  onSalvageItem: (uid: string) => void;
  onSalvageBelowRarity: (maxRarity: RarityTier) => void;
  onFeedItemToDragon?: (uid: string) => void;
  onFeedDragonJunk?: (maxRarity: RarityTier) => void;
  onSetAutoFilterRarity: (rarity: RarityTier | null) => void;
}

const LEFT_SLOTS: readonly EquipSlot[] = ['helmet', 'armor', 'weapon', 'boots'];
const RIGHT_SLOTS: readonly EquipSlot[] = ['wings', 'offhand', 'necklace', 'ring'];

const FILTER_TIERS: readonly (RarityTier | 'off')[] = [
  'off',
  'white',
  'green',
  'blue',
  'purple',
];

interface HoveredState {
  item: ItemInstance;
  isEquipped: boolean;
  anchorLeft: number;
  anchorX: number;
  anchorY: number;
}

const MiniChevron: React.FC<{ up: boolean; className?: string }> = ({
  up,
  className = 'h-2.5 w-2.5',
}) => (
  <svg
    viewBox="0 0 10 10"
    className={`inline-block shrink-0 ${className}`}
    fill="currentColor"
    aria-hidden="true"
  >
    {up ? <polygon points="5,1.2 9.2,8.5 0.8,8.5" /> : <polygon points="0.8,1.5 9.2,1.5 5,8.8" />}
  </svg>
);

/**
 * HERO Engine × Scheme M3 Ten-Color Ciying Character Inner-View & 60-Slot Gold-Farming Warehouse.
 * Matches `mir_ten_color_ciying_ui_mockup_1798477774414.jpg` and authentic `sf05` `ref_00.jpg`.
 */
export const EquipmentModal: React.FC<EquipmentModalProps> = React.memo(
  ({
    isOpen,
    snapshot,
    renderPortrait,
    onClose,
    onEquipItem,
    onUnequipSlot,
    onEquipBestAll,
    onSalvageItem,
    onSalvageBelowRarity,
    onFeedItemToDragon,
    onFeedDragonJunk,
    onSetAutoFilterRarity,
  }) => {
    const uid = useId().replace(/:/g, '');
    const archGradId = `mir-inner-arch-${uid}`;
    const haloGradId = `mir-inner-halo-${uid}`;

    const innerPanelRef = useRef<HTMLDivElement | null>(null);
    const portraitCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const tooltipWrapRef = useRef<HTMLDivElement | null>(null);
    const loadoutRef = useRef<EquipmentLoadout>(snapshot.equipment);
    const activeSetsRef = useRef<ActiveSetBonus[]>(snapshot.playerStats.activeSets);
    const [hovered, setHovered] = useState<HoveredState | null>(null);

    loadoutRef.current = snapshot.equipment;
    activeSetsRef.current = snapshot.playerStats.activeSets;

    useEffect(() => {
      if (!isOpen) {
        setHovered(null);
      }
    }, [isOpen]);

    useEffect(() => {
      if (!hovered) return;
      const stillPresent = hovered.isEquipped
        ? snapshot.equipment[hovered.item.slot]?.uid === hovered.item.uid
        : snapshot.inventory.some((i) => i.uid === hovered.item.uid);
      if (!stillPresent) {
        setHovered(null);
      }
    }, [hovered, snapshot.equipment, snapshot.inventory]);

    useLayoutEffect(() => {
      const el = tooltipWrapRef.current;
      if (!hovered || !el || typeof window === 'undefined') return;
      const margin = 12;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const rect = el.getBoundingClientRect();

      let left = hovered.anchorX + margin;
      if (left + rect.width > vw - margin) {
        left = Math.max(margin, hovered.anchorLeft - rect.width - margin);
      }
      left = Math.max(margin, Math.min(vw - margin - rect.width, left));

      let top = hovered.anchorY - margin;
      if (top + rect.height > vh - margin) {
        top = vh - margin - rect.height;
      }
      top = Math.max(margin, top);

      el.style.left = `${Math.round(left)}px`;
      el.style.top = `${Math.round(top)}px`;
    }, [hovered, snapshot.equipment, snapshot.enhancements, snapshot.playerStats.activeSets]);

    // Live 60FPS Character Inner-View Canvas loop (active ONLY while modal is open)
    useEffect(() => {
      if (!isOpen) return;
      let rafId = 0;
      const startTime = performance.now();

      const drawFrame = (now: number) => {
        const canvas = portraitCanvasRef.current;
        if (canvas) {
          const elapsedSec = (now - startTime) * 0.001;
          if (renderPortrait) {
            renderPortrait(
              canvas,
              loadoutRef.current,
              elapsedSec,
              activeSetsRef.current,
            );
          } else {
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.clearRect(0, 0, canvas.width, canvas.height);
            }
          }
        }
        rafId = requestAnimationFrame(drawFrame);
      };

      rafId = requestAnimationFrame(drawFrame);
      return () => cancelAnimationFrame(rafId);
    }, [isOpen, renderPortrait]);

    const salvageCutoff: RarityTier = snapshot.autoFilterRarity ?? 'blue';
    const capacity = snapshot.inventoryCapacity || INVENTORY_CAPACITY;

    const bagCells = useMemo(() => {
      const cells: (ItemInstance | null)[] = new Array(capacity).fill(null);
      for (let i = 0; i < Math.min(capacity, snapshot.inventory.length); i++) {
        cells[i] = snapshot.inventory[i];
      }
      return cells;
    }, [capacity, snapshot.inventory]);

    const topSet = useMemo(() => {
      const sets = snapshot.playerStats.activeSets;
      if (!sets || sets.length === 0) return null;
      let best = sets[0];
      for (let i = 1; i < sets.length; i++) {
        if (sets[i].equippedCount > best.equippedCount) {
          best = sets[i];
        }
      }
      return best.equippedCount > 0 ? best : null;
    }, [snapshot.playerStats.activeSets]);

    const hasZeroTwoPrismatic = useMemo(() => {
      const slots = [...LEFT_SLOTS, ...RIGHT_SLOTS];
      for (const s of slots) {
        if (isZeroTwoSecPrismatic(snapshot.equipment[s])) return true;
      }
      return snapshot.playerStats.activeSets.some(
        (s) => s.setId === 'dragon_sovereign' && s.equippedCount >= 2,
      );
    }, [snapshot.equipment, snapshot.playerStats.activeSets]);

    if (!isOpen) {
      return null;
    }

    const combatPower = getMirCombatPower(snapshot);
    const heroTitle = getMirHeroTitle(snapshot);
    const { playerStats } = snapshot;
    const totalAtk = Math.round(playerStats.attack * (1 + playerStats.attackPct));

    const innerHeaderTitle = topSet
      ? `${DARKGOLD_SET_META[topSet.setId].name} (${topSet.equippedCount}/${topSet.maxPieces})`
      : '十彩刺影·第三季人物内观';

    const handleEnterItem = (
      e: React.MouseEvent<HTMLElement>,
      item: ItemInstance,
      isEquipped: boolean,
    ) => {
      const rect = e.currentTarget.getBoundingClientRect();
      // When hovering any of the 8 equipped sockets in the left Inner-View column,
      // anchor the tooltip X position to the right edge of the Inner-View column
      // so the 4.8-head Warlord portrait and all 8 equipped sockets remain 100% visible!
      const innerRect = isEquipped ? innerPanelRef.current?.getBoundingClientRect() : null;
      setHovered({
        item,
        isEquipped,
        anchorLeft: innerRect ? innerRect.left : rect.left,
        anchorX: innerRect ? innerRect.right : rect.right,
        anchorY: rect.top,
      });
    };

    const renderEquipSlotTile = (slot: EquipSlot) => {
      const item = snapshot.equipment[slot];
      const enh = snapshot.enhancements[slot] ?? 0;
      const prismatic = isItemPrismatic(item);
      const slotLabel = MIR_SLOT_LABELS[slot];

      return (
        <div key={slot} className="flex flex-col items-center gap-0.5">
          <button
            type="button"
            data-ui-interactive="true"
            data-equip-slot={slot}
            onClick={() => {
              if (item) {
                onUnequipSlot(slot);
              }
            }}
            onMouseEnter={(e) => {
              if (item) handleEnterItem(e, item, true);
            }}
            onMouseLeave={() => setHovered(null)}
            className={`group relative flex h-[64px] w-[64px] cursor-pointer flex-col items-center justify-center rounded-xl border transition-transform duration-150 hover:scale-105 ${
              prismatic
                ? 'ciying-prismatic-socket'
                : item
                  ? 'hover:brightness-110'
                  : 'gilded-inset border-[#6e5128]/55 hover:border-[#dca94c]/85'
            }`}
            style={item && !prismatic ? getRarityCardStyle(item.rarity) : undefined}
          >
            {item ? (
              <>
                <I3RarityCornerFrame rarity={item.rarity} size="sm" />
                <ItemIconSvg {...itemToIconProps(item)} className="relative z-10 h-12 w-12" />
              </>
            ) : (
              <>
                <span
                  className="pointer-events-none absolute inset-[3px] rounded-[8px] border border-[#ffe699]/10"
                  aria-hidden="true"
                />
                <ItemIconSvg
                  slot={slot}
                  isEmpty
                  className="relative z-10 h-10 w-10 opacity-70 transition group-hover:opacity-95"
                />
              </>
            )}

            {/* Slot Enhancement Badge */}
            {enh > 0 && (
              <span className="gilded-num absolute -top-1.5 -right-1.5 z-20 rounded-full border border-[#fff4c4]/90 bg-[linear-gradient(180deg,#f7d478_0%,#c28529_55%,#6e410d_100%)] px-1.5 py-[0.5px] font-mono text-[9px] font-black text-[#1c0f03] shadow">
                +{enh}
              </span>
            )}

            {/* 0.2s Prismatic Micro Dot */}
            {isZeroTwoSecPrismatic(item) && (
              <span className="absolute bottom-0.5 left-0.5 z-20 rounded bg-black/80 px-1 text-[8px] leading-tight font-black text-[#00f0ff]">
                十彩
              </span>
            )}
          </button>

          {/* Authentic Mir Under-Socket Nameplate */}
          <span
            className="max-w-[68px] truncate text-[10px] leading-tight font-bold"
            style={{
              color: item
                ? prismatic
                  ? '#ffe484'
                  : RARITY_CONFIG[item.rarity].colorHex
                : '#8d7a60',
            }}
          >
            {item ? item.name.replace(/^【[^】]+】/, '').replace(/^开天辟地·/, '') : slotLabel}
          </span>
        </div>
      );
    };

    return (
      <div
        data-ui-interactive="true"
        data-testid="equipment-modal"
        className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#050306]/84 p-3 backdrop-blur-sm"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) {
            onClose();
          }
        }}
      >
        <div className="grid max-h-[93vh] w-[1176px] max-w-[97vw] grid-cols-1 gap-3.5 overflow-y-auto lg:grid-cols-[468px_1fr]">
          {/* ================= LEFT COLUMN: 传奇人物内观神装台 ================= */}
          <GildedPanel
            ref={innerPanelRef}
            variant="modal"
            ornateCorners
            className="flex flex-col justify-between gap-2.5 p-3.5"
          >
            {/* Dragon-Crested Crown Header */}
            <div className="flex items-center justify-between gap-2 border-b border-[#946b31]/50 pb-2">
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <GildedIcon name="crown" className="h-4.5 w-4.5 shrink-0" glow />
                <h2 className="gilded-title truncate bg-gradient-to-b from-[#fff5cf] via-[#f0c05a] to-[#b87b22] bg-clip-text text-[15.5px] font-black text-transparent">
                  {innerHeaderTitle}
                </h2>
                {hasZeroTwoPrismatic && (
                  <span className="ciying-prismatic-socket shrink-0 rounded-full px-2 py-[1px] text-[9.5px] font-black text-[#fff7cc]">
                    每0.2秒十彩变色
                  </span>
                )}
              </div>

              <button
                type="button"
                data-ui-interactive="true"
                onClick={onClose}
                aria-label="关闭内观"
                className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded border border-[#9e7334]/75 bg-[#241612] text-[#f3d48c] transition hover:border-[#ffe699] hover:bg-rose-950/80 hover:text-white"
              >
                <GildedIcon name="close" className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Total Combat Power & Shanda Crown Title Plaque */}
            <div className="gilded-inset flex items-center justify-between gap-2 rounded-lg px-3 py-1.5">
              <div className="flex items-baseline gap-1.5">
                <span className="text-xs font-extrabold text-[#d8c19a]">总战力</span>
                <span className="gilded-num mir-power-text text-lg font-black tracking-tight">
                  {formatMirExact(combatPower)}
                </span>
                <span className="gilded-num text-[10.5px] font-bold text-[#ffe082]">
                  ({formatMirWan(combatPower, 1)})
                </span>
              </div>

              <span className="truncate rounded border border-[#dca94c]/55 bg-[#261812]/90 px-2 py-0.5 text-[10px] font-black text-[#ffe699]">
                {heroTitle}
              </span>
            </div>

            {/* Tall HERO Inner-View Stage: 4 Left Sockets + 260x340 Portrait Canvas + 4 Right Sockets */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col gap-2">
                {LEFT_SLOTS.map(renderEquipSlotTile)}
              </div>

              {/* Central 260x340 Obsidian & Ten-Color Soul-Ring Pedestal */}
              <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-[#c89643]/60 bg-[radial-gradient(ellipse_at_50%_46%,rgba(168,85,247,0.16)_0%,rgba(220,142,38,0.12)_34%,rgba(10,8,12,0.98)_76%)] px-1.5 pt-1 pb-1.5 shadow-[inset_0_0_28px_rgba(0,0,0,0.92)]">
                <GildedCornerOrnament
                  size="sm"
                  tone={hasZeroTwoPrismatic ? 'prismatic' : 'gold'}
                />

                {/* Subtle Gothic Dragon Arch & Soul-Ring Pedestal Backdrop */}
                <svg
                  viewBox="0 0 260 340"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id={archGradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#ffe699" stopOpacity="0.52" />
                      <stop offset="50%" stopColor="#c89135" stopOpacity="0.24" />
                      <stop offset="100%" stopColor="#ff2e93" stopOpacity="0.12" />
                    </linearGradient>
                    <radialGradient id={haloGradId} cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#00f0ff" stopOpacity="0.28" />
                      <stop offset="52%" stopColor="#ff2e93" stopOpacity="0.18" />
                      <stop offset="100%" stopColor="#000000" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <path
                    d="M16 318 V76 C16 34 68 12 130 8 C192 12 244 34 244 76 V318"
                    fill="none"
                    stroke={`url(#${archGradId})`}
                    strokeWidth="1.4"
                  />
                  <ellipse cx="130" cy="292" rx="98" ry="24" fill={`url(#${haloGradId})`} />
                  <ellipse
                    cx="130"
                    cy="292"
                    rx="84"
                    ry="18"
                    fill="none"
                    stroke="#ffe066"
                    strokeOpacity="0.38"
                    strokeWidth="1.2"
                    strokeDasharray="6 4"
                  />
                </svg>

                <canvas
                  ref={portraitCanvasRef}
                  width={260}
                  height={340}
                  data-testid="paper-doll-preview"
                  className="relative z-10 h-[340px] w-[260px]"
                />

                <div className="relative z-10 -mt-1 flex w-full items-center justify-between px-2.5 text-[10px]">
                  <span className="font-extrabold text-[#ffe082]">
                    {hasZeroTwoPrismatic ? '十彩魂环 · 已激活' : '玛法战神魂环'}
                  </span>
                  <span className="gilded-num font-mono font-bold text-[#7ef9ff]">
                    套装乘区 ×{playerStats.setDamageMultiplier.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                {RIGHT_SLOTS.map(renderEquipSlotTile)}
              </div>
            </div>

            {/* Bottom 6-Stat Plaque (攻击 / 生命 / 暴击 / 暴伤 / 虹魔吸血 / 百倍爆率加成) */}
            <div className="grid grid-cols-3 gap-1.5 text-[11px]">
              <div className="gilded-inset flex items-center justify-between rounded-lg px-2.5 py-1.5">
                <span className="text-[10px] font-bold text-[#b59f80]">攻击</span>
                <span className="gilded-num font-mono font-black text-[#ffe699]">
                  {formatMirExact(totalAtk)}
                </span>
              </div>
              <div className="gilded-inset flex items-center justify-between rounded-lg px-2.5 py-1.5">
                <span className="text-[10px] font-bold text-[#b59f80]">生命</span>
                <span className="gilded-num font-mono font-black text-rose-200">
                  {formatMirExact(Math.round(playerStats.maxHp))}
                </span>
              </div>
              <div className="gilded-inset flex items-center justify-between rounded-lg px-2.5 py-1.5">
                <span className="text-[10px] font-bold text-[#b59f80]">暴击</span>
                <span className="gilded-num font-mono font-black text-[#ff7aa2]">
                  {Math.round(playerStats.critRate * 100)}%
                </span>
              </div>
              <div className="gilded-inset flex items-center justify-between rounded-lg px-2.5 py-1.5">
                <span className="text-[10px] font-bold text-[#b59f80]">暴伤</span>
                <span className="gilded-num font-mono font-black text-amber-300">
                  {Math.round(playerStats.critDamage * 100)}%
                </span>
              </div>
              <div className="gilded-inset flex items-center justify-between rounded-lg px-2.5 py-1.5">
                <span className="text-[10px] font-bold text-[#b59f80]">虹魔吸血</span>
                <span className="gilded-num font-mono font-black text-[#10f59a]">
                  {Math.round(playerStats.lifesteal * 100)}%
                </span>
              </div>
              <div className="gilded-inset flex items-center justify-between rounded-lg px-2.5 py-1.5">
                <span className="text-[10px] font-bold text-[#b59f80]">百倍爆率</span>
                <span className="gilded-num font-mono font-black text-[#00f0ff]">
                  +{Math.round(playerStats.magicFind * 100)}%
                </span>
              </div>
            </div>
          </GildedPanel>

          {/* ================= RIGHT COLUMN: 黄金打金仓库 · 60格 ================= */}
          <GildedPanel
            variant="modal"
            ornateCorners
            className="flex min-h-0 flex-col justify-between gap-2.5 p-3.5"
          >
            {/* Warehouse Header Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#946b31]/50 pb-2">
              <div className="flex items-center gap-2">
                <GildedIcon name="bag" className="h-4.5 w-4.5" glow />
                <h2 className="gilded-title bg-gradient-to-b from-[#fff5cf] via-[#f0c05a] to-[#b87b22] bg-clip-text text-[15.5px] font-black text-transparent">
                  黄金打金仓库（{capacity}格）
                </h2>
                <span className="gilded-inset gilded-num rounded-md px-2 py-0.5 font-mono text-xs font-black text-[#ffe699]">
                  {snapshot.inventory.length} / {capacity}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {playerStats.activeSets.length > 0 && (
                  <div className="hidden flex-wrap items-center gap-1 sm:flex">
                    {playerStats.activeSets.slice(0, 2).map((setBonus) => (
                      <span
                        key={setBonus.setId}
                        className="rounded border border-amber-400/55 bg-amber-950/75 px-2 py-0.5 text-[10px] font-black text-[#ffe680]"
                      >
                        {DARKGOLD_SET_META[setBonus.setId].name.split('·')[0]}{' '}
                        {setBonus.equippedCount}/{setBonus.maxPieces}
                      </span>
                    ))}
                  </div>
                )}

                <GildedButton variant="iron" size="xs" onClick={onClose}>
                  <GildedIcon name="close" className="h-3.5 w-3.5 text-[#ffe082]" />
                  <span>关闭 (B / Esc)</span>
                </GildedButton>
              </div>
            </div>

            {/* 60-Slot Recessed Gilded Warehouse Grid (10 cols x 6 rows) */}
            <div className="grid flex-1 grid-cols-6 content-start gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-10">
              {bagCells.map((item, idx) => {
                if (!item) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="gilded-inset flex aspect-square items-center justify-center rounded-lg border-[#5e4422]/40"
                    >
                      <span
                        className="h-1.5 w-1.5 rotate-45 border border-[#6e5028]/55 bg-[#221813]"
                        aria-hidden="true"
                      />
                    </div>
                  );
                }

                const equipped = snapshot.equipment[item.slot];
                const diff = item.powerScore - (equipped?.powerScore ?? 0);
                const prismatic = isItemPrismatic(item);
                const zeroTwo = isZeroTwoSecPrismatic(item);
                const slotEnh = snapshot.enhancements[item.slot] ?? 0;

                return (
                  <button
                    key={item.uid}
                    type="button"
                    data-ui-interactive="true"
                    data-bag-item={item.uid}
                    onClick={() => onEquipItem(item.uid)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      if (e.shiftKey && onFeedItemToDragon) {
                        onFeedItemToDragon(item.uid);
                      } else {
                        onSalvageItem(item.uid);
                      }
                    }}
                    onMouseEnter={(e) => handleEnterItem(e, item, false)}
                    onMouseLeave={() => setHovered(null)}
                    className={`relative flex aspect-square cursor-pointer flex-col items-center justify-center rounded-lg border p-1 transition-transform duration-150 hover:z-10 hover:scale-105 ${
                      prismatic ? 'ciying-prismatic-socket' : 'hover:brightness-110'
                    }`}
                    style={prismatic ? undefined : getRarityCardStyle(item.rarity)}
                  >
                    <I3RarityCornerFrame rarity={item.rarity} size="xs" />
                    <ItemIconSvg {...itemToIconProps(item)} className="relative z-10 h-10 w-10" />

                    {/* Upgrade Green Triangle Indicator */}
                    {diff > 0 ? (
                      <span className="absolute top-0.5 left-0.5 z-20 flex h-3.5 w-3.5 items-center justify-center rounded-sm bg-emerald-950/90 text-[#10f59a] shadow-[0_0_6px_rgba(16,245,154,0.6)]">
                        <MiniChevron up className="h-2.5 w-2.5" />
                      </span>
                    ) : diff < 0 ? (
                      <span className="absolute top-0.5 left-0.5 z-20 flex h-3.5 w-3.5 items-center justify-center rounded-sm bg-rose-950/85 text-rose-400">
                        <MiniChevron up={false} className="h-2 w-2" />
                      </span>
                    ) : null}

                    {/* Prismatic / Set / Inherited Enhancement Tag */}
                    {zeroTwo ? (
                      <span className="absolute top-0.5 right-0.5 z-20 rounded border border-cyan-300/75 bg-[linear-gradient(90deg,#be185d,#0e7490)] px-1 text-[8px] leading-tight font-black text-white shadow">
                        十彩
                      </span>
                    ) : item.setId ? (
                      <span className="absolute top-0.5 right-0.5 z-20 rounded border border-amber-300/70 bg-[linear-gradient(180deg,#b45309_0%,#78350f_100%)] px-1 text-[8px] leading-tight font-black text-[#fef3c7] shadow">
                        套
                      </span>
                    ) : slotEnh > 0 ? (
                      <span className="gilded-num absolute top-0.5 right-0.5 z-20 rounded bg-black/75 px-0.5 font-mono text-[8px] leading-tight font-bold text-[#ffe082]">
                        +{slotEnh}
                      </span>
                    ) : null}

                    {/* Crisp Mir Slot Label */}
                    <span className="relative z-10 -mt-0.5 max-w-full truncate text-[9px] leading-none font-bold text-[#f2e4c9]/95 drop-shadow-[0_1px_1px_rgba(0,0,0,0.95)]">
                      {MIR_SLOT_LABELS[item.slot].slice(0, 2)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Bottom Warehouse Gold-Farming Action Controls & Currency Bar */}
            <div className="space-y-2 border-t border-[#946b31]/45 pt-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <GildedButton variant="gold" size="sm" onClick={onEquipBestAll}>
                  <GildedIcon name="dps" className="h-3.5 w-3.5" />
                  <span>一键穿戴最强</span>
                </GildedButton>

                <select
                  data-ui-interactive="true"
                  aria-label="自动回收过滤品质"
                  value={snapshot.autoFilterRarity ?? 'off'}
                  onChange={(e) => {
                    const v = e.target.value;
                    onSetAutoFilterRarity(v === 'off' ? null : (v as RarityTier));
                  }}
                  className="cursor-pointer rounded-lg border border-[#9e7334]/80 bg-[#171110] px-3 py-1.5 text-xs font-bold text-[#f5e7ca] shadow-[inset_0_1px_4px_rgba(0,0,0,0.8)] outline-none transition hover:border-[#ffe082]"
                >
                  {FILTER_TIERS.map((tier) => (
                    <option key={tier} value={tier} className="bg-[#171110] text-[#f5e7ca]">
                      {tier === 'off'
                        ? '自动回收过滤: 关闭'
                        : `自动过滤: ≤${RARITY_CONFIG[tier].label}`}
                    </option>
                  ))}
                </select>

                <div className="flex flex-wrap items-center gap-1.5">
                  <GildedButton
                    variant="crimson"
                    size="sm"
                    onClick={() => onSalvageBelowRarity(salvageCutoff)}
                  >
                    <GildedIcon name="coin" className="h-3.5 w-3.5" />
                    <span>回收兑元宝(≤{RARITY_CONFIG[salvageCutoff].label})</span>
                  </GildedButton>

                  {onFeedDragonJunk && (
                    <GildedButton
                      variant="emerald"
                      size="sm"
                      onClick={() => onFeedDragonJunk(salvageCutoff)}
                    >
                      <GildedIcon name="dragon" className="h-3.5 w-3.5" />
                      <span>一键回收喂圣龙</span>
                    </GildedButton>
                  )}
                </div>
              </div>

              {/* Bottom Currency Plaque (元宝 / 黑铁精粹 / 十彩神石) */}
              <div className="gilded-inset flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-xs">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="gilded-num inline-flex items-center gap-1.5 font-mono font-black text-[#ffe48f]">
                    <GildedIcon name="coin" className="h-4 w-4" />
                    <span>元宝: {formatMirExact(snapshot.gold)}</span>
                  </span>
                  <span className="gilded-num inline-flex items-center gap-1.5 font-mono font-bold text-purple-300">
                    <GildedIcon name="dust" className="h-4 w-4" />
                    <span>黑铁精粹: {formatMirExact(snapshot.dust)}</span>
                  </span>
                  <span className="gilded-num inline-flex items-center gap-1.5 font-mono font-black text-[#7ef9ff]">
                    <GildedIcon name="shard" className="h-4 w-4" />
                    <span>十彩神石: {formatMirExact(snapshot.darkGoldShards)}</span>
                  </span>
                </div>

                <span className="text-[10.5px] font-semibold text-[#b8a384]">
                  左键秒穿 · 右键回收 · Shift+右键喂圣龙
                </span>
              </div>
            </div>
          </GildedPanel>
        </div>

        {/* Floating Ten-Color Prismatic Comparison Tooltip */}
        {hovered && (
          <div
            ref={tooltipWrapRef}
            className="pointer-events-none fixed top-3 left-3 z-50 flex max-h-[calc(100vh-24px)] items-start gap-3"
          >
            <ItemTooltip
              item={hovered.item}
              equippedItem={snapshot.equipment[hovered.item.slot]}
              slotEnhancement={snapshot.enhancements[hovered.item.slot]}
              activeSets={snapshot.playerStats.activeSets}
              isEquipped={hovered.isEquipped}
              hintText={
                hovered.isEquipped
                  ? '点击卸下该神装'
                  : '左键穿戴 · 右键回收 · Shift+右键喂圣龙'
              }
            />

            {!hovered.isEquipped &&
              snapshot.equipment[hovered.item.slot] &&
              snapshot.equipment[hovered.item.slot]?.uid !== hovered.item.uid && (
                <div className="opacity-94">
                  <ItemTooltip
                    item={snapshot.equipment[hovered.item.slot]!}
                    slotEnhancement={snapshot.enhancements[hovered.item.slot]}
                    activeSets={snapshot.playerStats.activeSets}
                    isEquipped
                  />
                </div>
              )}
          </div>
        )}
      </div>
    );
  },
);

EquipmentModal.displayName = 'EquipmentModal';
