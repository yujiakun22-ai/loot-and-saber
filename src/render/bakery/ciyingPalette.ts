import { CanvasSource, Texture } from 'pixi.js';
import type { DarkGoldSetId, RarityTier } from '../../types';
import { clamp, TWO_PI } from '../../utils/math';
import type { BakedRelicLayer } from './bakeCache';

/* ============================================================================
 * Ten-Color Ciying (十彩刺影 2.0第三季 · 开天辟地) Palette & 4-Layer Craft Primitives
 * ============================================================================
 * Strictly ZERO PixiJS BlurFilter / GlowFilter.
 * Every visible equipment piece is baked once onto high-DPI offscreen Canvas2D
 * `{ base, bloom }` pairs using the 4-Layer Ten-Color Ciying Recipe:
 *   ① Dark forged-obsidian / gunmetal serrated thorn spine & dragon-claw plates
 *   ② Burnished royal-crown antique-gold filigree & multifaceted gems
 *   ③ Luminous Neon Streamer Core (Emerald / Ice-Cyan / Neon Amethyst / Imperial
 *      Gold / Full 10-Color Rainbow-Prismatic + neutral-white bloom mask for live
 *      0.2s `开天辟地` color cycling via `Sprite.tint`!)
 *   ④ Incandescent white-gold edge filament & diamond star-sparks.
 * ============================================================================ */

/** Official 10-Color Neon Mir spectrum cycled every 0.2s by `开天辟地` gear */
export const TEN_COLOR_MIR_PALETTE: readonly number[] = [
  0xff2e63, // 1. 耀阳绯红
  0xff8c00, // 2. 烈焰金橙
  0xffe600, // 3. 皇冠耀黄
  0x10f59a, // 4. 绿毒翡翠
  0x00f0ff, // 5. 寒冰极青
  0x3b82f6, // 6. 祖玛电蓝
  0xa855f7, // 7. 紫霞霓虹
  0xff2e93, // 8. 妖月洋红
  0xffffff, // 9. 开天炽白
  0xffd700, // 10. 至尊赤金
] as const;

/** Interval in seconds per color shift (`开天辟地套 每0.2秒变色一次`) */
export const PRISMATIC_CYCLE_INTERVAL_SEC = 0.2;

/**
 * Samples the 10-color Neon Mir palette on a crisp 0.2-second beat with a snappy
 * smooth transition at each beat boundary (zero allocation, 120FPS safe).
 */
export function sampleTenColorPalette(elapsedSec: number, phaseOffsetSteps = 0): number {
  const len = TEN_COLOR_MIR_PALETTE.length;
  const raw = Math.max(0, elapsedSec) / PRISMATIC_CYCLE_INTERVAL_SEC + phaseOffsetSteps;
  const step = Math.floor(raw);
  const frac = raw - step;
  const idx0 = ((step % len) + len) % len;
  const idx1 = (idx0 + 1) % len;
  // Crisp 0.2s Mir beat: hold pure vivid color for 62% of the beat, snappy lerp over 38%
  const t = frac <= 0.62 ? 0 : (frac - 0.62) / 0.38;
  return mixHex(TEN_COLOR_MIR_PALETTE[idx0], TEN_COLOR_MIR_PALETTE[idx1], t);
}

/* ============================================================================
 * Forged Obsidian, Royal Antique-Gold & Jewel Studio Constants
 * ============================================================================ */

export const OBSIDIAN_INK = 0x07080f;
export const OBSIDIAN_DEEP = 0x121624;
export const OBSIDIAN_STEEL = 0x262f45;
export const OBSIDIAN_EDGE = 0x566482;
export const OBSIDIAN_SPEC = 0xa7b8d8;

export const GOLD_INK = 0x241105;
export const GOLD_DEEP = 0x784410;
export const GOLD_ANTIQUE = 0xcf932b;
export const GOLD_BRIGHT = 0xf8d060;
export const GOLD_SPECULAR = 0xfff7d1;

export const SILVER_INK = 0x0c1320;
export const SILVER_DEEP = 0x455368;
export const SILVER_MID = 0xa6b7cc;
export const SILVER_SPEC = 0xf4f9ff;

export interface CiyingStreamerStops {
  readonly deep: number;
  readonly primary: number;
  readonly secondary: number;
  readonly hot: number;
  readonly prismatic: boolean;
}

