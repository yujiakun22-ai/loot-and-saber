import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DARKGOLD_SET_META,
  INVENTORY_CAPACITY,
  RARITY_CONFIG,
  SLOT_LABELS,
} from '../config/constants';
import type {
  ActiveSetBonus,
  EquipSlot,
  EquipmentLoadout,
  ItemInstance,
  RarityTier,
  UiSnapshot,
} from '../types';
import { formatCompactNumber } from '../utils/math';
import { ItemTooltip } from './ItemTooltip';
import { ItemIconSvg, getRarityCardStyle, itemToIconProps } from './itemVisuals';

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

const FILTER_OPTIONS: readonly { value: RarityTier | 'off'; label: string }[] = [
  { value: 'off', label: '自动过滤: 关闭' },
  { value: 'white', label: '自动过滤: 白装' },
  { value: 'green', label: '自动过滤: ≤绿装' },
  { value: 'blue', label: '自动过滤: ≤蓝装' },
  { value: 'purple', label: '自动过滤: ≤紫装' },
];

interface HoveredState {
  item: ItemInstance;
  isEquipped: boolean;
  anchorX: number;
  anchorY: number;
}

/**
 * Equipment & 60-Slot Inventory Modal with real-time animated Q-style Paper Doll preview.
 * Clicking any bag item equips it immediately in BOTH the modal preview and the live dungeon hero!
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
    const portraitCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const loadoutRef = useRef<EquipmentLoadout>(snapshot.equipment);
    const activeSetsRef = useRef<ActiveSetBonus[]>(snapshot.playerStats.activeSets);
    const [hovered, setHovered] = useState<HoveredState | null>(null);

    loadoutRef.current = snapshot.equipment;
    activeSetsRef.current = snapshot.playerStats.activeSets;

    // Clear stale tooltip when modal closes or hovered item disappears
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

    // Live animated Paper Doll preview loop (runs ONLY while modal is open)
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
            // Minimal crisp placeholder if renderer isn't bound yet
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.clearRect(0, 0, canvas.width, canvas.height);
              ctx.fillStyle = '#0f172a';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.fillStyle = '#94a3b8';
              ctx.font = '12px sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText('Paper Doll Preview', canvas.width / 2, canvas.height / 2);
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

    if (!isOpen) {
      return null;
    }

    const handleEnterItem = (
      e: React.MouseEvent<HTMLElement>,
      item: ItemInstance,
      isEquipped: boolean,
    ) => {
      const rect = e.currentTarget.getBoundingClientRect();
      setHovered({
        item,
        isEquipped,
        anchorX: rect.right,
        anchorY: rect.top,
      });
    };

    const renderEquipSlotTile = (slot: EquipSlot) => {
      const item = snapshot.equipment[slot];
      const enh = snapshot.enhancements[slot] ?? 0;

      return (
        <button
          key={slot}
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
          className={`group relative flex h-[62px] w-[62px] cursor-pointer flex-col items-center justify-center rounded-xl border transition hover:scale-105 ${
            item?.rarity === 'darkgold'
              ? 'darkgold-glow'
              : item
                ? ''
                : 'border-slate-700/80 bg-slate-900/75 hover:border-slate-500'
          }`}
          style={item ? getRarityCardStyle(item.rarity) : undefined}
        >
          {item ? (
            <>
              <ItemIconSvg {...itemToIconProps(item)} className="h-8 w-8" />
              <span
                className="max-w-[54px] truncate text-[9.5px] font-bold"
                style={{ color: RARITY_CONFIG[item.rarity].colorHex }}
              >
                {SLOT_LABELS[slot].split(' ')[0]}
              </span>
            </>
          ) : (
            <>
              <ItemIconSvg
                slot={slot}
                primaryColor={0x334155}
                secondaryColor={0x475569}
                glowIntensity={0}
                className="h-6 w-6 opacity-55"
              />
              <span className="mt-0.5 text-[9.5px] text-slate-500">
                {SLOT_LABELS[slot].split(' ')[0]}
              </span>
            </>
          )}

          {enh > 0 && (
            <span className="absolute -top-1.5 -right-1.5 rounded-full border border-amber-300/70 bg-amber-500 px-1.5 py-0.2 font-mono text-[9.5px] font-black text-slate-950 shadow">
              +{enh}
            </span>
          )}
        </button>
      );
    };

    // Compute viewport-safe floating tooltip coordinates
    const tooltipStyle = (() => {
      if (!hovered) return undefined;
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
      const cardW = 304;
      const hasCompareCard =
        !hovered.isEquipped &&
        snapshot.equipment[hovered.item.slot] !== null &&
        snapshot.equipment[hovered.item.slot]?.uid !== hovered.item.uid;
      const totalW = hasCompareCard ? cardW * 2 + 12 : cardW;

      let left = hovered.anchorX + 12;
      if (left + totalW > vw - 16) {
        left = Math.max(16, hovered.anchorX - totalW - 64);
      }
      const top = Math.max(12, Math.min(vh - 500, hovered.anchorY - 12));
      return { left, top };
    })();

    const { playerStats } = snapshot;

    return (
      <div
        data-ui-interactive="true"
        data-testid="equipment-modal"
        className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) {
            onClose();
          }
        }}
      >
        <div className="flex max-h-[90vh] w-[1080px] max-w-[96vw] flex-col overflow-hidden rounded-2xl border border-amber-500/40 bg-gradient-to-b from-[#111626] to-[#0a0d16] shadow-[0_24px_70px_rgba(0,0,0,0.85),0_0_40px_rgba(245,158,11,0.12)]">
          {/* Modal Header */}
          <div className="flex items-center justify-between border-b border-white/10 bg-slate-950/70 px-5 py-3">
            <div className="flex items-center gap-3">
              <h2 className="bg-gradient-to-r from-amber-200 via-amber-400 to-cyan-300 bg-clip-text text-lg font-black tracking-wide text-transparent">
                实时换装 · 英雄装备与背包
              </h2>
              <span className="rounded-full border border-cyan-400/35 bg-cyan-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-200">
                点击背包任意装备 0 延迟换装发光
              </span>
            </div>

            <div className="flex items-center gap-4 text-xs">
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
                className="cursor-pointer rounded-lg border border-slate-600 bg-slate-800/80 px-2.5 py-1 text-xs font-bold text-slate-200 transition hover:border-amber-400 hover:text-white"
              >
                关闭 (B / Esc)
              </button>
            </div>
          </div>

          {/* Two-Column Body */}
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-[410px_1fr]">
            {/* ================= LEFT COLUMN: LIVE PAPER DOLL + 8 SLOTS ================= */}
            <div className="flex flex-col gap-3 rounded-xl border border-white/8 bg-[#0b101d]/90 p-3.5">
              {/* Paper Doll Stage flanked by 4+4 Slots */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-col gap-2">
                  {LEFT_SLOTS.map(renderEquipSlotTile)}
                </div>

                {/* Live Animated Paper Doll Canvas */}
                <div className="relative flex flex-1 flex-col items-center justify-center rounded-2xl border border-amber-500/25 bg-[radial-gradient(circle_at_50%_45%,rgba(56,189,248,0.16),rgba(10,14,26,0.95)_72%)] p-2 shadow-inner">
                  <canvas
                    ref={portraitCanvasRef}
                    width={224}
                    height={252}
                    data-testid="paper-doll-preview"
                    className="h-[252px] w-[224px] rounded-xl"
                  />
                  <div className="mt-1 flex items-center gap-2 text-[10.5px] text-slate-400">
                    <span>实时 6 槽纸娃娃预览</span>
                    <span className="text-amber-300/90">
                      预计秒伤 {formatCompactNumber(playerStats.effectiveDps)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  {RIGHT_SLOTS.map(renderEquipSlotTile)}
                </div>
              </div>

              {/* Active Dark Gold Set Bonuses */}
              <div className="rounded-xl border border-amber-500/20 bg-slate-950/65 p-2.5">
                <div className="mb-1.5 flex items-center justify-between text-[11px]">
                  <span className="font-bold text-amber-300">★ 暗金史诗套装共鸣</span>
                  <span className="font-mono text-[10.5px] text-amber-200/80">
                    套装乘区 ×{playerStats.setDamageMultiplier.toFixed(2)}
                  </span>
                </div>
                {playerStats.activeSets.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {playerStats.activeSets.map((setBonus) => {
                      const meta = DARKGOLD_SET_META[setBonus.setId];
                      return (
                        <div
                          key={setBonus.setId}
                          className="darkgold-glow flex items-center gap-1.5 rounded-lg border border-amber-500/70 bg-amber-950/65 px-2 py-1 text-[11px]"
                        >
                          <span className="font-extrabold text-amber-300">
                            {meta.name}
                          </span>
                          <span className="rounded bg-amber-500/25 px-1 font-mono text-[10px] font-black text-amber-100">
                            {setBonus.equippedCount}/{setBonus.maxPieces}
                          </span>
                          {setBonus.ultimateUnlocked ? (
                            <span className="text-[10px] font-bold text-yellow-300">
                              终极觉醒
                            </span>
                          ) : setBonus.awakeningUnlocked ? (
                            <span className="text-[10px] font-bold text-cyan-300">
                              觉醒已开
                            </span>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    尚未穿戴暗金套装（凑齐 2~6 件触发强力逐件光效与专属觉醒大招）
                  </p>
                )}
              </div>

              {/* Compact Combat Stats Grid */}
              <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
                <div className="rounded-lg border border-white/6 bg-slate-900/70 py-1.5">
                  <div className="text-[9.5px] text-slate-400">攻击力</div>
                  <div className="font-mono font-bold text-amber-200">
                    {formatCompactNumber(
                      Math.round(playerStats.attack * (1 + playerStats.attackPct)),
                    )}
                  </div>
                </div>
                <div className="rounded-lg border border-white/6 bg-slate-900/70 py-1.5">
                  <div className="text-[9.5px] text-slate-400">暴击 / 暴伤</div>
                  <div className="font-mono font-bold text-rose-300">
                    {Math.round(playerStats.critRate * 100)}% /{' '}
                    {Math.round(playerStats.critDamage * 100)}%
                  </div>
                </div>
                <div className="rounded-lg border border-white/6 bg-slate-900/70 py-1.5">
                  <div className="text-[9.5px] text-slate-400">攻速</div>
                  <div className="font-mono font-bold text-cyan-300">
                    {playerStats.attackSpeed.toFixed(2)}/s
                  </div>
                </div>
                <div className="rounded-lg border border-white/6 bg-slate-900/70 py-1.5">
                  <div className="text-[9.5px] text-slate-400">吸血 / 掉宝</div>
                  <div className="font-mono font-bold text-emerald-300">
                    {Math.round(playerStats.lifesteal * 100)}% / +
                    {Math.round(playerStats.magicFind * 100)}%
                  </div>
                </div>
              </div>
            </div>

            {/* ================= RIGHT COLUMN: 60-SLOT INVENTORY GRID ================= */}
            <div className="flex min-h-0 flex-col gap-3 rounded-xl border border-white/8 bg-[#0b101d]/90 p-3.5">
              {/* Inventory Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold text-slate-100">战利品背包</span>
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-xs text-slate-300">
                    {snapshot.inventory.length} / {capacity}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-ui-interactive="true"
                    onClick={onEquipBestAll}
                    className="cursor-pointer rounded-lg border border-emerald-400/70 bg-gradient-to-b from-emerald-500 to-emerald-600 px-3 py-1.5 text-xs font-black text-slate-950 shadow-[0_0_12px_rgba(52,211,153,0.35)] transition hover:brightness-110"
                  >
                    ⚡ 一键穿最强
                  </button>

                  <button
                    type="button"
                    data-ui-interactive="true"
                    onClick={() => onSalvageBelowRarity(salvageCutoff)}
                    className="cursor-pointer rounded-lg border border-rose-400/55 bg-rose-500/20 px-3 py-1.5 text-xs font-bold text-rose-200 transition hover:bg-rose-500/30"
                  >
                    🔥 一键分解(≤{RARITY_CONFIG[salvageCutoff].label})
                  </button>

                  {onFeedDragonJunk && (
                    <button
                      type="button"
                      data-ui-interactive="true"
                      onClick={() => onFeedDragonJunk(salvageCutoff)}
                      className="cursor-pointer rounded-lg border border-cyan-400/55 bg-cyan-500/20 px-3 py-1.5 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/30"
                    >
                      🐉 喂小龙(≤{RARITY_CONFIG[salvageCutoff].label})
                    </button>
                  )}

                  <select
                    data-ui-interactive="true"
                    aria-label="自动过滤品质"
                    value={snapshot.autoFilterRarity ?? 'off'}
                    onChange={(e) => {
                      const v = e.target.value;
                      onSetAutoFilterRarity(v === 'off' ? null : (v as RarityTier));
                    }}
                    className="cursor-pointer rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 outline-none focus:border-amber-400"
                  >
                    {FILTER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 60-Slot Grid (10 cols x 6 rows) */}
              <div className="grid flex-1 grid-cols-6 gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-10">
                {bagCells.map((item, idx) => {
                  if (!item) {
                    return (
                      <div
                        key={`empty-${idx}`}
                        className="flex aspect-square items-center justify-center rounded-lg border border-slate-800/80 bg-slate-950/55"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-slate-800" />
                      </div>
                    );
                  }

                  const equipped = snapshot.equipment[item.slot];
                  const diff = item.powerScore - (equipped?.powerScore ?? 0);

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
                      className={`relative flex aspect-square cursor-pointer flex-col items-center justify-center rounded-lg border p-1 transition hover:z-10 hover:scale-105 ${
                        item.rarity === 'darkgold' ? 'darkgold-glow' : ''
                      }`}
                      style={getRarityCardStyle(item.rarity)}
                    >
                      <ItemIconSvg {...itemToIconProps(item)} className="h-7 w-7" />

                      {/* Power Comparison Arrow (Green Up / Red Down) */}
                      {diff > 0 ? (
                        <span className="absolute top-0.5 left-1 text-[10px] leading-none font-black text-emerald-400 drop-shadow">
                          ▲
                        </span>
                      ) : diff < 0 ? (
                        <span className="absolute top-0.5 left-1 text-[10px] leading-none font-black text-rose-400 drop-shadow">
                          ▼
                        </span>
                      ) : null}

                      {/* Dark Gold Set Tag */}
                      {item.setId && (
                        <span className="absolute top-0.5 right-0.5 rounded bg-amber-500/35 px-1 text-[8.5px] leading-tight font-black text-amber-200">
                          套
                        </span>
                      )}

                      {/* Slot / Level Footer */}
                      <span className="mt-0.5 max-w-full truncate text-[9px] leading-none text-slate-200/85">
                        {SLOT_LABELS[item.slot].slice(0, 2)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>提示：左键点击立即穿戴 · 右键分解 · Shift+右键喂小龙加速进化</span>
                <span className="text-emerald-400">▲ 战力提升</span>
              </div>
            </div>
          </div>
        </div>

        {/* Floating Rich Comparison Tooltip */}
        {hovered && tooltipStyle && (
          <div
            className="pointer-events-none fixed z-50 flex max-h-[calc(100vh-24px)] items-start gap-3 overflow-hidden"
            style={tooltipStyle}
          >
            <ItemTooltip
              item={hovered.item}
              equippedItem={snapshot.equipment[hovered.item.slot]}
              slotEnhancement={snapshot.enhancements[hovered.item.slot]}
              activeSets={snapshot.playerStats.activeSets}
              isEquipped={hovered.isEquipped}
              hintText={
                hovered.isEquipped
                  ? '点击卸下该装备'
                  : '左键穿戴 · 右键分解 · Shift+右键喂小龙'
              }
            />

            {/* Side-by-side Equipped Comparison Card when hovering a bag item */}
            {!hovered.isEquipped &&
              snapshot.equipment[hovered.item.slot] &&
              snapshot.equipment[hovered.item.slot]?.uid !== hovered.item.uid && (
                <div className="opacity-92">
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
