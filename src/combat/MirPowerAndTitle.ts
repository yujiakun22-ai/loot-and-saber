import {
  DARKGOLD_SET_META,
  DRAGON_STAGE_NAMES,
  EQUIP_SLOTS,
  RARITY_CONFIG,
} from '../config/constants';
import {
  HYPER_MIR_GOLD_SCALE,
  HYPER_MIR_STAT_SCALE,
  STAT_AFFIX_TEMPLATES,
  computeHyperMirItemBaseStats,
  computePowerScore,
  findItemTemplate,
} from '../loot';
import type {
  DragonStage,
  DungeonChapterId,
  EquipmentLoadout,
  GameMode,
  ItemInstance,
  PlayerStats,
  SlotEnhancements,
} from '../types';

export const MIR_HERO_TITLES = {
  ROOKIE: '★新晋散人',
  PLUTO_HUNTER: '★冥王猎手',
  ZIXIA_MASTER: '★紫霞宗师',
  YAOYANG_LORD: '★黄金耀阳尊者',
  KAITIAN_SOVEREIGN: '👑皇冠至尊·开天辟地',
} as const;

const CHAPTER_SHORT_MAP_NAMES: Readonly<Record<DungeonChapterId, string>> = {
  ch1_goblin_mine: '妖月冥王窟',
  ch2_undead_crypt: '绿毒浴血殿',
  ch3_thunder_volcano: '紫霞境地',
  ch4_astral_ruins: '黄金耀阳殿',
  ch5_dragon_sanctum: '开天辟地神殿',
};

const LEGACY_DRAGON_NAMES = new Set([
  '蛋壳萌幼龙',
  '装甲亚龙',
  '烈焰真龙',
  '星辰彩金神龙',
]);

/**
 * Computes the hero's overall Hyper-Mir Combat Power (`战力`):
 * - Starter T1 (`怒血皓月`) kit: ~68,000 (`6.8万`)
 * - Midgame Ch3 (`紫霞刺影` / `残月無雙`): ~2,800,000 (`280万`)
 * - Endgame 6pc `开天辟地·十彩终极套`: ~12,880,000+ (`1288万+`)
 */
export function computeMirCombatPower(
  stats: PlayerStats,
  equipment: EquipmentLoadout,
  enhancements: SlotEnhancements,
  dragonStage: DragonStage,
): number {
  let triggerCount = 0;
  let prismaticCount = 0;
  let enhTotal = 0;

  for (let i = 0; i < EQUIP_SLOTS.length; i++) {
    const slot = EQUIP_SLOTS[i];
    enhTotal += Math.max(0, Math.floor(enhancements[slot] ?? 0));
    const item = equipment[slot];
    if (!item) continue;
    if (item.visual.prismatic) {
      prismaticCount += 1;
    }
    for (let j = 0; j < item.affixes.length; j++) {
      if (item.affixes[j].kind === 'trigger') {
        triggerCount += 1;
      }
    }
  }

  let setMilestoneBonus = 0;
  for (let i = 0; i < stats.activeSets.length; i++) {
    const s = stats.activeSets[i];
    if (s.ultimateUnlocked) {
      setMilestoneBonus += s.setId === 'dragon_sovereign' ? 1_280_000 : 820_000;
    } else if (s.awakeningUnlocked) {
      setMilestoneBonus += 420_000;
    }
  }

  const dragonBonus = Math.max(0, dragonStage - 1) * 160_000;
  const rawPower =
    22_000 +
    stats.effectiveDps * 0.145 +
    stats.maxHp * 0.045 +
    stats.defense * 0.1 +
    triggerCount * 95_000 +
    prismaticCount * 85_000 +
    enhTotal * 22_000 +
    setMilestoneBonus +
    dragonBonus;

  return Math.max(1000, Math.round(rawPower));
}

/**
 * Resolves the hero's Shanda/HERO advancing overhead & HUD Crown Title (`封号`).
 */
export function resolveMirHeroTitle(
  combatPower: number,
  stats: PlayerStats,
  equipment: EquipmentLoadout,
  highestEndlessFloor = 0,
): string {
  let prismaticPieces = 0;
  for (let i = 0; i < EQUIP_SLOTS.length; i++) {
    if (equipment[EQUIP_SLOTS[i]]?.visual.prismatic) {
      prismaticPieces += 1;
    }
  }

  const getSetCount = (id: string): number => {
    for (let i = 0; i < stats.activeSets.length; i++) {
      if (stats.activeSets[i].setId === id) {
        return stats.activeSets[i].equippedCount;
      }
    }
    return 0;
  };

  if (
    getSetCount('dragon_sovereign') >= 4 ||
    prismaticPieces >= 4 ||
    combatPower >= 11_000_000 ||
    highestEndlessFloor >= 15
  ) {
    return MIR_HERO_TITLES.KAITIAN_SOVEREIGN;
  }

  if (
    getSetCount('astral_saber') >= 4 ||
    combatPower >= 5_500_000 ||
    highestEndlessFloor >= 8
  ) {
    return MIR_HERO_TITLES.YAOYANG_LORD;
  }

  if (
    getSetCount('asgard_thunder') >= 3 ||
    getSetCount('celestial_lotus') >= 3 ||
    combatPower >= 1_500_000
  ) {
    return MIR_HERO_TITLES.ZIXIA_MASTER;
  }

  if (
    getSetCount('greed_dragon') >= 2 ||
    getSetCount('abyss_reaper') >= 2 ||
    combatPower >= 220_000
  ) {
    return MIR_HERO_TITLES.PLUTO_HUNTER;
  }

  return MIR_HERO_TITLES.ROOKIE;
}

