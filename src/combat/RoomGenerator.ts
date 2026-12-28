import {
  CHAPTER_CONFIG,
  DEFAULT_ROOM_HEIGHT,
  DEFAULT_ROOM_WIDTH,
  DIFFICULTY_CONFIG,
} from '../config/constants';
import type {
  DifficultyId,
  DungeonChapterId,
  DungeonRoom,
  EnemyEntity,
  EnemyTier,
  EnemyType,
  Vec2,
} from '../types';
import { clamp, pickRandom, randRange } from '../utils/math';

const BOSS_ROOM_WIDTH = 1480;
const BOSS_ROOM_HEIGHT = 920;

export const TOWN_ROOM_WIDTH = DEFAULT_ROOM_WIDTH;
export const TOWN_ROOM_HEIGHT = DEFAULT_ROOM_HEIGHT;

export type TownStationId = 'portal' | 'blacksmith' | 'blindbox' | 'altar';

export interface TownStationPoint {
  id: TownStationId;
  label: string;
  x: number;
  y: number;
  interactRadius: number;
  color: number;
}

/** Interactive station coordinates in the Safe Town Plaza (1360x860) */
export const TOWN_STATIONS: readonly TownStationPoint[] = [
  {
    id: 'portal',
    label: '地下城传送门',
    x: 680,
    y: 150,
    interactRadius: 125,
    color: 0x38bdf8,
  },
  {
    id: 'blacksmith',
    label: '无损强化铁匠铺',
    x: 245,
    y: 425,
    interactRadius: 130,
    color: 0xfb923c,
  },
  {
    id: 'blindbox',
    label: '神秘十连盲盒摊',
    x: 1115,
    y: 425,
    interactRadius: 130,
    color: 0xc084fc,
  },
  {
    id: 'altar',
    label: '暗金碎片祭坛',
    x: 325,
    y: 685,
    interactRadius: 130,
    color: 0xf59e0b,
  },
] as const;

export const TOWN_HERO_SPAWN: Vec2 = { x: 680, y: 450 };
export const TOWN_DUMMY_SPAWN: Vec2 = { x: 795, y: 450 };

let nextEnemyUidCounter = 1;

function nextEnemyId(): string {
  nextEnemyUidCounter += 1;
  return `enm_${nextEnemyUidCounter}`;
}

export interface EnemyArchetypeStats {
  name: string;
  radius: number;
  baseHp: number;
  baseAttack: number;
  baseDefense: number;
  moveSpeed: number;
  attackRange: number;
  attackCooldown: number;
  xpValue: number;
  goldValue: number;
}

