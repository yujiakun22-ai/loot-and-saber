import React from 'react';
import { RARITY_CONFIG } from '../../config/constants';
import type { ItemInstance, UiSnapshot } from '../../types';
import type { TownModalTab } from '../TownModals';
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

export interface NearbyTownStation {
  tab: TownModalTab;
  label: string;
}

export interface UpgradeCandidate {
  item: ItemInstance;
  gain: number;
}

export function findBestUpgrade(snapshot: UiSnapshot): UpgradeCandidate | null {
  let best: UpgradeCandidate | null = null;
  for (let i = 0; i < snapshot.inventory.length; i++) {
    const item = snapshot.inventory[i];
    const equipped = snapshot.equipment[item.slot];
    const gain = item.powerScore - (equipped?.powerScore ?? 0);
    if (gain > 0 && (!best || gain > best.gain)) {
      best = { item, gain };
    }
  }
  return best;
}

export function countUpgrades(snapshot: UiSnapshot): number {
  let count = 0;
  for (let i = 0; i < snapshot.inventory.length; i++) {
    const item = snapshot.inventory[i];
    const equipped = snapshot.equipment[item.slot];
    if (item.powerScore > (equipped?.powerScore ?? 0)) {
      count++;
    }
  }
  return count;
}

export interface MirQuickEquipToastProps {
  snapshot: UiSnapshot;
  bestUpgrade: UpgradeCandidate | null;
  showQuickEquip: boolean;
  nearbyTownStation?: NearbyTownStation | null;
  onQuickEquip: (uid: string) => void;
  onDismissUpgrade: (uid: string) => void;
  onOpenTownTab?: (tab: TownModalTab) => void;
  onAdvanceEndlessFloor?: () => void;
}

/**
 * Floating Quick-Equip Upgrade Toast, Mengzhong Town [F] Interaction Pill & Endless Floor Advance Prompt.
 */
export const MirQuickEquipToast: React.FC<MirQuickEquipToastProps> = React.memo(
  ({
    snapshot,
    bestUpgrade,
    showQuickEquip,
    nearbyTownStation,
    onQuickEquip,
    onDismissUpgrade,
    onOpenTownTab,
    onAdvanceEndlessFloor,
  }) => {
    const isTown = snapshot.mode === 'town';
    const isEndless = snapshot.mode === 'endless';
    const showEndlessAdvance = Boolean(isEndless && snapshot.room?.cleared && onAdvanceEndlessFloor);
    const showTownPrompt = Boolean(isTown && nearbyTownStation && onOpenTownTab);
    const showUpgradeCard = Boolean(showQuickEquip && bestUpgrade);

    if (!showEndlessAdvance && !showTownPrompt && !showUpgradeCard) {
      return null;
    }

    const upgradePrismatic = bestUpgrade ? isItemPrismatic(bestUpgrade.item) : false;

    return (
      <div className="pointer-events-none flex flex-col items-center gap-1.5">
        {/* Endless Tower Next Floor Advance Pill */}
        {showEndlessAdvance && onAdvanceEndlessFloor && (
          <button
            type="button"
            data-ui-interactive="true"
            data-testid="next-endless-floor-btn"
            onClick={onAdvanceEndlessFloor}
            className="ciying-prismatic-banner pointer-events-auto flex cursor-pointer items-center gap-2 rounded-full px-5 py-1.5 text-xs font-black text-[#fff7df] transition hover:scale-105"
          >
            <GildedIcon name="portal" className="h-4 w-4" glow />
            <span>本层妖魔已清！立即杀入通天幻境 B{snapshot.endlessFloor + 1} 层</span>
            <span className="rounded border border-amber-200/35 bg-black/45 px-1.5 py-0.5 text-[10px] text-amber-100">
              或踩北门传送阵
            </span>
          </button>
        )}

        {/* Mengzhong Safe Town Nearby NPC [F] Prompt */}
        {showTownPrompt && nearbyTownStation && onOpenTownTab && (
          <button
            type="button"
            data-ui-interactive="true"
            onClick={() => onOpenTownTab(nearbyTownStation.tab)}
            className="gilded-panel pointer-events-auto flex cursor-pointer items-center gap-2 rounded-full border-[#ffe082]/85 px-4 py-1 text-xs font-black text-[#fff3ce] shadow-[0_0_20px_rgba(220,169,76,0.45)] transition hover:scale-105"
          >
            <span className="rounded border border-[#fff3c4] bg-gradient-to-b from-[#f2cb72] to-[#9e691e] px-1.5 py-0.5 font-mono text-[10.5px] font-black text-[#1a0f05]">
              F
            </span>
            <span>点击或按 F 对话「{nearbyTownStation.label}」</span>
          </button>
        )}

        {/* Quick-Equip Stronger Ciying Gear Toast */}
        {showUpgradeCard && bestUpgrade && (
          <GildedPanel
            variant={upgradePrismatic ? 'prismatic' : 'iron'}
            data-ui-interactive="true"
            className="pointer-events-auto flex items-center gap-2.5 px-3 py-1.5"
            style={
              upgradePrismatic
                ? undefined
                : { borderColor: `${RARITY_CONFIG[bestUpgrade.item.rarity].colorHex}cc` }
            }
          >
            <div
              className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border ${
                upgradePrismatic ? 'ciying-prismatic-socket' : ''
              }`}
              style={upgradePrismatic ? undefined : getRarityCardStyle(bestUpgrade.item.rarity)}
            >
              <I3RarityCornerFrame rarity={bestUpgrade.item.rarity} size="xs" />
              <ItemIconSvg
                {...itemToIconProps(bestUpgrade.item)}
                className="relative z-10 h-9 w-9"
              />
            </div>

            <div className="min-w-[136px] max-w-[216px]">
              <div className="gilded-num flex items-center gap-1 text-[10px] font-black text-[#10f59a]">
                <span>▲ 爆出更强神装 (+{formatMirWan(bestUpgrade.gain, 1)} 战力)</span>
              </div>
              <div
                className={`truncate text-xs font-black ${
                  upgradePrismatic ? 'mir-prismatic-text' : ''
                }`}
                style={
                  upgradePrismatic
                    ? undefined
                    : { color: RARITY_CONFIG[bestUpgrade.item.rarity].colorHex }
                }
              >
                {bestUpgrade.item.name}
              </div>
              <div className="text-[10px] text-[#c7b292]">
                {MIR_SLOT_LABELS[bestUpgrade.item.slot]} · {getItemCiyingTierName(bestUpgrade.item)} · Lv.{bestUpgrade.item.itemLevel}
              </div>
            </div>

            <GildedButton
              variant="emerald"
              size="xs"
              onClick={() => onQuickEquip(bestUpgrade.item.uid)}
              className="px-2.5 py-1.5 text-xs"
            >
              立即穿戴 (E)
            </GildedButton>

            <button
              type="button"
              data-ui-interactive="true"
              onClick={() => onDismissUpgrade(bestUpgrade.item.uid)}
              aria-label="忽略换装提示"
              className="cursor-pointer rounded p-1 text-[#b49f7f] transition hover:bg-amber-500/15 hover:text-[#fff3d4]"
            >
              <GildedIcon name="close" className="h-3.5 w-3.5" />
            </button>
          </GildedPanel>
        )}
      </div>
    );
  },
);

MirQuickEquipToast.displayName = 'MirQuickEquipToast';
