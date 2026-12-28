import {
  AWAKENING_MAX_ENERGY,
  CHAPTER_CONFIG,
  CHAPTER_ORDER,
  DARKGOLD_SET_META,
  DIFFICULTY_CONFIG,
  DODGE_COOLDOWN_SEC,
  DODGE_IFRAME_SEC,
  ENDLESS_CHAPTER_NAME,
  EQUIP_SLOTS,
  HITSTOP_DURATION_SEC,
  INVENTORY_CAPACITY,
  MANUAL_ATTACK_SPEED_BONUS,
  MAX_ENEMIES,
  MAX_LOOT_DROPS,
  MAX_PROJECTILES,
  PERF_BUDGETS,
  RARITY_CONFIG,
  RARITY_ORDER,
  RARITY_RANK,
  WEAPON_ARCHETYPE_META,
} from '../config/constants';
import {
  DARKGOLD_SET_DEFINITIONS,
  DARKGOLD_SET_ORDER,
  DRAGON_STAGE_SPECS,
  HYPER_MIR_GOLD_SCALE,
  HYPER_MIR_STAT_SCALE,
  calculatePlayerStats,
  craftDarkGoldSetPiece,
  createDefaultEnhancements,
  createEmptyLoadout,
  createStarterInventory,
  createStarterLoadout,
  generateItem,
  getBlindBoxCost,
  getDarkGoldCraftCost,
  getDragonStageForLevel,
  getItemDragonXp,
  getItemSalvageShards,
  getPrimaryAwakeningSet,
  getSlotEnhanceCost,
  rollBlindBox,
  type BlindBoxRollResult,
} from '../loot';
import type {
  ActiveSetBonus,
  DamageNumberKind,
  DarkGoldSetId,
  DifficultyId,
  DragonPetState,
  DragonStage,
  DungeonChapterId,
  DungeonRoom,
  EnemyEntity,
  EnemyType,
  EquipSlot,
  EquipmentLoadout,
  FootprintEffectKind,
  GameMode,
  ItemInstance,
  LootBannerEvent,
  LootDropEntity,
  LootDropKind,
  MinimapRoomSnapshot,
  PerfMetrics,
  PlayerStats,
  RarityTier,
  RoomDirection,
  RoomType,
  SaveData,
  SlotEnhancements,
  UiSnapshot,
  Vec2,
  WeaponArchetype,
} from '../types';
import {
  DEG_TO_RAD,
  TWO_PI,
  angleBetween,
  circleIntersectsCircle,
  clamp,
  dist,
  distSq,
  formatCompactNumber,
  isCircleInSector,
  pickRandom,
  randInt,
  randRange,
} from '../utils/math';
import {
  TOWN_HERO_SPAWN,
  TOWN_STATIONS,
  createEnemyEntity,
  createTownTrainingDummy,
  generateChapterDungeon,
  generateEndlessFloor,
  generateTownRoom,
  spawnEndlessWaveEnemies,
  spawnWaveEnemies,
  type TownStationId,
  type TownStationPoint,
} from './RoomGenerator';
import {
  computeMirCombatPower,
  formatHeroEngineDropNotice,
  formatMirMapLocation,
  resolveMirHeroTitle,
  resolveUpgradedDragonPetName,
  upgradeLegacySaveItem,
} from './MirPowerAndTitle';

export type ProjectileStyle = 'wave' | 'fireball' | 'sword' | 'arrow' | 'orb';

export interface ProjectileEntity {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  damage: number;
  color: number;
  style: ProjectileStyle;
  pierce: number;
  homing: boolean;
  alive: boolean;
  age: number;
  maxAge: number;
  fromEnemy?: boolean;
  explosiveRadius?: number;
  bouncesRemaining?: number;
  hitIds?: Set<string>;
}

export interface OrbitSwordState {
  x: number;
  y: number;
  angle: number;
  color: number;
}

export interface EnhanceSlotResult {
  upgraded: number;
  newLevel: number;
  spentGold: number;
  spentDust: number;
}

export interface FeedDragonResult {
  count: number;
  xpGained: number;
  evolved: boolean;
  newStage: DragonStage;
}

export interface Phase2DemoKitOptions {
  setId?: DarkGoldSetId;
  dragonStage?: DragonStage;
  gold?: number;
  dust?: number;
  shards?: number;
  fillAwakening?: boolean;
  equipSet?: boolean;
}

export interface Phase3DebugStateOptions {
  unlockAllChapters?: boolean;
  unlockedChapters?: DungeonChapterId[];
  highestEndlessFloor?: number;
  chapterId?: DungeonChapterId;
  difficulty?: DifficultyId;
  endlessFloor?: number;
  teleportToRoomType?: RoomType;
  gold?: number;
  dust?: number;
  shards?: number;
  chapterSigils?: Partial<Record<DungeonChapterId, number>>;
}

export type CombatEvent =
  | {
      type: 'slash_arc';
      x: number;
      y: number;
      angle: number;
      radius: number;
      arcDeg: number;
      color: number;
      width: number;
      isDouble?: boolean;
      archetype: WeaponArchetype;
      durationSec: number;
      bladeScale?: number;
    }
  | {
      type: 'hit_sparks';
      x: number;
      y: number;
      color: number;
      count: number;
    }
  | {
      type: 'chain_lightning';
      points: Vec2[];
      color: number;
    }
  | {
      type: 'meteor';
      x: number;
      y: number;
      radius: number;
      color: number;
    }
  | {
      type: 'frost_nova';
      x: number;
      y: number;
      radius: number;
    }
  | {
      type: 'explosion';
      x: number;
      y: number;
      radius: number;
      color: number;
    }
  | {
      type: 'damage_number';
      x: number;
      y: number;
      text: string;
      value: number;
      kind: DamageNumberKind;
      color: number;
      scale: number;
    }
  | {
      type: 'footprint';
      x: number;
      y: number;
      kind: FootprintEffectKind;
    }
  | {
      type: 'loot_dropped';
      kind: LootDropKind;
      rarity: RarityTier;
      x: number;
      y: number;
    }
  | {
      type: 'epic_drop_flash';
      color: number;
      rarity: RarityTier;
      itemName: string;
    }
  | {
      type: 'awakening_burst';
      x: number;
      y: number;
      color: number;
      setId: DarkGoldSetId | null;
    }
  | {
      type: 'set_awakening_vfx';
      setId: DarkGoldSetId | null;
      x: number;
      y: number;
      angle: number;
      roomW: number;
      roomH: number;
      durationSec: number;
    }
  | {
      type: 'dragon_breath';
      x: number;
      y: number;
      angle: number;
      stage: DragonStage;
    }
  | {
      type: 'dragon_evolved';
      x: number;
      y: number;
      stage: DragonStage;
      name: string;
    }
  | {
      type: 'blindbox_opened';
      items: ItemInstance[];
      triggeredPity: boolean;
      count: 1 | 10;
    }
  | {
      type: 'slot_enhanced';
      slot: EquipSlot;
      newLevel: number;
    }
  | {
      type: 'chest_opened';
      x: number;
      y: number;
      roomId: string;
    }
  | {
      type: 'boss_spawned';
      bossName: string;
      bossType: EnemyType;
      floor?: number;
    }
  | {
      type: 'chapter_unlocked';
      chapterId: DungeonChapterId | 'endless';
      label: string;
    }
  | {
      type: 'endless_floor_cleared';
      floor: number;
      highestFloor: number;
    }
  | {
      type: 'screen_shake';
      intensity: number;
      duration: number;
    }
  | {
      type: 'hitstop';
      duration: number;
    }
  | {
      type: 'room_changed';
      roomId: string;
      roomIndex: number;
      roomType: RoomType;
      chapterId: DungeonChapterId;
    }
  | {
      type: 'loot_picked';
      kind: LootDropKind;
      rarity: RarityTier;
      label: string;
      item?: ItemInstance;
      amount?: number;
    }
  | {
      type: 'loadout_changed';
      equipment: EquipmentLoadout;
      activeSets: ActiveSetBonus[];
    };

export interface CombatInput {
  moveDir: Vec2;
  manualAttackHeld: boolean;
  aimWorldPos: Vec2 | null;
}

export interface PlayerRuntimeState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  facing: 1 | -1;
  aimAngle: number;
  isMoving: boolean;
  isDodging: boolean;
  invulnerableTimer: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  awakeningActive: boolean;
  awakeningRemaining: number;
  awakeningEnergy: number;
  weaponArchetype: WeaponArchetype;
  bladeScale: number;
  bloodBladeStacks: number;
  whirlwindRemaining: number;
  mode: GameMode;
  nearbyTownStation: TownStationId | null;
  equipment: EquipmentLoadout;
  enhancements: SlotEnhancements;
  stats: PlayerStats;
}

interface DpsLedgerEntry {
  time: number;
  damage: number;
}

const SAVE_SCHEMA_VERSION = 1;
const WALL_MARGIN = 64;
const PLAYER_RADIUS = 20;
const LOOT_GRAVITY = 940;
const DOOR_TRIGGER_RADIUS = 62;
const TREASURE_CHEST_TRIGGER_RADIUS = 105;

let nextEntitySeq = 1;
function makeUid(prefix: string): string {
  nextEntitySeq += 1;
  return `${prefix}_${nextEntitySeq}`;
}

function getDoorWorldPosition(room: DungeonRoom, dir: RoomDirection): Vec2 {
  switch (dir) {
    case 'north':
      return { x: room.width * 0.5, y: 44 };
    case 'south':
      return { x: room.width * 0.5, y: room.height - 44 };
    case 'west':
      return { x: 44, y: room.height * 0.5 };
    case 'east':
      return { x: room.width - 44, y: room.height * 0.5 };
  }
}

function oppositeDirection(dir: RoomDirection): RoomDirection {
  switch (dir) {
    case 'north':
      return 'south';
    case 'south':
      return 'north';
    case 'west':
      return 'east';
    case 'east':
      return 'west';
  }
}

function getEntryPosition(room: DungeonRoom, fromDir: RoomDirection): Vec2 {
  switch (fromDir) {
    case 'north':
      return { x: room.width * 0.5, y: 126 };
    case 'south':
      return { x: room.width * 0.5, y: room.height - 126 };
    case 'west':
      return { x: 130, y: room.height * 0.5 };
    case 'east':
      return { x: room.width - 130, y: room.height * 0.5 };
  }
}

function cloneItem(item: ItemInstance): ItemInstance {
  return {
    ...item,
    affixes: item.affixes.map((a) => ({ ...a })),
    visual: { ...item.visual },
  };
}

/**
 * Pure TypeScript 60FPS ARPG Combat, Town Hub, 5 Themed Chapters, Endless Abyss,
 * 6 Dark Gold Sets, 4-Stage Dragon Pet & Save Serialization Engine.
 * Zero PixiJS or DOM dependencies.
 */
export class CombatSimulation {
  private mode: GameMode = 'town';
  private paused = false;
  private chapterId: DungeonChapterId = 'ch1_goblin_mine';
  private difficulty: DifficultyId = 'normal';
  private endlessFloor = 1;
  private highestEndlessFloor = 0;
  private unlockedChapters: DungeonChapterId[] = ['ch1_goblin_mine'];

  // Equipment, inventory & economy
  private equipment: EquipmentLoadout = createStarterLoadout();
  private enhancements: SlotEnhancements = createDefaultEnhancements();
  private inventory: ItemInstance[] = createStarterInventory();
  private stats: PlayerStats;
  private gold = 88_000;
  private dust = 30;
  private darkGoldShards = 4;
  private chapterSigils: Partial<Record<DungeonChapterId, number>> = {};
  private gamblePity = 0;

  // Player combat toggles
  private autoAttackEnabled = true;
  private autoSkillQEnabled = false;
  private autoFilterRarity: RarityTier | null = null;

  // Player runtime kinematics & status
  private playerX = TOWN_HERO_SPAWN.x;
  private playerY = TOWN_HERO_SPAWN.y;
  private playerVx = 0;
  private playerVy = 0;
  private facing: 1 | -1 = 1;
  private aimAngle = 0;
  private isMoving = false;
  private hp = 340 * HYPER_MIR_STAT_SCALE;
  private shield = 0;
  private maxShield = 0;
  private shieldRefreshTimer = 0;

  // Timers & cooldowns
  private elapsedSec = 0;
  private attackTimer = 0;
  private attackCounter = 0;
  private dodgeCooldown = 0;
  private dodgeTimer = 0;
  private dodgeDirX = 1;
  private dodgeDirY = 0;
  private invulnerableTimer = 0;
  private weaponSkillCooldown = 0;
  private whirlwindRemaining = 0;
  private whirlwindTickTimer = 0;
  private bowBarrageRemaining = 0;
  private bowBarrageTickTimer = 0;

  // Awakening state
  private awakeningEnergy = 55;
  private awakeningActive = false;
  private awakeningRemaining = 0;
  private awakeningTickTimer = 0;
  private activeAwakeningSetId: DarkGoldSetId | null = null;

  // Trigger affix & set proc internal cooldowns
  private icdChainLightning = 0;
  private icdMeteor = 0;
  private icdFrostNova = 0;
  private icdAfterimage = 0;
  private icdLotusCrit = 0;
  private lotusWheelTimer = 2.0;
  private bloodBladeStacks = 0;
  private bloodBladeDecayTimer = 0;
  private footprintTimer = 0;
  private orbitAngle = 0;
  private orbitHitTimers = new Map<string, number>();
  private orbitSwords: OrbitSwordState[] = [];

  // 4-Stage Evolving Dragon Companion Pet
  private dragonPet: DragonPetState = {
    stage: 1,
    name: DRAGON_STAGE_SPECS[1].name,
    level: 1,
    xp: 0,
    xpToNext: 100,
    x: TOWN_HERO_SPAWN.x - 54,
    y: TOWN_HERO_SPAWN.y - 38,
    targetLootId: null,
    breathCooldown: DRAGON_STAGE_SPECS[1].breathCooldown,
    breathTimer: 2.6,
    magicFindBonus: DRAGON_STAGE_SPECS[1].magicFindBonus,
    damageAuraBonus: DRAGON_STAGE_SPECS[1].damageAuraBonus,
    autoLootRadius: DRAGON_STAGE_SPECS[1].autoLootRadius,
  };

  // Dungeon / Town / Endless rooms, entities & event queue
  private rooms: DungeonRoom[] = [];
  private currentRoomIndex = 0;
  private roomLootArchive = new Map<string, LootDropEntity[]>();
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private lootDrops: LootDropEntity[] = [];
  private events: CombatEvent[] = [];
  private doorCooldown = 0.6;
  private roomClearedElapsed = 0;
  private secondsSinceHighDrop = 0;

  // Telemetry & banners
  private dpsLedger: DpsLedgerEntry[] = [];
  private peakDps = 0;
  private totalHits = 0;
  private recentBanners: LootBannerEvent[] = [];
  private runKills = 0;
  private runItemsFound = 0;
  private runGoldEarned = 0;

  constructor(
    chapterId: DungeonChapterId = 'ch1_goblin_mine',
    difficulty: DifficultyId = 'normal',
    initialMode: 'town' | 'dungeon' = 'town',
  ) {
    this.chapterId = chapterId;
    this.difficulty = difficulty;
    this.stats = this.recomputeStats(true);
    if (initialMode === 'dungeon') {
      this.enterDungeon(chapterId, difficulty);
    } else {
      this.enterTown(true);
    }
  }

  /* ==========================================================================
   * PUBLIC QUERY GETTERS
   * ========================================================================== */

  public drainEvents(): CombatEvent[] {
    if (this.events.length === 0) return [];
    const out = this.events;
    this.events = [];
    return out;
  }

  public getProjectiles(): readonly ProjectileEntity[] {
    return this.projectiles;
  }

  public getOrbitSwords(): readonly OrbitSwordState[] {
    return this.orbitSwords;
  }

  public getCurrentRoom(): DungeonRoom {
    return this.rooms[this.currentRoomIndex];
  }

  public getAllRooms(): readonly DungeonRoom[] {
    return this.rooms;
  }

  public getEnemies(): readonly EnemyEntity[] {
    return this.enemies;
  }

  public getLootDrops(): readonly LootDropEntity[] {
    return this.lootDrops;
  }

  public getDragonPet(): DragonPetState {
    return { ...this.dragonPet };
  }

  public isEndlessUnlocked(): boolean {
    return (
      (this.chapterSigils.ch5_dragon_sanctum ?? 0) > 0 ||
      this.highestEndlessFloor > 0
    );
  }

  public getNearbyTownStation(
    customStations: readonly TownStationPoint[] = TOWN_STATIONS,
  ): TownStationId | null {
    if (this.mode !== 'town') return null;
    let best: TownStationId | null = null;
    let bestD = Infinity;
    for (let i = 0; i < customStations.length; i++) {
      const st = customStations[i];
      const d = dist(this.playerX, this.playerY, st.x, st.y);
      if (d <= st.interactRadius && d < bestD) {
        bestD = d;
        best = st.id;
      }
    }
    return best;
  }

  public getPlayerState(): PlayerRuntimeState {
    return {
      x: this.playerX,
      y: this.playerY,
      vx: this.playerVx,
      vy: this.playerVy,
      radius: PLAYER_RADIUS,
      facing: this.facing,
      aimAngle: this.aimAngle,
      isMoving: this.isMoving,
      isDodging: this.dodgeTimer > 0,
      invulnerableTimer: this.invulnerableTimer,
      hp: Math.round(this.hp),
      maxHp: this.stats.maxHp,
      shield: Math.round(this.shield),
      maxShield: Math.round(this.maxShield),
      awakeningActive: this.awakeningActive,
      awakeningRemaining: this.awakeningRemaining,
      awakeningEnergy: Math.round(this.awakeningEnergy),
      weaponArchetype: this.getActiveWeaponArchetype(),
      bladeScale: this.getBladeScale(),
      bloodBladeStacks: this.bloodBladeStacks,
      whirlwindRemaining: this.whirlwindRemaining,
      mode: this.mode,
      nearbyTownStation: this.getNearbyTownStation(),
      equipment: this.equipment,
      enhancements: this.enhancements,
      stats: this.stats,
    };
  }

  /* ==========================================================================
   * SAVE SERIALIZATION (EXPORT / LOAD / RESET)
   * ========================================================================== */

  public exportSaveData(): SaveData {
    const equipmentCopy = createEmptyLoadout();
    for (let i = 0; i < EQUIP_SLOTS.length; i++) {
      const slot = EQUIP_SLOTS[i];
      const item = this.equipment[slot];
      equipmentCopy[slot] = item ? cloneItem(item) : null;
    }

    const enhancementsCopy = createDefaultEnhancements();
    for (let i = 0; i < EQUIP_SLOTS.length; i++) {
      const slot = EQUIP_SLOTS[i];
      enhancementsCopy[slot] = Math.max(0, Math.floor(this.enhancements[slot] ?? 0));
    }

    return {
      version: SAVE_SCHEMA_VERSION,
      savedAt: Date.now(),
      gold: Math.max(0, Math.round(this.gold)),
      dust: Math.max(0, Math.round(this.dust)),
      darkGoldShards: Math.max(0, Math.round(this.darkGoldShards)),
      chapterSigils: { ...this.chapterSigils },
      gamblePity: clamp(Math.round(this.gamblePity), 0, 100),
      highestEndlessFloor: Math.max(0, Math.round(this.highestEndlessFloor)),
      unlockedChapters: [...this.unlockedChapters],
      autoAttackEnabled: this.autoAttackEnabled,
      autoSkillQEnabled: this.autoSkillQEnabled,
      autoFilterRarity: this.autoFilterRarity,
      equipment: equipmentCopy,
      enhancements: enhancementsCopy,
      inventory: this.inventory.slice(0, INVENTORY_CAPACITY).map(cloneItem),
      dragonPet: {
        stage: this.dragonPet.stage,
        level: this.dragonPet.level,
        xp: Math.round(this.dragonPet.xp),
        xpToNext: Math.max(10, Math.round(this.dragonPet.xpToNext)),
        name: this.dragonPet.name,
      },
    };
  }