/* ============================================================================
 * Deterministic Hash, PRNG & Color Math
 * ============================================================================ */

export function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rgbOf(hex: number): [number, number, number] {
  const safe = Number.isFinite(hex) ? hex >>> 0 : 0x94a3b8;
  return [(safe >> 16) & 0xff, (safe >> 8) & 0xff, safe & 0xff];
}

export function hexCss(hex: number): string {
  const safe = Number.isFinite(hex) ? hex & 0xffffff : 0x94a3b8;
  return `#${safe.toString(16).padStart(6, '0')}`;
}

export function rgba(hex: number, alpha: number): string {
  const [r, g, b] = rgbOf(hex);
  return `rgba(${r},${g},${b},${clamp(alpha, 0, 1).toFixed(4)})`;
}

export function mixHex(a: number, b: number, t: number): number {
  const k = clamp(t, 0, 1);
  const [ar, ag, ab] = rgbOf(a);
  const [br, bg, bb] = rgbOf(b);
  const r = Math.round(ar + (br - ar) * k);
  const g = Math.round(ag + (bg - ag) * k);
  const bl = Math.round(ab + (bb - ab) * k);
  return (r << 16) | (g << 8) | bl;
}

export function lighten(hex: number, t: number): number {
  return mixHex(hex, 0xffffff, t);
}

export function darken(hex: number, t: number): number {
  return mixHex(hex, 0x05040a, t);
}

/**
 * Resolves the neon streamer palette for any Ciying tier, motif, setId, or rarity.
 */
export function resolveCiyingStreamer(opts: {
  motif?: string;
  setId?: DarkGoldSetId;
  rarity?: RarityTier;
  rarityRank?: number;
  primaryColor: number;
  secondaryColor: number;
  glowColor: number;
  prismatic?: boolean;
}): CiyingStreamerStops {
  const isPrismatic =
    Boolean(opts.prismatic) ||
    opts.setId === 'dragon_sovereign' ||
    (opts.motif ?? '').toLowerCase().includes('kaitian') ||
    (opts.motif ?? '').toLowerCase().includes('prismatic');

  if (isPrismatic) {
    return {
      deep: 0x3b0b6e,
      primary: 0xff2e93,
      secondary: 0x00f0ff,
      hot: 0xfff8dc,
      prismatic: true,
    };
  }

  const m = (opts.motif ?? '').toLowerCase();
  const rank = opts.rarityRank ?? 0;

  // 绿毒刺影 (Vivid Emerald)
  if (m.includes('poison') || m.includes('emerald') || opts.rarity === 'green') {
    return {
      deep: 0x064e3b,
      primary: 0x10f59a,
      secondary: 0x4ade80,
      hot: 0xeafff6,
      prismatic: false,
    };
  }
  // 寒冰刺影 / 残月無雙 (Ice-Cyan & Lotus Jade)
  if (
    opts.setId === 'celestial_lotus' ||
    m.includes('lotus') ||
    m.includes('frost') ||
    m.includes('ice') ||
    opts.rarity === 'blue'
  ) {
    return {
      deep: 0x083344,
      primary: 0x00f0ff,
      secondary: 0x2dd4bf,
      hot: 0xf0fdff,
      prismatic: false,
    };
  }
  // 紫霞刺影 / 狂雷 (Neon Amethyst & Electric Cyan)
  if (
    opts.setId === 'asgard_thunder' ||
    m.includes('thunder') ||
    m.includes('purple') ||
    m.includes('zixia')
  ) {
    return {
      deep: 0x2e1065,
      primary: 0xa855f7,
      secondary: 0x38bdf8,
      hot: 0xfaf5ff,
      prismatic: false,
    };
  }
  // 浴血修罗 / 幽冥刺影 (Abyss Crimson-Violet & Poison-Emerald)
  if (opts.setId === 'abyss_reaper' || m.includes('abyss') || m.includes('scythe')) {
    return {
      deep: 0x3b0764,
      primary: 0xd946ef,
      secondary: 0xff2e63,
      hot: 0xffe4e6,
      prismatic: false,
    };
  }
  // 黄金耀阳 / 冥王百倍打金 (Imperial Gold & Neon Cyan/Emerald Accent)
  if (
    opts.setId === 'astral_saber' ||
    opts.setId === 'greed_dragon' ||
    m.includes('gold') ||
    m.includes('greed')
  ) {
    const sec = opts.setId === 'astral_saber' ? 0x00f0ff : 0x10f59a;
    return {
      deep: 0x78350f,
      primary: 0xffd700,
      secondary: opts.glowColor || sec,
      hot: 0xfffbeb,
      prismatic: false,
    };
  }
  // 耀阳至尊 / 浴血龙炎 (Blazing Crimson-Gold)
  if (m.includes('dragon') || opts.rarity === 'red' || rank >= 5) {
    return {
      deep: 0x69081b,
      primary: 0xff2e63,
      secondary: 0xff8c00,
      hot: 0xfff3c4,
      prismatic: false,
    };
  }

  const glow = opts.glowColor || opts.primaryColor || 0x38bdf8;
  return {
    deep: darken(glow, 0.6),
    primary: glow,
    secondary: lighten(opts.secondaryColor || glow, 0.25),
    hot: lighten(glow, 0.82),
    prismatic: false,
  };
}

