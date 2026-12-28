import { CanvasSource, Texture } from 'pixi.js';
import type { WeaponArchetype } from '../types';
import { clamp, TWO_PI } from '../utils/math';

/* ============================================================================
 * W3 (宝石琉璃雕花风) High-DPI Procedural Canvas2D Texture Bakery
 * ============================================================================
 * Offline one-time Canvas2D painter + bounded LRU cache (max 72 entries) that
 * bakes BOTH HTMLCanvasElement (for 2D EquipmentModal portrait parity) AND
 * PixiJS v8 Texture (for zero-filter 120FPS live PaperDoll sprites).
 *
 * ORIENTATION & ANCHOR CONTRACT:
 * - Every BakedRelicLayer has `texture.source.resolution === 1`, so:
 *     texture.width === layer.width === canvas.width
 *     texture.height === layer.height === canvas.height
 *   In PixiJS:
 *     sprite.texture = layer.texture;
 *     sprite.anchor.set(layer.anchorX, layer.anchorY);
 *     sprite.width = layer.worldWidth;
 *     sprite.height = layer.worldHeight;
 *   In 2D Canvas:
 *     ctx.drawImage(
 *       layer.canvas,
 *       -layer.anchorX * layer.worldWidth,
 *       -layer.anchorY * layer.worldHeight,
 *       layer.worldWidth,
 *       layer.worldHeight,
 *     );
 * - Weapons: oriented along +X (pointing right), grip/hand pivot at (0, 0)
 *   corresponding to `(anchorX, anchorY)`. Exception: `doublesaber` is centered
 *   at the hilt midpoint (0, 0) with twin crystal-plasma blades along +X and -X.
 *   `lengthScale` is already baked into blade elongation (while preserving crisp
 *   hand-grip proportions), so PaperDoll should scale weaponPivot ONLY by
 *   dynamic runtime bonuses (e.g. blood_giant_blade / 6pc set bonus).
 * - Wings:
 *   - Twin wings (`dragon`, `cyber`, `thunder`, `abyss`, `royal_gold`, `angel`,
 *     `cloth`): `leftBase`/`leftBloom` extend toward -X from shoulder pivot
 *     (0, 0) for `wingLeftPivot`; `rightBase`/`rightBloom` extend toward +X
 *     from shoulder pivot (0, 0) for `wingRightPivot`. Both halves are painted
 *     with consistent top-left directional studio lighting (not blindly flipped).
 *   - `lotus` (`isHalo === true`): `haloBase`/`haloBloom` are centered at
 *     (0.5, 0.5) for `lotusHaloPivot` rotation behind the hero.
 * - Offhands: centered at (0, 0) matching `offhandPivot`.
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

export interface BakedRelicPair {
  base: BakedRelicLayer;
  bloom: BakedRelicLayer;
  glintPoints: readonly { x: number; y: number; color: number; scale: number }[];
}

export interface WeaponBakeParams {
  archetype: WeaponArchetype;
  motif: string;
  modelId: string;
  primaryColor: number;
  secondaryColor: number;
  glowColor: number;
  glowIntensity: number;
  rarityRank: number;
  isPlasma: boolean;
  lengthScale: number;
}

export type WingBakeKind =
  | 'cloth'
  | 'royal_gold'
  | 'dragon'
  | 'cyber'
  | 'lotus'
  | 'thunder'
  | 'abyss'
  | 'angel';

export interface WingBakeParams {
  kind: WingBakeKind;
  primaryColor: number;
  secondaryColor: number;
  glowColor: number;
  glowIntensity: number;
  rarityRank: number;
}

export interface BakedWingRelic {
  leftBase: BakedRelicLayer;
  leftBloom: BakedRelicLayer;
  rightBase: BakedRelicLayer;
  rightBloom: BakedRelicLayer;
  isHalo: boolean;
  haloBase?: BakedRelicLayer;
  haloBloom?: BakedRelicLayer;
  glintPoints: readonly {
    side: 'left' | 'right' | 'halo';
    x: number;
    y: number;
    color: number;
    scale: number;
  }[];
}

export type OffhandBakeKind =
  | 'round_shield'
  | 'dragon_tower'
  | 'holo_shield'
  | 'spellbook'
  | 'sword_case'
  | 'dagger';

export interface OffhandBakeParams {
  kind: OffhandBakeKind;
  primaryColor: number;
  secondaryColor: number;
  glowColor: number;
  glowIntensity: number;
  rarityRank: number;
}

/* ============================================================================
 * Bounded LRU Texture Cache (Max 72 Entries, Zero GPU Leak)
 * ============================================================================ */

const MAX_CACHE_ENTRIES = 72;

type CachedRelicEntry =
  | { kind: 'pair'; value: BakedRelicPair }
  | { kind: 'wing'; value: BakedWingRelic };

const relicCache = new Map<string, CachedRelicEntry>();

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

function cacheGetPair(key: string): BakedRelicPair | null {
  const existing = relicCache.get(key);
  if (!existing || existing.kind !== 'pair') return null;
  // Promote to MRU tail in O(1)
  relicCache.delete(key);
  relicCache.set(key, existing);
  return existing.value;
}

function cacheGetWing(key: string): BakedWingRelic | null {
  const existing = relicCache.get(key);
  if (!existing || existing.kind !== 'wing') return null;
  // Promote to MRU tail in O(1)
  relicCache.delete(key);
  relicCache.set(key, existing);
  return existing.value;
}

function cacheSet(key: string, entry: CachedRelicEntry): void {
  const existing = relicCache.get(key);
  if (existing) {
    destroyEntry(existing);
    relicCache.delete(key);
  }
  relicCache.set(key, entry);
  while (relicCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = relicCache.keys().next().value;
    if (oldestKey === undefined) break;
    const evicted = relicCache.get(oldestKey);
    relicCache.delete(oldestKey);
    if (evicted) destroyEntry(evicted);
  }
}

/** Cleanly destroys every cached PixiJS Texture & GPU source in the W3 relic bakery. */
export function destroyJeweledRelicTextures(): void {
  for (const entry of relicCache.values()) {
    destroyEntry(entry);
  }
  relicCache.clear();
}

/* ============================================================================
 * Deterministic PRNG & Color Palette Helpers
 * ============================================================================ */

function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rgbOf(hex: number): [number, number, number] {
  return [(hex >> 16) & 0xff, (hex >> 8) & 0xff, hex & 0xff];
}

function rgba(hex: number, alpha: number): string {
  const [r, g, b] = rgbOf(hex);
  return `rgba(${r},${g},${b},${clamp(alpha, 0, 1).toFixed(4)})`;
}

function mixHex(a: number, b: number, t: number): number {
  const k = clamp(t, 0, 1);
  const [ar, ag, ab] = rgbOf(a);
  const [br, bg, bb] = rgbOf(b);
  const r = Math.round(ar + (br - ar) * k);
  const g = Math.round(ag + (bg - ag) * k);
  const bl = Math.round(ab + (bb - ab) * k);
  return (r << 16) | (g << 8) | bl;
}

function lighten(hex: number, t: number): number {
  return mixHex(hex, 0xffffff, t);
}

function darken(hex: number, t: number): number {
  return mixHex(hex, 0x050308, t);
}

// W3 Jeweled Filigree Studio Palette
const GOLD_INK = 0x261206;
const GOLD_DEEP = 0x7c4814;
const GOLD_ANTIQUE = 0xc98f2c;
const GOLD_BRIGHT = 0xf5cc62;
const GOLD_SPECULAR = 0xfff5cb;

const SILVER_INK = 0x0d1522;
const SILVER_DEEP = 0x475569;
const SILVER_MID = 0xa8b8cc;
const SILVER_SPEC = 0xf4f9ff;

const RUBY_DEEP = 0x5c0618;
const RUBY_MID = 0xd91438;
const RUBY_FIRE = 0xff5a36;
const RUBY_SPEC = 0xffd7cc;

const JADE_DEEP = 0x0a4f44;
const JADE_MID = 0x26b99a;
const JADE_LIGHT = 0x8ef2dc;
const JADE_SPEC = 0xe9fffb;

const SAPPHIRE_DEEP = 0x0f2e6e;
const SAPPHIRE_MID = 0x2299f8;
const SAPPHIRE_CYAN = 0x52f2ff;

const AMETHYST_DEEP = 0x3b0b6e;
const AMETHYST_ORCHID = 0xf08cff;

/* ============================================================================
 * High-DPI World-Space Canvas + Texture Builder
 * ============================================================================ */

interface WorldSurface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  anchorX: number;
  anchorY: number;
  worldWidth: number;
  worldHeight: number;
  dpr: number;
}

function createWorldSurface(
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  dpr: number,
): WorldSurface {
  const worldWidth = Math.max(2, maxX - minX);
  const worldHeight = Math.max(2, maxY - minY);
  const width = Math.max(2, Math.round(worldWidth * dpr));
  const height = Math.max(2, Math.round(worldHeight * dpr));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context for JeweledRelicTextures');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.scale(width / worldWidth, height / worldHeight);
  ctx.translate(-minX, -minY);
  return {
    canvas,
    ctx,
    width,
    height,
    anchorX: -minX / worldWidth,
    anchorY: -minY / worldHeight,
    worldWidth,
    worldHeight,
    dpr,
  };
}

function finalizeSurface(surface: WorldSurface): BakedRelicLayer {
  const source = new CanvasSource({
    resource: surface.canvas,
    scaleMode: 'linear',
    resolution: 1,
  });
  const texture = new Texture({ source });
  return {
    canvas: surface.canvas,
    texture,
    width: surface.width,
    height: surface.height,
    anchorX: surface.anchorX,
    anchorY: surface.anchorY,
    worldWidth: surface.worldWidth,
    worldHeight: surface.worldHeight,
  };
}

function createEmptyLayer(): BakedRelicLayer {
  const canvas = document.createElement('canvas');
  canvas.width = 2;
  canvas.height = 2;
  const source = new CanvasSource({
    resource: canvas,
    scaleMode: 'linear',
    resolution: 1,
  });
  return {
    canvas,
    texture: new Texture({ source }),
    width: 2,
    height: 2,
    anchorX: 0.5,
    anchorY: 0.5,
    worldWidth: 1,
    worldHeight: 1,
  };
}

/* ============================================================================
 * W3 Craftsmanship Art Primitives (Filigree, Gems, Stained Glass, Bloom)
 * ============================================================================ */

interface GemPalette {
  deep: number;
  mid: number;
  bright: number;
  spec: number;
}

function makeGemPalette(base: number): GemPalette {
  return {
    deep: darken(base, 0.56),
    mid: base,
    bright: lighten(base, 0.42),
    spec: lighten(base, 0.84),
  };
}

function tracePoly(ctx: CanvasRenderingContext2D, pts: readonly number[]): void {
  if (pts.length < 4) return;
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) {
    ctx.lineTo(pts[i], pts[i + 1]);
  }
  ctx.closePath();
}

/**
 * Renders a 3D raised antique-gold (or silver-platinum) baroque filigree path
 * with cast ambient shadow, dark outline, metallic core, and champagne specular ridge.
 */
function strokeFiligree(
  ctx: CanvasRenderingContext2D,
  traceFn: () => void,
  width: number,
  metal: 'gold' | 'silver' | 'darkgold' = 'gold',
): void {
  const ink = metal === 'silver' ? SILVER_INK : GOLD_INK;
  const deep = metal === 'silver' ? SILVER_DEEP : metal === 'darkgold' ? 0x62350c : GOLD_DEEP;
  const mid = metal === 'silver' ? SILVER_MID : metal === 'darkgold' ? 0xb77d20 : GOLD_ANTIQUE;
  const hi = metal === 'silver' ? SILVER_SPEC : GOLD_SPECULAR;
  const bright = metal === 'silver' ? 0xdbeafe : GOLD_BRIGHT;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. Soft cast shadow so scrollwork physically floats above crystal/metal
  ctx.save();
  ctx.translate(0.55, 0.85);
  traceFn();
  ctx.strokeStyle = 'rgba(12, 4, 2, 0.62)';
  ctx.lineWidth = width + 0.75;
  ctx.stroke();
  ctx.restore();

  // 2. Crisp dark forged ink border
  traceFn();
  ctx.strokeStyle = rgba(ink, 0.94);
  ctx.lineWidth = width + 0.95;
  ctx.stroke();

  // 3. Deep burnished gold body
  traceFn();
  ctx.strokeStyle = rgba(deep, 0.96);
  ctx.lineWidth = width;
  ctx.stroke();

  // 4. Warm antique-gold raised crest
  traceFn();
  ctx.strokeStyle = rgba(mid, 0.98);
  ctx.lineWidth = Math.max(0.55, width * 0.68);
  ctx.stroke();

  // 5. Offset champagne-ivory top-left bevel specular
  ctx.save();
  ctx.translate(-0.22, -0.28);
  traceFn();
  ctx.strokeStyle = rgba(bright, 0.88);
  ctx.lineWidth = Math.max(0.4, width * 0.38);
  ctx.stroke();
  traceFn();
  ctx.strokeStyle = rgba(hi, 0.72);
  ctx.lineWidth = Math.max(0.26, width * 0.18);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/**
 * Renders a multifaceted cut gemstone or translucent cabochon cradled in a
 * sculpted antique-gold bezel with claw prongs and internal refractive fire.
 */
function drawFacetedGem(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  shape: 'diamond' | 'heart' | 'lozenge' | 'octagon' | 'cabochon',
  pal: GemPalette,
  angle = 0,
  metal: 'gold' | 'silver' = 'gold',
): void {
  const traceShape = (sx: number, sy: number) => {
    ctx.beginPath();
    if (shape === 'cabochon') {
      ctx.ellipse(0, 0, sx, sy, 0, 0, TWO_PI);
    } else if (shape === 'diamond' || shape === 'lozenge') {
      ctx.moveTo(sx, 0);
      ctx.lineTo(0, sy);
      ctx.lineTo(-sx, 0);
      ctx.lineTo(0, -sy);
      ctx.closePath();
    } else if (shape === 'octagon') {
      const kx = sx * 0.52;
      const ky = sy * 0.52;
      ctx.moveTo(sx, -ky);
      ctx.lineTo(sx, ky);
      ctx.lineTo(kx, sy);
      ctx.lineTo(-kx, sy);
      ctx.lineTo(-sx, ky);
      ctx.lineTo(-sx, -ky);
      ctx.lineTo(-kx, -sy);
      ctx.lineTo(kx, -sy);
      ctx.closePath();
    } else {
      // Heart / royal shield-heart pointing toward +X (blade direction)
      ctx.moveTo(sx * 1.12, 0);
      ctx.bezierCurveTo(sx * 0.45, -sy * 1.05, -sx * 0.85, -sy * 1.15, -sx * 0.92, -sy * 0.25);
      ctx.bezierCurveTo(-sx * 0.96, -sy * 0.02, -sx * 0.55, 0, -sx * 0.35, 0);
      ctx.bezierCurveTo(-sx * 0.55, 0, -sx * 0.96, sy * 0.02, -sx * 0.92, sy * 0.25);
      ctx.bezierCurveTo(-sx * 0.85, sy * 1.15, sx * 0.45, sy * 1.05, sx * 1.12, 0);
      ctx.closePath();
    }
  };

  ctx.save();
  ctx.translate(x, y);
  if (angle !== 0) ctx.rotate(angle);

  // 1. Sculpted gold bezel drop shadow + rim
  ctx.save();
  ctx.translate(0.45, 0.7);
  traceShape(rx + 1.15, ry + 1.15);
  ctx.fillStyle = 'rgba(10, 4, 2, 0.65)';
  ctx.fill();
  ctx.restore();

  traceShape(rx + 1.05, ry + 1.05);
  const bezelGrad = ctx.createLinearGradient(-rx, -ry, rx, ry);
  if (metal === 'silver') {
    bezelGrad.addColorStop(0, rgba(SILVER_SPEC, 1));
    bezelGrad.addColorStop(0.45, rgba(SILVER_MID, 1));
    bezelGrad.addColorStop(1, rgba(SILVER_DEEP, 1));
  } else {
    bezelGrad.addColorStop(0, rgba(GOLD_SPECULAR, 1));
    bezelGrad.addColorStop(0.42, rgba(GOLD_BRIGHT, 1));
    bezelGrad.addColorStop(0.75, rgba(GOLD_ANTIQUE, 1));
    bezelGrad.addColorStop(1, rgba(GOLD_DEEP, 1));
  }
  ctx.fillStyle = bezelGrad;
  ctx.fill();
  ctx.strokeStyle = rgba(metal === 'silver' ? SILVER_INK : GOLD_INK, 0.9);
  ctx.lineWidth = 0.65;
  ctx.stroke();

  // 2. Gem interior clipped with multi-faceted crystal refraction
  ctx.save();
  traceShape(rx, ry);
  ctx.clip();

  const bodyGrad = ctx.createRadialGradient(
    -rx * 0.28,
    -ry * 0.28,
    0.1,
    rx * 0.12,
    ry * 0.14,
    Math.max(rx, ry) * 1.35,
  );
  bodyGrad.addColorStop(0, rgba(pal.bright, 1));
  bodyGrad.addColorStop(0.45, rgba(pal.mid, 1));
  bodyGrad.addColorStop(0.85, rgba(pal.deep, 1));
  bodyGrad.addColorStop(1, rgba(darken(pal.deep, 0.45), 1));
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(-rx * 1.4, -ry * 1.4, rx * 2.8, ry * 2.8);

  if (shape === 'cabochon') {
    // Translucent internal backlit jade/pearl glow crescent at bottom-right
    const caustic = ctx.createRadialGradient(rx * 0.28, ry * 0.34, 0, rx * 0.28, ry * 0.34, Math.max(rx, ry) * 0.85);
    caustic.addColorStop(0, rgba(pal.spec, 0.82));
    caustic.addColorStop(0.45, rgba(pal.bright, 0.45));
    caustic.addColorStop(1, rgba(pal.mid, 0));
    ctx.fillStyle = caustic;
    ctx.fillRect(-rx, -ry, rx * 2, ry * 2);

    // Glossy dome specular arc top-left
    ctx.beginPath();
    ctx.ellipse(-rx * 0.26, -ry * 0.28, rx * 0.44, ry * 0.24, -0.55, 0, TWO_PI);
    ctx.fillStyle = rgba(0xffffff, 0.78);
    ctx.fill();
  } else {
    // Multifaceted cut-crystal crown & pavilion triangles!
    const tx = rx * 0.46;
    const ty = ry * 0.46;
    const facets: ReadonlyArray<{ pts: readonly number[]; col: string }> = [
      { pts: [-rx, 0, 0, -ry, -tx, -ty], col: rgba(pal.spec, 0.52) },
      { pts: [0, -ry, rx, 0, tx, -ty], col: rgba(pal.bright, 0.44) },
      { pts: [rx, 0, 0, ry, tx, ty], col: rgba(pal.deep, 0.62) },
      { pts: [0, ry, -rx, 0, -tx, ty], col: rgba(darken(pal.deep, 0.3), 0.52) },
      // Luminous lower-right internal fire caustic
      { pts: [0, 0, rx * 0.78, 0, 0, ry * 0.78], col: rgba(pal.bright, 0.56) },
      // Flat gleaming table facet in center
      { pts: [tx, 0, 0, ty, -tx, 0, 0, -ty], col: rgba(pal.mid, 0.55) },
    ];
    for (const f of facets) {
      tracePoly(ctx, f.pts);
      ctx.fillStyle = f.col;
      ctx.fill();
    }
    // Crisp bright facet ridge hairlines
    ctx.strokeStyle = rgba(pal.spec, 0.52);
    ctx.lineWidth = 0.42;
    tracePoly(ctx, [tx, 0, 0, ty, -tx, 0, 0, -ty]);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-rx, 0);
    ctx.lineTo(-tx, 0);
    ctx.moveTo(rx, 0);
    ctx.lineTo(tx, 0);
    ctx.moveTo(0, -ry);
    ctx.lineTo(0, -ty);
    ctx.moveTo(0, ry);
    ctx.lineTo(0, ty);
    ctx.stroke();

    // Crisp upper-left diamond reflection glint
    ctx.beginPath();
    ctx.ellipse(-rx * 0.24, -ry * 0.24, Math.max(0.5, rx * 0.24), Math.max(0.4, ry * 0.16), -0.45, 0, TWO_PI);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fill();
  }

  ctx.restore();

  // 3. Sculpted golden bezel claw prongs biting the stone
  const clawCol = metal === 'silver' ? SILVER_SPEC : GOLD_SPECULAR;
  const clawRim = metal === 'silver' ? SILVER_DEEP : GOLD_DEEP;
  const clawAngles = shape === 'cabochon' ? [0.7, 2.4, 3.9, 5.5] : [0.78, 2.35, 3.92, 5.5];
  for (const a of clawAngles) {
    const cx = Math.cos(a) * rx * 0.92;
    const cy = Math.sin(a) * ry * 0.92;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(0.55, Math.min(rx, ry) * 0.2), 0, TWO_PI);
    ctx.fillStyle = rgba(clawCol, 0.95);
    ctx.fill();
    ctx.strokeStyle = rgba(clawRim, 0.9);
    ctx.lineWidth = 0.35;
    ctx.stroke();
  }

  // 4. Tiny pinpoint white jewel glint
  ctx.beginPath();
  ctx.arc(-rx * 0.28, -ry * 0.28, Math.max(0.45, Math.min(rx, ry) * 0.16), 0, TWO_PI);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  ctx.restore();
}

/**
 * Draws a crisp 4-point pinpoint star sparkle (used on bloom & specular crests).
 */
function drawTinyStarGlint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: number,
  alpha = 0.95,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.1);
  halo.addColorStop(0, rgba(0xffffff, alpha));
  halo.addColorStop(0.32, rgba(color, alpha * 0.65));
  halo.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.1, 0, TWO_PI);
  ctx.fill();

  ctx.fillStyle = rgba(0xffffff, alpha);
  const w = r * 0.18;
  tracePoly(ctx, [0, -r, w, -w, r, 0, w, w, 0, r, -w, w, -r, 0, -w, -w]);
  ctx.fill();
  ctx.restore();
}

/**
 * Renders a 4-layer feathered volumetric optical bloom onto the additive bloom canvas.
 * Note: Canvas2D `shadowBlur` operates in backing-store pixels (unaffected by ctx.scale),
 * so we scale blur radii by the surface's active transform scale for consistent, silky
 * atmospheric halation & glowing edge luminescence (NEVER flat neon!).
 */
function getCtxScale(ctx: CanvasRenderingContext2D): number {
  const m = ctx.getTransform();
  return Math.max(1, Math.hypot(m.a, m.b));
}