export const ENEMY_ARCHETYPE_STATS: Readonly<Record<EnemyType, EnemyArchetypeStats>> = {
  goblin: {
    name: '矿坑哥布林',
    radius: 22,
    baseHp: 185,
    baseAttack: 14,
    baseDefense: 4,
    moveSpeed: 135,
    attackRange: 44,
    attackCooldown: 1.25,
    xpValue: 16,
    goldValue: 26,
  },
  slime: {
    name: '晶石史莱姆',
    radius: 21,
    baseHp: 165,
    baseAttack: 12,
    baseDefense: 3,
    moveSpeed: 108,
    attackRange: 40,
    attackCooldown: 1.4,
    xpValue: 14,
    goldValue: 22,
  },
  skeleton: {
    name: '白骨剑士',
    radius: 23,
    baseHp: 240,
    baseAttack: 18,
    baseDefense: 8,
    moveSpeed: 126,
    attackRange: 48,
    attackCooldown: 1.2,
    xpValue: 22,
    goldValue: 34,
  },
  necromancer: {
    name: '死灵咒术师',
    radius: 24,
    baseHp: 270,
    baseAttack: 22,
    baseDefense: 6,
    moveSpeed: 96,
    attackRange: 250,
    attackCooldown: 2.1,
    xpValue: 28,
    goldValue: 44,
  },
  thunder_golem: {
    name: '雷电石魔',
    radius: 30,
    baseHp: 420,
    baseAttack: 26,
    baseDefense: 16,
    moveSpeed: 92,
    attackRange: 58,
    attackCooldown: 1.6,
    xpValue: 36,
    goldValue: 55,
  },
  lava_drake: {
    name: '熔岩幼龙',
    radius: 28,
    baseHp: 370,
    baseAttack: 25,
    baseDefense: 12,
    moveSpeed: 140,
    attackRange: 170,
    attackCooldown: 1.85,
    xpValue: 38,
    goldValue: 58,
  },
  energy_construct: {
    name: '星能傀儡',
    radius: 27,
    baseHp: 360,
    baseAttack: 24,
    baseDefense: 14,
    moveSpeed: 118,
    attackRange: 54,
    attackCooldown: 1.35,
    xpValue: 34,
    goldValue: 54,
  },
  laser_sentry: {
    name: '激光哨兵',
    radius: 24,
    baseHp: 300,
    baseAttack: 26,
    baseDefense: 10,
    moveSpeed: 104,
    attackRange: 270,
    attackCooldown: 1.9,
    xpValue: 34,
    goldValue: 52,
  },
  dragon_guard: {
    name: '龙人近卫',
    radius: 29,
    baseHp: 390,
    baseAttack: 26,
    baseDefense: 15,
    moveSpeed: 128,
    attackRange: 58,
    attackCooldown: 1.3,
    xpValue: 40,
    goldValue: 64,
  },
  elemental_wyrm: {
    name: '元素飞龙',
    radius: 30,
    baseHp: 430,
    baseAttack: 28,
    baseDefense: 14,
    moveSpeed: 138,
    attackRange: 220,
    attackCooldown: 1.8,
    xpValue: 45,
    goldValue: 70,
  },
  training_dummy: {
    name: '真龙测伤木桩',
    radius: 30,
    baseHp: 999_999,
    baseAttack: 0,
    baseDefense: 0,
    moveSpeed: 0,
    attackRange: 0,
    attackCooldown: 99,
    xpValue: 0,
    goldValue: 0,
  },
  boss_goblin_king: {
    name: '黄金矿王·格里德',
    radius: 46,
    baseHp: 4600,
    baseAttack: 42,
    baseDefense: 18,
    moveSpeed: 114,
    attackRange: 84,
    attackCooldown: 1.8,
    xpValue: 260,
    goldValue: 520,
  },
  boss_death_lord: {
    name: '冥界死神领主',
    radius: 48,
    baseHp: 5600,
    baseAttack: 48,
    baseDefense: 20,
    moveSpeed: 122,
    attackRange: 96,
    attackCooldown: 1.75,
    xpValue: 320,
    goldValue: 640,
  },
  boss_storm_titan: {
    name: '风暴泰坦领主',
    radius: 52,
    baseHp: 6400,
    baseAttack: 52,
    baseDefense: 24,
    moveSpeed: 108,
    attackRange: 100,
    attackCooldown: 1.9,
    xpValue: 380,
    goldValue: 760,
  },
  boss_sword_guardian: {
    name: '剑冢守卫',
    radius: 46,
    baseHp: 6000,
    baseAttack: 50,
    baseDefense: 22,
    moveSpeed: 132,
    attackRange: 92,
    attackCooldown: 1.6,
    xpValue: 360,
    goldValue: 720,
  },
  boss_astral_mech: {
    name: '星穹机甲守望者',
    radius: 52,
    baseHp: 6800,
    baseAttack: 54,
    baseDefense: 26,
    moveSpeed: 116,
    attackRange: 110,
    attackCooldown: 1.75,
    xpValue: 420,
    goldValue: 840,
  },
  boss_crimson_dragon: {
    name: '灭世红莲古龙',
    radius: 58,
    baseHp: 6800,
    baseAttack: 54,
    baseDefense: 22,
    moveSpeed: 120,
    attackRange: 108,
    attackCooldown: 1.75,
    xpValue: 480,
    goldValue: 960,
  },
};

