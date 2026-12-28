import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
import {
  GildedButton,
  GildedCornerOrnament,
  GildedDivider,
  GildedIcon,
  GildedPanel,
} from './gildedChrome';
import { ItemTooltip } from './ItemTooltip';
import {
  I3RarityCornerFrame,
  ItemIconSvg,
  getRarityCardStyle,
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
    {up ? <polygon points="5,1.2 9.2,8.4 0.8,8.4" /> : <polygon points="0.8,1.6 9.2,1.6 5,8.8" />}
  </svg>
);

/**
 * Dark Gilded Forge Equipment & 60-Slot Inventory Vault Modal
 * with live animated Q-style Paper Doll on a forged-gold altar pedestal.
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
    const archGradId = `altar-arch-${uid}`;
    const emberGradId = `altar-ember-${uid}`;
    const portraitCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const tooltipWrapRef = useRef<HTMLDivElement | null>(null);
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

    // Dynamically clamp floating tooltip to exact rendered dimensions before paint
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
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.clearRect(0, 0, canvas.width, canvas.height);
              ctx.fillStyle = '#14100e';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.fillStyle = '#a69276';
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
        anchorLeft: rect.left,
        anchorX: rect.right,
        anchorY: rect.top,
      });
    };

    const renderEquipSlotTile = (slot: EquipSlot) => {
      const item = snapshot.equipment[slot];
      const enh = snapshot.enhancements[slot] ?? 0;
      const isDarkGold = item?.rarity === 'darkgold';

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
          className={`group relative flex h-[64px] w-[64px] cursor-pointer flex-col items-center justify-center rounded-xl border transition-all duration-150 hover:scale-105 ${
            isDarkGold
              ? 'darkgold-glow'
              : item
                ? 'hover:brightness-110'
                : 'gilded-inset border-[#6b4f27]/50 hover:border-[#c89a47]/80'
          }`}
          style={item ? getRarityCardStyle(item.rarity) : undefined}
        >
          {item ? (
            <>
              <I3RarityCornerFrame rarity={item.rarity} size="sm" />
              <ItemIconSvg {...itemToIconProps(item)} className="relative z-10 h-11 w-11" />
              <span
                className="relative z-10 -mt-1 max-w-[56px] truncate text-[9.5px] leading-tight font-extrabold drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
                style={{
                  color: isDarkGold ? '#fde68a' : RARITY_CONFIG[item.rarity].colorHex,
                }}
              >
                {SLOT_LABELS[slot].split(' ')[0]}
              </span>
            </>
          ) : (
            <>
              <span
                className="pointer-events-none absolute inset-[3px] rounded-[8px] border border-[#f7de9a]/10"
                aria-hidden="true"
              />
              <ItemIconSvg
                slot={slot}
                isEmpty
                className="relative z-10 h-9 w-9 opacity-75 transition group-hover:opacity-95"
              />
              <span className="-mt-0.5 text-[9.5px] leading-tight font-semibold text-[#87745d]">
                {SLOT_LABELS[slot].split(' ')[0]}
              </span>
            </>
          )}

          {/* Embossed Antique-Gold Enhancement Medallion */}
          {enh > 0 && (
            <span className="gilded-num absolute -top-1.5 -right-1.5 z-20 rounded-full border border-[#fff2bf]/85 bg-[linear-gradient(180deg,#f5d073_0%,#c28529_55%,#74460f_100%)] px-1.5 py-[1px] font-mono text-[9.5px] font-black text-[#1d1004] shadow-[0_2px_6px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,251,235,0.7)]">
              +{enh}
            </span>
          )}
        </button>
      );
    };

    const { playerStats } = snapshot;

    return (
      <div
        data-ui-interactive="true"
        data-testid="equipment-modal"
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
          {/* Embossed Forged-Gold Title Banner */}
          <div className="relative flex flex-wrap items-center justify-between gap-3 border-b border-[#8c6630]/45 bg-[linear-gradient(180deg,rgba(44,31,22,0.92)_0%,rgba(20,14,11,0.96)_100%)] px-5 py-3 shadow-[inset_0_1px_0_rgba(247,222,154,0.22)]">
            <div className="flex items-center gap-3">
              <div className="gilded-bevel-gold flex h-9 w-9 items-center justify-center rounded-lg bg-[radial-gradient(circle_at_30%_25%,rgba(245,185,76,0.28),rgba(24,16,12,0.96)_72%)]">
                <GildedIcon name="sword" className="h-5 w-5" glow />
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="gilded-title bg-gradient-to-b from-[#fff3cc] via-[#e9bd62] to-[#b87f2b] bg-clip-text text-lg font-black text-transparent">
                  实时换装 · 英雄装备与背包
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#d6a954]/45 bg-[#2a1d12]/85 px-2.5 py-0.5 text-[11px] font-bold text-[#f3d48c]">
                  <GildedIcon name="sparkles" className="h-3 w-3" />
                  <span>点击背包任意装备 0 延迟换装发光</span>
                </span>
              </div>
            </div>

            {/* Forged Currency Strip & Close */}
            <div className="flex items-center gap-2.5 text-xs">
              <div className="gilded-inset flex items-center gap-3.5 rounded-lg px-3 py-1.5">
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
                <span>关闭 (B / Esc)</span>
              </GildedButton>
            </div>
          </div>

          {/* Two-Column Body */}
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-[424px_1fr]">
            {/* ================= LEFT COLUMN: FORGED-GOLD ALTAR + 8 JEWELED SOCKETS ================= */}
            <GildedPanel variant="iron" className="flex flex-col gap-3 p-3.5">
              {/* Paper Doll Altar Stage flanked by 4+4 Jeweled Slots */}
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex flex-col gap-2">
                  {LEFT_SLOTS.map(renderEquipSlotTile)}
                </div>

                {/* Grand Forged-Gold Altar Pedestal */}
                <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden rounded-2xl border border-[#c89643]/55 bg-[radial-gradient(ellipse_at_50%_42%,rgba(234,132,38,0.22)_0%,rgba(124,45,18,0.16)_38%,rgba(14,10,8,0.97)_78%)] p-2 shadow-[inset_0_0_28px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(247,222,154,0.3)]">
                  <GildedCornerOrnament size="sm" tone="darkgold" />

                  {/* Gothic Dragon-Crest Arch & Glowing Altar Floor Ring SVG */}
                  <svg
                    viewBox="0 0 240 276"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id={archGradId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#fde68a" stopOpacity="0.62" />
                        <stop offset="48%" stopColor="#c99137" stopOpacity="0.34" />
                        <stop offset="100%" stopColor="#7c2d12" stopOpacity="0.1" />
                      </linearGradient>
                      <radialGradient id={emberGradId} cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.45" />
                        <stop offset="55%" stopColor="#ea580c" stopOpacity="0.22" />
                        <stop offset="100%" stopColor="#000000" stopOpacity="0" />
                      </radialGradient>
                    </defs>

                    {/* Outer Gothic Forged Arch */}
                    <path
                      d="M18 250 V84 C18 38 66 14 120 10 C174 14 222 38 222 84 V250"
                      fill="none"
                      stroke={`url(#${archGradId})`}
                      strokeWidth="1.6"
                    />
                    <path
                      d="M28 246 V88 C28 48 70 26 120 22 C170 26 212 48 212 88 V246"
                      fill="none"
                      stroke="#d6a954"
                      strokeOpacity="0.22"
                      strokeWidth="1"
                      strokeDasharray="4 4"
                    />
                    {/* Top Dragon-Crest Keystone */}
                    <polygon
                      points="120,6 129,16 120,24 111,16"
                      fill="#7c2d12"
                      stroke="#fde68a"
                      strokeWidth="1"
                      opacity="0.82"
                    />
                    <circle cx="120" cy="15.5" r="2.2" fill="#fbbf24" />
                    {/* Warm Ember Pedestal Stone & Runic Rings under hero's feet */}
                    <ellipse cx="120" cy="214" rx="88" ry="26" fill={`url(#${emberGradId})`} />
                    <ellipse
                      cx="120"
                      cy="214"
                      rx="76"
                      ry="20"
                      fill="rgba(26,17,12,0.58)"
                      stroke="#d6a954"
                      strokeOpacity="0.48"
                      strokeWidth="1.4"
                    />
                    <ellipse
                      cx="120"
                      cy="214"
                      rx="58"
                      ry="14"
                      fill="none"
                      stroke="#f59e0b"
                      strokeOpacity="0.38"
                      strokeWidth="1"
                      strokeDasharray="5 3"
                    />
                  </svg>

                  <canvas
                    ref={portraitCanvasRef}
                    width={224}
                    height={252}
                    data-testid="paper-doll-preview"
                    className="relative z-10 h-[252px] w-[224px] rounded-xl"
                  />

                  <div className="relative z-10 mt-1 flex w-full items-center justify-between border-t border-[#8c6630]/35 px-2 pt-1.5 text-[10.5px]">
                    <span className="text-[#a69276]">实时 6 槽圣坛预览</span>
                    <span className="gilded-num inline-flex items-center gap-1 font-mono font-black text-[#f7de9a]">
                      <GildedIcon name="dps" className="h-3 w-3" glow />
                      <span>秒伤 {formatCompactNumber(playerStats.effectiveDps)}</span>
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  {RIGHT_SLOTS.map(renderEquipSlotTile)}
                </div>
              </div>

              <GildedDivider className="my-0.5" />

              {/* Dark Gold Set Resonance — Forged Grimoire Plaque */}
              <GildedPanel variant="inset" className="p-2.5">
                <div className="mb-1.5 flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-extrabold text-[#f7de9a]">
                    <GildedIcon name="crown" className="h-3.5 w-3.5" glow />
                    <span className="gilded-title">暗金史诗套装共鸣</span>
                  </span>
                  <span className="gilded-num rounded border border-[#d6a954]/45 bg-[#2d1e12]/80 px-1.5 py-0.5 font-mono text-[10px] font-black text-amber-200">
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
                          className="darkgold-glow flex items-center gap-1.5 rounded-lg border border-amber-400/75 bg-[linear-gradient(135deg,rgba(124,45,18,0.68)_0%,rgba(28,16,10,0.94)_100%)] px-2 py-1 text-[11px]"
                        >
                          <GildedIcon name="star" className="h-3 w-3" glow />
                          <span className="gilded-title font-black text-[#fde68a]">
                            {meta.name}
                          </span>
                          <span className="gilded-num rounded border border-amber-400/45 bg-amber-950/90 px-1 font-mono text-[10px] font-black text-amber-100">
                            {setBonus.equippedCount}/{setBonus.maxPieces}
                          </span>
                          {setBonus.ultimateUnlocked ? (
                            <span className="rounded bg-amber-500/25 px-1 text-[9.5px] font-black text-yellow-200">
                              终极觉醒
                            </span>
                          ) : setBonus.awakeningUnlocked ? (
                            <span className="rounded bg-sky-500/20 px-1 text-[9.5px] font-bold text-sky-200">
                              觉醒已开
                            </span>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[11px] text-[#8a765e]">
                    尚未穿戴暗金套装（凑齐 2~6 件触发强力逐件光效与专属觉醒大招）
                  </p>
                )}
              </GildedPanel>

              {/* Engraved Forged-Metal Hero Stat Ledger */}
              <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
                <div className="gilded-inset rounded-lg px-1 py-1.5">
                  <div className="text-[9.5px] font-semibold text-[#a69276]">攻击力</div>
                  <div className="gilded-num mt-0.5 font-mono font-black text-[#f7de9a]">
                    {formatCompactNumber(
                      Math.round(playerStats.attack * (1 + playerStats.attackPct)),
                    )}
                  </div>
                </div>
                <div className="gilded-inset rounded-lg px-1 py-1.5">
                  <div className="text-[9.5px] font-semibold text-[#a69276]">暴击 / 暴伤</div>
                  <div className="gilded-num mt-0.5 font-mono font-black text-rose-300">
                    {Math.round(playerStats.critRate * 100)}% /{' '}
                    {Math.round(playerStats.critDamage * 100)}%
                  </div>
                </div>
                <div className="gilded-inset rounded-lg px-1 py-1.5">
                  <div className="text-[9.5px] font-semibold text-[#a69276]">攻速</div>
                  <div className="gilded-num mt-0.5 font-mono font-black text-sky-300">
                    {playerStats.attackSpeed.toFixed(2)}/s
                  </div>
                </div>
                <div className="gilded-inset rounded-lg px-1 py-1.5">
                  <div className="text-[9.5px] font-semibold text-[#a69276]">吸血 / 掉宝</div>
                  <div className="gilded-num mt-0.5 font-mono font-black text-emerald-300">
                    {Math.round(playerStats.lifesteal * 100)}% / +
                    {Math.round(playerStats.magicFind * 100)}%
                  </div>
                </div>
              </div>
            </GildedPanel>

            {/* ================= RIGHT COLUMN: 60-SLOT INVENTORY VAULT ================= */}
            <GildedPanel variant="iron" className="flex min-h-0 flex-col gap-3 p-3.5">
              {/* Gilded Vault Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#8c6630]/35 pb-2.5">
                <div className="flex items-center gap-2">
                  <GildedIcon name="bag" className="h-4 w-4" glow />
                  <span className="gilded-title text-sm font-black text-[#f7de9a]">
                    战利品宝库
                  </span>
                  <span className="gilded-inset gilded-num rounded-md px-2 py-0.5 font-mono text-xs font-bold text-[#e4cfa6]">
                    {snapshot.inventory.length} / {capacity}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <GildedButton variant="gold" size="xs" onClick={onEquipBestAll}>
                    <GildedIcon name="dps" className="h-3.5 w-3.5" />
                    <span>一键穿最强</span>
                  </GildedButton>

                  <GildedButton
                    variant="crimson"
                    size="xs"
                    onClick={() => onSalvageBelowRarity(salvageCutoff)}
                  >
                    <GildedIcon name="flame_slash" className="h-3.5 w-3.5" />
                    <span>一键分解(≤{RARITY_CONFIG[salvageCutoff].label})</span>
                  </GildedButton>

                  {onFeedDragonJunk && (
                    <GildedButton
                      variant="emerald"
                      size="xs"
                      onClick={() => onFeedDragonJunk(salvageCutoff)}
                    >
                      <GildedIcon name="dragon" className="h-3.5 w-3.5" />
                      <span>喂小龙(≤{RARITY_CONFIG[salvageCutoff].label})</span>
                    </GildedButton>
                  )}

                  <select
                    data-ui-interactive="true"
                    aria-label="自动过滤品质"
                    value={snapshot.autoFilterRarity ?? 'off'}
                    onChange={(e) => {
                      const v = e.target.value;
                      onSetAutoFilterRarity(v === 'off' ? null : (v as RarityTier));
                    }}
                    className="cursor-pointer rounded-md border border-[#8f6a34]/70 bg-[#17110d] px-2.5 py-1 text-[11px] font-bold text-[#f3e5c7] shadow-[inset_0_1px_4px_rgba(0,0,0,0.75)] outline-none transition hover:border-[#d6a954] focus:border-[#f7de9a]"
                  >
                    {FILTER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value} className="bg-[#17110d] text-[#f3e5c7]">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 60-Slot Tactile Recessed Iron-Bevel Grid (10 cols x 6 rows) */}
              <div className="grid flex-1 grid-cols-6 gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-10">
                {bagCells.map((item, idx) => {
                  if (!item) {
                    return (
                      <div
                        key={`empty-${idx}`}
                        className="gilded-inset flex aspect-square items-center justify-center rounded-lg border-[#5e4422]/35"
                      >
                        <span
                          className="h-1.5 w-1.5 rotate-45 border border-[#6e5028]/55 bg-[#241a13]"
                          aria-hidden="true"
                        />
                      </div>
                    );
                  }

                  const equipped = snapshot.equipment[item.slot];
                  const diff = item.powerScore - (equipped?.powerScore ?? 0);
                  const isDarkGold = item.rarity === 'darkgold';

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
                      className={`relative flex aspect-square cursor-pointer flex-col items-center justify-center rounded-lg border p-1 transition-all duration-150 hover:z-10 hover:scale-105 hover:brightness-110 ${
                        isDarkGold ? 'darkgold-glow' : ''
                      }`}
                      style={getRarityCardStyle(item.rarity)}
                    >
                      <I3RarityCornerFrame rarity={item.rarity} size="xs" />
                      <ItemIconSvg {...itemToIconProps(item)} className="relative z-10 h-9 w-9" />

                      {/* Crisp SVG Power Comparison Indicator */}
                      {diff > 0 ? (
                        <span className="absolute top-0.5 left-0.5 z-20 flex h-3.5 w-3.5 items-center justify-center rounded-sm bg-emerald-950/85 text-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.55)]">
                          <MiniChevron up className="h-2.5 w-2.5" />
                        </span>
                      ) : diff < 0 ? (
                        <span className="absolute top-0.5 left-0.5 z-20 flex h-3.5 w-3.5 items-center justify-center rounded-sm bg-rose-950/80 text-rose-400">
                          <MiniChevron up={false} className="h-2.5 w-2.5" />
                        </span>
                      ) : null}

                      {/* Dark Gold Set Medallion Tag */}
                      {item.setId && (
                        <span className="absolute top-0.5 right-0.5 z-20 rounded border border-amber-300/60 bg-[linear-gradient(180deg,#b45309_0%,#78350f_100%)] px-1 text-[8.5px] leading-tight font-black text-[#fef3c7] shadow">
                          套
                        </span>
                      )}

                      {/* Slot Footer */}
                      <span className="relative z-10 -mt-0.5 max-w-full truncate text-[9px] leading-none font-semibold text-[#ede0c5]/90 drop-shadow-[0_1px_1px_rgba(0,0,0,0.95)]">
                        {SLOT_LABELS[item.slot].slice(0, 2)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#8c6630]/35 pt-2 text-[11px] text-[#a69276]">
                <span>提示：左键点击立即穿戴 · 右键分解 · Shift+右键喂小龙加速进化</span>
                <span className="inline-flex items-center gap-1 font-bold text-emerald-400">
                  <MiniChevron up className="h-2.5 w-2.5" />
                  <span>战力提升</span>
                </span>
              </div>
            </GildedPanel>
          </div>
        </GildedPanel>

        {/* Floating Rich Comparison Tooltip */}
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