  public loadSaveData(save: SaveData): void {
    this.gold = Math.max(0, Math.round(Number(save.gold) || 0));
    this.dust = Math.max(0, Math.round(Number(save.dust) || 0));
    this.darkGoldShards = Math.max(0, Math.round(Number(save.darkGoldShards) || 0));
    this.gamblePity = clamp(Math.round(Number(save.gamblePity) || 0), 0, 100);
    this.highestEndlessFloor = Math.max(
      0,
      Math.round(Number(save.highestEndlessFloor) || 0),
    );
    this.chapterSigils = {};
    if (save.chapterSigils && typeof save.chapterSigils === 'object') {
      for (let i = 0; i < CHAPTER_ORDER.length; i++) {
        const ch = CHAPTER_ORDER[i];
        const val = Number(save.chapterSigils[ch] ?? 0);
        if (val > 0) this.chapterSigils[ch] = Math.round(val);
      }
    }

    const validUnlocked = new Set<DungeonChapterId>(['ch1_goblin_mine']);
    if (Array.isArray(save.unlockedChapters)) {
      for (let i = 0; i < save.unlockedChapters.length; i++) {
        const ch = save.unlockedChapters[i];
        if (CHAPTER_ORDER.includes(ch)) {
          validUnlocked.add(ch);
        }
      }
    }
    this.unlockedChapters = CHAPTER_ORDER.filter((ch) => validUnlocked.has(ch));

    this.autoAttackEnabled =
      typeof save.autoAttackEnabled === 'boolean' ? save.autoAttackEnabled : true;
    this.autoSkillQEnabled =
      typeof save.autoSkillQEnabled === 'boolean' ? save.autoSkillQEnabled : false;
    this.autoFilterRarity =
      save.autoFilterRarity && RARITY_ORDER.includes(save.autoFilterRarity)
        ? save.autoFilterRarity
        : null;

    // Hydrate equipment & enhancements cleanly (auto-upgrading pre-hyper-Mir legacy saves!)
    let sawLegacySave = false;
    const nextEquip = createEmptyLoadout();
    const nextEnh = createDefaultEnhancements();
    for (let i = 0; i < EQUIP_SLOTS.length; i++) {
      const slot = EQUIP_SLOTS[i];
      const loadedItem = save.equipment?.[slot] ?? null;
      if (loadedItem && loadedItem.uid && loadedItem.visual) {
        const { item: upgraded, wasLegacy } = upgradeLegacySaveItem(cloneItem(loadedItem));
        if (wasLegacy) sawLegacySave = true;
        nextEquip[slot] = upgraded;
      }
      nextEnh[slot] = Math.max(0, Math.floor(Number(save.enhancements?.[slot] ?? 0)));
    }
    this.equipment = nextEquip;
    this.enhancements = nextEnh;

    // Hydrate inventory (auto-upgrading pre-hyper-Mir legacy items!)
    const loadedBag: ItemInstance[] = [];
    if (Array.isArray(save.inventory)) {
      for (let i = 0; i < Math.min(save.inventory.length, INVENTORY_CAPACITY); i++) {
        const it = save.inventory[i];
        if (it && it.uid && it.visual) {
          const { item: upgraded, wasLegacy } = upgradeLegacySaveItem(cloneItem(it));
          if (wasLegacy) sawLegacySave = true;
          loadedBag.push(upgraded);
        }
      }
    }
    this.inventory = loadedBag;

    if (sawLegacySave && this.gold > 0 && this.gold < 50_000) {
      this.gold = Math.max(88_000, this.gold * HYPER_MIR_GOLD_SCALE);
    }

    // Hydrate 4-stage Divine Beast Pet
    const rawStage = Number(save.dragonPet?.stage ?? 1);
    const stage: DragonStage =
      rawStage >= 4 ? 4 : rawStage === 3 ? 3 : rawStage === 2 ? 2 : 1;
    const spec = DRAGON_STAGE_SPECS[stage];
    this.dragonPet = {
      stage,
      name: resolveUpgradedDragonPetName(stage, save.dragonPet?.name),
      level: Math.max(spec.requiredLevel, Math.floor(Number(save.dragonPet?.level ?? 1))),
      xp: Math.max(0, Math.round(Number(save.dragonPet?.xp ?? 0))),
      xpToNext: Math.max(50, Math.round(Number(save.dragonPet?.xpToNext ?? 100))),
      x: TOWN_HERO_SPAWN.x - 58,
      y: TOWN_HERO_SPAWN.y - 40,
      targetLootId: null,
      breathCooldown: spec.breathCooldown,
      breathTimer: 2.4,
      magicFindBonus: spec.magicFindBonus,
      damageAuraBonus: spec.damageAuraBonus,
      autoLootRadius: spec.autoLootRadius,
    };

    this.chapterId = this.unlockedChapters[0] ?? 'ch1_goblin_mine';
    this.enterTown(true);
    this.pushBanner('系统：存档已加载，欢迎回到[盟重省·土城安全区](330,330)！', 'orange');
  }

  public resetSaveData(): void {
    this.chapterId = 'ch1_goblin_mine';
    this.difficulty = 'normal';
    this.endlessFloor = 1;
    this.highestEndlessFloor = 0;
    this.unlockedChapters = ['ch1_goblin_mine'];
    this.equipment = createStarterLoadout();
    this.enhancements = createDefaultEnhancements();
    this.inventory = createStarterInventory();
    this.gold = 88_000;
    this.dust = 30;
    this.darkGoldShards = 4;
    this.chapterSigils = {};
    this.gamblePity = 0;
    this.autoAttackEnabled = true;
    this.autoSkillQEnabled = false;
    this.autoFilterRarity = null;
    this.awakeningEnergy = 55;
    this.dragonPet = {
      stage: 1,
      name: DRAGON_STAGE_SPECS[1].name,
      level: 1,
      xp: 0,
      xpToNext: 100,
      x: TOWN_HERO_SPAWN.x - 58,
      y: TOWN_HERO_SPAWN.y - 40,
      targetLootId: null,
      breathCooldown: DRAGON_STAGE_SPECS[1].breathCooldown,
      breathTimer: 2.6,
      magicFindBonus: DRAGON_STAGE_SPECS[1].magicFindBonus,
      damageAuraBonus: DRAGON_STAGE_SPECS[1].damageAuraBonus,
      autoLootRadius: DRAGON_STAGE_SPECS[1].autoLootRadius,
    };
    this.enterTown(true);
    this.pushBanner('系统：已重置为全新角色，上线赠送 88,000 元宝福利！', 'blue');
  }

  /* ==========================================================================
   * SCENE TRANSITIONS: SAFE TOWN HUB <-> 5 CHAPTER DUNGEONS <-> ENDLESS ABYSS
   * ========================================================================== */

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public setAutoAttack(enabled: boolean): void {
    this.autoAttackEnabled = enabled;
  }

  public setAutoSkillQ(enabled: boolean): void {
    this.autoSkillQEnabled = enabled;
  }

  public setAutoFilterRarity(rarity: RarityTier | null): void {
    this.autoFilterRarity = rarity;
  }

  public enterTown(isInitialBoot = false): void {
    const wasCombat = !isInitialBoot && this.mode !== 'town';
    this.collectAllActiveLoot();

    this.mode = 'town';
    this.rooms = [generateTownRoom()];
    this.currentRoomIndex = 0;
    this.roomLootArchive.clear();
    this.projectiles = [];
    this.lootDrops = [];
    this.orbitHitTimers.clear();
    this.dpsLedger = [];
    this.peakDps = 0;
    this.totalHits = 0;
    this.bloodBladeStacks = 0;
    this.whirlwindRemaining = 0;
    this.bowBarrageRemaining = 0;
    this.awakeningActive = false;
    this.awakeningRemaining = 0;
    this.activeAwakeningSetId = null;
    this.dodgeCooldown = 0;
    this.dodgeTimer = 0;
    this.weaponSkillCooldown = 0;
    this.invulnerableTimer = 0.4;

    this.stats = this.recomputeStats(true);
    this.hp = this.stats.maxHp;
    this.shield = this.maxShield;

    this.playerX = TOWN_HERO_SPAWN.x;
    this.playerY = TOWN_HERO_SPAWN.y;
    this.facing = 1;
    this.aimAngle = 0;
    this.dragonPet.x = this.playerX - 58;
    this.dragonPet.y = this.playerY - 40;

    this.enemies = [createTownTrainingDummy()];

    const townRoom = this.rooms[0];
    this.events.push({
      type: 'room_changed',
      roomId: townRoom.id,
      roomIndex: 0,
      roomType: 'town',
      chapterId: this.chapterId,
    });
    this.emitLoadoutChanged();

    if (wasCombat) {
      this.pushBanner('系统：安全返回[盟重省·土城安全区](330,330)，打金战利品 100% 入仓！', 'orange');
    }
  }

  public enterDungeon(
    chapterId: DungeonChapterId = this.chapterId,
    difficulty: DifficultyId = this.difficulty,
  ): void {
    this.collectAllActiveLoot();
    this.chapterId = chapterId;
    this.difficulty = difficulty;
    this.mode = 'dungeon';
    this.rooms = generateChapterDungeon(chapterId, difficulty);
    this.currentRoomIndex = 0;
    this.roomLootArchive.clear();
    this.enemies = [];
    this.projectiles = [];
    this.lootDrops = [];
    this.orbitHitTimers.clear();
    this.dpsLedger = [];
    this.peakDps = 0;
    this.totalHits = 0;
    this.runKills = 0;
    this.runItemsFound = 0;
    this.runGoldEarned = 0;
    this.elapsedSec = 0;
    this.secondsSinceHighDrop = 0;
    this.bloodBladeStacks = 0;
    this.bloodBladeDecayTimer = 0;
    this.whirlwindRemaining = 0;
    this.bowBarrageRemaining = 0;
    this.awakeningActive = false;
    this.awakeningRemaining = 0;
    this.activeAwakeningSetId = null;
    this.awakeningEnergy = Math.max(this.awakeningEnergy, 45);
    this.dodgeCooldown = 0;
    this.dodgeTimer = 0;
    this.weaponSkillCooldown = 0;
    this.invulnerableTimer = 0.6;
    this.doorCooldown = 0.6;

    this.stats = this.recomputeStats(true);
    this.hp = this.stats.maxHp;

    const startRoom = this.rooms[0];
    this.playerX = 240;
    this.playerY = startRoom.height * 0.5;
    this.dragonPet.x = this.playerX - 54;
    this.dragonPet.y = this.playerY - 38;

    this.enterRoom(0, null, true);
    this.emitLoadoutChanged();
    const chMeta = CHAPTER_CONFIG[chapterId];
    const diffMeta = DIFFICULTY_CONFIG[difficulty];
    this.pushBanner(`系统：盟重老兵传送至【${chMeta.name} · ${diffMeta.label}】！`, 'purple');
  }

  public restartDungeon(
    chapterId: DungeonChapterId = this.chapterId,
    difficulty: DifficultyId = this.difficulty,
  ): void {
    if (this.mode === 'endless') {
      this.enterEndless(1);
    } else {
      this.enterDungeon(chapterId, difficulty);
    }
  }

  public enterEndless(startFloor = 1): void {
    this.collectAllActiveLoot();
    this.mode = 'endless';
    this.endlessFloor = Math.max(1, Math.floor(startFloor));
    this.roomLootArchive.clear();
    this.projectiles = [];
    this.lootDrops = [];
    this.orbitHitTimers.clear();
    this.dpsLedger = [];
    this.peakDps = 0;
    this.totalHits = 0;
    this.runKills = 0;
    this.runItemsFound = 0;
    this.runGoldEarned = 0;
    this.elapsedSec = 0;
    this.secondsSinceHighDrop = 0;
    this.bloodBladeStacks = 0;
    this.whirlwindRemaining = 0;
    this.bowBarrageRemaining = 0;
    this.awakeningActive = false;
    this.awakeningRemaining = 0;
    this.activeAwakeningSetId = null;
    this.awakeningEnergy = Math.max(this.awakeningEnergy, 60);
    this.dodgeCooldown = 0;
    this.dodgeTimer = 0;
    this.weaponSkillCooldown = 0;
    this.invulnerableTimer = 0.7;

    this.stats = this.recomputeStats(true);
    this.hp = this.stats.maxHp;
    this.shield = this.maxShield;

    this.loadEndlessArenaFloor(this.endlessFloor);
    this.emitLoadoutChanged();
  }

  public advanceEndlessFloor(): void {
    if (this.mode !== 'endless') {
      this.enterEndless(1);
      return;
    }
    this.collectAllActiveLoot();
    this.endlessFloor += 1;
    this.hp = Math.min(this.stats.maxHp, this.hp + Math.round(this.stats.maxHp * 0.35));
    this.loadEndlessArenaFloor(this.endlessFloor);
  }

  private loadEndlessArenaFloor(floorNumber: number): void {
    const arena = generateEndlessFloor(floorNumber);
    this.rooms = [arena];
    this.currentRoomIndex = 0;
    this.projectiles = [];
    this.enemies = [];
    this.roomClearedElapsed = 0;
    this.doorCooldown = 0.8;

    this.playerX = arena.width * 0.5;
    this.playerY = arena.height - 140;
    this.facing = 1;
    this.aimAngle = -Math.PI * 0.5;
    this.dragonPet.x = this.playerX - 54;
    this.dragonPet.y = this.playerY + 30;

    arena.currentWave = 1;
    this.enemies = spawnEndlessWaveEnemies(arena, 0, floorNumber, this.difficulty);

    this.events.push({
      type: 'room_changed',
      roomId: arena.id,
      roomIndex: arena.index,
      roomType: 'endless_arena',
      chapterId: 'ch5_dragon_sanctum',
    });

    const boss = this.enemies.find((e) => e.tier === 'boss');
    if (boss) {
      this.events.push({
        type: 'boss_spawned',
        bossName: boss.name,
        bossType: boss.type,
        floor: floorNumber,
      });
      this.pushBanner(
        `警告：${ENDLESS_CHAPTER_NAME} B${floorNumber}层 · 终极教主【${boss.name}】降临！`,
        'red',
      );
    } else {
      this.pushBanner(
        `系统：踏入【${ENDLESS_CHAPTER_NAME} · 第 B${floorNumber} 层】，百倍爆率激活！`,
        'purple',
      );
    }
  }

  /* ==========================================================================
   * TOWN ECONOMY ACTIONS
   * ========================================================================== */

  public enhanceSlot(slot: EquipSlot, times: 1 | 5 = 1): EnhanceSlotResult {
    let upgraded = 0;
    let spentGold = 0;
    let spentDust = 0;

    for (let i = 0; i < times; i++) {
      const currentLvl = this.enhancements[slot] ?? 0;
      const cost = getSlotEnhanceCost(currentLvl);
      if (this.gold < cost.gold || this.dust < cost.dust) {
        break;
      }
      this.gold -= cost.gold;
      this.dust -= cost.dust;
      spentGold += cost.gold;
      spentDust += cost.dust;
      this.enhancements[slot] = currentLvl + 1;
      upgraded += 1;
    }

    const newLevel = this.enhancements[slot] ?? 0;
    if (upgraded > 0) {
      const hpRatio = this.stats.maxHp > 0 ? this.hp / this.stats.maxHp : 1;
      this.stats = this.recomputeStats(false);
      this.hp = clamp(Math.round(this.stats.maxHp * hpRatio), 1, this.stats.maxHp);
      this.events.push({
        type: 'slot_enhanced',
        slot,
        newLevel,
      });
      this.events.push({
        type: 'hit_sparks',
        x: this.playerX,
        y: this.playerY - 12,
        color: 0xfbbf24,
        count: 14,
      });
      this.emitLoadoutChanged();
    }

    return { upgraded, newLevel, spentGold, spentDust };
  }

  public openBlindBox(
    count: 1 | 10,
    targetSlot: EquipSlot | null = null,
  ): BlindBoxRollResult | null {
    const ilvl = this.getCurrentBaseItemLevel() + 4;
    const cost = getBlindBoxCost(count, targetSlot, ilvl);
    if (this.gold < cost.gold) {
      return null;
    }

    this.gold -= cost.gold;
    const result = rollBlindBox({
      count,
      currentPity: this.gamblePity,
      itemLevel: ilvl,
      targetSlot,
      magicFind: this.stats.magicFind,
    });
    this.gamblePity = result.newPity;

    for (let i = 0; i < result.items.length; i++) {
      this.addItemToInventory(result.items[i]);
    }

    this.events.push({
      type: 'blindbox_opened',
      items: [...result.items],
      triggeredPity: result.triggeredPity,
      count,
    });

    if (
      result.highestRarity === 'red' ||
      result.highestRarity === 'darkgold'
    ) {
      const best = result.items.find(
        (it) => it.rarity === result.highestRarity,
      );
      this.events.push({
        type: 'epic_drop_flash',
        color: RARITY_CONFIG[result.highestRarity].colorInt,
        rarity: result.highestRarity,
        itemName: best?.name ?? '开天十彩神装',
      });
      this.events.push({ type: 'screen_shake', intensity: 10, duration: 0.3 });
      this.pushBanner(
        `系统：(*) 恭喜：天关元宝寻宝爆出极品神装《${best?.name ?? '开天十彩神装'}》！`,
        result.highestRarity,
      );
    }

    return result;
  }

  public craftDarkGoldPiece(
    setId: DarkGoldSetId,
    slot: EquipSlot,
  ): ItemInstance | null {
    const cost = getDarkGoldCraftCost(setId);
    if (this.darkGoldShards < cost.shards || this.gold < cost.gold) {
      return null;
    }
    const ilvl = this.getCurrentBaseItemLevel() + 6;
    const crafted = craftDarkGoldSetPiece(setId, slot, ilvl);
    if (!crafted) return null;

    this.darkGoldShards -= cost.shards;
    this.gold -= cost.gold;
    this.addItemToInventory(crafted);

    this.events.push({
      type: 'epic_drop_flash',
      color: RARITY_CONFIG.darkgold.colorInt,
      rarity: 'darkgold',
      itemName: crafted.name,
    });
    this.events.push({ type: 'screen_shake', intensity: 9, duration: 0.28 });
    this.pushBanner(
      `系统：(*) 恭喜：使用特戒神装合成炉成功合成了《${crafted.name}》！`,
      'darkgold',
    );
    return crafted;
  }

  public feedItemToDragon(uid: string): FeedDragonResult {
    const idx = this.inventory.findIndex((it) => it.uid === uid);
    if (idx === -1) {
      return { count: 0, xpGained: 0, evolved: false, newStage: this.dragonPet.stage };
    }
    const item = this.inventory[idx];
    if (item.locked) {
      return { count: 0, xpGained: 0, evolved: false, newStage: this.dragonPet.stage };
    }

    this.inventory.splice(idx, 1);
    const prevStage = this.dragonPet.stage;
    const xp = getItemDragonXp(item);
    this.gold += item.sellValue;
    this.dust += item.dustValue;
    this.darkGoldShards += getItemSalvageShards(item);
    this.feedDragonXp(xp);

    return {
      count: 1,
      xpGained: xp,
      evolved: this.dragonPet.stage > prevStage,
      newStage: this.dragonPet.stage,
    };
  }

