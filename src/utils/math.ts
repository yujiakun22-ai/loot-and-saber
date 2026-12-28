/**
 * Zero-allocation math, geometry, easing, and formatting helpers for 60FPS combat & VFX.
 */

export const TWO_PI = Math.PI * 2;
export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Frame-rate independent exponential damping toward target */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

export function distSq(x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return dx * dx + dy * dy;
}

export function dist(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function angleBetween(x1: number, y1: number, x2: number, y2: number): number {
  return Math.atan2(y2 - y1, x2 - x1);
}

/** Normalize an angle in radians to [-PI, PI] */
export function normalizeAngle(rad: number): number {
  let a = rad % TWO_PI;
  if (a > Math.PI) a -= TWO_PI;
  else if (a < -Math.PI) a += TWO_PI;
  return a;
}

/** Shortest signed angular difference from `from` to `to` in [-PI, PI] */
export function angleDiff(from: number, to: number): number {
  return normalizeAngle(to - from);
}

/**
 * Checks whether a target circle (px, py, targetRadius) intersects a melee slash sector
 * centered at (ox, oy) facing `dirAngle` with total angular width `arcRadians` and `reach`.
 */
export function isCircleInSector(
  px: number,
  py: number,
  targetRadius: number,
  ox: number,
  oy: number,
  dirAngle: number,
  arcRadians: number,
  reach: number,
): boolean {
  const dx = px - ox;
  const dy = py - oy;
  const maxDist = reach + targetRadius;
  const dSq = dx * dx + dy * dy;
  if (dSq > maxDist * maxDist) {
    return false;
  }
  // Full-circle cleave or point-blank overlap always hits
  if (arcRadians >= TWO_PI - 0.001 || dSq <= targetRadius * targetRadius) {
    return true;
  }
  const toTarget = Math.atan2(dy, dx);
  const diff = Math.abs(angleDiff(dirAngle, toTarget));
  const angularPad = Math.asin(clamp(targetRadius / Math.sqrt(dSq), 0, 1));
  return diff <= arcRadians * 0.5 + angularPad;
}

export function circleIntersectsCircle(
  x1: number,
  y1: number,
  r1: number,
  x2: number,
  y2: number,
  r2: number,
): boolean {
  const rSum = r1 + r2;
  return distSq(x1, y1, x2, y2) <= rSum * rSum;
}

export function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export function randInt(min: number, maxInclusive: number): number {
  return Math.floor(min + Math.random() * (maxInclusive - min + 1));
}

export function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export interface WeightedEntry<T> {
  item: T;
  weight: number;
}

export function weightedPick<T>(entries: readonly WeightedEntry<T>[]): T {
  let totalWeight = 0;
  for (let i = 0; i < entries.length; i++) {
    totalWeight += entries[i].weight;
  }
  let roll = Math.random() * totalWeight;
  for (let i = 0; i < entries.length; i++) {
    roll -= entries[i].weight;
    if (roll <= 0) {
      return entries[i].item;
    }
  }
  return entries[entries.length - 1].item;
}

export function easeOutCubic(t: number): number {
  const inv = 1 - clamp(t, 0, 1);
  return 1 - inv * inv * inv;
}

export function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = clamp(t, 0, 1) - 1;
  return 1 + c3 * x * x * x + c1 * x * x;
}

export function easeInOutQuad(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

/** Compact combat number formatter for big crit pops & DPS readouts */
export function formatCompactNumber(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toFixed(2)}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 10_000) {
    return `${sign}${(abs / 1_000).toFixed(1)}K`;
  }
  return `${sign}${Math.round(abs)}`;
}

/** Converts PixiJS numeric color (0xRRGGBB) to CSS '#rrggbb' string */
export function hexToCss(hex: number): string {
  return `#${(hex & 0xffffff).toString(16).padStart(6, '0')}`;
}
