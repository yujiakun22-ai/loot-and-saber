import type { Texture } from 'pixi.js';

/* ============================================================================
 * Bounded Dual-End LRU Bakery Cache
 * ============================================================================
 * Hard Performance Red-Line Budgets:
 * - Max 96 PixiJS `CanvasSource` Textures across all `{ base, bloom }` pairs
 *   and twin wing assemblies, calling `.texture.destroy(true)` on eviction so
 *   WebGL VRAM never leaks across endless gear swaps!
 * - Max 512 `144×144` PNG DataURL strings for React inventory & inner-view icons.
 * ============================================================================ */

export interface BakedRelicLayer {
  canvas: HTMLCanvasElement;
  texture: Texture;
  width: number;
  height: number;
  anchorX: number;
  anchorY: number;
  worldWidth: number;
  worldHeight: number;
}

export interface GlintPoint {
  readonly x: number;
  readonly y: number;
  readonly color: number;
  readonly scale: number;
}

export interface BakedRelicPair {
  base: BakedRelicLayer;
  bloom: BakedRelicLayer;
  glintPoints: readonly GlintPoint[];
}

export interface WingGlintPoint {
  readonly side: 'left' | 'right' | 'halo';
  readonly x: number;
  readonly y: number;
  readonly color: number;
  readonly scale: number;
}

export interface BakedWingRelic {
  leftBase: BakedRelicLayer;
  leftBloom: BakedRelicLayer;
  rightBase: BakedRelicLayer;
  rightBloom: BakedRelicLayer;
  isHalo: boolean;
  haloBase?: BakedRelicLayer;
  haloBloom?: BakedRelicLayer;
  glintPoints: readonly WingGlintPoint[];
}

/** Max PixiJS CanvasSource Textures retained simultaneously in GPU memory */
export const MAX_PIXITEXTURE_BUDGET = 96;

/** Max 144×144 icon PNG DataURLs retained in memory */
export const MAX_ICON_DATAURL_BUDGET = 512;

type CachedRelicEntry =
  | { kind: 'pair'; value: BakedRelicPair; texCount: number }
  | { kind: 'wing'; value: BakedWingRelic; texCount: number };

const relicCache = new Map<string, CachedRelicEntry>();
let activeTextureCount = 0;

const iconDataUrlCache = new Map<string, string>();

function countWingTextures(wing: BakedWingRelic): number {
  let count = 4; // leftBase, leftBloom, rightBase, rightBloom
  if (wing.haloBase) count += 1;
  if (wing.haloBloom) count += 1;
  return count;
}

function destroyLayer(layer: BakedRelicLayer | undefined): void {
  if (!layer) return;
  if (!layer.texture.destroyed) {
    layer.texture.destroy(true);
  }
}

function destroyEntry(entry: CachedRelicEntry): void {
  if (entry.kind === 'pair') {
    destroyLayer(entry.value.base);
    destroyLayer(entry.value.bloom);
  } else {
    destroyLayer(entry.value.leftBase);
    destroyLayer(entry.value.leftBloom);
    destroyLayer(entry.value.rightBase);
    destroyLayer(entry.value.rightBloom);
    destroyLayer(entry.value.haloBase);
    destroyLayer(entry.value.haloBloom);
  }
}

export function cacheGetPair(key: string): BakedRelicPair | null {
  const existing = relicCache.get(key);
  if (!existing || existing.kind !== 'pair') return null;
  relicCache.delete(key);
  relicCache.set(key, existing);
  return existing.value;
}

export function cacheGetWing(key: string): BakedWingRelic | null {
  const existing = relicCache.get(key);
  if (!existing || existing.kind !== 'wing') return null;
  relicCache.delete(key);
  relicCache.set(key, existing);
  return existing.value;
}

function evictOverflowTextures(): void {
  while (activeTextureCount > MAX_PIXITEXTURE_BUDGET && relicCache.size > 1) {
    const oldestKey = relicCache.keys().next().value;
    if (oldestKey === undefined) break;
    const evicted = relicCache.get(oldestKey);
    relicCache.delete(oldestKey);
    if (evicted) {
      activeTextureCount = Math.max(0, activeTextureCount - evicted.texCount);
      destroyEntry(evicted);
    }
  }
}

export function cacheSetPair(key: string, value: BakedRelicPair): void {
  const existing = relicCache.get(key);
  if (existing) {
    activeTextureCount = Math.max(0, activeTextureCount - existing.texCount);
    destroyEntry(existing);
    relicCache.delete(key);
  }
  const entry: CachedRelicEntry = { kind: 'pair', value, texCount: 2 };
  relicCache.set(key, entry);
  activeTextureCount += 2;
  evictOverflowTextures();
}

export function cacheSetWing(key: string, value: BakedWingRelic): void {
  const existing = relicCache.get(key);
  if (existing) {
    activeTextureCount = Math.max(0, activeTextureCount - existing.texCount);
    destroyEntry(existing);
    relicCache.delete(key);
  }
  const texCount = countWingTextures(value);
  const entry: CachedRelicEntry = { kind: 'wing', value, texCount };
  relicCache.set(key, entry);
  activeTextureCount += texCount;
  evictOverflowTextures();
}

/** Destroys all cached PixiJS Textures in the procedural bakery (call on engine teardown). */
export function destroyBakedRelicTextures(): void {
  for (const entry of relicCache.values()) {
    destroyEntry(entry);
  }
  relicCache.clear();
  activeTextureCount = 0;
}

export function getCachedIconDataUrl(key: string): string | undefined {
  const hit = iconDataUrlCache.get(key);
  if (hit !== undefined) {
    iconDataUrlCache.delete(key);
    iconDataUrlCache.set(key, hit);
  }
  return hit;
}

export function setCachedIconDataUrl(key: string, dataUrl: string): void {
  if (iconDataUrlCache.has(key)) {
    iconDataUrlCache.delete(key);
  }
  iconDataUrlCache.set(key, dataUrl);
  while (iconDataUrlCache.size > MAX_ICON_DATAURL_BUDGET) {
    const oldest = iconDataUrlCache.keys().next().value;
    if (oldest === undefined) break;
    iconDataUrlCache.delete(oldest);
  }
}

export function clearIconDataUrlCache(): void {
  iconDataUrlCache.clear();
}