/**
 * Generates the scenic Safe Town Square room with Portal, Blacksmith, Mystery Blind Box,
 * Dark Gold Shard Altar, and Dragon Training Dummy.
 */
export function generateTownRoom(): DungeonRoom {
  return {
    id: 'town_plaza',
    index: 0,
    gridX: 0,
    gridY: 0,
    type: 'town',
    width: TOWN_ROOM_WIDTH,
    height: TOWN_ROOM_HEIGHT,
    cleared: true,
    visited: true,
    doors: {},
    waveCount: 0,
    currentWave: 0,
    spawnPoints: [{ ...TOWN_DUMMY_SPAWN }],
  };
}

export function createTownTrainingDummy(): EnemyEntity {
  const base = ENEMY_ARCHETYPE_STATS.training_dummy;
  return {
    id: nextEnemyId(),
    type: 'training_dummy',
    tier: 'dummy',
    name: base.name,
    x: TOWN_DUMMY_SPAWN.x,
    y: TOWN_DUMMY_SPAWN.y,
    vx: 0,
    vy: 0,
    radius: base.radius,
    hp: base.baseHp,
    maxHp: base.baseHp,
    attack: 0,
    defense: 0,
    moveSpeed: 0,
    attackRange: 0,
    attackCooldown: 99,
    attackTimer: 99,
    facing: -1,
    angle: Math.PI,
    hitFlashTimer: 0,
    knockbackVx: 0,
    knockbackVy: 0,
    burnTimer: 0,
    burnDps: 0,
    freezeTimer: 0,
    stunTimer: 0,
    telegraphTimer: 0,
    alive: true,
    xpValue: 0,
    goldValue: 0,
  };
}

function makeSpawnRing(
  width: number,
  height: number,
  count: number,
  centerOffsetX = 120,
): Vec2[] {
  const points: Vec2[] = [];
  const cx = clamp(width * 0.5 + centerOffsetX, 280, width - 220);
  const cy = height * 0.5;
  const rx = Math.min(340, width * 0.28);
  const ry = Math.min(240, height * 0.28);

  for (let i = 0; i < count; i++) {
    const angle = (i / Math.max(1, count)) * Math.PI * 2 + randRange(-0.22, 0.22);
    const distScale = randRange(0.42, 1.0);
    const x = clamp(cx + Math.cos(angle) * rx * distScale, 140, width - 140);
    const y = clamp(cy + Math.sin(angle) * ry * distScale, 130, height - 130);
    points.push({ x: Math.round(x), y: Math.round(y) });
  }
  return points;
}

/**
 * Generates the connected 5-room dungeon layout with a branching treasure room:
 * - Room 0 (`start`): light warmup right in front of spawn so action starts in seconds
 * - Room 1 (`combat`): goblin + skeleton mowing waves
 * - Room 2 (`elite`): elite mini-boss + guards, branching north to treasure & east to boss
 * - Room 3 (`treasure`): glittering chest + treasure goblin guards -> orange/red/darkgold shower
 * - Room 4 (`boss`): multi-phase dragon/chapter boss arena with red-circle telegraphs
 */
