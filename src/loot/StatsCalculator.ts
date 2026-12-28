import {
  EQUIP_SLOTS,
  RARITY_CONFIG,
  SET_PIECE_DAMAGE_MULTIPLIER,
  WEAPON_ARCHETYPE_META,
} from '../config/constants';
import type {
  ActiveSetBonus,
  AffixEffectId,
  DarkGoldSetId,
  EquipSlot,
  EquipmentLoadout,
  ItemInstance,
  PlayerStats,
  SlotEnhancements,
  StatAffixKey,
} from '../types';
import { clamp } from '../utils/math';
import { DARKGOLD_SET_DEFINITIONS } from './DarkGoldSets';

/**
 * Unified Hyper-Mir (`超变十彩刺影`) flat stat multiplier (850x over legacy small values).
 * Applied symmetrically across hero base stats, gear base/affix flat stats, slot enhancements,
 * defense mitigation constants, and enemy HP/Atk/Def so TTK stays 100% crisp and balanced
 * while delivering authentic 万/百万级 Legend of Mir numbers!
 */
export const HYPER_MIR_STAT_SCALE = 850;

/** Unified Yuanbao (`元宝`) economy scale (100x over legacy gold values) */
export const HYPER_MIR_GOLD_SCALE = 100;

/** Calibrates single-item `powerScore` into the same `万/百万` unit as hero `combatPower` */
const ITEM_POWER_SCORE_CALIBRATION = 0.28;

/** Base naked hero stats before gear and slot enhancements */
const BASE_HERO_HP = 340 * HYPER_MIR_STAT_SCALE; // 289,000
const BASE_HERO_ATK = 20 * HYPER_MIR_STAT_SCALE; // 17,000
const BASE_HERO_DEF = 8 * HYPER_MIR_STAT_SCALE; // 6,800
const ARMOR_MITIGATION_CONSTANT = 260 * HYPER_MIR_STAT_SCALE; // 221,000

const BASE_HERO_CRIT_RATE = 0.08;
const BASE_HERO_CRIT_DAMAGE = 1.65;
const BASE_HERO_ATTACK_SPEED = 1.85;
const BASE_HERO_ATTACK_RANGE = 112;
const BASE_HERO_MOVE_SPEED = 270;

/** Lossless slot enhancement bonus: +8% flat base scaling per +1 level */
export const ENHANCEMENT_PCT_PER_LEVEL = 0.08;

export function createEmptyLoadout(): EquipmentLoadout {
  return {
    weapon: null,
    offhand: null,
    helmet: null,
    armor: null,
    boots: null,
    wings: null,
    ring: null,
    necklace: null,
  };
}

export function createDefaultEnhancements(): SlotEnhancements {
  return {
    weapon: 0,
    offhand: 0,
    helmet: 0,
    armor: 0,
    boots: 0,
    wings: 0,
    ring: 0,
    necklace: 0,
  };
}

/**
 * Deterministic Hyper-Mir gear power heuristic (`万/百万` scale) used for green ▲ / red ▼
 * comparison badges and one-click "一键穿戴最强" sorting.
 */
export function computePowerScore(item: ItemInstance): number {
  const rarityMult = RARITY_CONFIG[item.rarity].statMultiplier;
  const s = HYPER_MIR_STAT_SCALE;
  let score =
    item.baseAttack * 4.4 +
    item.baseDefense * 2.2 +
    item.baseHp * 0.48 +
    item.itemLevel * 4.5 * s * rarityMult;

  if (item.slot === 'weapon') {
    const speedFactor = (item.attackSpeed ?? 1.8) / 1.8;
    score *= 0.78 + 0.28 * speedFactor;
  }

  for (let i = 0; i < item.affixes.length; i++) {
    const af = item.affixes[i];
    if (af.kind === 'trigger') {
      score += (52 + item.itemLevel * 3.8) * s * rarityMult;
    } else if (af.statKey) {
      score += evaluateStatAffixWeight(af.statKey, af.value, item.itemLevel);
    }
  }

  if (item.setId) {
    score += (140 + item.itemLevel * 8) * s;
  }

  return Math.max(1, Math.round(score * ITEM_POWER_SCORE_CALIBRATION));
}