function paintVolumetricStrokeBloom(
  ctx: CanvasRenderingContext2D,
  traceFn: () => void,
  outerColor: number,
  midColor: number,
  coreColor: number,
  strength: number,
  baseWidth = 2.0,
): void {
  const s = clamp(strength, 0.08, 1.15);
  const dpr = getCtxScale(ctx);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const passes: ReadonlyArray<{ blurWorld: number; lw: number; col: number; alpha: number }> = [
    { blurWorld: 7.2 * Math.min(1.15, s), lw: baseWidth * 2.35, col: outerColor, alpha: 0.13 * s },
    { blurWorld: 3.8 * Math.min(1.1, s), lw: baseWidth * 1.45, col: outerColor, alpha: 0.2 * s },
    { blurWorld: 1.8, lw: baseWidth * 0.85, col: midColor, alpha: 0.3 * s },
    { blurWorld: 0.65, lw: Math.max(0.45, baseWidth * 0.32), col: coreColor, alpha: 0.44 * s },
  ];

  for (const p of passes) {
    ctx.shadowColor = rgba(p.col, clamp(p.alpha * 1.25, 0, 0.88));
    ctx.shadowBlur = p.blurWorld * dpr;
    ctx.strokeStyle = rgba(p.col, clamp(p.alpha, 0, 0.72));
    ctx.lineWidth = p.lw;
    traceFn();
    ctx.stroke();
  }
  ctx.restore();
}

function paintVolumetricFillBloom(
  ctx: CanvasRenderingContext2D,
  traceFn: () => void,
  outerColor: number,
  midColor: number,
  strength: number,
): void {
  const s = clamp(strength, 0.08, 1.05);
  const dpr = getCtxScale(ctx);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const passes: ReadonlyArray<{ blurWorld: number; col: number; alpha: number }> = [
    { blurWorld: 7.8, col: outerColor, alpha: 0.08 * s },
    { blurWorld: 4.0, col: outerColor, alpha: 0.11 * s },
    { blurWorld: 1.8, col: midColor, alpha: 0.13 * s },
  ];

  for (const p of passes) {
    ctx.shadowColor = rgba(p.col, clamp(p.alpha * 1.25, 0, 0.75));
    ctx.shadowBlur = p.blurWorld * dpr;
    ctx.fillStyle = rgba(p.col, clamp(p.alpha, 0, 0.45));
    traceFn();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Gently hollows out additive bloom over dark filigree, leaded stained-glass, or
 * obsidian core interiors so luminescence concentrates at edges, tips & outer haze
 * without ever washing out W3 metalwork or faceted jewel contrast.
 */
function carveBloomInterior(
  ctx: CanvasRenderingContext2D,
  traceFn: () => void,
  cutAlpha = 0.72,
): void {
  const dpr = getCtxScale(ctx);
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.shadowColor = `rgba(0,0,0,${clamp(cutAlpha, 0, 0.95).toFixed(3)})`;
  ctx.shadowBlur = 1.6 * dpr;
  ctx.fillStyle = `rgba(0,0,0,${clamp(cutAlpha, 0, 0.95).toFixed(3)})`;
  traceFn();
  ctx.fill();
  ctx.restore();
}

/**
 * Draws silky gossamer mist wisps (ember/astral/celadon ribbons) onto the bloom layer.
 */
function drawGossamerWisp(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  cx1: number,
  cy1: number,
  cx2: number,
  cy2: number,
  x1: number,
  y1: number,
  color: number,
  coreColor: number,
  width: number,
  alpha: number,
): void {
  const dpr = getCtxScale(ctx);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  const grad = ctx.createLinearGradient(x0, y0, x1, y1);
  grad.addColorStop(0, rgba(color, 0));
  grad.addColorStop(0.28, rgba(color, alpha * 0.72));
  grad.addColorStop(0.65, rgba(coreColor, alpha));
  grad.addColorStop(1, rgba(color, 0));

  ctx.shadowColor = rgba(color, alpha * 0.9);
  ctx.shadowBlur = 3.2 * dpr;
  ctx.strokeStyle = grad;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.bezierCurveTo(cx1, cy1, cx2, cy2, x1, y1);
  ctx.stroke();

  ctx.shadowBlur = 1.0 * dpr;
  ctx.strokeStyle = rgba(coreColor, alpha * 0.55);
  ctx.lineWidth = Math.max(0.45, width * 0.35);
  ctx.stroke();
  ctx.restore();
}

/**
 * Paints brushed metallic / crystal bevel planes & deterministic micro-facets inside a blade clip.
 */
function paintBladeCrystallineInterior(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  halfW: number,
  topColor: number,
  coreColor: number,
  bottomColor: number,
  edgeSpecColor: number,
  seed: number,
  facetCount = 14,
): void {
  const rng = createRng(seed);
  // Base translucent longitudinal + vertical gradient
  const vert = ctx.createLinearGradient(0, -halfW, 0, halfW);
  vert.addColorStop(0, rgba(edgeSpecColor, 0.96));
  vert.addColorStop(0.2, rgba(topColor, 0.95));
  vert.addColorStop(0.5, rgba(coreColor, 0.96));
  vert.addColorStop(0.82, rgba(bottomColor, 0.96));
  vert.addColorStop(1, rgba(lighten(bottomColor, 0.28), 0.94));
  ctx.fillStyle = vert;
  ctx.fillRect(x0 - 2, -halfW - 2, x1 - x0 + 6, halfW * 2 + 4);

  // Subtle translucent diagonal crystal refraction planes
  const span = x1 - x0;
  for (let i = 0; i < facetCount; i++) {
    const fx = x0 + (i / facetCount) * span + (rng() - 0.5) * 4;
    const fw = 4 + rng() * 9;
    const isUpper = i % 2 === 0;
    const fy0 = isUpper ? -halfW * (0.1 + rng() * 0.85) : halfW * (0.05 + rng() * 0.65);
    const fy1 = isUpper ? halfW * (0.05 + rng() * 0.35) : halfW * (0.75 + rng() * 0.35);
    tracePoly(ctx, [
      fx,
      fy0,
      fx + fw,
      fy0 + (isUpper ? 1.8 : -1.8),
      fx + fw * 0.55,
      fy1,
      fx - fw * 0.25,
      fy1 * 0.65,
    ]);
    const bright = rng() > 0.42;
    ctx.fillStyle = bright
      ? rgba(edgeSpecColor, 0.14 + rng() * 0.2)
      : rgba(darken(bottomColor, 0.45), 0.18 + rng() * 0.16);
    ctx.fill();
  }

  // Fine directional metallic/crystal grain hairlines
  ctx.strokeStyle = rgba(edgeSpecColor, 0.18);
  ctx.lineWidth = 0.35;
  for (let i = 0; i < 6; i++) {
    const gy = -halfW * 0.72 + (i / 5) * halfW * 1.44;
    ctx.beginPath();
    ctx.moveTo(x0 + 2, gy);
    ctx.lineTo(x1 - 3, gy * 0.35);
    ctx.stroke();
  }
}

/* ============================================================================
 * WEAPON PAINTERS (All 7 Archetypes + Signature W3 Masterpieces)
 * ============================================================================ */

function computeBladeStretch(lengthScale: number): number {
  const ls = clamp(lengthScale, 0.85, 1.65);
  return 0.78 + 0.34 * ls;
}

/**
 * 1. 真龙烈焰巨刃 (`greatsword` + `dragon`):
 * Obsidian & translucent fiery-amber crystal broadsword wrapped in openwork
 * antique-gold baroque dragon filigree, pigeon-blood ruby heart gem, internal
 * refracting ruby/amber facets, crisp white-gold bevel highlights & ember mist!
 */
function paintDragonGreatsword(params: WeaponBakeParams): BakedRelicPair {
  const stretch = computeBladeStretch(params.lengthScale);
  const tipX = 58 * stretch;
  const glowStr = Math.max(0.75, params.glowIntensity);
  const dpr = 3.2;

  const baseSurf = createWorldSurface(-28, tipX + 22, -28, 28, dpr);
  const bloomSurf = createWorldSurface(-28, tipX + 22, -28, 28, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;

  const traceBlade = () => {
    ctx.beginPath();
    ctx.moveTo(10.5, -7.8);
    // Baroque notched ricasso shoulders near crossguard (matching concept art!)
    ctx.lineTo(15.5, -9.8);
    ctx.quadraticCurveTo(18.5, -8.2, 20.5, -10.4);
    // Broad sweeping blade edges tapering cleanly to incandescent spear tip
    ctx.lineTo(tipX * 0.74, -8.6);
    ctx.quadraticCurveTo(tipX * 0.91, -5.8, tipX, 0);
    ctx.quadraticCurveTo(tipX * 0.91, 5.8, tipX * 0.74, 8.6);
    ctx.lineTo(20.5, 10.4);
    ctx.quadraticCurveTo(18.5, 8.2, 15.5, 9.8);
    ctx.lineTo(10.5, 7.8);
    ctx.closePath();
  };

  // --- A. Blade obsidian + translucent fiery ruby/amber crystal core ---
  ctx.save();
  traceBlade();
  ctx.fillStyle = '#1d0b09';
  ctx.fill();
  ctx.clip();

  // Longitudinal glowing obsidian-garnet-to-molten-amber translucent crystal gradient
  const bladeGrad = ctx.createLinearGradient(11, 0, tipX, 0);
  bladeGrad.addColorStop(0.0, '#1e0508');
  bladeGrad.addColorStop(0.28, '#580b12');
  bladeGrad.addColorStop(0.58, '#a61c16');
  bladeGrad.addColorStop(0.79, '#e05315');
  bladeGrad.addColorStop(0.92, '#f5a623');
  bladeGrad.addColorStop(1.0, '#fff2bc');
  ctx.fillStyle = bladeGrad;
  ctx.fillRect(10, -12, tipX, 24);

  // Upper & lower metallic burnished bevel planes (like bottom-right inset!)
  const upperBevel = ctx.createLinearGradient(0, -10.5, 0, -4.4);
  upperBevel.addColorStop(0, 'rgba(255, 244, 214, 0.96)');
  upperBevel.addColorStop(0.32, 'rgba(248, 198, 134, 0.85)');
  upperBevel.addColorStop(0.7, 'rgba(130, 56, 38, 0.55)');
  upperBevel.addColorStop(1, 'rgba(42, 12, 10, 0.0)');
  ctx.fillStyle = upperBevel;
  ctx.fillRect(10, -11, tipX, 7.2);

  const lowerBevel = ctx.createLinearGradient(0, 10.5, 0, 4.4);
  lowerBevel.addColorStop(0, 'rgba(255, 224, 156, 0.88)');
  lowerBevel.addColorStop(0.32, 'rgba(186, 88, 42, 0.72)');
  lowerBevel.addColorStop(0.78, 'rgba(42, 12, 10, 0.35)');
  lowerBevel.addColorStop(1, 'rgba(30, 8, 8, 0.0)');
  ctx.fillStyle = lowerBevel;
  ctx.fillRect(10, 3.8, tipX, 7.2);

  // Internal translucent ruby & fiery-amber crystalline facets + glowing magma fractures
  const rng = createRng(hashString(`dragon_gs_${params.modelId}`));
  for (let i = 0; i < 20; i++) {
    const fx = 16 + (i / 20) * (tipX - 20);
    const fy = (rng() - 0.5) * 11;
    const fw = 3.5 + rng() * 7.5;
    const fh = 2.2 + rng() * 4.2;
    tracePoly(ctx, [fx, fy - fh * 0.6, fx + fw, fy, fx + fw * 0.35, fy + fh, fx - fw * 0.3, fy + fh * 0.2]);
    const hot = fx > tipX * 0.58;
    ctx.fillStyle = hot
      ? rgba(rng() > 0.4 ? 0xffe07d : 0xff7b24, 0.28 + rng() * 0.25)
      : rgba(rng() > 0.5 ? 0xf43f5e : 0x2a0709, 0.25 + rng() * 0.22);
    ctx.fill();
  }

  // Incandescent solar-amber fiery vein glowing down the distal blade tip
  const tipFire = ctx.createRadialGradient(tipX * 0.86, 0, 0.5, tipX * 0.84, 0, tipX * 0.28);
  tipFire.addColorStop(0, 'rgba(255, 246, 206, 0.78)');
  tipFire.addColorStop(0.38, 'rgba(255, 152, 38, 0.48)');
  tipFire.addColorStop(0.75, 'rgba(218, 44, 18, 0.16)');
  tipFire.addColorStop(1, 'rgba(180, 20, 10, 0)');
  ctx.fillStyle = tipFire;
  ctx.fillRect(tipX * 0.48, -12, tipX * 0.56, 24);

  // Razor-sharp inner bevel ridge lines
  ctx.strokeStyle = 'rgba(255, 244, 210, 0.82)';
  ctx.lineWidth = 0.72;
  ctx.beginPath();
  ctx.moveTo(15.5, -7.2);
  ctx.lineTo(tipX * 0.75, -6.2);
  ctx.lineTo(tipX - 1.2, 0);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 204, 120, 0.56)';
  ctx.lineWidth = 0.62;
  ctx.beginPath();
  ctx.moveTo(15.5, 7.2);
  ctx.lineTo(tipX * 0.75, 6.2);
  ctx.lineTo(tipX - 1.2, 0);
  ctx.stroke();
  ctx.restore();

  // Crisp forged dark outer bevel outline + glowing top edge catchlight
  traceBlade();
  ctx.strokeStyle = rgba(GOLD_INK, 0.92);
  ctx.lineWidth = 1.45;
  ctx.stroke();

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 246, 216, 0.92)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(20.5, -9.9);
  ctx.lineTo(tipX * 0.74, -8.2);
  ctx.quadraticCurveTo(tipX * 0.91, -5.5, tipX - 0.5, 0);
  ctx.stroke();
  ctx.restore();

  // --- B. Openwork Baroque Antique-Gold Spine Filigree + Graduated Rubies ---
  const filEnd = tipX * 0.62;
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      // Symmetrical baroque scrollwork vines hugging the fuller
      for (const s of [-1, 1] as const) {
        ctx.moveTo(11, s * 3.8);
        ctx.bezierCurveTo(18, s * 7.8, 25, s * 2.2, 30, s * 5.6);
        ctx.bezierCurveTo(35, s * 8.2, 41, s * 1.4, filEnd, 0);
        // Inner counter-curling leaf tendrils
        ctx.moveTo(16, s * 2.5);
        ctx.bezierCurveTo(20, s * 6.5, 23, s * 6.8, 22, s * 3.8);
        ctx.moveTo(28, s * 2.2);
        ctx.bezierCurveTo(33, s * 5.8, 36, s * 5.2, 34, s * 2.6);
      }
      // Central golden fleur-de-lis lance rib
      ctx.moveTo(11, 0);
      ctx.lineTo(filEnd + 4.5, 0);
    },
    1.55,
    'gold',
  );

  const rubyPal: GemPalette = {
    deep: RUBY_DEEP,
    mid: RUBY_MID,
    bright: RUBY_FIRE,
    spec: RUBY_SPEC,
  };
  drawFacetedGem(ctx, 21.5, 0, 3.3, 2.0, 'lozenge', rubyPal);
  drawFacetedGem(ctx, 34.5, 0, 2.6, 1.6, 'lozenge', rubyPal);
  drawFacetedGem(ctx, filEnd - 1.5, 0, 1.8, 1.15, 'diamond', rubyPal);

  // --- C. Grip & Ornate Golden Pommel Finial ---
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-14.5, -2.5, 16, 5.0, 1.8);
  const gripGrad = ctx.createLinearGradient(0, -2.6, 0, 2.6);
  gripGrad.addColorStop(0, '#443536');
  gripGrad.addColorStop(0.45, '#1d1416');
  gripGrad.addColorStop(1, '#0e080a');
  ctx.fillStyle = gripGrad;
  ctx.fill();
  ctx.strokeStyle = rgba(GOLD_INK, 0.95);
  ctx.lineWidth = 1.05;
  ctx.stroke();

  // Diagonal antique-gold spiral wire wrapping on leather grip
  ctx.strokeStyle = rgba(GOLD_BRIGHT, 0.78);
  ctx.lineWidth = 0.72;
  for (let gx = -12; gx <= -2; gx += 3.2) {
    ctx.beginPath();
    ctx.moveTo(gx, -2.2);
    ctx.lineTo(gx + 2.0, 2.2);
    ctx.stroke();
  }
  drawFacetedGem(ctx, -6.8, 0, 1.9, 1.35, 'diamond', rubyPal);
  ctx.restore();

  // Ornate tulip/spear golden pommel finial
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(-14, -3.5);
      ctx.quadraticCurveTo(-18.5, -5.2, -22.5, 0);
      ctx.quadraticCurveTo(-18.5, 5.2, -14, 3.5);
      ctx.closePath();
    },
    1.6,
    'gold',
  );
  drawFacetedGem(ctx, -17.8, 0, 2.2, 1.6, 'diamond', rubyPal);

  // --- D. Majestic Baroque Dragon-Wing Crossguard + Heart-Ruby ---
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      for (const s of [-1, 1] as const) {
        // Outer sweeping curling baroque wing-guard horn
        ctx.moveTo(0.5, s * 3.4);
        ctx.bezierCurveTo(1.5, s * 11.5, 6.5, s * 16.5, 12.2, s * 14.5);
        ctx.bezierCurveTo(15.2, s * 13.4, 14.2, s * 9.5, 10.6, s * 10.2);
        ctx.bezierCurveTo(8.5, s * 8.2, 11.5, s * 5.8, 13.5, s * 4.5);
        // Back-curling dragon-crest ear
        ctx.moveTo(2.0, s * 7.5);
        ctx.bezierCurveTo(-1.8, s * 12.2, -4.2, s * 11.2, -2.5, s * 8.2);
      }
      // Solid sculpted central heraldic shield collar
      ctx.moveTo(0, -5.5);
      ctx.lineTo(9.5, -6.2);
      ctx.lineTo(13.2, 0);
      ctx.lineTo(9.5, 6.2);
      ctx.lineTo(0, 5.5);
      ctx.closePath();
    },
    1.9,
    'gold',
  );

  // Prominent pigeon-blood ruby HEART gemstone in golden claws at crossguard center!
  drawFacetedGem(ctx, 5.8, 0, 4.4, 3.9, 'heart', rubyPal);

  // Subtle integrated optical tip glow on base canvas
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const tipGlow = ctx.createRadialGradient(tipX - 4, 0, 0.4, tipX - 4, 0, 12);
  tipGlow.addColorStop(0, 'rgba(255, 242, 196, 0.42)');
  tipGlow.addColorStop(0.45, 'rgba(255, 130, 32, 0.16)');
  tipGlow.addColorStop(1, 'rgba(255, 80, 20, 0)');
  ctx.fillStyle = tipGlow;
  ctx.fillRect(tipX - 18, -14, 28, 28);
  ctx.restore();

  // --- E. Dedicated Soft Edge-Focused Volumetric Optical Bloom Canvas ---
  const traceBloomBlade = () => {
    bctx.beginPath();
    bctx.moveTo(13, -8.2);
    bctx.lineTo(tipX * 0.74, -8.4);
    bctx.quadraticCurveTo(tipX * 0.92, -5.5, tipX, 0);
    bctx.quadraticCurveTo(tipX * 0.92, 5.5, tipX * 0.74, 8.4);
    bctx.lineTo(13, 8.2);
    bctx.closePath();
  };
  paintVolumetricFillBloom(bctx, traceBloomBlade, 0xe84214, 0xf59e0b, glowStr * 0.32);
  // Protect proximal dark obsidian-ruby core & baroque gold spine filigree from bloom wash-out!
  carveBloomInterior(
    bctx,
    () => {
      bctx.beginPath();
      bctx.moveTo(10, -5.8);
      bctx.lineTo(tipX * 0.66, -5.0);
      bctx.lineTo(tipX * 0.76, 0);
      bctx.lineTo(tipX * 0.66, 5.0);
      bctx.lineTo(10, 5.8);
      bctx.closePath();
    },
    0.8,
  );
  paintVolumetricStrokeBloom(
    bctx,
    () => {
      bctx.beginPath();
      bctx.moveTo(18, -9.2);
      bctx.lineTo(tipX * 0.74, -8.4);
      bctx.quadraticCurveTo(tipX * 0.92, -5.6, tipX, 0);
      bctx.quadraticCurveTo(tipX * 0.92, 5.6, tipX * 0.74, 8.4);
      bctx.lineTo(18, 9.2);
    },
    0xf95216,
    0xf59e0b,
    0xffe9a6,
    glowStr * 0.64,
    1.45,
  );

  // Silky warm gossamer ember mist curling gracefully along the blade edge & tip
  drawGossamerWisp(
    bctx,
    tipX * 0.42,
    -9.5,
    tipX * 0.62,
    -16.5,
    tipX * 0.84,
    -11.5,
    tipX + 9,
    -3.5,
    0xff6b1a,
    0xffe69c,
    2.4,
    0.52,
  );
  drawGossamerWisp(
    bctx,
    tipX * 0.36,
    9.5,
    tipX * 0.58,
    15.8,
    tipX * 0.82,
    11.0,
    tipX + 7,
    4.0,
    0xef4444,
    0xfde047,
    2.1,
    0.46,
  );

  // Soft ruby heart-gem aura & pinpoint star glints
  drawTinyStarGlint(bctx, 5.8, 0, 4.6, 0xff5a36, 0.65);
  drawTinyStarGlint(bctx, tipX * 0.72, -7.2, 5.6, 0xffe8a3, 0.78);
  drawTinyStarGlint(bctx, tipX - 1.5, 0, 6.8, 0xffd166, 0.86);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [
      { x: 5.8, y: 0, color: 0xff6b52, scale: 0.95 },
      { x: 21.5, y: 0, color: 0xfef08a, scale: 0.65 },
      { x: tipX * 0.72, y: -7.2, color: 0xfff8dc, scale: 0.85 },
      { x: tipX - 1.5, y: 0, color: 0xffd166, scale: 1.1 },
    ],
  };
}

/**
 * 2. 星穹双头等离子光剑 (`doublesaber`):
 * Gilded baroque filigree & blackened-platinum twin-emitter hilt cradling luminous
 * cyan star-sapphire (+X) & royal amethyst (-X) prism gems, projecting translucent
 * faceted crystal-plasma twin blades with gossamer prismatic bloom & star-dust!
 */
