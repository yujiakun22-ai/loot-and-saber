import type {
  AccessorySlot,
  DarkGoldSetId,
  DifficultyId,
  DragonStage,
  DungeonChapterId,
  EquipSlot,
  RarityTier,
  VisibleSlot,
  WeaponArchetype,
} from '../types';

/** Ordered list of all 7 item rarity tiers from lowest (T1) to highest (T7) */
export const RARITY_ORDER: readonly RarityTier[] = [
  'white',
  'green',
  'blue',
  'purple',
  'orange',
  'red',
  'darkgold',
] as const;

export const RARITY_RANK: Readonly<Record<RarityTier, number>> = {
  white: 0,
  green: 1,
  blue: 2,
  purple: 3,
  orange: 4,
  red: 5,
  darkgold: 6,
};

export interface RarityConfigEntry {
  tier: RarityTier;
  tierCode: string;
  label: string;
  colorHex: string;
  colorInt: number;
  edgeColorHex?: string;
  edgeColorInt?: number;
  /** Base attribute multiplier (DESIGN.md Section 5.1) */
  statMultiplier: number;
  /** Number of standard stat affixes rolled */
  statAffixCount: number;
  /** Number of visual trigger mechanism affixes rolled */
  triggerAffixCount: number;
  /** Vertical loot light beam height in world px (0 = no beam) */
  beamHeight: number;
  /** Loot light beam width in world px */
  beamWidth: number;
  /** Loot light beam base alpha */
  beamAlpha: number;
  /** Whether dropping this tier triggers screen-edge flash + epic chime + banner */
  epicDropCeremony: boolean;
  /** Base glow intensity multiplier on Paper Doll */
  paperDollGlow: number;
  /** Base drop weight before chapter/difficulty modifiers */
  baseDropWeight: number;
}

/** 7-tier Ten-Color Ciying 2.0 Season 3 rarity table (sf05 HERO engine authentic ladder) */
export const RARITY_CONFIG: Readonly<Record<RarityTier, RarityConfigEntry>> = {
  white: {
    tier: 'white',
    tierCode: 'T1',
    label: '怒血皓月',
    colorHex: '#E2E8F0',
    colorInt: 0xe2e8f0,
    statMultiplier: 1.0,
    statAffixCount: 0,
    triggerAffixCount: 0,
    beamHeight: 0,
    beamWidth: 0,
    beamAlpha: 0,
    epicDropCeremony: false,
    paperDollGlow: 0,
    baseDropWeight: 42,
  },
  green: {
    tier: 'green',
    tierCode: 'T2',
    label: '绿毒刺影',
    colorHex: '#22C55E',
    colorInt: 0x22c55e,
    statMultiplier: 1.25,
    statAffixCount: 1,
    triggerAffixCount: 0,
    beamHeight: 95,
    beamWidth: 16,
    beamAlpha: 0.45,
    epicDropCeremony: false,
    paperDollGlow: 0.18,
    baseDropWeight: 28,
  },
  blue: {
    tier: 'blue',
    tierCode: 'T3',
    label: '寒冰刺影',
    colorHex: '#00E5FF',
    colorInt: 0x00e5ff,
    statMultiplier: 1.55,
    statAffixCount: 2,
    triggerAffixCount: 0,
    beamHeight: 170,
    beamWidth: 22,
    beamAlpha: 0.62,
    epicDropCeremony: false,
    paperDollGlow: 0.36,
    baseDropWeight: 16,
  },
  purple: {
    tier: 'purple',
    tierCode: 'T4',
    label: '紫霞刺影',
    colorHex: '#C084FC',
    colorInt: 0xc084fc,
    statMultiplier: 2.0,
    statAffixCount: 3,
    triggerAffixCount: 1,
    beamHeight: 260,
    beamWidth: 28,
    beamAlpha: 0.76,
    epicDropCeremony: false,
    paperDollGlow: 0.6,
    baseDropWeight: 8.5,
  },
  orange: {
    tier: 'orange',
    tierCode: 'T5',
    label: '残月無雙',
    colorHex: '#FB923C',
    colorInt: 0xfb923c,
    statMultiplier: 2.6,
    statAffixCount: 4,
    triggerAffixCount: 1,
    beamHeight: 370,
    beamWidth: 34,
    beamAlpha: 0.88,
    epicDropCeremony: false,
    paperDollGlow: 0.9,
    baseDropWeight: 3.8,
  },
  red: {
    tier: 'red',
    tierCode: 'T6',
    label: '耀阳至尊',
    colorHex: '#FF2E63',
    colorInt: 0xff2e63,
    statMultiplier: 3.4,
    statAffixCount: 5,
    triggerAffixCount: 2,
    beamHeight: 500,
    beamWidth: 44,
    beamAlpha: 0.96,
    epicDropCeremony: true,
    paperDollGlow: 1.2,
    baseDropWeight: 1.2,
  },
  darkgold: {
    tier: 'darkgold',
    tierCode: 'T7',
    label: '开天十彩',
    colorHex: '#FFD700',
    colorInt: 0xffd700,
    edgeColorHex: '#FF2E93',
    edgeColorInt: 0xff2e93,
    statMultiplier: 3.8,
    statAffixCount: 5,
    triggerAffixCount: 2,
    beamHeight: 640,
    beamWidth: 56,
    beamAlpha: 1.0,
    epicDropCeremony: true,
    paperDollGlow: 1.5,
    baseDropWeight: 0.5,
  },
};

