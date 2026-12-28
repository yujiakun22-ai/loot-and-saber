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
    shortTag: '西幻巅峰 · 6件套',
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
      '化作赤金龙皇无敌 6 秒，持续朝前方扫射毁天灭地的炙热灭世龙息与炎陨轰炸！',
    awakeningDurationSec: DARKGOLD_SET_META.dragon_sovereign.awakeningDurationSec,
    tiers: [
      {
        pieces: 2,
        title: '2件 · 龙炎初燃',
        description: '攻击力 +35%，普攻附带真龙灼烧，周身燃起火星粒子。',
        bonuses: { atkPct: 0.35 },
      },
      {
        pieces: 3,
        title: '3件 · 龙焰剑波',
        description: '攻击力 +15%，每次挥砍向前喷射扇形穿透龙焰波，胸甲点亮岩浆纹。',
        bonuses: { atkPct: 0.15 },
      },
      {
        pieces: 4,
        title: '4件 · 炎皇庇佑',
        description: '全伤害 +45%，受到伤害降低 25%，解锁觉醒大招并展开炽焰双翼。',
        bonuses: { atkPct: 0.45, damageReduction: 0.25, unlocksAwakening: true },
      },
      {
        pieces: 5,
        title: '5件 · 熔岩爆裂',
        description: '暴击率 +25%，击杀怪物原地触发熔岩喷发，脚步踩出燃烧熔岩足迹。',
        bonuses: { critRate: 0.25 },
      },
      {
        pieces: 6,
        title: '6件 · 真龙降临',
        description:
          '攻击力 +100%、最大生命 +50%，背后浮现巨龙虚影，觉醒进化为【真龙降临·灭世龙息】！',
        bonuses: { atkPct: 1.0, hpPct: 0.5, unlocksUltimate: true },
      },
    ],
  },

  astral_saber: {
    id: 'astral_saber',
    name: DARKGOLD_SET_META.astral_saber.name,
    englishName: DARKGOLD_SET_META.astral_saber.englishName,
    shortTag: '科幻巅峰 · 6件套',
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
      '展开全屏星能光阵，召唤巨型霓虹光剑从天刺落并引发交叉全屏激光扫射 5.5 秒！',
    awakeningDurationSec: DARKGOLD_SET_META.astral_saber.awakeningDurationSec,
    tiers: [
      {
        pieces: 2,
        title: '2件 · 霓虹超频',
        description: '攻速 +35%，光剑斩击半径 +30%，光刃呈现高饱和青紫霓虹流光。',
        bonuses: { attackSpeed: 0.35, rangePct: 0.3 },
      },
      {
        pieces: 3,
        title: '3件 · 折光裂波',
        description: '移速 +20%，普攻分裂出 2 道高速反弹激光刃波，带蓝白推进尾焰。',
        bonuses: {
          moveSpeed: 0.2,
          grantAffix: { id: 'sword_wave', potency: 1.5 },
        },
      },
      {
        pieces: 4,
        title: '4件 · 全息护盾',
        description: '暴击伤害 +80%，每 5 秒自动刷新吸收护盾，解锁基础觉醒大招。',
        bonuses: { critDamage: 0.8, unlocksAwakening: true },
      },
      {
        pieces: 5,
        title: '5件 · 浮游激光阵',
        description: '身旁常驻 4 把高速旋转激光浮游光剑自动切割周围敌人。',
        bonuses: { grantAffix: { id: 'orbit_swords', potency: 4 } },
      },
      {
        pieces: 6,
        title: '6件 · 超新星光剑',
        description:
          '攻击力 +55%、暴击率 +25%，周身环绕星轨光环，觉醒进化为【超新星·光子剑阵】！',
        bonuses: { atkPct: 0.55, critRate: 0.25, unlocksUltimate: true },
      },
    ],
  },

  celestial_lotus: {
    id: 'celestial_lotus',
    name: DARKGOLD_SET_META.celestial_lotus.name,
    englishName: DARKGOLD_SET_META.celestial_lotus.englishName,
    shortTag: '东方巅峰 · 6件套',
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
      '九霄剑匣彻底开启，无数青金仙剑化作漫天剑海追踪绞杀全屏敌人 5 秒！',
    awakeningDurationSec: DARKGOLD_SET_META.celestial_lotus.awakeningDurationSec,
    tiers: [
      {
        pieces: 2,
        title: '2件 · 御剑乘风',
        description: '移速 +25%、攻速 +20%，普攻额外御出 2 把自动追踪飞剑。',
        bonuses: { moveSpeed: 0.25, attackSpeed: 0.2 },
      },
      {
        pieces: 3,
        title: '3件 · 青莲剑爆',
        description: '攻击力 +25%，飞剑命中触发青莲剑气范围炸裂，剑匣悬空发光。',
        bonuses: { atkPct: 0.25 },
      },
      {
        pieces: 4,
        title: '4件 · 幻影追魂',
        description: '暴击率 +25%，暴击时额外召唤 3 把青色幻影剑穿刺目标，解锁觉醒大招。',
        bonuses: { critRate: 0.25, unlocksAwakening: true },
      },
      {
        pieces: 5,
        title: '5件 · 八卦剑轮',
        description: '攻速 +25%，背后八卦剑轮定期向全屏发射 8 向穿透剑气。',
        bonuses: {
          attackSpeed: 0.25,
          grantAffix: { id: 'sword_wave', potency: 1.55 },
        },
      },
      {
        pieces: 6,
        title: '6件 · 万剑归宗',
        description:
          '攻击力 +65%、暴击伤害 +65%，青莲仙气环绕，觉醒进化为【万剑归宗·九天剑雨】！',
        bonuses: { atkPct: 0.65, critDamage: 0.65, unlocksUltimate: true },
      },
    ],
  },

  asgard_thunder: {
    id: 'asgard_thunder',
    name: DARKGOLD_SET_META.asgard_thunder.name,
    englishName: DARKGOLD_SET_META.asgard_thunder.englishName,
    shortTag: '北欧雷电 · 4件套',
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
      '引动阿斯加德雷暴，全屏连续劈落 20 道巨型紫金天雷并引发麻痹连锁电弧！',
    awakeningDurationSec: DARKGOLD_SET_META.asgard_thunder.awakeningDurationSec,
    tiers: [
      {
        pieces: 2,
        title: '2件 · 雷神连锁',
        description: '攻击力 +25%，普攻高概率触发强效连锁天雷弹射周围敌人。',
        bonuses: {
          atkPct: 0.25,
          grantAffix: { id: 'chain_lightning', potency: 1.65 },
        },
      },
      {
        pieces: 3,
        title: '3件 · 疾雷狂奔',
        description: '移速 +30%、攻速 +25%，全身窜动电弧护体。',
        bonuses: { moveSpeed: 0.3, attackSpeed: 0.25 },
      },
      {
        pieces: 4,
        title: '4件 · 雷神审判',
        description:
          '攻击力 +45%、暴击伤害 +45%，解锁专属觉醒大招【雷神审判】！',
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
    shortTag: '暗黑收割 · 4件套',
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
      '化身深渊幽影瞬移连斩全屏敌人 15 次，每一斩伴随绯紫暗影爆破与高额吸血！',
    awakeningDurationSec: DARKGOLD_SET_META.abyss_reaper.awakeningDurationSec,
    tiers: [
      {
        pieces: 2,
        title: '2件 · 噬魂鬼步',
        description: '攻击吸血 +10%、移速 +18%，移动留下深渊鬼火足迹。',
        bonuses: { lifesteal: 0.1, moveSpeed: 0.18 },
      },
      {
        pieces: 3,
        title: '3件 · 幽影补刀',
        description: '暴击率 +22%，暴击时触发幽影分身残影额外追击一刀。',
        bonuses: {
          critRate: 0.22,
          grantAffix: { id: 'afterimage', potency: 1.45 },
        },
      },
      {
        pieces: 4,
        title: '4件 · 死神领域',
        description:
          '攻击力 +45%、暴击伤害 +55%，解锁专属觉醒大招【死神领域】！',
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
    shortTag: '极致刷宝 · 3件套',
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
      '召唤黄金龙王宝库从天而降，轰炸全屏敌人并洒下满地金币喷泉与额外神装！',
    awakeningDurationSec: DARKGOLD_SET_META.greed_dragon.awakeningDurationSec,
    tiers: [
      {
        pieces: 2,
        title: '2件 · 黄金聚宝',
        description: '金币获取 +100%、装备爆率 +40%，轻松混搭其他 3~4 件套。',
        bonuses: { goldFind: 1.0, magicFind: 0.4 },
      },
      {
        pieces: 3,
        title: '3件 · 龙王暴富雨',
        description:
          '攻击力 +30%、装备爆率 +35%，击杀精英/BOSS 额外多爆 1~3 道保底高阶光柱，解锁【黄金龙王暴富雨】！',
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
 * Picks the strongest Dark Gold set whose Awakening Ultimate is unlocked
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