export function generatePhase1Dungeon(
  _chapterId: DungeonChapterId = 'ch1_goblin_mine',
): DungeonRoom[] {
  const w = DEFAULT_ROOM_WIDTH;
  const h = DEFAULT_ROOM_HEIGHT;

  const room0: DungeonRoom = {
    id: 'room_0',
    index: 0,
    gridX: 0,
    gridY: 0,
    type: 'start',
    width: w,
    height: h,
    cleared: false,
    visited: true,
    doors: { east: 'room_1' },
    waveCount: 1,
    currentWave: 0,
    spawnPoints: makeSpawnRing(w, h, 5, 190),
  };

  const room1: DungeonRoom = {
    id: 'room_1',
    index: 1,
    gridX: 1,
    gridY: 0,
    type: 'combat',
    width: w,
    height: h,
    cleared: false,
    visited: false,
    doors: { west: 'room_0', east: 'room_2' },
    waveCount: 2,
    currentWave: 0,
    spawnPoints: makeSpawnRing(w, h, 9, 100),
  };

  const room2: DungeonRoom = {
    id: 'room_2',
    index: 2,
    gridX: 2,
    gridY: 0,
    type: 'elite',
    width: w,
    height: h,
    cleared: false,
    visited: false,
    doors: { west: 'room_1', north: 'room_3', east: 'room_4' },
    waveCount: 2,
    currentWave: 0,
    spawnPoints: makeSpawnRing(w, h, 8, 90),
  };

  const room3: DungeonRoom = {
    id: 'room_3',
    index: 3,
    gridX: 2,
    gridY: -1,
    type: 'treasure',
    width: w,
    height: h,
    cleared: false,
    visited: false,
    doors: { south: 'room_2' },
    waveCount: 1,
    currentWave: 0,
    spawnPoints: makeSpawnRing(w, h, 4, 0),
    chestOpened: false,
  };

  const room4: DungeonRoom = {
    id: 'room_4',
    index: 4,
    gridX: 3,
    gridY: 0,
    type: 'boss',
    width: BOSS_ROOM_WIDTH,
    height: BOSS_ROOM_HEIGHT,
    cleared: false,
    visited: false,
    doors: { west: 'room_2' },
    waveCount: 1,
    currentWave: 0,
    spawnPoints: [
      { x: Math.round(BOSS_ROOM_WIDTH * 0.68), y: Math.round(BOSS_ROOM_HEIGHT * 0.5) },
      { x: Math.round(BOSS_ROOM_WIDTH * 0.62), y: Math.round(BOSS_ROOM_HEIGHT * 0.28) },
      { x: Math.round(BOSS_ROOM_WIDTH * 0.62), y: Math.round(BOSS_ROOM_HEIGHT * 0.72) },
    ],
  };

  return [room0, room1, room2, room3, room4];
}

export function createEnemyEntity(opts: {
  type: EnemyType;
  tier: EnemyTier;
  x: number;
  y: number;
  chapterId: DungeonChapterId;
  difficulty: DifficultyId;
  nameOverride?: string;
  hpScaleOverride?: number;
}): EnemyEntity {
  const base = ENEMY_ARCHETYPE_STATS[opts.type];
  const chapterMeta = CHAPTER_CONFIG[opts.chapterId];
  const diffMeta = DIFFICULTY_CONFIG[opts.difficulty];

  const chapterMult = 1 + (chapterMeta.index - 1) * 0.55;
  const tierHpMult =
    opts.tier === 'elite' ? 2.85 : opts.tier === 'boss' ? 1.0 : 1.0;
  const tierAtkMult =
    opts.tier === 'elite' ? 1.35 : opts.tier === 'boss' ? 1.0 : 1.0;
  const tierRadiusMult = opts.tier === 'elite' ? 1.24 : 1.0;
  const extraHpScale = opts.hpScaleOverride ?? 1.0;

  const maxHp = Math.max(
    40,
    Math.round(
      base.baseHp * chapterMult * diffMeta.enemyHpMultiplier * tierHpMult * extraHpScale,
    ),
  );
  const attack = Math.max(
    1,
    Math.round(
      base.baseAttack * chapterMult * diffMeta.enemyDamageMultiplier * tierAtkMult,
    ),
  );
  const defense = Math.round(base.baseDefense * chapterMult);

  let displayName = opts.nameOverride ?? base.name;
  if (opts.tier === 'elite' && !opts.nameOverride && !displayName.startsWith('精英')) {
    displayName = `精英·${displayName}`;
  }

  return {
    id: nextEnemyId(),
    type: opts.type,
    tier: opts.tier,
    name: displayName,
    x: opts.x,
    y: opts.y,
    vx: 0,
    vy: 0,
    radius: Math.round(base.radius * tierRadiusMult),
    hp: maxHp,
    maxHp,
    attack,
    defense,
    moveSpeed: base.moveSpeed,
    attackRange: base.attackRange,
    attackCooldown: base.attackCooldown,
    attackTimer: randRange(0.25, 0.9),
    facing: -1,
    angle: Math.PI,
    hitFlashTimer: 0,
    knockbackVx: 0,
    knockbackVy: 0,
    burnTimer: 0,
    burnDps: 0,
    freezeTimer: 0,
    stunTimer: 0,
    telegraphTimer: 0,
    bossPhase: opts.tier === 'boss' ? 1 : undefined,
    chapterId: opts.chapterId,
    alive: true,
    xpValue: Math.round(base.xpValue * (opts.tier === 'elite' ? 3 : 1)),
    goldValue: Math.round(
      base.goldValue * chapterMult * (opts.tier === 'elite' ? 3.5 : 1),
    ),
  };
}