function paintCrystalDoublesaber(params: WeaponBakeParams): BakedRelicPair {
  const stretch = computeBladeStretch(params.lengthScale);
  const bladeEnd = 52 * stretch;
  const hiltHalf = 14.5;
  const glowStr = Math.max(0.85, params.glowIntensity);
  const dpr = 3.0;

  const baseSurf = createWorldSurface(-(bladeEnd + 16), bladeEnd + 16, -22, 22, dpr);
  const bloomSurf = createWorldSurface(-(bladeEnd + 16), bladeEnd + 16, -22, 22, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;

  const isAstral = `${params.modelId} ${params.motif}`.toLowerCase().includes('astral');
  const fwdMain = isAstral ? 0x00f5ff : params.primaryColor;
  const fwdAccent = isAstral ? 0x9b6bff : lighten(params.glowColor, 0.25);
  const rearMain =
    params.secondaryColor !== params.primaryColor
      ? params.secondaryColor
      : isAstral
        ? 0xd946ef
        : params.glowColor;
  const rearAccent = isAstral ? 0x38bdf8 : lighten(rearMain, 0.35);

  const paintCrystalBlade = (dir: -1 | 1, mainCol: number, accentCol: number, seedOffset: number) => {
    const startX = dir * (hiltHalf + 0.5);
    const shoulderX = dir * (hiltHalf + 5.2);
    const tipX = dir * bladeEnd;
    const midX = dir * (hiltHalf + (bladeEnd - hiltHalf) * 0.76);

    const traceBlade = (c: CanvasRenderingContext2D) => {
      c.beginPath();
      c.moveTo(startX, -2.5);
      c.lineTo(shoulderX, -5.0);
      c.lineTo(midX, -3.7);
      c.lineTo(tipX, 0);
      c.lineTo(midX, 3.7);
      c.lineTo(shoulderX, 5.0);
      c.lineTo(startX, 2.5);
      c.closePath();
    };

    // Base faceted translucent crystal-plasma blade
    ctx.save();
    traceBlade(ctx);
    ctx.clip();

    // Iridescent jewel-saturated prismatic gradient along length & across crystal facets
    const lg = ctx.createLinearGradient(startX, -5.2, tipX, 5.2);
    lg.addColorStop(0.0, rgba(lighten(mainCol, 0.25), 0.95));
    lg.addColorStop(0.28, rgba(mainCol, 0.94));
    lg.addColorStop(0.62, rgba(mixHex(mainCol, accentCol, 0.62), 0.95));
    lg.addColorStop(0.88, rgba(darken(accentCol, 0.14), 0.95));
    lg.addColorStop(1.0, rgba(lighten(accentCol, 0.48), 0.98));
    ctx.fillStyle = lg;
    ctx.fillRect(Math.min(startX, tipX) - 2, -7, Math.abs(tipX - startX) + 4, 14);

    // Split upper/lower crystalline bevel facets (rich sapphire/amethyst shadow contrast!)
    tracePoly(ctx, [startX, 0, shoulderX, -5.0, midX, -3.7, tipX, 0]);
    ctx.fillStyle = rgba(lighten(mainCol, 0.62), 0.32);
    ctx.fill();

    tracePoly(ctx, [startX, 0, shoulderX, 5.0, midX, 3.7, tipX, 0]);
    ctx.fillStyle = rgba(darken(accentCol, 0.56), 0.44);
    ctx.fill();

    // Internal angular diamond-crystal cleavage facets
    const rng = createRng(hashString(`ds_${params.modelId}`) + seedOffset);
    const bladeLen = Math.abs(tipX - startX);
    for (let i = 0; i < 12; i++) {
      const t = i / 12;
      const fx = startX + dir * (t * bladeLen);
      const fw = dir * (3.5 + rng() * 6.5);
      const fy = (rng() - 0.5) * 6.2;
      tracePoly(ctx, [fx, fy - 2.4, fx + fw, fy + 0.6, fx + fw * 0.4, fy + 2.8]);
      ctx.fillStyle =
        i % 3 === 0
          ? rgba(0xffffff, 0.28)
          : i % 2 === 0
            ? rgba(accentCol, 0.38)
            : rgba(darken(mainCol, 0.45), 0.32);
      ctx.fill();
    }

    // Razor-crisp diamond-white central ridge filament (slender so colored crystal facets shine!)
    const coreGrad = ctx.createLinearGradient(startX, 0, tipX, 0);
    coreGrad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
    coreGrad.addColorStop(0.85, 'rgba(240, 252, 255, 0.84)');
    coreGrad.addColorStop(1, 'rgba(255, 255, 255, 0.52)');
    tracePoly(ctx, [startX, -0.78, midX, -0.58, tipX - dir * 1.0, 0, midX, 0.58, startX, 0.78]);
    ctx.fillStyle = coreGrad;
    ctx.fill();
    ctx.restore();

    // Crisp shimmering crystalline bevel outline
    traceBlade(ctx);
    ctx.strokeStyle = rgba(lighten(mainCol, 0.55), 0.9);
    ctx.lineWidth = 0.78;
    ctx.stroke();

    // Dedicated edge-focused prismatic volumetric optical bloom (carved core prevents white-out!)
    paintVolumetricFillBloom(bctx, () => traceBlade(bctx), mainCol, accentCol, glowStr * 0.28);
    carveBloomInterior(
      bctx,
      () => {
        bctx.beginPath();
        bctx.moveTo(startX + dir * 2, -2.6);
        bctx.lineTo(midX, -2.0);
        bctx.lineTo(tipX - dir * 3, 0);
        bctx.lineTo(midX, 2.0);
        bctx.lineTo(startX + dir * 2, 2.6);
        bctx.closePath();
      },
      0.66,
    );
    paintVolumetricStrokeBloom(
      bctx,
      () => traceBlade(bctx),
      mainCol,
      accentCol,
      lighten(mainCol, 0.65),
      glowStr * 0.56,
      1.3,
    );

    // Swirling ethereal prismatic plasma ribbons around each crystal blade
    const w0 = startX + dir * 4;
    const w1 = tipX - dir * 2;
    drawGossamerWisp(
      bctx,
      w0,
      -3.5,
      startX + dir * bladeLen * 0.35,
      -10.5,
      startX + dir * bladeLen * 0.68,
      7.2,
      w1,
      -2.2,
      mainCol,
      0xe0f2fe,
      1.7,
      0.56,
    );
    drawGossamerWisp(
      bctx,
      w0 + dir * 3,
      3.5,
      startX + dir * bladeLen * 0.42,
      9.8,
      startX + dir * bladeLen * 0.75,
      -6.5,
      w1,
      2.0,
      accentCol,
      0xf5d0fe,
      1.5,
      0.5,
    );

    // Fine astral star-dust motes along the crystal-plasma aura
    const dustRng = createRng(hashString(`ds_dust_${params.modelId}`) + seedOffset * 17);
    for (let i = 0; i < 6; i++) {
      const dx = startX + dir * (5 + dustRng() * (bladeLen - 6));
      const dy = (dustRng() - 0.5) * 14.5;
      drawTinyStarGlint(bctx, dx, dy, 1.4 + dustRng() * 1.6, i % 2 === 0 ? mainCol : accentCol, 0.68);
    }
    drawTinyStarGlint(bctx, tipX - dir * 1.5, 0, 5.2, mainCol, 0.85);
  };

  paintCrystalBlade(1, fwdMain, fwdAccent, 11);
  paintCrystalBlade(-1, rearMain, rearAccent, 37);

  // --- Blackened-Platinum & Baroque Gold Filigree Twin-Emitter Hilt ---
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-hiltHalf, -3.1, hiltHalf * 2, 6.2, 2.0);
  const hiltGrad = ctx.createLinearGradient(0, -3.2, 0, 3.2);
  hiltGrad.addColorStop(0, '#475569');
  hiltGrad.addColorStop(0.35, '#1e293b');
  hiltGrad.addColorStop(0.75, '#0f172a');
  hiltGrad.addColorStop(1, '#334155');
  ctx.fillStyle = hiltGrad;
  ctx.fill();
  ctx.strokeStyle = '#070a14';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Machined platinum grip ridges
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.45)';
  ctx.lineWidth = 0.7;
  for (let gx = -5.5; gx <= 5.5; gx += 2.75) {
    ctx.beginPath();
    ctx.moveTo(gx, -2.5);
    ctx.lineTo(gx, 2.5);
    ctx.stroke();
  }
  ctx.restore();

  // Symmetrical baroque antique-gold filigree emitter crowns at +X and -X!
  for (const dir of [-1, 1] as const) {
    strokeFiligree(
      ctx,
      () => {
        ctx.beginPath();
        for (const s of [-1, 1] as const) {
          ctx.moveTo(dir * 6.5, s * 2.8);
          ctx.bezierCurveTo(dir * 10.5, s * 9.5, dir * 15.5, s * 8.2, dir * 18.8, s * 4.2);
          ctx.moveTo(dir * 9.2, s * 4.5);
          ctx.quadraticCurveTo(dir * 6.5, s * 8.2, dir * 4.8, s * 5.2);
        }
        ctx.moveTo(dir * 7.2, -4.4);
        ctx.lineTo(dir * 15.8, -4.8);
        ctx.lineTo(dir * 18.2, 0);
        ctx.lineTo(dir * 15.8, 4.8);
        ctx.lineTo(dir * 7.2, 4.4);
        ctx.closePath();
      },
      1.35,
      'gold',
    );
  }

  // Center antique-gold filigree band
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(-2.5, -3.5);
      ctx.lineTo(2.5, -3.5);
      ctx.moveTo(-2.5, 3.5);
      ctx.lineTo(2.5, 3.5);
    },
    1.1,
    'gold',
  );

  // Luminous faceted Star-Sapphire (+X) & Royal Amethyst (-X) prism gems!
  drawFacetedGem(ctx, 12.2, 0, 3.2, 2.35, 'diamond', {
    deep: SAPPHIRE_DEEP,
    mid: fwdMain,
    bright: SAPPHIRE_CYAN,
    spec: 0xe6ffff,
  });
  drawFacetedGem(ctx, -12.2, 0, 3.2, 2.35, 'diamond', {
    deep: AMETHYST_DEEP,
    mid: rearMain,
    bright: AMETHYST_ORCHID,
    spec: 0xfce7ff,
  });
  drawFacetedGem(ctx, 0, 0, 1.8, 1.8, 'octagon', makeGemPalette(0x7dd3fc), 0, 'silver');

  drawTinyStarGlint(bctx, 12.2, 0, 4.6, fwdMain, 0.82);
  drawTinyStarGlint(bctx, -12.2, 0, 4.6, rearMain, 0.82);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [
      { x: 12.2, y: 0, color: fwdMain, scale: 0.9 },
      { x: -12.2, y: 0, color: rearMain, scale: 0.9 },
      { x: bladeEnd - 2, y: 0, color: 0xe0f2fe, scale: 1.05 },
      { x: -(bladeEnd - 2), y: 0, color: 0xf5d0fe, scale: 1.05 },
    ],
  };
}

/**
 * 3. 青莲诛仙剑 (`flyingsword`):
 * Translucent carved imperial-jade crystal jian encased in openwork antique-gold
 * lotus-vine filigree, inlaid turquoise-jade pearls, delicate golden cloud etching,
 * sculpted lotus crossguard, and silky celadon gossamer optical bloom!
 */
function paintLotusFlyingSword(params: WeaponBakeParams): BakedRelicPair {
  const stretch = computeBladeStretch(params.lengthScale);
  const tipX = 55 * stretch;
  const glowStr = Math.max(0.75, params.glowIntensity);
  const dpr = 3.2;

  const baseSurf = createWorldSurface(-30, tipX + 16, -22, 22, dpr);
  const bloomSurf = createWorldSurface(-30, tipX + 16, -22, 22, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;

  const jadeMain = params.primaryColor || JADE_MID;
  const jadePal: GemPalette = {
    deep: JADE_DEEP,
    mid: jadeMain,
    bright: JADE_LIGHT,
    spec: JADE_SPEC,
  };

  // --- A. Drifting celestial gold-celadon silk pommel tassel ---
  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-16.5, 0);
  ctx.bezierCurveTo(-20.5, 4.2, -23.5, -2.5, -27.5, 1.8);
  ctx.strokeStyle = rgba(GOLD_ANTIQUE, 0.9);
  ctx.lineWidth = 2.0;
  ctx.stroke();
  ctx.strokeStyle = rgba(GOLD_SPECULAR, 0.85);
  ctx.lineWidth = 0.85;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-17.5, 0.5);
  ctx.bezierCurveTo(-21.2, 6.2, -24.5, 2.2, -26.8, 5.2);
  ctx.strokeStyle = rgba(JADE_LIGHT, 0.78);
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.restore();

  // --- B. Carved Translucent Imperial-Jade Jian Blade ---
  const traceBlade = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(7.5, -5.6);
    c.lineTo(tipX * 0.78, -4.2);
    c.quadraticCurveTo(tipX * 0.92, -3.1, tipX, 0);
    c.quadraticCurveTo(tipX * 0.92, 3.1, tipX * 0.78, 4.2);
    c.lineTo(7.5, 5.6);
    c.closePath();
  };

  ctx.save();
  traceBlade(ctx);
  ctx.clip();

  // Rich translucent imperial celadon-jade gradient (crisp emerald-jade body + luminous mint bevels!)
  const jadeGrad = ctx.createLinearGradient(0, -5.8, 0, 5.8);
  jadeGrad.addColorStop(0.0, rgba(0xbffcf0, 0.96));
  jadeGrad.addColorStop(0.22, rgba(0x34d399, 0.96));
  jadeGrad.addColorStop(0.5, rgba(0x0f8f76, 0.98));
  jadeGrad.addColorStop(0.8, rgba(0x07584a, 0.98));
  jadeGrad.addColorStop(1.0, rgba(0x6ee7d4, 0.94));
  ctx.fillStyle = jadeGrad;
  ctx.fillRect(7, -7, tipX, 14);

  // Subtle internal translucent jade mist pockets
  const rng = createRng(hashString(`lotus_sw_${params.modelId}`));
  for (let i = 0; i < 10; i++) {
    const cx = 14 + (i / 10) * (tipX - 18);
    const cy = (rng() - 0.5) * 6.0;
    const rad = 3.5 + rng() * 5.0;
    const pocket = ctx.createRadialGradient(cx, cy, 0.2, cx, cy, rad);
    pocket.addColorStop(0, rgba(JADE_LIGHT, 0.26));
    pocket.addColorStop(1, rgba(jadeMain, 0));
    ctx.fillStyle = pocket;
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }

  // Delicate etched golden auspicious cloud-scroll engraving along the blade!
  ctx.strokeStyle = rgba(GOLD_BRIGHT, 0.88);
  ctx.lineWidth = 0.78;
  ctx.lineCap = 'round';
  for (let x = 28; x < tipX - 9; x += 9.5) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + 2.5, -3.2, x + 5.8, -2.8, x + 5.0, -0.5);
    ctx.bezierCurveTo(x + 4.4, 1.4, x + 7.2, 2.8, x + 9.2, 0.2);
    ctx.stroke();
  }

  // Crisp celadon-ivory central jian ridge (refined width so jade + gold cloud scroll shine!)
  ctx.strokeStyle = 'rgba(232, 255, 248, 0.78)';
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(tipX - 1.2, 0);
  ctx.stroke();
  ctx.restore();

  traceBlade(ctx);
  ctx.strokeStyle = rgba(JADE_DEEP, 0.88);
  ctx.lineWidth = 1.05;
  ctx.stroke();

  // Upper cutting edge sunlit-mint glint
  ctx.strokeStyle = rgba(JADE_SPEC, 0.94);
  ctx.lineWidth = 0.72;
  ctx.beginPath();
  ctx.moveTo(8, -5.2);
  ctx.lineTo(tipX * 0.78, -3.9);
  ctx.quadraticCurveTo(tipX * 0.92, -2.8, tipX - 0.5, 0);
  ctx.stroke();

  // --- C. Openwork Antique-Gold Lotus-Vine Filigree Sleeve + Jade Pearls ---
  const filEnd = tipX * 0.48;
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      for (const s of [-1, 1] as const) {
        ctx.moveTo(8, s * 4.5);
        ctx.bezierCurveTo(15, s * 6.8, 22, s * 2.0, filEnd, 0);
        ctx.moveTo(13, s * 2.4);
        ctx.quadraticCurveTo(18, s * 5.2, 20.5, s * 2.6);
      }
      ctx.moveTo(8, 0);
      ctx.lineTo(filEnd + 2.5, 0);
    },
    1.25,
    'gold',
  );
  drawFacetedGem(ctx, 16.5, 0, 2.2, 1.75, 'cabochon', jadePal);
  drawFacetedGem(ctx, 25.0, 0, 1.65, 1.35, 'cabochon', jadePal);

  // --- D. Carved Imperial-Jade Grip + Gold Wire + Lotus Pommel ---
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-13.5, -2.1, 14.5, 4.2, 1.4);
  const hGrad = ctx.createLinearGradient(0, -2.2, 0, 2.2);
  hGrad.addColorStop(0, rgba(JADE_LIGHT, 0.96));
  hGrad.addColorStop(0.5, rgba(JADE_MID, 0.96));
  hGrad.addColorStop(1, rgba(JADE_DEEP, 0.98));
  ctx.fillStyle = hGrad;
  ctx.fill();
  ctx.strokeStyle = rgba(GOLD_INK, 0.9);
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.strokeStyle = rgba(GOLD_BRIGHT, 0.85);
  ctx.lineWidth = 0.65;
  for (let gx = -11.5; gx <= -2; gx += 3.2) {
    ctx.beginPath();
    ctx.moveTo(gx, -1.9);
    ctx.lineTo(gx + 2.0, 1.9);
    ctx.moveTo(gx + 2.0, -1.9);
    ctx.lineTo(gx, 1.9);
    ctx.stroke();
  }
  ctx.restore();

  // Golden lotus bud pommel
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(-13, -3.0);
      ctx.quadraticCurveTo(-16.5, -4.0, -19.5, 0);
      ctx.quadraticCurveTo(-16.5, 4.0, -13, 3.0);
      ctx.closePath();
    },
    1.25,
    'gold',
  );
  drawFacetedGem(ctx, -16.0, 0, 1.9, 1.5, 'cabochon', jadePal);

  // --- E. Sculpted Blooming Golden Lotus-Petal Crossguard ---
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      for (const s of [-1, 1] as const) {
        // Sweeping blooming lotus petals
        ctx.moveTo(0.5, s * 2.5);
        ctx.bezierCurveTo(1.8, s * 9.5, 6.2, s * 12.8, 9.2, s * 10.0);
        ctx.bezierCurveTo(7.2, s * 7.2, 8.8, s * 5.2, 10.5, s * 3.8);
        ctx.moveTo(2.0, s * 5.5);
        ctx.quadraticCurveTo(-1.8, s * 9.0, -1.0, s * 5.8);
      }
      ctx.moveTo(0.5, -4.2);
      ctx.lineTo(8.0, -4.8);
      ctx.lineTo(10.5, 0);
      ctx.lineTo(8.0, 4.8);
      ctx.lineTo(0.5, 4.2);
      ctx.closePath();
    },
    1.5,
    'gold',
  );
  drawFacetedGem(ctx, 4.6, 0, 3.0, 2.8, 'cabochon', jadePal);
  drawFacetedGem(ctx, 5.8, -7.2, 1.35, 1.35, 'cabochon', jadePal);
  drawFacetedGem(ctx, 5.8, 7.2, 1.35, 1.35, 'cabochon', jadePal);

  // --- F. Soft Edge-Focused Celadon Gossamer Optical Bloom (preserves emerald-jade & gold filigree!) ---
  paintVolumetricFillBloom(bctx, () => traceBlade(bctx), jadeMain, JADE_LIGHT, glowStr * 0.24);
  carveBloomInterior(
    bctx,
    () => {
      bctx.beginPath();
      bctx.moveTo(8, -3.6);
      bctx.lineTo(tipX * 0.78, -2.6);
      bctx.lineTo(tipX - 4, 0);
      bctx.lineTo(tipX * 0.78, 2.6);
      bctx.lineTo(8, 3.6);
      bctx.closePath();
    },
    0.78,
  );
  paintVolumetricStrokeBloom(bctx, () => traceBlade(bctx), jadeMain, JADE_LIGHT, JADE_SPEC, glowStr * 0.56, 1.2);
  drawGossamerWisp(
    bctx,
    18,
    -5.8,
    tipX * 0.55,
    -11.5,
    tipX * 0.82,
    -7.5,
    tipX + 7,
    -1.2,
    jadeMain,
    JADE_SPEC,
    1.7,
    0.5,
  );
  drawGossamerWisp(
    bctx,
    20,
    5.8,
    tipX * 0.58,
    11.0,
    tipX * 0.84,
    7.0,
    tipX + 6,
    1.5,
    0xfde047,
    JADE_SPEC,
    1.35,
    0.42,
  );
  drawTinyStarGlint(bctx, 4.6, 0, 4.0, JADE_LIGHT, 0.74);
  drawTinyStarGlint(bctx, tipX - 1.5, 0, 5.6, JADE_SPEC, 0.86);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [
      { x: 4.6, y: 0, color: 0x5eead4, scale: 0.9 },
      { x: 16.5, y: 0, color: 0xfef08a, scale: 0.65 },
      { x: tipX - 1.5, y: 0, color: 0xe9fffb, scale: 1.05 },
    ],
  };
}

/**
 * 4. 虚空死神镰刀 (`greatsword` + `abyss`/`scythe`):
 * Curved obsidian-crystal crescent scythe wrapped in antique-gold thorn filigree,
 * gothic soul-crystal socket, glowing amethyst-crimson cutting edge & void mist!
 */
