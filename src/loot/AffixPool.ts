import {
  DARKGOLD_SET_META,
  EQUIP_SLOTS,
  RARITY_CONFIG,
  RARITY_ORDER,
  RARITY_RANK,
  WEAPON_ARCHETYPE_META,
} from '../config/constants';
import type {
  AffixEffectId,
  AuraEffectKind,
  DarkGoldSetId,
  EquipSlot,
  FootprintEffectKind,
  ItemAffix,
  ItemInstance,
  RarityTier,
  StatAffixKey,
  WeaponArchetype,
} from '../types';
import { pickRandom, randRange, weightedPick } from '../utils/math';
import {
  computeHyperMirItemBaseStats,
  findItemTemplate,
  pickItemTemplate,
  type ItemTemplate,
} from './ItemTemplates';
import { HYPER_MIR_STAT_SCALE, computePowerScore } from './StatsCalculator';

export { computePowerScore };

let nextItemUidCounter = 1;

function nextItemUid(): string {
  nextItemUidCounter += 1;
  return `itm_${Date.now().toString(36)}_${nextItemUidCounter.toString(36)}`;
}

export interface StatAffixTemplate {
  key: StatAffixKey;
  labelPrefix: string;
  isPercent: boolean;
  /** Min/max at rarity tier 1 & base level 10 */
  minVal: number;
  maxVal: number;
  /** Whether value scales with itemLevel (true for flat stats) */
  scalesWithLevel: boolean;
  /** Preferred equipment slots (boosts roll weight) */
  preferredSlots: readonly EquipSlot[];
}

export const STAT_AFFIX_TEMPLATES: readonly StatAffixTemplate[] = [
  {
    key: 'atkFlat',
    labelPrefix: '攻击力',
    isPercent: false,
    minVal: 6 * HYPER_MIR_STAT_SCALE,
    maxVal: 14 * HYPER_MIR_STAT_SCALE,
    scalesWithLevel: true,
    preferredSlots: ['weapon', 'ring', 'necklace', 'offhand'],
  },
  {
    key: 'atkPct',
    labelPrefix: '攻击加成',
    isPercent: true,
    minVal: 0.05,
    maxVal: 0.12,
    scalesWithLevel: false,
    preferredSlots: ['weapon', 'ring', 'necklace', 'wings'],
  },
  {
    key: 'maxHp',
    labelPrefix: '最大生命',
    isPercent: false,
    minVal: 45 * HYPER_MIR_STAT_SCALE,
    maxVal: 95 * HYPER_MIR_STAT_SCALE,
    scalesWithLevel: true,
    preferredSlots: ['armor', 'helmet', 'offhand', 'boots', 'wings'],
  },
  {
    key: 'armor',
    labelPrefix: '护甲防御',
    isPercent: false,
    minVal: 7 * HYPER_MIR_STAT_SCALE,
    maxVal: 16 * HYPER_MIR_STAT_SCALE,
    scalesWithLevel: true,
    preferredSlots: ['armor', 'offhand', 'helmet', 'boots'],
  },
  {
    key: 'critRate',
    labelPrefix: '暴击率',
    isPercent: true,
    minVal: 0.03,
    maxVal: 0.08,
    scalesWithLevel: false,
    preferredSlots: ['weapon', 'ring', 'necklace', 'helmet'],
  },
  {
    key: 'critDmg',
    labelPrefix: '暴击伤害',
    isPercent: true,
    minVal: 0.1,
    maxVal: 0.24,
    scalesWithLevel: false,
    preferredSlots: ['weapon', 'ring', 'necklace', 'wings'],
  },
  {
    key: 'attackSpeed',
    labelPrefix: '攻击速度',
    isPercent: true,
    minVal: 0.05,
    maxVal: 0.12,
    scalesWithLevel: false,
    preferredSlots: ['weapon', 'ring', 'wings'],
  },
  {
    key: 'moveSpeed',
    labelPrefix: '移动速度',
    isPercent: true,
    minVal: 0.05,
    maxVal: 0.12,
    scalesWithLevel: false,
    preferredSlots: ['boots', 'wings'],
  },
  {
    key: 'lifesteal',
    labelPrefix: '虹魔吸血',
    isPercent: true,
    minVal: 0.025,
    maxVal: 0.055,
    scalesWithLevel: false,
    preferredSlots: ['weapon', 'ring', 'necklace'],
  },
  {
    key: 'killHeal',
    labelPrefix: '击杀回血',
    isPercent: false,
    minVal: 18 * HYPER_MIR_STAT_SCALE,
    maxVal: 42 * HYPER_MIR_STAT_SCALE,
    scalesWithLevel: true,
    preferredSlots: ['armor', 'helmet', 'offhand', 'boots'],
  },
  {
    key: 'goldFind',
    labelPrefix: '元宝回收加成',
    isPercent: true,
    minVal: 0.1,
    maxVal: 0.26,
    scalesWithLevel: false,
    preferredSlots: ['ring', 'necklace', 'helmet', 'wings'],
  },
  {
    key: 'magicFind',
    labelPrefix: '百倍爆率加成',
    isPercent: true,
    minVal: 0.08,
    maxVal: 0.2,
    scalesWithLevel: false,
    preferredSlots: ['ring', 'necklace', 'wings', 'helmet'],
  },
  {
    key: 'cdr',
    labelPrefix: '冷却缩减',
    isPercent: true,
    minVal: 0.04,
    maxVal: 0.1,
    scalesWithLevel: false,
    preferredSlots: ['helmet', 'offhand', 'necklace', 'wings'],
  },
  {
    key: 'damageReduction',
    labelPrefix: '伤害减免',
    isPercent: true,
    minVal: 0.03,
    maxVal: 0.08,
    scalesWithLevel: false,
    preferredSlots: ['armor', 'offhand', 'helmet', 'boots'],
  },
];

