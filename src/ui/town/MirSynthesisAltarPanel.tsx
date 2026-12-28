import React, { useState } from 'react';
import { DARKGOLD_SET_META } from '../../config/constants';
import { DARKGOLD_SET_TEMPLATES, getSetTierSummaries } from '../../loot';
import type { DarkGoldSetId, EquipSlot, UiSnapshot } from '../../types';
import { hexToCss } from '../../utils/math';
import type { TownEconomyHelpers } from '../TownModals';
import {
  GildedButton,
  GildedDivider,
  GildedIcon,
  GildedPanel,
} from '../gildedChrome';
import {
  I3RarityCornerFrame,
  ItemIconSvg,
  MIR_SLOT_LABELS,
  formatMirWan,
} from '../itemVisuals';

export interface MirSynthesisAltarPanelProps {
  snapshot: UiSnapshot;
  economy: TownEconomyHelpers;
  onCraftDarkGoldPiece: (setId: DarkGoldSetId, slot: EquipSlot) => void;
  onEquipItem: (uid: string) => void;
}

const DARKGOLD_SET_ORDER: readonly DarkGoldSetId[] = [
  'dragon_sovereign',
  'astral_saber',
  'celestial_lotus',
  'asgard_thunder',
  'abyss_reaper',
  'greed_dragon',
];

/**
 * Mengzhong Town NPC 4: 特戒与十彩神装免费合成炉（在线一键合成 6 大刺影/耀阳/开天辟地套装部件）
 */
