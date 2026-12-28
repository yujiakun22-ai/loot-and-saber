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

/** 7-tier rarity table matching DESIGN.md Section 5.1 */
export const RARITY_CONFIG: Readonly<Record<RarityTier, RarityConfigEntry>> = {
  white: {
    tier: 'white',
    tierCode: 'T1',
    label: '普通',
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
    label: '精良',
    colorHex: '#4ADE80',
    colorInt: 0x4ade80,
    statMultiplier: 1.25,
    statAffixCount: 1,
    triggerAffixCount: 0,
    beamHeight: 0,
    beamWidth: 0,
    beamAlpha: 0,
    epicDropCeremony: false,
    paperDollGlow: 0.12,
    baseDropWeight: 28,
  },
  blue: {
    tier: 'blue',
    tierCode: 'T3',
    label: '稀有',
    colorHex: '#38BDF8',
    colorInt: 0x38bdf8,
    statMultiplier: 1.55,
    statAffixCount: 2,
    triggerAffixCount: 0,
    beamHeight: 96,
    beamWidth: 16,
    beamAlpha: 0.45,
    epicDropCeremony: false,
    paperDollGlow: 0.3,
    baseDropWeight: 16,
  },
  purple: {
    tier: 'purple',
    tierCode: 'T4',
    label: '秘宝',
    colorHex: '#C084FC',
    colorInt: 0xc084fc,
    statMultiplier: 2.0,
    statAffixCount: 3,
    triggerAffixCount: 1,
    beamHeight: 175,
    beamWidth: 22,
    beamAlpha: 0.68,
    epicDropCeremony: false,
    paperDollGlow: 0.55,
    baseDropWeight: 8.5,
  },
  orange: {
    tier: 'orange',
    tierCode: 'T5',
    label: '传说',
    colorHex: '#FB923C',
    colorInt: 0xfb923c,
    statMultiplier: 2.6,
    statAffixCount: 4,
    triggerAffixCount: 1,
    beamHeight: 290,
    beamWidth: 30,
    beamAlpha: 0.85,
    epicDropCeremony: false,
    paperDollGlow: 0.85,
    baseDropWeight: 3.8,
  },
  red: {
    tier: 'red',
    tierCode: 'T6',
    label: '神话',
    colorHex: '#F43F5E',
    colorInt: 0xf43f5e,
    statMultiplier: 3.4,
    statAffixCount: 5,
    triggerAffixCount: 2,
    beamHeight: 400,
    beamWidth: 38,
    beamAlpha: 0.95,
    epicDropCeremony: true,
    paperDollGlow: 1.15,
    baseDropWeight: 1.2,
  },
  darkgold: {
    tier: 'darkgold',
    tierCode: 'T7',
    label: '暗金史诗',
    colorHex: '#F59E0B',
    colorInt: 0xf59e0b,
    edgeColorHex: '#7C2D12',
    edgeColorInt: 0x7c2d12,
    statMultiplier: 3.8,
    statAffixCount: 5,
    triggerAffixCount: 2,
    beamHeight: 540,
    beamWidth: 48,
    beamAlpha: 1.0,
    epicDropCeremony: true,
    paperDollGlow: 1.45,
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
  weapon: '主手武器',
  offhand: '副手 / 盾牌',
  helmet: '头盔',
  armor: '胸甲',
  boots: '战靴',
  wings: '披风 / 翅膀',
  ring: '戒指',
  necklace: '项链',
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
    label: '单手剑 / 光剑',
    skillName: '光刃十字斩',
    skillCooldownSec: 5.5,
    baseAttackSpeed: 2.15,
    baseRange: 118,
    arcDegrees: 140,
    isRanged: false,
  },
  doublesaber: {
    id: 'doublesaber',
    label: '双头光剑',
    skillName: '光轮风暴',
    skillCooldownSec: 7.0,
    baseAttackSpeed: 2.5,
    baseRange: 125,
    arcDegrees: 360,
    isRanged: false,
  },
  greatsword: {
    id: 'greatsword',
    label: '巨剑 / 龙刃',
    skillName: '裂地龙炎斩',
    skillCooldownSec: 6.5,
    baseAttackSpeed: 1.35,
    baseRange: 158,
    arcDegrees: 200,
    isRanged: false,
  },
  hammer: {
    id: 'hammer',
    label: '战锤 / 战斧',
    skillName: '雷霆跃击',
    skillCooldownSec: 6.5,
    baseAttackSpeed: 1.45,
    baseRange: 132,
    arcDegrees: 180,
    isRanged: false,
  },
  staff: {
    id: 'staff',
    label: '元素法杖',
    skillName: '陨石天降',
    skillCooldownSec: 7.0,
    baseAttackSpeed: 1.75,
    baseRange: 340,
    arcDegrees: 0,
    isRanged: true,
  },
  flyingsword: {
    id: 'flyingsword',
    label: '东方飞剑 / 剑匣',
    skillName: '剑雨星落',
    skillCooldownSec: 6.5,
    baseAttackSpeed: 2.0,
    baseRange: 320,
    arcDegrees: 0,
    isRanged: true,
  },
  bow: {
    id: 'bow',
    label: '魔导长弓 / 脉冲枪',
    skillName: '万箭齐发',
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
    name: '真龙炎皇武装',
    englishName: 'Dragon Sovereign Set',
    maxPieces: 6,
    slots: ['weapon', 'offhand', 'helmet', 'armor', 'boots', 'wings'],
    themeColor: 0xff4d1a,
    accentColor: 0xf59e0b,
    awakeningName: '真龙降临·灭世龙息',
    awakeningDurationSec: 6.0,
    sourceChapters: ['ch5_dragon_sanctum'],
  },
  astral_saber: {
    id: 'astral_saber',
    name: '星穹双刃光剑使',
    englishName: 'Astral Saber Set',
    maxPieces: 6,
    slots: ['weapon', 'offhand', 'helmet', 'armor', 'boots', 'wings'],
    themeColor: 0x00f5ff,
    accentColor: 0xc026d3,
    awakeningName: '超新星·光子剑阵',
    awakeningDurationSec: 5.5,
    sourceChapters: ['ch4_astral_ruins'],
  },
  celestial_lotus: {
    id: 'celestial_lotus',
    name: '九天青莲剑尊',
    englishName: 'Celestial Lotus Swordmaster Set',
    maxPieces: 6,
    slots: ['weapon', 'offhand', 'helmet', 'armor', 'boots', 'wings'],
    themeColor: 0x2dd4bf,
    accentColor: 0xfde047,
    awakeningName: '万剑归宗·九天剑雨',
    awakeningDurationSec: 5.0,
    sourceChapters: ['ch3_thunder_volcano', 'ch5_dragon_sanctum'],
  },
  asgard_thunder: {
    id: 'asgard_thunder',
    name: '阿斯加德雷神怒',
    englishName: 'Asgard Thunder Set',
    maxPieces: 4,
    slots: ['weapon', 'helmet', 'armor', 'wings'],
    themeColor: 0x818cf8,
    accentColor: 0xfacc15,
    awakeningName: '雷神审判',
    awakeningDurationSec: 5.0,
    sourceChapters: ['ch3_thunder_volcano'],
  },
  abyss_reaper: {
    id: 'abyss_reaper',
    name: '深渊幽影收割者',
    englishName: 'Abyss Reaper Set',
    maxPieces: 4,
    slots: ['weapon', 'helmet', 'armor', 'boots'],
    themeColor: 0x9333ea,
    accentColor: 0xf43f5e,
    awakeningName: '死神领域',
    awakeningDurationSec: 5.0,
    sourceChapters: ['ch2_undead_crypt'],
  },
  greed_dragon: {
    id: 'greed_dragon',
    name: '贪婪龙王财宝套',
    englishName: 'Greed Dragon Treasure Set',
    maxPieces: 3,
    slots: ['weapon', 'helmet', 'wings'],
    themeColor: 0xfbbf24,
    accentColor: 0x34d399,
    awakeningName: '黄金龙王暴富雨',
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
    label: '普通',
    dropRateMultiplier: 1.0,
    enemyHpMultiplier: 1.0,
    enemyDamageMultiplier: 1.0,
    guaranteedDarkGoldShards: false,
    colorHex: '#4ADE80',
  },
  hard: {
    id: 'hard',
    label: '困难',
    dropRateMultiplier: 1.6,
    enemyHpMultiplier: 1.85,
    enemyDamageMultiplier: 1.45,
    guaranteedDarkGoldShards: false,
    colorHex: '#38BDF8',
  },
  nightmare: {
    id: 'nightmare',
    label: '噩梦',
    dropRateMultiplier: 2.5,
    enemyHpMultiplier: 3.4,
    enemyDamageMultiplier: 2.1,
    guaranteedDarkGoldShards: false,
    colorHex: '#C084FC',
  },
  abyss: {
    id: 'abyss',
    label: '深渊',
    dropRateMultiplier: 4.0,
    enemyHpMultiplier: 6.2,
    enemyDamageMultiplier: 3.0,
    guaranteedDarkGoldShards: true,
    colorHex: '#F43F5E',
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

export const CHAPTER_CONFIG: Readonly<Record<DungeonChapterId, ChapterConfigEntry>> = {
  ch1_goblin_mine: {
    id: 'ch1_goblin_mine',
    index: 1,
    name: '哥布林黄金矿坑',
    bossName: '黄金矿王·格里德',
    targetSets: ['greed_dragon'],
    floorColor: 0x241d17,
    wallColor: 0x3b2c20,
    ambientGlowColor: 0xf59e0b,
    baseItemLevel: 10,
    roomCountRange: [6, 8],
  },
  ch2_undead_crypt: {
    id: 'ch2_undead_crypt',
    index: 2,
    name: '幽暗亡灵地墓',
    bossName: '冥界死神领主',
    targetSets: ['abyss_reaper'],
    floorColor: 0x161926,
    wallColor: 0x262d42,
    ambientGlowColor: 0x38bdf8,
    baseItemLevel: 20,
    roomCountRange: [6, 8],
  },
  ch3_thunder_volcano: {
    id: 'ch3_thunder_volcano',
    index: 3,
    name: '雷暴熔岩魔窟',
    bossName: '风暴泰坦领主',
    targetSets: ['asgard_thunder', 'celestial_lotus'],
    floorColor: 0x261515,
    wallColor: 0x45221e,
    ambientGlowColor: 0x818cf8,
    baseItemLevel: 30,
    roomCountRange: [7, 9],
  },
  ch4_astral_ruins: {
    id: 'ch4_astral_ruins',
    index: 4,
    name: '跨界星能遗迹',
    bossName: '星穹机甲守望者',
    targetSets: ['astral_saber'],
    floorColor: 0x101827,
    wallColor: 0x1e2e4a,
    ambientGlowColor: 0x00f5ff,
    baseItemLevel: 40,
    roomCountRange: [7, 9],
  },
  ch5_dragon_sanctum: {
    id: 'ch5_dragon_sanctum',
    index: 5,
    name: '远古真龙圣殿',
    bossName: '灭世红莲古龙',
    targetSets: ['dragon_sovereign', 'celestial_lotus'],
    floorColor: 0x1a1118,
    wallColor: 0x381924,
    ambientGlowColor: 0xff4d1a,
    baseItemLevel: 50,
    roomCountRange: [8, 10],
  },
};

export const DRAGON_STAGE_NAMES: Readonly<Record<DragonStage, string>> = {
  1: '蛋壳萌幼龙',
  2: '装甲亚龙',
  3: '烈焰真龙',
  4: '星辰彩金神龙',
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
