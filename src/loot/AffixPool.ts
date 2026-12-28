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
  findItemTemplate,
  pickItemTemplate,
  type ItemTemplate,
} from './ItemTemplates';
import { computePowerScore } from './StatsCalculator';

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
    minVal: 6,
    maxVal: 14,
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
    minVal: 45,
    maxVal: 95,
    scalesWithLevel: true,
    preferredSlots: ['armor', 'helmet', 'offhand', 'boots', 'wings'],
  },
  {
    key: 'armor',
    labelPrefix: '护甲防御',
    isPercent: false,
    minVal: 7,
    maxVal: 16,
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
    labelPrefix: '攻击吸血',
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
    minVal: 18,
    maxVal: 42,
    scalesWithLevel: true,
    preferredSlots: ['armor', 'helmet', 'offhand', 'boots'],
  },
  {
    key: 'goldFind',
    labelPrefix: '金币获取',
    isPercent: true,
    minVal: 0.1,
    maxVal: 0.26,
    scalesWithLevel: false,
    preferredSlots: ['ring', 'necklace', 'helmet', 'wings'],
  },
  {
    key: 'magicFind',
    labelPrefix: '装备爆率',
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

/** All 10 visible visual-trigger affixes matching DESIGN.md Section 5.2 */
export const TRIGGER_AFFIX_TEMPLATES: readonly TriggerAffixTemplate[] = [
  {
    effectId: 'sword_wave',
    label: '剑气纵横',
    description: '每第 3 次攻击发射一道贯穿全屏的月牙能量波（光剑呈现激光斩波）',
    procChance: 1.0,
    cooldownSec: 0.2,
    minMagnitude: 1.25,
    maxMagnitude: 1.75,
    preferredSlots: ['weapon', 'wings', 'ring'],
  },
  {
    effectId: 'chain_lightning',
    label: '连锁天雷',
    description: '攻击有 25% 概率召唤闪电在最多 5 名敌人间弹射',
    procChance: 0.25,
    cooldownSec: 0.25,
    minMagnitude: 1.05,
    maxMagnitude: 1.6,
    preferredSlots: ['weapon', 'necklace', 'helmet', 'offhand'],
  },
  {
    effectId: 'meteor',
    label: '烈焰陨石',
    description: '暴击时在敌人头顶砸下一颗火焰陨石，造成范围灼烧爆炸',
    procChance: 1.0,
    cooldownSec: 0.55,
    minMagnitude: 1.45,
    maxMagnitude: 2.1,
    preferredSlots: ['weapon', 'ring', 'wings', 'offhand'],
  },
  {
    effectId: 'frost_nova',
    label: '冰霜新星',
    description: '受击或击杀时向外扩散冰环，冻结周围小怪并碎冰爆伤',
    procChance: 0.45,
    cooldownSec: 0.8,
    minMagnitude: 1.15,
    maxMagnitude: 1.7,
    preferredSlots: ['armor', 'offhand', 'boots', 'helmet'],
  },
  {
    effectId: 'orbit_swords',
    label: '浮游光剑',
    description: '身边自动生成 2~4 把发光小剑环绕旋转，触碰敌人自动切割',
    procChance: 1.0,
    cooldownSec: 0,
    minMagnitude: 2,
    maxMagnitude: 4,
    preferredSlots: ['necklace', 'offhand', 'wings', 'weapon'],
  },
  {
    effectId: 'blood_giant_blade',
    label: '血怒巨刃',
    description: '击杀敌人叠加层数，武器视觉尺寸实时变大最高 +45% 并扩大攻击范围',
    procChance: 1.0,
    cooldownSec: 0,
    minMagnitude: 1.0,
    maxMagnitude: 1.45,
    preferredSlots: ['weapon', 'armor', 'ring'],
  },
  {
    effectId: 'afterimage',
    label: '残影连击',
    description: '普攻有 30% 概率触发金色残影额外再砍一刀',
    procChance: 0.3,
    cooldownSec: 0.22,
    minMagnitude: 0.65,
    maxMagnitude: 0.95,
    preferredSlots: ['weapon', 'boots', 'wings', 'ring'],
  },
  {
    effectId: 'chain_explode',
    label: '连环爆裂',
    description: '被击杀的怪物原地爆炸，对周围造成其最大生命 35% 的范围伤害',
    procChance: 1.0,
    cooldownSec: 0,
    minMagnitude: 0.32,
    maxMagnitude: 0.42,
    preferredSlots: ['weapon', 'armor', 'ring', 'wings'],
  },
  {
    effectId: 'greed_hand',
    label: '贪婪之手',
    description: '击杀怪物有概率爆出双倍金币喷泉，且提升暗金装备掉率',
    procChance: 0.42,
    cooldownSec: 0,
    minMagnitude: 1.0,
    maxMagnitude: 1.6,
    preferredSlots: ['ring', 'necklace', 'helmet', 'boots'],
  },
  {
    effectId: 'lifesteal',
    label: '狂战吸血',
    description: '每次攻击回复造成伤害的 6%~12% 生命值，站撸割草不掉血',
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
      // Higher tiers scale steeper with Magic Find & Difficulty so farming feels electric!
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

const RARITY_NAME_PREFIXES: Readonly<Record<RarityTier, readonly string[]>> = {
  white: [''],
  green: ['精炼', '锋锐', '强化'],
  blue: ['符文', '魔导', '秘银'],
  purple: ['星辉', '秘宝', '辉耀'],
  orange: ['传说·', '神铸·', '炽光·'],
  red: ['神话·', '灭世·', '不朽·'],
  darkgold: [''],
};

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
 * Generates a full ItemInstance with rolled stats, stat affixes, visual trigger affixes,
 * rarity-scaled Paper Doll glow/footprints/auras, and deterministic powerScore.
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
    // Slightly weight weapon & visible slots higher so drops feel super impactful on Paper Doll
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
  const lvlMult = 1 + (itemLevel - 1) * 0.14;
  const variance = randRange(0.92, 1.1);

  const baseAttack = Math.round(
    (slot === 'weapon' ? 28 : 8) *
      template.atkScale *
      lvlMult *
      rCfg.statMultiplier *
      variance,
  );
  const baseDefense = Math.round(
    (slot === 'weapon' ? 0 : 12) *
      template.defScale *
      lvlMult *
      rCfg.statMultiplier *
      variance,
  );
  const baseHp = Math.round(
    (slot === 'weapon' ? 0 : 62) *
      template.hpScale *
      lvlMult *
      rCfg.statMultiplier *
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

  const prefix =
    template.setId || RARITY_RANK[rarity] === 0
      ? ''
      : pickRandom(RARITY_NAME_PREFIXES[rarity]);
  const displayName =
    prefix && !template.name.startsWith(prefix) ? `${prefix}${template.name}` : template.name;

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
    sellValue: Math.round(18 * itemLevel * rCfg.statMultiplier),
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