export const MirSynthesisAltarPanel: React.FC<MirSynthesisAltarPanelProps> = React.memo(
  ({ snapshot, economy, onCraftDarkGoldPiece, onEquipItem }) => {
    const [selectedSet, setSelectedSet] = useState<DarkGoldSetId>('dragon_sovereign');

    const altarMeta = DARKGOLD_SET_META[selectedSet];
    const altarCost = economy.getDarkGoldCraftCost(selectedSet);
    const altarActive = snapshot.playerStats.activeSets.find(
      (s) => s.setId === selectedSet,
    );
    const altarEquippedCount = altarActive?.equippedCount ?? 0;
    const isKaitianSet = selectedSet === 'dragon_sovereign';

    const isSetSlotOwned = (
      setId: DarkGoldSetId,
      slot: EquipSlot,
    ): 'equipped' | 'bag' | 'none' => {
      if (snapshot.equipment[slot]?.setId === setId) return 'equipped';
      if (snapshot.inventory.some((it) => it.setId === setId && it.slot === slot)) return 'bag';
      return 'none';
    };

    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[308px_1fr]">
        {/* Left: 6 Ultimate Ciying / Yaoyang / Kaitian Set Selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-black text-[#ffe699]">
            <span className="inline-flex items-center gap-1.5">
              <GildedIcon name="altar" className="h-4 w-4" glow />
              <span className="gilded-title">6 大刺影/耀阳/开天套装</span>
            </span>
            <span className="rounded border border-emerald-400/50 bg-emerald-950/80 px-1.5 py-0.5 text-[9.5px] font-extrabold text-[#10f59a]">
              在线免费合成
            </span>
          </div>

          {DARKGOLD_SET_ORDER.map((setId) => {
            const meta = DARKGOLD_SET_META[setId];
            const active = selectedSet === setId;
            const count =
              snapshot.playerStats.activeSets.find((s) => s.setId === setId)
                ?.equippedCount ?? 0;
            const accentHex = hexToCss(meta.themeColor);
            const isKaitian = setId === 'dragon_sovereign';

            return (
              <button
                key={setId}
                type="button"
                data-ui-interactive="true"
                data-altar-set={setId}
                onClick={() => setSelectedSet(setId)}
                className={`flex w-full cursor-pointer items-center justify-between rounded-xl border p-2.5 text-left transition-all duration-150 ${
                  active
                    ? 'ciying-prismatic-socket'
                    : 'border-[#6b4f27]/55 bg-[linear-gradient(180deg,rgba(29,21,18,0.92)_0%,rgba(16,12,11,0.96)_100%)] hover:border-[#dca94c]/85'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rotate-45 border border-white/70"
                      style={{
                        backgroundColor: accentHex,
                        boxShadow: `0 0 8px ${accentHex}`,
                      }}
                    />
                    <span
                      className={`gilded-title truncate text-xs font-black ${
                        isKaitian ? 'mir-prismatic-text' : 'text-[#ffe699]'
                      }`}
                    >
                      {meta.name}
                    </span>
                    {isKaitian && (
                      <span className="rounded border border-cyan-300/65 bg-cyan-950/85 px-1 text-[8.5px] font-black text-[#00f0ff]">
                        0.2s变色
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 truncate pl-4 text-[10px] text-[#bda889]">
                    合击：{meta.awakeningName}
                  </div>
                </div>
                <span className="gilded-num shrink-0 rounded border border-amber-400/50 bg-amber-950/85 px-1.5 py-0.5 font-mono text-[10.5px] font-black text-[#ffe680]">
                  {count}/{meta.maxPieces}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right: Online Free One-Click Synthesis Furnace */}
        <GildedPanel variant="iron" ornateCorners className="flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2.5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <GildedIcon name="crown" className="h-5 w-5" glow />
                <h3
                  className={`gilded-title text-base font-black ${
                    isKaitianSet ? 'mir-prismatic-text' : 'text-[#ffe680]'
                  }`}
                >
                  {altarMeta.name}（{altarMeta.maxPieces} 件套）
                </h3>
                {isKaitianSet && (
                  <span className="ciying-prismatic-socket rounded-full px-2 py-0.5 text-[10px] font-black text-[#fff7cc]">
                    每0.2秒十彩变色
                  </span>
                )}
                <span className="gilded-num rounded border border-amber-400/55 bg-amber-950/85 px-2 py-0.5 font-mono text-xs font-bold text-amber-200">
                  已穿戴 {altarEquippedCount} / {altarMeta.maxPieces}
                </span>
              </div>
              <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#ff9ed2]">
                <GildedIcon name="awakening" className="h-3.5 w-3.5" />
                <span>
                  十彩合击大招：【{altarMeta.awakeningName}】（持续{' '}
                  {altarMeta.awakeningDurationSec} 秒霸体无敌横扫全屏）
                </span>
              </p>
            </div>

            <GildedPanel
              variant="inset"
              className="border-amber-400/50 px-3 py-1.5 text-right text-xs"
            >
              <div className="text-[10px] text-[#cbb798]">单件保底合成材料（0手续费）</div>
              <div className="gilded-num mt-0.5 flex items-center justify-end gap-2 font-mono font-black text-[#7ef9ff]">
                <span className="inline-flex items-center gap-1">
                  <GildedIcon name="shard" className="h-3.5 w-3.5" />
                  <span>{altarCost.shards}神石</span>
                </span>
                <span className="text-[#6e5535]">+</span>
                <span className="inline-flex items-center gap-1 text-[#ffe48f]">
                  <GildedIcon name="coin" className="h-3.5 w-3.5" />
                  <span>{formatMirWan(altarCost.gold, 1)}元宝</span>
                </span>
              </div>
            </GildedPanel>
          </div>

          <GildedDivider className="my-0.5" tone={isKaitianSet ? 'prismatic' : 'crimson'} />

          {/* Per-Piece Set Resonance Progression */}
          <GildedPanel variant="inset" className="space-y-1 p-3">
            <div className="mb-1 flex items-center gap-1.5 text-[11px] font-black text-[#ffe699]">
              <GildedIcon name="star" className="h-3.5 w-3.5" />
              <span>逐件神装共鸣阶梯（每多穿戴 1 件，战力乘区、魂环与刀光同步进化）：</span>
            </div>
            {getSetTierSummaries(selectedSet, altarEquippedCount).map((line) => (
              <div
                key={line.pieces}
                className={`flex items-start gap-2 text-xs ${
                  line.unlocked ? 'font-bold text-[#fff1c9]' : 'text-[#877560]'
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

          {/* Craftable Piece Forge Tiles */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {altarMeta.slots.map((slot) => {
              const owned = isSetSlotOwned(selectedSet, slot);
              const bagMatch =
                owned === 'bag'
                  ? snapshot.inventory.find(
                      (it) => it.setId === selectedSet && it.slot === slot,
                    )
                  : undefined;
              const canAfford =
                snapshot.darkGoldShards >= altarCost.shards &&
                snapshot.gold >= altarCost.gold;
              const pieceTpl = DARKGOLD_SET_TEMPLATES.find(
                (tpl) => tpl.setId === selectedSet && tpl.slot === slot,
              );

              return (
                <div
                  key={slot}
                  className="flex items-center justify-between gap-2.5 rounded-xl border border-[#c28a38]/60 bg-[linear-gradient(155deg,rgba(44,20,28,0.88)_0%,rgba(15,11,13,0.97)_100%)] p-2.5 shadow-[inset_0_1px_0_rgba(255,232,163,0.2)]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="ciying-prismatic-socket relative flex h-12 w-12 shrink-0 items-center justify-center rounded-lg">
                      <I3RarityCornerFrame rarity="darkgold" size="xs" />
                      <ItemIconSvg
                        slot={slot}
                        weaponArchetype={pieceTpl?.weaponArchetype}
                        modelId={pieceTpl?.visual.modelId}
                        motif={pieceTpl?.visual.motif}
                        rarity="darkgold"
                        setId={selectedSet}
                        primaryColor={pieceTpl?.visual.primaryColor ?? altarMeta.themeColor}
                        secondaryColor={pieceTpl?.visual.secondaryColor ?? altarMeta.accentColor}
                        glowColor={pieceTpl?.visual.glowColor ?? altarMeta.themeColor}
                        glowIntensity={pieceTpl?.visual.glowIntensity ?? 1.45}
                        prismatic={Boolean(pieceTpl?.visual.prismatic) || isKaitianSet}
                        ciyingTierName={pieceTpl?.visual.ciyingTierName}
                        className="relative z-10 h-11 w-11"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-black text-[#ffe680]">
                        {pieceTpl?.name ?? `${altarMeta.name.split('·')[0]}·${MIR_SLOT_LABELS[slot]}`}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px]">
                        <span className="text-[#bda889]">{MIR_SLOT_LABELS[slot]}</span>
                        <span>·</span>
                        {owned === 'equipped' ? (
                          <span className="inline-flex items-center gap-0.5 font-bold text-[#10f59a]">
                            <GildedIcon name="check" className="h-2.5 w-2.5" />
                            <span>已穿戴</span>
                          </span>
                        ) : owned === 'bag' ? (
                          <span className="inline-flex items-center gap-0.5 font-bold text-[#00f0ff]">
                            <GildedIcon name="sparkles" className="h-2.5 w-2.5" />
                            <span>仓库已拥有</span>
                          </span>
                        ) : (
                          <span className="text-[#8a765d]">待合成</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {bagMatch && (
                      <GildedButton
                        variant="emerald"
                        size="xs"
                        data-testid={`equip-crafted-${selectedSet}-${slot}`}
                        onClick={() => onEquipItem(bagMatch.uid)}
                      >
                        <span>穿戴</span>
                      </GildedButton>
                    )}
                    <GildedButton
                      variant="gold"
                      size="xs"
                      data-testid={`craft-${selectedSet}-${slot}`}
                      disabled={!canAfford}
                      onClick={() => onCraftDarkGoldPiece(selectedSet, slot)}
                    >
                      <GildedIcon name="altar" className="h-3 w-3" />
                      <span>一键合成</span>
                    </GildedButton>
                  </div>
                </div>
              );
            })}
          </div>
        </GildedPanel>
      </div>
    );
  },
);

MirSynthesisAltarPanel.displayName = 'MirSynthesisAltarPanel';