  public feedDragonJunk(maxRarity: RarityTier = 'blue'): FeedDragonResult {
    const threshold = RARITY_RANK[maxRarity];
    const prevStage = this.dragonPet.stage;
    let count = 0;
    let totalXp = 0;

    for (let i = this.inventory.length - 1; i >= 0; i--) {
      const item = this.inventory[i];
      if (!item.locked && RARITY_RANK[item.rarity] <= threshold) {
        this.inventory.splice(i, 1);
        this.gold += item.sellValue;
        this.dust += item.dustValue;
        this.darkGoldShards += getItemSalvageShards(item);
        totalXp += getItemDragonXp(item);
        count += 1;
      }
    }

    if (totalXp > 0) {
      this.feedDragonXp(totalXp);
    }

    return {
      count,
      xpGained: totalXp,
      evolved: this.dragonPet.stage > prevStage,
      newStage: this.dragonPet.stage,
    };
  }

  /* ==========================================================================
   * DETERMINISTIC QA HELPERS (EXPOSED ONLY FOR AUTOMATED QA BRIDGE)
   * ========================================================================== */

  public debugGrantPhase2DemoKit(opts: Phase2DemoKitOptions = {}): void {
    if (opts.gold !== undefined) this.gold = Math.max(this.gold, opts.gold);
    if (opts.dust !== undefined) this.dust = Math.max(this.dust, opts.dust);
    if (opts.shards !== undefined) {
      this.darkGoldShards = Math.max(this.darkGoldShards, opts.shards);
    }

    if (opts.setId) {
      const def = DARKGOLD_SET_DEFINITIONS[opts.setId];
      const setMeta = DARKGOLD_SET_META[opts.setId];
      let sourceMinIlvl = this.getCurrentBaseItemLevel();
      for (let c = 0; c < setMeta.sourceChapters.length; c++) {
        sourceMinIlvl = Math.max(
          sourceMinIlvl,
          CHAPTER_CONFIG[setMeta.sourceChapters[c]].baseItemLevel,
        );
      }
      const ilvl = sourceMinIlvl + 8;
      for (let i = 0; i < def.slots.length; i++) {
        const slot = def.slots[i];
        const piece = craftDarkGoldSetPiece(opts.setId, slot, ilvl);
        if (!piece) continue;
        if (opts.equipSet !== false) {
          const prev = this.equipment[slot];
          this.equipment[slot] = piece;
          if (prev) this.addItemToInventory(prev);
        } else {
          this.addItemToInventory(piece);
        }
      }
    }

    if (opts.dragonStage !== undefined && opts.dragonStage > this.dragonPet.stage) {
      const targetSpec = DRAGON_STAGE_SPECS[opts.dragonStage];
      this.dragonPet.level = Math.max(this.dragonPet.level, targetSpec.requiredLevel);
      this.dragonPet.stage = opts.dragonStage;
      this.dragonPet.name = targetSpec.name;
      this.dragonPet.autoLootRadius = targetSpec.autoLootRadius;
      this.dragonPet.breathCooldown = targetSpec.breathCooldown;
      this.dragonPet.magicFindBonus = targetSpec.magicFindBonus;
      this.dragonPet.damageAuraBonus = targetSpec.damageAuraBonus;
      this.events.push({
        type: 'dragon_evolved',
        x: this.dragonPet.x,
        y: this.dragonPet.y,
        stage: this.dragonPet.stage,
        name: this.dragonPet.name,
      });
    }

    if (opts.fillAwakening) {
      this.awakeningEnergy = AWAKENING_MAX_ENERGY;
      this.awakeningActive = false;
      this.awakeningRemaining = 0;
    }

    this.stats = this.recomputeStats(true);
    this.hp = this.stats.maxHp;
    this.shield = this.maxShield;
    this.emitLoadoutChanged();
  }

  public debugSetPhase3State(opts: Phase3DebugStateOptions = {}): void {
    if (opts.gold !== undefined) this.gold = Math.max(0, Math.round(opts.gold));
    if (opts.dust !== undefined) this.dust = Math.max(0, Math.round(opts.dust));
    if (opts.shards !== undefined) {
      this.darkGoldShards = Math.max(0, Math.round(opts.shards));
    }
    if (opts.chapterSigils) {
      this.chapterSigils = { ...this.chapterSigils, ...opts.chapterSigils };
    }
    if (opts.unlockAllChapters) {
      this.unlockedChapters = [...CHAPTER_ORDER];
      this.chapterSigils.ch5_dragon_sanctum = Math.max(
        1,
        this.chapterSigils.ch5_dragon_sanctum ?? 0,
      );
    } else if (opts.unlockedChapters) {
      const set = new Set<DungeonChapterId>(['ch1_goblin_mine', ...opts.unlockedChapters]);
      this.unlockedChapters = CHAPTER_ORDER.filter((c) => set.has(c));
    }
    if (opts.highestEndlessFloor !== undefined) {
      this.highestEndlessFloor = Math.max(0, Math.floor(opts.highestEndlessFloor));
    }
    if (opts.difficulty) {
      this.difficulty = opts.difficulty;
    }

    if (opts.endlessFloor !== undefined) {
      this.enterEndless(opts.endlessFloor);
      return;
    }

    if (opts.chapterId) {
      this.enterDungeon(opts.chapterId, opts.difficulty ?? this.difficulty);
    }

    if (opts.teleportToRoomType && this.mode === 'dungeon') {
      const idx = this.rooms.findIndex((r) => r.type === opts.teleportToRoomType);
      if (idx !== -1) {
        this.enterRoom(idx, 'west', false);
      }
    }
  }

  /* ==========================================================================
   * EQUIPMENT, INVENTORY & TEST BURST
   * ========================================================================== */

  public equipItem(uid: string): boolean {
    const idx = this.inventory.findIndex((it) => it.uid === uid);
    if (idx === -1) return false;
    const item = this.inventory[idx];
    const prev = this.equipment[item.slot];
    this.equipment[item.slot] = item;
    if (prev) {
      this.inventory[idx] = prev;
    } else {
      this.inventory.splice(idx, 1);
    }

    const hpRatio = this.stats.maxHp > 0 ? this.hp / this.stats.maxHp : 1;
    this.stats = this.recomputeStats(false);
    this.hp = clamp(Math.round(this.stats.maxHp * hpRatio), 1, this.stats.maxHp);
    this.emitLoadoutChanged();
    return true;
  }

  public unequipSlot(slot: EquipSlot): boolean {
    const equipped = this.equipment[slot];
    if (!equipped) return false;
    if (this.inventory.length >= INVENTORY_CAPACITY) return false;

    this.equipment[slot] = null;
    this.inventory.unshift(equipped);
    const hpRatio = this.stats.maxHp > 0 ? this.hp / this.stats.maxHp : 1;
    this.stats = this.recomputeStats(false);
    this.hp = clamp(Math.round(this.stats.maxHp * hpRatio), 1, this.stats.maxHp);
    this.emitLoadoutChanged();
    return true;
  }

  public equipBestAll(): number {
    let upgradedCount = 0;
    for (let s = 0; s < EQUIP_SLOTS.length; s++) {
      const slot = EQUIP_SLOTS[s];
      let bestIdx = -1;
      let bestScore = this.equipment[slot]?.powerScore ?? -1;

      for (let i = 0; i < this.inventory.length; i++) {
        const cand = this.inventory[i];
        if (cand.slot === slot && cand.powerScore > bestScore) {
          bestScore = cand.powerScore;
          bestIdx = i;
        }
      }

      if (bestIdx !== -1) {
        const item = this.inventory[bestIdx];
        const prev = this.equipment[slot];
        this.equipment[slot] = item;
        if (prev) {
          this.inventory[bestIdx] = prev;
        } else {
          this.inventory.splice(bestIdx, 1);
        }
        upgradedCount += 1;
      }
    }

    if (upgradedCount > 0) {
      const hpRatio = this.stats.maxHp > 0 ? this.hp / this.stats.maxHp : 1;
      this.stats = this.recomputeStats(false);
      this.hp = clamp(Math.round(this.stats.maxHp * hpRatio), 1, this.stats.maxHp);
      this.emitLoadoutChanged();
    }
    return upgradedCount;
  }

  public quickEquipBestUpgrade(): boolean {
    let bestItem: ItemInstance | null = null;
    let bestGain = 0;
    for (let i = 0; i < this.inventory.length; i++) {
      const it = this.inventory[i];
      const currentScore = this.equipment[it.slot]?.powerScore ?? 0;
      const gain = it.powerScore - currentScore;
      if (gain > bestGain) {
        bestGain = gain;
        bestItem = it;
      }
    }
    return bestItem ? this.equipItem(bestItem.uid) : false;
  }

  public salvageItem(uid: string): boolean {
    const idx = this.inventory.findIndex((it) => it.uid === uid);
    if (idx === -1) return false;
    const item = this.inventory[idx];
    if (item.locked) return false;
    this.inventory.splice(idx, 1);
    this.applySalvageReward(item);
    return true;
  }

  public salvageBelowRarity(maxRarity: RarityTier): number {
    const threshold = RARITY_RANK[maxRarity];
    let count = 0;
    for (let i = this.inventory.length - 1; i >= 0; i--) {
      const item = this.inventory[i];
      if (!item.locked && RARITY_RANK[item.rarity] <= threshold) {
        this.inventory.splice(i, 1);
        this.applySalvageReward(item);
        count += 1;
      }
    }
    return count;
  }

  public spawnTestLootBurst(): void {
    const ilvl = this.getCurrentBaseItemLevel() + 4;
    const showcaseSlots: {
      rarity: RarityTier;
      slot?: EquipSlot;
      weaponArchetype?: WeaponArchetype;
      setId?: DarkGoldSetId;
    }[] = [
      { rarity: 'white', slot: 'boots' },
      { rarity: 'green', slot: 'offhand' },
      { rarity: 'blue', slot: 'helmet' },
      { rarity: 'purple', slot: 'armor' },
      { rarity: 'orange', slot: 'weapon', weaponArchetype: 'saber' },
      { rarity: 'red', slot: 'weapon', weaponArchetype: 'doublesaber' },
      {
        rarity: 'darkgold',
        slot: 'wings',
        setId: pickRandom([
          'dragon_sovereign',
          'astral_saber',
          'celestial_lotus',
          'greed_dragon',
        ]),
      },
      {
        rarity: 'darkgold',
        slot: 'weapon',
        setId: pickRandom(['astral_saber', 'dragon_sovereign', 'celestial_lotus']),
      },
    ];

    for (let i = 0; i < showcaseSlots.length; i++) {
      const spec = showcaseSlots[i];
      const angle = (i / showcaseSlots.length) * TWO_PI - Math.PI * 0.5;
      const item = generateItem({
        itemLevel: ilvl,
        rarity: spec.rarity,
        slot: spec.slot,
        weaponArchetype: spec.weaponArchetype,
        setId: spec.setId,
      });
      this.spawnLootDrop({
        kind: 'item',
        x: this.playerX,
        y: this.playerY,
        vx: Math.cos(angle) * randRange(130, 210),
        vy: Math.sin(angle) * randRange(110, 180),
        rarity: item.rarity,
        item,
      });
    }

    this.pushBanner('提示：皇冠宝库开启，满屏十彩刺影光柱大爆出！', 'darkgold');
    this.events.push({ type: 'screen_shake', intensity: 8, duration: 0.25 });
  }

  /* ==========================================================================
   * COMBAT SKILLS: DODGE, WEAPON Q SKILL & 6 DARK GOLD SET AWAKENING ULTIMATES
   * ========================================================================== */

  public triggerDodge(moveDir?: Vec2): boolean {
    if (this.dodgeCooldown > 0 || this.dodgeTimer > 0) return false;
    const dx = moveDir?.x ?? this.playerVx;
    const dy = moveDir?.y ?? this.playerVy;
    const len = Math.hypot(dx, dy);
    if (len > 0.05) {
      this.dodgeDirX = dx / len;
      this.dodgeDirY = dy / len;
    } else {
      this.dodgeDirX = Math.cos(this.aimAngle);
      this.dodgeDirY = Math.sin(this.aimAngle);
    }

    this.dodgeTimer = 0.22;
    this.invulnerableTimer = Math.max(this.invulnerableTimer, DODGE_IFRAME_SEC);
    this.dodgeCooldown = Math.max(0.55, DODGE_COOLDOWN_SEC * (1 - this.stats.cdr));
    this.events.push({
      type: 'hit_sparks',
      x: this.playerX,
      y: this.playerY,
      color: this.getWeaponTrailColor(),
      count: 10,
    });
    this.events.push({
      type: 'footprint',
      x: this.playerX,
      y: this.playerY,
      kind: this.resolveFootprintKind() === 'none' ? 'plasma' : this.resolveFootprintKind(),
    });
    return true;
  }

  public triggerWeaponSkill(aimWorldPos?: Vec2 | null): boolean {
    if (this.weaponSkillCooldown > 0) return false;
    const arch = this.getActiveWeaponArchetype();
    const meta = WEAPON_ARCHETYPE_META[arch];
    this.weaponSkillCooldown = Math.max(
      1.6,
      meta.skillCooldownSec * (1 - this.stats.cdr),
    );

    const target = this.findNearestEnemy(520);
    let skillAngle = this.aimAngle;
    if (aimWorldPos) {
      skillAngle = angleBetween(this.playerX, this.playerY, aimWorldPos.x, aimWorldPos.y);
    } else if (target) {
      skillAngle = angleBetween(this.playerX, this.playerY, target.x, target.y);
    }
    this.aimAngle = skillAngle;
    this.facing = Math.cos(skillAngle) >= 0 ? 1 : -1;

    const color = this.getWeaponTrailColor();
    const baseHit = this.computeBaseHitDamage();
    const scale = this.getBladeScale();

    switch (arch) {
      case 'saber': {
        const offsets = [-0.22, 0.22];
        for (let i = 0; i < offsets.length; i++) {
          const ang = skillAngle + offsets[i];
          this.spawnPlayerProjectile({
            x: this.playerX + Math.cos(ang) * 26,
            y: this.playerY + Math.sin(ang) * 26,
            angle: ang,
            speed: 680,
            radius: 34,
            damage: baseHit * 2.4,
            color,
            style: 'wave',
            pierce: 14,
            homing: false,
            maxAge: 1.05,
          });
          this.events.push({
            type: 'slash_arc',
            x: this.playerX,
            y: this.playerY,
            angle: ang,
            radius: Math.round(this.stats.attackRange * 1.35 * scale),
            arcDeg: 160,
            color,
            width: 44,
            archetype: arch,
            durationSec: 0.26,
            bladeScale: scale * 1.15,
          });
        }
        this.events.push({ type: 'screen_shake', intensity: 6, duration: 0.16 });
        break;
      }

      case 'doublesaber': {
        this.whirlwindRemaining = 2.5;
        this.whirlwindTickTimer = 0;
        this.events.push({
          type: 'slash_arc',
          x: this.playerX,
          y: this.playerY,
          angle: skillAngle,
          radius: Math.round(this.stats.attackRange * 1.45 * scale),
          arcDeg: 360,
          color,
          width: 48,
          isDouble: true,
          archetype: arch,
          durationSec: 0.3,
          bladeScale: scale * 1.2,
        });
        this.events.push({ type: 'screen_shake', intensity: 7, duration: 0.2 });
        break;
      }

      case 'greatsword': {
        const reach = Math.round(this.stats.attackRange * 1.45 * scale);
        this.events.push({
          type: 'slash_arc',
          x: this.playerX,
          y: this.playerY,
          angle: skillAngle,
          radius: reach,
          arcDeg: 240,
          color: 0xff5a1f,
          width: 58,
          archetype: arch,
          durationSec: 0.34,
          bladeScale: scale * 1.25,
        });
        for (let i = 1; i <= 3; i++) {
          const ex = this.playerX + Math.cos(skillAngle) * (i * 105);
          const ey = this.playerY + Math.sin(skillAngle) * (i * 105);
          this.events.push({
            type: 'explosion',
            x: ex,
            y: ey,
            radius: 112,
            color: 0xff5a1f,
          });
          this.damageEnemiesInCircle(ex, ey, 118, baseHit * 2.75, {
            burnDps: baseHit * 0.55,
            burnSec: 3.0,
            knockback: 180,
            sourceX: this.playerX,
            sourceY: this.playerY,
          });
        }
        this.events.push({ type: 'screen_shake', intensity: 11, duration: 0.28 });
        this.events.push({ type: 'hitstop', duration: HITSTOP_DURATION_SEC });
        break;
      }

      case 'hammer': {
        const room = this.getCurrentRoom();
        const leapDist = target
          ? Math.min(200, dist(this.playerX, this.playerY, target.x, target.y))
          : 165;
        this.playerX = clamp(
          this.playerX + Math.cos(skillAngle) * leapDist,
          WALL_MARGIN,
          room.width - WALL_MARGIN,
        );
        this.playerY = clamp(
          this.playerY + Math.sin(skillAngle) * leapDist,
          WALL_MARGIN,
          room.height - WALL_MARGIN,
        );
        this.invulnerableTimer = Math.max(this.invulnerableTimer, 0.35);
        this.events.push({
          type: 'explosion',
          x: this.playerX,
          y: this.playerY,
          radius: 185,
          color: 0x818cf8,
        });
        this.events.push({
          type: 'slash_arc',
          x: this.playerX,
          y: this.playerY,
          angle: skillAngle,
          radius: 170,
          arcDeg: 360,
          color: 0xa5b4fc,
          width: 46,
          archetype: arch,
          durationSec: 0.3,
          bladeScale: scale * 1.2,
        });
        this.damageEnemiesInCircle(this.playerX, this.playerY, 190, baseHit * 3.1, {
          stunSec: 1.2,
          knockback: 220,
          sourceX: this.playerX,
          sourceY: this.playerY,
          damageKind: 'lightning',
        });
        this.triggerChainLightningFrom(this.playerX, this.playerY, baseHit * 1.5, 6);
        this.events.push({ type: 'screen_shake', intensity: 12, duration: 0.3 });
        break;
      }

      case 'staff': {
        const aliveEnemies = this.enemies.filter((e) => e.alive);
        for (let i = 0; i < 4; i++) {
          let mx: number;
          let my: number;
          if (aliveEnemies.length > 0) {
            const pick = aliveEnemies[i % aliveEnemies.length];
            mx = pick.x + randRange(-40, 40);
            my = pick.y + randRange(-40, 40);
          } else {
            mx =
              this.playerX +
              Math.cos(skillAngle) * (150 + i * 65) +
              randRange(-45, 45);
            my =
              this.playerY +
              Math.sin(skillAngle) * (150 + i * 65) +
              randRange(-45, 45);
          }
          this.events.push({
            type: 'meteor',
            x: mx,
            y: my,
            radius: 120,
            color: 0xff5a1f,
          });
          this.damageEnemiesInCircle(mx, my, 125, baseHit * 2.65, {
            burnDps: baseHit * 0.65,
            burnSec: 3.5,
            knockback: 110,
            sourceX: mx,
            sourceY: my,
          });
        }
        this.events.push({
          type: 'slash_arc',
          x: this.playerX,
          y: this.playerY,
          angle: skillAngle,
          radius: 75,
          arcDeg: 180,
          color,
          width: 24,
          archetype: arch,
          durationSec: 0.25,
          bladeScale: 1.1,
        });
        this.events.push({ type: 'screen_shake', intensity: 10, duration: 0.28 });
        break;
      }

      case 'flyingsword': {
        for (let i = 0; i < 10; i++) {
          const ang = skillAngle + ((i - 4.5) / 4.5) * 1.25;
          this.spawnPlayerProjectile({
            x: this.playerX + Math.cos(ang) * 28,
            y: this.playerY + Math.sin(ang) * 28,
            angle: ang,
            speed: 680,
            radius: 18,
            damage: baseHit * 1.45,
            color: 0x2dd4bf,
            style: 'sword',
            pierce: 4,
            homing: true,
            maxAge: 1.5,
          });
        }
        this.events.push({
          type: 'slash_arc',
          x: this.playerX,
          y: this.playerY,
          angle: skillAngle,
          radius: 95,
          arcDeg: 360,
          color: 0x2dd4bf,
          width: 28,
          archetype: arch,
          durationSec: 0.26,
        });
        this.events.push({ type: 'screen_shake', intensity: 6, duration: 0.18 });
        break;
      }

      case 'bow': {
        this.bowBarrageRemaining = 2.0;
        this.bowBarrageTickTimer = 0;
        this.events.push({
          type: 'slash_arc',
          x: this.playerX,
          y: this.playerY,
          angle: skillAngle,
          radius: 80,
          arcDeg: 120,
          color,
          width: 22,
          archetype: arch,
          durationSec: 0.22,
        });
        break;
      }
    }

    return true;
  }