function paintAbyssScythe(params: WeaponBakeParams): BakedRelicPair {
  const stretch = computeBladeStretch(params.lengthScale);
  const headX = 40 * stretch;
  const glowStr = Math.max(0.8, params.glowIntensity);
  const dpr = 3.0;

  const baseSurf = createWorldSurface(-32, headX + 34, -22, 46, dpr);
  const bloomSurf = createWorldSurface(-32, headX + 34, -22, 46, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;

  const primary = params.primaryColor || 0x9333ea;
  const edgeCol = params.secondaryColor || 0xf43f5e;
  const glowCol = params.glowColor || 0xa855f7;

  // --- A. Sculpted Obsidian Polearm Shaft + Gold Thorn Bindings ---
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-20, -2.5, headX + 24, 5.0, 2.0);
  const shaftGrad = ctx.createLinearGradient(0, -2.8, 0, 2.8);
  shaftGrad.addColorStop(0, '#4c2875');
  shaftGrad.addColorStop(0.42, '#1b0b2e');
  shaftGrad.addColorStop(1, '#090312');
  ctx.fillStyle = shaftGrad;
  ctx.fill();
  ctx.strokeStyle = '#07020c';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Velvet-crimson grip wrappings + gold rings
  ctx.strokeStyle = rgba(edgeCol, 0.85);
  ctx.lineWidth = 1.3;
  for (let gx = -9; gx <= 9; gx += 4.2) {
    ctx.beginPath();
    ctx.moveTo(gx, -2.2);
    ctx.lineTo(gx + 2.2, 2.2);
    ctx.stroke();
  }
  ctx.restore();

  // Pommel thorn spearhead
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(-19, -3.2);
      ctx.lineTo(-28, 0);
      ctx.lineTo(-19, 3.2);
      ctx.closePath();
    },
    1.35,
    'gold',
  );
  drawFacetedGem(ctx, -21, 0, 2.2, 1.45, 'diamond', makeGemPalette(edgeCol));

  // --- B. Sweeping Curved Obsidian-Crystal Crescent Scythe Blade ---
  const traceCrescent = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(headX + 1, -4.5);
    c.bezierCurveTo(headX + 16, -7.8, headX + 25, 2.5, headX + 23.5, 13.5);
    c.bezierCurveTo(headX + 21.5, 24.5, headX + 9.5, 33.5, headX - 5.5, 37.5);
    c.bezierCurveTo(headX + 4.5, 28.5, headX + 11.2, 19.5, headX + 9.5, 11.0);
    c.bezierCurveTo(headX + 8.5, 5.2, headX + 4.5, 2.8, headX - 2.5, 2.4);
    c.closePath();
  };

  ctx.save();
  traceCrescent(ctx);
  ctx.clip();
  const scGrad = ctx.createLinearGradient(headX + 22, -4, headX - 4, 36);
  scGrad.addColorStop(0.0, '#1c0933');
  scGrad.addColorStop(0.38, '#3b0c68');
  scGrad.addColorStop(0.72, '#7e1a87');
  scGrad.addColorStop(1.0, rgba(edgeCol, 0.96));
  ctx.fillStyle = scGrad;
  ctx.fillRect(headX - 10, -10, 42, 52);

  // Internal translucent obsidian-amethyst crystal facets
  const rng = createRng(hashString(`abyss_scy_${params.modelId}`));
  for (let i = 0; i < 14; i++) {
    const a = -0.35 + (i / 14) * 1.95;
    const rad = 11 + rng() * 12;
    const fx = headX + 3 + Math.cos(a) * rad;
    const fy = 12 + Math.sin(a) * rad;
    tracePoly(ctx, [fx, fy - 3, fx + 6, fy + 1, fx + 1, fy + 5, fx - 4, fy + 1]);
    ctx.fillStyle = i % 2 === 0 ? rgba(glowCol, 0.28) : rgba(edgeCol, 0.24);
    ctx.fill();
  }

  // Luminous inlaid crimson-orchid inner cutting bevel!
  ctx.beginPath();
  ctx.moveTo(headX + 6.5, 4.2);
  ctx.bezierCurveTo(headX + 13.5, 13.5, headX + 7.5, 26.5, headX - 5.5, 37.5);
  ctx.lineWidth = 4.2;
  ctx.strokeStyle = rgba(edgeCol, 0.94);
  ctx.stroke();
  ctx.lineWidth = 1.65;
  ctx.strokeStyle = rgba(0xffe4f3, 0.96);
  ctx.stroke();
  ctx.restore();

  traceCrescent(ctx);
  ctx.strokeStyle = '#090312';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Antique-gold baroque thorn filigree wrapping the scythe spine!
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(headX - 4, -3.4);
      ctx.bezierCurveTo(headX + 12, -8.5, headX + 24, -1.5, headX + 23.2, 13.5);
      // Gothic thorn spurs along back of crescent
      ctx.moveTo(headX + 11, -5.2);
      ctx.quadraticCurveTo(headX + 14.5, -11.5, headX + 18.5, -9.8);
      ctx.moveTo(headX + 19.5, 0.5);
      ctx.quadraticCurveTo(headX + 26.5, -2.5, headX + 27.5, 3.0);
    },
    1.55,
    'gold',
  );

  // Ornate gothic socket collar cradling a blazing soul-amethyst crystal
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.arc(headX, 0, 5.8, 0, TWO_PI);
      ctx.moveTo(headX - 8, -4.5);
      ctx.quadraticCurveTo(headX - 4, -8.5, headX + 2, -5.5);
      ctx.moveTo(headX - 8, 4.5);
      ctx.quadraticCurveTo(headX - 4, 8.5, headX + 2, 5.5);
    },
    1.5,
    'gold',
  );
  drawFacetedGem(ctx, headX, 0, 3.8, 3.4, 'octagon', {
    deep: AMETHYST_DEEP,
    mid: edgeCol,
    bright: AMETHYST_ORCHID,
    spec: 0xffebf7,
  });

  // --- C. Dedicated Gossamer Void Optical Bloom ---
  paintVolumetricFillBloom(bctx, () => traceCrescent(bctx), primary, edgeCol, glowStr * 0.24);
  carveBloomInterior(bctx, () => traceCrescent(bctx), 0.65);
  paintVolumetricStrokeBloom(
    bctx,
    () => {
      bctx.beginPath();
      bctx.moveTo(headX + 8.5, 5.5);
      bctx.bezierCurveTo(headX + 15.5, 15.5, headX + 9.2, 27.5, headX - 5.5, 37.5);
    },
    glowCol,
    edgeCol,
    0xffe4f3,
    glowStr * 0.72,
    1.7,
  );
  drawGossamerWisp(
    bctx,
    headX + 20,
    12,
    headX + 25,
    26,
    headX + 10,
    38,
    headX - 11,
    39,
    glowCol,
    0xfda4af,
    2.5,
    0.62,
  );
  drawTinyStarGlint(bctx, headX, 0, 5.0, edgeCol, 0.85);
  drawTinyStarGlint(bctx, headX - 5.2, 37.0, 6.2, 0xfda4af, 0.94);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [
      { x: headX, y: 0, color: edgeCol, scale: 0.95 },
      { x: headX + 22, y: 9, color: glowCol, scale: 0.75 },
      { x: headX - 5.2, y: 37.0, color: 0xfda4af, scale: 1.05 },
    ],
  };
}

/**
 * 5. 阿斯加德雷神之锤 & 雕花符文战锤 (`hammer`):
 * Forged obsidian-iron chamfered warhammer wrapped in baroque gold Nordic filigree
 * brackets, inlaid luminous faceted sapphire lightning rune veins & azure bloom!
 */
function paintRelicWarhammer(params: WeaponBakeParams): BakedRelicPair {
  const stretch = computeBladeStretch(params.lengthScale);
  const headCenterX = 33 * stretch;
  const tags = `${params.modelId} ${params.motif}`.toLowerCase();
  const isThunder = tags.includes('thunder') || tags.includes('asgard') || tags.includes('storm');
  const glowStr = Math.max(isThunder ? 0.88 : params.glowIntensity, params.rarityRank >= 3 ? 0.5 : 0.08);
  const dpr = 3.2;

  const baseSurf = createWorldSurface(-24, headCenterX + 26, -26, 26, dpr);
  const bloomSurf = createWorldSurface(-24, headCenterX + 26, -26, 26, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;

  const pri = isThunder ? 0x293261 : params.primaryColor;
  const runeCol = isThunder ? 0x60a5fa : params.glowColor;
  const goldAcc = isThunder ? 0xfacc15 : GOLD_BRIGHT;

  // --- A. Leather & Gold-Wire Wrapped Warhammer Haft ---
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-14, -2.7, headCenterX + 18, 5.4, 1.8);
  const haftGrad = ctx.createLinearGradient(0, -2.8, 0, 2.8);
  haftGrad.addColorStop(0, isThunder ? '#6b4226' : '#64748b');
  haftGrad.addColorStop(0.5, isThunder ? '#3b2112' : '#334155');
  haftGrad.addColorStop(1, '#140c08');
  ctx.fillStyle = haftGrad;
  ctx.fill();
  ctx.strokeStyle = '#09070c';
  ctx.lineWidth = 1.15;
  ctx.stroke();

  // Diagonal filigree grip wire
  ctx.strokeStyle = rgba(GOLD_BRIGHT, 0.72);
  ctx.lineWidth = 0.75;
  for (let gx = -11; gx <= headCenterX - 16; gx += 4.2) {
    ctx.beginPath();
    ctx.moveTo(gx, -2.4);
    ctx.lineTo(gx + 2.2, 2.4);
    ctx.stroke();
  }
  ctx.restore();

  // Ornate Nordic pommel cap + jewel
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.arc(-15, 0, 3.8, 0, TWO_PI);
    },
    1.35,
    'gold',
  );
  drawFacetedGem(ctx, -15, 0, 2.0, 2.0, 'octagon', makeGemPalette(isThunder ? SAPPHIRE_CYAN : params.glowColor));

  // --- B. Chamfered Forged Obsidian-Steel Warhammer Block ---
  const hx0 = headCenterX - 13.5;
  const hx1 = headCenterX + 14.5;
  const hy = 15.2;
  const ch = 4.2;

  const traceHead = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(hx0 + ch, -hy);
    c.lineTo(hx1 - ch, -hy);
    c.lineTo(hx1, -hy + ch);
    c.lineTo(hx1, hy - ch);
    c.lineTo(hx1 - ch, hy);
    c.lineTo(hx0 + ch, hy);
    c.lineTo(hx0, hy - ch);
    c.lineTo(hx0, -hy + ch);
    c.closePath();
  };

  ctx.save();
  traceHead(ctx);
  ctx.clip();

  // 3D beveled metallic faces (top specular, front hammered iron, bottom deep shadow)
  const metalGrad = ctx.createLinearGradient(0, -hy, 0, hy);
  metalGrad.addColorStop(0.0, rgba(lighten(pri, 0.52), 1));
  metalGrad.addColorStop(0.24, rgba(lighten(pri, 0.22), 1));
  metalGrad.addColorStop(0.52, rgba(pri, 1));
  metalGrad.addColorStop(0.84, rgba(darken(pri, 0.45), 1));
  metalGrad.addColorStop(1.0, rgba(darken(pri, 0.65), 1));
  ctx.fillStyle = metalGrad;
  ctx.fillRect(hx0 - 2, -hy - 2, hx1 - hx0 + 4, hy * 2 + 4);

  // Subtle hammered metallic facet texture
  const rng = createRng(hashString(`ham_${params.modelId}`));
  for (let i = 0; i < 16; i++) {
    const fx = hx0 + 4 + rng() * (hx1 - hx0 - 8);
    const fy = -hy + 4 + rng() * (hy * 2 - 8);
    ctx.beginPath();
    ctx.arc(fx, fy, 1.5 + rng() * 2.4, 0, TWO_PI);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(4,6,14,0.18)';
    ctx.fill();
  }

  // Upper chamfer specular gleam plane
  tracePoly(ctx, [hx0 + ch, -hy, hx1 - ch, -hy, hx1 - ch - 2, -hy + 5.2, hx0 + ch + 2, -hy + 5.2]);
  ctx.fillStyle = 'rgba(226, 240, 255, 0.34)';
  ctx.fill();

  // Engraved inlaid luminous sapphire & lightning rune veins
  const traceRunes = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(headCenterX - 5.5, -9.8);
    c.lineTo(headCenterX + 3.2, -2.5);
    c.lineTo(headCenterX - 2.6, 0.8);
    c.lineTo(headCenterX + 6.0, 9.8);
    // Branching Nordic side rune veins
    c.moveTo(headCenterX - 6.8, -3.5);
    c.lineTo(headCenterX - 1.5, -2.2);
    c.moveTo(headCenterX + 6.5, 3.2);
    c.lineTo(headCenterX + 1.2, 2.2);
    c.moveTo(headCenterX - 7.5, 6.8);
    c.lineTo(headCenterX - 2.2, 4.0);
    c.moveTo(headCenterX + 7.2, -6.5);
    c.lineTo(headCenterX + 2.4, -4.0);
  };

  if (isThunder || params.rarityRank >= 2) {
    traceRunes(ctx);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = rgba(runeCol, 0.95);
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.strokeStyle = rgba(goldAcc, 0.85);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.lineWidth = 0.72;
    ctx.stroke();
  }
  ctx.restore();

  traceHead(ctx);
  ctx.strokeStyle = '#090b14';
  ctx.lineWidth = 1.65;
  ctx.stroke();

  // Baroque antique-gold Nordic filigree striking bands & corner brackets!
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      // Left & right sculpted gilded striking face caps
      ctx.moveTo(hx0 + 3.2, -hy + 0.5);
      ctx.lineTo(hx0 + 3.2, hy - 0.5);
      ctx.moveTo(hx1 - 3.2, -hy + 0.5);
      ctx.lineTo(hx1 - 3.2, hy - 0.5);
      // Ornate curved corner scrolls framing central rune plate
      for (const s of [-1, 1] as const) {
        ctx.moveTo(hx0 + 4.5, s * (hy - 2.2));
        ctx.bezierCurveTo(headCenterX - 4, s * (hy - 6.5), headCenterX + 4, s * (hy - 6.5), hx1 - 4.5, s * (hy - 2.2));
      }
      // Crown finial crest on top of striking end
      ctx.moveTo(hx1, -4.2);
      ctx.lineTo(hx1 + 4.5, 0);
      ctx.lineTo(hx1, 4.2);
    },
    1.55,
    isThunder || params.rarityRank >= 3 ? 'gold' : 'silver',
  );

  // Central faceted Star-Sapphire / Runic Heart Gem!
  drawFacetedGem(
    ctx,
    headCenterX,
    0,
    3.9,
    3.9,
    'octagon',
    isThunder
      ? { deep: SAPPHIRE_DEEP, mid: SAPPHIRE_MID, bright: SAPPHIRE_CYAN, spec: 0xf0fdff }
      : makeGemPalette(params.glowColor),
  );

  // --- C. Dedicated Volumetric Azure-Gold Crystal Bloom ---
  if (glowStr >= 0.2) {
    paintVolumetricStrokeBloom(
      bctx,
      () => {
        bctx.beginPath();
        bctx.moveTo(headCenterX - 5.5, -9.8);
        bctx.lineTo(headCenterX + 3.2, -2.5);
        bctx.lineTo(headCenterX - 2.6, 0.8);
        bctx.lineTo(headCenterX + 6.0, 9.8);
      },
      runeCol,
      SAPPHIRE_CYAN,
      0xffffff,
      glowStr * 1.15,
      2.1,
    );
    paintVolumetricStrokeBloom(bctx, () => traceHead(bctx), runeCol, goldAcc, 0xffffff, glowStr * 0.6, 1.3);
    if (isThunder) {
      drawGossamerWisp(
        bctx,
        hx0,
        -hy,
        headCenterX,
        -hy - 8,
        hx1 + 6,
        -8,
        hx1 + 9,
        2,
        SAPPHIRE_MID,
        0xfef08a,
        1.8,
        0.58,
      );
    }
    drawTinyStarGlint(bctx, headCenterX, 0, 5.4, SAPPHIRE_CYAN, 0.88);
    drawTinyStarGlint(bctx, hx1 - 2, -hy + 3, 4.6, 0xfef08a, 0.78);
  }

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [
      { x: headCenterX, y: 0, color: isThunder ? SAPPHIRE_CYAN : params.glowColor, scale: 1.0 },
      { x: hx1 - 2, y: -hy + 3, color: 0xfef08a, scale: 0.75 },
      { x: -15, y: 0, color: GOLD_BRIGHT, scale: 0.6 },
    ],
  };
}

/**
 * 6. 贪婪龙王点金光剑 (`saber` + `gold`/`greed`) & 宝石晶能光剑 / 雕花长剑 (`saber`):
 */
function paintSaberRelic(params: WeaponBakeParams): BakedRelicPair {
  const stretch = computeBladeStretch(params.lengthScale);
  const tipX = (params.isPlasma ? 54 : 50) * stretch;
  const tags = `${params.modelId} ${params.motif}`.toLowerCase();
  const isGreed = tags.includes('greed') || tags.includes('gold');
  const glowStr = Math.max(
    params.isPlasma || isGreed ? 0.82 : params.glowIntensity,
    params.rarityRank >= 3 ? 0.45 : 0.06,
  );
  const dpr = 3.2;

  const baseSurf = createWorldSurface(-22, tipX + 16, -20, 20, dpr);
  const bloomSurf = createWorldSurface(-22, tipX + 16, -20, 20, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;

  const bladeCol = isGreed ? 0xfbbf24 : params.isPlasma ? params.glowColor : params.primaryColor;
  const gemCol = isGreed ? 0x10b981 : params.isPlasma ? params.glowColor : params.secondaryColor;
  const metalStyle: 'gold' | 'silver' =
    isGreed || params.rarityRank >= 3 || tags.includes('dragon') ? 'gold' : 'silver';

  // --- A. Blade ---
  const traceBlade = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(7, -4.6);
    c.lineTo(tipX * 0.8, -3.5);
    c.quadraticCurveTo(tipX * 0.93, -2.5, tipX, 0);
    c.quadraticCurveTo(tipX * 0.93, 2.5, tipX * 0.8, 3.5);
    c.lineTo(7, 4.6);
    c.closePath();
  };

  ctx.save();
  traceBlade(ctx);
  ctx.clip();

  if (params.isPlasma || isGreed) {
    // W3 Translucent Faceted Crystal-Plasma Saber Blade (NEVER flat neon!)
    const secTint = isGreed ? 0x34d399 : mixHex(bladeCol, params.secondaryColor, 0.35);
    paintBladeCrystallineInterior(
      ctx,
      7,
      tipX,
      5.0,
      lighten(bladeCol, 0.42),
      bladeCol,
      secTint,
      0xffffff,
      hashString(`saber_pl_${params.modelId}`),
      15,
    );
    // Razor diamond-white core ridge
    tracePoly(ctx, [8, -1.35, tipX * 0.82, -0.95, tipX - 1.5, 0, tipX * 0.82, 0.95, 8, 1.35]);
    ctx.fillStyle = isGreed ? 'rgba(255, 253, 232, 0.98)' : 'rgba(255, 255, 255, 0.98)';
    ctx.fill();
  } else {
    // Forged Damascus Steel Beveled Sword Blade
    paintBladeCrystallineInterior(
      ctx,
      7,
      tipX,
      4.8,
      lighten(bladeCol, 0.48),
      bladeCol,
      darken(bladeCol, 0.38),
      0xf8fafc,
      hashString(`saber_st_${params.modelId}`),
      10,
    );
    // Engraved central fuller with optional rune glow
    ctx.strokeStyle = params.rarityRank >= 2 ? rgba(params.glowColor, 0.9) : rgba(darken(bladeCol, 0.55), 0.7);
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(tipX * 0.78, 0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(9, -0.45);
    ctx.lineTo(tipX * 0.88, -0.15);
    ctx.stroke();
  }
  ctx.restore();

  traceBlade(ctx);
  ctx.strokeStyle = params.isPlasma ? rgba(lighten(bladeCol, 0.68), 0.94) : rgba(SILVER_INK, 0.9);
  ctx.lineWidth = params.isPlasma ? 0.85 : 1.15;
  ctx.stroke();

  // Openwork gold filigree base collar climbing 32% up blade for Greed / high-rarity sabers
  if (isGreed || params.rarityRank >= 3) {
    strokeFiligree(
      ctx,
      () => {
        ctx.beginPath();
        for (const s of [-1, 1] as const) {
          ctx.moveTo(7.5, s * 3.8);
          ctx.bezierCurveTo(13, s * 5.2, 18, s * 1.4, 24, 0);
        }
      },
      1.15,
      metalStyle,
    );
    if (isGreed) {
      drawFacetedGem(ctx, 14.5, 0, 1.9, 1.3, 'lozenge', makeGemPalette(0x34d399));
    }
  }

  // --- B. Sculpted Hilt, Pommel & Baroque Crossguard ---
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-12, -2.2, 13.5, 4.4, 1.6);
  ctx.fillStyle = isGreed ? '#4a260a' : '#1b2232';
  ctx.fill();
  ctx.strokeStyle = '#090810';
  ctx.lineWidth = 1.0;
  ctx.stroke();
  ctx.strokeStyle = rgba(metalStyle === 'gold' ? GOLD_BRIGHT : SILVER_SPEC, 0.72);
  ctx.lineWidth = 0.65;
  for (let gx = -10; gx <= -2; gx += 3) {
    ctx.beginPath();
    ctx.moveTo(gx, -2.0);
    ctx.lineTo(gx + 1.8, 2.0);
    ctx.stroke();
  }
  ctx.restore();

  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.arc(-13.2, 0, 2.8, 0, TWO_PI);
    },
    1.15,
    metalStyle,
  );
  drawFacetedGem(ctx, -13.2, 0, 1.6, 1.6, 'diamond', makeGemPalette(gemCol), 0, metalStyle);

  // Sweeping filigree crossguard
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      for (const s of [-1, 1] as const) {
        ctx.moveTo(0.8, s * 2.5);
        ctx.bezierCurveTo(2.0, s * 8.5, 6.2, s * 11.2, 9.5, s * 8.5);
        ctx.quadraticCurveTo(6.8, s * 5.8, 8.8, s * 3.5);
      }
      ctx.moveTo(0.5, -4.0);
      ctx.lineTo(7.2, -4.5);
      ctx.lineTo(9.2, 0);
      ctx.lineTo(7.2, 4.5);
      ctx.lineTo(0.5, 4.0);
      ctx.closePath();
    },
    1.45,
    metalStyle,
  );
  drawFacetedGem(ctx, 4.4, 0, 2.8, 2.3, isGreed ? 'octagon' : 'diamond', makeGemPalette(gemCol), 0, metalStyle);

  // --- C. Soft Feathered Optical Bloom ---
  if (glowStr >= 0.22) {
    const outerCol = isGreed ? 0xf59e0b : bladeCol;
    const midCol = isGreed ? 0xfef08a : lighten(bladeCol, 0.45);
    paintVolumetricFillBloom(bctx, () => traceBlade(bctx), outerCol, midCol, glowStr * 0.28);
    carveBloomInterior(bctx, () => traceBlade(bctx), 0.62);
    paintVolumetricStrokeBloom(bctx, () => traceBlade(bctx), outerCol, midCol, lighten(midCol, 0.45), glowStr * 0.62, 1.3);
    if (params.isPlasma || isGreed) {
      drawGossamerWisp(
        bctx,
        14,
        -5.0,
        tipX * 0.5,
        -10.5,
        tipX * 0.8,
        -5.8,
        tipX + 6,
        -1.2,
        outerCol,
        midCol,
        1.8,
        0.58,
      );
      drawGossamerWisp(
        bctx,
        16,
        5.0,
        tipX * 0.55,
        9.8,
        tipX * 0.84,
        5.5,
        tipX + 5,
        1.5,
        isGreed ? 0x34d399 : midCol,
        0xffffff,
        1.4,
        0.48,
      );
    }
    drawTinyStarGlint(bctx, 4.4, 0, 4.2, gemCol, 0.8);
    drawTinyStarGlint(bctx, tipX - 1.5, 0, 5.8, midCol, 0.9);
  }

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [
      { x: 4.4, y: 0, color: gemCol, scale: 0.85 },
      { x: tipX - 1.5, y: 0, color: isGreed ? 0xfef08a : lighten(bladeCol, 0.5), scale: 0.95 },
    ],
  };
}

/**
 * 7. Standard & Frost Greatswords (`铁铸双手巨剑`, `霜纹斩龙巨剑`):
 */
