import {
  DRAGON_STAGE_NAMES,
  GAMBLE_PITY_MAX,
  RARITY_RANK,
} from '../config/constants';
import type {
  DarkGoldSetId,
  DragonStage,
  EquipSlot,
  ItemInstance,
  RarityTier,
} from '../types';
import { clamp, pickRandom, weightedPick } from '../utils/math';
import { createItemFromTemplate, generateItem } from './AffixPool';
import {
  DARKGOLD_SET_DEFINITIONS,
  DARKGOLD_SET_ORDER,
  getSetPieceTemplateId,
} from './DarkGoldSets';
import {
  ENHANCEMENT_PCT_PER_LEVEL,
  HYPER_MIR_GOLD_SCALE,
  getSlotFlatEnhancementBonus,
} from './StatsCalculator';

/* ============================================================================
 * 1. LOSSLESS SLOT ENHANCEMENT (皇冠至尊锻造师 — 100%无损强化, 换装无损继承)
 * ============================================================================ */

export interface SlotEnhanceCost {
  gold: number;
  dust: number;
}

export interface SlotEnhanceBonusSummary {
  slot: EquipSlot;
  level: number;
  /** Multiplicative base stat bonus ratio (e.g. 0.4 = +40% base slot stats) */
  pctBonus: number;
  flatAtk: number;
  flatDef: number;
  flatHp: number;
}

export function getSlotEnhanceCost(currentLevel: number): SlotEnhanceCost {
  const lvl = Math.max(0, Math.floor(currentLevel));
  const gold = Math.round(
    (55 * Math.pow(1.26, lvl) + lvl * 18) * HYPER_MIR_GOLD_SCALE,
  );
  const dust = Math.max(3, Math.round(4 + lvl * 2.4 + Math.pow(lvl, 1.28) * 0.65));
  return { gold, dust };
}

export function getSlotEnhanceBatchCost(
  currentLevel: number,
  times: number,
): SlotEnhanceCost {
  const count = Math.max(1, Math.floor(times));
  let gold = 0;
  let dust = 0;
  for (let i = 0; i < count; i++) {
    const step = getSlotEnhanceCost(currentLevel + i);
    gold += step.gold;
    dust += step.dust;
  }
  return { gold, dust };
}

export function getSlotEnhanceBonus(
  slot: EquipSlot,
  level: number,
): SlotEnhanceBonusSummary {
  const safeLvl = Math.max(0, Math.floor(level));
  const flat = getSlotFlatEnhancementBonus(slot, safeLvl);
  return {
    slot,
    level: safeLvl,
    pctBonus: Number((safeLvl * ENHANCEMENT_PCT_PER_LEVEL).toFixed(2)),
    flatAtk: Math.round(flat.atk),
    flatDef: Math.round(flat.def),
    flatHp: Math.round(flat.hp),
  };
}

/* ============================================================================
 * 2. TIANGUAN TREASURE BOX (天关元宝寻宝匣 — 单抽/十连爆光柱 + 100幸运保底耀阳/十彩)
 * ============================================================================ */

export interface BlindBoxCost {
  gold: number;
  count: 1 | 10;
  targetSlot: EquipSlot | null;
}

export interface BlindBoxRollOptions {
  count: 1 | 10;
  currentPity: number;
  itemLevel: number;
  targetSlot?: EquipSlot | null;
  magicFind?: number;
  preferredSetId?: DarkGoldSetId;
}

export interface BlindBoxRollResult {
  items: ItemInstance[];
  newPity: number;
  triggeredPity: boolean;
  highestRarity: RarityTier;
}

export function getBlindBoxCost(
  count: 1 | 10,
  targetSlot: EquipSlot | null = null,
  itemLevel = 10,
): BlindBoxCost {
  const singleBase = Math.round(
    (115 + Math.max(1, itemLevel) * 9) * HYPER_MIR_GOLD_SCALE,
  );
  const slotMult = targetSlot ? 1.45 : 1.0;
  const bundleMult = count === 10 ? 9.0 : 1.0; // 10% savings on 10-pull!
  return {
    gold: Math.round(singleBase * slotMult * bundleMult),
    count,
    targetSlot,
  };
}