  public triggerAwakening(): boolean {
    if (this.awakeningActive || this.awakeningEnergy < AWAKENING_MAX_ENERGY) {
      return false;
    }

    const room = this.getCurrentRoom();
    const primarySet = getPrimaryAwakeningSet(this.stats.activeSets);
    const duration = primarySet
      ? DARKGOLD_SET_META[primarySet].awakeningDurationSec
      : 4.8;
    const burstColor = primarySet
      ? DARKGOLD_SET_META[primarySet].themeColor
      : 0xf59e0b;
    const awakeningName = primarySet
      ? DARKGOLD_SET_META[primarySet].awakeningName
      : '烈火开天·十彩合击';

    const target = this.findNearestEnemy(600);
    if (target) {
      this.aimAngle = angleBetween(this.playerX, this.playerY, target.x, target.y);
      this.facing = Math.cos(this.aimAngle) >= 0 ? 1 : -1;
    }

    this.awakeningEnergy = 0;
    this.awakeningActive = true;
    this.awakeningRemaining = duration;
    this.awakeningTickTimer = 0;
    this.activeAwakeningSetId = primarySet;
    this.invulnerableTimer = Math.max(this.invulnerableTimer, duration);

    this.events.push({
      type: 'awakening_burst',
      x: this.playerX,
      y: this.playerY,
      color: burstColor,
      setId: primarySet,
    });
    this.events.push({
      type: 'set_awakening_vfx',
      setId: primarySet,
      x: this.playerX,
      y: this.playerY,
      angle: this.aimAngle,
      roomW: room.width,
      roomH: room.height,
      durationSec: duration,
    });
    this.events.push({
      type: 'explosion',
      x: this.playerX,
      y: this.playerY,
      radius: 360,
      color: burstColor,
    });
    this.events.push({ type: 'screen_shake', intensity: 16, duration: 0.45 });
    this.events.push({ type: 'hitstop', duration: 0.045 });
    this.pushBanner(`合击爆发：【${awakeningName}】毁天灭地！`, 'darkgold');

    const burstDmg = this.computeBaseHitDamage() * (primarySet ? 5.2 : 4.2);
    this.damageEnemiesInCircle(this.playerX, this.playerY, 480, burstDmg, {
      forceCrit: true,
      knockback: 260,
      sourceX: this.playerX,
      sourceY: this.playerY,
    });

    return true;
  }

  /* ==========================================================================
   * MAIN SIMULATION TICK
   * ========================================================================== */

  public update(dtRaw: number, input: CombatInput): void {
    if (this.paused) return;
    const dt = clamp(dtRaw, 0, PERF_BUDGETS.MAX_DELTA_SEC);
    if (dt <= 0) return;

    this.elapsedSec += dt;
    if (this.mode !== 'town') {
      this.secondsSinceHighDrop += dt;
    }

    this.attackTimer = Math.max(0, this.attackTimer - dt);
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    this.weaponSkillCooldown = Math.max(0, this.weaponSkillCooldown - dt);
    this.invulnerableTimer = Math.max(0, this.invulnerableTimer - dt);
    this.doorCooldown = Math.max(0, this.doorCooldown - dt);
    this.icdChainLightning = Math.max(0, this.icdChainLightning - dt);
    this.icdMeteor = Math.max(0, this.icdMeteor - dt);
    this.icdFrostNova = Math.max(0, this.icdFrostNova - dt);
    this.icdAfterimage = Math.max(0, this.icdAfterimage - dt);
    this.icdLotusCrit = Math.max(0, this.icdLotusCrit - dt);

    if (this.bloodBladeStacks > 0) {
      this.bloodBladeDecayTimer -= dt;
      if (this.bloodBladeDecayTimer <= 0) {
        this.bloodBladeStacks = Math.max(0, this.bloodBladeStacks - 1);
        this.bloodBladeDecayTimer = 2.0;
      }
    }

    const astralCount = this.getSetPieceCount('astral_saber');
    if (astralCount >= 4) {
      this.maxShield = Math.round(this.stats.maxHp * 0.28);
      this.shieldRefreshTimer -= dt;
      if (this.shieldRefreshTimer <= 0) {
        this.shield = this.maxShield;
        this.shieldRefreshTimer = 5.0;
      }
    } else {
      this.maxShield = 0;
      this.shield = 0;
    }

    if (this.getSetPieceCount('celestial_lotus') >= 5 && this.enemies.length > 0) {
      this.lotusWheelTimer -= dt;
      if (this.lotusWheelTimer <= 0) {
        this.lotusWheelTimer = 2.2;
        const dmg = this.computeBaseHitDamage() * 1.45;
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * TWO_PI + this.elapsedSec * 0.6;
          this.spawnPlayerProjectile({
            x: this.playerX + Math.cos(ang) * 26,
            y: this.playerY + Math.sin(ang) * 26,
            angle: ang,
            speed: 680,
            radius: 20,
            damage: dmg,
            color: 0x2dd4bf,
            style: 'sword',
            pierce: 8,
            homing: false,
            maxAge: 1.1,
            explosiveRadius: 64,
          });
        }
      }
    }

    const nowMs = Date.now();
    if (this.recentBanners.length > 0) {
      this.recentBanners = this.recentBanners.filter((b) => nowMs - b.timestamp < 5500);
    }

    while (this.dpsLedger.length > 0 && this.elapsedSec - this.dpsLedger[0].time > 4.0) {
      this.dpsLedger.shift();
    }

    this.updatePlayerMovement(dt, input);
    this.updateActiveSkills(dt, input);
    this.updatePlayerCombat(input);
    this.updateOrbitSwords(dt);
    this.updateProjectiles(dt);
    this.updateEnemies(dt);
    this.updateDragonPetAndLoot(dt);