export interface TriggerAffixTemplate {
  effectId: AffixEffectId;
  label: string;
  description: string;
  procChance: number;
  cooldownSec: number;
  minMagnitude: number;
  maxMagnitude: number;
  preferredSlots: readonly EquipSlot[];
}

/** All 10 authentic Ten-Color Ciying 2.0 Season 3 visible trigger affixes */
export const TRIGGER_AFFIX_TEMPLATES: readonly TriggerAffixTemplate[] = [
  {
    effectId: 'sword_wave',
    label: '半月刺影剑气',
    description: '每第 3 次挥砍迸发半月十彩刺影剑气，横扫贯穿全屏怪群',
    procChance: 1.0,
    cooldownSec: 0.2,
    minMagnitude: 1.25,
    maxMagnitude: 1.75,
    preferredSlots: ['weapon', 'wings', 'ring'],
  },
  {
    effectId: 'chain_lightning',
    label: '紫霞疾光雷电',
    description: '攻击有 25% 概率引动紫霞疾光狂雷，在最多 5 名敌人间连锁麻痹弹射',
    procChance: 0.25,
    cooldownSec: 0.25,
    minMagnitude: 1.05,
    maxMagnitude: 1.6,
    preferredSlots: ['weapon', 'necklace', 'helmet', 'offhand'],
  },
  {
    effectId: 'meteor',
    label: '耀阳流星火雨',
    description: '暴击时召唤黄金耀阳流星火雨轰击敌群，造成巨额范围灼烧爆伤',
    procChance: 1.0,
    cooldownSec: 0.55,
    minMagnitude: 1.45,
    maxMagnitude: 2.1,
    preferredSlots: ['weapon', 'ring', 'wings', 'offhand'],
  },
  {
    effectId: 'frost_nova',
    label: '寒冰咆哮冰环',
    description: '受击或击杀时爆发寒冰刺影冰咆哮，冻结周围怪物并触发碎冰切割',
    procChance: 0.45,
    cooldownSec: 0.8,
    minMagnitude: 1.15,
    maxMagnitude: 1.7,
    preferredSlots: ['armor', 'offhand', 'boots', 'helmet'],
  },
  {
    effectId: 'orbit_swords',
    label: '十彩护体飞剑',
    description: '周身常驻 2~4 把十彩刺影护体飞剑高速旋转，近身怪物自动绞杀',
    procChance: 1.0,
    cooldownSec: 0,
    minMagnitude: 2,
    maxMagnitude: 4,
    preferredSlots: ['necklace', 'offhand', 'wings', 'weapon'],
  },
  {
    effectId: 'blood_giant_blade',
    label: '开天嗜血巨刃',
    description: '击杀怪物叠加开天魔威，神兵刀身实时暴涨最高 +45% 并扩大斩击范围',
    procChance: 1.0,
    cooldownSec: 0,
    minMagnitude: 1.0,
    maxMagnitude: 1.45,
    preferredSlots: ['weapon', 'armor', 'ring'],
  },
  {
    effectId: 'afterimage',
    label: '刺影幻影连斩',
    description: '普攻有 30% 概率化出十彩刺影分身残影，瞬息追加致命连斩',
    procChance: 0.3,
    cooldownSec: 0.22,
    minMagnitude: 0.65,
    maxMagnitude: 0.95,
    preferredSlots: ['weapon', 'boots', 'wings', 'ring'],
  },
  {
    effectId: 'chain_explode',
    label: '绿毒爆裂火墙',
    description: '被击杀的怪物触发绿毒尸爆火墙，对周围造成其最大生命 35% 的爆裂伤害',
    procChance: 1.0,
    cooldownSec: 0,
    minMagnitude: 0.32,
    maxMagnitude: 0.42,
    preferredSlots: ['weapon', 'armor', 'ring', 'wings'],
  },
  {
    effectId: 'greed_hand',
    label: '百倍元宝打金手',
    description: '击杀怪物高概率喷发双倍元宝泉，并大幅提升耀阳与开天十彩爆率',
    procChance: 0.42,
    cooldownSec: 0,
    minMagnitude: 1.0,
    maxMagnitude: 1.6,
    preferredSlots: ['ring', 'necklace', 'helmet', 'boots'],
  },
  {
    effectId: 'lifesteal',
    label: '虹魔刀刀吸血',
    description: '刀刀吸取造成伤害的 6%~12% 生命值，无视群怪站撸打宝永不掉血',
    procChance: 1.0,
    cooldownSec: 0,
    minMagnitude: 0.06,
    maxMagnitude: 0.12,
    preferredSlots: ['weapon', 'armor', 'necklace', 'ring'],
  },
];

