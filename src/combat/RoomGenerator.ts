import {
  CHAPTER_CONFIG,
  DEFAULT_ROOM_HEIGHT,
  DEFAULT_ROOM_WIDTH,
  DIFFICULTY_CONFIG,
} from '../config/constants';
import { HYPER_MIR_GOLD_SCALE, HYPER_MIR_STAT_SCALE } from '../loot';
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

export type TownStationId = 'portal' | 'blacksmith' | 'blindbox' | 'altar' | 'dragon';

export interface TownStationPoint {
  id: TownStationId;
  label: string;
  x: number;
  y: number;
  interactRadius: number;
  color: number;
}

/**
 * Authentic sf05 Mengzhong Safe Zone (`盟重省·土城安全区 330:330`) 5 NPC stations (1360x860).
 * North Portal sits at y=215 so its label sits cleanly below the top-center HUD bar.
 */
export const TOWN_STATIONS: readonly TownStationPoint[] = [
  {
    id: 'portal',
    label: '激情打宝传送 (盟重老兵)',
    x: 680,
    y: 215,
    interactRadius: 125,
    color: 0x00e5ff,
  },
  {
    id: 'blacksmith',
    label: '皇冠至尊锻造师 (无损强化)',
    x: 245,
    y: 430,
    interactRadius: 130,
    color: 0xfb923c,
  },
  {
    id: 'blindbox',
    label: '天关元宝寻宝使 (十连爆光柱)',
    x: 1115,
    y: 430,
    interactRadius: 130,
    color: 0xc084fc,
  },
  {
    id: 'altar',
    label: '特戒神装合成师 (免费在线合成)',
    x: 325,
    y: 685,
    interactRadius: 130,
    color: 0xffd700,
  },
  {
    id: 'dragon',
    label: '圣龙神兽使者 (回收喂圣龙)',
    x: 1035,
    y: 685,
    interactRadius: 130,
    color: 0xff2e63,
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

const S = HYPER_MIR_STAT_SCALE;
const G = HYPER_MIR_GOLD_SCALE;

export const ENEMY_ARCHETYPE_STATS: Readonly<Record<EnemyType, EnemyArchetypeStats>> = {
  goblin: {
    name: '妖月锤兵',
    radius: 22,
    baseHp: 185 * S,
    baseAttack: 14 * S,
    baseDefense: 4 * S,
    moveSpeed: 135,
    attackRange: 44,
    attackCooldown: 1.25,
    xpValue: 16,
    goldValue: 26 * G,
  },
  slime: {
    name: '妖月骷髅',
    radius: 21,
    baseHp: 165 * S,
    baseAttack: 12 * S,
    baseDefense: 3 * S,
    moveSpeed: 108,
    attackRange: 40,
    attackCooldown: 1.4,
    xpValue: 14,
    goldValue: 22 * G,
  },
  skeleton: {
    name: '绿毒战尸',
    radius: 23,
    baseHp: 240 * S,
    baseAttack: 18 * S,
    baseDefense: 8 * S,
    moveSpeed: 126,
    attackRange: 48,
    attackCooldown: 1.2,
    xpValue: 22,
    goldValue: 34 * G,
  },
  necromancer: {
    name: '浴血邪灵法师',
    radius: 24,
    baseHp: 270 * S,
    baseAttack: 22 * S,
    baseDefense: 6 * S,
    moveSpeed: 96,
    attackRange: 250,
    attackCooldown: 2.1,
    xpValue: 28,
    goldValue: 44 * G,
  },
  thunder_golem: {
    name: '寒冰祖玛雕像',
    radius: 30,
    baseHp: 420 * S,
    baseAttack: 26 * S,
    baseDefense: 16 * S,
    moveSpeed: 92,
    attackRange: 58,
    attackCooldown: 1.6,
    xpValue: 36,
    goldValue: 55 * G,
  },
  lava_drake: {
    name: '紫霞赤月恶魔',
    radius: 28,
    baseHp: 370 * S,
    baseAttack: 25 * S,
    baseDefense: 12 * S,
    moveSpeed: 140,
    attackRange: 170,
    attackCooldown: 1.85,
    xpValue: 38,
    goldValue: 58 * G,
  },
  energy_construct: {
    name: '残月牛魔战将',
    radius: 27,
    baseHp: 360 * S,
    baseAttack: 24 * S,
    baseDefense: 14 * S,
    moveSpeed: 118,
    attackRange: 54,
    attackCooldown: 1.35,
    xpValue: 34,
    goldValue: 54 * G,
  },
  laser_sentry: {
    name: '耀阳破魂弓卫',
    radius: 24,
    baseHp: 300 * S,
    baseAttack: 26 * S,
    baseDefense: 10 * S,
    moveSpeed: 104,
    attackRange: 270,
    attackCooldown: 1.9,
    xpValue: 34,
    goldValue: 52 * G,
  },
  dragon_guard: {
    name: '开天魔龙力士',
    radius: 29,
    baseHp: 390 * S,
    baseAttack: 26 * S,
    baseDefense: 15 * S,
    moveSpeed: 128,
    attackRange: 58,
    attackCooldown: 1.3,
    xpValue: 40,
    goldValue: 64 * G,
  },
  elemental_wyrm: {
    name: '十彩护法飞龙',
    radius: 30,
    baseHp: 430 * S,
    baseAttack: 28 * S,
    baseDefense: 14 * S,
    moveSpeed: 138,
    attackRange: 220,
    attackCooldown: 1.8,
    xpValue: 45,
    goldValue: 70 * G,
  },
  training_dummy: {
    name: '土城大刀练功桩',
    radius: 30,
    baseHp: 999_999_999,
    baseAttack: 0,
    baseDefense: 0,
    moveSpeed: 0,
    attackRange: 0,
    attackCooldown: 99,
    xpValue: 0,
    goldValue: 0,
  },
  boss_goblin_king: {
    name: '冥王刺影教主',
    radius: 46,
    baseHp: 4600 * S,
    baseAttack: 42 * S,
    baseDefense: 18 * S,
    moveSpeed: 114,
    attackRange: 84,
    attackCooldown: 1.8,
    xpValue: 260,
    goldValue: 520 * G,
  },
  boss_death_lord: {
    name: '绿毒浴血妖皇',
    radius: 48,
    baseHp: 5600 * S,
    baseAttack: 48 * S,
    baseDefense: 20 * S,
    moveSpeed: 122,
    attackRange: 96,
    attackCooldown: 1.75,
    xpValue: 320,
    goldValue: 640 * G,
  },
  boss_storm_titan: {
    name: '紫霞刺影魔神',
    radius: 52,
    baseHp: 6400 * S,
    baseAttack: 52 * S,
    baseDefense: 24 * S,
    moveSpeed: 108,
    attackRange: 100,
    attackCooldown: 1.9,
    xpValue: 380,
    goldValue: 760 * G,
  },
  boss_sword_guardian: {
    name: '残月無雙剑尊',
    radius: 46,
    baseHp: 5800 * S,
    baseAttack: 50 * S,
    baseDefense: 22 * S,
    moveSpeed: 132,
    attackRange: 92,
    attackCooldown: 1.6,
    xpValue: 360,
    goldValue: 720 * G,
  },
  boss_astral_mech: {
    name: '黄金耀阳圣主',
    radius: 52,
    baseHp: 6800 * S,
    baseAttack: 54 * S,
    baseDefense: 26 * S,
    moveSpeed: 116,
    attackRange: 110,
    attackCooldown: 1.75,
    xpValue: 420,
    goldValue: 840 * G,
  },
  boss_crimson_dragon: {
    name: '开天辟地·十彩神龙皇',
    radius: 58,
    baseHp: 7400 * S,
    baseAttack: 56 * S,
    baseDefense: 24 * S,
    moveSpeed: 120,
    attackRange: 108,
    attackCooldown: 1.75,
    xpValue: 480,
    goldValue: 960 * G,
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
  const mainCount = totalRooms - 1;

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
    const waveCount = type === 'start' || type === 'boss' ? 1 : 2;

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
 * Generates a single high-density `疯狂打宝·通天幻境` colosseum arena floor.
 * Every 5th floor (5, 10, 15, ...) is an Empowered Mir Overlord Boss Rush!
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
    40 * S,
    Math.round(
      base.baseHp * chapterMult * diffMeta.enemyHpMultiplier * tierHpMult * extraHpScale,
    ),
  );
  const attack = Math.max(
    S,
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
        ? { type: 'goblin', name: '精英·冥王重锤统领', hpScale: 1.2 }
        : { type: 'slime', name: '精英·妖月白骨战将', hpScale: 1.25 };
    case 'ch2_undead_crypt':
      return waveIndex === 0
        ? { type: 'necromancer', name: '精英·绿毒大祭司', hpScale: 1.15 }
        : { type: 'skeleton', name: '精英·浴血修罗骑士', hpScale: 1.2 };
    case 'ch3_thunder_volcano':
      return waveIndex === 0
        ? { type: 'boss_sword_guardian', name: '精英·寒冰残月剑卫', hpScale: 0.14 }
        : { type: 'thunder_golem', name: '精英·紫霞狂雷祖玛王', hpScale: 1.15 };
    case 'ch4_astral_ruins':
      return waveIndex === 0
        ? { type: 'energy_construct', name: '精英·残月金甲牛魔王', hpScale: 1.2 }
        : { type: 'laser_sentry', name: '精英·耀阳至尊神弓长', hpScale: 1.15 };
    case 'ch5_dragon_sanctum':
      return waveIndex === 0
        ? { type: 'boss_sword_guardian', name: '精英·开天十彩剑魂', hpScale: 0.16 }
        : { type: 'dragon_guard', name: '精英·开天魔龙统领', hpScale: 1.2 };
  }
}

export function getChapterBossSpec(chapterId: DungeonChapterId): {
  type: EnemyType;
  name: string;
} {
  switch (chapterId) {
    case 'ch1_goblin_mine':
      return { type: 'boss_goblin_king', name: '冥王刺影教主' };
    case 'ch2_undead_crypt':
      return { type: 'boss_death_lord', name: '绿毒浴血妖皇' };
    case 'ch3_thunder_volcano':
      return { type: 'boss_storm_titan', name: '紫霞刺影魔神' };
    case 'ch4_astral_ruins':
      return { type: 'boss_astral_mech', name: '黄金耀阳圣主' };
    case 'ch5_dragon_sanctum':
      return { type: 'boss_crimson_dragon', name: '开天辟地·十彩神龙皇' };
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
  { type: 'boss_crimson_dragon', title: '幻境·开天十彩神龙皇' },
  { type: 'boss_astral_mech', title: '幻境·黄金耀阳圣主' },
  { type: 'boss_storm_titan', title: '幻境·紫霞刺影魔神' },
  { type: 'boss_death_lord', title: '幻境·绿毒浴血妖皇' },
  { type: 'boss_goblin_king', title: '幻境·冥王刺影教主' },
];

/**
 * Generates high-density Mir monster waves or every-5th-floor Boss Rush for `疯狂打宝·通天幻境`.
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
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      enemies.push(
        createEnemyEntity({
          type: 'goblin',
          tier: 'normal',
          nameOverride: '天关寻宝送财童子',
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