function evaluateStatAffixWeight(
  key: StatAffixKey,
  value: number,
  itemLevel: number,
): number {
  const lvlScale = 1 + itemLevel * 0.05;
  const s = HYPER_MIR_STAT_SCALE;
  switch (key) {
    case 'atkFlat':
      return value * 4.2;
    case 'atkPct':
      return value * 360 * s * lvlScale;
    case 'maxHp':
      return value * 0.52;
    case 'armor':
      return value * 2.4;
    case 'critRate':
      return value * 420 * s * lvlScale;
    case 'critDmg':
      return value * 170 * s * lvlScale;
    case 'attackSpeed':
      return value * 340 * s * lvlScale;
    case 'moveSpeed':
      return value * 165 * s * lvlScale;
    case 'lifesteal':
      return value * 460 * s * lvlScale;
    case 'killHeal':
      return value * 1.4;
    case 'goldFind':
      return value * 95 * s * lvlScale;
    case 'magicFind':
      return value * 180 * s * lvlScale;
    case 'cdr':
      return value * 260 * s * lvlScale;
    case 'damageReduction':
      return value * 380 * s * lvlScale;
  }
}

export function getSlotFlatEnhancementBonus(
  slot: EquipSlot,
  level: number,
): { atk: number; def: number; hp: number } {
  if (level <= 0) {
    return { atk: 0, def: 0, hp: 0 };
  }
  const s = HYPER_MIR_STAT_SCALE;
  switch (slot) {
    case 'weapon':
      return { atk: level * 5 * s, def: 0, hp: 0 };
    case 'offhand':
      return { atk: level * 2 * s, def: level * 3 * s, hp: level * 18 * s };
    case 'helmet':
    case 'armor':
      return { atk: 0, def: Math.round(level * 3.5 * s), hp: level * 26 * s };
    case 'boots':
    case 'wings':
      return {
        atk: Math.round(level * 1.5 * s),
        def: Math.round(level * 2.2 * s),
        hp: level * 16 * s,
      };
    case 'ring':
    case 'necklace':
      return { atk: level * 3 * s, def: level * 1 * s, hp: level * 12 * s };
  }
}

function mergeAffixEffect(
  map: Partial<Record<AffixEffectId, number>>,
  id: AffixEffectId,
  potency: number,
): void {
  const prev = map[id] ?? 0;
  map[id] = prev > 0 ? Math.max(prev, potency) + Math.min(prev, potency) * 0.35 : potency;
}

export interface DragonStatBonuses {
  magicFind: number;
  damageAura: number;
}

/**
 * Fully aggregates hero combat stats from equipped gear, lossless slot enhancements,
 * all 6 Ten-Color Ciying Ultimate Set progressive tier bonuses, and 4-stage Divine Beast auras.
 */
