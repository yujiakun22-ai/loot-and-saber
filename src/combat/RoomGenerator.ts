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
  RoomDirection,
  RoomType,
  Vec2,
} from '../types';
import { clamp, pickRandom, randInt, randRange } from '../utils/math';

const BOSS_ROOM_WIDTH = 1480;
const BOSS_ROOM_HEIGHT = 920;
export const ENDLESS_ROOM_WIDTH = 1400;
export const ENDLESS_ROOM_HEIGHT = 880;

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

/**
 * Interactive station coordinates in the Safe Town Plaza (1360x860).
 * North Portal sits at y=215 so its label sits cleanly below the top-center Town Quick-Nav bar.
 */
export const TOWN_STATIONS: readonly TownStationPoint[] = [
  {
    id: 'portal',
    label: '地下城传送门',
    x: 680,
    y: 215,
    interactRadius: 125,
    color: 0x38bdf8,
  },
  {
    id: 'blacksmith',
    label: '无损强化铁匠铺',
    x: 245,
    y: 430,
    interactRadius: 130,
    color: 0xfb923c,
  },
  {
    id: 'blindbox',
    label: '神秘十连盲盒摊',
    x: 1115,
    y: 430,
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

export const TOWN_HERO_SPAWN: Vec2 = { x: 680, y: 455 };
export const TOWN_DUMMY_SPAWN: Vec2 = { x: 795, y: 455 };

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
    baseHp: 5800,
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
    baseHp: 7400,
    baseAttack: 56,
    baseDefense: 24,
    moveSpeed: 120,
    attackRange: 108,
    attackCooldown: 1.75,
    xpValue: 480,
    goldValue: 960,
  },
};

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

const CARDINAL_STEPS: readonly {
  dir: RoomDirection;
  opp: RoomDirection;
  dx: number;
  dy: number;
}[] = [
  { dir: 'east', opp: 'west', dx: 1, dy: 0 },
  { dir: 'north', opp: 'south', dx: 0, dy: -1 },
  { dir: 'south', opp: 'north', dx: 0, dy: 1 },
  { dir: 'west', opp: 'east', dx: -1, dy: 0 },
];

/**
 * Procedurally generates a connected chapter dungeon matching `CHAPTER_CONFIG[chapterId].roomCountRange`:
 * - Ch1–2: 6–8 rooms, Ch3–4: 7–9 rooms, Ch5: 8–10 rooms.
 * - Guarantees: `start` -> `combat` chain -> `elite` room -> branching `treasure` room (with golden chest) -> `boss` arena.
 */