export const VISIBLE_SLOTS: readonly VisibleSlot[] = [
  'weapon',
  'offhand',
  'helmet',
  'armor',
  'boots',
  'wings',
] as const;

export const ACCESSORY_SLOTS: readonly AccessorySlot[] = ['ring', 'necklace'] as const;

export const EQUIP_SLOTS: readonly EquipSlot[] = [
  ...VISIBLE_SLOTS,
  ...ACCESSORY_SLOTS,
] as const;

export const SLOT_LABELS: Readonly<Record<EquipSlot, string>> = {
  weapon: '主手神兵',
  offhand: '副手 / 神盾',
  helmet: '头盔 / 皇冠',
  armor: '刺影神甲',
  boots: '战靴',
  wings: '刺影神翼',
  ring: '特殊神戒',
  necklace: '勋章 / 项链',
};

/** Paper Doll Z-layer indices matching DESIGN.md Section 3.2 */
export const PAPER_DOLL_LAYERS = {
  GROUND_SHADOW_AURA: 0,
  WINGS_CAPE: 1,
  OFFHAND: 2,
  LEGS_BOOTS: 3,
  TORSO_ARMOR: 4,
  HEAD_HELMET: 5,
  MAIN_WEAPON: 6,
  ADDITIVE_VFX: 7,
} as const;

export interface WeaponArchetypeMeta {
  id: WeaponArchetype;
  label: string;
  skillName: string;
  skillCooldownSec: number;
  baseAttackSpeed: number;
  baseRange: number;
  /** Swing arc in degrees (360 = full circle, 0 = projectile/ranged) */
  arcDegrees: number;
  isRanged: boolean;
}

export const WEAPON_ARCHETYPE_META: Readonly<Record<WeaponArchetype, WeaponArchetypeMeta>> = {
  saber: {
    id: 'saber',
    label: '刺影战刀 / 裁决',
    skillName: '半月刺杀斩',
    skillCooldownSec: 5.5,
    baseAttackSpeed: 2.15,
    baseRange: 118,
    arcDegrees: 140,
    isRanged: false,
  },
  doublesaber: {
    id: 'doublesaber',
    label: '耀阳双斩旋刃',
    skillName: '狂雷旋风斩',
    skillCooldownSec: 7.0,
    baseAttackSpeed: 2.5,
    baseRange: 125,
    arcDegrees: 360,
    isRanged: false,
  },
  greatsword: {
    id: 'greatsword',
    label: '开天屠龙巨刃',
    skillName: '十彩开天斩',
    skillCooldownSec: 6.5,
    baseAttackSpeed: 1.35,
    baseRange: 158,
    arcDegrees: 200,
    isRanged: false,
  },
  hammer: {
    id: 'hammer',
    label: '紫霞狂雷神锤',
    skillName: '天雷震岳击',
    skillCooldownSec: 6.5,
    baseAttackSpeed: 1.45,
    baseRange: 132,
    arcDegrees: 180,
    isRanged: false,
  },
  staff: {
    id: 'staff',
    label: '紫霞嗜魂神杖',
    skillName: '耀阳流星火雨',
    skillCooldownSec: 7.0,
    baseAttackSpeed: 1.75,
    baseRange: 340,
    arcDegrees: 0,
    isRanged: true,
  },
  flyingsword: {
    id: 'flyingsword',
    label: '残月無雙飞剑',
    skillName: '寒冰万剑天劫',
    skillCooldownSec: 6.5,
    baseAttackSpeed: 2.0,
    baseRange: 320,
    arcDegrees: 0,
    isRanged: true,
  },
  bow: {
    id: 'bow',
    label: '刺影破日神弓',
    skillName: '逐日万箭连射',
    skillCooldownSec: 6.5,
    baseAttackSpeed: 2.35,
    baseRange: 360,
    arcDegrees: 0,
    isRanged: true,
  },
};

