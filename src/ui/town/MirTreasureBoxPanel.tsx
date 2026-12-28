import React, { useState } from 'react';
import {
  CHAPTER_CONFIG,
  EQUIP_SLOTS,
  GAMBLE_PITY_MAX,
  RARITY_CONFIG,
} from '../../config/constants';
import type { EquipSlot, ItemInstance, RarityTier, UiSnapshot } from '../../types';
import type { BlindBoxRevealResult, TownEconomyHelpers } from '../TownModals';
import { GildedButton, GildedIcon, GildedPanel } from '../gildedChrome';
import {
  I3RarityCornerFrame,
  ItemIconSvg,
  MIR_SLOT_LABELS,
  formatMirWan,
  getItemCiyingTierName,
  getRarityCardStyle,
  isItemPrismatic,
  itemToIconProps,
} from '../itemVisuals';

export interface MirTreasureBoxPanelProps {
  snapshot: UiSnapshot;
  economy: TownEconomyHelpers;
  blindBoxReveal: BlindBoxRevealResult | null;
  onOpenBlindBox: (count: 1 | 10, targetSlot?: EquipSlot) => void;
  onDismissBlindBoxReveal: () => void;
  onEquipItem: (uid: string) => void;
  onEquipBestAll: () => void;
  onFeedDragonJunk: (maxRarity: RarityTier) => void;
  onHoverItem: (
    payload: { item: ItemInstance; left: number; x: number; y: number } | null,
  ) => void;
}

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

/**
 * Mengzhong Town NPC 3: 天关元宝寻宝匣（单抽/十连爆十彩光柱 + 100幸运必出耀阳/十彩）
 */
