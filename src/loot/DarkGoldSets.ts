import { DARKGOLD_SET_META } from '../config/constants';
import type {
  ActiveSetBonus,
  AffixEffectId,
  DarkGoldSetId,
  EquipSlot,
  VisibleSlot,
} from '../types';

export interface SetTierStatBonus {
  atkPct?: number;
  hpPct?: number;
  critRate?: number;
  critDamage?: number;
  attackSpeed?: number;
  moveSpeed?: number;
  rangePct?: number;
  damageReduction?: number;
  lifesteal?: number;
  goldFind?: number;
  magicFind?: number;
  grantAffix?: { id: AffixEffectId; potency: number };
  unlocksAwakening?: boolean;
  unlocksUltimate?: boolean;
}

export interface SetTierSpec {
  pieces: number;
  title: string;
  description: string;
  bonuses: SetTierStatBonus;
}

export interface DarkGoldSetDefinition {
  id: DarkGoldSetId;
  name: string;
  englishName: string;
  shortTag: string;
  maxPieces: 3 | 4 | 6;
  awakeningThreshold: 3 | 4;
  slots: readonly VisibleSlot[];
  pieceTemplates: Readonly<Partial<Record<VisibleSlot, string>>>;
  themeColor: number;
  accentColor: number;
  awakeningName: string;
  awakeningDescription: string;
  awakeningDurationSec: number;
  tiers: readonly SetTierSpec[];
}

export interface SetTierSummary {
  pieces: number;
  title: string;
  description: string;
  unlocked: boolean;
  isUltimate: boolean;
}

export const DARKGOLD_SET_ORDER: readonly DarkGoldSetId[] = [
  'dragon_sovereign',
  'astral_saber',
  'celestial_lotus',
  'asgard_thunder',
  'abyss_reaper',
  'greed_dragon',
] as const;

export const DARKGOLD_SET_DEFINITIONS: Readonly<
  Record<DarkGoldSetId, DarkGoldSetDefinition>