/* ============================================================================
 * High-DPI World-Space Offscreen Canvas Surface Builder
 * ============================================================================ */

export interface WorldSurface {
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

export function createWorldSurface(
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  dpr = 3.4,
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
    throw new Error('Failed to acquire 2D canvas context for Ten-Color Ciying Bakery');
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

export function finalizeSurface(surface: WorldSurface): BakedRelicLayer {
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

export function createEmptyLayer(): BakedRelicLayer {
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
 * 4-Layer Ten-Color Ciying Craftsmanship Primitives
 * ============================================================================ */

export function tracePoly(ctx: CanvasRenderingContext2D, pts: readonly number[]): void {
  if (pts.length < 4) return;
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) {
    ctx.lineTo(pts[i], pts[i + 1]);
  }
  ctx.closePath();
}

/**
 * LAYER ①: Dark Forged-Obsidian / Gunmetal Serrated Thorn Spine & Dragon-Claw Plate.
 * High-contrast dark metallic silhouette so the neon streamer core pops dramatically!
 */
export function fillForgedObsidianPlate(
  ctx: CanvasRenderingContext2D,
  traceFn: () => void,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  steelTint = OBSIDIAN_STEEL,
  outlineWidth = 1.25,
): void {
  ctx.save();
  traceFn();
  const grad = ctx.createLinearGradient(x0, y0, x1, y1);
  grad.addColorStop(0.0, rgba(lighten(steelTint, 0.26), 1));
  grad.addColorStop(0.28, rgba(steelTint, 1));
  grad.addColorStop(0.68, rgba(OBSIDIAN_DEEP, 1));
  grad.addColorStop(1.0, rgba(OBSIDIAN_INK, 1));
  ctx.fillStyle = grad;
  ctx.fill();

  // Crisp cold-forged upper bevel & dark ink silhouette stroke
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba(OBSIDIAN_INK, 0.96);
  ctx.lineWidth = outlineWidth;
  ctx.stroke();

  ctx.save();
  ctx.clip();
  ctx.translate(-0.25, -0.35);
  traceFn();
  ctx.strokeStyle = rgba(lighten(steelTint, 0.45), 0.55);
  ctx.lineWidth = Math.max(0.55, outlineWidth * 0.65);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

/**
 * LAYER ②: Burnished Royal-Crown Antique-Gold (or Mithril-Silver) Raised Filigree.
 */
export function strokeRoyalFiligree(
  ctx: CanvasRenderingContext2D,
  traceFn: () => void,
  width: number,
  metal: 'gold' | 'silver' | 'darkgold' = 'gold',
): void {
  const ink = metal === 'silver' ? SILVER_INK : GOLD_INK;
  const deep = metal === 'silver' ? SILVER_DEEP : metal === 'darkgold' ? 0x62350c : GOLD_DEEP;
  const mid = metal === 'silver' ? SILVER_MID : metal === 'darkgold' ? 0xbe8322 : GOLD_ANTIQUE;
  const bright = metal === 'silver' ? 0xdbeafe : GOLD_BRIGHT;
  const hi = metal === 'silver' ? SILVER_SPEC : GOLD_SPECULAR;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Cast shadow over obsidian & neon glass
  ctx.save();
  ctx.translate(0.45, 0.72);
  traceFn();
  ctx.strokeStyle = 'rgba(8, 3, 2, 0.62)';
  ctx.lineWidth = width + 0.7;
  ctx.stroke();
  ctx.restore();

  // Dark forged ink border
  traceFn();
  ctx.strokeStyle = rgba(ink, 0.95);
  ctx.lineWidth = width + 0.85;
  ctx.stroke();

  // Deep burnished gold base
  traceFn();
  ctx.strokeStyle = rgba(deep, 0.96);
  ctx.lineWidth = width;
  ctx.stroke();

  // Raised antique-gold crest
  traceFn();
  ctx.strokeStyle = rgba(mid, 0.98);
  ctx.lineWidth = Math.max(0.5, width * 0.68);
  ctx.stroke();

  // Top-left champagne specular ridge
  ctx.save();
  ctx.translate(-0.2, -0.24);
  traceFn();
  ctx.strokeStyle = rgba(bright, 0.9);
  ctx.lineWidth = Math.max(0.36, width * 0.38);
  ctx.stroke();
  traceFn();
  ctx.strokeStyle = rgba(hi, 0.75);
  ctx.lineWidth = Math.max(0.22, width * 0.18);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/**
 * LAYER ②-B: Multifaceted Cut Mir Gemstone cradled in a clawed royal-gold bezel.
 */
export function drawFacetedMirGem(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  shape: 'diamond' | 'heart' | 'octagon' | 'cabochon',
  baseColor: number,
  angle = 0,
  metal: 'gold' | 'silver' = 'gold',
  prismatic = false,
): void {
  const deep = darken(baseColor, 0.56);
  const bright = lighten(baseColor, 0.44);
  const spec = lighten(baseColor, 0.85);

  const traceShape = (sx: number, sy: number) => {
    ctx.beginPath();
    if (shape === 'cabochon') {
      ctx.ellipse(0, 0, sx, sy, 0, 0, TWO_PI);
    } else if (shape === 'diamond') {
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

  // Bezel rim
  traceShape(rx + 1.0, ry + 1.0);
  const bezelGrad = ctx.createLinearGradient(-rx, -ry, rx, ry);
  if (metal === 'silver') {
    bezelGrad.addColorStop(0, hexCss(SILVER_SPEC));
    bezelGrad.addColorStop(0.5, hexCss(SILVER_MID));
    bezelGrad.addColorStop(1, hexCss(SILVER_DEEP));
  } else {
    bezelGrad.addColorStop(0, hexCss(GOLD_SPECULAR));
    bezelGrad.addColorStop(0.45, hexCss(GOLD_BRIGHT));
    bezelGrad.addColorStop(1, hexCss(GOLD_DEEP));
  }
  ctx.fillStyle = bezelGrad;
  ctx.fill();
  ctx.strokeStyle = rgba(metal === 'silver' ? SILVER_INK : GOLD_INK, 0.92);
  ctx.lineWidth = 0.62;
  ctx.stroke();

  // Clipped gem facets
  ctx.save();
  traceShape(rx, ry);
  ctx.clip();

  if (prismatic) {
    const pg = ctx.createLinearGradient(-rx, -ry, rx, ry);
    pg.addColorStop(0.0, '#ff2e63');
    pg.addColorStop(0.25, '#ffe600');
    pg.addColorStop(0.5, '#10f59a');
    pg.addColorStop(0.75, '#00f0ff');
    pg.addColorStop(1.0, '#a855f7');
    ctx.fillStyle = pg;
    ctx.fillRect(-rx * 1.3, -ry * 1.3, rx * 2.6, ry * 2.6);
  } else {
    const bg = ctx.createRadialGradient(-rx * 0.25, -ry * 0.25, 0.1, 0, 0, Math.max(rx, ry) * 1.3);
    bg.addColorStop(0, hexCss(bright));
    bg.addColorStop(0.48, hexCss(baseColor));
    bg.addColorStop(1, hexCss(deep));
    ctx.fillStyle = bg;
    ctx.fillRect(-rx * 1.3, -ry * 1.3, rx * 2.6, ry * 2.6);
  }

  const tx = rx * 0.46;
  const ty = ry * 0.46;
  tracePoly(ctx, [-rx, 0, 0, -ry, -tx, -ty]);
  ctx.fillStyle = rgba(0xffffff, 0.46);
  ctx.fill();
  tracePoly(ctx, [rx, 0, 0, ry, tx, ty]);
  ctx.fillStyle = rgba(0x05030a, 0.36);
  ctx.fill();
  tracePoly(ctx, [tx, 0, 0, ty, -tx, 0, 0, -ty]);
  ctx.strokeStyle = rgba(spec, 0.68);
  ctx.lineWidth = 0.42;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(-rx * 0.26, -ry * 0.26, Math.max(0.45, Math.min(rx, ry) * 0.2), 0, TWO_PI);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

/**
 * LAYER ③: Luminous Ten-Color Ciying Neon Streamer Core (`霓虹渐变流光层`).
 * Fills hollowed weapon fullers, crystal wing pinions, and armor reactor channels
 * with multi-hue prismatic refraction or vivid single-tier neon fire + crystal facets.
 */
export function fillCiyingNeonCore(
  ctx: CanvasRenderingContext2D,
  traceFn: () => void,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  streamer: CiyingStreamerStops,
  alpha = 1,
): void {
  ctx.save();
  traceFn();
  ctx.clip();

  const grad = ctx.createLinearGradient(x0, y0, x1, y1);
  if (streamer.prismatic) {
    grad.addColorStop(0.0, rgba(0xff2e63, alpha));
    grad.addColorStop(0.18, rgba(0xff9900, alpha));
    grad.addColorStop(0.34, rgba(0xffe600, alpha));
    grad.addColorStop(0.52, rgba(0x10f59a, alpha));
    grad.addColorStop(0.7, rgba(0x00f0ff, alpha));
    grad.addColorStop(0.86, rgba(0xa855f7, alpha));
    grad.addColorStop(1.0, rgba(0xff2e93, alpha));
  } else {
    grad.addColorStop(0.0, rgba(streamer.deep, alpha));
    grad.addColorStop(0.26, rgba(streamer.primary, alpha));
    grad.addColorStop(0.66, rgba(streamer.secondary, alpha));
    grad.addColorStop(0.92, rgba(streamer.hot, alpha));
    grad.addColorStop(1.0, rgba(0xffffff, alpha));
  }

  const minX = Math.min(x0, x1) - 40;
  const minY = Math.min(y0, y1) - 40;
  const spanX = Math.abs(x1 - x0) + 80;
  const spanY = Math.abs(y1 - y0) + 80;
  ctx.fillStyle = grad;
  ctx.fillRect(minX, minY, spanX, spanY);

  // Subtle diagonal internal crystal refraction planes (matching Spec Sheet cross-section!)
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  for (let step = 0.16; step <= 0.84; step += 0.22) {
    const cx = x0 + dx * step;
    const cy = y0 + dy * step;
    const w = len * 0.08;
    tracePoly(ctx, [
      cx - ux * w + nx * 24,
      cy - uy * w + ny * 24,
      cx + ux * w + nx * 24,
      cy + uy * w + ny * 24,
      cx + ux * w * 1.8 - nx * 24,
      cy + uy * w * 1.8 - ny * 24,
      cx - ux * w * 0.2 - nx * 24,
      cy - uy * w * 0.2 - ny * 24,
    ]);
    ctx.fillStyle = step > 0.5 ? 'rgba(255,255,255,0.24)' : 'rgba(255,255,255,0.14)';
    ctx.fill();
  }

  ctx.restore();
}

/**
 * LAYER ④-A: Incandescent White-Gold Filament Core (`白金流光核心`).
 */
export function strokeIncandescentSpine(
  ctx: CanvasRenderingContext2D,
  traceFn: () => void,
  width: number,
  haloColor = 0xfff3b0,
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  traceFn();
  ctx.strokeStyle = rgba(haloColor, 0.72);
  ctx.lineWidth = width * 1.85;
  ctx.stroke();

  traceFn();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
}

/**
 * LAYER ④-B: Crisp 4-Point Diamond Star-Spark (`钻石星芒粒子层`).
 */
export function drawDiamondStarSpark(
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
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.15);
  halo.addColorStop(0, rgba(0xffffff, alpha));
  halo.addColorStop(0.34, rgba(color, alpha * 0.68));
  halo.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.15, 0, TWO_PI);
  ctx.fill();

  ctx.fillStyle = rgba(0xffffff, alpha);
  const w = r * 0.17;
  tracePoly(ctx, [0, -r, w, -w, r, 0, w, w, 0, r, -w, w, -r, 0, -w, -w]);
  ctx.fill();
  ctx.restore();
}

/* ============================================================================
 * Zero-Filter Offscreen Canvas2D Volumetric Optical Bloom Builders
 * ============================================================================ */

function getCtxScale(ctx: CanvasRenderingContext2D): number {
  const m = ctx.getTransform();
  return Math.max(1, Math.hypot(m.a, m.b));
}

/**
 * Paints a 4-pass feathered optical stroke bloom onto the additive `bloom` surface.
 * When `isPrismatic === true`, bakes a neutral pure-white mask so live `Sprite.tint`
 * cycles smoothly through all 10 Mir colors every 0.2s without color-multiply darkening!
 */
export function paintZeroFilterStrokeBloom(
  ctx: CanvasRenderingContext2D,
  traceFn: () => void,
  outerColor: number,
  midColor: number,
  coreColor: number,
  strength: number,
  baseWidth = 2.0,
  isPrismatic = false,
): void {
  const s = clamp(strength, 0.08, 1.25);
  const dpr = getCtxScale(ctx);
  const cOuter = isPrismatic ? 0xffffff : outerColor;
  const cMid = isPrismatic ? 0xffffff : midColor;
  const cCore = isPrismatic ? 0xffffff : coreColor;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const passes: ReadonlyArray<{ blurWorld: number; lw: number; col: number; alpha: number }> = [
    { blurWorld: 7.4 * Math.min(1.15, s), lw: baseWidth * 2.4, col: cOuter, alpha: 0.15 * s },
    { blurWorld: 3.9 * Math.min(1.1, s), lw: baseWidth * 1.48, col: cOuter, alpha: 0.22 * s },
    { blurWorld: 1.8, lw: baseWidth * 0.86, col: cMid, alpha: 0.34 * s },
    { blurWorld: 0.65, lw: Math.max(0.45, baseWidth * 0.34), col: cCore, alpha: 0.48 * s },
  ];

  for (const p of passes) {
    ctx.shadowColor = rgba(p.col, clamp(p.alpha * 1.25, 0, 0.9));
    ctx.shadowBlur = p.blurWorld * dpr;
    ctx.strokeStyle = rgba(p.col, clamp(p.alpha, 0, 0.78));
    ctx.lineWidth = p.lw;
    traceFn();
    ctx.stroke();
  }
  ctx.restore();
}

export function paintZeroFilterFillBloom(
  ctx: CanvasRenderingContext2D,
  traceFn: () => void,
  outerColor: number,
  midColor: number,
  strength: number,
  isPrismatic = false,
): void {
  const s = clamp(strength, 0.08, 1.15);
  const dpr = getCtxScale(ctx);
  const cOuter = isPrismatic ? 0xffffff : outerColor;
  const cMid = isPrismatic ? 0xffffff : midColor;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const passes: ReadonlyArray<{ blurWorld: number; col: number; alpha: number }> = [
    { blurWorld: 8.0, col: cOuter, alpha: 0.1 * s },
    { blurWorld: 4.2, col: cOuter, alpha: 0.14 * s },
    { blurWorld: 1.8, col: cMid, alpha: 0.18 * s },
  ];

  for (const p of passes) {
    ctx.shadowColor = rgba(p.col, clamp(p.alpha * 1.25, 0, 0.8));
    ctx.shadowBlur = p.blurWorld * dpr;
    ctx.fillStyle = rgba(p.col, clamp(p.alpha, 0, 0.52));
    traceFn();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Carves bloom out of dark obsidian interiors so additive halation never washes out
 * crisp serrated thorn silhouettes or antique-gold filigree!
 */
export function carveBloomInterior(
  ctx: CanvasRenderingContext2D,
  traceFn: () => void,
  cutAlpha = 0.7,
): void {
  const dpr = getCtxScale(ctx);
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.shadowColor = `rgba(0,0,0,${clamp(cutAlpha, 0, 0.95).toFixed(3)})`;
  ctx.shadowBlur = 1.5 * dpr;
  ctx.fillStyle = `rgba(0,0,0,${clamp(cutAlpha, 0, 0.95).toFixed(3)})`;
  traceFn();
  ctx.fill();
  ctx.restore();
}