export function calculatePlayerStats(
  loadout: EquipmentLoadout,
  enhancements: SlotEnhancements,
  currentHp?: number,
  dragonBonuses?: DragonStatBonuses,
): PlayerStats {
  let flatAtk = BASE_HERO_ATK;
  let atkPct = 0;
  let flatDef = BASE_HERO_DEF;
  let flatHp = BASE_HERO_HP;
  let hpPct = 0;
  let critRate = BASE_HERO_CRIT_RATE;
  let critDamage = BASE_HERO_CRIT_DAMAGE;
  let attackSpeedPct = 0;
  let moveSpeedPct = 0;
  let rangePct = 0;
  let lifesteal = 0;
  let killHeal = 0;
  let goldFind = 0;
  let magicFind = dragonBonuses?.magicFind ?? 0;
  let cdr = 0;
  let damageReduction = 0;

  const activeAffixEffects: Partial<Record<AffixEffectId, number>> = {};
  const setCounts: Partial<Record<DarkGoldSetId, number>> = {};

  for (let i = 0; i < EQUIP_SLOTS.length; i++) {
    const slot = EQUIP_SLOTS[i];
    const item = loadout[slot];
    const enhLevel = Math.max(0, enhancements[slot] ?? 0);
    const enhMult = 1 + enhLevel * ENHANCEMENT_PCT_PER_LEVEL;
    const flatEnh = getSlotFlatEnhancementBonus(slot, enhLevel);

    flatAtk += flatEnh.atk;
    flatDef += flatEnh.def;
    flatHp += flatEnh.hp;

    if (!item) {
      continue;
    }

    flatAtk += item.baseAttack * enhMult;
    flatDef += item.baseDefense * enhMult;
    flatHp += item.baseHp * enhMult;

    if (item.setId) {
      setCounts[item.setId] = (setCounts[item.setId] ?? 0) + 1;
    }

    for (let j = 0; j < item.affixes.length; j++) {
      const af = item.affixes[j];
      if (af.kind === 'stat' && af.statKey) {
        switch (af.statKey) {
          case 'atkFlat':
            flatAtk += af.value;
            break;
          case 'atkPct':
            atkPct += af.value;
            break;
          case 'maxHp':
            flatHp += af.value;
            break;
          case 'armor':
            flatDef += af.value;
            break;
          case 'critRate':
            critRate += af.value;
            break;
          case 'critDmg':
            critDamage += af.value;
            break;
          case 'attackSpeed':
            attackSpeedPct += af.value;
            break;
          case 'moveSpeed':
            moveSpeedPct += af.value;
            break;
          case 'lifesteal':
            lifesteal += af.value;
            break;
          case 'killHeal':
            killHeal += af.value;
            break;
          case 'goldFind':
            goldFind += af.value;
            break;
          case 'magicFind':
            magicFind += af.value;
            break;
          case 'cdr':
            cdr += af.value;
            break;
          case 'damageReduction':
            damageReduction += af.value;
            break;
        }
      } else if (af.kind === 'trigger' && af.effectId) {
        const potency = af.magnitude ?? af.value ?? 1;
        mergeAffixEffect(activeAffixEffects, af.effectId, potency);
        if (af.effectId === 'lifesteal') {
          lifesteal += af.value > 0 ? af.value : 0.08;
        } else if (af.effectId === 'greed_hand') {
          magicFind += 0.2;
          goldFind += 0.35;
        }
      }
    }
  }

  // Evaluate all 6 Ten-Color Ciying Ultimate Set progressive bonuses
  const activeSets: ActiveSetBonus[] = [];
  let setDamageMultiplier = 1.0;

  const setIds = Object.keys(setCounts) as DarkGoldSetId[];
  for (let i = 0; i < setIds.length; i++) {
    const setId = setIds[i];
    const count = setCounts[setId] ?? 0;
    if (count <= 0) continue;

    const def = DARKGOLD_SET_DEFINITIONS[setId];
    const clampedCount = Math.min(count, def.maxPieces);
    const activeTiers: number[] = [];

    for (let t = 0; t < def.tiers.length; t++) {
      const tier = def.tiers[t];
      if (clampedCount < tier.pieces) continue;
      activeTiers.push(tier.pieces);

      const b = tier.bonuses;
      if (b.atkPct) atkPct += b.atkPct;
      if (b.hpPct) hpPct += b.hpPct;
      if (b.critRate) critRate += b.critRate;
      if (b.critDamage) critDamage += b.critDamage;
      if (b.attackSpeed) attackSpeedPct += b.attackSpeed;
      if (b.moveSpeed) moveSpeedPct += b.moveSpeed;
      if (b.rangePct) rangePct += b.rangePct;
      if (b.damageReduction) damageReduction += b.damageReduction;
      if (b.lifesteal) lifesteal += b.lifesteal;
      if (b.goldFind) goldFind += b.goldFind;
      if (b.magicFind) magicFind += b.magicFind;
      if (b.grantAffix) {
        mergeAffixEffect(activeAffixEffects, b.grantAffix.id, b.grantAffix.potency);
      }
    }

    activeSets.push({
      setId,
      name: def.name,
      equippedCount: clampedCount,
      maxPieces: def.maxPieces,
      activeTiers,
      awakeningUnlocked: clampedCount >= def.awakeningThreshold,
      ultimateUnlocked: clampedCount >= def.maxPieces,
    });

    const tierMult = SET_PIECE_DAMAGE_MULTIPLIER[clampedCount] ?? 1.0;
    setDamageMultiplier *= tierMult;
  }

  activeSets.sort((a, b) => b.equippedCount - a.equippedCount);

  // Weapon base attack speed & range
  const weapon = loadout.weapon;
  const archetypeMeta = weapon?.weaponArchetype
    ? WEAPON_ARCHETYPE_META[weapon.weaponArchetype]
    : null;
  const baseAtkSpeed =
    weapon?.attackSpeed ?? archetypeMeta?.baseAttackSpeed ?? BASE_HERO_ATTACK_SPEED;
  const baseRange =
    weapon?.attackRange ?? archetypeMeta?.baseRange ?? BASE_HERO_ATTACK_RANGE;

  const finalMaxHp = Math.max(1000, Math.round(flatHp * (1 + hpPct)));
  const finalDef = Math.max(0, Math.round(flatDef));
  const armorMitigation = finalDef / (finalDef + ARMOR_MITIGATION_CONSTANT);
  const finalDamageReduction = clamp(
    1 - (1 - armorMitigation) * (1 - clamp(damageReduction, 0, 0.65)),
    0,
    0.75,
  );
  const finalCritRate = clamp(critRate, 0, 0.95);
  const finalCritDamage = Math.max(1.25, critDamage);
  const finalAttackSpeed = clamp(baseAtkSpeed * (1 + attackSpeedPct), 0.5, 6.2);
  const finalAttackRange = Math.round(baseRange * (1 + rangePct));
  const finalMoveSpeed = Math.round(
    clamp(BASE_HERO_MOVE_SPEED * (1 + moveSpeedPct), 170, 520),
  );
  const finalLifesteal = clamp(lifesteal, 0, 0.42);
  const finalCdr = clamp(cdr, 0, 0.5);
  const dragonAuraMult = 1 + (dragonBonuses?.damageAura ?? 0);

  const avgHitDamage =
    flatAtk *
    (1 + atkPct) *
    setDamageMultiplier *
    dragonAuraMult *
    (1 + finalCritRate * (finalCritDamage - 1));
  const effectiveDps = Math.max(1, Math.round(avgHitDamage * finalAttackSpeed));

  const resolvedHp =
    currentHp !== undefined ? clamp(currentHp, 0, finalMaxHp) : finalMaxHp;

  return {
    maxHp: finalMaxHp,
    hp: resolvedHp,
    attack: Math.round(flatAtk),
    attackPct: Number(atkPct.toFixed(3)),
    setDamageMultiplier: Number(setDamageMultiplier.toFixed(3)),
    effectiveDps,
    defense: finalDef,
    damageReduction: Number(finalDamageReduction.toFixed(3)),
    critRate: Number(finalCritRate.toFixed(3)),
    critDamage: Number(finalCritDamage.toFixed(3)),
    attackSpeed: Number(finalAttackSpeed.toFixed(2)),
    attackRange: finalAttackRange,
    moveSpeed: finalMoveSpeed,
    lifesteal: Number(finalLifesteal.toFixed(3)),
    killHeal: Math.round(killHeal),
    goldFind: Number(goldFind.toFixed(3)),
    magicFind: Number(magicFind.toFixed(3)),
    cdr: Number(finalCdr.toFixed(3)),
    activeAffixEffects,
    activeSets,
  };
}