> = {
  dragon_sovereign: {
    id: 'dragon_sovereign',
    name: DARKGOLD_SET_META.dragon_sovereign.name,
    englishName: DARKGOLD_SET_META.dragon_sovereign.englishName,
    shortTag: '十彩终极 · 每0.2秒变色 · 6件套',
    maxPieces: 6,
    awakeningThreshold: 4,
    slots: DARKGOLD_SET_META.dragon_sovereign.slots,
    pieceTemplates: {
      weapon: 'set_dragon_weapon',
      offhand: 'set_dragon_offhand',
      helmet: 'set_dragon_helmet',
      armor: 'set_dragon_armor',
      boots: 'set_dragon_boots',
      wings: 'set_dragon_wings',
    },
    themeColor: DARKGOLD_SET_META.dragon_sovereign.themeColor,
    accentColor: DARKGOLD_SET_META.dragon_sovereign.accentColor,
    awakeningName: DARKGOLD_SET_META.dragon_sovereign.awakeningName,
    awakeningDescription:
      '背后浮现十彩神龙战神法相无敌 6 秒，刀刀劈出十彩裂地开天剑波与耀阳流星火雨洗地！',
    awakeningDurationSec: DARKGOLD_SET_META.dragon_sovereign.awakeningDurationSec,
    tiers: [
      {
        pieces: 2,
        title: '2件 · 烈火刺影',
        description: '攻击力 +35%，刀刀附带开天烈火灼烧切割，周身燃起十彩星芒。',
        bonuses: { atkPct: 0.35 },
      },
      {
        pieces: 3,
        title: '3件 · 开天剑波',
        description: '攻击力 +15%，每次挥砍向前迸发穿透十彩开天火龙气，神甲棘刺流光暴涨。',
        bonuses: { atkPct: 0.15 },
      },
      {
        pieces: 4,
        title: '4件 · 十彩流光',
        description: '全伤害 +45%，伤害减免 +25%，激活全身 0.2 秒十彩变色与合击大招！',
        bonuses: { atkPct: 0.45, damageReduction: 0.25, unlocksAwakening: true },
      },
      {
        pieces: 5,
        title: '5件 · 灭世火墙',
        description: '暴击率 +25%，击杀怪物原地引爆十彩烈焰火墙，脚踏十彩旋转魂环。',
        bonuses: { critRate: 0.25 },
      },
      {
        pieces: 6,
        title: '6件 · 开天辟地',
        description:
          '攻击力 +100%、最大生命 +50%，晋升皇冠至尊主宰，合击进化为【开天辟地·十彩灭世斩】！',
        bonuses: { atkPct: 1.0, hpPct: 0.5, unlocksUltimate: true },
      },
    ],
  },

  astral_saber: {
    id: 'astral_saber',
    name: DARKGOLD_SET_META.astral_saber.name,
    englishName: DARKGOLD_SET_META.astral_saber.englishName,
    shortTag: '耀阳至尊 · 黄金双斩 · 6件套',
    maxPieces: 6,
    awakeningThreshold: 4,
    slots: DARKGOLD_SET_META.astral_saber.slots,
    pieceTemplates: {
      weapon: 'set_astral_weapon',
      offhand: 'set_astral_offhand',
      helmet: 'set_astral_helmet',
      armor: 'set_astral_armor',
      boots: 'set_astral_boots',
      wings: 'set_astral_wings',
    },
    themeColor: DARKGOLD_SET_META.astral_saber.themeColor,
    accentColor: DARKGOLD_SET_META.astral_saber.accentColor,
    awakeningName: DARKGOLD_SET_META.astral_saber.awakeningName,
    awakeningDescription:
      '展开黄金耀阳合击大阵，召唤至尊破魂光刃从天刺落并引发全屏黄金十字剑气绞杀 5.5 秒！',
    awakeningDurationSec: DARKGOLD_SET_META.astral_saber.awakeningDurationSec,
    tiers: [
      {
        pieces: 2,
        title: '2件 · 耀阳狂暴',
        description: '攻速 +35%，双斩旋刃攻击范围 +30%，刀锋绽放炽金绯红流光。',
        bonuses: { attackSpeed: 0.35, rangePct: 0.3 },
      },
      {
        pieces: 3,
        title: '3件 · 黄金半月波',
        description: '移速 +20%，普攻分裂出 2 道高速折返黄金半月剑气横扫群怪。',
        bonuses: {
          moveSpeed: 0.2,
          grantAffix: { id: 'sword_wave', potency: 1.5 },
        },
      },
      {
        pieces: 4,
        title: '4件 · 耀阳护体盾',
        description: '暴击伤害 +80%，每 5 秒自动凝聚黄金护体真气盾，解锁合击大招。',
        bonuses: { critDamage: 0.8, unlocksAwakening: true },
      },
      {
        pieces: 5,
        title: '5件 · 至尊护体刃',
        description: '周身常驻 4 把高速旋转黄金耀阳飞刃自动切割逼近妖魔。',
        bonuses: { grantAffix: { id: 'orbit_swords', potency: 4 } },
      },
      {
        pieces: 6,
        title: '6件 · 黄金耀阳尊',
        description:
          '攻击力 +55%、暴击率 +25%，脚踏黄金耀阳魂环，合击进化为【黄金耀阳·至尊千刃阵】！',
        bonuses: { atkPct: 0.55, critRate: 0.25, unlocksUltimate: true },
      },
    ],
  },

  celestial_lotus: {
    id: 'celestial_lotus',
    name: DARKGOLD_SET_META.celestial_lotus.name,
    englishName: DARKGOLD_SET_META.celestial_lotus.englishName,
    shortTag: '寒冰残月 · 無雙天尊 · 6件套',
    maxPieces: 6,
    awakeningThreshold: 4,
    slots: DARKGOLD_SET_META.celestial_lotus.slots,
    pieceTemplates: {
      weapon: 'set_lotus_weapon',
      offhand: 'set_lotus_offhand',
      helmet: 'set_lotus_helmet',
      armor: 'set_lotus_armor',
      boots: 'set_lotus_boots',
      wings: 'set_lotus_wings',
    },
    themeColor: DARKGOLD_SET_META.celestial_lotus.themeColor,
    accentColor: DARKGOLD_SET_META.celestial_lotus.accentColor,
    awakeningName: DARKGOLD_SET_META.celestial_lotus.awakeningName,
    awakeningDescription:
      '寒冰乾坤符匣全开，万道残月冰魄神剑化作漫天剑海追踪绞杀全屏怪物 5 秒！',
    awakeningDurationSec: DARKGOLD_SET_META.celestial_lotus.awakeningDurationSec,
    tiers: [
      {
        pieces: 2,
        title: '2件 · 残月御剑',
        description: '移速 +25%、攻速 +20%，普攻额外御出 2 把寒冰追踪灵剑。',
        bonuses: { moveSpeed: 0.25, attackSpeed: 0.2 },
      },
      {
        pieces: 3,
        title: '3件 · 寒冰爆裂',
        description: '攻击力 +25%，飞剑命中触发寒冰刺影范围冰爆，符匣悬空流光。',
        bonuses: { atkPct: 0.25 },
      },
      {
        pieces: 4,
        title: '4件 · 無雙追魂',
        description: '暴击率 +25%，暴击时额外召唤 3 把残月幻影剑穿刺目标，解锁合击大招。',
        bonuses: { critRate: 0.25, unlocksAwakening: true },
      },
      {
        pieces: 5,
        title: '5件 · 八卦剑轮',
        description: '攻速 +25%，背后寒冰残月八卦剑轮定期向全屏齐射 8 向穿透剑气。',
        bonuses: {
          attackSpeed: 0.25,
          grantAffix: { id: 'sword_wave', potency: 1.55 },
        },
      },
      {
        pieces: 6,
        title: '6件 · 無雙天尊',
        description:
          '攻击力 +65%、暴击伤害 +65%，冰魄剑气护体，合击进化为【残月無雙·寒冰万剑阵】！',
        bonuses: { atkPct: 0.65, critDamage: 0.65, unlocksUltimate: true },
      },
    ],
  },

  asgard_thunder: {
    id: 'asgard_thunder',
    name: DARKGOLD_SET_META.asgard_thunder.name,
    englishName: DARKGOLD_SET_META.asgard_thunder.englishName,
    shortTag: '紫霞刺影 · 狂雷法神 · 4件套',
    maxPieces: 4,
    awakeningThreshold: 4,
    slots: DARKGOLD_SET_META.asgard_thunder.slots,
    pieceTemplates: {
      weapon: 'set_thunder_weapon',
      helmet: 'set_thunder_helmet',
      armor: 'set_thunder_armor',
      wings: 'set_thunder_wings',
    },
    themeColor: DARKGOLD_SET_META.asgard_thunder.themeColor,
    accentColor: DARKGOLD_SET_META.asgard_thunder.accentColor,
    awakeningName: DARKGOLD_SET_META.asgard_thunder.awakeningName,
    awakeningDescription:
      '引动紫霞境地九天狂雷，全屏连续劈落 20 道巨型紫金灭天雷柱并引发麻痹连锁电弧！',
    awakeningDurationSec: DARKGOLD_SET_META.asgard_thunder.awakeningDurationSec,
    tiers: [
      {
        pieces: 2,
        title: '2件 · 紫霞疾光',
        description: '攻击力 +25%，普攻高概率触发紫霞疾光雷电在敌群间连锁弹射。',
        bonuses: {
          atkPct: 0.25,
          grantAffix: { id: 'chain_lightning', potency: 1.65 },
        },
      },
      {
        pieces: 3,
        title: '3件 · 狂雷护体',
        description: '移速 +30%、攻速 +25%，全身窜动紫霞雷电护体电弧。',
        bonuses: { moveSpeed: 0.3, attackSpeed: 0.25 },
      },
      {
        pieces: 4,
        title: '4件 · 紫霞天劫',
        description:
          '攻击力 +45%、暴击伤害 +45%，解锁专属合击大招【紫霞天劫·灭世雷暴】！',
        bonuses: {
          atkPct: 0.45,
          critDamage: 0.45,
          unlocksAwakening: true,
          unlocksUltimate: true,
        },
      },
    ],
  },

  abyss_reaper: {
    id: 'abyss_reaper',
    name: DARKGOLD_SET_META.abyss_reaper.name,
    englishName: DARKGOLD_SET_META.abyss_reaper.englishName,
    shortTag: '浴血绿毒 · 刺影修罗 · 4件套',
    maxPieces: 4,
    awakeningThreshold: 4,
    slots: DARKGOLD_SET_META.abyss_reaper.slots,
    pieceTemplates: {
      weapon: 'set_abyss_weapon',
      helmet: 'set_abyss_helmet',
      armor: 'set_abyss_armor',
      boots: 'set_abyss_boots',
    },
    themeColor: DARKGOLD_SET_META.abyss_reaper.themeColor,
    accentColor: DARKGOLD_SET_META.abyss_reaper.accentColor,
    awakeningName: DARKGOLD_SET_META.abyss_reaper.awakeningName,
    awakeningDescription:
      '施展十步一杀化身绿毒浴血残影瞬移连斩全屏妖魔 15 次，刀刀附带剧毒爆破与巨额虹魔吸血！',
    awakeningDurationSec: DARKGOLD_SET_META.abyss_reaper.awakeningDurationSec,
    tiers: [
      {
        pieces: 2,
        title: '2件 · 虹魔鬼步',
        description: '虹魔吸血 +10%、移速 +18%，移动留下绿毒幽冥火印。',
        bonuses: { lifesteal: 0.1, moveSpeed: 0.18 },
      },
      {
        pieces: 3,
        title: '3件 · 刺影残斩',
        description: '暴击率 +22%，暴击时化出浴血刺影残影额外瞬斩一刀。',
        bonuses: {
          critRate: 0.22,
          grantAffix: { id: 'afterimage', potency: 1.45 },
        },
      },
      {
        pieces: 4,
        title: '4件 · 绿毒血狱',
        description:
          '攻击力 +45%、暴击伤害 +55%，解锁专属合击大招【十步一杀·绿毒血狱】！',
        bonuses: {
          atkPct: 0.45,
          critDamage: 0.55,
          unlocksAwakening: true,
          unlocksUltimate: true,
        },
      },
    ],
  },

  greed_dragon: {
    id: 'greed_dragon',
    name: DARKGOLD_SET_META.greed_dragon.name,
    englishName: DARKGOLD_SET_META.greed_dragon.englishName,
    shortTag: '皇冠会员 · 百倍打金 · 3件套',
    maxPieces: 3,
    awakeningThreshold: 3,
    slots: DARKGOLD_SET_META.greed_dragon.slots,
    pieceTemplates: {
      weapon: 'set_greed_weapon',
      helmet: 'set_greed_helmet',
      wings: 'set_greed_wings',
    },
    themeColor: DARKGOLD_SET_META.greed_dragon.themeColor,
    accentColor: DARKGOLD_SET_META.greed_dragon.accentColor,
    awakeningName: DARKGOLD_SET_META.greed_dragon.awakeningName,
    awakeningDescription:
      '引动沙城皇冠元宝宝库从天轰炸清屏，洒下漫天元宝喷泉并保底爆出高阶刺影光柱！',
    awakeningDurationSec: DARKGOLD_SET_META.greed_dragon.awakeningDurationSec,
    tiers: [
      {
        pieces: 2,
        title: '2件 · 皇冠回收',
        description: '元宝回收 +100%、百倍爆率 +40%，可自由混搭其他 3~4 件刺影套装。',
        bonuses: { goldFind: 1.0, magicFind: 0.4 },
      },
      {
        pieces: 3,
        title: '3件 · 百倍爆率',
        description:
          '攻击力 +30%、百倍爆率 +35%，击杀精英/教主额外多爆 1~3 道高阶光柱，解锁【百倍爆率·元宝天降】！',
        bonuses: {
          atkPct: 0.3,
          magicFind: 0.35,
          grantAffix: { id: 'greed_hand', potency: 2.0 },
          unlocksAwakening: true,
          unlocksUltimate: true,
        },
      },
    ],
  },
};

