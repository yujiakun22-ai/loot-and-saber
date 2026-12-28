import {
  MAX_DAMAGE_NUMBERS,
  MAX_PARTICLES,
  MAX_TRAILS,
} from '../config/constants';
import type { PerfMetrics, VfxQualityLevel } from '../types';

/**
 * Adaptive VFX quality budget returned by PerfMonitor.
 *
 * IMPORTANT RENDERING RULE (60FPS Guarantee):
 * Never attach per-frame dynamic PixiJS BlurFilter / GlowFilter to individual particles,
 * slash trails, or loot beams. Instead, render pre-baked radial glow textures with
 * `sprite.blendMode = 'add'` and respect these adaptive budgets.
 */
export interface VfxBudget {
  quality: VfxQualityLevel;
  maxParticles: number;
  maxTrails: number;
  maxDamageNumbers: number;
  /** Scalar [0.35..1.0] applied to burst particle spawn counts */
  particleSpawnScale: number;
  /** Whether to draw secondary additive halo layers on Paper Doll & beams */
  enableSecondaryGlow: boolean;
  /** Whether to emit boot footprints while moving */
  enableFootprints: boolean;
  /** Whether to trigger brief screen-edge flashes on red/darkgold drops */
  enableScreenFlash: boolean;
}

const QUALITY_BUDGETS: Readonly<Record<VfxQualityLevel, VfxBudget>> = {
  high: {
    quality: 'high',
    maxParticles: MAX_PARTICLES,
    maxTrails: MAX_TRAILS,
    maxDamageNumbers: MAX_DAMAGE_NUMBERS,
    particleSpawnScale: 1.0,
    enableSecondaryGlow: true,
    enableFootprints: true,
    enableScreenFlash: true,
  },
  medium: {
    quality: 'medium',
    maxParticles: Math.floor(MAX_PARTICLES * 0.65),
    maxTrails: Math.floor(MAX_TRAILS * 0.7),
    maxDamageNumbers: Math.floor(MAX_DAMAGE_NUMBERS * 0.75),
    particleSpawnScale: 0.65,
    enableSecondaryGlow: true,
    enableFootprints: true,
    enableScreenFlash: true,
  },
  low: {
    quality: 'low',
    maxParticles: Math.floor(MAX_PARTICLES * 0.38),
    maxTrails: Math.floor(MAX_TRAILS * 0.45),
    maxDamageNumbers: Math.floor(MAX_DAMAGE_NUMBERS * 0.55),
    particleSpawnScale: 0.38,
    enableSecondaryGlow: false,
    enableFootprints: false,
    enableScreenFlash: true,
  },
};

export interface FrameEntityCounts {
  activeParticles?: number;
  activeEnemies?: number;
  activeLootBeams?: number;
  activeDamageNumbers?: number;
}

/**
 * Rolling FPS & frame-time tracker with zero per-frame heap allocations
 * and hysteresis-guarded adaptive VFX quality scaling.
 */
export class PerfMonitor {
  private readonly windowSize: number;
  private readonly samples: Float32Array;
  private readonly sortScratch: Float32Array;
  private writeIndex = 0;
  private sampleCount = 0;
  private runningSum = 0;
  private lastFrameTimeMs = 16.67;

  private quality: VfxQualityLevel = 'high';
  private manualOverride: VfxQualityLevel | 'auto' = 'auto';
  private degradeAccumMs = 0;
  private recoverAccumMs = 0;

  private activeParticles = 0;
  private activeEnemies = 0;
  private activeLootBeams = 0;
  private activeDamageNumbers = 0;

  constructor(windowSize = 60) {
    this.windowSize = Math.max(15, windowSize);
    this.samples = new Float32Array(this.windowSize);
    this.sortScratch = new Float32Array(this.windowSize);
  }

  /** Record a single frame's elapsed milliseconds (call once per ticker frame) */
  recordFrame(frameTimeMs: number, counts?: FrameEntityCounts): void {
    const clampedMs = frameTimeMs > 250 ? 250 : frameTimeMs < 0.1 ? 0.1 : frameTimeMs;
    this.lastFrameTimeMs = clampedMs;

    if (this.sampleCount < this.windowSize) {
      this.samples[this.writeIndex] = clampedMs;
      this.runningSum += clampedMs;
      this.sampleCount++;
    } else {
      this.runningSum -= this.samples[this.writeIndex];
      this.samples[this.writeIndex] = clampedMs;
      this.runningSum += clampedMs;
    }

    this.writeIndex = (this.writeIndex + 1) % this.windowSize;

    if (counts) {
      if (counts.activeParticles !== undefined) {
        this.activeParticles = counts.activeParticles;
      }
      if (counts.activeEnemies !== undefined) {
        this.activeEnemies = counts.activeEnemies;
      }
      if (counts.activeLootBeams !== undefined) {
        this.activeLootBeams = counts.activeLootBeams;
      }
      if (counts.activeDamageNumbers !== undefined) {
        this.activeDamageNumbers = counts.activeDamageNumbers;
      }
    }

    this.updateAdaptiveQuality(clampedMs);
  }