export interface MirMapLocationInfo {
  mapName: string;
  colonCoord: string;
  commaCoord: string;
  mapCoordText: string;
}

/**
 * Converts world pixel coordinates into authentic Legend of Mir tile grid coordinates.
 * Town hero spawn `(680, 455)` maps directly to classic Mengzhong Safe Zone `盟重省 330:330`!
 */
export function formatMirMapLocation(opts: {
  mode: GameMode;
  chapterId: DungeonChapterId;
  endlessFloor: number;
  x: number;
  y: number;
  roomIndex?: number;
}): MirMapLocationInfo {
  if (opts.mode === 'town') {
    const gx = Math.max(10, Math.round(330 + (opts.x - 680) / 8));
    const gy = Math.max(10, Math.round(330 + (opts.y - 455) / 8));
    return {
      mapName: '盟重省',
      colonCoord: `${gx}:${gy}`,
      commaCoord: `${gx},${gy}`,
      mapCoordText: `盟重省 ${gx}:${gy}`,
    };
  }

  const roomOffset = Math.max(0, opts.roomIndex ?? 0);
  const gx = Math.max(12, Math.round(52 + opts.x / 5.8 + roomOffset * 18));
  const gy = Math.max(12, Math.round(68 + opts.y / 3.8 + roomOffset * 14));
  const mapName =
    opts.mode === 'endless'
      ? `疯狂打宝幻境 B${Math.max(1, opts.endlessFloor)}`
      : CHAPTER_SHORT_MAP_NAMES[opts.chapterId];

  return {
    mapName,
    colonCoord: `${gx}:${gy}`,
    commaCoord: `${gx},${gy}`,
    mapCoordText: `${mapName} ${gx}:${gy}`,
  };
}

/**
 * Formats an epic gear drop announcement in authentic sf05 HERO engine system style:
 * e.g. `提示：物品【开天辟地·十彩刺影刃】在[开天辟地神殿](192,268)处爆出！`
 */
export function formatHeroEngineDropNotice(
  itemName: string,
  loc: Pick<MirMapLocationInfo, 'mapName' | 'commaCoord'>,
): string {
  return `提示：物品【${itemName}】在[${loc.mapName}](${loc.commaCoord})处爆出！`;
}

/**
 * Auto-detects pre-hyper-Mir saved ItemInstances (`baseAttack < 500 && slot === 'weapon'`, etc.)
 * and upgrades their base stats, flat affixes, set names, prismatic tags, and powerScore
 * seamlessly so legacy saves never deal 1 damage against Million-Scale monsters!
 */
export function upgradeLegacySaveItem(item: ItemInstance): {
  item: ItemInstance;
  wasLegacy: boolean;
} {
  const tpl = findItemTemplate(item.templateId);
  const isLegacyScale =
    item.slot === 'weapon'
      ? item.baseAttack < 5000
      : item.baseHp < 8000 && item.baseAttack < 3000 && item.baseDefense < 3000;

  if (isLegacyScale) {
    if (tpl) {
      const { baseAttack, baseDefense, baseHp, sellValue } = computeHyperMirItemBaseStats(
        tpl,
        item.itemLevel,
        item.rarity,
        1.0,
      );
      item.baseAttack = baseAttack;
      item.baseDefense = baseDefense;
      item.baseHp = baseHp;
      item.sellValue = sellValue;
      if (tpl.setId) {
        item.name = tpl.name;
      }
    } else {
      item.baseAttack = Math.round(item.baseAttack * HYPER_MIR_STAT_SCALE);
      item.baseDefense = Math.round(item.baseDefense * HYPER_MIR_STAT_SCALE);
      item.baseHp = Math.round(item.baseHp * HYPER_MIR_STAT_SCALE);
      item.sellValue = Math.max(
        100,
        Math.round(item.sellValue * HYPER_MIR_GOLD_SCALE),
      );
    }

    for (let i = 0; i < item.affixes.length; i++) {
      const af = item.affixes[i];
      if (af.kind === 'stat' && af.statKey && !af.isPercent) {
        const statMeta = STAT_AFFIX_TEMPLATES.find((t) => t.key === af.statKey);
        if (statMeta && !statMeta.isPercent && af.value < 2500) {
          af.value = Math.max(1, Math.round(af.value * HYPER_MIR_STAT_SCALE));
          af.label = `${statMeta.labelPrefix} +${af.value}`;
        }
      }
    }
  }

  if (item.setId && DARKGOLD_SET_META[item.setId]) {
    item.setName = DARKGOLD_SET_META[item.setId].name;
  }
  if (tpl) {
    if (tpl.visual.prismatic) {
      item.visual.prismatic = true;
    }
    if (!item.visual.ciyingTierName) {
      item.visual.ciyingTierName =
        tpl.visual.ciyingTierName ?? RARITY_CONFIG[item.rarity].label;
    }
  } else if (!item.visual.ciyingTierName) {
    item.visual.ciyingTierName = RARITY_CONFIG[item.rarity].label;
  }

  item.powerScore = computePowerScore(item);
  return { item, wasLegacy: isLegacyScale };
}

export function resolveUpgradedDragonPetName(
  stage: DragonStage,
  savedName?: string,
): string {
  if (!savedName || LEGACY_DRAGON_NAMES.has(savedName)) {
    return DRAGON_STAGE_NAMES[stage];
  }
  return savedName;
}