export function getSetTierSummaries(
  setId: DarkGoldSetId,
  equippedCount: number,
): SetTierSummary[] {
  const def = DARKGOLD_SET_DEFINITIONS[setId];
  return def.tiers.map((tier) => ({
    pieces: tier.pieces,
    title: tier.title,
    description: tier.description,
    unlocked: equippedCount >= tier.pieces,
    isUltimate: tier.pieces >= def.maxPieces,
  }));
}

export function getSetPieceTemplateId(
  setId: DarkGoldSetId,
  slot: EquipSlot,
): string | null {
  const def = DARKGOLD_SET_DEFINITIONS[setId];
  if (slot === 'ring' || slot === 'necklace') return null;
  return def.pieceTemplates[slot] ?? null;
}

/**
 * Picks the strongest Ten-Color Ciying set whose Awakening Ultimate is unlocked
 * (4~6pc for 4/6-piece sets, or 3pc for `greed_dragon`), prioritizing full Ultimate unlocks
 * and higher piece counts. Returns `null` if no set has unlocked Awakening yet.
 */
export function getPrimaryAwakeningSet(
  activeSets: readonly ActiveSetBonus[],
): DarkGoldSetId | null {
  let best: ActiveSetBonus | null = null;
  for (let i = 0; i < activeSets.length; i++) {
    const s = activeSets[i];
    if (!s.awakeningUnlocked) continue;
    if (!best) {
      best = s;
      continue;
    }
    if (s.ultimateUnlocked !== best.ultimateUnlocked) {
      if (s.ultimateUnlocked) best = s;
      continue;
    }
    if (s.equippedCount > best.equippedCount) {
      best = s;
    } else if (
      s.equippedCount === best.equippedCount &&
      s.maxPieces > best.maxPieces
    ) {
      best = s;
    }
  }
  return best?.setId ?? null;
}