function paintStandardGreatsword(params: WeaponBakeParams): BakedRelicPair {
  const stretch = computeBladeStretch(params.lengthScale);
  const tipX = 56 * stretch;
  const tags = `${params.modelId} ${params.motif}`.toLowerCase();
  const isFrost = tags.includes('frost');
  const glowStr = Math.max(isFrost ? 0.72 : params.glowIntensity, params.rarityRank >= 3 ? 0.45 : 0.08);
  const dpr = 3.2;

  const baseSurf = createWorldSurface(-26, tipX + 16, -24, 24, dpr);
  const bloomSurf = createWorldSurface(-26, tipX + 16, -24, 24, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;

  const metalStyle: 'gold' | 'silver' = isFrost || params.rarityRank < 3 ? 'silver' : 'gold';
  const pri = isFrost ? 0x38bdf8 : params.primaryColor;
  const glowCol = isFrost ? 0x7dd3fc : params.glowColor;

  const traceBlade = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(9.5, -7.2);
    c.lineTo(tipX * 0.76, -8.2);
    c.quadraticCurveTo(tipX * 0.92, -5.2, tipX, 0);
    c.quadraticCurveTo(tipX * 0.92, 5.2, tipX * 0.76, 8.2);
    c.lineTo(9.5, 7.2);
    c.closePath();
  };

  ctx.save();
  traceBlade(ctx);
  ctx.clip();
  paintBladeCrystallineInterior(
    ctx,
    9.5,
    tipX,
    8.6,
    isFrost ? 0xe0f2fe : lighten(pri, 0.45),
    pri,
    isFrost ? 0x0369a1 : darken(pri, 0.42),
    0xffffff,
    hashString(`std_gs_${params.modelId}`),
    16,
  );
  // Central glowing frost/rune fuller
  tracePoly(ctx, [12, -2.2, tipX * 0.78, -1.8, tipX * 0.88, 0, tipX * 0.78, 1.8, 12, 2.2]);
  ctx.fillStyle = isFrost || glowStr >= 0.3 ? rgba(glowCol, 0.85) : rgba(darken(pri, 0.48), 0.72);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.lineTo(tipX - 2.5, 0);
  ctx.stroke();
  ctx.restore();

  traceBlade(ctx);
  ctx.strokeStyle = rgba(SILVER_INK, 0.92);
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Spine filigree sleeve
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      for (const s of [-1, 1] as const) {
        ctx.moveTo(10.5, s * 4.2);
        ctx.bezierCurveTo(18, s * 6.8, 25, s * 2.2, tipX * 0.52, 0);
      }
    },
    1.35,
    metalStyle,
  );
  drawFacetedGem(ctx, 22, 0, 2.5, 1.6, 'lozenge', makeGemPalette(glowCol), 0, metalStyle);

  // Grip & Pommel
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-14, -2.8, 15.5, 5.6, 1.8);
  ctx.fillStyle = '#182132';
  ctx.fill();
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();

  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(-14, -3.5);
      ctx.lineTo(-20.5, 0);
      ctx.lineTo(-14, 3.5);
      ctx.closePath();
    },
    1.35,
    metalStyle,
  );

  // Sculpted broad winged crossguard
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      for (const s of [-1, 1] as const) {
        ctx.moveTo(0.5, s * 3.0);
        ctx.bezierCurveTo(2.0, s * 10.5, 6.5, s * 14.2, 11.2, s * 11.5);
        ctx.quadraticCurveTo(8.5, s * 7.2, 11.5, s * 4.5);
      }
      ctx.moveTo(0, -5.0);
      ctx.lineTo(9.0, -5.5);
      ctx.lineTo(12.2, 0);
      ctx.lineTo(9.0, 5.5);
      ctx.lineTo(0, 5.0);
      ctx.closePath();
    },
    1.7,
    metalStyle,
  );
  drawFacetedGem(ctx, 5.6, 0, 3.4, 2.8, 'diamond', makeGemPalette(glowCol), 0, metalStyle);

  if (glowStr >= 0.25) {
    paintVolumetricFillBloom(bctx, () => traceBlade(bctx), glowCol, 0xe0f2fe, glowStr * 0.26);
    carveBloomInterior(bctx, () => traceBlade(bctx), 0.68);
    paintVolumetricStrokeBloom(bctx, () => traceBlade(bctx), glowCol, 0xe0f2fe, 0xf0f9ff, glowStr * 0.62, 1.3);
    drawTinyStarGlint(bctx, 5.6, 0, 4.6, glowCol, 0.82);
    drawTinyStarGlint(bctx, tipX - 1.5, 0, 6.0, 0xe0f2fe, 0.9);
  }

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [
      { x: 5.6, y: 0, color: glowCol, scale: 0.9 },
      { x: tipX - 1.5, y: 0, color: 0xe0f2fe, scale: 1.0 },
    ],
  };
}

/**
 * 8. 元素雕花晶石权杖 (`staff`):
 * Gilded baroque staff shaft with filigree vine collars & motif-crafted crown
 * cradling a hovering multifaceted elemental gemstone + astrolabe halo!
 */
function paintJeweledStaff(params: WeaponBakeParams): BakedRelicPair {
  const stretch = computeBladeStretch(params.lengthScale);
  const orbX = 43 * stretch;
  const tags = `${params.modelId} ${params.motif}`.toLowerCase();
  const isDragon = tags.includes('dragon') || tags.includes('flame');
  const isVoid = tags.includes('void') || tags.includes('abyss');
  const glowStr = Math.max(0.65, params.glowIntensity);
  const dpr = 3.2;

  const baseSurf = createWorldSurface(-24, orbX + 24, -24, 24, dpr);
  const bloomSurf = createWorldSurface(-24, orbX + 24, -24, 24, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;

  const orbCol = params.glowColor || (isDragon ? 0xff5a1f : isVoid ? 0xd946ef : 0x38bdf8);
  const shaftCol = isDragon ? 0x451a03 : isVoid ? 0x241040 : params.primaryColor;

  // --- A. Sculpted Staff Shaft + Gold Filigree Vine Wraps ---
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-16, -2.5, orbX + 5, 5.0, 2.0);
  const sGrad = ctx.createLinearGradient(0, -2.8, 0, 2.8);
  sGrad.addColorStop(0, rgba(lighten(shaftCol, 0.35), 1));
  sGrad.addColorStop(0.5, rgba(shaftCol, 1));
  sGrad.addColorStop(1, rgba(darken(shaftCol, 0.55), 1));
  ctx.fillStyle = sGrad;
  ctx.fill();
  ctx.strokeStyle = '#0c080a';
  ctx.lineWidth = 1.15;
  ctx.stroke();
  ctx.restore();

  // Baroque filigree vines spiraling up the staff + golden collar bands
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(-14, -2.2);
      for (let x = -10; x <= orbX - 14; x += 10) {
        ctx.bezierCurveTo(x + 2, -4.4, x + 5, 4.4, x + 10, -2.0);
      }
      // Pommel spear tip
      ctx.moveTo(-15.5, -2.6);
      ctx.lineTo(-21, 0);
      ctx.lineTo(-15.5, 2.6);
    },
    1.15,
    'gold',
  );

  // --- B. Ornate Openwork Baroque Crown Cradle Prongs ---
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      for (const s of [-1, 1] as const) {
        ctx.moveTo(orbX - 14, s * 2.8);
        if (isDragon) {
          // Sweeping horned dragon-flame cradle
          ctx.bezierCurveTo(orbX - 7, s * 14.5, orbX + 5, s * 16.5, orbX + 12.5, s * 7.8);
          ctx.quadraticCurveTo(orbX + 4.5, s * 11.2, orbX - 2.5, s * 5.2);
        } else if (isVoid) {
          // Gothic crescent-moon star astrolabe prongs
          ctx.bezierCurveTo(orbX - 9, s * 13.5, orbX + 4, s * 16.8, orbX + 11.5, s * 9.5);
          ctx.moveTo(orbX - 5, s * 9.5);
          ctx.quadraticCurveTo(orbX - 11, s * 14.5, orbX - 15, s * 10.5);
        } else {
          // Graceful leaf-scroll chalice cradle
          ctx.bezierCurveTo(orbX - 8, s * 12.2, orbX + 2, s * 13.8, orbX + 8.5, s * 7.2);
        }
      }
      // Collar ring below crown
      ctx.moveTo(orbX - 15, -4.8);
      ctx.lineTo(orbX - 10, -4.8);
      ctx.lineTo(orbX - 10, 4.8);
      ctx.lineTo(orbX - 15, 4.8);
      ctx.closePath();
    },
    1.6,
    'gold',
  );

  // Engraved golden astrolabe ring encircling the floating elemental crystal
  ctx.save();
  ctx.strokeStyle = rgba(GOLD_BRIGHT, 0.88);
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.arc(orbX, 0, 11.6, 0, TWO_PI);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TWO_PI + Math.PI * 0.25;
    ctx.beginPath();
    ctx.arc(orbX + Math.cos(a) * 11.6, Math.sin(a) * 11.6, 1.35, 0, TWO_PI);
    ctx.fillStyle = rgba(GOLD_SPECULAR, 0.95);
    ctx.fill();
  }
  ctx.restore();

  // Hovering large multifaceted elemental crystal core!
  drawFacetedGem(
    ctx,
    orbX,
    0,
    7.6,
    7.6,
    isVoid ? 'octagon' : 'diamond',
    makeGemPalette(orbCol),
  );
  drawFacetedGem(ctx, orbX - 12.5, 0, 2.0, 1.8, 'diamond', makeGemPalette(orbCol));

  // --- C. Soft Feathered Elemental Bloom ---
  paintVolumetricFillBloom(
    bctx,
    () => {
      bctx.beginPath();
      bctx.arc(orbX, 0, 8.2, 0, TWO_PI);
    },
    orbCol,
    lighten(orbCol, 0.55),
    glowStr * 0.45,
  );
  paintVolumetricStrokeBloom(
    bctx,
    () => {
      bctx.beginPath();
      bctx.arc(orbX, 0, 11.8, 0, TWO_PI);
    },
    orbCol,
    GOLD_BRIGHT,
    0xfff8dc,
    glowStr * 0.52,
    1.1,
  );
  drawGossamerWisp(
    bctx,
    orbX - 9,
    -11,
    orbX + 2,
    -18,
    orbX + 16,
    -12,
    orbX + 17,
    2,
    orbCol,
    0xffffff,
    1.8,
    0.62,
  );
  drawTinyStarGlint(bctx, orbX, 0, 7.2, orbCol, 0.95);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [
      { x: orbX, y: 0, color: orbCol, scale: 1.1 },
      { x: orbX - 12.5, y: 0, color: GOLD_BRIGHT, scale: 0.65 },
    ],
  };
}

/**
 * 9. 龙骨雕花神弓 & 星轨晶能脉冲弓 (`bow`):
 */
function paintJeweledBow(params: WeaponBakeParams): BakedRelicPair {
  const stretch = computeBladeStretch(params.lengthScale);
  const limbH = 23.5 * Math.min(1.22, stretch);
  const limbBowX = 16.5;
  const arrowTipX = 30 * Math.min(1.25, stretch);
  const tags = `${params.modelId} ${params.motif}`.toLowerCase();
  const isPulse = tags.includes('pulse') || tags.includes('cyber') || tags.includes('star');
  const glowStr = Math.max(0.65, params.glowIntensity);
  const dpr = 3.2;

  const baseSurf = createWorldSurface(-16, arrowTipX + 16, -(limbH + 14), limbH + 14, dpr);
  const bloomSurf = createWorldSurface(-16, arrowTipX + 16, -(limbH + 14), limbH + 14, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;

  const glowCol = params.glowColor || (isPulse ? 0x00f5ff : 0xfb923c);
  const limbBase = isPulse ? 0x1e293b : 0xf5deb3;

  // --- A. Sculpted Recurve Bow Limbs + Baroque Gold Filigree ---
  for (const s of [-1, 1] as const) {
    // Limb body
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(limbBowX, 0);
    ctx.bezierCurveTo(limbBowX + 2.5, s * limbH * 0.42, 8.5, s * limbH * 0.72, -1.5, s * limbH);
    ctx.bezierCurveTo(4.2, s * limbH * 0.65, limbBowX - 4.2, s * limbH * 0.36, limbBowX - 4.5, 0);
    ctx.closePath();
    const lg = ctx.createLinearGradient(0, 0, limbBowX, s * limbH);
    lg.addColorStop(0, rgba(lighten(limbBase, 0.25), 1));
    lg.addColorStop(0.55, rgba(limbBase, 1));
    lg.addColorStop(1, rgba(darken(limbBase, 0.38), 1));
    ctx.fillStyle = lg;
    ctx.fill();
    ctx.strokeStyle = '#0f0a0e';
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.restore();

    // Glowing inlaid crystal ridge inside each bow limb
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(limbBowX - 1.5, s * 3.5);
    ctx.bezierCurveTo(limbBowX - 0.5, s * limbH * 0.42, 6.2, s * limbH * 0.68, 0.5, s * limbH * 0.88);
    ctx.strokeStyle = rgba(glowCol, 0.92);
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }

  // Baroque filigree limb sleeves & golden riser ornament
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      for (const s of [-1, 1] as const) {
        ctx.moveTo(limbBowX - 1.2, 0);
        ctx.bezierCurveTo(limbBowX + 2.2, s * limbH * 0.36, 10.5, s * limbH * 0.68, -1.5, s * limbH);
        ctx.moveTo(limbBowX + 1.5, s * 6.5);
        ctx.quadraticCurveTo(limbBowX + 6.5, s * 10.5, limbBowX + 1.5, s * 12.5);
      }
    },
    1.45,
    'gold',
  );
  drawFacetedGem(ctx, limbBowX - 1.5, 0, 3.0, 2.5, 'diamond', makeGemPalette(glowCol));
  drawFacetedGem(ctx, -0.5, -limbH + 1.5, 1.5, 1.5, 'cabochon', makeGemPalette(glowCol));
  drawFacetedGem(ctx, -0.5, limbH - 1.5, 1.5, 1.5, 'cabochon', makeGemPalette(glowCol));

  // --- B. Luminous Energy Bowstring & Nocked Crystal-Light Arrow ---
  const traceString = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(-1.0, -limbH + 1);
    c.lineTo(-8.5, 0);
    c.lineTo(-1.0, limbH - 1);
  };
  traceString(ctx);
  ctx.strokeStyle = rgba(glowCol, 0.9);
  ctx.lineWidth = 1.65;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 0.65;
  ctx.stroke();

  // Nocked crystal-plasma arrow
  ctx.save();
  ctx.strokeStyle = rgba(lighten(glowCol, 0.5), 0.96);
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-8.2, 0);
  ctx.lineTo(arrowTipX - 4, 0);
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 0.95;
  ctx.stroke();

  // Golden fletching vanes
  tracePoly(ctx, [-8.5, 0, -4.5, -3.2, -1.5, -3.2, -4.2, 0, -1.5, 3.2, -4.5, 3.2]);
  ctx.fillStyle = rgba(GOLD_BRIGHT, 0.94);
  ctx.fill();

  // Faceted crystal arrowhead
  const traceHead = (c: CanvasRenderingContext2D) => {
    tracePoly(c, [arrowTipX, 0, arrowTipX - 9.5, -4.5, arrowTipX - 6.8, 0, arrowTipX - 9.5, 4.5]);
  };
  traceHead(ctx);
  ctx.fillStyle = rgba(glowCol, 0.96);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();

  // --- C. Dedicated Feathered Optical Bloom ---
  paintVolumetricStrokeBloom(bctx, () => traceString(bctx), glowCol, lighten(glowCol, 0.5), 0xffffff, glowStr * 0.72, 1.25);
  paintVolumetricStrokeBloom(
    bctx,
    () => {
      bctx.beginPath();
      bctx.moveTo(-8.2, 0);
      bctx.lineTo(arrowTipX, 0);
    },
    glowCol,
    lighten(glowCol, 0.55),
    0xffffff,
    glowStr * 0.95,
    1.6,
  );
  drawTinyStarGlint(bctx, arrowTipX - 1.5, 0, 6.2, glowCol, 0.94);
  drawTinyStarGlint(bctx, limbBowX - 1.5, 0, 4.2, GOLD_BRIGHT, 0.78);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [
      { x: arrowTipX - 1.5, y: 0, color: glowCol, scale: 1.05 },
      { x: limbBowX - 1.5, y: 0, color: GOLD_BRIGHT, scale: 0.8 },
    ],
  };
}

/**
 * Public cached entry point for ALL W3 weapon textures (Canvas2D + PixiJS Texture).
 */
export function getBakedWeaponRelic(params: WeaponBakeParams): BakedRelicPair {
  const key = [
    'w',
    params.archetype,
    params.motif.toLowerCase(),
    params.modelId.toLowerCase(),
    params.primaryColor & 0xffffff,
    params.secondaryColor & 0xffffff,
    params.glowColor & 0xffffff,
    Math.round(clamp(params.glowIntensity, 0, 2) * 20),
    params.rarityRank,
    params.isPlasma ? 1 : 0,
    Math.round(clamp(params.lengthScale, 0.85, 1.65) * 20),
  ].join('|');

  const cached = cacheGetPair(key);
  if (cached) return cached;

  const tags = `${params.modelId} ${params.motif}`.toLowerCase();
  let baked: BakedRelicPair;

  switch (params.archetype) {
    case 'doublesaber':
      baked = paintCrystalDoublesaber(params);
      break;
    case 'flyingsword':
      baked = paintLotusFlyingSword(params);
      break;
    case 'hammer':
      baked = paintRelicWarhammer(params);
      break;
    case 'staff':
      baked = paintJeweledStaff(params);
      break;
    case 'bow':
      baked = paintJeweledBow(params);
      break;
    case 'greatsword':
      if (tags.includes('scythe') || tags.includes('abyss')) {
        baked = paintAbyssScythe(params);
      } else if (tags.includes('frost')) {
        baked = paintStandardGreatsword(params);
      } else if (tags.includes('dragon') || tags.includes('flame') || tags.includes('lava')) {
        baked = paintDragonGreatsword(params);
      } else {
        baked = paintStandardGreatsword(params);
      }
      break;
    case 'saber':
    default:
      baked = paintSaberRelic(params);
      break;
  }

  cacheSet(key, { kind: 'pair', value: baked });
  return baked;
}

/* ============================================================================
 * WING & BACK-PIECE PAINTERS (All 8 WingBakeKinds)
 * ============================================================================ */

/**
 * 1. `dragon` — Cathedral Stained-Glass Dragon Wings (Panel 1 of W3 Concept Art!):
 * Sculpted baroque antique-gold wing ribs, ruby elbow & shoulder clasps, and
 * translucent backlit ruby-to-molten-amber cathedral stained-glass mosaic cells
 * with leaded antique-gold cames & gossamer sunlit-ember wisps!
 */
