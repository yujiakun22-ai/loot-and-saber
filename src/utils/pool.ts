/**
 * Generic zero-allocation ObjectPool<T> for particles, slash trails, projectiles,
 * floating damage numbers, and loot drops.
 *
 * Designed for 60FPS gameplay loops:
 * - Pre-allocates objects into a free stack to avoid per-frame GC spikes.
 * - Uses O(1) swap-remove when releasing active items.
 * - Optional oldest-item eviction keeps hard caps smooth during screen-clearing awakening bursts.
 */

export interface ObjectPoolOptions {
  /** Number of instances to pre-allocate immediately (defaults to maxSize) */
  initialSize?: number;
  /** Hard cap on total live + pooled instances */
  maxSize: number;
  /**
   * When true and the pool is saturated, acquire() recycles active[0] (oldest)
   * instead of returning null. Recommended for particles, trails & damage numbers.
   */
  allowEvictOldest?: boolean;
}

export class ObjectPool<T> {
  private readonly factory: () => T;
  private readonly reset: (item: T) => void;
  private readonly maxSize: number;
  private readonly allowEvictOldest: boolean;
  private readonly freeList: T[] = [];
  private readonly activeList: T[] = [];
  private totalCreated = 0;

  constructor(
    factory: () => T,
    reset: (item: T) => void,
    options: ObjectPoolOptions,
  ) {
    this.factory = factory;
    this.reset = reset;
    this.maxSize = Math.max(1, options.maxSize);
    this.allowEvictOldest = options.allowEvictOldest ?? false;

    const initial = Math.min(
      this.maxSize,
      Math.max(0, options.initialSize ?? this.maxSize),
    );
    for (let i = 0; i < initial; i++) {
      const item = this.factory();
      this.reset(item);
      this.freeList.push(item);
      this.totalCreated++;
    }
  }

  /** Acquire an item from the pool in O(1) without heap allocation once warmed */
  acquire(): T | null {
    let item: T | undefined = this.freeList.pop();
    if (item !== undefined) {
      this.activeList.push(item);
      return item;
    }

    if (this.totalCreated < this.maxSize) {
      item = this.factory();
      this.reset(item);
      this.totalCreated++;
      this.activeList.push(item);
      return item;
    }

    if (this.allowEvictOldest && this.activeList.length > 0) {
      // Shift oldest element to recycle it cleanly without breaking cap
      item = this.activeList.shift()!;
      this.reset(item);
      this.activeList.push(item);
      return item;
    }

    return null;
  }

  /** Release a specific active item back into the pool in O(1) swap-remove */
  release(item: T): boolean {
    const idx = this.activeList.indexOf(item);
    if (idx === -1) {
      return false;
    }
    this.releaseAt(idx);
    return true;
  }

  /** O(1) swap-remove release by active index (iterate backwards when using inside loops) */
  releaseAt(index: number): void {
    const lastIdx = this.activeList.length - 1;
    if (index < 0 || index > lastIdx) {
      return;
    }
    const item = this.activeList[index];
    if (index !== lastIdx) {
      this.activeList[index] = this.activeList[lastIdx];
    }
    this.activeList.pop();
    this.reset(item);
    this.freeList.push(item);
  }

  /**
   * Single-pass zero-allocation update loop.
   * Return `false` from `updater(item)` to recycle the item back to the pool immediately.
   */
  updateActive(updater: (item: T) => boolean): void {
    for (let i = this.activeList.length - 1; i >= 0; i--) {
      const item = this.activeList[i];
      if (!updater(item)) {
        this.releaseAt(i);
      }
    }
  }

  /** Recycle all active instances immediately (e.g. room transition or scene reset) */
  releaseAll(): void {
    for (let i = this.activeList.length - 1; i >= 0; i--) {
      const item = this.activeList[i];
      this.reset(item);
      this.freeList.push(item);
    }
    this.activeList.length = 0;
  }

  /** Read-only live view of active instances (do not mutate array structure externally) */
  get activeItems(): readonly T[] {
    return this.activeList;
  }

  get activeCount(): number {
    return this.activeList.length;
  }

  get freeCount(): number {
    return this.freeList.length;
  }

  get capacity(): number {
    return this.maxSize;
  }
}