export const MirTreasureBoxPanel: React.FC<MirTreasureBoxPanelProps> = React.memo(
  ({
    snapshot,
    economy,
    blindBoxReveal,
    onOpenBlindBox,
    onDismissBlindBoxReveal,
    onEquipItem,
    onEquipBestAll,
    onFeedDragonJunk,
    onHoverItem,
  }) => {
    const [targetSlot, setTargetSlot] = useState<EquipSlot | 'all'>('all');

    const currentItemLevel = CHAPTER_CONFIG[snapshot.chapterId].baseItemLevel;
    const targetSlotArg = targetSlot === 'all' ? undefined : targetSlot;
    const singleBoxCost = economy.getBlindBoxCost(1, targetSlotArg, currentItemLevel);
    const tenBoxCost = economy.getBlindBoxCost(10, targetSlotArg, currentItemLevel);
    const pityPct = Math.min(100, (snapshot.gamblePity / GAMBLE_PITY_MAX) * 100);

    return (
      <div className="space-y-4">
        <GildedPanel variant="prismatic" ornateCorners className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="gilded-bevel-gold flex h-11 w-11 items-center justify-center rounded-xl bg-[radial-gradient(circle_at_35%_25%,rgba(255,46,147,0.38),rgba(26,12,26,0.96)_75%)]">
                <GildedIcon name="blindbox" className="h-6 w-6" glow />
              </div>
              <div>
                <h3 className="gilded-title text-base font-black text-[#fff3b0]">
                  天关元宝寻宝匣 · 十连狂爆十彩通天光柱
                </h3>
                <p className="text-xs text-[#efe0c6]">
                  支持全槽位特惠随机寻宝，或
                  <span className="font-black text-[#00f0ff]"> 定向锁定特戒/神兵/神翼 </span>
                  精准补齐开天辟地 6 件套！
                </p>
              </div>
            </div>

            {/* 100-Lucky Pity Meter (GPU scaleX only — zero animated width!) */}
            <GildedPanel variant="inset" className="w-72 border-[#dca94c]/60 p-2.5">
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 font-black text-[#ffe699]">
                  <GildedIcon name="star" className="h-3.5 w-3.5" glow />
                  <span>天关幸运必爆值</span>
                </span>
                <span
                  data-testid="blindbox-pity"
                  className="gilded-num font-mono font-black text-[#00f0ff]"
                >
                  {snapshot.gamblePity} / {GAMBLE_PITY_MAX}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#8c6630]/60 bg-[#0d090b] p-[1px]">
                <div
                  className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#ff2e93] via-[#ffe066] to-[#00f0ff] transition-transform duration-200 will-change-transform"
                  style={{ transform: `scaleX(${pityPct / 100})` }}
                />
              </div>
              <div className="mt-1 text-[10px] text-[#cbb899]">
                满 100 幸运必爆【耀阳至尊】或【开天十彩】终极神装！
              </div>
            </GildedPanel>
          </div>

          {/* Target Slot Filter Chips */}
          <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
            <GildedButton
              variant={targetSlot === 'all' ? 'gold' : 'iron'}
              size="xs"
              active={targetSlot === 'all'}
              data-blindbox-slot="all"
              onClick={() => setTargetSlot('all')}
            >
              <GildedIcon name="sparkles" className="h-3 w-3" />
              <span>全部位特惠寻宝</span>
            </GildedButton>
            {EQUIP_SLOTS.map((slot) => {
              const active = targetSlot === slot;
              return (
                <GildedButton
                  key={slot}
                  variant={active ? 'prismatic' : 'iron'}
                  size="xs"
                  active={active}
                  data-blindbox-slot={slot}
                  onClick={() => setTargetSlot(slot)}
                >
                  <span>定向·{MIR_SLOT_LABELS[slot]}</span>
                </GildedButton>
              );
            })}
          </div>

          {/* Single & Ten-Pull Action Buttons */}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <GildedButton
              variant="iron"
              size="md"
              data-testid="blindbox-pull-1"
              disabled={snapshot.gold < singleBoxCost}
              onClick={() => onOpenBlindBox(1, targetSlotArg)}
              className="px-5 py-2.5"
            >
              <GildedIcon name="blindbox" className="h-4 w-4" />
              <span>天关单抽寻宝</span>
              <span className="gilded-num inline-flex items-center gap-1 rounded border border-[#8c6630]/55 bg-[#120c0d]/85 px-2 py-0.5 font-mono text-xs text-[#ffe699]">
                <GildedIcon name="coin" className="h-3.5 w-3.5" />
                <span>{formatMirWan(singleBoxCost, 1)}</span>
              </span>
            </GildedButton>

            <GildedButton
              variant="gold"
              size="md"
              data-testid="blindbox-pull-10"
              disabled={snapshot.gold < tenBoxCost}
              onClick={() => onOpenBlindBox(10, targetSlotArg)}
              className="px-6 py-2.5"
            >
              <GildedIcon name="awakening" className="h-4 w-4" />
              <span className="gilded-title">天关十连寻宝（必爆高阶光柱）</span>
              <span className="gilded-num inline-flex items-center gap-1 rounded bg-[#231204]/90 px-2 py-0.5 font-mono text-xs text-[#ffe680]">
                <GildedIcon name="coin" className="h-3.5 w-3.5" />
                <span>{formatMirWan(tenBoxCost, 1)}</span>
              </span>
            </GildedButton>
          </div>
        </GildedPanel>

        {/* 10-Card Treasure Pillar Reveal Showcase */}
        {blindBoxReveal ? (
          <GildedPanel
            variant="iron"
            ornateCorners
            data-testid="blindbox-reveal"
            className="bg-[radial-gradient(ellipse_at_50%_0%,rgba(255,46,147,0.18),rgba(12,9,11,0.98)_65%)] p-4"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#8c6630]/38 pb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <GildedIcon name="sparkles" className="h-4 w-4" glow />
                <span className="gilded-title text-sm font-black text-[#ffe680]">
                  天关宝匣开启！本次爆出 {blindBoxReveal.items.length} 件神装光柱
                </span>
                {blindBoxReveal.triggeredPity && (
                  <span className="ciying-prismatic-socket inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-black text-[#fff7cc]">
                    <GildedIcon name="crown" className="h-3.5 w-3.5" glow />
                    <span>100幸运必爆触发！耀阳/十彩神装降世！</span>
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <GildedButton variant="gold" size="xs" onClick={onEquipBestAll}>
                  <GildedIcon name="dps" className="h-3.5 w-3.5" />
                  <span>一键穿戴最强</span>
                </GildedButton>
                <GildedButton
                  variant="emerald"
                  size="xs"
                  onClick={() => onFeedDragonJunk('blue')}
                >
                  <GildedIcon name="dragon" className="h-3.5 w-3.5" />
                  <span>低阶一键喂圣龙</span>
                </GildedButton>
                <GildedButton variant="iron" size="xs" onClick={onDismissBlindBoxReveal}>
                  <span>收起光柱</span>
                </GildedButton>
              </div>
            </div>

            <div
              className={`grid gap-2.5 ${
                blindBoxReveal.items.length === 1
                  ? 'mx-auto max-w-[232px] grid-cols-1'
                  : 'grid-cols-2 sm:grid-cols-5'
              }`}
            >
              {blindBoxReveal.items.map((item) => {
                const cfg = RARITY_CONFIG[item.rarity];
                const prismatic = isItemPrismatic(item);
                const equipped = snapshot.equipment[item.slot];
                const isUpgrade = item.powerScore > (equipped?.powerScore ?? 0);
                const stillInBag = snapshot.inventory.some((b) => b.uid === item.uid);
                const isNowEquipped = snapshot.equipment[item.slot]?.uid === item.uid;
                const isHighTier =
                  prismatic || item.rarity === 'red' || item.rarity === 'orange';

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
                      onHoverItem({ item, left: r.left, x: r.right, y: r.top });
                    }}
                    onMouseLeave={() => onHoverItem(null)}
                    className={`relative flex cursor-pointer flex-col items-center gap-1.5 overflow-hidden rounded-xl border p-3 text-center transition-transform duration-150 hover:scale-[1.03] ${
                      prismatic ? 'ciying-prismatic-socket' : 'hover:brightness-110'
                    }`}
                    style={prismatic ? undefined : getRarityCardStyle(item.rarity)}
                  >
                    {/* Vertical Sky-Pillar Sheen for High-Tier Pulls */}
                    {isHighTier && (
                      <div
                        className="pointer-events-none absolute inset-x-6 top-0 bottom-0 opacity-35"
                        style={{
                          background: prismatic
                            ? 'linear-gradient(180deg, rgba(255,224,102,0.85) 0%, rgba(255,46,147,0.45) 45%, rgba(0,240,255,0.2) 80%, transparent 100%)'
                            : `linear-gradient(180deg, ${cfg.colorHex}88 0%, transparent 90%)`,
                        }}
                      />
                    )}
                    <I3RarityCornerFrame rarity={item.rarity} size="md" />

                    <div
                      className={`relative z-10 flex h-14 w-14 items-center justify-center rounded-xl border bg-[#110c0e]/90 ${
                        prismatic ? 'ciying-prismatic-socket' : ''
                      }`}
                      style={
                        prismatic ? undefined : { borderColor: `${cfg.colorHex}88` }
                      }
                    >
                      <I3RarityCornerFrame rarity={item.rarity} size="xs" />
                      <ItemIconSvg
                        {...itemToIconProps(item)}
                        className="relative z-10 h-12 w-12"
                      />
                    </div>

                    <div
                      className={`gilded-title relative z-10 max-w-full truncate text-xs font-black ${
                        prismatic ? 'mir-prismatic-text' : ''
                      }`}
                      style={prismatic ? undefined : { color: cfg.colorHex }}
                    >
                      {item.name}
                    </div>

                    <div className="relative z-10 flex items-center gap-1 text-[10px] text-[#decbb0]">
                      <span>{getItemCiyingTierName(item)}</span>
                      <span>·</span>
                      <span>{MIR_SLOT_LABELS[item.slot]}</span>
                    </div>

                    <div className="relative z-10 text-[10px] font-black">
                      {isNowEquipped ? (
                        <span className="inline-flex items-center gap-0.5 text-[#10f59a]">
                          <GildedIcon name="check" className="h-3 w-3" />
                          <span>已穿戴</span>
                        </span>
                      ) : !stillInBag ? (
                        <span className="text-[#8d795f]">已回收/喂圣龙</span>
                      ) : isUpgrade ? (
                        <span className="inline-flex items-center gap-0.5 text-[#10f59a]">
                          <UpTrendArrow className="h-2.5 w-2.5" />
                          <span>点击秒穿升战力</span>
                        </span>
                      ) : (
                        <span className="gilded-num text-[#b8a384]">
                          战力 {formatMirWan(item.powerScore, 1)}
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
            className="flex flex-col items-center justify-center border-dashed border-[#946b31]/50 py-10 text-center"
          >
            <div className="gilded-bevel-gold flex h-16 w-16 items-center justify-center rounded-2xl bg-[radial-gradient(circle_at_35%_25%,rgba(255,46,147,0.3),rgba(18,12,14,0.96)_72%)]">
              <GildedIcon name="blindbox" className="h-9 w-9" glow />
            </div>
            <p className="gilded-title mt-3 text-sm font-black text-[#ffe699]">
              点击上方「天关十连寻宝」，十道刺影耀阳与开天十彩光柱轰然降临！
            </p>
            <p className="mt-1 text-xs text-[#b8a384]">
              多余装备可一键喂养四阶黄金耀阳圣龙，100% 返还元宝与黑铁精粹。
            </p>
          </GildedPanel>
        )}
      </div>
    );
  },
);

MirTreasureBoxPanel.displayName = 'MirTreasureBoxPanel';
