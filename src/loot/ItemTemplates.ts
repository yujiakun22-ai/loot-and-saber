import {
  DARKGOLD_SET_META,
  RARITY_CONFIG,
  RARITY_RANK,
  WEAPON_ARCHETYPE_META,
} from '../config/constants';
import type {
  DarkGoldSetId,
  EquipSlot,
  EquipmentLoadout,
  ItemAffix,
  ItemInstance,
  RarityTier,
  WeaponArchetype,
} from '../types';
import { pickRandom } from '../utils/math';
import {
  HYPER_MIR_GOLD_SCALE,
  HYPER_MIR_STAT_SCALE,
  computePowerScore,
  createEmptyLoadout,
} from './StatsCalculator';
import { ARMOR_WING_ITEM_TEMPLATES } from './catalog/armorsWings';
import { DARKGOLD_SET_TEMPLATES } from './catalog/ciyingSets';
import { SPECIAL_RING_ITEM_TEMPLATES } from './catalog/specialRings';
import { WEAPON_ITEM_TEMPLATES, type ItemTemplate } from './catalog/weapons';

export {
  ARMOR_WING_ITEM_TEMPLATES,
  DARKGOLD_SET_TEMPLATES,
  SPECIAL_RING_ITEM_TEMPLATES,
  WEAPON_ITEM_TEMPLATES,
  type ItemTemplate,
};

/**
 * Modularly composed Ten-Color Ciying 2.0 Season 3 non-set gear catalog across all 8 EquipSlots.
 */
export const ITEM_TEMPLATES: readonly ItemTemplate[] = [
  ...WEAPON_ITEM_TEMPLATES,
  ...ARMOR_WING_ITEM_TEMPLATES,
  ...SPECIAL_RING_ITEM_TEMPLATES,
];

export const ALL_ITEM_TEMPLATES: readonly ItemTemplate[] = [
  ...ITEM_TEMPLATES,
  ...DARKGOLD_SET_TEMPLATES,
];

const TEMPLATE_BY_ID: ReadonlyMap<string, ItemTemplate> = new Map(
  ALL_ITEM_TEMPLATES.map((t) => [t.id, t]),
);

export function findItemTemplate(templateId: string): ItemTemplate | undefined {
  return TEMPLATE_BY_ID.get(templateId);
}

export function getTemplatesBySlot(slot: EquipSlot): ItemTemplate[] {
  return ALL_ITEM_TEMPLATES.filter((t) => t.slot === slot);
}

export function pickItemTemplate(opts: {
  slot: EquipSlot;
  rarity: RarityTier;
  weaponArchetype?: WeaponArchetype;
  setId?: DarkGoldSetId;
}): ItemTemplate {
  const { slot, rarity, weaponArchetype, setId } = opts;

  if (rarity === 'darkgold') {
    let setPool = DARKGOLD_SET_TEMPLATES.filter((t) => {
      if (setId && t.setId !== setId) return false;
      if (t.slot !== slot) return false;
      if (weaponArchetype && t.weaponArchetype !== weaponArchetype) return false;
      return true;
    });

    if (setPool.length === 0 && setId) {
      setPool = DARKGOLD_SET_TEMPLATES.filter((t) => t.setId === setId);
    }
    if (setPool.length === 0) {
      setPool = DARKGOLD_SET_TEMPLATES.filter((t) => t.slot === slot);
    }
    if (setPool.length > 0) {
      return pickRandom(setPool);
    }
  }

  const rank = RARITY_RANK[rarity];
  let pool = ITEM_TEMPLATES.filter((t) => {
    if (t.slot !== slot) return false;
    if (weaponArchetype && t.weaponArchetype !== weaponArchetype) return false;
    return rank >= RARITY_RANK[t.minRarity] && rank <= RARITY_RANK[t.maxRarity];
  });

  if (pool.length === 0 && weaponArchetype) {
    pool = ITEM_TEMPLATES.filter(
      (t) => t.slot === slot && t.weaponArchetype === weaponArchetype,
    );
  }
  if (pool.length === 0) {
    pool = ITEM_TEMPLATES.filter((t) => t.slot === slot);
  }

  return pickRandom(pool);
}

