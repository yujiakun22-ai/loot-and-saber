import type { Container } from 'pixi.js';
import type {
  DungeonChapterId,
  DungeonRoom,
  EnemyEntity,
  LootDropEntity,
} from '../types';
import type { GlowTextureAtlas } from './GlowTextures';
import {
  EnemyRigPool,
  LootPillarPool,
  MirTileEnvironment,
  type TownStationId,
  type TownStationPoint,
} from './world';

export type { TownStationId, TownStationPoint } from './world';

/**
 * Scheme M3 × Ten-Color Ciying Legend of Mir World Orchestrator.
 *
 * Cleanly delegates 2.5D room/town masonry, 48-cap pooled floating loot nameplates + 0.2s
 * Ten-Color sky-piercing loot pillars, and classic Mir monster rigs/HP bars/16-cap boss plaques
 * to dedicated modules under `src/render/world/`, while preserving 100% API compatibility
 * with `GameEngine.ts`.
 */
export class DungeonMapRenderer {
  readonly floorLayer: Container;
  readonly entityLayer: Container;
  readonly lootLayer: Container;

  private readonly environment: MirTileEnvironment;
  private readonly enemyPool: EnemyRigPool;
  private readonly lootPool: LootPillarPool;

  constructor(atlas: GlowTextureAtlas) {
    this.environment = new MirTileEnvironment(atlas);
    this.enemyPool = new EnemyRigPool(atlas, this.environment.telegraphLayer);
    this.lootPool = new LootPillarPool(atlas);

    this.floorLayer = this.environment.floorLayer;
    this.entityLayer = this.enemyPool.entityLayer;
    this.lootLayer = this.lootPool.lootLayer;
  }

  /** Highlights the closest interactive Mengzhong Safe Town station ring & NPC plaque */
  setHighlightedTownStation(id: TownStationId | null): void {
    this.environment.setHighlightedTownStation(id);
  }

  /** Updates interactive Treasure Room chest opened state */
  setTreasureChestOpened(opened: boolean): void {
    this.environment.setTreasureChestOpened(opened);
  }

  /** Loads Mengzhong Safe Town (`盟重省·土城安全区`), one of the 5 Mir Dungeons, or Endless Illusion Arena */
  loadRoom(
    room: DungeonRoom,
    chapterId: DungeonChapterId,
    townStationOverrides?: readonly TownStationPoint[],
    endlessFloorNumber?: number,
  ): void {
    this.enemyPool.clearTelegraphs();
    this.lootPool.clear();
    this.environment.loadRoom(room, chapterId, townStationOverrides, endlessFloorNumber);
  }

  /** Synchronizes all Mir monster/boss rigs, classic red HP bars, 16-cap boss/elite nameplates & floor telegraphs */
  syncEnemies(enemies: readonly EnemyEntity[], dt: number, elapsedSec: number): void {
    this.enemyPool.syncEnemies(enemies, dt, elapsedSec);
  }

  /** Synchronizes Golden Ingot piles, 0.2s Ten-Color sky-piercing pillars & 48-cap de-overlapped item nameplates */
  syncLootDrops(drops: readonly LootDropEntity[], elapsedSec: number): void {
    this.lootPool.syncLootDrops(drops, elapsedSec);
  }

  /** Animates roaring iron braziers, safe-zone runes, NPC altars & room portal barriers */
  update(dt: number, elapsedSec: number, roomCleared: boolean): void {
    this.environment.update(dt, elapsedSec, roomCleared);
  }

  getActiveLootBeamCount(): number {
    return this.lootPool.getActiveLootBeamCount();
  }

  destroy(): void {
    this.lootPool.destroy();
    this.enemyPool.destroy();
    this.environment.destroy();
  }
}