function getChapterNormalPool(chapterId: DungeonChapterId): readonly EnemyType[] {
  switch (chapterId) {
    case 'ch1_goblin_mine':
      return ['goblin', 'slime', 'skeleton'];
    case 'ch2_undead_crypt':
      return ['skeleton', 'necromancer', 'slime'];
    case 'ch3_thunder_volcano':
      return ['thunder_golem', 'lava_drake', 'skeleton'];
    case 'ch4_astral_ruins':
      return ['energy_construct', 'laser_sentry', 'dragon_guard'];
    case 'ch5_dragon_sanctum':
      return ['dragon_guard', 'elemental_wyrm', 'lava_drake'];
  }
}

function getChapterBossSpec(chapterId: DungeonChapterId): {
  type: EnemyType;
  name: string;
} {
  switch (chapterId) {
    case 'ch1_goblin_mine':
      return { type: 'boss_crimson_dragon', name: '灭世红莲幼龙' };
    case 'ch2_undead_crypt':
      return { type: 'boss_death_lord', name: '冥界死神领主' };
    case 'ch3_thunder_volcano':
      return { type: 'boss_storm_titan', name: '风暴泰坦领主' };
    case 'ch4_astral_ruins':
      return { type: 'boss_astral_mech', name: '星穹机甲守望者' };
    case 'ch5_dragon_sanctum':
      return { type: 'boss_crimson_dragon', name: '灭世红莲古龙' };
  }
}

/**
 * Generates enemies for a specific wave of a dungeon room.
 */