    if (this.mode !== 'town') {
      this.updateRoomProgression(dt);
    }
  }

  /* ==========================================================================
   * PLAYER MOVEMENT & FOOTPRINTS
   * ========================================================================== */

  private updatePlayerMovement(dt: number, input: CombatInput): void {
    const room = this.getCurrentRoom();
    let vx = 0;
    let vy = 0;

    if (this.dodgeTimer > 0) {
      this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
      const dashSpeed = this.stats.moveSpeed * 2.85;
      vx = this.dodgeDirX * dashSpeed;
      vy = this.dodgeDirY * dashSpeed;
    } else {
      const mx = input.moveDir.x;
      const my = input.moveDir.y;
      const mag = Math.hypot(mx, my);
      if (mag > 0.05) {
        const norm = mag > 1 ? 1 / mag : 1;
        const speedBoost =
          (this.whirlwindRemaining > 0 ? 1.2 : 1.0) *
          (this.awakeningActive ? 1.25 : 1.0);
        vx = mx * norm * this.stats.moveSpeed * speedBoost;
        vy = my * norm * this.stats.moveSpeed * speedBoost;
      }
    }

    this.playerVx = vx;
    this.playerVy = vy;
    this.isMoving = Math.hypot(vx, vy) > 12;

    this.playerX = clamp(
      this.playerX + vx * dt,
      WALL_MARGIN,
      room.width - WALL_MARGIN,
    );
    this.playerY = clamp(
      this.playerY + vy * dt,
      WALL_MARGIN,
      room.height - WALL_MARGIN,
    );

    if (input.aimWorldPos && input.manualAttackHeld) {
      this.aimAngle = angleBetween(
        this.playerX,
        this.playerY,
        input.aimWorldPos.x,
        input.aimWorldPos.y,
      );
      this.facing = Math.cos(this.aimAngle) >= 0 ? 1 : -1;
    } else if (Math.abs(vx) > 15) {
      this.facing = vx >= 0 ? 1 : -1;
      if (!this.findNearestEnemy(this.stats.attackRange + 80)) {
        this.aimAngle = Math.atan2(vy, vx);
      }
    }

    if (this.isMoving) {
      const fp = this.resolveFootprintKind();
      if (fp !== 'none') {
        this.footprintTimer -= dt;
        if (this.footprintTimer <= 0) {
          this.footprintTimer = this.dodgeTimer > 0 ? 0.06 : 0.16;
          this.events.push({
            type: 'footprint',
            x: this.playerX,
            y: this.playerY + 14,
            kind: fp,
          });
        }
      }
    }
  }

  /* ==========================================================================
   * ACTIVE SKILLS & ALL 6 DARK GOLD SET AWAKENING ULTIMATES
   * ========================================================================== */

  private updateActiveSkills(dt: number, input: CombatInput): void {
    if (this.whirlwindRemaining > 0) {
      this.whirlwindRemaining = Math.max(0, this.whirlwindRemaining - dt);
      this.whirlwindTickTimer -= dt;
      if (this.whirlwindTickTimer <= 0) {
        this.whirlwindTickTimer = 0.18;
        const reach = Math.round(this.stats.attackRange * 1.38 * this.getBladeScale());
        const color = this.getWeaponTrailColor();
        this.events.push({
          type: 'slash_arc',
          x: this.playerX,
          y: this.playerY,
          angle: this.elapsedSec * 12,
          radius: reach,
          arcDeg: 360,
          color,
          width: 44,
          isDouble: true,
          archetype: 'doublesaber',
          durationSec: 0.18,
          bladeScale: this.getBladeScale() * 1.15,
        });
        this.damageEnemiesInCircle(
          this.playerX,
          this.playerY,
          reach,
          this.computeBaseHitDamage() * 0.85,
          {
            knockback: 75,
            sourceX: this.playerX,
            sourceY: this.playerY,
          },
        );
      }
    }

    if (this.bowBarrageRemaining > 0) {
      this.bowBarrageRemaining = Math.max(0, this.bowBarrageRemaining - dt);
      this.bowBarrageTickTimer -= dt;
      if (this.bowBarrageTickTimer <= 0) {
        this.bowBarrageTickTimer = 0.22;
        const target = this.findNearestEnemy(500);
        const angle =
          input.aimWorldPos && input.manualAttackHeld
            ? angleBetween(
                this.playerX,
                this.playerY,
                input.aimWorldPos.x,
                input.aimWorldPos.y,
              )
            : target
              ? angleBetween(this.playerX, this.playerY, target.x, target.y)
              : this.aimAngle;
        const color = this.getWeaponTrailColor();
        const dmg = this.computeBaseHitDamage() * 0.92;
        for (let i = -2; i <= 2; i++) {
          const ang = angle + i * 0.12;
          this.spawnPlayerProjectile({
            x: this.playerX + Math.cos(ang) * 20,
            y: this.playerY + Math.sin(ang) * 20,
            angle: ang,
            speed: 780,
            radius: 13,
            damage: dmg,
            color,
            style: 'arrow',
            pierce: 3,
            homing: false,
            maxAge: 0.95,
          });
        }
      }
    }

    if (this.awakeningActive) {
      this.awakeningRemaining = Math.max(0, this.awakeningRemaining - dt);
      this.awakeningTickTimer -= dt;
      if (this.awakeningTickTimer <= 0) {
        this.awakeningTickTimer = 0.36;
        this.runAwakeningPulse();
      }
      if (this.awakeningRemaining <= 0) {
        this.awakeningActive = false;
        this.activeAwakeningSetId = null;
      }
    }
  }

  private runAwakeningPulse(): void {
    const setId = this.activeAwakeningSetId;
    const baseHit = this.computeBaseHitDamage() * 2.15;
    const alive = this.enemies.filter((e) => e.alive);
    const room = this.getCurrentRoom();

    if (setId === 'dragon_sovereign') {
      const breathArc = 72 * DEG_TO_RAD;
      const breathReach = 580;
      for (let i = 0; i < alive.length; i++) {
        const foe = alive[i];
        if (
          isCircleInSector(
            foe.x,
            foe.y,
            foe.radius,
            this.playerX,
            this.playerY,
            this.aimAngle,
            breathArc,
            breathReach,
          )
        ) {
          this.applyDamageToEnemy(foe, baseHit * 1.4, {
            forceCrit: true,
            burnDps: baseHit * 0.65,
            burnSec: 4.0,
            knockback: 90,
            sourceX: this.playerX,
            sourceY: this.playerY,
            allowTriggers: false,
          });
        }
      }
      for (let i = 1; i <= 3; i++) {
        const ang = this.aimAngle + randRange(-0.34, 0.34);
        const ex = clamp(this.playerX + Math.cos(ang) * (i * 155), 80, room.width - 80);
        const ey = clamp(this.playerY + Math.sin(ang) * (i * 155), 80, room.height - 80);
        this.events.push({ type: 'meteor', x: ex, y: ey, radius: 118, color: 0xff4d1a });
        this.damageEnemiesInCircle(ex, ey, 122, baseHit * 0.95, {
          forceCrit: true,
          burnDps: baseHit * 0.45,
          burnSec: 3.0,
          allowTriggers: false,
        });
      }
      this.events.push({ type: 'screen_shake', intensity: 6, duration: 0.14 });
      return;
    }

    if (setId === 'astral_saber') {
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * TWO_PI + this.elapsedSec * 1.7;
        this.spawnPlayerProjectile({
          x: this.playerX,
          y: this.playerY,
          angle: ang,
          speed: 820,
          radius: 32,
          damage: baseHit * 1.25,
          color: i % 2 === 0 ? 0x00f5ff : 0xc026d3,
          style: 'wave',
          pierce: 14,
          homing: false,
          maxAge: 0.95,
          bouncesRemaining: 1,
        });
      }
      for (let k = 0; k < Math.min(3, alive.length); k++) {
        const foe = alive[k % alive.length];
        this.events.push({
          type: 'explosion',
          x: foe.x,
          y: foe.y,
          radius: 105,
          color: 0x00f5ff,
        });
        this.damageEnemiesInCircle(foe.x, foe.y, 112, baseHit * 1.15, {
          forceCrit: true,
          allowTriggers: false,
        });
      }
      return;
    }

    if (setId === 'celestial_lotus') {
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * TWO_PI + this.elapsedSec;
        this.spawnPlayerProjectile({
          x: this.playerX + Math.cos(ang) * 42,
          y: this.playerY + Math.sin(ang) * 42,
          angle: ang,
          speed: 740,
          radius: 18,
          damage: baseHit * 1.1,
          color: i % 3 === 0 ? 0xfde047 : 0x2dd4bf,
          style: 'sword',
          pierce: 5,
          homing: true,
          maxAge: 1.5,
          explosiveRadius: 72,
        });
      }
      return;
    }

    if (setId === 'asgard_thunder') {
      this.triggerChainLightningFrom(this.playerX, this.playerY, baseHit * 1.55, 8);
      for (let i = 0; i < 3; i++) {
        const target = alive.length > 0 ? pickRandom(alive) : null;
        const tx = target ? target.x : this.playerX + randRange(-260, 260);
        const ty = target ? target.y : this.playerY + randRange(-180, 180);
        this.events.push({
          type: 'explosion',
          x: tx,
          y: ty,
          radius: 120,
          color: 0x818cf8,
        });
        this.damageEnemiesInCircle(tx, ty, 128, baseHit * 1.35, {
          forceCrit: true,
          stunSec: 0.7,
          damageKind: 'lightning',
          allowTriggers: false,
        });
      }
      this.events.push({ type: 'screen_shake', intensity: 7, duration: 0.16 });
      return;
    }

    if (setId === 'abyss_reaper') {
      const strikeCount = Math.max(2, Math.min(4, alive.length));
      for (let i = 0; i < strikeCount; i++) {
        const foe = alive.length > 0 ? pickRandom(alive) : null;
        const sx = foe ? foe.x : this.playerX + randRange(-220, 220);
        const sy = foe ? foe.y : this.playerY + randRange(-160, 160);
        this.events.push({
          type: 'slash_arc',
          x: sx,
          y: sy,
          angle: randRange(0, TWO_PI),
          radius: 125,
          arcDeg: 220,
          color: i % 2 === 0 ? 0xf43f5e : 0x9333ea,
          width: 44,
          archetype: 'greatsword',
          durationSec: 0.22,
          bladeScale: 1.3,
        });
        this.events.push({
          type: 'explosion',
          x: sx,
          y: sy,
          radius: 105,
          color: 0x9333ea,
        });
        this.damageEnemiesInCircle(sx, sy, 115, baseHit * 1.4, {
          forceCrit: true,
          allowTriggers: false,
        });
      }
      this.hp = Math.min(this.stats.maxHp, this.hp + Math.round(this.stats.maxHp * 0.08));
      return;
    }

    if (setId === 'greed_dragon') {
      for (let i = 0; i < 3; i++) {
        const foe = alive.length > 0 ? pickRandom(alive) : null;
        const mx = foe ? foe.x + randRange(-30, 30) : this.playerX + randRange(-240, 240);
        const my = foe ? foe.y + randRange(-30, 30) : this.playerY + randRange(-170, 170);
        this.events.push({
          type: 'meteor',
          x: mx,
          y: my,
          radius: 120,
          color: 0xfbbf24,
        });
        this.damageEnemiesInCircle(mx, my, 128, baseHit * 1.3, {
          forceCrit: true,
          allowTriggers: false,
        });
        if (this.mode !== 'town') {
          this.spawnLootDrop({
            kind: 'gold',
            x: mx,
            y: my,
            vx: randRange(-110, 110),
            vy: randRange(-110, 110),
            rarity: 'white',
            amount: randInt(25, 55) * HYPER_MIR_GOLD_SCALE,
          });
        }
      }
      return;
    }

    for (let i = 0; i < 4; i++) {
      const ang = this.aimAngle + (i * Math.PI) / 2;
      this.spawnPlayerProjectile({
        x: this.playerX,
        y: this.playerY,
        angle: ang,
        speed: 700,
        radius: 28,
        damage: baseHit,
        color: this.getWeaponTrailColor(),
        style: 'wave',
        pierce: 10,
        homing: false,
        maxAge: 0.85,
      });
    }
    if (alive.length > 0) {
      const foe = pickRandom(alive);
      this.events.push({
        type: 'meteor',
        x: foe.x,
        y: foe.y,
        radius: 110,
        color: 0xf59e0b,
      });
      this.damageEnemiesInCircle(foe.x, foe.y, 115, baseHit * 1.2, { forceCrit: true });
    }
  }

  private updatePlayerCombat(input: CombatInput): void {
    if (this.autoSkillQEnabled && this.weaponSkillCooldown <= 0) {
      const nearestForQ = this.findNearestEnemy(380);
      if (nearestForQ) {
        this.triggerWeaponSkill({ x: nearestForQ.x, y: nearestForQ.y });
      }
    }

    if (this.attackTimer > 0) return;

    const arch = this.getActiveWeaponArchetype();
    const scale = this.getBladeScale();
    const reach = this.getEffectiveWeaponReach(arch, scale);

    let shouldAttack = false;
    let attackAngle = this.aimAngle;
    let isManual = false;

    if (input.manualAttackHeld) {
      shouldAttack = true;
      isManual = true;
      if (input.aimWorldPos) {
        attackAngle = angleBetween(
          this.playerX,
          this.playerY,
          input.aimWorldPos.x,
          input.aimWorldPos.y,
        );
      }
    } else if (this.autoAttackEnabled) {
      const target = this.findNearestEnemy(reach + 44);
      if (target) {
        shouldAttack = true;
        attackAngle = angleBetween(this.playerX, this.playerY, target.x, target.y);
      }
    }

    if (!shouldAttack) return;

    this.aimAngle = attackAngle;
    this.facing = Math.cos(attackAngle) >= 0 ? 1 : -1;

    const speedMult =
      (isManual ? 1 + MANUAL_ATTACK_SPEED_BONUS : 1.0) *
      (this.awakeningActive ? 1.48 : 1.0);
    const effectiveAtkSpeed = this.stats.attackSpeed * speedMult;
    const swingDuration = clamp(1 / effectiveAtkSpeed, 0.14, 0.9);
    this.attackTimer = swingDuration;
    this.attackCounter += 1;

    this.performWeaponAttack(arch, attackAngle, reach, swingDuration, scale, false);

    const wavePotency = this.stats.activeAffixEffects.sword_wave ?? 0;
    if (wavePotency > 0 && this.attackCounter % 3 === 0) {
      this.spawnPlayerProjectile({
        x: this.playerX + Math.cos(attackAngle) * 26,
        y: this.playerY + Math.sin(attackAngle) * 26,
        angle: attackAngle,
        speed: 720,
        radius: 30,
        damage: this.computeBaseHitDamage() * Math.max(1.25, wavePotency),
        color: this.getWeaponTrailColor(),
        style: 'wave',
        pierce: 12,
        homing: false,
        maxAge: 1.05,
      });
    }

    if (this.getSetPieceCount('astral_saber') >= 3) {
      const offsets = [-0.24, 0.24];
      for (let i = 0; i < offsets.length; i++) {
        const ang = attackAngle + offsets[i];
        this.spawnPlayerProjectile({
          x: this.playerX + Math.cos(ang) * 26,
          y: this.playerY + Math.sin(ang) * 26,
          angle: ang,
          speed: 760,
          radius: 26,
          damage: this.computeBaseHitDamage() * 0.78,
          color: i === 0 ? 0x00f5ff : 0xc026d3,
          style: 'wave',
          pierce: 8,
          homing: false,
          maxAge: 1.15,
          bouncesRemaining: 2,
        });
      }
    }

    if (this.getSetPieceCount('dragon_sovereign') >= 3) {
      this.spawnPlayerProjectile({
        x: this.playerX + Math.cos(attackAngle) * 28,
        y: this.playerY + Math.sin(attackAngle) * 28,
        angle: attackAngle,
        speed: 580,
        radius: 26,
        damage: this.computeBaseHitDamage() * 0.9,
        color: 0xff4d1a,
        style: 'fireball',
        pierce: 5,
        homing: false,
        maxAge: 0.76,
      });
    }

    const lotusCount = this.getSetPieceCount('celestial_lotus');
    if (lotusCount >= 2) {
      for (let i = 0; i < 2; i++) {
        const ang = attackAngle + (i === 0 ? -0.35 : 0.35);
        this.spawnPlayerProjectile({
          x: this.playerX,
          y: this.playerY,
          angle: ang,
          speed: 670,
          radius: 16,
          damage: this.computeBaseHitDamage() * 0.72,
          color: 0x2dd4bf,
          style: 'sword',
          pierce: 3,
          homing: true,
          maxAge: 1.25,
          explosiveRadius: lotusCount >= 3 ? 78 : 0,
        });
      }
    }

    const afterimagePotency = this.stats.activeAffixEffects.afterimage ?? 0;
    if (
      afterimagePotency > 0 &&
      this.icdAfterimage <= 0 &&
      Math.random() < 0.32
    ) {
      this.icdAfterimage = 0.22;
      this.performWeaponAttack(
        arch,
        attackAngle + randRange(-0.14, 0.14),
        reach * 1.06,
        swingDuration * 0.85,
        scale,
        true,
      );
    }
  }

  private performWeaponAttack(
    arch: WeaponArchetype,
    attackAngle: number,
    reach: number,
    swingDuration: number,
    scale: number,
    isAfterimage: boolean,
  ): void {
    const meta = WEAPON_ARCHETYPE_META[arch];
    const visual = this.equipment.weapon?.visual;
    const trailColor = isAfterimage ? 0xfde047 : this.getWeaponTrailColor();
    const trailWidth = Math.round(
      (visual?.trailWidth ?? 24) * (isAfterimage ? 0.8 : 1.0) * (0.85 + scale * 0.2),
    );
    const dmgScale = isAfterimage
      ? Math.max(0.65, this.stats.activeAffixEffects.afterimage ?? 0.7)
      : 1.0;
    const baseHit = this.computeBaseHitDamage() * dmgScale;

    if (!meta.isRanged) {
      const arcDeg = meta.arcDegrees;
      const arcRad = arcDeg * DEG_TO_RAD;
      this.events.push({
        type: 'slash_arc',
        x: this.playerX,
        y: this.playerY,
        angle: attackAngle,
        radius: Math.round(reach),
        arcDeg,
        color: trailColor,
        width: trailWidth,
        isDouble: arch === 'doublesaber',
        archetype: arch,
        durationSec: Math.min(0.32, swingDuration * 0.88),
        bladeScale: scale,
      });

      const weaponDamageMult =
        arch === 'greatsword'
          ? 1.38
          : arch === 'hammer'
            ? 1.28
            : arch === 'doublesaber'
              ? 0.94
              : 1.04;
      const bonusCrit = arch === 'greatsword' ? 0.15 : 0;
      const knockbackForce =
        arch === 'hammer' ? 210 : arch === 'greatsword' ? 160 : 95;
      const dragonBurn = this.getSetPieceCount('dragon_sovereign') >= 2;

      let hitCount = 0;
      for (let i = 0; i < this.enemies.length; i++) {
        const enemy = this.enemies[i];
        if (!enemy.alive) continue;
        if (
          isCircleInSector(
            enemy.x,
            enemy.y,
            enemy.radius,
            this.playerX,
            this.playerY,
            attackAngle,
            arcRad,
            reach,
          )
        ) {
          this.applyDamageToEnemy(enemy, baseHit * weaponDamageMult, {
            bonusCrit,
            knockback: knockbackForce,
            sourceX: this.playerX,
            sourceY: this.playerY,
            stunSec: arch === 'hammer' ? 0.38 : 0,
            burnDps: dragonBurn ? baseHit * 0.45 : undefined,
            burnSec: dragonBurn ? 3.0 : undefined,
            allowTriggers: !isAfterimage,
          });
          hitCount += 1;
        }
      }

      if (arch === 'hammer' && !isAfterimage) {
        const slamX = this.playerX + Math.cos(attackAngle) * (reach * 0.65);
        const slamY = this.playerY + Math.sin(attackAngle) * (reach * 0.65);
        this.events.push({
          type: 'explosion',
          x: slamX,
          y: slamY,
          radius: 92,
          color: trailColor,
        });
        this.damageEnemiesInCircle(slamX, slamY, 96, baseHit * 0.48, {
          stunSec: 0.35,
          knockback: 140,
          sourceX: slamX,
          sourceY: slamY,
          allowTriggers: false,
        });
      }

      if (hitCount > 0 && !isAfterimage) {
        if (arch === 'greatsword' || arch === 'hammer') {
          this.events.push({ type: 'screen_shake', intensity: 4.5, duration: 0.1 });
        }
      }
      return;
    }

    this.events.push({
      type: 'slash_arc',
      x: this.playerX,
      y: this.playerY,
      angle: attackAngle,
      radius: 56,
      arcDeg: 95,
      color: trailColor,
      width: Math.max(16, Math.round(trailWidth * 0.7)),
      archetype: arch,
      durationSec: Math.min(0.24, swingDuration * 0.7),
      bladeScale: scale,
    });

    if (arch === 'staff') {
      const style: ProjectileStyle = visual?.motif === 'abyss' ? 'orb' : 'fireball';
      this.spawnPlayerProjectile({
        x: this.playerX + Math.cos(attackAngle) * 24,
        y: this.playerY + Math.sin(attackAngle) * 24,
        angle: attackAngle,
        speed: 540,
        radius: 18,
        damage: baseHit * 1.18,
        color: trailColor,
        style,
        pierce: 1,
        homing: true,
        maxAge: 1.25,
        explosiveRadius: 82,
      });
    } else if (arch === 'flyingsword') {
      const count = isAfterimage ? 1 : 2;
      const lotusSplash = this.getSetPieceCount('celestial_lotus') >= 3 ? 76 : 0;
      for (let i = 0; i < count; i++) {
        const ang = attackAngle + (count === 2 ? (i === 0 ? -0.18 : 0.18) : 0);
        this.spawnPlayerProjectile({
          x: this.playerX + Math.cos(ang) * 22,
          y: this.playerY + Math.sin(ang) * 22,
          angle: ang,
          speed: 660,
          radius: 16,
          damage: baseHit * 0.76,
          color: trailColor,
          style: 'sword',
          pierce: 3,
          homing: true,
          maxAge: 1.2,
          explosiveRadius: lotusSplash,
        });
      }
    } else if (arch === 'bow') {
      const spread = isAfterimage ? [0] : [-0.15, 0, 0.15];
      for (let i = 0; i < spread.length; i++) {
        const ang = attackAngle + spread[i];
        this.spawnPlayerProjectile({
          x: this.playerX + Math.cos(ang) * 22,
          y: this.playerY + Math.sin(ang) * 22,
          angle: ang,
          speed: 780,
          radius: 12,
          damage: baseHit * 0.62,
          color: trailColor,
          style: 'arrow',
          pierce: 2,
          homing: false,
          maxAge: 0.9,
        });
      }
    }
  }

  /* ==========================================================================
   * ORBIT SWORDS & PROJECTILES
   * ========================================================================== */

  private updateOrbitSwords(dt: number): void {
    const rawCount = Math.round(this.stats.activeAffixEffects.orbit_swords ?? 0);
    const swordCount = clamp(rawCount, 0, 6);
    if (swordCount <= 0) {
      if (this.orbitSwords.length > 0) this.orbitSwords = [];
      return;
    }

    this.orbitAngle = (this.orbitAngle + dt * 3.8) % TWO_PI;
    const radius = 84;
    const color =
      this.getSetPieceCount('astral_saber') >= 5
        ? 0x00f5ff
        : this.getWeaponTrailColor();

    for (const [id, timer] of this.orbitHitTimers.entries()) {
      if (timer <= dt) this.orbitHitTimers.delete(id);
      else this.orbitHitTimers.set(id, timer - dt);
    }

    const updated: OrbitSwordState[] = [];
    for (let i = 0; i < swordCount; i++) {
      const ang = this.orbitAngle + (i / swordCount) * TWO_PI;
      const sx = this.playerX + Math.cos(ang) * radius;
      const sy = this.playerY + Math.sin(ang) * radius;
      updated.push({ x: sx, y: sy, angle: ang + Math.PI * 0.5, color });

      for (let eIdx = 0; eIdx < this.enemies.length; eIdx++) {
        const enemy = this.enemies[eIdx];
        if (!enemy.alive || this.orbitHitTimers.has(enemy.id)) continue;
        if (circleIntersectsCircle(sx, sy, 22, enemy.x, enemy.y, enemy.radius)) {
          this.orbitHitTimers.set(enemy.id, 0.35);
          this.applyDamageToEnemy(enemy, this.computeBaseHitDamage() * 0.72, {
            knockback: 55,
            sourceX: this.playerX,
            sourceY: this.playerY,
            allowTriggers: false,
          });
        }
      }
    }
    this.orbitSwords = updated;
  }

  private spawnPlayerProjectile(opts: {
    x: number;
    y: number;
    angle: number;
    speed: number;
    radius: number;
    damage: number;
    color: number;
    style: ProjectileStyle;
    pierce: number;
    homing: boolean;
    maxAge: number;
    explosiveRadius?: number;
    bouncesRemaining?: number;
  }): void {
    if (this.projectiles.length >= MAX_PROJECTILES) {
      this.projectiles.shift();
    }
    this.projectiles.push({
      id: makeUid('prj'),
      x: opts.x,
      y: opts.y,
      vx: Math.cos(opts.angle) * opts.speed,
      vy: Math.sin(opts.angle) * opts.speed,
      angle: opts.angle,
      radius: opts.radius,
      damage: opts.damage,
      color: opts.color,
      style: opts.style,
      pierce: opts.pierce,
      homing: opts.homing,
      alive: true,
      age: 0,
      maxAge: opts.maxAge,
      fromEnemy: false,
      explosiveRadius: opts.explosiveRadius,
      bouncesRemaining: opts.bouncesRemaining ?? 0,
      hitIds: new Set<string>(),
    });
  }

  private spawnEnemyProjectile(
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    color: number,
  ): void {
    if (this.projectiles.length >= MAX_PROJECTILES) {
      this.projectiles.shift();
    }
    this.projectiles.push({
      id: makeUid('eprj'),
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      angle,
      radius: 11,
      damage,
      color,
      style: 'orb',
      pierce: 1,
      homing: false,
      alive: true,
      age: 0,
      maxAge: 2.2,
      fromEnemy: true,
    });
  }

  private updateProjectiles(dt: number): void {
    const room = this.getCurrentRoom();
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      if (!p.alive || p.age >= p.maxAge) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.homing && !p.fromEnemy) {
        const target = this.findNearestEnemyTo(p.x, p.y, 420, p.hitIds);
        if (target) {
          const speed = Math.hypot(p.vx, p.vy) || 560;
          const desiredAngle = angleBetween(p.x, p.y, target.x, target.y);
          const turnRate = p.style === 'sword' ? 9.5 : 6.5;
          let diff = desiredAngle - p.angle;
          while (diff > Math.PI) diff -= TWO_PI;
          while (diff < -Math.PI) diff += TWO_PI;
          p.angle += clamp(diff, -turnRate * dt, turnRate * dt);
          p.vx = Math.cos(p.angle) * speed;
          p.vy = Math.sin(p.angle) * speed;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      const hitHoriz = p.x < 24 || p.x > room.width - 24;
      const hitVert = p.y < 24 || p.y > room.height - 24;
      if (hitHoriz || hitVert) {
        if (!p.fromEnemy && p.bouncesRemaining && p.bouncesRemaining > 0) {
          p.bouncesRemaining -= 1;
          if (hitHoriz) {
            p.vx = -p.vx;
            p.x = clamp(p.x, 26, room.width - 26);
          }
          if (hitVert) {
            p.vy = -p.vy;
            p.y = clamp(p.y, 26, room.height - 26);
          }
          p.angle = Math.atan2(p.vy, p.vx);
          p.hitIds?.clear();
          this.events.push({
            type: 'hit_sparks',
            x: p.x,
            y: p.y,
            color: p.color,
            count: 6,
          });
        } else {
          p.alive = false;
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (p.fromEnemy) {
        if (
          circleIntersectsCircle(
            p.x,
            p.y,
            p.radius,
            this.playerX,
            this.playerY,
            PLAYER_RADIUS,
          )
        ) {
          this.damagePlayer(p.damage);
          p.alive = false;
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      for (let eIdx = 0; eIdx < this.enemies.length; eIdx++) {
        const enemy = this.enemies[eIdx];
        if (!enemy.alive || p.hitIds?.has(enemy.id)) continue;
        if (circleIntersectsCircle(p.x, p.y, p.radius, enemy.x, enemy.y, enemy.radius)) {
          p.hitIds?.add(enemy.id);
          this.applyDamageToEnemy(enemy, p.damage, {
            knockback: p.style === 'wave' ? 95 : 55,
            sourceX: p.x - p.vx * 0.02,
            sourceY: p.y - p.vy * 0.02,
            allowTriggers: true,
          });

          if (p.explosiveRadius && p.explosiveRadius > 0) {
            this.events.push({
              type: 'explosion',
              x: p.x,
              y: p.y,
              radius: p.explosiveRadius,
              color: p.color,
            });
            this.damageEnemiesInCircle(p.x, p.y, p.explosiveRadius, p.damage * 0.6, {
              sourceX: p.x,
              sourceY: p.y,
              allowTriggers: false,
              excludeId: enemy.id,
            });
          }

          p.pierce -= 1;
          if (p.pierce <= 0) {
            p.alive = false;
            break;
          }
        }
      }

      if (!p.alive) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  /* ==========================================================================
   * DAMAGE, TRIGGER AFFIXES & KILL EXPLOSIONS
   * ========================================================================== */

  private computeBaseHitDamage(): number {
    const auraMult = 1 + this.dragonPet.damageAuraBonus;
    const awakeningMult = this.awakeningActive ? 1.85 : 1.0;
    return (
      this.stats.attack *
      (1 + this.stats.attackPct) *
      this.stats.setDamageMultiplier *
      auraMult *
      awakeningMult
    );
  }

  private damageEnemiesInCircle(
    cx: number,
    cy: number,
    radius: number,
    damage: number,
    opts?: {
      forceCrit?: boolean;
      bonusCrit?: number;
      burnDps?: number;
      burnSec?: number;
      stunSec?: number;
      freezeSec?: number;
      knockback?: number;
      sourceX?: number;
      sourceY?: number;
      allowTriggers?: boolean;
      damageKind?: DamageNumberKind;
      excludeId?: string;
    },
  ): void {
    for (let i = 0; i < this.enemies.length; i++) {
      const enemy = this.enemies[i];
      if (!enemy.alive || enemy.id === opts?.excludeId) continue;
      if (circleIntersectsCircle(cx, cy, radius, enemy.x, enemy.y, enemy.radius)) {
        this.applyDamageToEnemy(enemy, damage, opts);
      }
    }
  }

  private applyDamageToEnemy(
    enemy: EnemyEntity,
    rawDamage: number,
    opts?: {
      forceCrit?: boolean;
      bonusCrit?: number;
      burnDps?: number;
      burnSec?: number;
      stunSec?: number;
      freezeSec?: number;
      knockback?: number;
      sourceX?: number;
      sourceY?: number;
      allowTriggers?: boolean;
      damageKind?: DamageNumberKind;
    },
  ): void {
    if (!enemy.alive) return;

    const critChance = clamp(this.stats.critRate + (opts?.bonusCrit ?? 0), 0, 0.98);
    const isCrit = opts?.forceCrit || Math.random() < critChance;
    const critMult = isCrit ? this.stats.critDamage : 1.0;
    const defConstant = 100 * HYPER_MIR_STAT_SCALE;
    const defMitigation = defConstant / (defConstant + Math.max(0, enemy.defense));
    const variance = randRange(0.92, 1.08);
    const finalDamage = Math.max(
      1,
      Math.round(rawDamage * critMult * defMitigation * variance),
    );

    enemy.hp -= finalDamage;
    enemy.hitFlashTimer = 0.11;

    if (enemy.tier === 'dummy') {
      if (enemy.hp < enemy.maxHp * 0.25) {
        enemy.hp = enemy.maxHp;
      }
    }

    if (opts?.knockback && opts.knockback > 0 && enemy.tier !== 'dummy') {
      const kbMult =
        enemy.tier === 'boss' ? 0.12 : enemy.tier === 'elite' ? 0.45 : 1.0;
      const sx = opts.sourceX ?? this.playerX;
      const sy = opts.sourceY ?? this.playerY;
      const ang = angleBetween(sx, sy, enemy.x, enemy.y);
      enemy.knockbackVx += Math.cos(ang) * opts.knockback * kbMult;
      enemy.knockbackVy += Math.sin(ang) * opts.knockback * kbMult;
    }

    if (opts?.burnDps && opts?.burnSec && enemy.tier !== 'dummy') {
      enemy.burnDps = Math.max(enemy.burnDps, opts.burnDps);
      enemy.burnTimer = Math.max(enemy.burnTimer, opts.burnSec);
    }
    if (opts?.stunSec && enemy.tier !== 'boss' && enemy.tier !== 'dummy') {
      enemy.stunTimer = Math.max(enemy.stunTimer, opts.stunSec);
    }
    if (opts?.freezeSec && enemy.tier !== 'dummy') {
      enemy.freezeTimer = Math.max(
        enemy.freezeTimer,
        enemy.tier === 'boss' ? opts.freezeSec * 0.35 : opts.freezeSec,
      );
    }

    this.totalHits += 1;
    this.dpsLedger.push({ time: this.elapsedSec, damage: finalDamage });
    if (!this.awakeningActive) {
      const energyGain = enemy.tier === 'dummy' ? 7.5 : 3.2;
      this.awakeningEnergy = Math.min(
        AWAKENING_MAX_ENERGY,
        this.awakeningEnergy + energyGain,
      );
    }

    if (this.stats.lifesteal > 0 && this.hp < this.stats.maxHp) {
      const heal = Math.max(1, Math.round(finalDamage * this.stats.lifesteal));
      this.hp = Math.min(this.stats.maxHp, this.hp + heal);
    }

    let kind: DamageNumberKind = opts?.damageKind ?? 'normal';
    let color = 0xf8fafc;
    let scale = 1.0;
    if (isCrit && !opts?.damageKind) {
      kind = finalDamage >= this.stats.attack * 4 ? 'mega_crit' : 'crit';
      color = kind === 'mega_crit' ? 0xff4d1a : 0xfacc15;
      scale = kind === 'mega_crit' ? 1.5 : 1.28;
    } else if (kind === 'lightning') {
      color = 0x818cf8;
      scale = 1.15;
    } else if (kind === 'frost') {
      color = 0x38bdf8;
      scale = 1.15;
    } else if (kind === 'burn') {
      color = 0xfb923c;
      scale = 0.92;
    }

    this.events.push({
      type: 'damage_number',
      x: enemy.x + randRange(-14, 14),
      y: enemy.y - enemy.radius - 6,
      text: isCrit
        ? `${formatCompactNumber(finalDamage)}!`
        : formatCompactNumber(finalDamage),
      value: finalDamage,
      kind,
      color,
      scale,
    });
    this.events.push({
      type: 'hit_sparks',
      x: enemy.x,
      y: enemy.y,
      color: isCrit ? 0xfacc15 : this.getWeaponTrailColor(),
      count: isCrit ? 9 : 5,
    });

    if (isCrit && enemy.tier === 'boss') {
      this.events.push({ type: 'hitstop', duration: HITSTOP_DURATION_SEC * 0.7 });
    }

    if (opts?.allowTriggers !== false) {
      const lightningPotency = this.stats.activeAffixEffects.chain_lightning ?? 0;
      if (
        lightningPotency > 0 &&
        this.icdChainLightning <= 0 &&
        Math.random() < 0.28
      ) {
        this.icdChainLightning = 0.25;
        this.triggerChainLightningFrom(
          enemy.x,
          enemy.y,
          this.computeBaseHitDamage() * Math.max(0.95, lightningPotency * 0.75),
          5,
          enemy.id,
        );
      }

      const meteorPotency = this.stats.activeAffixEffects.meteor ?? 0;
      if (isCrit && meteorPotency > 0 && this.icdMeteor <= 0) {
        this.icdMeteor = 0.55;
        this.events.push({
          type: 'meteor',
          x: enemy.x,
          y: enemy.y,
          radius: 96,
          color: 0xff5a1f,
        });
        this.damageEnemiesInCircle(
          enemy.x,
          enemy.y,
          100,
          this.computeBaseHitDamage() * Math.max(1.4, meteorPotency),
          {
            burnDps: this.computeBaseHitDamage() * 0.45,
            burnSec: 3.0,
            allowTriggers: false,
          },
        );
      }

      if (
        isCrit &&
        this.getSetPieceCount('celestial_lotus') >= 4 &&
        this.icdLotusCrit <= 0
      ) {
        this.icdLotusCrit = 0.45;
        for (let k = 0; k < 3; k++) {
          const ang =
            angleBetween(this.playerX, this.playerY, enemy.x, enemy.y) + (k - 1) * 0.35;
          this.spawnPlayerProjectile({
            x: this.playerX + Math.cos(ang) * 20,
            y: this.playerY + Math.sin(ang) * 20,
            angle: ang,
            speed: 740,
            radius: 16,
            damage: this.computeBaseHitDamage() * 0.85,
            color: 0x5eead4,
            style: 'sword',
            pierce: 3,
            homing: true,
            maxAge: 1.1,
            explosiveRadius: 65,
          });
        }
      }

      if (
        isCrit &&
        this.getSetPieceCount('abyss_reaper') >= 3 &&
        this.icdAfterimage <= 0
      ) {
        this.icdAfterimage = 0.3;
        this.events.push({
          type: 'slash_arc',
          x: enemy.x,
          y: enemy.y,
          angle: randRange(0, TWO_PI),
          radius: 96,
          arcDeg: 200,
          color: 0xf43f5e,
          width: 34,
          archetype: 'greatsword',
          durationSec: 0.2,
        });
        this.applyDamageToEnemy(enemy, this.computeBaseHitDamage() * 0.9, {
          allowTriggers: false,
        });
      }
    }

    if (enemy.tier !== 'dummy' && enemy.hp <= 0) {
      this.handleEnemyKilled(enemy);
    }
  }

  private triggerChainLightningFrom(
    startX: number,
    startY: number,
    damage: number,
    maxTargets: number,
    firstExcludeId?: string,
  ): void {
    const visited = new Set<string>();
    if (firstExcludeId) visited.add(firstExcludeId);
    const points: Vec2[] = [{ x: startX, y: startY }];
    let curX = startX;
    let curY = startY;

    for (let jump = 0; jump < maxTargets; jump++) {
      const next = this.findNearestEnemyTo(curX, curY, 270, visited);
      if (!next) break;
      visited.add(next.id);
      points.push({ x: next.x, y: next.y });
      curX = next.x;
      curY = next.y;
      this.applyDamageToEnemy(next, damage, {
        allowTriggers: false,
        damageKind: 'lightning',
      });
    }

    if (points.length >= 2) {
      this.events.push({
        type: 'chain_lightning',
        points,
        color: 0x818cf8,
      });
    }
  }

  private triggerFrostNova(cx: number, cy: number): void {
    if (this.icdFrostNova > 0) return;
    this.icdFrostNova = 0.8;
    const potency = Math.max(1.1, this.stats.activeAffixEffects.frost_nova ?? 1.2);
    this.events.push({
      type: 'frost_nova',
      x: cx,
      y: cy,
      radius: 158,
    });
    this.damageEnemiesInCircle(cx, cy, 162, this.computeBaseHitDamage() * potency, {
      freezeSec: 1.65,
      allowTriggers: false,
      damageKind: 'frost',
    });
  }

  private handleEnemyKilled(enemy: EnemyEntity): void {
    if (!enemy.alive || enemy.tier === 'dummy') return;
    enemy.alive = false;
    enemy.hp = 0;
    this.runKills += 1;

    if (!this.awakeningActive) {
      this.awakeningEnergy = Math.min(
        AWAKENING_MAX_ENERGY,
        this.awakeningEnergy +
          (enemy.tier === 'boss' ? 40 : enemy.tier === 'elite' ? 18 : 8.5),
      );
    }

    if (this.stats.killHeal > 0 && this.hp < this.stats.maxHp) {
      this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.killHeal);
    }

    if ((this.stats.activeAffixEffects.blood_giant_blade ?? 0) > 0) {
      this.bloodBladeStacks = Math.min(15, this.bloodBladeStacks + 1);
      this.bloodBladeDecayTimer = 8.0;
    }

    if (
      (this.stats.activeAffixEffects.frost_nova ?? 0) > 0 &&
      Math.random() < 0.45
    ) {
      this.triggerFrostNova(enemy.x, enemy.y);
    }

    const explodeRatio = this.stats.activeAffixEffects.chain_explode ?? 0;
    if (explodeRatio > 0 || this.getSetPieceCount('dragon_sovereign') >= 5) {
      const ratio = Math.max(0.35, explodeRatio);
      const blastDmg = Math.max(this.computeBaseHitDamage() * 1.15, enemy.maxHp * ratio);
      this.events.push({
        type: 'explosion',
        x: enemy.x,
        y: enemy.y,
        radius: 132,
        color: 0xff5a1f,
      });
      this.damageEnemiesInCircle(enemy.x, enemy.y, 136, blastDmg, {
        allowTriggers: false,
        excludeId: enemy.id,
      });
    }

    // Chapter Boss kill immediately unlocks next chapter / Endless Abyss!
    if (enemy.tier === 'boss' && this.mode === 'dungeon') {
      this.handleChapterBossCleared();
    }

    this.dropLootForEnemy(enemy);
  }

  private handleChapterBossCleared(): void {
    const ch = this.chapterId;
    this.chapterSigils[ch] = (this.chapterSigils[ch] ?? 0) + 1;
    const chIdx = CHAPTER_ORDER.indexOf(ch);
    const curMeta = CHAPTER_CONFIG[ch];

    if (chIdx >= 0 && chIdx < CHAPTER_ORDER.length - 1) {
      const nextCh = CHAPTER_ORDER[chIdx + 1];
      if (!this.unlockedChapters.includes(nextCh)) {
        this.unlockedChapters = CHAPTER_ORDER.filter(
          (c) => this.unlockedChapters.includes(c) || c === nextCh,
        );
        const nextMeta = CHAPTER_CONFIG[nextCh];
        this.events.push({
          type: 'chapter_unlocked',
          chapterId: nextCh,
          label: nextMeta.name,
        });
        this.pushBanner(
          `系统：恭喜击杀教主通关【${curMeta.name}】，解锁高爆圣地【${nextMeta.name}】！`,
          'darkgold',
        );
      }
    } else if (ch === 'ch5_dragon_sanctum') {
      this.events.push({
        type: 'chapter_unlocked',
        chapterId: 'endless',
        label: ENDLESS_CHAPTER_NAME,
      });
      this.pushBanner(
        `系统：恭喜通关【开天辟地·巅峰神殿】，终局圣地【${ENDLESS_CHAPTER_NAME}】已开启！`,
        'darkgold',
      );
    }
  }

  /* ==========================================================================
   * ENEMY AI & MULTI-PHASE BOSS TELEGRAPHS
   * ========================================================================== */

  private updateEnemies(dt: number): void {
    const room = this.getCurrentRoom();

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.alive) {
        this.enemies.splice(i, 1);
        continue;
      }

      if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);

      if (e.tier === 'dummy') {
        if (e.hp < e.maxHp) {
          e.hp = Math.min(e.maxHp, e.hp + Math.round(e.maxHp * 0.08 * dt));
        }
        continue;
      }

      if (e.burnTimer > 0) {
        e.burnTimer = Math.max(0, e.burnTimer - dt);
        const burnDmg = Math.max(1, Math.round(e.burnDps * dt));
        e.hp -= burnDmg;
        if (e.hp <= 0) {
          this.handleEnemyKilled(e);
          this.enemies.splice(i, 1);
          continue;
        }
      }

      e.x += e.knockbackVx * dt;
      e.y += e.knockbackVy * dt;
      const kbDamp = Math.exp(-10 * dt);
      e.knockbackVx *= kbDamp;
      e.knockbackVy *= kbDamp;

      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        e.vx = 0;
        e.vy = 0;
        continue;
      }

      const slowFactor = e.freezeTimer > 0 ? 0.32 : 1.0;
      if (e.freezeTimer > 0) e.freezeTimer = Math.max(0, e.freezeTimer - dt);

      if (e.tier === 'boss' && (e.bossPhase ?? 1) === 1 && e.hp <= e.maxHp * 0.5) {
        e.bossPhase = 2;
        e.moveSpeed = Math.round(e.moveSpeed * 1.18);
        e.attackCooldown = Math.max(1.15, e.attackCooldown * 0.8);
        this.events.push({
          type: 'explosion',
          x: e.x,
          y: e.y,
          radius: 175,
          color: 0xf43f5e,
        });
        this.events.push({ type: 'screen_shake', intensity: 11, duration: 0.35 });
        this.pushBanner(`警告：${e.name} 进入狂暴二阶段！`, 'red');

        if (this.enemies.length + 2 <= MAX_ENEMIES) {
          for (let m = 0; m < 2; m++) {
            const ang = (m === 0 ? -1 : 1) * 1.1;
            this.enemies.push(
              createEnemyEntity({
                type: 'lava_drake',
                tier: 'normal',
                x: clamp(e.x + Math.cos(ang) * 110, 110, room.width - 110),
                y: clamp(e.y + Math.sin(ang) * 110, 110, room.height - 110),
                chapterId: this.chapterId,
                difficulty: this.difficulty,
              }),
            );
          }
        }
      }

      if (e.telegraphTimer > 0) {
        e.telegraphTimer -= dt;
        e.vx = 0;
        e.vy = 0;
        if (e.telegraphTimer <= 0) {
          const tx = e.telegraphX ?? e.x;
          const ty = e.telegraphY ?? e.y;
          const tr = e.telegraphRadius ?? 130;
          e.telegraphTimer = 0;
          this.events.push({
            type: 'explosion',
            x: tx,
            y: ty,
            radius: tr,
            color: 0xf43f5e,
          });
          this.events.push({ type: 'screen_shake', intensity: 8, duration: 0.22 });

          if (circleIntersectsCircle(tx, ty, tr, this.playerX, this.playerY, PLAYER_RADIUS)) {
            this.damagePlayer(e.attack * 1.65);
          }

          if (e.tier === 'boss' && (e.bossPhase ?? 1) >= 2) {
            const orbCount = 8;
            for (let k = 0; k < orbCount; k++) {
              const ang = (k / orbCount) * TWO_PI + this.elapsedSec;
              this.spawnEnemyProjectile(e.x, e.y, ang, 280, e.attack * 0.85, 0xf43f5e);
            }
          }
        }
        e.x = clamp(e.x, WALL_MARGIN, room.width - WALL_MARGIN);
        e.y = clamp(e.y, WALL_MARGIN, room.height - WALL_MARGIN);
        continue;
      }

      const dx = this.playerX - e.x;
      const dy = this.playerY - e.y;
      const d = Math.hypot(dx, dy) || 1;
      e.angle = Math.atan2(dy, dx);
      e.facing = dx >= 0 ? 1 : -1;

      const isRangedEnemy =
        e.type === 'necromancer' ||
        e.type === 'laser_sentry' ||
        e.type === 'lava_drake' ||
        e.type === 'elemental_wyrm';

      const desiredDist = isRangedEnemy ? e.attackRange * 0.78 : e.attackRange + PLAYER_RADIUS - 6;

      if (d > desiredDist) {
        const spd = e.moveSpeed * slowFactor;
        e.vx = (dx / d) * spd;
        e.vy = (dy / d) * spd;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
      } else {
        e.vx = 0;
        e.vy = 0;
      }

      for (let j = i - 1; j >= 0; j--) {
        const other = this.enemies[j];
        if (!other.alive || other.tier === 'dummy') continue;
        const ox = e.x - other.x;
        const oy = e.y - other.y;
        const minSep = (e.radius + other.radius) * 0.82;
        const d2 = ox * ox + oy * oy;
        if (d2 > 0.01 && d2 < minSep * minSep) {
          const distNow = Math.sqrt(d2);
          const push = (minSep - distNow) * 0.35;
          const nx = ox / distNow;
          const ny = oy / distNow;
          e.x += nx * push;
          e.y += ny * push;
          other.x -= nx * push;
          other.y -= ny * push;
        }
      }

      e.x = clamp(e.x, WALL_MARGIN, room.width - WALL_MARGIN);
      e.y = clamp(e.y, WALL_MARGIN, room.height - WALL_MARGIN);

      e.attackTimer -= dt * slowFactor;
      if (e.attackTimer <= 0) {
        if (e.tier === 'boss') {
          const telegraphDuration = (e.bossPhase ?? 1) >= 2 ? 1.05 : 1.3;
          e.telegraphMaxTimer = telegraphDuration;
          e.telegraphTimer = telegraphDuration;
          e.telegraphX = this.playerX;
          e.telegraphY = this.playerY;
          e.telegraphRadius = (e.bossPhase ?? 1) >= 2 ? 148 : 128;
          e.attackTimer = e.attackCooldown + 0.9;
        } else if (e.tier === 'elite' && d < 260 && Math.random() < 0.45) {
          e.telegraphMaxTimer = 1.15;
          e.telegraphTimer = 1.15;
          e.telegraphX = this.playerX;
          e.telegraphY = this.playerY;
          e.telegraphRadius = 96;
          e.attackTimer = e.attackCooldown + 0.8;
        } else if (isRangedEnemy && d <= e.attackRange + 50) {
          this.spawnEnemyProjectile(e.x, e.y, e.angle, 310, e.attack, 0xc084fc);
          e.attackTimer = e.attackCooldown;
        } else if (d <= e.attackRange + PLAYER_RADIUS + e.radius * 0.5) {
          this.damagePlayer(e.attack);
          e.attackTimer = e.attackCooldown;
        }
      }
    }
  }

  private damagePlayer(rawAmount: number): void {
    if (this.invulnerableTimer > 0 || this.awakeningActive) return;

    const mitigated = Math.max(
      1,
      Math.round(rawAmount * (1 - this.stats.damageReduction)),
    );

    let remaining = mitigated;
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, remaining);
      this.shield -= absorbed;
      remaining -= absorbed;
    }

    if (remaining > 0) {
      this.hp = Math.max(0, this.hp - remaining);
      this.events.push({
        type: 'damage_number',
        x: this.playerX,
        y: this.playerY - 34,
        text: `-${remaining}`,
        value: remaining,
        kind: 'player_hit',
        color: 0xf43f5e,
        scale: 1.05,
      });
      this.events.push({ type: 'screen_shake', intensity: 4, duration: 0.1 });

      if ((this.stats.activeAffixEffects.frost_nova ?? 0) > 0) {
        this.triggerFrostNova(this.playerX, this.playerY);
      }
    }

    if (this.hp <= 0) {
      this.hp = this.stats.maxHp;
      this.shield = this.maxShield;
      this.invulnerableTimer = 2.2;
      this.projectiles = this.projectiles.filter((p) => !p.fromEnemy);
      this.events.push({
        type: 'explosion',
        x: this.playerX,
        y: this.playerY,
        radius: 210,
        color: 0xfbbf24,
      });
      this.events.push({
        type: 'damage_number',
        x: this.playerX,
        y: this.playerY - 46,
        text: '复活神戒护体!',
        value: this.stats.maxHp,
        kind: 'heal',
        color: 0x4ade80,
        scale: 1.35,
      });
      this.pushBanner('提示：复活护体神威触发，满血再战且爆装 100% 保留！', 'orange');
    }
  }

  /* ==========================================================================
   * LOOT DROPS, TARGETED CHAPTER SETS, 4-STAGE DRAGON PET & AUTO-PICKUP
   * ========================================================================== */

  private getCurrentBaseItemLevel(): number {
    if (this.mode === 'endless') {
      return 55 + this.endlessFloor * 2;
    }
    return CHAPTER_CONFIG[this.chapterId].baseItemLevel + this.currentRoomIndex * 2;
  }

  private pickDarkGoldSetForDrop(): DarkGoldSetId {
    if (this.mode === 'endless') {
      return pickRandom(DARKGOLD_SET_ORDER);
    }
    const targetSets = CHAPTER_CONFIG[this.chapterId].targetSets;
    if (targetSets.length > 0 && Math.random() < 0.78) {
      return pickRandom(targetSets);
    }
    return pickRandom(DARKGOLD_SET_ORDER);
  }

  private dropLootForEnemy(enemy: EnemyEntity): void {
    const diffMeta = DIFFICULTY_CONFIG[this.difficulty];
    const ilvl =
      this.getCurrentBaseItemLevel() +
      (enemy.tier === 'boss' ? 4 : enemy.tier === 'elite' ? 2 : 0);

    const greedBonus = (this.stats.activeAffixEffects.greed_hand ?? 0) > 0;
    const goldMult =
      (1 + this.stats.goldFind) * (greedBonus && Math.random() < 0.45 ? 2 : 1);
    const goldAmount = Math.max(8, Math.round(enemy.goldValue * goldMult));

    const coinBundles = enemy.tier === 'boss' ? 6 : enemy.tier === 'elite' ? 3 : 1;
    for (let i = 0; i < coinBundles; i++) {
      const ang = randRange(0, TWO_PI);
      this.spawnLootDrop({
        kind: 'gold',
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(ang) * randRange(50, 150),
        vy: Math.sin(ang) * randRange(50, 150),
        rarity: 'white',
        amount: Math.max(5, Math.round(goldAmount / coinBundles)),
      });
    }

    const orbChance =
      enemy.tier === 'boss' ? 1.0 : enemy.tier === 'elite' ? 0.85 : 0.24;
    if (Math.random() < orbChance) {
      const ang = randRange(0, TWO_PI);
      this.spawnLootDrop({
        kind: 'health_orb',
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(ang) * randRange(40, 110),
        vy: Math.sin(ang) * randRange(40, 110),
        rarity: 'green',
        amount: Math.round(this.stats.maxHp * 0.24),
      });
    }

    const effectiveMf = this.stats.magicFind + (greedBonus ? 0.28 : 0);

    if (enemy.tier === 'boss') {
      const extraGreedDrops =
        this.getSetPieceCount('greed_dragon') >= 3 ? randInt(1, 3) : 0;
      const totalItems = randInt(10, 12) + extraGreedDrops;

      for (let i = 0; i < totalItems; i++) {
        const ang = (i / totalItems) * TWO_PI + randRange(-0.18, 0.18);
        let forcedRarity: RarityTier | undefined;
        let forcedSetId: DarkGoldSetId | undefined;

        if (i === 0 || (this.mode === 'endless' && i === 1)) {
          forcedRarity = 'darkgold';
          forcedSetId = this.pickDarkGoldSetForDrop();
        } else if (i <= 2) {
          forcedRarity = 'red';
        } else if (i <= 5) {
          forcedRarity = 'orange';
        } else if (i <= 8) {
          forcedRarity = 'purple';
        }

        const item = generateItem({
          itemLevel: ilvl,
          rarity: forcedRarity,
          setId: forcedSetId,
          magicFind: effectiveMf + 0.65,
          difficultyMult: diffMeta.dropRateMultiplier * 1.6,
          minRarity: 'blue',
        });

        this.spawnLootDrop({
          kind: 'item',
          x: enemy.x,
          y: enemy.y,
          vx: Math.cos(ang) * randRange(120, 250),
          vy: Math.sin(ang) * randRange(100, 210),
          rarity: item.rarity,
          item,
        });
      }

      const shardBase =
        this.mode === 'endless'
          ? 7 + Math.floor(this.endlessFloor / 5) * 2
          : diffMeta.guaranteedDarkGoldShards
            ? randInt(9, 14)
            : randInt(5, 9);

      this.spawnLootDrop({
        kind: 'darkgold_shard',
        x: enemy.x,
        y: enemy.y,
        vx: randRange(-90, 90),
        vy: randRange(-90, 90),
        rarity: 'darkgold',
        amount: shardBase,
      });

      if (this.mode === 'dungeon') {
        this.spawnLootDrop({
          kind: 'chapter_sigil',
          x: enemy.x,
          y: enemy.y,
          vx: randRange(-90, 90),
          vy: randRange(-90, 90),
          rarity: 'orange',
          amount: 1,
        });
      }

      if (this.dragonPet.stage >= 4) {
        this.spawnLootDrop({
          kind: 'dragon_chest',
          x: enemy.x,
          y: enemy.y,
          vx: randRange(-85, 85),
          vy: randRange(-85, 85),
          rarity: 'darkgold',
          amount: randInt(3, 5),
        });
      }

      this.secondsSinceHighDrop = 0;
      this.events.push({ type: 'screen_shake', intensity: 14, duration: 0.45 });
      this.pushBanner(`系统：教主【${enemy.name}】已被击杀，满屏十彩光柱狂暴爆出！`, 'darkgold');
      return;
    }

    if (enemy.tier === 'elite') {
      const greedExtra =
        this.getSetPieceCount('greed_dragon') >= 3 ? randInt(1, 3) : 0;
      const count = 2 + (Math.random() < 0.65 ? 1 : 0) + greedExtra;
      for (let i = 0; i < count; i++) {
        const ang = randRange(0, TWO_PI);
        const minR: RarityTier = i === 0 || i >= 3 ? 'purple' : 'blue';
        const item = generateItem({
          itemLevel: ilvl,
          magicFind: effectiveMf + 0.45,
          difficultyMult: diffMeta.dropRateMultiplier * 1.45,
          minRarity: minR,
        });
        const finalItem =
          item.rarity === 'darkgold'
            ? generateItem({
                itemLevel: ilvl,
                rarity: 'darkgold',
                setId: this.pickDarkGoldSetForDrop(),
                magicFind: effectiveMf + 0.45,
              })
            : item;
        if (RARITY_RANK[finalItem.rarity] >= RARITY_RANK.purple) {
          this.secondsSinceHighDrop = 0;
        }
        this.spawnLootDrop({
          kind: 'item',
          x: enemy.x,
          y: enemy.y,
          vx: Math.cos(ang) * randRange(80, 175),
          vy: Math.sin(ang) * randRange(70, 155),
          rarity: finalItem.rarity,
          item: finalItem,
        });
      }

      if (diffMeta.guaranteedDarkGoldShards || this.mode === 'endless') {
        this.spawnLootDrop({
          kind: 'darkgold_shard',
          x: enemy.x,
          y: enemy.y,
          vx: randRange(-75, 75),
          vy: randRange(-75, 75),
          rarity: 'darkgold',
          amount: randInt(1, 3),
        });
      }
      return;
    }

    const pityTriggered = this.secondsSinceHighDrop >= 11.5;
    if (pityTriggered || Math.random() < 0.42) {
      const ang = randRange(0, TWO_PI);
      const rolled = generateItem({
        itemLevel: ilvl,
        magicFind: effectiveMf + (pityTriggered ? 0.55 : 0.15),
        difficultyMult: diffMeta.dropRateMultiplier * (pityTriggered ? 1.5 : 1.15),
        minRarity: pityTriggered ? 'purple' : 'white',
      });
      const item =
        rolled.rarity === 'darkgold'
          ? generateItem({
              itemLevel: ilvl,
              rarity: 'darkgold',
              setId: this.pickDarkGoldSetForDrop(),
              magicFind: effectiveMf,
            })
          : rolled;
      if (RARITY_RANK[item.rarity] >= RARITY_RANK.purple) {
        this.secondsSinceHighDrop = 0;
      }
      this.spawnLootDrop({
        kind: 'item',
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(ang) * randRange(65, 145),
        vy: Math.sin(ang) * randRange(65, 145),
        rarity: item.rarity,
        item,
      });
    }
  }

  private spawnLootDrop(opts: {
    kind: LootDropKind;
    x: number;
    y: number;
    vx: number;
    vy: number;
    rarity: RarityTier;
    item?: ItemInstance;
    amount?: number;
  }): void {
    if (this.lootDrops.length >= MAX_LOOT_DROPS) {
      const oldest = this.lootDrops.shift();
      if (oldest && !oldest.collected) {
        this.collectLootDrop(oldest);
      }
    }

    const rCfg = RARITY_CONFIG[opts.rarity];
    const drop: LootDropEntity = {
      id: makeUid('loot'),
      kind: opts.kind,
      x: opts.x,
      y: opts.y,
      z: 14,
      vx: opts.vx,
      vy: opts.vy,
      vz:
        opts.kind === 'item' && RARITY_RANK[opts.rarity] >= 3
          ? randRange(275, 360)
          : randRange(190, 270),
      rarity: opts.rarity,
      item: opts.item,
      amount: opts.amount,
      age: 0,
      landed: false,
      magnetized: false,
      collected: false,
      beamHeight:
        opts.kind === 'item'
          ? rCfg.beamHeight
          : opts.kind === 'dragon_chest'
            ? 480
            : opts.kind === 'darkgold_shard'
              ? 280
              : 0,
    };

    this.lootDrops.push(drop);

    this.events.push({
      type: 'loot_dropped',
      kind: opts.kind,
      rarity: opts.rarity,
      x: opts.x,
      y: opts.y,
    });

    if (opts.kind === 'item' && opts.item && rCfg.epicDropCeremony) {
      this.events.push({
        type: 'epic_drop_flash',
        color: rCfg.colorInt,
        rarity: opts.rarity,
        itemName: opts.item.name,
      });
      const dropLoc = formatMirMapLocation({
        mode: this.mode,
        chapterId: this.chapterId,
        endlessFloor: this.endlessFloor,
        x: opts.x,
        y: opts.y,
        roomIndex: this.currentRoomIndex,
      });
      this.pushBanner(formatHeroEngineDropNotice(opts.item.name, dropLoc), opts.rarity);
    }
  }

  private updateDragonPetAndLoot(dt: number): void {
    const room = this.getCurrentRoom();

    let targetLoot: LootDropEntity | null = null;
    let bestLootDistSq = Infinity;

    const autoVacuumAll =
      this.dragonPet.stage >= 2 || (room.cleared && this.roomClearedElapsed > 1.3);
    const pickupRadius = autoVacuumAll ? 2200 : this.dragonPet.autoLootRadius;

    for (let i = this.lootDrops.length - 1; i >= 0; i--) {
      const drop = this.lootDrops[i];
      if (drop.collected) {
        this.lootDrops.splice(i, 1);
        continue;
      }

      drop.age += dt;

      if (!drop.landed) {
        drop.x = clamp(drop.x + drop.vx * dt, WALL_MARGIN, room.width - WALL_MARGIN);
        drop.y = clamp(drop.y + drop.vy * dt, WALL_MARGIN, room.height - WALL_MARGIN);
        drop.vz -= LOOT_GRAVITY * dt;
        drop.z += drop.vz * dt;
        if (drop.z <= 0) {
          drop.z = 0;
          if (Math.abs(drop.vz) > 110) {
            drop.vz = -drop.vz * 0.34;
            drop.vx *= 0.45;
            drop.vy *= 0.45;
          } else {
            drop.vz = 0;
            drop.vx = 0;
            drop.vy = 0;
            drop.landed = true;
          }
        }
      }

      let minDisplaySec = 0.42;
      if (drop.kind === 'item') {
        const rank = RARITY_RANK[drop.rarity];
        if (rank >= RARITY_RANK.orange) {
          minDisplaySec = 1.85;
        } else if (rank >= RARITY_RANK.purple) {
          minDisplaySec = 1.45;
        } else {
          minDisplaySec = 1.1;
        }
      } else if (drop.kind === 'dragon_chest') {
        minDisplaySec = 1.6;
      } else if (drop.kind === 'darkgold_shard') {
        minDisplaySec = 1.25;
      }
      if (
        ((drop.kind === 'item' || drop.kind === 'dragon_chest') &&
          !drop.landed &&
          drop.age < 1.35) ||
        drop.age < minDisplaySec
      ) {
        continue;
      }

      const d2Player = distSq(drop.x, drop.y, this.playerX, this.playerY);
      const d2Pet = distSq(drop.x, drop.y, this.dragonPet.x, this.dragonPet.y);

      if (d2Player < pickupRadius * pickupRadius || d2Pet < 145 * 145) {
        drop.magnetized = true;
      }

      if (drop.magnetized) {
        const ang = angleBetween(drop.x, drop.y, this.playerX, this.playerY);
        const pullSpeed = 520 + drop.age * 160;
        drop.x += Math.cos(ang) * pullSpeed * dt;
        drop.y += Math.sin(ang) * pullSpeed * dt;
        drop.z = Math.max(0, drop.z - 120 * dt);

        if (distSq(drop.x, drop.y, this.playerX, this.playerY) <= 34 * 34) {
          this.collectLootDrop(drop);
          this.lootDrops.splice(i, 1);
          continue;
        }
      } else if (d2Pet < bestLootDistSq) {
        bestLootDistSq = d2Pet;
        targetLoot = drop;
      }
    }

    this.dragonPet.targetLootId = targetLoot?.id ?? null;
    const desiredX = targetLoot
      ? targetLoot.x
      : this.playerX - this.facing * 56 + Math.cos(this.elapsedSec * 2.1) * 14;
    const desiredY = targetLoot
      ? targetLoot.y
      : this.playerY - 40 + Math.sin(this.elapsedSec * 2.8) * 12;

    const pdx = desiredX - this.dragonPet.x;
    const pdy = desiredY - this.dragonPet.y;
    const pDist = Math.hypot(pdx, pdy);
    if (pDist > 4) {
      const petSpeed = targetLoot ? 420 : 310;
      const step = Math.min(pDist, petSpeed * dt);
      this.dragonPet.x += (pdx / pDist) * step;
      this.dragonPet.y += (pdy / pDist) * step;
    }

    this.dragonPet.breathTimer -= dt;
    if (this.dragonPet.breathTimer <= 0) {
      const range = this.dragonPet.stage >= 3 ? 420 : 340;
      const foe = this.findNearestEnemyTo(this.dragonPet.x, this.dragonPet.y, range);
      if (foe) {
        this.dragonPet.breathTimer = this.dragonPet.breathCooldown;
        this.executeDragonBreath(foe);
      }
    }
  }

  private executeDragonBreath(target: EnemyEntity): void {
    const stage = this.dragonPet.stage;
    const sx = this.dragonPet.x;
    const sy = this.dragonPet.y;
    const ang = angleBetween(sx, sy, target.x, target.y);
    const baseHit = this.computeBaseHitDamage();

    this.events.push({
      type: 'dragon_breath',
      x: sx,
      y: sy,
      angle: ang,
      stage,
    });

    if (stage === 1) {
      this.spawnPlayerProjectile({
        x: sx,
        y: sy,
        angle: ang,
        speed: 520,
        radius: 15,
        damage: baseHit * 0.85,
        color: 0xff6b2b,
        style: 'fireball',
        pierce: 1,
        homing: true,
        maxAge: 1.0,
        explosiveRadius: 65,
      });
    } else if (stage === 2) {
      const coneRad = 75 * DEG_TO_RAD;
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (!e.alive) continue;
        if (isCircleInSector(e.x, e.y, e.radius, sx, sy, ang, coneRad, 260)) {
          this.applyDamageToEnemy(e, baseHit * 1.55, {
            burnDps: baseHit * 0.45,
            burnSec: 3.0,
            allowTriggers: false,
            damageKind: 'burn',
          });
        }
      }
    } else if (stage === 3) {
      this.spawnPlayerProjectile({
        x: sx,
        y: sy,
        angle: ang,
        speed: 740,
        radius: 34,
        damage: baseHit * 2.15,
        color: 0xff4d1a,
        style: 'wave',
        pierce: 12,
        homing: false,
        maxAge: 0.9,
        explosiveRadius: 80,
      });
    } else {
      this.spawnPlayerProjectile({
        x: sx,
        y: sy,
        angle: ang,
        speed: 780,
        radius: 40,
        damage: baseHit * 2.85,
        color: 0xfbbf24,
        style: 'wave',
        pierce: 16,
        homing: false,
        maxAge: 0.95,
        explosiveRadius: 115,
      });
      this.events.push({
        type: 'explosion',
        x: target.x,
        y: target.y,
        radius: 120,
        color: 0xfbbf24,
      });
      this.damageEnemiesInCircle(target.x, target.y, 125, baseHit * 1.4, {
        forceCrit: true,
        allowTriggers: false,
      });
    }
  }

  private collectAllActiveLoot(): void {
    for (let i = 0; i < this.lootDrops.length; i++) {
      if (!this.lootDrops[i].collected) {
        this.collectLootDrop(this.lootDrops[i]);
      }
    }
    this.lootDrops = [];
  }

  private collectLootDrop(drop: LootDropEntity): void {
    drop.collected = true;

    if (drop.kind === 'gold') {
      const amt = drop.amount ?? 15;
      this.gold += amt;
      this.runGoldEarned += amt;
      this.events.push({
        type: 'damage_number',
        x: this.playerX + randRange(-16, 16),
        y: this.playerY - 38,
        text: `+${formatCompactNumber(amt)}元宝`,
        value: amt,
        kind: 'gold',
        color: 0xfbbf24,
        scale: 0.92,
      });
      this.events.push({
        type: 'loot_picked',
        kind: 'gold',
        rarity: 'white',
        label: `+${amt} 元宝`,
        amount: amt,
      });
      return;
    }

    if (drop.kind === 'health_orb') {
      const heal = drop.amount ?? Math.round(this.stats.maxHp * 0.22);
      this.hp = Math.min(this.stats.maxHp, this.hp + heal);
      this.events.push({
        type: 'damage_number',
        x: this.playerX,
        y: this.playerY - 40,
        text: `+${heal}`,
        value: heal,
        kind: 'heal',
        color: 0x4ade80,
        scale: 1.05,
      });
      this.events.push({
        type: 'loot_picked',
        kind: 'health_orb',
        rarity: 'green',
        label: `生命恢复 +${heal}`,
        amount: heal,
      });
      return;
    }

    if (drop.kind === 'darkgold_shard') {
      const amt = drop.amount ?? 2;
      this.darkGoldShards += amt;
      this.events.push({
        type: 'loot_picked',
        kind: 'darkgold_shard',
        rarity: 'darkgold',
        label: `十彩神石 +${amt}`,
        amount: amt,
      });
      return;
    }

    if (drop.kind === 'chapter_sigil') {
      const amt = drop.amount ?? 1;
      this.chapterSigils[this.chapterId] =
        (this.chapterSigils[this.chapterId] ?? 0) + amt;
      this.events.push({
        type: 'loot_picked',
        kind: 'chapter_sigil',
        rarity: 'orange',
        label: `教主令牌 +${amt}`,
        amount: amt,
      });
      return;
    }

    if (drop.kind === 'dragon_chest') {
      const count = drop.amount ?? 4;
      const ilvl = this.getCurrentBaseItemLevel() + 6;
      for (let k = 0; k < count; k++) {
        const tier: RarityTier = k === 0 ? 'darkgold' : k === 1 ? 'red' : 'orange';
        const bonusItem = generateItem({
          itemLevel: ilvl,
          rarity: tier,
          setId: tier === 'darkgold' ? this.pickDarkGoldSetForDrop() : undefined,
          magicFind: this.stats.magicFind + 0.5,
        });
        this.addItemToInventory(bonusItem);
        this.runItemsFound += 1;
      }
      this.events.push({
        type: 'explosion',
        x: this.playerX,
        y: this.playerY,
        radius: 160,
        color: 0xfbbf24,
      });
      this.events.push({
        type: 'loot_picked',
        kind: 'dragon_chest',
        rarity: 'darkgold',
        label: `圣龙天关宝匣 (+${count} 件高阶神装)`,
        amount: count,
      });
      this.pushBanner(
        `提示：【${this.dragonPet.name}】开启圣龙天关宝匣，额外爆出 ${count} 件高阶刺影神装！`,
        'darkgold',
      );
      return;
    }

    if (drop.kind === 'item' && drop.item) {
      const item = drop.item;
      this.runItemsFound += 1;

      if (
        this.autoFilterRarity &&
        RARITY_RANK[item.rarity] <= RARITY_RANK[this.autoFilterRarity]
      ) {
        this.applySalvageReward(item);
        this.events.push({
          type: 'loot_picked',
          kind: 'item',
          rarity: item.rarity,
          label: `圣龙吞噬回收 ${item.name} (+${item.sellValue}元宝)`,
          item,
        });
        return;
      }

      this.addItemToInventory(item);
      this.events.push({
        type: 'loot_picked',
        kind: 'item',
        rarity: item.rarity,
        label: `获得 ${item.name}`,
        item,
      });
    }
  }

  private addItemToInventory(item: ItemInstance): void {
    if (this.inventory.length >= INVENTORY_CAPACITY) {
      let weakestIdx = -1;
      let weakestScore = Infinity;
      for (let i = 0; i < this.inventory.length; i++) {
        const it = this.inventory[i];
        if (!it.locked && it.rarity !== 'darkgold' && it.powerScore < weakestScore) {
          weakestScore = it.powerScore;
          weakestIdx = i;
        }
      }
      if (weakestIdx !== -1 && item.powerScore > weakestScore) {
        const removed = this.inventory.splice(weakestIdx, 1)[0];
        this.applySalvageReward(removed);
        this.inventory.unshift(item);
      } else {
        this.applySalvageReward(item);
      }
    } else {
      this.inventory.unshift(item);
    }
  }

  private applySalvageReward(item: ItemInstance): void {
    this.gold += item.sellValue;
    this.dust += item.dustValue;
    this.darkGoldShards += getItemSalvageShards(item);
    this.feedDragonXp(getItemDragonXp(item));
  }

  private feedDragonXp(xpGain: number): void {
    if (xpGain <= 0) return;
    const prevStage = this.dragonPet.stage;
    this.dragonPet.xp += xpGain;

    while (this.dragonPet.xp >= this.dragonPet.xpToNext) {
      this.dragonPet.xp -= this.dragonPet.xpToNext;
      this.dragonPet.level += 1;
      this.dragonPet.xpToNext = Math.round(this.dragonPet.xpToNext * 1.32);

      const newStage = getDragonStageForLevel(this.dragonPet.level);
      if (newStage > this.dragonPet.stage) {
        const spec = DRAGON_STAGE_SPECS[newStage];
        this.dragonPet.stage = newStage;
        this.dragonPet.name = spec.name;
        this.dragonPet.autoLootRadius = spec.autoLootRadius;
        this.dragonPet.breathCooldown = spec.breathCooldown;
        this.dragonPet.magicFindBonus = spec.magicFindBonus;
        this.dragonPet.damageAuraBonus = spec.damageAuraBonus;
      }
    }

    if (this.dragonPet.stage > prevStage) {
      this.stats = this.recomputeStats(false);
      this.events.push({
        type: 'dragon_evolved',
        x: this.dragonPet.x,
        y: this.dragonPet.y,
        stage: this.dragonPet.stage,
        name: this.dragonPet.name,
      });
      this.events.push({
        type: 'explosion',
        x: this.dragonPet.x,
        y: this.dragonPet.y,
        radius: 150,
        color: 0xfbbf24,
      });
      this.pushBanner(
        `系统：恭喜！护体神兽进化为【${this.dragonPet.name}】！`,
        'darkgold',
      );
    }
  }

  /* ==========================================================================
   * ROOM WAVES, TREASURE CHEST PROXIMITY, DOOR TRANSITIONS & ENDLESS ADVANCEMENT
   * ========================================================================== */

  private enterRoom(
    roomIndex: number,
    enteredFromDir: RoomDirection | null,
    isInitial = false,
  ): void {
    if (!isInitial && this.lootDrops.length > 0) {
      this.collectAllActiveLoot();
    }

    this.currentRoomIndex = roomIndex;
    const room = this.rooms[roomIndex];
    room.visited = true;
    this.projectiles = [];
    this.enemies = [];
    this.roomClearedElapsed = 0;
    this.doorCooldown = 0.72;

    if (enteredFromDir) {
      const entryPos = getEntryPosition(room, enteredFromDir);
      this.playerX = entryPos.x;
      this.playerY = entryPos.y;
      this.dragonPet.x = this.playerX - 45;
      this.dragonPet.y = this.playerY - 35;
    }

    if (!room.cleared) {
      room.currentWave = 1;
      this.enemies = spawnWaveEnemies(room, 0, this.chapterId, this.difficulty);
    }

    const savedLoot = this.roomLootArchive.get(room.id);
    if (savedLoot && savedLoot.length > 0) {
      this.lootDrops = savedLoot;
      this.roomLootArchive.delete(room.id);
    }

    this.events.push({
      type: 'room_changed',
      roomId: room.id,
      roomIndex: room.index,
      roomType: room.type,
      chapterId: this.chapterId,
    });

    if (room.type === 'boss' && !room.cleared) {
      const boss = this.enemies.find((e) => e.tier === 'boss');
      if (boss) {
        this.events.push({
          type: 'boss_spawned',
          bossName: boss.name,
          bossType: boss.type,
        });
        this.pushBanner(`警告：终极教主【${boss.name}】现身！`, 'red');
      }
    } else if (room.type === 'treasure' && !room.chestOpened) {
      this.pushBanner('提示：发现天关秘宝殿，靠近中央皇冠宝匣即可爆出光柱！', 'orange');
    }
  }

  private updateRoomProgression(dt: number): void {
    const room = this.getCurrentRoom();

    // Treasure room: walking near center golden chest pops it open immediately!
    if (room.type === 'treasure' && !room.chestOpened) {
      const cx = room.width * 0.5;
      const cy = room.height * 0.5;
      if (dist(this.playerX, this.playerY, cx, cy) <= TREASURE_CHEST_TRIGGER_RADIUS) {
        this.openTreasureChest(room);
      }
    }

    if (!room.cleared && this.enemies.length === 0) {
      if (room.currentWave < room.waveCount) {
        const nextWaveIdx = room.currentWave;
        room.currentWave += 1;
        this.enemies =
          this.mode === 'endless'
            ? spawnEndlessWaveEnemies(room, nextWaveIdx, this.endlessFloor, this.difficulty)
            : spawnWaveEnemies(room, nextWaveIdx, this.chapterId, this.difficulty);
      } else {
        room.cleared = true;
        this.roomClearedElapsed = 0;

        if (room.type === 'treasure' && !room.chestOpened) {
          this.openTreasureChest(room);
        } else if (room.type === 'boss') {
          this.pushBanner('系统：当前圣地教主已清剿！可点击「回城」合成强化或挑战下一圣地！', 'darkgold');
        } else if (this.mode === 'endless') {
          if (this.endlessFloor > this.highestEndlessFloor) {
            this.highestEndlessFloor = this.endlessFloor;
          }
          this.events.push({
            type: 'endless_floor_cleared',
            floor: this.endlessFloor,
            highestFloor: this.highestEndlessFloor,
          });
          this.pushBanner(
            `系统：幻境 B${this.endlessFloor}层清剿完毕！踏入北方传送阵进入 B${this.endlessFloor + 1}层！`,
            'purple',
          );
        }
      }
    }

    if (room.cleared) {
      this.roomClearedElapsed += dt;

      if (this.doorCooldown <= 0) {
        const dirs: RoomDirection[] = ['north', 'south', 'east', 'west'];
        for (let i = 0; i < dirs.length; i++) {
          const dir = dirs[i];
          const destId = room.doors[dir];
          if (!destId) continue;
          const doorPos = getDoorWorldPosition(room, dir);
          if (
            dist(this.playerX, this.playerY, doorPos.x, doorPos.y) <=
            DOOR_TRIGGER_RADIUS
          ) {
            if (this.mode === 'endless' && destId === 'next_floor') {
              this.advanceEndlessFloor();
              return;
            }
            const destIdx = this.rooms.findIndex((r) => r.id === destId);
            if (destIdx !== -1) {
              this.enterRoom(destIdx, oppositeDirection(dir));
              return;
            }
          }
        }
      }
    }
  }

  private openTreasureChest(room: DungeonRoom): void {
    room.chestOpened = true;
    const cx = room.width * 0.5;
    const cy = room.height * 0.5;
    const ilvl = this.getCurrentBaseItemLevel() + 5;
    const diffMeta = DIFFICULTY_CONFIG[this.difficulty];

    this.events.push({
      type: 'chest_opened',
      x: cx,
      y: cy,
      roomId: room.id,
    });
    this.events.push({
      type: 'explosion',
      x: cx,
      y: cy,
      radius: 175,
      color: 0xfbbf24,
    });
    this.events.push({ type: 'screen_shake', intensity: 10, duration: 0.3 });
    this.pushBanner('提示：天关皇冠宝匣轰然开启，耀阳与开天十彩光柱喷涌！', 'darkgold');

    const chestTiers: RarityTier[] = [
      'darkgold',
      'red',
      'orange',
      'orange',
      'purple',
      'purple',
    ];
    for (let i = 0; i < chestTiers.length; i++) {
      const ang = (i / chestTiers.length) * TWO_PI + randRange(-0.15, 0.15);
      const tier = chestTiers[i];
      const item = generateItem({
        itemLevel: ilvl,
        rarity: tier,
        setId: tier === 'darkgold' ? this.pickDarkGoldSetForDrop() : undefined,
        magicFind: this.stats.magicFind + 0.5,
        difficultyMult: diffMeta.dropRateMultiplier * 1.5,
      });
      this.spawnLootDrop({
        kind: 'item',
        x: cx,
        y: cy,
        vx: Math.cos(ang) * randRange(120, 220),
        vy: Math.sin(ang) * randRange(100, 190),
        rarity: item.rarity,
        item,
      });
    }

    for (let c = 0; c < 6; c++) {
      const ang = randRange(0, TWO_PI);
      this.spawnLootDrop({
        kind: 'gold',
        x: cx,
        y: cy,
        vx: Math.cos(ang) * randRange(70, 180),
        vy: Math.sin(ang) * randRange(70, 180),
        rarity: 'white',
        amount: randInt(55, 95) * HYPER_MIR_GOLD_SCALE,
      });
    }
  }

  /* ==========================================================================
   * UI SNAPSHOT BUILDER (10Hz Throttled Bridge to React HUD)
   * ========================================================================== */

  public buildUiSnapshot(perf: PerfMetrics): UiSnapshot {
    const room = this.getCurrentRoom();
    const arch = this.getActiveWeaponArchetype();
    const archMeta = WEAPON_ARCHETYPE_META[arch];
    const primarySet = getPrimaryAwakeningSet(this.stats.activeSets);
    const awakeningName = primarySet
      ? DARKGOLD_SET_META[primarySet].awakeningName
      : '烈火开天·十彩合击';
    const combatPower = computeMirCombatPower(
      this.stats,
      this.equipment,
      this.enhancements,
      this.dragonPet.stage,
    );
    const heroTitle = resolveMirHeroTitle(
      combatPower,
      this.stats,
      this.equipment,
      this.highestEndlessFloor,
    );
    const mapLoc = formatMirMapLocation({
      mode: this.mode,
      chapterId: this.chapterId,
      endlessFloor: this.endlessFloor,
      x: this.playerX,
      y: this.playerY,
      roomIndex: this.currentRoomIndex,
    });

    const gridRooms: MinimapRoomSnapshot[] =
      this.mode === 'town'
        ? []
        : this.rooms.map((r) => ({
            id: r.id,
            gridX: r.gridX,
            gridY: r.gridY,
            type: r.type,
            visited: r.visited,
            cleared: r.cleared,
            current: r.index === this.currentRoomIndex,
          }));

    const activeBoss = this.enemies.find((e) => e.alive && e.tier === 'boss') ?? null;

    let windowDmg = 0;
    for (let i = 0; i < this.dpsLedger.length; i++) {
      windowDmg += this.dpsLedger[i].damage;
    }
    const windowSpan = Math.max(1, Math.min(4.0, this.elapsedSec));
    const currentDps = Math.round(windowDmg / windowSpan);
    if (currentDps > this.peakDps) {
      this.peakDps = currentDps;
    }

    return {
      mode: this.mode,
      paused: this.paused,
      chapterId: this.chapterId,
      difficulty: this.difficulty,
      endlessFloor: this.endlessFloor,
      highestEndlessFloor: this.highestEndlessFloor,
      unlockedChapters: [...this.unlockedChapters],
      playerHp: Math.round(this.hp),
      playerMaxHp: this.stats.maxHp,
      playerShield: Math.round(this.shield),
      playerPos: {
        x: Math.round(this.playerX),
        y: Math.round(this.playerY),
      },
      mapCoordText: mapLoc.mapCoordText,
      combatPower,
      heroTitle,
      playerStats: {
        ...this.stats,
        hp: Math.round(this.hp),
      },
      gold: this.gold,
      dust: this.dust,
      darkGoldShards: this.darkGoldShards,
      chapterSigils: { ...this.chapterSigils },
      gamblePity: this.gamblePity,
      autoAttackEnabled: this.autoAttackEnabled,
      autoSkillQEnabled: this.autoSkillQEnabled,
      autoFilterRarity: this.autoFilterRarity,
      skills: {
        dodgeCooldown: Number(this.dodgeCooldown.toFixed(2)),
        dodgeMaxCooldown: Number(
          Math.max(0.55, DODGE_COOLDOWN_SEC * (1 - this.stats.cdr)).toFixed(2),
        ),
        weaponSkillName: archMeta.skillName,
        weaponSkillCooldown: Number(this.weaponSkillCooldown.toFixed(2)),
        weaponSkillMaxCooldown: Number(
          Math.max(1.6, archMeta.skillCooldownSec * (1 - this.stats.cdr)).toFixed(2),
        ),
        awakeningEnergy: Math.round(this.awakeningEnergy),
        awakeningActive: this.awakeningActive,
        awakeningRemaining: Number(this.awakeningRemaining.toFixed(2)),
        awakeningName,
        awakeningSetId: primarySet,
      },
      equipment: { ...this.equipment },
      enhancements: { ...this.enhancements },
      inventory: [...this.inventory],
      inventoryCapacity: INVENTORY_CAPACITY,
      dragonPet: { ...this.dragonPet },
      room:
        this.mode === 'town'
          ? null
          : {
              index: room.index,
              totalRooms: this.rooms.length,
              type: room.type,
              cleared: room.cleared,
              enemiesRemaining: this.enemies.length,
              gridRooms,
            },
      boss: activeBoss
        ? {
            name: activeBoss.name,
            hp: Math.max(0, Math.round(activeBoss.hp)),
            maxHp: activeBoss.maxHp,
            tier: activeBoss.tier,
            phase: activeBoss.bossPhase ?? 1,
          }
        : null,
      dpsMeter: {
        currentDps,
        peakDps: this.peakDps,
        totalHits: this.totalHits,
      },
      recentBanners: [...this.recentBanners],
      runStats: {
        kills: this.runKills,
        itemsFound: this.runItemsFound,
        goldEarned: this.runGoldEarned,
        elapsedSec: Math.round(this.elapsedSec),
      },
      perf,
      timestamp: Date.now(),
    };
  }

  /* ==========================================================================
   * INTERNAL HELPERS
   * ========================================================================== */

  private recomputeStats(resetHp: boolean): PlayerStats {
    return calculatePlayerStats(
      this.equipment,
      this.enhancements,
      resetHp ? undefined : this.hp,
      {
        magicFind: this.dragonPet.magicFindBonus,
        damageAura: this.dragonPet.damageAuraBonus,
      },
    );
  }

  private emitLoadoutChanged(): void {
    this.events.push({
      type: 'loadout_changed',
      equipment: { ...this.equipment },
      activeSets: [...this.stats.activeSets],
    });
  }

  private getActiveWeaponArchetype(): WeaponArchetype {
    return this.equipment.weapon?.weaponArchetype ?? 'saber';
  }

  private getWeaponTrailColor(): number {
    const w = this.equipment.weapon;
    if (!w) return 0xe2e8f0;
    return w.visual.trailColor ?? w.visual.glowColor ?? RARITY_CONFIG[w.rarity].colorInt;
  }

  private getBladeScale(): number {
    const bloodBonus = this.bloodBladeStacks * 0.03;
    const awakeBonus = this.awakeningActive ? 0.22 : 0;
    return Number((1 + bloodBonus + awakeBonus).toFixed(2));
  }

  private getEffectiveWeaponReach(arch: WeaponArchetype, bladeScale: number): number {
    const meta = WEAPON_ARCHETYPE_META[arch];
    const base = this.stats.attackRange;
    if (meta.isRanged) return base;
    return Math.round(base * (1 + (bladeScale - 1) * 0.7));
  }

  private resolveFootprintKind(): FootprintEffectKind {
    if (this.getSetPieceCount('dragon_sovereign') >= 5) return 'flame';
    if (this.getSetPieceCount('astral_saber') >= 3) return 'plasma';
    if (this.getSetPieceCount('abyss_reaper') >= 2) return 'ghost_fire';
    const bootsFp = this.equipment.boots?.visual.footprintType;
    if (bootsFp && bootsFp !== 'none') return bootsFp;
    return 'none';
  }

  private getSetPieceCount(setId: DarkGoldSetId): number {
    for (let i = 0; i < this.stats.activeSets.length; i++) {
      if (this.stats.activeSets[i].setId === setId) {
        return this.stats.activeSets[i].equippedCount;
      }
    }
    return 0;
  }

  private findNearestEnemy(maxRange: number): EnemyEntity | null {
    return this.findNearestEnemyTo(this.playerX, this.playerY, maxRange);
  }

  private findNearestEnemyTo(
    x: number,
    y: number,
    maxRange: number,
    excludeIds?: Set<string>,
  ): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestD2 = maxRange * maxRange;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive || excludeIds?.has(e.id)) continue;
      const d2 = distSq(x, y, e.x, e.y);
      if (d2 <= bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  private pushBanner(text: string, rarity: RarityTier): void {
    const entry: LootBannerEvent = {
      id: makeUid('bnr'),
      text,
      rarity,
      timestamp: Date.now(),
    };
    this.recentBanners.unshift(entry);
    if (this.recentBanners.length > 4) {
      this.recentBanners.length = 4;
    }
  }
}

export { RARITY_ORDER };