/**
 * Single-source-of-truth Hyper-Mir item base stat formula shared by item drops,
 * starter gear, and seamless legacy-save auto-upgrading.
 */
export function computeHyperMirItemBaseStats(
  tpl: Pick<ItemTemplate, 'slot' | 'atkScale' | 'defScale' | 'hpScale'>,
  itemLevel: number,
  rarity: RarityTier,
  variance = 1.0,
): { baseAttack: number; baseDefense: number; baseHp: number; sellValue: number } {
  const rCfg = RARITY_CONFIG[rarity];
  const lvlMult = 1 + (Math.max(1, itemLevel) - 1) * 0.14;
  const s = HYPER_MIR_STAT_SCALE;

  const baseAttack = Math.round(
    (tpl.slot === 'weapon' ? 28 * s : 8 * s) *
      tpl.atkScale *
      lvlMult *
      rCfg.statMultiplier *
      variance,
  );
  const baseDefense = Math.round(
    (tpl.slot === 'weapon' ? 0 : 12 * s) *
      tpl.defScale *
      lvlMult *
      rCfg.statMultiplier *
      variance,
  );
  const baseHp = Math.round(
    (tpl.slot === 'weapon' ? 0 : 62 * s) *
      tpl.hpScale *
      lvlMult *
      rCfg.statMultiplier *
      variance,
  );
  const sellValue = Math.round(
    18 * HYPER_MIR_GOLD_SCALE * Math.max(1, itemLevel) * rCfg.statMultiplier,
  );

  return { baseAttack, baseDefense, baseHp, sellValue };
}

function buildStarterInstance(
  uid: string,
  templateId: string,
  rarity: RarityTier,
  itemLevel: number,
  affixes: ItemAffix[],
  nameOverride?: string,
): ItemInstance {
  const tpl = findItemTemplate(templateId) ?? ITEM_TEMPLATES[0];
  const rCfg = RARITY_CONFIG[rarity];
  const archMeta = tpl.weaponArchetype
    ? WEAPON_ARCHETYPE_META[tpl.weaponArchetype]
    : undefined;
  const { baseAttack, baseDefense, baseHp, sellValue } = computeHyperMirItemBaseStats(
    tpl,
    itemLevel,
    rarity,
    1.0,
  );

  const item: ItemInstance = {
    uid,
    templateId: tpl.id,
    name: nameOverride ?? tpl.name,
    slot: tpl.slot,
    rarity,
    itemLevel,
    weaponArchetype: tpl.weaponArchetype,
    setId: tpl.setId,
    setName: tpl.setId ? DARKGOLD_SET_META[tpl.setId].name : undefined,
    baseAttack,
    baseDefense,
    baseHp,
    attackSpeed: archMeta
      ? Number((archMeta.baseAttackSpeed * (tpl.attackSpeedMult ?? 1)).toFixed(2))
      : undefined,
    attackRange: archMeta
      ? Math.round(archMeta.baseRange + (tpl.attackRangeBonus ?? 0))
      : undefined,
    affixes,
    visual: {
      ...tpl.visual,
      ciyingTierName: tpl.visual.ciyingTierName ?? rCfg.label,
      glowIntensity: Math.max(tpl.visual.glowIntensity, rCfg.paperDollGlow),
    },
    sellValue,
    dustValue: Math.max(1, Math.round((RARITY_RANK[rarity] + 1) * 3)),
    powerScore: 1,
  };

  item.powerScore = computePowerScore(item);
  return item;
}

/**
 * Authentic sf05 T1 `怒血皓月` starter kit (~68,000战力) so looting and equipping
 * 紫霞刺影 / 残月無雙 / 耀阳至尊 / 开天辟地 gear immediately feels electrifying!
 */
