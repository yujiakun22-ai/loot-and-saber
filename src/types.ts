/**
 * Core domain types for 《十彩刺影：开天辟地》— 2.0第三季超变高爆打金传奇.
 * Preserves 100% of persisted union keys & SaveData structure for seamless save compatibility.
 */

export interface Vec2 {
  x: number;
  y: number;
}

/** 7-tier item rarity progression (DESIGN.md Section 5.1) */
export type RarityTier =
  | 'white'
  | 'green'
  | 'blue'
  | 'purple'
  | 'orange'
  | 'red'
  | 'darkgold';

/** 6 visible Paper Doll slots */
export type VisibleSlot =
  | 'weapon'
  | 'offhand'
  | 'helmet'
  | 'armor'
  | 'boots'
  | 'wings';

/** 2 aura/stat accessory slots */
export type AccessorySlot = 'ring' | 'necklace';

/** All 8 equipment slots (6 visible + 2 aura/stat) */
export type EquipSlot = VisibleSlot | AccessorySlot;

/** 7 classless weapon archetypes controlling attack feel & Q weapon skill (DESIGN.md Section 4) */
export type WeaponArchetype =
  | 'saber'
  | 'doublesaber'
  | 'greatsword'
  | 'hammer'
  | 'staff'
  | 'flyingsword'
  | 'bow';

/** 10 visible trigger affix mechanics (DESIGN.md Section 5.2) */
export type AffixEffectId =
  | 'sword_wave'
  | 'chain_lightning'
  | 'meteor'
  | 'frost_nova'
  | 'orbit_swords'
  | 'blood_giant_blade'
  | 'afterimage'
  | 'chain_explode'
  | 'greed_hand'
  | 'lifesteal';

/** 6 crossover Dark Gold Epic Sets (3x 6-piece, 2x 4-piece, 1x 3-piece — DESIGN.md Section 6) */
export type DarkGoldSetId =
  | 'dragon_sovereign'
  | 'astral_saber'
  | 'celestial_lotus'
  | 'asgard_thunder'
  | 'abyss_reaper'
  | 'greed_dragon';

/** Visual particle style keys used by VfxEngine & PaperDoll */
export type ParticleEffectKind =
  | 'none'
  | 'sparks'
  | 'plasma_sparks'
  | 'flame'
  | 'frost'
  | 'lightning'
  | 'lotus_petals'
  | 'shadow_wisp'
  | 'gold_glint'
  | 'feathers'
  | 'holy_motes';

/** Visual footprint trail style for purple+ boots */
export type FootprintEffectKind =
  | 'none'
  | 'flame'
  | 'plasma'
  | 'cloud'
  | 'ghost_fire'
  | 'gold';

/** Visual aura style for high-tier rings, necklaces & darkgold sets */
export type AuraEffectKind =
  | 'none'
  | 'rune_circle'
  | 'orbit_motes'
  | 'orbit_swords'
  | 'dragon_spirit'
  | 'astral_rings'
  | 'lotus_halo';

/** Stat affix keys rolled on gear */
export type StatAffixKey =
  | 'atkFlat'
  | 'atkPct'
  | 'maxHp'
  | 'armor'
  | 'critRate'
  | 'critDmg'
  | 'attackSpeed'
  | 'moveSpeed'
  | 'lifesteal'
  | 'killHeal'
  | 'goldFind'
  | 'magicFind'
  | 'cdr'
  | 'damageReduction';

/** Procedural Paper Doll & additive VFX configuration attached to every equipment piece */
export interface ItemVisualSpec {
  /** Model template key rendered by PaperDoll (e.g. 'saber_plasma', 'wings_dragon_flame') */
  modelId: string;
  /** Optional aesthetic motif tag (e.g. 'iron', 'dragon', 'cyber', 'lotus', 'thunder', 'abyss', 'gold') */
  motif?: string;
  /** Primary body color (PixiJS 0xRRGGBB integer) */
  primaryColor: number;
  /** Secondary trim / accent color (PixiJS 0xRRGGBB integer) */
  secondaryColor: number;
  /** Additive glow tint color (PixiJS 0xRRGGBB integer) */
  glowColor: number;
  /** 0 = matte / no glow, 0.25..1.5 = escalating glow strength */
  glowIntensity: number;
  /** Slash arc ribbon color (weapons) */
  trailColor?: number;
  /** Slash arc ribbon thickness in world px (weapons) */
  trailWidth?: number;
  /** Visual scale/length modifier for weapons (e.g. 1.0..1.6) */
  bladeLength?: number;
  /** Continuous ambient particle emitter kind */
  particleType?: ParticleEffectKind;
  /** Glowing visor/eye tint for high-tier helmets */
  eyeGlowColor?: number;
  /** Movement trail kind for high-tier boots */
  footprintType?: FootprintEffectKind;
  /** Ground or orbiting aura for high-tier rings/necklaces/sets */
  auraType?: AuraEffectKind;
  /** True for floating grimoires / hovering sword cases in offhand */
  floatingOffhand?: boolean;
  /** True for wings/capes with animated flapping/sway */
  animatedWings?: boolean;
  /** True for 开天辟地 0.2s ten-color cycling gear */
  prismatic?: boolean;
  /** Authentic sf05 2.0第三季 Ciying gear ladder tier name (e.g. '开天辟地', '黄金耀阳') */
  ciyingTierName?: string;
}