  /** Override quality explicitly or return to automatic adaptive scaling */
  setQualityMode(mode: VfxQualityLevel | 'auto'): void {
    this.manualOverride = mode;
    if (mode !== 'auto') {
      this.quality = mode;
      this.degradeAccumMs = 0;
      this.recoverAccumMs = 0;
    }
  }

  getQuality(): VfxQualityLevel {
    return this.quality;
  }

  getBudget(): Readonly<VfxBudget> {
    return QUALITY_BUDGETS[this.quality];
  }

  /** Scales requested burst particle count according to current VFX budget */
  scaleParticleCount(baseCount: number, priority: 'normal' | 'epic' = 'normal'): number {
    if (baseCount <= 0) return 0;
    const budget = QUALITY_BUDGETS[this.quality];
    const scale = priority === 'epic' ? Math.max(0.65, budget.particleSpawnScale) : budget.particleSpawnScale;
    return Math.max(1, Math.round(baseCount * scale));
  }

  /** Fast budget gate before acquiring a particle from ObjectPool */
  canEmitParticle(currentActive: number, priority: 'normal' | 'epic' = 'normal'): boolean {
    const cap = QUALITY_BUDGETS[this.quality].maxParticles;
    if (priority === 'epic') {
      // Reserve 15% headroom for legendary/darkgold drops and awakening ultimates
      return currentActive < MAX_PARTICLES;
    }
    return currentActive < Math.floor(cap * 0.88);
  }

  /** Compute current metrics snapshot (call on throttled HUD tick, e.g. 10Hz) */
  getMetrics(): PerfMetrics {
    const avg = this.sampleCount > 0 ? this.runningSum / this.sampleCount : 16.67;
    const fps = avg > 0 ? Math.min(240, Math.round(1000 / avg)) : 60;
    const p95 = this.computeP95();

    return {
      fps,
      frameTimeMs: Math.round(this.lastFrameTimeMs * 10) / 10,
      avgFrameTimeMs: Math.round(avg * 10) / 10,
      p95FrameTimeMs: Math.round(p95 * 10) / 10,
      activeParticles: this.activeParticles,
      activeEnemies: this.activeEnemies,
      activeLootBeams: this.activeLootBeams,
      activeDamageNumbers: this.activeDamageNumbers,
      vfxQuality: this.quality,
    };
  }

  reset(): void {
    this.samples.fill(0);
    this.writeIndex = 0;
    this.sampleCount = 0;
    this.runningSum = 0;
    this.lastFrameTimeMs = 16.67;
    this.degradeAccumMs = 0;
    this.recoverAccumMs = 0;
    if (this.manualOverride === 'auto') {
      this.quality = 'high';
    }
  }

  private updateAdaptiveQuality(dtMs: number): void {
    if (this.manualOverride !== 'auto' || this.sampleCount < 20) {
      return;
    }

    const avg = this.runningSum / this.sampleCount;

    if (this.quality === 'high') {
      if (avg > 20.5) {
        this.degradeAccumMs += dtMs;
        this.recoverAccumMs = 0;
        if (this.degradeAccumMs >= 1500) {
          this.quality = 'medium';
          this.degradeAccumMs = 0;
        }
      } else {
        this.degradeAccumMs = Math.max(0, this.degradeAccumMs - dtMs * 0.5);
      }
    } else if (this.quality === 'medium') {
      if (avg > 26.0) {
        this.degradeAccumMs += dtMs;
        this.recoverAccumMs = 0;
        if (this.degradeAccumMs >= 1500) {
          this.quality = 'low';
          this.degradeAccumMs = 0;
        }
      } else if (avg < 17.4) {
        this.recoverAccumMs += dtMs;
        this.degradeAccumMs = 0;
        if (this.recoverAccumMs >= 4000) {
          this.quality = 'high';
          this.recoverAccumMs = 0;
        }
      } else {
        this.degradeAccumMs = Math.max(0, this.degradeAccumMs - dtMs * 0.5);
        this.recoverAccumMs = Math.max(0, this.recoverAccumMs - dtMs * 0.5);
      }
    } else {
      // low
      if (avg < 18.2) {
        this.recoverAccumMs += dtMs;
        if (this.recoverAccumMs >= 4000) {
          this.quality = 'medium';
          this.recoverAccumMs = 0;
        }
      } else {
        this.recoverAccumMs = Math.max(0, this.recoverAccumMs - dtMs * 0.5);
      }
    }
  }

  private computeP95(): number {
    const n = this.sampleCount;
    if (n === 0) return 16.67;

    for (let i = 0; i < n; i++) {
      this.sortScratch[i] = this.samples[i];
    }
    const view = this.sortScratch.subarray(0, n);
    view.sort();
    const p95Idx = Math.min(n - 1, Math.floor(n * 0.95));
    return view[p95Idx];
  }
}