export function spawnWaveEnemies(
  room: DungeonRoom,
  waveIndex: number,
  chapterId: DungeonChapterId,
  difficulty: DifficultyId,
): EnemyEntity[] {
  const enemies: EnemyEntity[] = [];
  const normalPool = getChapterNormalPool(chapterId);

  if (room.type === 'start') {
    const startTypes: EnemyType[] = ['goblin', 'slime', 'goblin', 'slime', 'goblin'];
    for (let i = 0; i < startTypes.length; i++) {
      const sp = room.spawnPoints[i % room.spawnPoints.length];
      enemies.push(
        createEnemyEntity({
          type: startTypes[i],
          tier: 'normal',
          x: sp.x + randRange(-25, 25),
          y: sp.y + randRange(-25, 25),
          chapterId,
          difficulty,
        }),
      );
    }
    return enemies;
  }

  if (room.type === 'combat') {
    const count = waveIndex === 0 ? 8 : 10;
    for (let i = 0; i < count; i++) {
      const sp = room.spawnPoints[i % room.spawnPoints.length];
      const type = i % 3 === 0 ? 'skeleton' : pickRandom(normalPool);
      enemies.push(
        createEnemyEntity({
          type,
          tier: 'normal',
          x: clamp(sp.x + randRange(-60, 60), 120, room.width - 120),
          y: clamp(sp.y + randRange(-60, 60), 120, room.height - 120),
          chapterId,
          difficulty,
        }),
      );
    }
    return enemies;
  }

  if (room.type === 'elite') {
    if (waveIndex === 0) {
      enemies.push(
        createEnemyEntity({
          type: 'boss_goblin_king',
          tier: 'elite',
          nameOverride: '精英·黄金矿王·格里德',
          hpScaleOverride: 0.13,
          x: Math.round(room.width * 0.65),
          y: Math.round(room.height * 0.5),
          chapterId,
          difficulty,
        }),
      );
      const escortTypes: EnemyType[] = [
        'dragon_guard',
        'necromancer',
        'skeleton',
        'goblin',
        'skeleton',
      ];
      for (let i = 0; i < escortTypes.length; i++) {
        const sp = room.spawnPoints[i % room.spawnPoints.length];
        enemies.push(
          createEnemyEntity({
            type: escortTypes[i],
            tier: 'normal',
            x: clamp(sp.x + randRange(-40, 40), 140, room.width - 140),
            y: clamp(sp.y + randRange(-40, 40), 130, room.height - 130),
            chapterId,
            difficulty,
          }),
        );
      }
    } else {
      enemies.push(
        createEnemyEntity({
          type: 'dragon_guard',
          tier: 'elite',
          nameOverride: '精英·红莲龙卫队长',
          x: Math.round(room.width * 0.62),
          y: Math.round(room.height * 0.42),
          chapterId,
          difficulty,
        }),
      );
      enemies.push(
        createEnemyEntity({
          type: 'necromancer',
          tier: 'elite',
          nameOverride: '精英·冥火大祭司',
          x: Math.round(room.width * 0.62),
          y: Math.round(room.height * 0.6),
          chapterId,
          difficulty,
        }),
      );
      for (let i = 0; i < 5; i++) {
        const sp = room.spawnPoints[i % room.spawnPoints.length];
        enemies.push(
          createEnemyEntity({
            type: pickRandom(normalPool),
            tier: 'normal',
            x: clamp(sp.x + randRange(-50, 50), 140, room.width - 140),
            y: clamp(sp.y + randRange(-50, 50), 130, room.height - 130),
            chapterId,
            difficulty,
          }),
        );
      }
    }
    return enemies;
  }

  if (room.type === 'treasure') {
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2;
      enemies.push(
        createEnemyEntity({
          type: 'goblin',
          tier: 'normal',
          nameOverride: '黄金盗宝哥布林',
          hpScaleOverride: 0.85,
          x: Math.round(room.width * 0.5 + Math.cos(angle) * 145),
          y: Math.round(room.height * 0.5 + Math.sin(angle) * 110),
          chapterId,
          difficulty,
        }),
      );
    }
    return enemies;
  }

  if (room.type === 'boss') {
    const bossSpec = getChapterBossSpec(chapterId);
    const bossPos = room.spawnPoints[0] ?? {
      x: Math.round(room.width * 0.68),
      y: Math.round(room.height * 0.5),
    };
    enemies.push(
      createEnemyEntity({
        type: bossSpec.type,
        tier: 'boss',
        nameOverride: bossSpec.name,
        x: bossPos.x,
        y: bossPos.y,
        chapterId,
        difficulty,
      }),
    );
    for (let i = 1; i <= 2; i++) {
      const sp = room.spawnPoints[i] ?? {
        x: bossPos.x - 90,
        y: bossPos.y + (i === 1 ? -160 : 160),
      };
      enemies.push(
        createEnemyEntity({
          type: 'dragon_guard',
          tier: 'normal',
          x: sp.x,
          y: sp.y,
          chapterId,
          difficulty,
        }),
      );
    }
    return enemies;
  }

  return enemies;
}