export function generateChapterDungeon(
  chapterId: DungeonChapterId = 'ch1_goblin_mine',
  _difficulty: DifficultyId = 'normal',
): DungeonRoom[] {
  const cfg = CHAPTER_CONFIG[chapterId];
  const [minRooms, maxRooms] = cfg.roomCountRange;
  const totalRooms = randInt(minRooms, maxRooms);
  const mainCount = totalRooms - 1; // Reserve 1 branching room for guaranteed Treasure Room

  const w = DEFAULT_ROOM_WIDTH;
  const h = DEFAULT_ROOM_HEIGHT;
  const occupied = new Map<string, number>();
  const rooms: DungeonRoom[] = [];

  let gx = 0;
  let gy = 0;

  for (let i = 0; i < mainCount; i++) {
    const type: RoomType =
      i === 0
        ? 'start'
        : i === mainCount - 1
          ? 'boss'
          : i === mainCount - 2
            ? 'elite'
            : 'combat';

    const roomW = type === 'boss' ? BOSS_ROOM_WIDTH : w;
    const roomH = type === 'boss' ? BOSS_ROOM_HEIGHT : h;
    const waveCount =
      type === 'start' || type === 'boss' ? 1 : 2;

    const room: DungeonRoom = {
      id: `room_${i}`,
      index: i,
      gridX: gx,
      gridY: gy,
      type,
      width: roomW,
      height: roomH,
      cleared: false,
      visited: i === 0,
      doors: {},
      waveCount,
      currentWave: 0,
      spawnPoints:
        type === 'boss'
          ? [
              { x: Math.round(roomW * 0.68), y: Math.round(roomH * 0.5) },
              { x: Math.round(roomW * 0.6), y: Math.round(roomH * 0.28) },
              { x: Math.round(roomW * 0.6), y: Math.round(roomH * 0.72) },
            ]
          : makeSpawnRing(roomW, roomH, type === 'start' ? 5 : 9, type === 'start' ? 185 : 100),
    };

    rooms.push(room);
    occupied.set(`${gx},${gy}`, i);

    if (i < mainCount - 1) {
      // Prefer moving east with occasional north/south zigs for interesting dungeon silhouettes
      const preferredOrder =
        i === 0 || i === mainCount - 2
          ? [CARDINAL_STEPS[0], CARDINAL_STEPS[1], CARDINAL_STEPS[2]]
          : Math.random() < 0.62
            ? [CARDINAL_STEPS[0], CARDINAL_STEPS[1], CARDINAL_STEPS[2]]
            : Math.random() < 0.5
              ? [CARDINAL_STEPS[1], CARDINAL_STEPS[0], CARDINAL_STEPS[2]]
              : [CARDINAL_STEPS[2], CARDINAL_STEPS[0], CARDINAL_STEPS[1]];

      let chosen = preferredOrder[0];
      for (let k = 0; k < preferredOrder.length; k++) {
        const cand = preferredOrder[k];
        const nx = gx + cand.dx;
        const ny = gy + cand.dy;
        if (!occupied.has(`${nx},${ny}`) && Math.abs(ny) <= 2) {
          chosen = cand;
          break;
        }
      }

      const nextId = `room_${i + 1}`;
      room.doors[chosen.dir] = nextId;
      gx += chosen.dx;
      gy += chosen.dy;
    }
  }

  // Wire reverse doors along the main chain
  for (let i = 0; i < mainCount - 1; i++) {
    const a = rooms[i];
    const b = rooms[i + 1];
    const dx = b.gridX - a.gridX;
    const dy = b.gridY - a.gridY;
    const step = CARDINAL_STEPS.find((s) => s.dx === dx && s.dy === dy);
    if (step) {
      a.doors[step.dir] = b.id;
      b.doors[step.opp] = a.id;
    }
  }

  // Attach branching Treasure Room adjacent to the Elite room (or nearest combat room)
  const treasureIndex = rooms.length;
  const treasureId = `room_${treasureIndex}`;
  let attached = false;

  for (let hostIdx = mainCount - 2; hostIdx >= 1 && !attached; hostIdx--) {
    const host = rooms[hostIdx];
    const branchDirs = [CARDINAL_STEPS[1], CARDINAL_STEPS[2], CARDINAL_STEPS[0], CARDINAL_STEPS[3]];
    for (let d = 0; d < branchDirs.length; d++) {
      const step = branchDirs[d];
      const tx = host.gridX + step.dx;
      const ty = host.gridY + step.dy;
      if (!occupied.has(`${tx},${ty}`)) {
        const treasureRoom: DungeonRoom = {
          id: treasureId,
          index: treasureIndex,
          gridX: tx,
          gridY: ty,
          type: 'treasure',
          width: w,
          height: h,
          cleared: false,
          visited: false,
          doors: { [step.opp]: host.id },
          waveCount: 1,
          currentWave: 0,
          spawnPoints: makeSpawnRing(w, h, 3, 0),
          chestOpened: false,
        };
        host.doors[step.dir] = treasureId;
        rooms.push(treasureRoom);
        occupied.set(`${tx},${ty}`, treasureIndex);
        attached = true;
        break;
      }
    }
  }

  return rooms;
}

/** Backwards-compatible alias for Phase 1 callers */
export function generatePhase1Dungeon(
  chapterId: DungeonChapterId = 'ch1_goblin_mine',
): DungeonRoom[] {
  return generateChapterDungeon(chapterId, 'normal');
}

/**
 * Generates a single high-density Endless Abyss colosseum arena floor.
 * Every 5th floor (5, 10, 15, ...) is an Empowered Crossover Boss Rush!
 */