/** Single stat or visual-trigger affix rolled onto an ItemInstance */
export interface ItemAffix {
  id: string;
  kind: 'stat' | 'trigger';
  /** Short Chinese display line (e.g. '暴击率 +9%' or '剑气纵横') */
  label: string;
  /** Optional detailed tooltip description */
  description?: string;
  /** Stat key when kind === 'stat' */
  statKey?: StatAffixKey;
  /** Numeric value (flat number or decimal ratio like 0.08 for +8%) */
  value: number;
  /** Whether to format value as a percentage */
  isPercent?: boolean;
  /** Trigger effect identifier when kind === 'trigger' */
  effectId?: AffixEffectId;
  /** Proc probability in [0, 1] for trigger affixes */
  procChance?: number;
  /** Internal cooldown in seconds for trigger affixes */
  cooldownSec?: number;
  /** Effect power multiplier or projectile count */
  magnitude?: number;
}

/** Concrete equipment item instance (dropped, equipped, or stored in inventory) */
export interface ItemInstance {
  uid: string;
  templateId: string;
  name: string;
  slot: EquipSlot;
  rarity: RarityTier;
  itemLevel: number;
  /** Populated when slot === 'weapon' */
  weaponArchetype?: WeaponArchetype;
  /** Populated for Dark Gold Epic Set pieces */
  setId?: DarkGoldSetId;
  setName?: string;
  baseAttack: number;
  baseDefense: number;
  baseHp: number;
  /** Base weapon attacks per second */
  attackSpeed?: number;
  /** Base weapon reach in world pixels */
  attackRange?: number;
  affixes: ItemAffix[];
  visual: ItemVisualSpec;
  sellValue: number;
  dustValue: number;
  /** Heuristic gear score for fast green/red upgrade arrows */
  powerScore: number;
  locked?: boolean;
}

/** 8-slot equipped gear mapping */
export type EquipmentLoadout = Record<EquipSlot, ItemInstance | null>;

/** Lossless slot-bound enhancement levels (100% success, inherited on equip swap) */
export type SlotEnhancements = Record<EquipSlot, number>;

/** Active Dark Gold Set tier summary for combat multipliers and HUD display */
export interface ActiveSetBonus {
  setId: DarkGoldSetId;
  name: string;
  equippedCount: number;
  maxPieces: 3 | 4 | 6;
  activeTiers: number[];
  awakeningUnlocked: boolean;
  ultimateUnlocked: boolean;
}

/** Fully aggregated combat stats for the player */
export interface PlayerStats {
  maxHp: number;
  hp: number;
  /** Base weapon attack + slot enhancement flat attack */
  attack: number;
  /** Total +% attack bonus (e.g. 0.35 = +35%) */
  attackPct: number;
  /** Dark Gold set piece damage multiplier (1.0 -> 1.35 -> 1.95 -> 3.2) */
  setDamageMultiplier: number;
  /** Estimated sustained DPS for HUD/tooltip display */
  effectiveDps: number;
  defense: number;
  /** Fractional damage reduction clamped to [0, 0.75] */
  damageReduction: number;
  /** Crit probability in [0, 1] */
  critRate: number;
  /** Crit multiplier (e.g. 1.75 = 175% damage) */
  critDamage: number;
  /** Effective attacks per second */
  attackSpeed: number;
  /** Effective attack reach in world pixels */
  attackRange: number;
  /** Movement speed in world pixels per second */
  moveSpeed: number;
  /** Lifesteal ratio of damage dealt (e.g. 0.08 = 8%) */
  lifesteal: number;
  /** Flat HP restored on enemy kill */
  killHeal: number;
  /** Bonus gold ratio (e.g. 1.0 = +100% gold) */
  goldFind: number;
  /** Bonus drop rate / rarity weight ratio */
  magicFind: number;
  /** Cooldown reduction clamped to [0, 0.5] */
  cdr: number;
  /** Aggregated active visual trigger affix potencies */
  activeAffixEffects: Partial<Record<AffixEffectId, number>>;
  /** Equipped Dark Gold set summaries */
  activeSets: ActiveSetBonus[];
}

