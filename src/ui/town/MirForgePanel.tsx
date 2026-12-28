import React from 'react';
import { EQUIP_SLOTS } from '../../config/constants';
import type { EquipSlot, UiSnapshot } from '../../types';
import type { TownEconomyHelpers } from '../TownModals';
import { GildedButton, GildedIcon, GildedPanel } from '../gildedChrome';
import {
  I3RarityCornerFrame,
  ItemIconSvg,
  MIR_SLOT_LABELS,
  formatMirWan,
  getRarityCardStyle,
  isItemPrismatic,
  itemToIconProps,
} from '../itemVisuals';

export interface MirForgePanelProps {
  snapshot: UiSnapshot;
  economy: TownEconomyHelpers;
  onEnhanceSlot: (slot: EquipSlot, times: 1 | 5) => void;
}

/**
 * Mengzhong Town NPC 2: 皇冠至尊锻造炉（槽位100%无损强化）
 */
export const MirForgePanel: React.FC<MirForgePanelProps> = React.memo(
  ({ snapshot, economy, onEnhanceSlot }) => {
    return (
      <div className="space-y-3.5">
        <GildedPanel
          variant="iron"
          ornateCorners
          className="flex flex-wrap items-center justify-between gap-2.5 bg-[linear-gradient(100deg,rgba(132,45,18,0.46)_0%,rgba(22,16,15,0.96)_58%,rgba(14,88,64,0.32)_100%)] px-4 py-3"
        >
          <div className="flex items-center gap-3">
            <div className="gilded-bevel-gold flex h-10 w-10 items-center justify-center rounded-xl bg-[radial-gradient(circle_at_35%_25%,rgba(249,115,22,0.36),rgba(18,12,10,0.96)_72%)]">
              <GildedIcon name="blacksmith" className="h-5 w-5" glow />
            </div>
            <div>
              <h3 className="gilded-title text-sm font-black text-[#ffe699]">
                皇冠至尊锻造炉 · 全身 8 槽永久无损强化
              </h3>
              <p className="text-[11px] text-[#decbb0]">
                强化星级永久绑定部位槽位，换上新爆出的黄金耀阳或开天辟地十彩神装时{' '}
                <span className="font-black text-[#10f59a]">100% 自动无损继承</span>！
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/60 bg-emerald-950/80 px-3 py-1 text-xs font-black text-emerald-200">
            <GildedIcon name="check" className="h-3.5 w-3.5" />
            <span>100% 必成 · 永不碎装 · 零损耗继承</span>
          </span>
        </GildedPanel>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {EQUIP_SLOTS.map((slot) => {
            const level = snapshot.enhancements[slot] ?? 0;
            const item = snapshot.equipment[slot];
            const prismatic = isItemPrismatic(item);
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
                    className={`relative flex h-13 w-13 shrink-0 items-center justify-center rounded-xl border bg-[#110c0d] ${
                      prismatic ? 'ciying-prismatic-socket' : ''
                    }`}
                    style={
                      item
                        ? prismatic
                          ? undefined
                          : getRarityCardStyle(item.rarity)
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
                      <span className="truncate text-xs font-black text-[#fff1d6]">
                        {MIR_SLOT_LABELS[slot]}
                      </span>
                      <span
                        data-testid={`enhance-level-${slot}`}
                        className="gilded-num rounded-full border border-[#fff0b3]/80 bg-[linear-gradient(180deg,#f0c25e_0%,#9c6419_100%)] px-2 py-[1px] font-mono text-[11px] font-black text-[#1d1004] shadow"
                      >
                        +{level}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-[10.5px] text-[#b8a384]">
                      {item ? item.name : '空槽（强化属性永久生效）'}
                    </div>
                  </div>
                </div>

                {/* Live Million-Scale Forged Bonus Readout */}
                <GildedPanel variant="inset" className="space-y-0.5 px-2.5 py-1.5 text-[11px]">
                  <div className="flex justify-between text-[#10f59a]">
                    <span>基础属性增幅</span>
                    <span className="gilded-num font-mono font-black">
                      +{Math.round(bonus.pctMultiplier * 100)}%
                    </span>
                  </div>
                  {bonus.flatAttack > 0 && (
                    <div className="flex justify-between text-[#ffe699]">
                      <span>槽位附加攻击</span>
                      <span className="gilded-num font-mono font-bold">
                        +{formatMirWan(bonus.flatAttack, 1)}
                      </span>
                    </div>
                  )}
                  {bonus.flatDefense > 0 && (
                    <div className="flex justify-between text-cyan-200">
                      <span>槽位附加防御</span>
                      <span className="gilded-num font-mono font-bold">
                        +{formatMirWan(bonus.flatDefense, 1)}
                      </span>
                    </div>
                  )}
                  {bonus.flatHp > 0 && (
                    <div className="flex justify-between text-rose-200">
                      <span>槽位附加生命</span>
                      <span className="gilded-num font-mono font-bold">
                        +{formatMirWan(bonus.flatHp, 1)}
                      </span>
                    </div>
                  )}
                  {level === 0 && (
                    <div className="text-[10px] text-[#968266]">
                      点击下方锻造立即点亮皇冠槽位星级
                    </div>
                  )}
                </GildedPanel>

                {/* +1 and +5 Upgrade Buttons */}
                <div className="grid grid-cols-2 gap-1.5">
                  <GildedButton
                    variant="gold"
                    size="xs"
                    data-testid={`enhance-1-${slot}`}
                    disabled={!can1}
                    onClick={() => onEnhanceSlot(slot, 1)}
                    className="flex-col gap-0.5 py-1.5"
                  >
                    <span className="text-[11px] font-black">+1 强化</span>
                    <span className="gilded-num font-mono text-[9.5px] opacity-90">
                      {formatMirWan(cost1.gold, 1)}元宝·{formatMirWan(cost1.dust, 0)}精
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
                      {formatMirWan(cost5.gold, 1)}元宝·{formatMirWan(cost5.dust, 0)}精
                    </span>
                  </GildedButton>
                </div>
              </GildedPanel>
            );
          })}
        </div>
      </div>
    );
  },
);

MirForgePanel.displayName = 'MirForgePanel';
