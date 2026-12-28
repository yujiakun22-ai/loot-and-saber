import {
  DARKGOLD_SET_META,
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

/** Base naked hero stats before gear and slot enhancements */
const BASE_HERO_HP = 340;
const BASE_HERO_ATK = 20;
const BASE_HERO_DEF = 8;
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
 * Deterministic gear power heuristic used for green ▲ / red ▼ comparison arrows
 * and one-click "Equip Best" sorting.
 */
export function computePowerScore(item: ItemInstance): number {
  const rarityMult = RARITY_CONFIG[item.rarity].statMultiplier;
  let score =
    item.baseAttack * 4.4 +
    item.baseDefense * 2.2 +
    item.baseHp * 0.48 +
    item.itemLevel * 4.5 * rarityMult;

  if (item.slot === 'weapon') {
    const speedFactor = (item.attackSpeed ?? 1.8) / 1.8;
    score *= 0.78 + 0.28 * speedFactor;
  }

  for (let i = 0; i < item.affixes.length; i++) {
    const af = item.affixes[i];
    if (af.kind === 'trigger') {
      score += (52 + item.itemLevel * 3.8) * rarityMult;
    } else if (af.statKey) {
      score += evaluateStatAffixWeight(af.statKey, af.value, item.itemLevel);
    }
  }

  if (item.setId) {
    score += 140 + item.itemLevel * 8;
  }

  return Math.max(1, Math.round(score));
}

function evaluateStatAffixWeight(
  key: StatAffixKey,
  value: number,
  itemLevel: number,
): number {
  const lvlScale = 1 + itemLevel * 0.05;
  switch (key) {
    case 'atkFlat':
      return value * 4.2;
    case 'atkPct':
      return value * 360 * lvlScale;
    case 'maxHp':
      return value * 0.52;
    case 'armor':
      return value * 2.4;
    case 'critRate':
      return value * 420 * lvlScale;
    case 'critDmg':
      return value * 170 * lvlScale;
    case 'attackSpeed':
      return value * 340 * lvlScale;
    case 'moveSpeed':
      return value * 165 * lvlScale;
    case 'lifesteal':
      return value * 460 * lvlScale;
    case 'killHeal':
      return value * 1.4;
    case 'goldFind':
      return value * 95 * lvlScale;
    case 'magicFind':
      return value * 180 * lvlScale;
    case 'cdr':
      return value * 260 * lvlScale;
    case 'damageReduction':
      return value * 380 * lvlScale;
  }
}

function getSlotFlatEnhancementBonus(
  slot: EquipSlot,
  level: number,
): { atk: number; def: number; hp: number } {
  if (level <= 0) {
    return { atk: 0, def: 0, hp: 0 };
  }
  switch (slot) {
    case 'weapon':
      return { atk: level * 4, def: 0, hp: 0 };
    case 'offhand':
      return { atk: level * 1.5, def: level * 2.5, hp: level * 14 };
    case 'helmet':
    case 'armor':
      return { atk: 0, def: level * 3, hp: level * 22 };
    case 'boots':
    case 'wings':
      return { atk: level * 1, def: level * 2, hp: level * 14 };
    case 'ring':
    case 'necklace':
      return { atk: level * 2.5, def: level * 0.8, hp: level * 10 };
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
 * Dark Gold set tier progressions, and companion dragon auras.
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

  // Evaluate Dark Gold Epic Set progressive bonuses (DESIGN.md Section 6)
  const activeSets: ActiveSetBonus[] = [];
  let setDamageMultiplier = 1.0;

  const setIds = Object.keys(setCounts) as DarkGoldSetId[];
  for (let i = 0; i < setIds.length; i++) {
    const setId = setIds[i];
    const count = setCounts[setId] ?? 0;
    if (count <= 0) continue;

    const meta = DARKGOLD_SET_META[setId];
    const clampedCount = Math.min(count, meta.maxPieces);
    const activeTiers: number[] = [];
    for (let t = 2; t <= clampedCount; t++) {
      activeTiers.push(t);
    }

    const awakeningThreshold = meta.maxPieces === 3 ? 3 : 4;
    activeSets.push({
      setId,
      name: meta.name,
      equippedCount: clampedCount,
      maxPieces: meta.maxPieces,
      activeTiers,
      awakeningUnlocked: clampedCount >= awakeningThreshold,
      ultimateUnlocked: clampedCount >= meta.maxPieces,
    });

    const tierMult = SET_PIECE_DAMAGE_MULTIPLIER[clampedCount] ?? 1.0;
    setDamageMultiplier *= tierMult;

    // Apply concrete crossover set progression bonuses
    switch (setId) {
      case 'dragon_sovereign':
        if (clampedCount >= 2) atkPct += 0.35;
        if (clampedCount >= 4) {
          atkPct += 0.45;
          damageReduction += 0.25;
        }
        if (clampedCount >= 5) critRate += 0.25;
        if (clampedCount >= 6) {
          atkPct += 1.0;
          hpPct += 0.5;
        }
        break;
      case 'astral_saber':
        if (clampedCount >= 2) {
          attackSpeedPct += 0.35;
          rangePct += 0.3;
        }
        if (clampedCount >= 3) {
          moveSpeedPct += 0.18;
          mergeAffixEffect(activeAffixEffects, 'sword_wave', 1.4);
        }
        if (clampedCount >= 4) critDamage += 0.8;
        if (clampedCount >= 5) {
          mergeAffixEffect(activeAffixEffects, 'orbit_swords', 4);
        }
        if (clampedCount >= 6) {
          atkPct += 0.45;
          critRate += 0.2;
        }
        break;
      case 'celestial_lotus':
        if (clampedCount >= 2) {
          moveSpeedPct += 0.25;
          attackSpeedPct += 0.2;
        }
        if (clampedCount >= 4) critRate += 0.25;
        if (clampedCount >= 5) {
          mergeAffixEffect(activeAffixEffects, 'sword_wave', 1.5);
        }
        if (clampedCount >= 6) {
          atkPct += 0.55;
          critDamage += 0.6;
        }
        break;
      case 'asgard_thunder':
        if (clampedCount >= 2) {
          mergeAffixEffect(activeAffixEffects, 'chain_lightning', 1.5);
        }
        if (clampedCount >= 3) {
          moveSpeedPct += 0.3;
          attackSpeedPct += 0.25;
        }
        if (clampedCount >= 4) {
          atkPct += 0.45;
        }
        break;
      case 'abyss_reaper':
        if (clampedCount >= 2) {
          lifesteal += 0.1;
          moveSpeedPct += 0.15;
        }
        if (clampedCount >= 3) {
          mergeAffixEffect(activeAffixEffects, 'afterimage', 1.4);
          critRate += 0.2;
        }
        if (clampedCount >= 4) {
          atkPct += 0.4;
          critDamage += 0.5;
        }
        break;
      case 'greed_dragon':
        if (clampedCount >= 2) {
          goldFind += 1.0;
          magicFind += 0.4;
        }
        if (clampedCount >= 3) {
          magicFind += 0.35;
          mergeAffixEffect(activeAffixEffects, 'greed_hand', 2);
        }
        break;
    }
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

  const finalMaxHp = Math.max(100, Math.round(flatHp * (1 + hpPct)));
  const finalDef = Math.max(0, Math.round(flatDef));
  const armorMitigation = finalDef / (finalDef + 260);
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
  const finalLifesteal = clamp(lifesteal, 0, 0.38);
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