/** Enemy archetype identifiers across Chapters 1-5 & Town Dummy */
export type EnemyType =
  | 'goblin'
  | 'slime'
  | 'skeleton'
  | 'necromancer'
  | 'thunder_golem'
  | 'lava_drake'
  | 'energy_construct'
  | 'laser_sentry'
  | 'dragon_guard'
  | 'elemental_wyrm'
  | 'training_dummy'
  | 'boss_goblin_king'
  | 'boss_death_lord'
  | 'boss_storm_titan'
  | 'boss_sword_guardian'
  | 'boss_astral_mech'
  | 'boss_crimson_dragon';

export type EnemyTier = 'normal' | 'elite' | 'boss' | 'dummy';

/** Runtime enemy entity tracked by simulation and rendered in PixiJS */
export interface EnemyEntity {
  id: string;
  type: EnemyType;
  tier: EnemyTier;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  moveSpeed: number;
  attackRange: number;
  attackCooldown: number;
  attackTimer: number;
  facing: 1 | -1;
  angle: number;
  /** Remaining white-flash duration on hit (seconds) */
  hitFlashTimer: number;
  knockbackVx: number;
  knockbackVy: number;
  burnTimer: number;
  burnDps: number;
  freezeTimer: number;
  stunTimer: number;
  /** Boss red-circle telegraph countdown (seconds, 0 when inactive) */
  telegraphTimer: number;
  telegraphMaxTimer?: number;
  telegraphX?: number;
  telegraphY?: number;
  telegraphRadius?: number;
  bossPhase?: number;
  chapterId?: DungeonChapterId;
  alive: boolean;
  xpValue: number;
  goldValue: number;
}

export type LootDropKind =
  | 'item'
  | 'gold'
  | 'health_orb'
  | 'darkgold_shard'
  | 'chapter_sigil'
  | 'dragon_chest';

/** World-space loot drop entity with parabolic arc and vertical rarity light pillar */
export interface LootDropEntity {
  id: string;
  kind: LootDropKind;
  x: number;
  y: number;
  /** Vertical height above floor during parabolic drop arc */
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rarity: RarityTier;
  item?: ItemInstance;
  amount?: number;
  age: number;
  landed: boolean;
  magnetized: boolean;
  collected: boolean;
  beamHeight: number;
}

export type DamageNumberKind =
  | 'normal'
  | 'crit'
  | 'mega_crit'
  | 'heal'
  | 'burn'
  | 'lightning'
  | 'frost'
  | 'player_hit'
  | 'gold'
  | 'status';

/** Pooled floating combat text entity */
export interface DamageNumber {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  text: string;
  kind: DamageNumberKind;
  color: number;
  scale: number;
  age: number;
  lifetime: number;
  active: boolean;
}

/** 5 themed dungeon chapters (DESIGN.md Section 7.2) */
export type DungeonChapterId =
  | 'ch1_goblin_mine'
  | 'ch2_undead_crypt'
  | 'ch3_thunder_volcano'
  | 'ch4_astral_ruins'
  | 'ch5_dragon_sanctum';

/** 4 difficulty tiers */
export type DifficultyId = 'normal' | 'hard' | 'nightmare' | 'abyss';

export type RoomType =
  | 'start'
  | 'combat'
  | 'elite'
  | 'treasure'
  | 'boss'
  | 'town'
  | 'endless_arena';

export type RoomDirection = 'north' | 'south' | 'east' | 'west';

/** Single dungeon room node inside a generated chapter floor */
export interface DungeonRoom {
  id: string;
  index: number;
  gridX: number;
  gridY: number;
  type: RoomType;
  width: number;
  height: number;
  cleared: boolean;
  visited: boolean;
  doors: Partial<Record<RoomDirection, string>>;
  waveCount: number;
  currentWave: number;
  spawnPoints: Vec2[];
  chestOpened?: boolean;
}