export interface DarkGoldSetMeta {
  id: DarkGoldSetId;
  name: string;
  englishName: string;
  maxPieces: 3 | 4 | 6;
  slots: readonly VisibleSlot[];
  themeColor: number;
  accentColor: number;
  awakeningName: string;
  awakeningDurationSec: number;
  sourceChapters: readonly DungeonChapterId[];
}

export const DARKGOLD_SET_META: Readonly<Record<DarkGoldSetId, DarkGoldSetMeta>> = {
  dragon_sovereign: {
    id: 'dragon_sovereign',
    name: '开天辟地·十彩终极套',
    englishName: 'Kaitian Pidi Ten-Color Ciying Set',
    maxPieces: 6,
    slots: ['weapon', 'offhand', 'helmet', 'armor', 'boots', 'wings'],
    themeColor: 0xffd700,
    accentColor: 0xff2e93,
    awakeningName: '开天辟地·十彩灭世斩',
    awakeningDurationSec: 6.0,
    sourceChapters: ['ch5_dragon_sanctum'],
  },
  astral_saber: {
    id: 'astral_saber',
    name: '耀阳至尊·黄金耀阳套',
    englishName: 'Golden Yaoyang Supreme Set',
    maxPieces: 6,
    slots: ['weapon', 'offhand', 'helmet', 'armor', 'boots', 'wings'],
    themeColor: 0xffb800,
    accentColor: 0xff2e63,
    awakeningName: '黄金耀阳·至尊千刃阵',
    awakeningDurationSec: 5.5,
    sourceChapters: ['ch4_astral_ruins'],
  },
  celestial_lotus: {
    id: 'celestial_lotus',
    name: '寒冰残月·無雙天尊套',
    englishName: 'Frost Canyue Peerless Tao Set',
    maxPieces: 6,
    slots: ['weapon', 'offhand', 'helmet', 'armor', 'boots', 'wings'],
    themeColor: 0x00e5ff,
    accentColor: 0xfb923c,
    awakeningName: '残月無雙·寒冰万剑阵',
    awakeningDurationSec: 5.0,
    sourceChapters: ['ch3_thunder_volcano', 'ch4_astral_ruins'],
  },
  asgard_thunder: {
    id: 'asgard_thunder',
    name: '紫霞刺影·狂雷法神套',
    englishName: 'Zixia Ciying Thunder Archmage Set',
    maxPieces: 4,
    slots: ['weapon', 'helmet', 'armor', 'wings'],
    themeColor: 0xc084fc,
    accentColor: 0xfacc15,
    awakeningName: '紫霞天劫·灭世雷暴',
    awakeningDurationSec: 5.0,
    sourceChapters: ['ch3_thunder_volcano'],
  },
  abyss_reaper: {
    id: 'abyss_reaper',
    name: '浴血绿毒·刺影修罗套',
    englishName: 'Emerald Venom Blood Ciying Set',
    maxPieces: 4,
    slots: ['weapon', 'helmet', 'armor', 'boots'],
    themeColor: 0x22c55e,
    accentColor: 0xff2e63,
    awakeningName: '十步一杀·绿毒血狱',
    awakeningDurationSec: 5.0,
    sourceChapters: ['ch2_undead_crypt'],
  },
  greed_dragon: {
    id: 'greed_dragon',
    name: '冥王妖月·百倍打金套',
    englishName: 'Pluto Yaoyue Gold-Hunter Set',
    maxPieces: 3,
    slots: ['weapon', 'helmet', 'wings'],
    themeColor: 0xfbbf24,
    accentColor: 0x00e5ff,
    awakeningName: '百倍爆率·元宝天降',
    awakeningDurationSec: 4.5,
    sourceChapters: ['ch1_goblin_mine'],
  },
};