/**
 * Rolls one of the 7 item rarity tiers using RARITY_CONFIG drop weights,
 * scaled generously by magicFind and difficultyMult.
 */
export function rollRarity(
  magicFind = 0,
  difficultyMult = 1,
  minRarity: RarityTier = 'white',
): RarityTier {
  const minRank = RARITY_RANK[minRarity];
  const luckFactor = Math.max(0.5, (1 + Math.max(0, magicFind)) * Math.max(0.5, difficultyMult));

  const entries = RARITY_ORDER.filter((tier) => RARITY_RANK[tier] >= minRank).map(
    (tier) => {
      const rank = RARITY_RANK[tier];
      const baseW = RARITY_CONFIG[tier].baseDropWeight;
      let boost = 1;
      if (rank === 3) boost = Math.pow(luckFactor, 0.7);
      else if (rank === 4) boost = Math.pow(luckFactor, 1.05);
      else if (rank === 5) boost = Math.pow(luckFactor, 1.35);
      else if (rank === 6) boost = Math.pow(luckFactor, 1.6);
      return { item: tier, weight: baseW * boost };
    },
  );

  return weightedPick(entries);
}

function rollStatAffixes(
  slot: EquipSlot,
  rarity: RarityTier,
  itemLevel: number,
  count: number,
): ItemAffix[] {
  const result: ItemAffix[] = [];
  if (count <= 0) return result;

  const used = new Set<StatAffixKey>();
  const rank = RARITY_RANK[rarity];
  const tierScale = 0.72 + rank * 0.2;
  const lvlScale = 1 + Math.max(0, itemLevel - 8) * 0.075;

  for (let i = 0; i < count; i++) {
    const candidates = STAT_AFFIX_TEMPLATES.filter((t) => !used.has(t.key));
    if (candidates.length === 0) break;

    const chosen = weightedPick(
      candidates.map((t) => ({
        item: t,
        weight: t.preferredSlots.includes(slot) ? 3.2 : 1.0,
      })),
    );
    used.add(chosen.key);

    let raw = randRange(chosen.minVal, chosen.maxVal) * tierScale;
    if (chosen.scalesWithLevel) {
      raw *= lvlScale;
    }

    const value = chosen.isPercent
      ? Number(raw.toFixed(3))
      : Math.max(1, Math.round(raw));

    const formatted = chosen.isPercent
      ? `${chosen.labelPrefix} +${Math.round(value * 100)}%`
      : `${chosen.labelPrefix} +${value}`;

    result.push({
      id: `af_s_${chosen.key}_${i}`,
      kind: 'stat',
      label: formatted,
      statKey: chosen.key,
      value,
      isPercent: chosen.isPercent,
    });
  }

  return result;
}