function rollBlindBoxRarity(magicFind: number): RarityTier {
  const mfBoost = 1 + Math.max(0, magicFind) * 0.65;
  return weightedPick([
    { item: 'blue' as RarityTier, weight: 26 },
    { item: 'purple' as RarityTier, weight: 37 },
    { item: 'orange' as RarityTier, weight: 23 * Math.pow(mfBoost, 0.5) },
    { item: 'red' as RarityTier, weight: 9.5 * Math.pow(mfBoost, 0.85) },
    { item: 'darkgold' as RarityTier, weight: 4.5 * Math.pow(mfBoost, 1.15) },
  ]);
}

function pickSetForSlot(
  slot?: EquipSlot | null,
  preferredSetId?: DarkGoldSetId,
): DarkGoldSetId | undefined {
  if (!slot || slot === 'ring' || slot === 'necklace') {
    return preferredSetId ?? pickRandom(DARKGOLD_SET_ORDER);
  }
  if (
    preferredSetId &&
    DARKGOLD_SET_DEFINITIONS[preferredSetId].slots.includes(slot)
  ) {
    return preferredSetId;
  }
  const matching = DARKGOLD_SET_ORDER.filter((id) =>
    DARKGOLD_SET_DEFINITIONS[id].slots.includes(slot),
  );
  if (matching.length > 0) {
    return pickRandom(matching);
  }
  return undefined;
}

export function rollBlindBox(opts: BlindBoxRollOptions): BlindBoxRollResult {
  const items: ItemInstance[] = [];
  let pity = clamp(Math.floor(opts.currentPity), 0, GAMBLE_PITY_MAX);
  let triggeredPity = false;
  let highestRarity: RarityTier = 'blue';
  const magicFind = opts.magicFind ?? 0;

  for (let i = 0; i < opts.count; i++) {
    pity += 10;
    let rarity: RarityTier;
    let forcedSetId: DarkGoldSetId | undefined;

    if (pity >= GAMBLE_PITY_MAX) {
      pity -= GAMBLE_PITY_MAX;
      triggeredPity = true;
      // 100-pity guarantees Yaoyang Red or Kaitian Ten-Color Epic Set piece!
      const rollDarkGold =
        opts.targetSlot !== 'ring' && opts.targetSlot !== 'necklace'
          ? Math.random() < 0.62
          : Math.random() < 0.35;
      rarity = rollDarkGold ? 'darkgold' : 'red';
    } else {
      rarity = rollBlindBoxRarity(magicFind);
    }

    if (rarity === 'darkgold') {
      forcedSetId = pickSetForSlot(opts.targetSlot, opts.preferredSetId);
      if (opts.targetSlot === 'ring' || opts.targetSlot === 'necklace') {
        forcedSetId = undefined;
      }
    }

    const item = generateItem({
      itemLevel: opts.itemLevel + (rarity === 'darkgold' ? 2 : 0),
      rarity,
      slot: opts.targetSlot ?? undefined,
      setId: forcedSetId,
      magicFind: magicFind + 0.35,
    });

    if (RARITY_RANK[item.rarity] > RARITY_RANK[highestRarity]) {
      highestRarity = item.rarity;
    }
    items.push(item);
  }

  return {
    items,
    newPity: clamp(pity, 0, GAMBLE_PITY_MAX),
    triggeredPity,
    highestRarity,
  };
}

/* ============================================================================
 * 3. ONLINE SYNTHESIS ALTAR (特戒神装合成师 — 十彩神石定向合成终极套装部件)
 * ============================================================================ */

export interface DarkGoldCraftCost {
  shards: number;
  gold: number;
}