/** Dark Gold set piece damage multiplier curve (DESIGN.md Section 9) */
export const SET_PIECE_DAMAGE_MULTIPLIER: Readonly<Record<number, number>> = {
  0: 1.0,
  1: 1.12,
  2: 1.35,
  3: 1.65,
  4: 1.95,
  5: 2.5,
  6: 3.2,
};

export interface DifficultyConfigEntry {
  id: DifficultyId;
  label: string;
  dropRateMultiplier: number;
  enemyHpMultiplier: number;
  enemyDamageMultiplier: number;
  guaranteedDarkGoldShards: boolean;
  colorHex: string;
}

export const DIFFICULTY_CONFIG: Readonly<Record<DifficultyId, DifficultyConfigEntry>> = {
  normal: {
    id: 'normal',
    label: '初级',
    dropRateMultiplier: 1.0,
    enemyHpMultiplier: 1.0,
    enemyDamageMultiplier: 1.0,
    guaranteedDarkGoldShards: false,
    colorHex: '#22C55E',
  },
  hard: {
    id: 'hard',
    label: '中级',
    dropRateMultiplier: 1.6,
    enemyHpMultiplier: 1.85,
    enemyDamageMultiplier: 1.45,
    guaranteedDarkGoldShards: false,
    colorHex: '#00E5FF',
  },
  nightmare: {
    id: 'nightmare',
    label: '高级',
    dropRateMultiplier: 2.5,
    enemyHpMultiplier: 3.4,
    enemyDamageMultiplier: 2.1,
    guaranteedDarkGoldShards: false,
    colorHex: '#C084FC',
  },
  abyss: {
    id: 'abyss',
    label: '激情',
    dropRateMultiplier: 4.0,
    enemyHpMultiplier: 6.2,
    enemyDamageMultiplier: 3.0,
    guaranteedDarkGoldShards: true,
    colorHex: '#FF2E63',
  },
};

export interface ChapterConfigEntry {
  id: DungeonChapterId;
  index: number;
  name: string;
  bossName: string;
  targetSets: readonly DarkGoldSetId[];
  floorColor: number;
  wallColor: number;
  ambientGlowColor: number;
  baseItemLevel: number;
  roomCountRange: readonly [number, number];
}

export const CHAPTER_ORDER: readonly DungeonChapterId[] = [
  'ch1_goblin_mine',
  'ch2_undead_crypt',
  'ch3_thunder_volcano',
  'ch4_astral_ruins',
  'ch5_dragon_sanctum',
] as const;

export const ENDLESS_CHAPTER_NAME = '疯狂打宝·通天幻境';