function paintDragonWingHalf(
  dir: -1 | 1,
  params: WingBakeParams,
): { base: BakedRelicLayer; bloom: BakedRelicLayer } {
  const minX = dir === 1 ? -12 : -68;
  const maxX = dir === 1 ? 68 : 12;
  const minY = -48;
  const maxY = 44;
  const dpr = 3.2;

  const baseSurf = createWorldSurface(minX, maxX, minY, maxY, dpr);
  const bloomSurf = createWorldSurface(minX, maxX, minY, maxY, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const glowStr = Math.max(0.85, params.glowIntensity);

  // Key anatomical wing landmarks in local wing-pivot world space
  const shX = 0;
  const shY = 2;
  const elbowX = dir * 21;
  const elbowY = -25;
  const tip1X = dir * 50;
  const tip1Y = -21;
  const tip2X = dir * 47;
  const tip2Y = 1;
  const tip3X = dir * 37;
  const tip3Y = 19;
  const tip4X = dir * 22;
  const tip4Y = 27;
  const baseBackX = dir * 3;
  const baseBackY = 12;

  const traceMembrane = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(shX, shY);
    c.quadraticCurveTo(dir * 12, -13, elbowX, elbowY);
    c.quadraticCurveTo(dir * 36, -28, tip1X, tip1Y);
    // Scalloped concave bat/dragon webs between radiating golden ribs
    c.quadraticCurveTo(dir * 42, -9, tip2X, tip2Y);
    c.quadraticCurveTo(dir * 36, 7, tip3X, tip3Y);
    c.quadraticCurveTo(dir * 26, 15, tip4X, tip4Y);
    c.quadraticCurveTo(dir * 12, 13, baseBackX, baseBackY);
    c.closePath();
  };

  // --- A. Translucent Stained-Glass Mosaic Membrane ---
  ctx.save();
  traceMembrane(ctx);
  ctx.clip();

  // Backlit stained-glass master gradient: deep ruby top -> fiery crimson mid -> luminous amber lower scallops
  const glassBase = ctx.createLinearGradient(elbowX, elbowY, tip3X, tip4Y + 4);
  glassBase.addColorStop(0.0, '#6a0819');
  glassBase.addColorStop(0.32, '#c81d25');
  glassBase.addColorStop(0.62, '#ef541c');
  glassBase.addColorStop(0.85, '#f59e0b');
  glassBase.addColorStop(1.0, '#fde078');
  ctx.fillStyle = glassBase;
  ctx.fillRect(minX, minY, maxX - minX, maxY - minY);

  // Subdivide all 5 wing bays (including inner shoulder bay!) into 32 faceted stained-glass mosaic cells!
  const ribTargets: ReadonlyArray<[number, number]> = [
    [tip1X, tip1Y],
    [tip2X, tip2Y],
    [tip3X, tip3Y],
    [tip4X, tip4Y],
    [baseBackX, baseBackY],
    [shX, shY],
  ];
  const rng = createRng(hashString(`drg_wing_${params.primaryColor}`));

  for (let bay = 0; bay < 5; bay++) {
    const [ax, ay] = ribTargets[bay];
    const [bx, by] = ribTargets[bay + 1];
    const rings = bay < 3 ? 5 : bay === 3 ? 4 : 3;
    for (let r = 0; r < rings; r++) {
      const t0 = r / rings;
      const t1 = (r + 1) / rings;
      const jitter0 = (rng() - 0.5) * 0.06;
      const jitter1 = (rng() - 0.5) * 0.06;

      // Interpolate quad vertices radiating from elbow joint (or mid-arm for inner bays)
      const orgX = bay === 4 ? elbowX * 0.48 : bay === 3 ? elbowX * 0.72 : elbowX;
      const orgY = bay === 4 ? elbowY * 0.45 : bay === 3 ? elbowY * 0.7 : elbowY;

      const p00x = orgX + (ax - orgX) * clamp(t0 + jitter0, 0, 1);
      const p00y = orgY + (ay - orgY) * clamp(t0 + jitter0, 0, 1);
      const p10x = orgX + (ax - orgX) * clamp(t1 + jitter1, 0, 1);
      const p10y = orgY + (ay - orgY) * clamp(t1 + jitter1, 0, 1);
      const p11x = orgX + (bx - orgX) * clamp(t1 - jitter0, 0, 1);
      const p11y = orgY + (by - orgY) * clamp(t1 - jitter0, 0, 1);
      const p01x = orgX + (bx - orgX) * clamp(t0 - jitter1, 0, 1);
      const p01y = orgY + (by - orgY) * clamp(t0 - jitter1, 0, 1);

      // Compute warm ruby -> vermilion -> sunlit amber hue per stained-glass cell
      const warmth = clamp(t0 * 0.62 + bay * 0.14 + (rng() - 0.5) * 0.16, 0, 1);
      const cellCol =
        warmth < 0.45
          ? mixHex(0x880b20, 0xe1262c, warmth / 0.45)
          : warmth < 0.78
            ? mixHex(0xe1262c, 0xf97316, (warmth - 0.45) / 0.33)
            : mixHex(0xf97316, 0xfde066, (warmth - 0.78) / 0.22);

      // Paint beveled stained-glass cell gradient (top-left bright translucency -> bottom-right deep tint)
      tracePoly(ctx, [p00x, p00y, p10x, p10y, p11x, p11y, p01x, p01y]);
      const cellGrad = ctx.createLinearGradient(p00x, p00y, p11x, p11y);
      cellGrad.addColorStop(0.0, rgba(lighten(cellCol, 0.34), 0.92));
      cellGrad.addColorStop(0.5, rgba(cellCol, 0.88));
      cellGrad.addColorStop(1.0, rgba(darken(cellCol, 0.32), 0.92));
      ctx.fillStyle = cellGrad;
      ctx.fill();

      // Subtle inner crystal catchlight
      ctx.strokeStyle = rgba(lighten(cellCol, 0.6), 0.36);
      ctx.lineWidth = 0.55;
      ctx.stroke();

      // Cathedral leaded antique-gold dividing came (crisp contrast against backlit ruby-amber glass!)
      ctx.strokeStyle = 'rgba(30, 9, 3, 0.92)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.strokeStyle = rgba(GOLD_ANTIQUE, 0.62);
      ctx.lineWidth = 0.46;
      ctx.stroke();
    }
  }

  // Sunlit glowing subsurface hotspot along lower amber scallops
  const subGlow = ctx.createRadialGradient(dir * 34, 8, 2, dir * 32, 6, 24);
  subGlow.addColorStop(0, 'rgba(255, 232, 148, 0.34)');
  subGlow.addColorStop(0.55, 'rgba(255, 130, 32, 0.16)');
  subGlow.addColorStop(1, 'rgba(255, 80, 20, 0)');
  ctx.fillStyle = subGlow;
  ctx.fillRect(minX, minY, maxX - minX, maxY - minY);
  ctx.restore();

  // Outer scalloped stained-glass antique-gold trim
  traceMembrane(ctx);
  ctx.strokeStyle = rgba(GOLD_INK, 0.92);
  ctx.lineWidth = 1.85;
  ctx.stroke();
  ctx.strokeStyle = rgba(GOLD_ANTIQUE, 0.85);
  ctx.lineWidth = 0.78;
  ctx.stroke();

  // --- B. Radiating Sculpted Antique-Gold Filigree Wing Ribs ---
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(elbowX, elbowY);
      ctx.quadraticCurveTo(dir * 36, -12, tip2X, tip2Y);
      ctx.moveTo(elbowX, elbowY);
      ctx.quadraticCurveTo(dir * 31, -2, tip3X, tip3Y);
      ctx.moveTo(elbowX * 0.88, elbowY * 0.82);
      ctx.quadraticCurveTo(dir * 21, 5, tip4X, tip4Y);
    },
    1.55,
    'gold',
  );

  // --- C. Heavy Baroque Leading Wing-Arm Bone, Scrollwork & Elbow Talon ---
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(shX, shY);
      ctx.quadraticCurveTo(dir * 12, -13, elbowX, elbowY);
      ctx.quadraticCurveTo(dir * 36, -28, tip1X, tip1Y);
      // Tall curved baroque elbow talon spike
      ctx.moveTo(elbowX - dir * 2.5, elbowY + 1.5);
      ctx.quadraticCurveTo(elbowX - dir * 1.5, elbowY - 9.5, elbowX + dir * 2.5, elbowY - 12.5);
      ctx.quadraticCurveTo(elbowX + dir * 3.8, elbowY - 5.5, elbowX + dir * 3.2, elbowY + 1.2);
      // Decorative gothic filigree scrolls arching along leading arm
      ctx.moveTo(dir * 6, -4.5);
      ctx.bezierCurveTo(dir * 8, -11, dir * 14, -13, dir * 14.5, -18);
      ctx.moveTo(dir * 28, -25.5);
      ctx.bezierCurveTo(dir * 34, -30.5, dir * 40, -28.5, dir * 43, -24.5);
    },
    2.55,
    'gold',
  );

  // Multifaceted pigeon-blood ruby clasps at shoulder socket & wing elbow!
  const rubyPal: GemPalette = {
    deep: RUBY_DEEP,
    mid: RUBY_MID,
    bright: RUBY_FIRE,
    spec: RUBY_SPEC,
  };
  drawFacetedGem(ctx, elbowX, elbowY + 1.5, 3.2, 2.5, 'lozenge', rubyPal, dir * -0.4);
  drawFacetedGem(ctx, dir * 4.5, 0.5, 3.0, 2.4, 'diamond', rubyPal, dir * 0.25);

  // --- D. Dedicated Edge-Focused Sunlit-Ember Bloom & Gossamer Wisps ---
  // Gentle backlit atmospheric aura + carve interior so cathedral lead cames & ruby glass stay sharp!
  paintVolumetricFillBloom(bctx, () => traceMembrane(bctx), 0xe64112, 0xf59e0b, glowStr * 0.22);
  carveBloomInterior(bctx, () => traceMembrane(bctx), 0.74);
  paintVolumetricStrokeBloom(
    bctx,
    () => {
      bctx.beginPath();
      bctx.moveTo(tip1X, tip1Y);
      bctx.quadraticCurveTo(dir * 42, -9, tip2X, tip2Y);
      bctx.quadraticCurveTo(dir * 36, 7, tip3X, tip3Y);
      bctx.quadraticCurveTo(dir * 26, 15, tip4X, tip4Y);
    },
    0xf95a18,
    0xf59e0b,
    0xffe9a3,
    glowStr * 0.56,
    1.35,
  );
  // Silky ember wisps trailing off the glowing amber wing tips (matching Panel 1!)
  drawGossamerWisp(
    bctx,
    tip2X,
    tip2Y,
    dir * 55,
    10,
    dir * 48,
    24,
    dir * 33,
    33,
    0xff7b1a,
    0xfef08a,
    2.4,
    0.55,
  );
  drawGossamerWisp(
    bctx,
    elbowX,
    elbowY - 3,
    dir * 35,
    -36,
    dir * 54,
    -30,
    dir * 57,
    -15,
    0xf59e0b,
    0xfff3c4,
    1.8,
    0.42,
  );
  drawTinyStarGlint(bctx, elbowX, elbowY + 1.5, 4.2, 0xff8a65, 0.72);
  drawTinyStarGlint(bctx, tip1X, tip1Y, 4.0, 0xfef08a, 0.72);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
  };
}

/**
 * 2. `cyber` — Prismatic Crystal-Feather Light-Wings (Panel 2 of W3 Concept Art!):
 * Gilded baroque astrolabe shoulder arch studded with moonstone-sapphire orbs
 * fanning into 3 overlapping tiers of sharply faceted iridescent crystal-glass
 * feathers glowing with cyan-sapphire & orchid-amethyst caustics!
 */
function paintCyberCrystalWingHalf(
  dir: -1 | 1,
  params: WingBakeParams,
): { base: BakedRelicLayer; bloom: BakedRelicLayer } {
  const minX = dir === 1 ? -12 : -72;
  const maxX = dir === 1 ? 72 : 12;
  const minY = -44;
  const maxY = 50;
  const dpr = 3.2;

  const baseSurf = createWorldSurface(minX, maxX, minY, maxY, dpr);
  const bloomSurf = createWorldSurface(minX, maxX, minY, maxY, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const glowStr = Math.max(0.88, params.glowIntensity);

  const cyanCol = params.primaryColor || 0x00f5ff;
  const orchidCol = params.secondaryColor || 0xc084fc;

  interface FeatherSpec {
    ox: number;
    oy: number;
    angle: number;
    len: number;
    w: number;
    irid: number; // 0 = glacier cyan, 1 = royal orchid-violet
  }

  // 3 overlapping tiers of crystal prism feathers fanning gracefully from the golden arch
  const backFeathers: FeatherSpec[] = [
    { ox: 20, oy: -20, angle: -0.26, len: 36, w: 5.4, irid: 0.08 },
    { ox: 21, oy: -15, angle: 0.02, len: 39, w: 5.6, irid: 0.22 },
    { ox: 20, oy: -9, angle: 0.28, len: 40, w: 5.5, irid: 0.42 },
    { ox: 18, oy: -3, angle: 0.54, len: 39, w: 5.3, irid: 0.64 },
    { ox: 15, oy: 3, angle: 0.78, len: 36, w: 5.0, irid: 0.84 },
    { ox: 11, oy: 8, angle: 1.02, len: 30, w: 4.5, irid: 0.96 },
  ];
  const midFeathers: FeatherSpec[] = [
    { ox: 17, oy: -17, angle: -0.1, len: 28, w: 4.9, irid: 0.14 },
    { ox: 16, oy: -10, angle: 0.2, len: 30, w: 5.0, irid: 0.36 },
    { ox: 14, oy: -3, angle: 0.48, len: 29, w: 4.8, irid: 0.58 },
    { ox: 11, oy: 3, angle: 0.76, len: 26, w: 4.5, irid: 0.8 },
    { ox: 8, oy: 8, angle: 1.04, len: 21, w: 4.0, irid: 0.92 },
  ];
  const covertFeathers: FeatherSpec[] = [
    { ox: 14, oy: -14, angle: 0.08, len: 18, w: 4.2, irid: 0.06 },
    { ox: 12, oy: -7, angle: 0.38, len: 19, w: 4.2, irid: 0.28 },
    { ox: 9, oy: -1, angle: 0.66, len: 18, w: 4.0, irid: 0.52 },
    { ox: 6, oy: 4, angle: 0.94, len: 15, w: 3.6, irid: 0.74 },
  ];

  const drawCrystalFeather = (f: FeatherSpec, tierBoost: number) => {
    const colA = mixHex(cyanCol, 0x93c5fd, f.irid * 0.7);
    const colB = mixHex(0x7dd3fc, orchidCol, clamp(f.irid * 1.15, 0, 1));
    const colDeep = mixHex(0x1d4ed8, 0x7e22ce, f.irid);

    ctx.save();
    ctx.translate(dir * f.ox, f.oy);
    ctx.rotate(dir === 1 ? f.angle : Math.PI - f.angle);

    // Cut crystal-prism diamond-lance feather silhouette
    const tracePrism = (c: CanvasRenderingContext2D) => {
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(f.len * 0.22, -f.w * 0.85);
      c.lineTo(f.len * 0.72, -f.w * 0.65);
      c.lineTo(f.len, 0);
      c.lineTo(f.len * 0.72, f.w * 0.65);
      c.lineTo(f.len * 0.22, f.w * 0.85);
      c.closePath();
    };

    tracePrism(ctx);
    ctx.save();
    ctx.clip();

    // Jewel-saturated iridescent crystal glass fill (distinct cyan -> sapphire -> periwinkle -> orchid!)
    const fg = ctx.createLinearGradient(0, -f.w, f.len, f.w);
    fg.addColorStop(0.0, rgba(lighten(colA, 0.3), 0.92 + tierBoost * 0.05));
    fg.addColorStop(0.38, rgba(mixHex(colA, colDeep, 0.25), 0.9));
    fg.addColorStop(0.75, rgba(colB, 0.92));
    fg.addColorStop(1.0, rgba(lighten(colB, 0.42), 0.96));
    ctx.fillStyle = fg;
    ctx.fillRect(-1, -f.w - 1, f.len + 2, f.w * 2 + 2);

    // Split top & bottom crystal bevel facets (crisp 3D sapphire/amethyst shadow contrast!)
    tracePoly(ctx, [0, 0, f.len * 0.22, -f.w * 0.85, f.len * 0.72, -f.w * 0.65, f.len, 0]);
    ctx.fillStyle = rgba(0xe0f7ff, 0.32);
    ctx.fill();

    tracePoly(ctx, [0, 0, f.len * 0.22, f.w * 0.85, f.len * 0.72, f.w * 0.65, f.len, 0]);
    ctx.fillStyle = rgba(darken(colDeep, 0.35), 0.48);
    ctx.fill();

    // Diagonal internal prism facet reflections
    tracePoly(ctx, [f.len * 0.28, -f.w * 0.72, f.len * 0.58, -f.w * 0.2, f.len * 0.42, f.w * 0.55]);
    ctx.fillStyle = rgba(0xffffff, 0.22);
    ctx.fill();
    tracePoly(ctx, [f.len * 0.55, 0, f.len * 0.82, -f.w * 0.35, f.len * 0.72, f.w * 0.48]);
    ctx.fillStyle = rgba(orchidCol, 0.34);
    ctx.fill();

    // Delicate icy-white crystal quill ridge
    ctx.strokeStyle = 'rgba(235, 252, 255, 0.76)';
    ctx.lineWidth = 0.68;
    ctx.beginPath();
    ctx.moveTo(1.5, 0);
    ctx.lineTo(f.len - 1.5, 0);
    ctx.stroke();
    ctx.restore();

    // Subtle dark sapphire separation contour + crisp refractive glass rim so every feather reads individually!
    tracePrism(ctx);
    ctx.strokeStyle = rgba(darken(colDeep, 0.48), 0.62);
    ctx.lineWidth = 1.15;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(224, 248, 255, 0.82)';
    ctx.lineWidth = 0.55;
    ctx.stroke();
    ctx.restore();
  };

  for (const f of backFeathers) drawCrystalFeather(f, 0);
  for (const f of midFeathers) drawCrystalFeather(f, 0.5);
  for (const f of covertFeathers) drawCrystalFeather(f, 1.0);

  // Cohesive translucent prismatic outer caustic haze (replaces 15x stacked white feather strokes!)
  bctx.save();
  bctx.globalCompositeOperation = 'lighter';
  const upperHaze = bctx.createRadialGradient(dir * 38, -14, 2, dir * 38, -12, 26);
  upperHaze.addColorStop(0.0, rgba(cyanCol, 0.28 * Math.min(1, glowStr)));
  upperHaze.addColorStop(0.55, rgba(0x38bdf8, 0.14 * Math.min(1, glowStr)));
  upperHaze.addColorStop(1.0, rgba(cyanCol, 0));
  bctx.fillStyle = upperHaze;
  bctx.fillRect(minX, minY, maxX - minX, maxY - minY);

  const lowerHaze = bctx.createRadialGradient(dir * 34, 18, 2, dir * 32, 16, 26);
  lowerHaze.addColorStop(0.0, rgba(orchidCol, 0.28 * Math.min(1, glowStr)));
  lowerHaze.addColorStop(0.55, rgba(0xa855f7, 0.13 * Math.min(1, glowStr)));
  lowerHaze.addColorStop(1.0, rgba(orchidCol, 0));
  bctx.fillStyle = lowerHaze;
  bctx.fillRect(minX, minY, maxX - minX, maxY - minY);
  bctx.restore();

  // Gentle feather-tip caustic glints along outer primary feather tips only
  for (const f of backFeathers) {
    const rad = dir === 1 ? f.angle : Math.PI - f.angle;
    const tx = dir * f.ox + Math.cos(rad) * f.len;
    const ty = f.oy + Math.sin(rad) * f.len;
    const tipCol = mixHex(cyanCol, orchidCol, f.irid);
    drawTinyStarGlint(bctx, tx, ty, 3.2, tipCol, 0.62);
  }

  // --- B. Baroque Antique-Gold Astrolabe Shoulder Arch & Moonstone Orbs ---
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.bezierCurveTo(dir * 9, 4, dir * 18, -8, dir * 23, -24);
      ctx.bezierCurveTo(dir * 25.5, -30, dir * 21, -33, dir * 17.5, -28.5);
      // Parallel filigree inner curve & scrolling filigree curls
      ctx.moveTo(dir * 2.5, 1.5);
      ctx.bezierCurveTo(dir * 10, -1, dir * 15, -10, dir * 18.5, -21);
      ctx.moveTo(dir * 8, -3);
      ctx.quadraticCurveTo(dir * 15, -7, dir * 13, -12);
    },
    2.45,
    'gold',
  );

  const moonstonePal: GemPalette = {
    deep: SAPPHIRE_DEEP,
    mid: 0x60a5fa,
    bright: 0xa5f3fc,
    spec: 0xffffff,
  };
  drawFacetedGem(ctx, dir * 4.5, 1.5, 3.6, 3.6, 'cabochon', moonstonePal);
  drawFacetedGem(ctx, dir * 19.5, -20.5, 3.3, 3.3, 'cabochon', moonstonePal);

  // Dreamy astral gossamer wisps + star-dust on bloom canvas
  drawGossamerWisp(
    bctx,
    dir * 24,
    -24,
    dir * 48,
    -28,
    dir * 58,
    -4,
    dir * 48,
    22,
    cyanCol,
    0xffffff,
    2.4,
    0.58,
  );
  drawGossamerWisp(
    bctx,
    dir * 14,
    12,
    dir * 34,
    30,
    dir * 50,
    28,
    dir * 52,
    8,
    orchidCol,
    0xf5d0fe,
    2.2,
    0.54,
  );

  const starRng = createRng(hashString(`cyber_w_${params.primaryColor}`));
  for (let i = 0; i < 8; i++) {
    const sx = dir * (16 + starRng() * 38);
    const sy = -24 + starRng() * 54;
    drawTinyStarGlint(bctx, sx, sy, 1.6 + starRng() * 2.2, i % 2 === 0 ? cyanCol : orchidCol, 0.78);
  }
  drawTinyStarGlint(bctx, dir * 19.5, -20.5, 4.8, 0xa5f3fc, 0.85);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
  };
}

/**
 * 3. `lotus` (`isHalo: true`) — Opulent Royal Nine-Sword Bagua Halo (Panel 3!):
 * Openwork antique-gold filigree Bagua mandala studded with luminous jade cabochons,
 * encircled radially by 9 translucent crystal-jade & gold-filigree lotus swords
 * linked by a whisper-soft celadon gossamer halo ring!
 */
function paintLotusBaguaHalo(
  params: WingBakeParams,
): { base: BakedRelicLayer; bloom: BakedRelicLayer } {
  const half = 60;
  const dpr = 3.0;
  const baseSurf = createWorldSurface(-half, half, -half, half, dpr);
  const bloomSurf = createWorldSurface(-half, half, -half, half, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const glowStr = Math.max(0.88, params.glowIntensity);

  const jadeMain = params.primaryColor || JADE_MID;
  const jadePal: GemPalette = {
    deep: JADE_DEEP,
    mid: jadeMain,
    bright: JADE_LIGHT,
    spec: JADE_SPEC,
  };

  // --- A. Translucent celadon-emerald mandala disc & rich dark-jade enamel ring band ---
  const innerAura = ctx.createRadialGradient(0, 0, 2, 0, 0, 36);
  innerAura.addColorStop(0.0, rgba(JADE_LIGHT, 0.45));
  innerAura.addColorStop(0.52, rgba(jadeMain, 0.28));
  innerAura.addColorStop(0.84, rgba(JADE_DEEP, 0.16));
  innerAura.addColorStop(1.0, rgba(jadeMain, 0));
  ctx.fillStyle = innerAura;
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, TWO_PI);
  ctx.fill();

  // Deep translucent imperial-jade enamel ring behind golden openwork filigree for crisp jewelry contrast
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, 29.0, 0, TWO_PI);
  ctx.arc(0, 0, 11.8, 0, TWO_PI, true);
  ctx.fillStyle = 'rgba(7, 38, 33, 0.8)';
  ctx.fill();
  ctx.restore();

  // --- B. Concentric Openwork Baroque Gold Filigree Bagua Mandala Rings ---
  // Outer and inner filigree rings
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.arc(0, 0, 29.0, 0, TWO_PI);
      ctx.moveTo(19.5, 0);
      ctx.arc(0, 0, 19.5, 0, TWO_PI);
      ctx.moveTo(11.8, 0);
      ctx.arc(0, 0, 11.8, 0, TWO_PI);
    },
    1.8,
    'gold',
  );

  // Inner sacred interlocking Bagua star / geometric lotus lattice
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i <= 3; i++) {
          const a = (pass * TWO_PI) / 9 + (i * TWO_PI) / 3 - Math.PI * 0.5;
          const px = Math.cos(a) * 18.8;
          const py = Math.sin(a) * 18.8;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
      }
      // Delicate scrolling lotus petals linking middle ring
      for (let i = 0; i < 9; i++) {
        const a0 = (i / 9) * TWO_PI - Math.PI * 0.5;
        const a1 = ((i + 0.5) / 9) * TWO_PI - Math.PI * 0.5;
        const a2 = ((i + 1) / 9) * TWO_PI - Math.PI * 0.5;
        ctx.moveTo(Math.cos(a0) * 20.5, Math.sin(a0) * 20.5);
        ctx.quadraticCurveTo(
          Math.cos(a1) * 27.8,
          Math.sin(a1) * 27.8,
          Math.cos(a2) * 20.5,
          Math.sin(a2) * 20.5,
        );
      }
    },
    1.05,
    'gold',
  );

  // 9 Luminous Imperial-Jade Cabochon Pearls studded symmetrically in middle ring!
  const SWORDS = 9;
  for (let i = 0; i < SWORDS; i++) {
    const a = ((i + 0.5) / SWORDS) * TWO_PI - Math.PI * 0.5;
    drawFacetedGem(ctx, Math.cos(a) * 24.2, Math.sin(a) * 24.2, 3.0, 3.0, 'cabochon', jadePal);
  }

  // Central large luminous imperial-jade cabochon medallion
  drawFacetedGem(ctx, 0, 0, 7.6, 7.6, 'cabochon', jadePal);

  // --- C. Whisper-Thin Delicate Celadon Hairline Behind the 9 Immortal Swords ---
  ctx.save();
  ctx.strokeStyle = rgba(JADE_LIGHT, 0.34);
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.arc(0, 0, 38.2, 0, TWO_PI);
  ctx.stroke();
  ctx.restore();

  // --- D. 9 Miniature Translucent Crystal-Jade & Gold-Filigree Lotus Swords ---
  for (let i = 0; i < SWORDS; i++) {
    const a = (i / SWORDS) * TWO_PI - Math.PI * 0.5;
    ctx.save();
    ctx.rotate(a);

    // Tiny golden lotus hilt & sweeping crossguard seated on outer mandala rim (r = 26..31)
    strokeFiligree(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(26.2, 0);
        ctx.lineTo(31.2, 0);
        ctx.moveTo(30.2, -4.4);
        ctx.quadraticCurveTo(32.5, 0, 30.2, 4.4);
      },
      1.15,
      'gold',
    );
    drawFacetedGem(ctx, 30.8, 0, 1.35, 1.35, 'cabochon', jadePal);

    // Translucent beveled crystal-jade mini sword blade (r = 31.5..49.5)
    const traceMiniBlade = (c: CanvasRenderingContext2D) => {
      tracePoly(c, [31.5, -2.5, 44.0, -1.9, 49.5, 0, 44.0, 1.9, 31.5, 2.5]);
    };
    ctx.save();
    traceMiniBlade(ctx);
    ctx.clip();
    const bg = ctx.createLinearGradient(31.5, -2.6, 49.5, 2.6);
    bg.addColorStop(0.0, rgba(0xa7f3d0, 0.96));
    bg.addColorStop(0.45, rgba(0x1fb394, 0.96));
    bg.addColorStop(0.78, rgba(0x0c6b5a, 0.96));
    bg.addColorStop(1.0, rgba(JADE_LIGHT, 0.98));
    ctx.fillStyle = bg;
    ctx.fillRect(31, -3.5, 20, 7);
    ctx.strokeStyle = 'rgba(232, 255, 248, 0.85)';
    ctx.lineWidth = 0.62;
    ctx.beginPath();
    ctx.moveTo(32, 0);
    ctx.lineTo(48.5, 0);
    ctx.stroke();
    ctx.restore();

    traceMiniBlade(ctx);
    ctx.strokeStyle = rgba(JADE_DEEP, 0.85);
    ctx.lineWidth = 0.72;
    ctx.stroke();
    ctx.restore();

    // Soft tip-focused celadon bloom on outer portion of each mini sword blade (zero white-out!)
    bctx.save();
    bctx.rotate(a);
    paintVolumetricStrokeBloom(
      bctx,
      () => {
        bctx.beginPath();
        bctx.moveTo(35.5, 0);
        bctx.lineTo(49.5, 0);
      },
      jadeMain,
      JADE_LIGHT,
      JADE_SPEC,
      glowStr * 0.36,
      1.15,
    );
    bctx.restore();
  }

  // --- E. Delicate Translucent Celadon Atmospheric Halo Mist (NO harsh white ring over gold Bagua!) ---
  bctx.save();
  bctx.globalCompositeOperation = 'lighter';
  const ringMist = bctx.createRadialGradient(0, 0, 26, 0, 0, 50);
  ringMist.addColorStop(0.0, rgba(jadeMain, 0.0));
  ringMist.addColorStop(0.32, rgba(jadeMain, 0.14 * Math.min(1, glowStr)));
  ringMist.addColorStop(0.52, rgba(JADE_LIGHT, 0.24 * Math.min(1, glowStr)));
  ringMist.addColorStop(0.74, rgba(jadeMain, 0.12 * Math.min(1, glowStr)));
  ringMist.addColorStop(1.0, rgba(jadeMain, 0.0));
  bctx.fillStyle = ringMist;
  bctx.beginPath();
  bctx.arc(0, 0, 50, 0, TWO_PI);
  bctx.fill();
  bctx.restore();

  // Dainty pinpoint celestial glints around outer halo
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TWO_PI + 0.25;
    drawTinyStarGlint(bctx, Math.cos(a) * 43, Math.sin(a) * 43, 2.7, i % 2 === 0 ? JADE_LIGHT : GOLD_SPECULAR, 0.72);
  }
  drawTinyStarGlint(bctx, 0, -49, 4.2, JADE_SPEC, 0.84);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
  };
}