function rollTriggerAffixes(
  slot: EquipSlot,
  rarity: RarityTier,
  count: number,
  signature?: ItemTemplate['signatureTrigger'],
): ItemAffix[] {
  const result: ItemAffix[] = [];
  if (count <= 0) return result;

  const used = new Set<AffixEffectId>();
  const rank = RARITY_RANK[rarity];
  const rarityRatio = Math.min(1, Math.max(0, (rank - 3) / 3));

  if (signature) {
    used.add(signature.effectId);
    result.push({
      id: `af_t_sig_${signature.effectId}`,
      kind: 'trigger',
      label: signature.label,
      description: signature.description,
      value: signature.value,
      effectId: signature.effectId,
      procChance: signature.procChance,
      cooldownSec: signature.cooldownSec,
      magnitude: signature.magnitude ?? signature.value,
    });
  }

  while (result.length < count) {
    const candidates = TRIGGER_AFFIX_TEMPLATES.filter((t) => !used.has(t.effectId));
    if (candidates.length === 0) break;

    const chosen = weightedPick(
      candidates.map((t) => ({
        item: t,
        weight: t.preferredSlots.includes(slot) ? 2.8 : 1.0,
      })),
    );
    used.add(chosen.effectId);

    const rollT = Math.min(1, rarityRatio * 0.55 + Math.random() * 0.55);
    const rawMag =
      chosen.minMagnitude + (chosen.maxMagnitude - chosen.minMagnitude) * rollT;
    const mag =
      chosen.effectId === 'orbit_swords'
        ? Math.max(2, Math.min(4, Math.round(rawMag)))
        : Number(rawMag.toFixed(2));

    result.push({
      id: `af_t_${chosen.effectId}_${result.length}`,
      kind: 'trigger',
      label: chosen.label,
      description: chosen.description,
      value: mag,
      effectId: chosen.effectId,
      procChance: chosen.procChance,
      cooldownSec: chosen.cooldownSec,
      magnitude: mag,
    });
  }

  return result;
}

const RARITY_QUALITY_PREFIXES: Readonly<Record<RarityTier, readonly string[]>> = {
  white: [''],
  green: ['精炼·', '强化·', '极锋·'],
  blue: ['精品·', '极品·', '无暇·'],
  purple: ['极品·', '神威·', '魔魂·'],
  orange: ['圣战·', '無雙·', '神铸·'],
  red: ['至尊·', '皇冠·', '主宰·'],
  darkgold: [''],
};

function formatCiyingItemName(template: ItemTemplate, rarity: RarityTier): string {
  if (template.setId || RARITY_RANK[rarity] === 0 || rarity === 'darkgold') {
    return template.name;
  }
  if (template.name.includes('·')) {
    return template.name;
  }
  const candidates = RARITY_QUALITY_PREFIXES[rarity].filter((p) => {
    const stem = p.replace('·', '');
    return !stem || !template.name.includes(stem);
  });
  if (candidates.length === 0) {
    return template.name;
  }
  const prefix = pickRandom(candidates);
  return prefix ? `${prefix}${template.name}` : template.name;
}

function resolveFootprintForRarity(
  slot: EquipSlot,
  rarity: RarityTier,
  template: ItemTemplate,
): FootprintEffectKind | undefined {
  if (slot !== 'boots') return template.visual.footprintType;
  if (template.visual.footprintType && template.visual.footprintType !== 'none') {
    return template.visual.footprintType;
  }
  if (RARITY_RANK[rarity] >= RARITY_RANK.purple) {
    switch (template.visual.motif) {
      case 'cyber':
        return 'plasma';
      case 'lotus':
        return 'cloud';
      case 'abyss':
        return 'ghost_fire';
      case 'gold':
        return 'gold';
      default:
        return 'flame';
    }
  }
  return 'none';
}

function resolveAuraForRarity(
  slot: EquipSlot,
  rarity: RarityTier,
  template: ItemTemplate,
): AuraEffectKind | undefined {
  if (template.visual.auraType && template.visual.auraType !== 'none') {
    return template.visual.auraType;
  }
  if (RARITY_RANK[rarity] >= RARITY_RANK.orange) {
    if (slot === 'ring') return 'rune_circle';
    if (slot === 'necklace') return 'orbit_motes';
  }
  return template.visual.auraType;
}

export interface GenerateItemOptions {
  itemLevel: number;
  rarity?: RarityTier;
  slot?: EquipSlot;
  weaponArchetype?: WeaponArchetype;
  setId?: DarkGoldSetId;
  templateId?: string;
  magicFind?: number;
  difficultyMult?: number;
  minRarity?: RarityTier;
}

/**
 * Generates a full Hyper-Mir ItemInstance with Million-Scale stats, stat affixes,
 * Ten-Color Ciying trigger affixes, Paper Doll glow/prismatic tags, and deterministic powerScore.
 */