export const CHAPTER_CONFIG: Readonly<Record<DungeonChapterId, ChapterConfigEntry>> = {
  ch1_goblin_mine: {
    id: 'ch1_goblin_mine',
    index: 1,
    name: '妖月峡谷·冥王魔窟',
    bossName: '冥王刺影教主',
    targetSets: ['greed_dragon'],
    floorColor: 0x16131c,
    wallColor: 0x2b2338,
    ambientGlowColor: 0xfbbf24,
    baseItemLevel: 10,
    roomCountRange: [6, 8],
  },
  ch2_undead_crypt: {
    id: 'ch2_undead_crypt',
    index: 2,
    name: '绿毒皇宫·浴血魔殿',
    bossName: '绿毒浴血妖皇',
    targetSets: ['abyss_reaper'],
    floorColor: 0x111a16,
    wallColor: 0x1e3329,
    ambientGlowColor: 0x22c55e,
    baseItemLevel: 20,
    roomCountRange: [6, 8],
  },
  ch3_thunder_volcano: {
    id: 'ch3_thunder_volcano',
    index: 3,
    name: '寒冰魔窟·紫霞境地',
    bossName: '紫霞刺影魔神',
    targetSets: ['asgard_thunder', 'celestial_lotus'],
    floorColor: 0x141224,
    wallColor: 0x272147,
    ambientGlowColor: 0xc084fc,
    baseItemLevel: 30,
    roomCountRange: [7, 9],
  },
  ch4_astral_ruins: {
    id: 'ch4_astral_ruins',
    index: 4,
    name: '残月秘境·耀阳神殿',
    bossName: '黄金耀阳圣主',
    targetSets: ['astral_saber', 'celestial_lotus'],
    floorColor: 0x1c1410,
    wallColor: 0x38261a,
    ambientGlowColor: 0xffb800,
    baseItemLevel: 40,
    roomCountRange: [7, 9],
  },
  ch5_dragon_sanctum: {
    id: 'ch5_dragon_sanctum',
    index: 5,
    name: '开天辟地·巅峰神殿',
    bossName: '开天辟地·十彩神龙皇',
    targetSets: ['dragon_sovereign'],
    floorColor: 0x140d16,
    wallColor: 0x2e1726,
    ambientGlowColor: 0xff2e63,
    baseItemLevel: 50,
    roomCountRange: [8, 10],
  },
};

export const DRAGON_STAGE_NAMES: Readonly<Record<DragonStage, string>> = {
  1: '1阶·灵骨神兽',
  2: '2阶·烈焰白虎',
  3: '3阶·紫霞麒麟',
  4: '4阶·黄金耀阳圣龙',
};

/* ============================================================================
 * Performance & Simulation Budgets (60FPS Hard Guarantee)
 * ============================================================================ */

/** Hard cap for active additive/spark particles (pooled, zero-allocation) */
export const MAX_PARTICLES = 480;

/** Hard cap for simultaneous floating combat damage texts (pooled) */
export const MAX_DAMAGE_NUMBERS = 96;

/** Hard cap for weapon slash ribbon & afterimage trail segments (pooled) */
export const MAX_TRAILS = 160;

/** Hard cap for active loot drops & vertical pillars in a single room */
export const MAX_LOOT_DROPS = 120;

/** Hard cap for active combat projectiles (fireballs, flying swords, arrows, waves) */
export const MAX_PROJECTILES = 160;

/** Hard cap for simultaneous enemies on screen */
export const MAX_ENEMIES = 120;

export const PERF_BUDGETS = {
  MAX_PARTICLES,
  MAX_DAMAGE_NUMBERS,
  MAX_TRAILS,
  MAX_LOOT_DROPS,
  MAX_PROJECTILES,
  MAX_ENEMIES,
  /** Throttle React HUD snapshot bridge to 10Hz (100ms) so React never renders at 60fps */
  UI_SNAPSHOT_INTERVAL_MS: 100,
  /** Target frame time in ms for 60FPS */
  TARGET_FRAME_MS: 16.67,
  /** Clamp delta time so tab-switching never causes huge physics jumps */
  MAX_DELTA_SEC: 0.05,
} as const;

/* ============================================================================
 * Core Combat & Progression Tuning Constants
 * ============================================================================ */

/** Manual left-click / J attack speed feel bonus (+10%, DESIGN.md Section 2.2) */
export const MANUAL_ATTACK_SPEED_BONUS = 0.1;

/** Hitstop freeze duration in seconds on heavy/crit hits (25~40ms) */
export const HITSTOP_DURATION_SEC = 0.032;

/** Shift / Right-click dash cooldown & i-frame duration */
export const DODGE_COOLDOWN_SEC = 1.6;
export const DODGE_IFRAME_SEC = 0.28;

/** Awakening energy cap */
export const AWAKENING_MAX_ENERGY = 100;

/** Mystery blacksmith lucky pity cap (DESIGN.md Section 8.3) */
export const GAMBLE_PITY_MAX = 100;

/** Inventory slot capacity */
export const INVENTORY_CAPACITY = 60;

/** Default dungeon room dimensions in world pixels */
export const DEFAULT_ROOM_WIDTH = 1360;
export const DEFAULT_ROOM_HEIGHT = 860;

/** LocalStorage save key */
export const SAVE_STORAGE_KEY = 'dragon_lair_lightsaber_save_v1';