export function getDarkGoldCraftCost(setId: DarkGoldSetId): DarkGoldCraftCost {
  const maxPieces = DARKGOLD_SET_DEFINITIONS[setId].maxPieces;
  if (maxPieces === 3) return { shards: 6, gold: 450 * HYPER_MIR_GOLD_SCALE };
  if (maxPieces === 4) return { shards: 8, gold: 600 * HYPER_MIR_GOLD_SCALE };
  return { shards: 10, gold: 800 * HYPER_MIR_GOLD_SCALE };
}

export function craftDarkGoldSetPiece(
  setId: DarkGoldSetId,
  slot: EquipSlot,
  itemLevel: number,
): ItemInstance | null {
  const templateId = getSetPieceTemplateId(setId, slot);
  if (!templateId) return null;
  return createItemFromTemplate(templateId, Math.max(10, itemLevel + 2), 'darkgold');
}

/* ============================================================================
 * 4. 4-STAGE EVOLVING MIR DIVINE BEAST SPECS (四阶传奇护体神兽)
 * ============================================================================ */

export interface DragonStageSpec {
  stage: DragonStage;
  name: string;
  requiredLevel: number;
  autoLootRadius: number;
  breathName: string;
  breathCooldown: number;
  magicFindBonus: number;
  damageAuraBonus: number;
  summary: string;
}

export const DRAGON_STAGE_SPECS: Readonly<Record<DragonStage, DragonStageSpec>> = {
  1: {
    stage: 1,
    name: DRAGON_STAGE_NAMES[1],
    requiredLevel: 1,
    autoLootRadius: 260,
    breathName: '灵骨冥火吐息',
    breathCooldown: 5.5,
    magicFindBonus: 0,
    damageAuraBonus: 0,
    summary: '主动俯冲拾取元宝装备 (260px) + 喷吐灵骨冥火补刀',
  },
  2: {
    stage: 2,
    name: DRAGON_STAGE_NAMES[2],
    requiredLevel: 3,
    autoLootRadius: 2200,
    breathName: '烈焰白虎咆哮',
    breathCooldown: 6.0,
    magicFindBonus: 0.05,
    damageAuraBonus: 0.05,
    summary: '全屏自动秒吸元宝光柱 + 每 6 秒烈焰白虎扇形清屏',
  },
  3: {
    stage: 3,
    name: DRAGON_STAGE_NAMES[3],
    requiredLevel: 6,
    autoLootRadius: 2200,
    breathName: '紫霞麒麟神雷',
    breathCooldown: 5.0,
    magicFindBonus: 0.15,
    damageAuraBonus: 0.1,
    summary: '穿透紫霞麒麟神雷 + 角色常驻 +15% 百倍爆率光环',
  },
  4: {
    stage: 4,
    name: DRAGON_STAGE_NAMES[4],
    requiredLevel: 10,
    autoLootRadius: 2200,
    breathName: '黄金耀阳圣龙吟',
    breathCooldown: 4.5,
    magicFindBonus: 0.25,
    damageAuraBonus: 0.2,
    summary: '全屏 +20% 圣龙切割光环 + 击杀教主必爆【圣龙天关宝匣】',
  },
};

export function getDragonStageForLevel(level: number): DragonStage {
  if (level >= DRAGON_STAGE_SPECS[4].requiredLevel) return 4;
  if (level >= DRAGON_STAGE_SPECS[3].requiredLevel) return 3;
  if (level >= DRAGON_STAGE_SPECS[2].requiredLevel) return 2;
  return 1;
}

export function getItemDragonXp(item: ItemInstance): number {
  const rank = RARITY_RANK[item.rarity];
  return Math.round(28 + rank * 32 + rank * rank * 18);
}

export function getItemSalvageShards(item: ItemInstance): number {
  if (item.rarity === 'darkgold') return 3;
  if (item.rarity === 'red') return 1;
  return 0;
}
