import type {
  DarkGoldSetId,
  EquipSlot,
  ItemAffix,
  ItemVisualSpec,
  RarityTier,
  WeaponArchetype,
} from '../../types';

export interface ItemTemplate {
  id: string;
  name: string;
  slot: EquipSlot;
  minRarity: RarityTier;
  maxRarity: RarityTier;
  weaponArchetype?: WeaponArchetype;
  setId?: DarkGoldSetId;
  /** Relative scaling multipliers around slot baseline */
  atkScale: number;
  defScale: number;
  hpScale: number;
  attackSpeedMult?: number;
  attackRangeBonus?: number;
  visual: ItemVisualSpec;
  /** Optional guaranteed signature trigger affix for special/set templates */
  signatureTrigger?: {
    effectId: NonNullable<ItemAffix['effectId']>;
    label: string;
    description: string;
    value: number;
    procChance?: number;
    cooldownSec?: number;
    magnitude?: number;
  };
}

/**
 * Ten-Color Ciying 2.0 Season 3 Weapon Catalog across all 7 classless WeaponArchetypes.
 * Preserves 100% of legacy template IDs for seamless SaveData compatibility.
 */
export const WEAPON_ITEM_TEMPLATES: readonly ItemTemplate[] = [
  /* ==========================================================================
   * WEAPONS — SABER (刺影战刀 / 裁决)
   * ========================================================================== */
  {
    id: 'wpn_iron_shortsword',
    name: '怒血皓月战刀',
    slot: 'weapon',
    minRarity: 'white',
    maxRarity: 'blue',
    weaponArchetype: 'saber',
    atkScale: 1.0,
    defScale: 0,
    hpScale: 0,
    visual: {
      modelId: 'sword_iron',
      motif: 'iron',
      ciyingTierName: '怒血皓月',
      primaryColor: 0xcbd5e1,
      secondaryColor: 0x64748b,
      glowColor: 0x94a3b8,
      glowIntensity: 0,
      trailColor: 0xe2e8f0,
      trailWidth: 18,
      bladeLength: 1.05,
      particleType: 'none',
    },
  },
  {
    id: 'wpn_rune_saber',
    name: '绿毒刺影战刃',
    slot: 'weapon',
    minRarity: 'green',
    maxRarity: 'purple',
    weaponArchetype: 'saber',
    atkScale: 1.08,
    defScale: 0,
    hpScale: 0,
    visual: {
      modelId: 'sword_rune',
      motif: 'iron',
      ciyingTierName: '绿毒刺影',
      primaryColor: 0x22c55e,
      secondaryColor: 0x14532d,
      glowColor: 0x22c55e,
      glowIntensity: 0.48,
      trailColor: 0x22c55e,
      trailWidth: 26,
      bladeLength: 1.15,
      particleType: 'sparks',
    },
  },
  {
    id: 'wpn_plasma_saber_cyan',
    name: '寒冰刺影神剑',
    slot: 'weapon',
    minRarity: 'purple',
    maxRarity: 'red',
    weaponArchetype: 'saber',
    atkScale: 1.16,
    defScale: 0,
    hpScale: 0,
    attackSpeedMult: 1.08,
    attackRangeBonus: 14,
    visual: {
      modelId: 'saber_plasma',
      motif: 'cyber',
      ciyingTierName: '寒冰刺影',
      primaryColor: 0x00e5ff,
      secondaryColor: 0x0f172a,
      glowColor: 0x00e5ff,
      glowIntensity: 1.12,
      trailColor: 0x00e5ff,
      trailWidth: 38,
      bladeLength: 1.34,
      particleType: 'frost',
    },
  },
  {
    id: 'wpn_crimson_lightsaber',
    name: '耀阳至尊圣裁',
    slot: 'weapon',
    minRarity: 'orange',
    maxRarity: 'red',
    weaponArchetype: 'saber',
    atkScale: 1.24,
    defScale: 0,
    hpScale: 0,
    attackSpeedMult: 1.12,
    attackRangeBonus: 18,
    visual: {
      modelId: 'saber_crimson',
      motif: 'dragon',
      ciyingTierName: '耀阳至尊',
      primaryColor: 0xff2e63,
      secondaryColor: 0x450a0a,
      glowColor: 0xff2e63,
      glowIntensity: 1.3,
      trailColor: 0xff2e63,
      trailWidth: 44,
      bladeLength: 1.4,
      particleType: 'flame',
    },
  },

  /* ==========================================================================
   * WEAPONS — DOUBLESABER (耀阳双斩旋刃)
   * ========================================================================== */
  {
    id: 'wpn_twin_poleblade',
    name: '紫霞刺影双斩',
    slot: 'weapon',
    minRarity: 'blue',
    maxRarity: 'purple',
    weaponArchetype: 'doublesaber',
    atkScale: 0.96,
    defScale: 0,
    hpScale: 0,
    visual: {
      modelId: 'doublesaber_energy',
      motif: 'cyber',
      ciyingTierName: '紫霞刺影',
      primaryColor: 0xc084fc,
      secondaryColor: 0x3b0764,
      glowColor: 0xc084fc,
      glowIntensity: 0.72,
      trailColor: 0xc084fc,
      trailWidth: 34,
      bladeLength: 1.24,
      particleType: 'plasma_sparks',
    },
  },
  {
    id: 'wpn_neon_doublesaber',
    name: '耀阳至尊双旋刃',
    slot: 'weapon',
    minRarity: 'orange',
    maxRarity: 'red',
    weaponArchetype: 'doublesaber',
    atkScale: 1.14,
    defScale: 0,
    hpScale: 0,
    attackSpeedMult: 1.1,
    attackRangeBonus: 18,
    visual: {
      modelId: 'doublesaber_neon',
      motif: 'cyber',
      ciyingTierName: '耀阳至尊',
      primaryColor: 0xff2e63,
      secondaryColor: 0xffb800,
      glowColor: 0xff2e63,
      glowIntensity: 1.34,
      trailColor: 0xff2e93,
      trailWidth: 46,
      bladeLength: 1.46,
      particleType: 'plasma_sparks',
    },
  },

  /* ==========================================================================
   * WEAPONS — GREATSWORD (开天屠龙巨刃)
   * ========================================================================== */
  {
    id: 'wpn_iron_greatsword',
    name: '冥王刺影巨刃',
    slot: 'weapon',
    minRarity: 'white',
    maxRarity: 'blue',
    weaponArchetype: 'greatsword',
    atkScale: 1.32,
    defScale: 0,
    hpScale: 0,
    visual: {
      modelId: 'greatsword_iron',
      motif: 'iron',
      ciyingTierName: '冥王刺影',
      primaryColor: 0x94a3b8,
      secondaryColor: 0x334155,
      glowColor: 0x00e5ff,
      glowIntensity: 0.22,
      trailColor: 0xcbd5e1,
      trailWidth: 28,
      bladeLength: 1.28,
      particleType: 'none',
    },
  },
  {
    id: 'wpn_frost_greatsword',
    name: '寒冰刺影屠龙',
    slot: 'weapon',
    minRarity: 'blue',
    maxRarity: 'orange',
    weaponArchetype: 'greatsword',
    atkScale: 1.42,
    defScale: 0,
    hpScale: 0,
    attackRangeBonus: 14,
    visual: {
      modelId: 'greatsword_frost',
      motif: 'dragon',
      ciyingTierName: '寒冰刺影',
      primaryColor: 0x00e5ff,
      secondaryColor: 0x0f172a,
      glowColor: 0x7dd3fc,
      glowIntensity: 0.78,
      trailColor: 0x00e5ff,
      trailWidth: 40,
      bladeLength: 1.42,
      particleType: 'frost',
    },
  },
  {
    id: 'wpn_lava_dragonblade',
    name: '黄金耀阳开天刃',
    slot: 'weapon',
    minRarity: 'purple',
    maxRarity: 'red',
    weaponArchetype: 'greatsword',
    atkScale: 1.56,
    defScale: 0,
    hpScale: 0,
    attackRangeBonus: 22,
    visual: {
      modelId: 'greatsword_dragon',
      motif: 'dragon',
      ciyingTierName: '黄金耀阳',
      primaryColor: 0xffb800,
      secondaryColor: 0x450a0a,
      glowColor: 0xff2e63,
      glowIntensity: 1.28,
      trailColor: 0xffb800,
      trailWidth: 48,
      bladeLength: 1.55,
      particleType: 'flame',
    },
  },

  /* ==========================================================================
   * WEAPONS — HAMMER (紫霞狂雷神锤)
   * ========================================================================== */
  {
    id: 'wpn_iron_warhammer',
    name: '妖月刺影战斧',
    slot: 'weapon',
    minRarity: 'white',
    maxRarity: 'blue',
    weaponArchetype: 'hammer',
    atkScale: 1.28,
    defScale: 0,
    hpScale: 0,
    visual: {
      modelId: 'hammer_iron',
      motif: 'iron',
      ciyingTierName: '妖月刺影',
      primaryColor: 0x94a3b8,
      secondaryColor: 0x57534e,
      glowColor: 0xfbbf24,
      glowIntensity: 0.16,
      trailColor: 0xe2e8f0,
      trailWidth: 28,
      bladeLength: 1.18,
      particleType: 'none',
    },
  },
  {
    id: 'wpn_storm_hammer',
    name: '紫霞狂雷裂天锤',
    slot: 'weapon',
    minRarity: 'purple',
    maxRarity: 'red',
    weaponArchetype: 'hammer',
    atkScale: 1.46,
    defScale: 0,
    hpScale: 0,
    visual: {
      modelId: 'hammer_thunder',
      motif: 'thunder',
      ciyingTierName: '紫霞刺影',
      primaryColor: 0xc084fc,
      secondaryColor: 0xfacc15,
      glowColor: 0xc084fc,
      glowIntensity: 1.16,
      trailColor: 0xc084fc,
      trailWidth: 42,
      bladeLength: 1.35,
      particleType: 'lightning',
    },
  },

  /* ==========================================================================
   * WEAPONS — STAFF (紫霞嗜魂神杖)
   * ========================================================================== */
  {
    id: 'wpn_apprentice_staff',
    name: '妖月刺影魔杖',
    slot: 'weapon',
    minRarity: 'white',
    maxRarity: 'blue',
    weaponArchetype: 'staff',
    atkScale: 1.05,
    defScale: 0,
    hpScale: 0,
    visual: {
      modelId: 'staff_wood',
      motif: 'iron',
      ciyingTierName: '妖月刺影',
      primaryColor: 0xa16207,
      secondaryColor: 0x00e5ff,
      glowColor: 0x00e5ff,
      glowIntensity: 0.28,
      trailColor: 0x00e5ff,
      trailWidth: 22,
      bladeLength: 1.18,
      particleType: 'sparks',
    },
  },
  {
    id: 'wpn_flame_dragon_staff',
    name: '耀阳至尊嗜魂杖',
    slot: 'weapon',
    minRarity: 'purple',
    maxRarity: 'red',
    weaponArchetype: 'staff',
    atkScale: 1.24,
    defScale: 0,
    hpScale: 0,
    attackRangeBonus: 30,
    visual: {
      modelId: 'staff_flame',
      motif: 'dragon',
      ciyingTierName: '耀阳至尊',
      primaryColor: 0xff2e63,
      secondaryColor: 0xfbbf24,
      glowColor: 0xff2e63,
      glowIntensity: 1.14,
      trailColor: 0xfb923c,
      trailWidth: 32,
      bladeLength: 1.32,
      particleType: 'flame',
    },
  },
  {
    id: 'wpn_void_star_staff',
    name: '紫霞镇天神杖',
    slot: 'weapon',
    minRarity: 'orange',
    maxRarity: 'red',
    weaponArchetype: 'staff',
    atkScale: 1.32,
    defScale: 0,
    hpScale: 0,
    attackRangeBonus: 45,
    visual: {
      modelId: 'staff_void',
      motif: 'abyss',
      ciyingTierName: '紫霞刺影',
      primaryColor: 0xc084fc,
      secondaryColor: 0x312e81,
      glowColor: 0xd946ef,
      glowIntensity: 1.28,
      trailColor: 0xc084fc,
      trailWidth: 36,
      bladeLength: 1.38,
      particleType: 'shadow_wisp',
    },
  },

  /* ==========================================================================
   * WEAPONS — FLYINGSWORD (残月無雙飞剑)
   * ========================================================================== */
  {
    id: 'wpn_jade_flyingsword',
    name: '残月無雙玄天剑',
    slot: 'weapon',
    minRarity: 'blue',
    maxRarity: 'red',
    weaponArchetype: 'flyingsword',
    atkScale: 1.12,
    defScale: 0,
    hpScale: 0,
    attackRangeBonus: 24,
    visual: {
      modelId: 'flyingsword_lotus',
      motif: 'lotus',
      ciyingTierName: '残月無雙',
      primaryColor: 0x00e5ff,
      secondaryColor: 0xfb923c,
      glowColor: 0x00e5ff,
      glowIntensity: 1.0,
      trailColor: 0x00e5ff,
      trailWidth: 30,
      bladeLength: 1.3,
      particleType: 'lotus_petals',
    },
  },

  /* ==========================================================================
   * WEAPONS — BOW (刺影破日神弓)
   * ========================================================================== */
  {
    id: 'wpn_dragonbone_bow',
    name: '浴血刺影追风弓',
    slot: 'weapon',
    minRarity: 'green',
    maxRarity: 'orange',
    weaponArchetype: 'bow',
    atkScale: 1.06,
    defScale: 0,
    hpScale: 0,
    visual: {
      modelId: 'bow_dragon',
      motif: 'dragon',
      ciyingTierName: '浴血刺影',
      primaryColor: 0xff2e63,
      secondaryColor: 0x78350f,
      glowColor: 0xfb923c,
      glowIntensity: 0.76,
      trailColor: 0xfde047,
      trailWidth: 24,
      bladeLength: 1.22,
      particleType: 'sparks',
    },
  },
  {
    id: 'wpn_star_pulse_bow',
    name: '黄金耀阳破日弓',
    slot: 'weapon',
    minRarity: 'orange',
    maxRarity: 'red',
    weaponArchetype: 'bow',
    atkScale: 1.2,
    defScale: 0,
    hpScale: 0,
    attackSpeedMult: 1.12,
    visual: {
      modelId: 'bow_pulse',
      motif: 'cyber',
      ciyingTierName: '黄金耀阳',
      primaryColor: 0xffd700,
      secondaryColor: 0x1e293b,
      glowColor: 0xffb800,
      glowIntensity: 1.24,
      trailColor: 0xffd700,
      trailWidth: 28,
      bladeLength: 1.28,
      particleType: 'gold_glint',
    },
  },
];