/** 4-stage evolving dragon companion (DESIGN.md Section 8.2) */
export type DragonStage = 1 | 2 | 3 | 4;

export interface DragonPetState {
  stage: DragonStage;
  name: string;
  level: number;
  xp: number;
  xpToNext: number;
  x: number;
  y: number;
  targetLootId: string | null;
  breathCooldown: number;
  breathTimer: number;
  magicFindBonus: number;
  damageAuraBonus: number;
  autoLootRadius: number;
}

/** Active high-level scene mode */
export type GameMode = 'town' | 'dungeon' | 'endless';

/** Adaptive VFX quality tier controlled by PerfMonitor */
export type VfxQualityLevel = 'high' | 'medium' | 'low';

/** Live performance telemetry snapshot */
export interface PerfMetrics {
  fps: number;
  frameTimeMs: number;
  avgFrameTimeMs: number;
  p95FrameTimeMs: number;
  activeParticles: number;
  activeEnemies: number;
  activeLootBeams: number;
  activeDamageNumbers: number;
  vfxQuality: VfxQualityLevel;
}

export interface MinimapRoomSnapshot {
  id: string;
  gridX: number;
  gridY: number;
  type: RoomType;
  visited: boolean;
  cleared: boolean;
  current: boolean;
}

export interface LootBannerEvent {
  id: string;
  text: string;
  rarity: RarityTier;
  timestamp: number;
}

export interface SkillCooldownSnapshot {
  dodgeCooldown: number;
  dodgeMaxCooldown: number;
  weaponSkillName: string;
  weaponSkillCooldown: number;
  weaponSkillMaxCooldown: number;
  awakeningEnergy: number;
  awakeningActive: boolean;
  awakeningRemaining: number;
  awakeningName: string;
  awakeningSetId: DarkGoldSetId | null;
}

/**
 * Throttled immutable state snapshot pushed from the 60FPS PixiJS engine to React HUD
 * (~10Hz or on discrete UI events like equip/pickup/room change).
 * React MUST NEVER subscribe directly to the 60FPS ticker.
 */
export interface UiSnapshot {
  mode: GameMode;
  paused: boolean;
  chapterId: DungeonChapterId;
  difficulty: DifficultyId;
  endlessFloor: number;
  highestEndlessFloor: number;
  unlockedChapters: DungeonChapterId[];
  playerHp: number;
  playerMaxHp: number;
  playerShield: number;
  playerPos: Vec2;
  mapCoordText: string;
  combatPower: number;
  heroTitle: string;
  playerStats: PlayerStats;
  gold: number;
  dust: number;
  darkGoldShards: number;
  chapterSigils: Partial<Record<DungeonChapterId, number>>;
  gamblePity: number;
  autoAttackEnabled: boolean;
  autoSkillQEnabled: boolean;
  autoFilterRarity: RarityTier | null;
  skills: SkillCooldownSnapshot;
  equipment: EquipmentLoadout;
  enhancements: SlotEnhancements;
  inventory: ItemInstance[];
  inventoryCapacity: number;
  dragonPet: DragonPetState;
  room: {
    index: number;
    totalRooms: number;
    type: RoomType;
    cleared: boolean;
    enemiesRemaining: number;
    gridRooms: MinimapRoomSnapshot[];
  } | null;
  boss: {
    name: string;
    hp: number;
    maxHp: number;
    tier: EnemyTier;
    phase: number;
  } | null;
  dpsMeter: {
    currentDps: number;
    peakDps: number;
    totalHits: number;
  };
  recentBanners: LootBannerEvent[];
  runStats: {
    kills: number;
    itemsFound: number;
    goldEarned: number;
    elapsedSec: number;
  };
  perf: PerfMetrics;
  timestamp: number;
}

/** Persistent save schema for LocalStorage & import/export code (Phase 3) */
export interface SaveData {
  version: number;
  savedAt: number;
  gold: number;
  dust: number;
  darkGoldShards: number;
  chapterSigils: Partial<Record<DungeonChapterId, number>>;
  gamblePity: number;
  highestEndlessFloor: number;
  unlockedChapters: DungeonChapterId[];
  autoAttackEnabled: boolean;
  autoSkillQEnabled: boolean;
  autoFilterRarity: RarityTier | null;
  equipment: EquipmentLoadout;
  enhancements: SlotEnhancements;
  inventory: ItemInstance[];
  dragonPet: Pick<DragonPetState, 'stage' | 'level' | 'xp' | 'xpToNext' | 'name'>;
}