export function createStarterLoadout(): EquipmentLoadout {
  const loadout = createEmptyLoadout();
  loadout.weapon = buildStarterInstance(
    'starter_weapon_iron',
    'wpn_iron_shortsword',
    'white',
    8,
    [],
    '怒血皓月战刀',
  );
  loadout.armor = buildStarterInstance(
    'starter_armor_cloth',
    'arm_cloth_tunic',
    'white',
    8,
    [],
    '怒血皓月战衣',
  );
  loadout.boots = buildStarterInstance(
    'starter_boots_cloth',
    'bts_cloth_shoes',
    'white',
    8,
    [],
    '怒血皓月战靴',
  );
  return loadout;
}

/**
 * Online welfare starter warehouse items (`上线送极品刺影神装体验`) in Million-Scale Hyper-Mir stats!
 */
export function createStarterInventory(): ItemInstance[] {
  const s = HYPER_MIR_STAT_SCALE;
  return [
    buildStarterInstance(
      'starter_bag_saber_orange',
      'wpn_plasma_saber_cyan',
      'orange',
      10,
      [
        {
          id: 'st_saber_1',
          kind: 'stat',
          label: `攻击力 +${26 * s}`,
          statKey: 'atkFlat',
          value: 26 * s,
        },
        {
          id: 'st_saber_2',
          kind: 'stat',
          label: '攻击速度 +16%',
          statKey: 'attackSpeed',
          value: 0.16,
          isPercent: true,
        },
        {
          id: 'st_saber_3',
          kind: 'stat',
          label: '暴击率 +11%',
          statKey: 'critRate',
          value: 0.11,
          isPercent: true,
        },
        {
          id: 'st_saber_4',
          kind: 'stat',
          label: '攻击吸血 +7%',
          statKey: 'lifesteal',
          value: 0.07,
          isPercent: true,
        },
        {
          id: 'st_saber_trig',
          kind: 'trigger',
          label: '半月刺影剑气',
          description: '每第 3 次挥砍迸发半月十彩刺影剑气，横扫贯穿全屏怪群',
          value: 1.45,
          effectId: 'sword_wave',
          procChance: 1.0,
          cooldownSec: 0.2,
          magnitude: 1.45,
        },
      ],
      '残月·寒冰刺影神剑',
    ),
    buildStarterInstance(
      'starter_bag_greatsword_blue',
      'wpn_frost_greatsword',
      'blue',
      10,
      [
        {
          id: 'st_gs_1',
          kind: 'stat',
          label: '攻击加成 +18%',
          statKey: 'atkPct',
          value: 0.18,
          isPercent: true,
        },
        {
          id: 'st_gs_2',
          kind: 'stat',
          label: '暴击伤害 +28%',
          statKey: 'critDmg',
          value: 0.28,
          isPercent: true,
        },
      ],
      '寒冰刺影屠龙',
    ),
    buildStarterInstance(
      'starter_bag_staff_purple',
      'wpn_flame_dragon_staff',
      'purple',
      10,
      [
        {
          id: 'st_stf_1',
          kind: 'stat',
          label: `攻击力 +${20 * s}`,
          statKey: 'atkFlat',
          value: 20 * s,
        },
        {
          id: 'st_stf_2',
          kind: 'stat',
          label: '暴击率 +9%',
          statKey: 'critRate',
          value: 0.09,
          isPercent: true,
        },
        {
          id: 'st_stf_3',
          kind: 'stat',
          label: '冷却缩减 +10%',
          statKey: 'cdr',
          value: 0.1,
          isPercent: true,
        },
        {
          id: 'st_stf_trig',
          kind: 'trigger',
          label: '耀阳流星火雨',
          description: '暴击时召唤黄金耀阳流星火雨轰击敌群，造成巨额范围灼烧爆伤',
          value: 1.6,
          effectId: 'meteor',
          procChance: 1.0,
          cooldownSec: 0.55,
          magnitude: 1.6,
        },
      ],
      '紫霞·嗜魂神杖',
    ),
    buildStarterInstance(
      'starter_bag_wings_purple',
      'wng_dragon_flame_wings',
      'purple',
      10,
      [
        {
          id: 'st_wng_1',
          kind: 'stat',
          label: '移动速度 +14%',
          statKey: 'moveSpeed',
          value: 0.14,
          isPercent: true,
        },
        {
          id: 'st_wng_2',
          kind: 'stat',
          label: `最大生命 +${145 * s}`,
          statKey: 'maxHp',
          value: 145 * s,
        },
        {
          id: 'st_wng_3',
          kind: 'stat',
          label: '百倍爆率加成 +16%',
          statKey: 'magicFind',
          value: 0.16,
          isPercent: true,
        },
        {
          id: 'st_wng_trig',
          kind: 'trigger',
          label: '绿毒爆裂火墙',
          description: '被击杀的怪物触发绿毒尸爆火墙，对周围造成其最大生命 35% 的爆裂伤害',
          value: 0.35,
          effectId: 'chain_explode',
          procChance: 1.0,
          cooldownSec: 0,
          magnitude: 0.35,
        },
      ],
      '浴血刺影刀锋翼',
    ),
    buildStarterInstance(
      'starter_bag_helm_purple',
      'hlm_dragon_horn_crown',
      'purple',
      10,
      [
        {
          id: 'st_hlm_1',
          kind: 'stat',
          label: `最大生命 +${120 * s}`,
          statKey: 'maxHp',
          value: 120 * s,
        },
        {
          id: 'st_hlm_2',
          kind: 'stat',
          label: '暴击率 +8%',
          statKey: 'critRate',
          value: 0.08,
          isPercent: true,
        },
        {
          id: 'st_hlm_3',
          kind: 'stat',
          label: `护甲防御 +${18 * s}`,
          statKey: 'armor',
          value: 18 * s,
        },
        {
          id: 'st_hlm_trig',
          kind: 'trigger',
          label: '紫霞疾光雷电',
          description: '攻击有 25% 概率引动紫霞疾光狂雷，在最多 5 名敌人间连锁麻痹弹射',
          value: 1.25,
          effectId: 'chain_lightning',
          procChance: 0.25,
          cooldownSec: 0.25,
          magnitude: 1.25,
        },
      ],
      '紫霞·刺影龙角冠',
    ),
    buildStarterInstance(
      'starter_bag_armor_orange',
      'arm_cyber_mech',
      'orange',
      10,
      [
        {
          id: 'st_arm_1',
          kind: 'stat',
          label: `最大生命 +${210 * s}`,
          statKey: 'maxHp',
          value: 210 * s,
        },
        {
          id: 'st_arm_2',
          kind: 'stat',
          label: '伤害减免 +11%',
          statKey: 'damageReduction',
          value: 0.11,
          isPercent: true,
        },
        {
          id: 'st_arm_3',
          kind: 'stat',
          label: `护甲防御 +${28 * s}`,
          statKey: 'armor',
          value: 28 * s,
        },
        {
          id: 'st_arm_4',
          kind: 'stat',
          label: `击杀回血 +${45 * s}`,
          statKey: 'killHeal',
          value: 45 * s,
        },
        {
          id: 'st_arm_trig',
          kind: 'trigger',
          label: '寒冰咆哮冰环',
          description: '受击或击杀时爆发寒冰刺影冰咆哮，冻结周围怪物并触发碎冰切割',
          value: 1.35,
          effectId: 'frost_nova',
          procChance: 0.45,
          cooldownSec: 0.8,
          magnitude: 1.35,
        },
      ],
      '残月·紫霞刺影魔甲',
    ),
  ];
}