/**
 * 4. `thunder` — Asgardian Valkyrie Storm-Crystal & Gold-Filigree Wings:
 */
function paintThunderWingHalf(
  dir: -1 | 1,
  params: WingBakeParams,
): { base: BakedRelicLayer; bloom: BakedRelicLayer } {
  const minX = dir === 1 ? -10 : -62;
  const maxX = dir === 1 ? 62 : 10;
  const minY = -38;
  const maxY = 42;
  const dpr = 3.2;

  const baseSurf = createWorldSurface(minX, maxX, minY, maxY, dpr);
  const bloomSurf = createWorldSurface(minX, maxX, minY, maxY, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const glowStr = Math.max(0.85, params.glowIntensity);

  const stormCol = params.primaryColor || 0x4f46e5;
  const boltCol = params.secondaryColor || 0xfacc15;
  const glowCol = params.glowColor || 0x818cf8;

  // 5 dramatic overlapping Valkyrie storm-crystal armored wing blades
  const blades: ReadonlyArray<{ pts: readonly number[]; tint: number }> = [
    { pts: [dir * 12, -14, dir * 52, -26, dir * 44, -10, dir * 16, -4], tint: 0.2 },
    { pts: [dir * 13, -7, dir * 50, -10, dir * 40, 4, dir * 14, 3], tint: 0.05 },
    { pts: [dir * 11, 1, dir * 43, 6, dir * 32, 18, dir * 10, 10], tint: -0.1 },
    { pts: [dir * 8, 7, dir * 33, 18, dir * 21, 29, dir * 5, 16], tint: -0.2 },
    { pts: [dir * 4, 12, dir * 20, 27, dir * 9, 34, dir * 1, 20], tint: -0.28 },
  ];

  for (let i = 0; i < blades.length; i++) {
    const b = blades[i];
    ctx.save();
    tracePoly(ctx, b.pts);
    ctx.clip();
    const bg = ctx.createLinearGradient(dir * 8, -22, dir * 48, 28);
    bg.addColorStop(0, rgba(lighten(stormCol, 0.25 + b.tint), 0.96));
    bg.addColorStop(0.55, rgba(darken(stormCol, 0.25), 0.96));
    bg.addColorStop(1, rgba(0x1e1b4b, 0.98));
    ctx.fillStyle = bg;
    ctx.fillRect(minX, minY, maxX - minX, maxY - minY);

    // Crackling inlaid gold-white Nordic lightning vein down each feather blade!
    const x0 = b.pts[0];
    const y0 = b.pts[1] + 4;
    const x1 = b.pts[2];
    const y1 = b.pts[3];
    const mx = (x0 + x1) * 0.5;
    const my = (y0 + y1) * 0.5;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(mx - dir * 3, my + 2.5);
    ctx.lineTo(mx + dir * 2, my - 2.0);
    ctx.lineTo(x1 - dir * 3, y1 + 1);
    ctx.strokeStyle = rgba(boltCol, 0.94);
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 0.65;
    ctx.stroke();
    ctx.restore();

    // Antique-gold bevel border around each storm blade
    tracePoly(ctx, b.pts);
    ctx.strokeStyle = rgba(GOLD_INK, 0.92);
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.strokeStyle = rgba(GOLD_BRIGHT, 0.85);
    ctx.lineWidth = 0.72;
    ctx.stroke();

    // Soft electric bloom on bloom canvas
    paintVolumetricStrokeBloom(
      bctx,
      () => {
        bctx.beginPath();
        bctx.moveTo(b.pts[0], b.pts[1] + 4);
        bctx.lineTo(b.pts[2], b.pts[3]);
      },
      glowCol,
      boltCol,
      0xffffff,
      glowStr * 0.65,
      1.6,
    );
  }

  // Sculpted Valkyrie golden filigree shoulder arch + Star-Sapphire clasp
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.bezierCurveTo(dir * 10, -4, dir * 18, -16, dir * 25, -27);
      ctx.lineTo(dir * 49, -25);
      ctx.moveTo(dir * 6, 0);
      ctx.quadraticCurveTo(dir * 16, -8, dir * 21, -20);
    },
    2.4,
    'gold',
  );
  drawFacetedGem(ctx, dir * 16, -14, 3.2, 2.8, 'octagon', {
    deep: SAPPHIRE_DEEP,
    mid: glowCol,
    bright: SAPPHIRE_CYAN,
    spec: 0xffffff,
  });

  drawGossamerWisp(
    bctx,
    dir * 20,
    -24,
    dir * 45,
    -32,
    dir * 54,
    -8,
    dir * 42,
    18,
    glowCol,
    boltCol,
    2.1,
    0.58,
  );
  drawTinyStarGlint(bctx, dir * 16, -14, 4.6, SAPPHIRE_CYAN, 0.85);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
  };
}

/**
 * 5. `abyss` — Gothic Obsidian-Amethyst Stained-Crystal Reaper Wings:
 */
function paintAbyssWingHalf(
  dir: -1 | 1,
  params: WingBakeParams,
): { base: BakedRelicLayer; bloom: BakedRelicLayer } {
  const minX = dir === 1 ? -10 : -62;
  const maxX = dir === 1 ? 62 : 10;
  const minY = -42;
  const maxY = 42;
  const dpr = 3.2;

  const baseSurf = createWorldSurface(minX, maxX, minY, maxY, dpr);
  const bloomSurf = createWorldSurface(minX, maxX, minY, maxY, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const glowStr = Math.max(0.82, params.glowIntensity);

  const voidCol = params.glowColor || 0xa855f7;
  const crimson = params.secondaryColor || 0xf43f5e;
  const elbowX = dir * 19;
  const elbowY = -23;

  const traceMembrane = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(0, 1);
    c.lineTo(elbowX, elbowY);
    c.lineTo(dir * 48, -20);
    c.quadraticCurveTo(dir * 38, -6, dir * 43, 6);
    c.quadraticCurveTo(dir * 30, 8, dir * 32, 21);
    c.quadraticCurveTo(dir * 19, 13, dir * 16, 27);
    c.quadraticCurveTo(dir * 7, 14, dir * 2, 12);
    c.closePath();
  };

  ctx.save();
  traceMembrane(ctx);
  ctx.clip();

  const vg = ctx.createLinearGradient(0, -24, dir * 46, 26);
  vg.addColorStop(0.0, '#12051f');
  vg.addColorStop(0.45, '#2e0b54');
  vg.addColorStop(0.78, rgba(voidCol, 0.88));
  vg.addColorStop(1.0, rgba(crimson, 0.94));
  ctx.fillStyle = vg;
  ctx.fillRect(minX, minY, maxX - minX, maxY - minY);

  // Stained obsidian-amethyst crystal shards
  const rng = createRng(hashString(`abyss_w_${params.primaryColor}`));
  for (let i = 0; i < 16; i++) {
    const fx = dir * (6 + rng() * 36);
    const fy = -18 + rng() * 40;
    tracePoly(ctx, [fx, fy - 4, fx + dir * 9, fy + 1, fx + dir * 2, fy + 7, fx - dir * 5, fy + 2]);
    ctx.fillStyle = i % 3 === 0 ? rgba(crimson, 0.34) : rgba(voidCol, 0.28);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 6, 36, 0.85)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }
  ctx.restore();

  traceMembrane(ctx);
  ctx.strokeStyle = rgba(voidCol, 0.86);
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Twisted dark-gold gothic thorn filigree bones + crimson soul ruby!
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(0, 1);
      ctx.lineTo(elbowX, elbowY);
      ctx.lineTo(dir * 48, -20);
      ctx.moveTo(elbowX, elbowY);
      ctx.lineTo(dir * 43, 6);
      ctx.moveTo(elbowX, elbowY);
      ctx.lineTo(dir * 32, 21);
      ctx.moveTo(elbowX - dir * 2, elbowY);
      ctx.lineTo(elbowX + dir * 3, elbowY - 11);
    },
    2.1,
    'darkgold',
  );
  drawFacetedGem(ctx, elbowX, elbowY + 1, 3.0, 2.4, 'diamond', makeGemPalette(crimson));

  paintVolumetricStrokeBloom(bctx, () => traceMembrane(bctx), voidCol, crimson, 0xfda4af, glowStr * 0.85, 1.7);
  drawGossamerWisp(
    bctx,
    dir * 42,
    6,
    dir * 46,
    22,
    dir * 28,
    34,
    dir * 12,
    33,
    voidCol,
    crimson,
    2.3,
    0.58,
  );
  drawTinyStarGlint(bctx, elbowX, elbowY + 1, 4.4, crimson, 0.82);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
  };
}

/**
 * 6. `royal_gold` — Sovereign Velvet, Baroque Gold Filigree & Jeweled Mantle:
 * Overlapping billowing imperial crimson-gold velvet wing-mantle halves framed
 * in heavy openwork gold embroidery and studded with faceted royal jewels!
 */
function paintRoyalGoldMantleHalf(
  dir: -1 | 1,
  params: WingBakeParams,
): { base: BakedRelicLayer; bloom: BakedRelicLayer } {
  const minX = dir === 1 ? -14 : -48;
  const maxX = dir === 1 ? 48 : 14;
  const minY = -20;
  const maxY = 48;
  const dpr = 3.2;

  const baseSurf = createWorldSurface(minX, maxX, minY, maxY, dpr);
  const bloomSurf = createWorldSurface(minX, maxX, minY, maxY, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const glowStr = Math.max(0.65, params.glowIntensity);

  const traceMantle = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(-dir * 7, -5);
    c.quadraticCurveTo(dir * 8, -9, dir * 18, -4);
    c.bezierCurveTo(dir * 32, 6, dir * 38, 20, dir * 34, 33);
    c.quadraticCurveTo(dir * 21, 39, dir * 9, 37);
    c.quadraticCurveTo(0, 41, -dir * 7, 36);
    c.closePath();
  };

  ctx.save();
  traceMantle(ctx);
  ctx.clip();

  // Lush imperial crimson-burgundy velvet folds gradient
  const velvet = ctx.createLinearGradient(0, -8, dir * 34, 38);
  velvet.addColorStop(0.0, '#b91c1c');
  velvet.addColorStop(0.35, '#88131d');
  velvet.addColorStop(0.7, '#5c0912');
  velvet.addColorStop(1.0, '#991b1b');
  ctx.fillStyle = velvet;
  ctx.fillRect(minX, minY, maxX - minX, maxY - minY);

  // Soft velvet drapery highlights
  for (let i = 0; i < 3; i++) {
    const fx = dir * (4 + i * 9);
    const fold = ctx.createLinearGradient(fx - dir * 3, 0, fx + dir * 4, 32);
    fold.addColorStop(0, 'rgba(255, 226, 178, 0.22)');
    fold.addColorStop(0.5, 'rgba(220, 38, 38, 0.14)');
    fold.addColorStop(1, 'rgba(20, 4, 6, 0.32)');
    ctx.fillStyle = fold;
    tracePoly(ctx, [fx - dir * 2, -4, fx + dir * 4, -2, fx + dir * 10, 36, fx + dir * 1, 37]);
    ctx.fill();
  }

  // Subtle woven golden damask diamond embroidery across velvet
  ctx.strokeStyle = rgba(GOLD_BRIGHT, 0.18);
  ctx.lineWidth = 0.55;
  for (let x = -4; x <= 34; x += 6) {
    ctx.beginPath();
    ctx.moveTo(dir * x, -6);
    ctx.lineTo(dir * (x + 10), 40);
    ctx.moveTo(dir * (x + 10), -6);
    ctx.lineTo(dir * x, 40);
    ctx.stroke();
  }
  ctx.restore();

  // Heavy opulent baroque antique-gold filigree hem & epaulette border
  strokeFiligree(
    ctx,
    () => {
      traceMantle(ctx);
      // Inner baroque embroidery scrollwork near lower hem
      ctx.moveTo(dir * 2, 30);
      ctx.bezierCurveTo(dir * 12, 24, dir * 22, 34, dir * 29, 26);
    },
    2.25,
    'gold',
  );

  // Studded faceted sovereign gemstones (imperial emerald, ruby & sapphire)!
  drawFacetedGem(ctx, dir * 19, 28, 3.4, 3.0, 'octagon', makeGemPalette(0x10b981));
  drawFacetedGem(ctx, dir * 7, 31, 2.8, 2.5, 'diamond', makeGemPalette(0xf43f5e));
  drawFacetedGem(ctx, dir * 10, -3, 3.0, 2.6, 'cabochon', makeGemPalette(0xfbbf24));

  paintVolumetricStrokeBloom(bctx, () => traceMantle(bctx), 0xf59e0b, 0xfef08a, 0xffffff, glowStr * 0.65, 1.45);
  drawTinyStarGlint(bctx, dir * 19, 28, 4.6, 0x34d399, 0.85);
  drawTinyStarGlint(bctx, dir * 10, -3, 4.0, 0xfef08a, 0.8);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
  };
}

/**
 * 7. `angel` — Seraphic Translucent Opal-Gold Crystal-Feather Wings:
 */
function paintAngelWingHalf(
  dir: -1 | 1,
  params: WingBakeParams,
): { base: BakedRelicLayer; bloom: BakedRelicLayer } {
  const minX = dir === 1 ? -10 : -62;
  const maxX = dir === 1 ? 62 : 10;
  const minY = -40;
  const maxY = 42;
  const dpr = 3.2;

  const baseSurf = createWorldSurface(minX, maxX, minY, maxY, dpr);
  const bloomSurf = createWorldSurface(minX, maxX, minY, maxY, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const glowStr = Math.max(0.75, params.glowIntensity);

  const tint = lighten(params.primaryColor || 0xfef3c7, 0.58);
  const glowCol = params.glowColor || 0xfde047;

  // 3 graceful sweeping tiers of opalescent ivory-gold feathers
  const tiers: ReadonlyArray<{ count: number; lenBase: number; ox: number; oy: number; w: number }> = [
    { count: 6, lenBase: 37, ox: 18, oy: -16, w: 5.5 },
    { count: 5, lenBase: 28, ox: 14, oy: -12, w: 4.8 },
    { count: 4, lenBase: 19, ox: 10, oy: -8, w: 4.1 },
  ];

  for (let t = 0; t < tiers.length; t++) {
    const tr = tiers[t];
    for (let i = 0; i < tr.count; i++) {
      const ratio = i / Math.max(1, tr.count - 1);
      const a = -0.35 + ratio * 1.42;
      const len = tr.lenBase * (1 - ratio * 0.24);
      const ox = tr.ox - ratio * 8;
      const oy = tr.oy + ratio * 22;

      ctx.save();
      ctx.translate(dir * ox, oy);
      ctx.rotate(dir === 1 ? a : Math.PI - a);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.45, -tr.w, len, 0);
      ctx.quadraticCurveTo(len * 0.45, tr.w, 0, 0);
      ctx.closePath();

      const fg = ctx.createLinearGradient(0, -tr.w, len, tr.w);
      fg.addColorStop(0.0, '#ffffff');
      fg.addColorStop(0.55, rgba(tint, 0.96));
      fg.addColorStop(1.0, rgba(mixHex(tint, glowCol, 0.45), 0.94));
      ctx.fillStyle = fg;
      ctx.fill();
      ctx.strokeStyle = rgba(GOLD_ANTIQUE, 0.78);
      ctx.lineWidth = 0.72;
      ctx.stroke();

      // Golden quill & fine feather barbs
      ctx.strokeStyle = rgba(GOLD_BRIGHT, 0.85);
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(1, 0);
      ctx.lineTo(len - 2, 0);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Radiant golden filigree wing arch + topaz heart gem
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(0, 3);
      ctx.bezierCurveTo(dir * 10, -5, dir * 18, -17, dir * 24, -27);
      ctx.quadraticCurveTo(dir * 34, -29, dir * 44, -22);
    },
    2.3,
    'gold',
  );
  drawFacetedGem(ctx, dir * 18, -17, 3.0, 2.6, 'heart', makeGemPalette(glowCol));

  paintVolumetricFillBloom(
    bctx,
    () => {
      bctx.beginPath();
      bctx.ellipse(dir * 28, -2, 24, 18, dir * 0.3, 0, TWO_PI);
    },
    glowCol,
    0xfffbeb,
    glowStr * 0.26,
  );
  drawTinyStarGlint(bctx, dir * 18, -17, 4.6, 0xfef08a, 0.86);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
  };
}

/**
 * 8. `cloth` — Crafted Woven Traveler's Mantle with Stitched Trim & Bronze Clasp:
 */
function paintClothCapeHalf(
  dir: -1 | 1,
  params: WingBakeParams,
): { base: BakedRelicLayer; bloom: BakedRelicLayer } {
  const minX = dir === 1 ? -12 : -36;
  const maxX = dir === 1 ? 36 : 12;
  const minY = -14;
  const maxY = 40;
  const dpr = 3.0;

  const baseSurf = createWorldSurface(minX, maxX, minY, maxY, dpr);
  const bloomSurf = createWorldSurface(minX, maxX, minY, maxY, dpr);
  const ctx = baseSurf.ctx;

  const pri = params.primaryColor || 0x475569;
  const sec = params.secondaryColor || 0x1e293b;

  const traceCape = () => {
    ctx.beginPath();
    ctx.moveTo(-dir * 7, -3);
    ctx.quadraticCurveTo(dir * 6, -5, dir * 14, -2);
    ctx.bezierCurveTo(dir * 22, 8, dir * 26, 19, dir * 22, 29);
    ctx.quadraticCurveTo(dir * 12, 32, dir * 4, 28);
    ctx.quadraticCurveTo(-dir * 2, 33, -dir * 7, 29);
    ctx.closePath();
  };

  ctx.save();
  traceCape();
  ctx.clip();

  const cg = ctx.createLinearGradient(0, -4, dir * 22, 32);
  cg.addColorStop(0, rgba(lighten(pri, 0.2), 1));
  cg.addColorStop(0.55, rgba(pri, 1));
  cg.addColorStop(1, rgba(darken(pri, 0.42), 1));
  ctx.fillStyle = cg;
  ctx.fillRect(minX, minY, maxX - minX, maxY - minY);

  // Subtle woven linen herringbone grain
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 0.5;
  for (let y = -4; y < 34; y += 3.5) {
    ctx.beginPath();
    ctx.moveTo(minX, y);
    ctx.lineTo(maxX, y + 2);
    ctx.stroke();
  }
  // Darker mantle collar & hem trim band
  ctx.fillStyle = rgba(sec, 0.88);
  ctx.fillRect(minX, -6, maxX - minX, 9);
  ctx.restore();

  traceCape();
  ctx.strokeStyle = '#0b0e17';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Subtle bronze-gold stitched embroidery along lower hem + shoulder clasp
  ctx.save();
  ctx.strokeStyle = rgba(GOLD_ANTIQUE, 0.72);
  ctx.lineWidth = 0.85;
  ctx.setLineDash([2.2, 1.8]);
  ctx.beginPath();
  ctx.moveTo(-dir * 5, 26);
  ctx.quadraticCurveTo(dir * 10, 29, dir * 20, 26);
  ctx.stroke();
  ctx.restore();
  drawFacetedGem(ctx, dir * 8, -1, 2.0, 1.8, 'cabochon', makeGemPalette(GOLD_ANTIQUE));

  // Optional subtle bloom for higher rarity cloth drops
  if (params.glowIntensity >= 0.3) {
    paintVolumetricStrokeBloom(
      bloomSurf.ctx,
      () => {
        bloomSurf.ctx.beginPath();
        bloomSurf.ctx.moveTo(-dir * 5, 26);
        bloomSurf.ctx.quadraticCurveTo(dir * 10, 29, dir * 20, 26);
      },
      params.glowColor,
      lighten(params.glowColor, 0.4),
      0xffffff,
      params.glowIntensity * 0.4,
      1.2,
    );
  }

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
  };
}

/**
 * Public cached entry point for ALL W3 wings, mantles & halos.
 */