export function generateEndlessFloor(floorNumber: number): DungeonRoom {
  const safeFloor = Math.max(1, Math.floor(floorNumber));
  const isBossFloor = safeFloor % 5 === 0;
  return {
    id: `endless_f${safeFloor}`,
    index: safeFloor - 1,
    gridX: 0,
    gridY: 0,
    type: 'endless_arena',
    width: ENDLESS_ROOM_WIDTH,
    height: ENDLESS_ROOM_HEIGHT,
    cleared: false,
    visited: true,
    doors: { north: 'next_floor' },
    waveCount: isBossFloor ? 1 : 2,
    currentWave: 0,
    spawnPoints: makeSpawnRing(ENDLESS_ROOM_WIDTH, ENDLESS_ROOM_HEIGHT, 10, 0),
  };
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
  atkScaleOverride?: number;
}): EnemyEntity {
  const base = ENEMY_ARCHETYPE_STATS[opts.type];
  const chapterMeta = CHAPTER_CONFIG[opts.chapterId];
  const diffMeta = DIFFICULTY_CONFIG[opts.difficulty];

  const chapterMult = 1 + (chapterMeta.index - 1) * 0.52;
  const tierHpMult =
    opts.tier === 'elite' ? 2.75 : opts.tier === 'boss' ? 1.0 : 1.0;
  const tierAtkMult =
    opts.tier === 'elite' ? 1.32 : opts.tier === 'boss' ? 1.0 : 1.0;
  const tierRadiusMult = opts.tier === 'elite' ? 1.22 : 1.0;
  const extraHpScale = opts.hpScaleOverride ?? 1.0;
  const extraAtkScale = opts.atkScaleOverride ?? 1.0;

  const maxHp = Math.max(
    40,
    Math.round(
      base.baseHp * chapterMult * diffMeta.enemyHpMultiplier * tierHpMult * extraHpScale,
    ),
  );
  const attack = Math.max(
    1,
    Math.round(
      base.baseAttack *
        chapterMult *
        diffMeta.enemyDamageMultiplier *
        tierAtkMult *
        extraAtkScale,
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
      return ['goblin', 'slime'];
    case 'ch2_undead_crypt':
      return ['skeleton', 'necromancer'];
    case 'ch3_thunder_volcano':
      return ['thunder_golem', 'lava_drake'];
    case 'ch4_astral_ruins':
      return ['energy_construct', 'laser_sentry'];
    case 'ch5_dragon_sanctum':
      return ['dragon_guard', 'elemental_wyrm'];
  }
}

function getChapterEliteSpec(
  chapterId: DungeonChapterId,
  waveIndex: number,
): { type: EnemyType; name: string; hpScale?: number } {
  switch (chapterId) {
    case 'ch1_goblin_mine':
      return waveIndex === 0
        ? { type: 'goblin', name: '精英·金镐哥布林酋长', hpScale: 1.2 }
        : { type: 'slime', name: '精英·巨型晶矿史莱姆', hpScale: 1.25 };
    case 'ch2_undead_crypt':
      return waveIndex === 0
        ? { type: 'necromancer', name: '精英·冥火大祭司', hpScale: 1.15 }
        : { type: 'skeleton', name: '精英·白骨圣殿骑士', hpScale: 1.2 };
    case 'ch3_thunder_volcano':
      return waveIndex === 0
        ? { type: 'boss_sword_guardian', name: '精英·青莲剑冢守卫', hpScale: 0.14 }
        : { type: 'thunder_golem', name: '精英·雷暴熔核石魔', hpScale: 1.15 };
    case 'ch4_astral_ruins':
      return waveIndex === 0
        ? { type: 'energy_construct', name: '精英·星能重装傀儡', hpScale: 1.2 }
        : { type: 'laser_sentry', name: '精英·脉冲光束哨兵长', hpScale: 1.15 };
    case 'ch5_dragon_sanctum':
      return waveIndex === 0
        ? { type: 'boss_sword_guardian', name: '精英·剑魂幻影', hpScale: 0.16 }
        : { type: 'dragon_guard', name: '精英·红莲龙卫统领', hpScale: 1.2 };
  }
}

export function getChapterBossSpec(chapterId: DungeonChapterId): {
  type: EnemyType;
  name: string;
} {
  switch (chapterId) {
    case 'ch1_goblin_mine':
      return { type: 'boss_goblin_king', name: '黄金矿王·格里德' };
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

const ALL_CROSSOVER_MOBS: readonly EnemyType[] = [
  'goblin',
  'slime',
  'skeleton',
  'necromancer',
  'thunder_golem',
  'lava_drake',
  'energy_construct',
  'laser_sentry',
  'dragon_guard',
  'elemental_wyrm',
];

const ENDLESS_BOSS_ROTATION: readonly { type: EnemyType; title: string }[] = [
  { type: 'boss_crimson_dragon', title: '深渊灭世红莲古龙' },
  { type: 'boss_astral_mech', title: '深渊星穹机甲守望者' },
  { type: 'boss_storm_titan', title: '深渊风暴泰坦领主' },
  { type: 'boss_death_lord', title: '深渊冥界死神领主' },
  { type: 'boss_goblin_king', title: '深渊黄金矿王·格里德' },
];

/**
 * Generates high-density crossover enemy waves or every-5th-floor Boss Rush for Endless Abyss.
 */
export function spawnEndlessWaveEnemies(
  room: DungeonRoom,
  waveIndex: number,
  floorNumber: number,
  difficulty: DifficultyId,
): EnemyEntity[] {
  const enemies: EnemyEntity[] = [];
  const safeFloor = Math.max(1, floorNumber);
  const isBossFloor = safeFloor % 5 === 0;
  const hpMult = 0.8 + safeFloor * 0.22;
  const atkMult = 0.85 + safeFloor * 0.1;

  if (isBossFloor) {
    const bossIdx = Math.floor(safeFloor / 5 - 1) % ENDLESS_BOSS_ROTATION.length;
    const bossSpec = ENDLESS_BOSS_ROTATION[bossIdx];
    enemies.push(
      createEnemyEntity({
        type: bossSpec.type,
        tier: 'boss',
        nameOverride: `B${safeFloor}F · ${bossSpec.title}`,
        hpScaleOverride: hpMult * 0.95,
        atkScaleOverride: atkMult,
        x: Math.round(room.width * 0.65),
        y: Math.round(room.height * 0.45),
        chapterId: 'ch5_dragon_sanctum',
        difficulty,
      }),
    );

    // Crossover elite lieutenants supporting the Abyssal Boss!
    for (let i = 0; i < 2; i++) {
      const escortType = pickRandom(['dragon_guard', 'energy_construct', 'lava_drake'] as const);
      enemies.push(
        createEnemyEntity({
          type: escortType,
          tier: 'elite',
          hpScaleOverride: hpMult * 0.65,
          atkScaleOverride: atkMult * 0.85,
          x: Math.round(room.width * 0.55 + (i === 0 ? -110 : 110)),
          y: Math.round(room.height * (i === 0 ? 0.26 : 0.72)),
          chapterId: 'ch5_dragon_sanctum',
          difficulty,
        }),
      );
    }
    return enemies;
  }

  // High-density crossover mowing wave + elite
  const mobCount = waveIndex === 0 ? 10 : 12;
  for (let i = 0; i < mobCount; i++) {
    const sp = room.spawnPoints[i % room.spawnPoints.length];
    const type = pickRandom(ALL_CROSSOVER_MOBS);
    enemies.push(
      createEnemyEntity({
        type,
        tier: 'normal',
        hpScaleOverride: hpMult * 0.72,
        atkScaleOverride: atkMult * 0.8,
        x: clamp(sp.x + randRange(-75, 75), 110, room.width - 110),
        y: clamp(sp.y + randRange(-65, 65), 110, room.height - 110),
        chapterId: 'ch4_astral_ruins',
        difficulty,
      }),
    );
  }

  const eliteCount = waveIndex === 0 ? 1 : 2;
  for (let e = 0; e < eliteCount; e++) {
    const type = pickRandom(ALL_CROSSOVER_MOBS);
    enemies.push(
      createEnemyEntity({
        type,
        tier: 'elite',
        hpScaleOverride: hpMult * 0.7,
        atkScaleOverride: atkMult * 0.85,
        x: Math.round(room.width * (e === 0 ? 0.52 : 0.72)),
        y: Math.round(room.height * (e === 0 ? 0.34 : 0.66)),
        chapterId: 'ch4_astral_ruins',
        difficulty,
      }),
    );
  }

  return enemies;
}

/**
 * Generates enemies for a specific wave of a Chapter Dungeon room.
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
    for (let i = 0; i < 5; i++) {
      const sp = room.spawnPoints[i % room.spawnPoints.length];
      enemies.push(
        createEnemyEntity({
          type: normalPool[i % normalPool.length],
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
      enemies.push(
        createEnemyEntity({
          type: pickRandom(normalPool),
          tier: 'normal',
          x: clamp(sp.x + randRange(-65, 65), 120, room.width - 120),
          y: clamp(sp.y + randRange(-65, 65), 120, room.height - 120),
          chapterId,
          difficulty,
        }),
      );
    }
    return enemies;
  }

  if (room.type === 'elite') {
    const eliteSpec = getChapterEliteSpec(chapterId, waveIndex);
    enemies.push(
      createEnemyEntity({
        type: eliteSpec.type,
        tier: 'elite',
        nameOverride: eliteSpec.name,
        hpScaleOverride: eliteSpec.hpScale,
        x: Math.round(room.width * 0.64),
        y: Math.round(room.height * 0.5),
        chapterId,
        difficulty,
      }),
    );
    const escortCount = waveIndex === 0 ? 5 : 6;
    for (let i = 0; i < escortCount; i++) {
      const sp = room.spawnPoints[i % room.spawnPoints.length];
      enemies.push(
        createEnemyEntity({
          type: pickRandom(normalPool),
          tier: 'normal',
          x: clamp(sp.x + randRange(-45, 45), 140, room.width - 140),
          y: clamp(sp.y + randRange(-45, 45), 130, room.height - 130),
          chapterId,
          difficulty,
        }),
      );
    }
    return enemies;
  }

  if (room.type === 'treasure') {
    // 2 quick golden treasure goblins flanking the chest (player can also walk straight to center chest!)
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      enemies.push(
        createEnemyEntity({
          type: 'goblin',
          tier: 'normal',
          nameOverride: '黄金盗宝哥布林',
          hpScaleOverride: 0.72,
          x: Math.round(room.width * 0.5 + side * 215),
          y: Math.round(room.height * 0.5 + side * 65),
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
        x: bossPos.x - 95,
        y: bossPos.y + (i === 1 ? -160 : 160),
      };
      enemies.push(
        createEnemyEntity({
          type: normalPool[i % normalPool.length],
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