export function generateItem(opts: GenerateItemOptions): ItemInstance {
  const itemLevel = Math.max(1, Math.round(opts.itemLevel));
  const rarity: RarityTier = opts.setId
    ? 'darkgold'
    : opts.rarity ??
      rollRarity(opts.magicFind ?? 0, opts.difficultyMult ?? 1, opts.minRarity ?? 'white');

  let template: ItemTemplate;
  if (opts.templateId) {
    template =
      findItemTemplate(opts.templateId) ??
      pickItemTemplate({
        slot: opts.slot ?? pickRandom(EQUIP_SLOTS),
        rarity,
        weaponArchetype: opts.weaponArchetype,
        setId: opts.setId,
      });
  } else {
    const slot: EquipSlot =
      opts.slot ??
      weightedPick([
        { item: 'weapon' as EquipSlot, weight: 2.4 },
        { item: 'armor' as EquipSlot, weight: 1.4 },
        { item: 'helmet' as EquipSlot, weight: 1.3 },
        { item: 'wings' as EquipSlot, weight: 1.35 },
        { item: 'offhand' as EquipSlot, weight: 1.2 },
        { item: 'boots' as EquipSlot, weight: 1.15 },
        { item: 'ring' as EquipSlot, weight: 0.9 },
        { item: 'necklace' as EquipSlot, weight: 0.9 },
      ]);
    template = pickItemTemplate({
      slot,
      rarity,
      weaponArchetype: slot === 'weapon' ? opts.weaponArchetype : undefined,
      setId: opts.setId,
    });
  }

  const slot = template.slot;
  const rCfg = RARITY_CONFIG[rarity];
  const variance = randRange(0.92, 1.1);

  const { baseAttack, baseDefense, baseHp, sellValue } = computeHyperMirItemBaseStats(
    template,
    itemLevel,
    rarity,
    variance,
  );

  const statAffixes = rollStatAffixes(slot, rarity, itemLevel, rCfg.statAffixCount);
  const triggerAffixes = rollTriggerAffixes(
    slot,
    rarity,
    rCfg.triggerAffixCount,
    template.signatureTrigger,
  );

  const archMeta = template.weaponArchetype
    ? WEAPON_ARCHETYPE_META[template.weaponArchetype]
    : undefined;

  const displayName = formatCiyingItemName(template, rarity);
  const glowIntensity = Math.max(template.visual.glowIntensity, rCfg.paperDollGlow);
  const eyeGlowColor =
    slot === 'helmet' && RARITY_RANK[rarity] >= RARITY_RANK.purple
      ? template.visual.eyeGlowColor ?? rCfg.colorInt
      : template.visual.eyeGlowColor;

  const item: ItemInstance = {
    uid: nextItemUid(),
    templateId: template.id,
    name: displayName,
    slot,
    rarity,
    itemLevel,
    weaponArchetype: template.weaponArchetype,
    setId: template.setId,
    setName: template.setId ? DARKGOLD_SET_META[template.setId].name : undefined,
    baseAttack,
    baseDefense,
    baseHp,
    attackSpeed: archMeta
      ? Number(
          (archMeta.baseAttackSpeed * (template.attackSpeedMult ?? 1)).toFixed(2),
        )
      : undefined,
    attackRange: archMeta
      ? Math.round(archMeta.baseRange + (template.attackRangeBonus ?? 0))
      : undefined,
    affixes: [...statAffixes, ...triggerAffixes],
    visual: {
      ...template.visual,
      ciyingTierName: template.visual.ciyingTierName ?? rCfg.label,
      glowColor:
        template.visual.glowIntensity > 0.2
          ? template.visual.glowColor
          : rCfg.colorInt,
      glowIntensity: Number(glowIntensity.toFixed(2)),
      trailWidth:
        slot === 'weapon'
          ? Math.round((template.visual.trailWidth ?? 22) * (0.88 + RARITY_RANK[rarity] * 0.08))
          : template.visual.trailWidth,
      eyeGlowColor,
      footprintType: resolveFootprintForRarity(slot, rarity, template),
      auraType: resolveAuraForRarity(slot, rarity, template),
    },
    sellValue,
    dustValue: Math.max(1, Math.round((RARITY_RANK[rarity] + 1) * 3.5)),
    powerScore: 1,
  };

  item.powerScore = computePowerScore(item);
  return item;
}

export function createItemFromTemplate(
  templateId: string,
  itemLevel: number,
  rarityOverride?: RarityTier,
): ItemInstance {
  const tpl = findItemTemplate(templateId);
  return generateItem({
    itemLevel,
    templateId,
    rarity: rarityOverride ?? (tpl?.setId ? 'darkgold' : tpl?.minRarity ?? 'blue'),
    setId: tpl?.setId,
  });
}