export function getBakedWingRelic(params: WingBakeParams): BakedWingRelic {
  const key = [
    'g',
    params.kind,
    params.primaryColor & 0xffffff,
    params.secondaryColor & 0xffffff,
    params.glowColor & 0xffffff,
    Math.round(clamp(params.glowIntensity, 0, 2) * 20),
    params.rarityRank,
  ].join('|');

  const cached = cacheGetWing(key);
  if (cached) return cached;

  let baked: BakedWingRelic;

  if (params.kind === 'lotus') {
    const halo = paintLotusBaguaHalo(params);
    baked = {
      leftBase: createEmptyLayer(),
      leftBloom: createEmptyLayer(),
      rightBase: createEmptyLayer(),
      rightBloom: createEmptyLayer(),
      isHalo: true,
      haloBase: halo.base,
      haloBloom: halo.bloom,
      glintPoints: [
        { side: 'halo', x: 0, y: -48, color: 0xe9fffb, scale: 0.95 },
        { side: 'halo', x: 42, y: -24, color: 0x5eead4, scale: 0.78 },
        { side: 'halo', x: -42, y: -24, color: 0xfef08a, scale: 0.78 },
        { side: 'halo', x: 0, y: 0, color: 0x2dd4bf, scale: 0.7 },
      ],
    };
  } else {
    const paintHalf =
      params.kind === 'dragon'
        ? paintDragonWingHalf
        : params.kind === 'cyber'
          ? paintCyberCrystalWingHalf
          : params.kind === 'thunder'
            ? paintThunderWingHalf
            : params.kind === 'abyss'
              ? paintAbyssWingHalf
              : params.kind === 'royal_gold'
                ? paintRoyalGoldMantleHalf
                : params.kind === 'angel'
                  ? paintAngelWingHalf
                  : paintClothCapeHalf;

    const left = paintHalf(-1, params);
    const right = paintHalf(1, params);

    const glints: BakedWingRelic['glintPoints'] =
      params.kind === 'dragon'
        ? [
            { side: 'left', x: -21, y: -23.5, color: 0xff6b52, scale: 0.9 },
            { side: 'right', x: 21, y: -23.5, color: 0xff6b52, scale: 0.9 },
            { side: 'left', x: -49, y: -21, color: 0xfef08a, scale: 0.72 },
            { side: 'right', x: 49, y: -21, color: 0xfef08a, scale: 0.72 },
          ]
        : params.kind === 'cyber'
          ? [
              { side: 'left', x: -19.5, y: -20.5, color: 0x00f5ff, scale: 0.92 },
              { side: 'right', x: 19.5, y: -20.5, color: 0x00f5ff, scale: 0.92 },
              { side: 'left', x: -50, y: -8, color: 0xf0abfc, scale: 0.75 },
              { side: 'right', x: 50, y: -8, color: 0xf0abfc, scale: 0.75 },
            ]
          : params.kind === 'thunder'
            ? [
                { side: 'left', x: -16, y: -14, color: 0x60a5fa, scale: 0.88 },
                { side: 'right', x: 16, y: -14, color: 0x60a5fa, scale: 0.88 },
              ]
            : params.kind === 'royal_gold'
              ? [
                  { side: 'left', x: -19, y: 28, color: 0x34d399, scale: 0.85 },
                  { side: 'right', x: 19, y: 28, color: 0x34d399, scale: 0.85 },
                ]
              : params.kind === 'abyss'
                ? [
                    { side: 'left', x: -19, y: -22, color: 0xf43f5e, scale: 0.85 },
                    { side: 'right', x: 19, y: -22, color: 0xf43f5e, scale: 0.85 },
                  ]
                : params.kind === 'angel'
                  ? [
                      { side: 'left', x: -18, y: -17, color: 0xfef08a, scale: 0.85 },
                      { side: 'right', x: 18, y: -17, color: 0xfef08a, scale: 0.85 },
                    ]
                  : [];

    baked = {
      leftBase: left.base,
      leftBloom: left.bloom,
      rightBase: right.base,
      rightBloom: right.bloom,
      isHalo: false,
      glintPoints: glints,
    };
  }

  cacheSet(key, { kind: 'wing', value: baked });
  return baked;
}

/* ============================================================================
 * OFFHAND PAINTERS (All 6 OffhandBakeKinds)
 * ============================================================================ */

function paintDragonTowerShield(params: OffhandBakeParams): BakedRelicPair {
  const dpr = 3.4;
  const baseSurf = createWorldSurface(-26, 26, -32, 32, dpr);
  const bloomSurf = createWorldSurface(-26, 26, -32, 32, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const glowStr = Math.max(0.8, params.glowIntensity);

  const traceShield = (c: CanvasRenderingContext2D) => {
    tracePoly(c, [
      -12.5, -15,
      -6.5, -22,
      0, -17.5,
      6.5, -22,
      12.5, -15,
      14, 3.5,
      7.5, 14.5,
      0, 22,
      -7.5, 14.5,
      -14, 3.5,
    ]);
  };

  // Obsidian-crimson forged shield body + internal glowing stained-amber magma veins
  ctx.save();
  traceShield(ctx);
  ctx.clip();
  const sg = ctx.createLinearGradient(-12, -20, 12, 22);
  sg.addColorStop(0.0, '#4a1112');
  sg.addColorStop(0.45, '#250a0c');
  sg.addColorStop(1.0, '#120506');
  ctx.fillStyle = sg;
  ctx.fillRect(-20, -26, 40, 52);

  // Glowing molten-amber crystal fracture veins radiating from center ruby
  const traceVeins = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(-9, -11);
    c.lineTo(-4, -3);
    c.lineTo(-9.5, 5);
    c.moveTo(9, -11);
    c.lineTo(4, -3);
    c.lineTo(9.5, 5);
    c.moveTo(0, 7);
    c.lineTo(0, 17);
  };
  traceVeins(ctx);
  ctx.strokeStyle = '#ff6b1a';
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 0.85;
  ctx.stroke();
  ctx.restore();

  // Carved ivory dragon-bone & baroque antique-gold horned filigree rim
  traceShield(ctx);
  ctx.strokeStyle = '#f5deb3';
  ctx.lineWidth = 2.3;
  ctx.stroke();
  ctx.strokeStyle = rgba(GOLD_INK, 0.92);
  ctx.lineWidth = 0.9;
  ctx.stroke();

  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      for (const s of [-1, 1] as const) {
        ctx.moveTo(s * 12, -14);
        ctx.quadraticCurveTo(s * 17, -21, s * 10, -22.5);
        ctx.quadraticCurveTo(s * 7, -14, s * 11, -7);
      }
      ctx.moveTo(-9, 9);
      ctx.quadraticCurveTo(0, 18, 9, 9);
    },
    1.6,
    'gold',
  );

  // Prominent faceted pigeon-blood ruby dragon-heart crest at center!
  drawFacetedGem(ctx, 0, -1, 5.8, 7.2, 'diamond', {
    deep: RUBY_DEEP,
    mid: RUBY_MID,
    bright: RUBY_FIRE,
    spec: RUBY_SPEC,
  });

  paintVolumetricStrokeBloom(
    bctx,
    () => {
      bctx.beginPath();
      bctx.moveTo(-9, -11);
      bctx.lineTo(-4, -3);
      bctx.lineTo(-9.5, 5);
      bctx.moveTo(9, -11);
      bctx.lineTo(4, -3);
      bctx.lineTo(9.5, 5);
      bctx.moveTo(0, -8);
      bctx.lineTo(0, 17);
    },
    0xff4d1a,
    0xfbbf24,
    0xfff8dc,
    glowStr * 0.95,
    1.8,
  );
  drawTinyStarGlint(bctx, 0, -1, 5.4, 0xff6b52, 0.88);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [{ x: 0, y: -1, color: 0xff6b52, scale: 0.9 }],
  };
}

function paintHoloCrystalShield(params: OffhandBakeParams): BakedRelicPair {
  const dpr = 3.4;
  const baseSurf = createWorldSurface(-28, 28, -30, 30, dpr);
  const bloomSurf = createWorldSurface(-28, 28, -30, 30, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const glowStr = Math.max(0.85, params.glowIntensity);

  const cyan = params.primaryColor || 0x00f5ff;
  const orchid = params.secondaryColor || 0xc026d3;

  const hexPts = (rx: number, ry: number): number[] => {
    const out: number[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TWO_PI - Math.PI * 0.5;
      out.push(Math.cos(a) * rx, Math.sin(a) * ry);
    }
    return out;
  };
  const outer = hexPts(15.5, 18.2);
  const mid = hexPts(10.8, 12.6);

  // Translucent 6-facet prismatic crystal energy shield panels
  ctx.save();
  tracePoly(ctx, outer);
  ctx.clip();
  for (let i = 0; i < 6; i++) {
    const x1 = outer[i * 2];
    const y1 = outer[i * 2 + 1];
    const ni = (i + 1) % 6;
    const x2 = outer[ni * 2];
    const y2 = outer[ni * 2 + 1];
    tracePoly(ctx, [0, 0, x1, y1, x2, y2]);
    const facetCol = i % 2 === 0 ? cyan : mixHex(cyan, orchid, 0.65);
    const fg = ctx.createLinearGradient(0, 0, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
    fg.addColorStop(0, rgba(0xffffff, 0.52));
    fg.addColorStop(0.55, rgba(facetCol, 0.42));
    fg.addColorStop(1, rgba(lighten(facetCol, 0.45), 0.72));
    ctx.fillStyle = fg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 253, 255, 0.68)';
    ctx.lineWidth = 0.75;
    ctx.stroke();
  }
  ctx.restore();

  // Gilded astrolabe hexagonal filigree frame
  strokeFiligree(
    ctx,
    () => {
      tracePoly(ctx, outer);
      tracePoly(ctx, mid);
    },
    1.45,
    'gold',
  );

  // Central blackened-platinum hub + star-sapphire diamond core
  ctx.beginPath();
  ctx.arc(0, 0, 5.8, 0, TWO_PI);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.strokeStyle = rgba(GOLD_BRIGHT, 0.9);
  ctx.lineWidth = 1.1;
  ctx.stroke();
  drawFacetedGem(ctx, 0, 0, 3.6, 3.6, 'diamond', {
    deep: SAPPHIRE_DEEP,
    mid: cyan,
    bright: 0xa5f3fc,
    spec: 0xffffff,
  });

  paintVolumetricStrokeBloom(bctx, () => tracePoly(bctx, outer), cyan, orchid, 0xe0f7ff, glowStr * 0.62, 1.35);
  paintVolumetricFillBloom(bctx, () => tracePoly(bctx, outer), cyan, orchid, glowStr * 0.22);
  carveBloomInterior(bctx, () => tracePoly(bctx, mid), 0.72);
  drawTinyStarGlint(bctx, 0, 0, 4.6, cyan, 0.8);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [{ x: 0, y: 0, color: cyan, scale: 0.9 }],
  };
}

function paintReliquarySwordCase(params: OffhandBakeParams): BakedRelicPair {
  const dpr = 3.4;
  const baseSurf = createWorldSurface(-26, 26, -38, 28, dpr);
  const bloomSurf = createWorldSurface(-26, 26, -38, 28, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const glowStr = Math.max(0.85, params.glowIntensity);

  const jade = params.primaryColor || JADE_MID;
  const jadePal: GemPalette = {
    deep: JADE_DEEP,
    mid: jade,
    bright: JADE_LIGHT,
    spec: JADE_SPEC,
  };

  // Soft fanning jade light rays emitting from open reliquary
  const rayGrad = ctx.createLinearGradient(0, -10, 0, -32);
  rayGrad.addColorStop(0, rgba(JADE_LIGHT, 0.65));
  rayGrad.addColorStop(1, rgba(jade, 0));
  tracePoly(ctx, [-7, -11, -14, -30, 0, -34, 14, -30, 7, -11]);
  ctx.fillStyle = rayGrad;
  ctx.fill();

  // 5 Gleaming miniature translucent jade-crystal & gold-filigree swords peeking out!
  const miniSwords: ReadonlyArray<{ x: number; dx: number; len: number }> = [
    { x: -5.4, dx: -4.2, len: 12 },
    { x: -2.7, dx: -1.9, len: 14.5 },
    { x: 0, dx: 0, len: 17 },
    { x: 2.7, dx: 1.9, len: 14.5 },
    { x: 5.4, dx: 4.2, len: 12 },
  ];
  for (const s of miniSwords) {
    const tx = s.x + s.dx;
    const ty = -11 - s.len;
    const ang = Math.atan2(ty + 11, s.dx);
    ctx.save();
    ctx.translate(s.x, -11);
    ctx.rotate(ang);
    tracePoly(ctx, [0, -1.6, s.len * 0.72, -1.2, s.len, 0, s.len * 0.72, 1.2, 0, 1.6]);
    ctx.fillStyle = rgba(JADE_SPEC, 0.96);
    ctx.fill();
    ctx.strokeStyle = rgba(jade, 0.95);
    ctx.lineWidth = 0.7;
    ctx.stroke();
    // Tiny golden crossguard
    ctx.strokeStyle = rgba(GOLD_BRIGHT, 0.95);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(s.len * 0.32, -2.5);
    ctx.lineTo(s.len * 0.32, 2.5);
    ctx.stroke();
    ctx.restore();

    paintVolumetricStrokeBloom(
      bctx,
      () => {
        bctx.beginPath();
        bctx.moveTo(s.x, -11);
        bctx.lineTo(tx, ty);
      },
      jade,
      JADE_LIGHT,
      JADE_SPEC,
      glowStr * 0.38,
      1.0,
    );
  }

  // Carved hexagonal imperial-jade & gold-filigree reliquary case body
  const traceCase = (c: CanvasRenderingContext2D) => {
    tracePoly(c, [-8, -12, 8, -12, 9.5, 11, 0, 18.5, -9.5, 11]);
  };
  ctx.save();
  traceCase(ctx);
  ctx.clip();
  const cg = ctx.createLinearGradient(-9, -12, 9, 18);
  cg.addColorStop(0.0, rgba(JADE_LIGHT, 0.96));
  cg.addColorStop(0.42, rgba(jade, 0.96));
  cg.addColorStop(1.0, rgba(JADE_DEEP, 0.98));
  ctx.fillStyle = cg;
  ctx.fillRect(-12, -14, 24, 36);
  ctx.restore();

  strokeFiligree(
    ctx,
    () => {
      traceCase(ctx);
      ctx.moveTo(-7.5, -4);
      ctx.lineTo(7.5, -4);
      ctx.moveTo(-8.2, 7.5);
      ctx.lineTo(8.2, 7.5);
    },
    1.5,
    'gold',
  );
  drawFacetedGem(ctx, 0, 1.8, 3.6, 3.6, 'cabochon', jadePal);

  drawTinyStarGlint(bctx, 0, -28, 5.0, JADE_SPEC, 0.88);
  drawTinyStarGlint(bctx, 0, 1.8, 4.0, GOLD_SPECULAR, 0.78);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [
      { x: 0, y: -28, color: 0xe9fffb, scale: 0.85 },
      { x: 0, y: 1.8, color: 0x5eead4, scale: 0.7 },
    ],
  };
}

function paintJeweledGrimoire(params: OffhandBakeParams): BakedRelicPair {
  const dpr = 3.4;
  const baseSurf = createWorldSurface(-26, 26, -30, 24, dpr);
  const bloomSurf = createWorldSurface(-26, 26, -30, 24, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const glowStr = Math.max(0.75, params.glowIntensity);

  const coverCol = params.primaryColor || 0x7e22ce;
  const gemCol = params.glowColor || 0xc084fc;

  // Open gilded leather book covers & illuminated vellum pages
  for (const s of [-1, 1] as const) {
    tracePoly(ctx, [s * 15, -8.2, s * 0.8, -6.0, s * 0.8, 11.2, s * 14, 9.2]);
    ctx.fillStyle = rgba(darken(coverCol, 0.35), 1);
    ctx.fill();
    ctx.strokeStyle = rgba(GOLD_BRIGHT, 0.92);
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Cream illuminated parchment leaf
    tracePoly(ctx, [s * 13.2, -7.0, s * 1.2, -5.2, s * 1.2, 9.6, s * 12.2, 7.8]);
    const pg = ctx.createLinearGradient(0, -6, s * 13, 8);
    pg.addColorStop(0, '#fffbeb');
    pg.addColorStop(0.6, '#fef3c7');
    pg.addColorStop(1, '#e7d5a8');
    ctx.fillStyle = pg;
    ctx.fill();

    // Delicate illuminated arcane rune script lines
    ctx.strokeStyle = rgba(coverCol, 0.65);
    ctx.lineWidth = 0.72;
    for (let ly = -3.2; ly <= 5.2; ly += 2.6) {
      ctx.beginPath();
      ctx.moveTo(s * 3.2, ly);
      ctx.lineTo(s * 10.6, ly - 0.8);
      ctx.stroke();
    }
  }

  // Filigree spine & ornate corner clasps
  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(0, 11.5);
    },
    1.5,
    'gold',
  );

  // Hovering multifaceted arcane crystal gem above the open tome!
  drawFacetedGem(ctx, 0, -14.5, 4.8, 6.2, 'diamond', makeGemPalette(gemCol));

  paintVolumetricFillBloom(
    bctx,
    () => {
      bctx.beginPath();
      bctx.arc(0, -14.5, 6.5, 0, TWO_PI);
    },
    gemCol,
    0xf5d0fe,
    glowStr * 0.42,
  );
  drawGossamerWisp(bctx, -12, -4, -8, -18, 8, -22, 13, -6, gemCol, 0xfef08a, 1.5, 0.56);
  drawTinyStarGlint(bctx, 0, -14.5, 5.4, gemCol, 0.92);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [{ x: 0, y: -14.5, color: gemCol, scale: 0.92 }],
  };
}

function paintRoundBuckler(params: OffhandBakeParams): BakedRelicPair {
  const dpr = 3.4;
  const baseSurf = createWorldSurface(-22, 22, -22, 22, dpr);
  const bloomSurf = createWorldSurface(-22, 22, -22, 22, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const pri = params.primaryColor || 0x94a3b8;
  const metal: 'gold' | 'silver' = params.rarityRank >= 3 ? 'gold' : 'silver';

  // Spun metallic buckler dome
  ctx.beginPath();
  ctx.arc(0, 0, 13.0, 0, TWO_PI);
  const bg = ctx.createRadialGradient(-4, -4, 1, 0, 0, 13.5);
  bg.addColorStop(0.0, rgba(lighten(pri, 0.5), 1));
  bg.addColorStop(0.55, rgba(pri, 1));
  bg.addColorStop(1.0, rgba(darken(pri, 0.52), 1));
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = '#090c14';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.arc(0, 0, 10.6, 0, TWO_PI);
    },
    1.35,
    metal,
  );

  // 8 Rivet studs
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TWO_PI;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 10.6, Math.sin(a) * 10.6, 0.9, 0, TWO_PI);
    ctx.fillStyle = rgba(metal === 'gold' ? GOLD_SPECULAR : SILVER_SPEC, 0.95);
    ctx.fill();
  }

  // Central jeweled boss
  drawFacetedGem(ctx, 0, 0, 4.2, 4.2, 'cabochon', makeGemPalette(params.glowIntensity > 0.25 ? params.glowColor : params.secondaryColor), 0, metal);

  if (params.glowIntensity >= 0.28) {
    paintVolumetricStrokeBloom(
      bctx,
      () => {
        bctx.beginPath();
        bctx.arc(0, 0, 11.5, 0, TWO_PI);
      },
      params.glowColor,
      lighten(params.glowColor, 0.5),
      0xffffff,
      params.glowIntensity * 0.72,
      1.3,
    );
    drawTinyStarGlint(bctx, 0, 0, 4.2, params.glowColor, 0.8);
  }

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: params.glowIntensity >= 0.25 ? [{ x: 0, y: 0, color: params.glowColor, scale: 0.72 }] : [],
  };
}

function paintJeweledDagger(params: OffhandBakeParams): BakedRelicPair {
  const dpr = 3.4;
  const baseSurf = createWorldSurface(-16, 16, -28, 24, dpr);
  const bloomSurf = createWorldSurface(-16, 16, -28, 24, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const pri = params.primaryColor || 0xcbd5e1;
  const glowCol = params.glowColor || 0x38bdf8;

  const traceBlade = (c: CanvasRenderingContext2D) => {
    tracePoly(c, [0, -20, 4.6, -2, 0, 4, -4.6, -2]);
  };
  ctx.save();
  traceBlade(ctx);
  ctx.clip();
  const bg = ctx.createLinearGradient(-4.6, -18, 4.6, 2);
  bg.addColorStop(0, '#ffffff');
  bg.addColorStop(0.45, rgba(pri, 1));
  bg.addColorStop(1, rgba(darken(pri, 0.48), 1));
  ctx.fillStyle = bg;
  ctx.fillRect(-6, -22, 12, 28);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(0, 2);
  ctx.stroke();
  ctx.restore();

  traceBlade(ctx);
  ctx.strokeStyle = '#090c14';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Hilt & baroque crossguard
  ctx.beginPath();
  ctx.roundRect(-2.1, 4.5, 4.2, 8.2, 1.2);
  ctx.fillStyle = '#1e293b';
  ctx.fill();
  ctx.strokeStyle = '#090c14';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  strokeFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(-7.2, 4.5);
      ctx.quadraticCurveTo(0, 2.0, 7.2, 4.5);
    },
    1.55,
    'gold',
  );
  drawFacetedGem(ctx, 0, 4.0, 2.2, 2.0, 'diamond', makeGemPalette(glowCol));

  if (params.glowIntensity >= 0.25) {
    paintVolumetricStrokeBloom(bctx, () => traceBlade(bctx), glowCol, lighten(glowCol, 0.5), 0xffffff, params.glowIntensity * 0.78, 1.3);
    drawTinyStarGlint(bctx, 0, -19, 4.2, glowCol, 0.85);
  }

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [{ x: 0, y: -19, color: glowCol, scale: 0.75 }],
  };
}

/**
 * Public cached entry point for ALL W3 offhands (shields, holo-shield, sword case, grimoire, dagger).
 */
export function getBakedOffhandRelic(params: OffhandBakeParams): BakedRelicPair {
  const key = [
    'o',
    params.kind,
    params.primaryColor & 0xffffff,
    params.secondaryColor & 0xffffff,
    params.glowColor & 0xffffff,
    Math.round(clamp(params.glowIntensity, 0, 2) * 20),
    params.rarityRank,
  ].join('|');

  const cached = cacheGetPair(key);
  if (cached) return cached;

  let baked: BakedRelicPair;
  switch (params.kind) {
    case 'dragon_tower':
      baked = paintDragonTowerShield(params);
      break;
    case 'holo_shield':
      baked = paintHoloCrystalShield(params);
      break;
    case 'sword_case':
      baked = paintReliquarySwordCase(params);
      break;
    case 'spellbook':
      baked = paintJeweledGrimoire(params);
      break;
    case 'dagger':
      baked = paintJeweledDagger(params);
      break;
    case 'round_shield':
    default:
      baked = paintRoundBuckler(params);
      break;
  }

  cacheSet(key, { kind: 'pair', value: baked });
  return baked;
}
