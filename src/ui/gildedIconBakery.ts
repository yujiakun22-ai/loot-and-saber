import type { DarkGoldSetId, EquipSlot, RarityTier, WeaponArchetype } from '../types';

export interface GildedIconBakeInput {
  slot: EquipSlot;
  weaponArchetype?: WeaponArchetype;
  modelId?: string;
  motif?: string;
  rarity?: RarityTier;
  setId?: DarkGoldSetId;
  primaryColor?: number;
  secondaryColor?: number;
  glowColor?: number;
  glowIntensity?: number;
  isEmpty?: boolean;
}

const ICON_SIZE = 144;
const MAX_CACHE_ENTRIES = 512;
const ICON_CACHE = new Map<string, string>();

interface MotifTheme {
  motif: string;
  goldLight: string;
  goldMid: string;
  goldDark: string;
  ironLight: string;
  ironMid: string;
  ironDark: string;
  enamelBright: string;
  enamelMid: string;
  enamelDeep: string;
  gemBright: string;
  gemMid: string;
  gemDeep: string;
  accentHex: number;
  glowHex: number;
  glowStrength: number;
  isDarkGold: boolean;
  isHighTier: boolean;
}

/* ============================================================================
 * Color & Seed Helpers
 * ============================================================================ */

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function hexToRgb(hex: number): [number, number, number] {
  const safe = Number.isFinite(hex) ? hex >>> 0 : 0x94a3b8;
  return [(safe >> 16) & 0xff, (safe >> 8) & 0xff, safe & 0xff];
}

function rgbToHex(r: number, g: number, b: number): number {
  return (clampByte(r) << 16) | (clampByte(g) << 8) | clampByte(b);
}

function hexCss(hex: number): string {
  return `#${(hex & 0xffffff).toString(16).padStart(6, '0')}`;
}

function rgbaCss(hex: number, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

function mixHex(a: number, b: number, t: number): number {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const k = Math.max(0, Math.min(1, t));
  return rgbToHex(ar + (br - ar) * k, ag + (bg - ag) * k, ab + (bb - ab) * k);
}

function hashKey(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function inferMotif(input: GildedIconBakeInput): string {
  if (input.motif) return input.motif.toLowerCase();
  const id = (input.modelId ?? '').toLowerCase();
  if (id.includes('dragon') || id.includes('crimson') || id.includes('flame')) return 'dragon';
  if (id.includes('cyber') || id.includes('astral') || id.includes('holo') || id.includes('plasma') || id.includes('neon') || id.includes('pulse')) {
    return 'cyber';
  }
  if (id.includes('lotus') || id.includes('swordcase')) return 'lotus';
  if (id.includes('thunder') || id.includes('asgard')) return 'thunder';
  if (id.includes('abyss') || id.includes('scythe') || id.includes('void') || id.includes('grimoire')) return 'abyss';
  if (id.includes('gold') || id.includes('royal') || id.includes('greed')) return 'gold';
  if (id.includes('leather')) return 'leather';
  if (id.includes('cloth')) return 'cloth';
  if (input.setId === 'dragon_sovereign') return 'dragon';
  if (input.setId === 'astral_saber') return 'cyber';
  if (input.setId === 'celestial_lotus') return 'lotus';
  if (input.setId === 'asgard_thunder') return 'thunder';
  if (input.setId === 'abyss_reaper') return 'abyss';
  if (input.setId === 'greed_dragon') return 'gold';
  return 'iron';
}

function resolveTheme(input: GildedIconBakeInput): MotifTheme {
  const motif = inferMotif(input);
  const rarity = input.rarity;
  const isDarkGold = rarity === 'darkgold' || Boolean(input.setId);
  const isHighTier =
    isDarkGold || rarity === 'red' || rarity === 'orange' || (input.glowIntensity ?? 0) >= 0.85;

  const p = input.primaryColor ?? 0xb8c4d4;
  const s = input.secondaryColor ?? 0xd8a64d;
  const g = input.glowColor ?? p;
  const rawGlow = input.glowIntensity ?? 0;
  const rarityBoost =
    rarity === 'darkgold'
      ? 0.92
      : rarity === 'red'
        ? 0.82
        : rarity === 'orange'
          ? 0.68
          : rarity === 'purple'
            ? 0.54
            : rarity === 'blue'
              ? 0.34
              : rarity === 'green'
                ? 0.18
                : 0.08;
  const glowStrength = Math.min(1, Math.max(rarityBoost, rawGlow * 0.66));

  let goldLight = '#fff3c4';
  let goldMid = '#d7a245';
  let goldDark = '#6e4513';
  let ironLight = '#686d7a';
  let ironMid = '#32343d';
  let ironDark = '#121014';

  if (motif === 'iron' && !isHighTier) {
    goldLight = '#e7d5a8';
    goldMid = '#a98548';
    goldDark = '#4f3819';
    ironLight = '#94a0b2';
    ironMid = '#4c5564';
    ironDark = '#1a1e26';
  } else if (motif === 'cyber') {
    goldLight = '#ffeec2';
    goldMid = '#cfa04c';
    goldDark = '#5d3e14';
    ironLight = '#5a6882';
    ironMid = '#222b3d';
    ironDark = '#0d121d';
  } else if (motif === 'abyss') {
    goldLight = '#edd7b4';
    goldMid = '#9f7d52';
    goldDark = '#422922';
    ironLight = '#645478';
    ironMid = '#281d38';
    ironDark = '#100a1a';
  } else if (motif === 'lotus') {
    goldLight = '#fff6cf';
    goldMid = '#deb252';
    goldDark = '#764f16';
    ironLight = '#4c7572';
    ironMid = '#1f4140';
    ironDark = '#0d2022';
  } else if (motif === 'thunder') {
    goldLight = '#fff2be';
    goldMid = '#d7a73e';
    goldDark = '#664310';
    ironLight = '#6c7ca8';
    ironMid = '#2d375c';
    ironDark = '#121629';
  } else if (motif === 'gold') {
    goldLight = '#fff8d6';
    goldMid = '#f2be4c';
    goldDark = '#8a5510';
    ironLight = '#8a6835';
    ironMid = '#483114';
    ironDark = '#1f1307';
  } else if (motif === 'leather' || motif === 'cloth') {
    goldLight = '#ead29d';
    goldMid = '#a87d3e';
    goldDark = '#4e3514';
    ironLight = '#7c6b5c';
    ironMid = '#44372d';
    ironDark = '#1c1511';
  }

  let enamelBrightHex = mixHex(p, 0xfff8e7, 0.36);
  let enamelMidHex = p;
  let enamelDeepHex = mixHex(p, 0x160c09, 0.58);
  let gemBrightHex = mixHex(g, 0xffffff, 0.48);
  let gemMidHex = g;
  let gemDeepHex = mixHex(g, 0x1a0808, 0.55);
  let accentHex = s;

  if (motif === 'dragon') {
    const isFrost = (input.modelId ?? '').toLowerCase().includes('frost');
    if (isFrost) {
      enamelBrightHex = 0xe0f2fe;
      enamelMidHex = 0x38bdf8;
      enamelDeepHex = 0x0c4a6e;
      gemBrightHex = 0xe0f2fe;
      gemMidHex = 0x38bdf8;
      gemDeepHex = 0x075985;
      accentHex = 0x7dd3fc;
    } else {
      enamelBrightHex = 0xffc857;
      enamelMidHex = 0xe8421b;
      enamelDeepHex = 0x5c110c;
      gemBrightHex = 0xff9b7a;
      gemMidHex = 0xe11d2a;
      gemDeepHex = 0x5c0711;
      accentHex = 0xf59e0b;
    }
  } else if (motif === 'lotus') {
    enamelBrightHex = 0xc8fff0;
    enamelMidHex = 0x2dd4bf;
    enamelDeepHex = 0x0d5c55;
    gemBrightHex = 0xd9fff4;
    gemMidHex = 0x34d399;
    gemDeepHex = 0x065f46;
    accentHex = 0xfde047;
  } else if (motif === 'thunder') {
    enamelBrightHex = 0xdbeafe;
    enamelMidHex = 0x60a5fa;
    enamelDeepHex = 0x1e3a8a;
    gemBrightHex = 0xe0f2fe;
    gemMidHex = 0x38bdf8;
    gemDeepHex = 0x1d4ed8;
    accentHex = 0xfacc15;
  } else if (motif === 'abyss') {
    enamelBrightHex = 0xf5a3ff;
    enamelMidHex = 0x9333ea;
    enamelDeepHex = 0x2e094f;
    gemBrightHex = 0xffa6be;
    gemMidHex = 0xf43f5e;
    gemDeepHex = 0x6b0b24;
    accentHex = 0xf43f5e;
  } else if (motif === 'gold') {
    enamelBrightHex = 0xfff3b0;
    enamelMidHex = 0xf59e0b;
    enamelDeepHex = 0x78350f;
    gemBrightHex = 0xa7f3d0;
    gemMidHex = 0x10b981;
    gemDeepHex = 0x065f46;
    accentHex = 0x34d399;
  }

  return {
    motif,
    goldLight,
    goldMid,
    goldDark,
    ironLight,
    ironMid,
    ironDark,
    enamelBright: hexCss(enamelBrightHex),
    enamelMid: hexCss(enamelMidHex),
    enamelDeep: hexCss(enamelDeepHex),
    gemBright: hexCss(gemBrightHex),
    gemMid: hexCss(gemMidHex),
    gemDeep: hexCss(gemDeepHex),
    accentHex,
    glowHex: motif === 'dragon' && !(input.modelId ?? '').includes('frost') ? 0xff6b22 : g,
    glowStrength,
    isDarkGold,
    isHighTier,
  };
}

/* ============================================================================
 * Shared Sculpted Metalwork & Gemstone Primitives
 * ============================================================================ */

function goldGrad(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  t: MotifTheme,
): CanvasGradient {
  const gr = ctx.createLinearGradient(x1, y1, x2, y2);
  gr.addColorStop(0, t.goldLight);
  gr.addColorStop(0.32, t.goldMid);
  gr.addColorStop(0.76, t.goldDark);
  gr.addColorStop(1, '#2d1a07');
  return gr;
}

function ironGrad(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  t: MotifTheme,
): CanvasGradient {
  const gr = ctx.createLinearGradient(x1, y1, x2, y2);
  gr.addColorStop(0, t.ironLight);
  gr.addColorStop(0.45, t.ironMid);
  gr.addColorStop(1, t.ironDark);
  return gr;
}

function enamelGrad(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  t: MotifTheme,
): CanvasGradient {
  const gr = ctx.createLinearGradient(x1, y1, x2, y2);
  gr.addColorStop(0, t.enamelBright);
  gr.addColorStop(0.48, t.enamelMid);
  gr.addColorStop(1, t.enamelDeep);
  return gr;
}

function paintBacklight(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  colorHex: number,
  strength: number,
  secondaryHex?: number,
): void {
  if (strength <= 0.04) return;
  ctx.save();
  const base = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius);
  base.addColorStop(0, rgbaCss(colorHex, 0.36 * strength));
  base.addColorStop(0.5, rgbaCss(secondaryHex ?? colorHex, 0.16 * strength));
  base.addColorStop(1, rgbaCss(colorHex, 0));
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, ICON_SIZE, ICON_SIZE);
  ctx.restore();
}

function drawStarGlint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color = '#fff8dc',
  alpha = 0.92,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.14, -r * 0.14, r, 0);
  ctx.quadraticCurveTo(r * 0.14, r * 0.14, 0, r);
  ctx.quadraticCurveTo(-r * 0.14, r * 0.14, -r, 0);
  ctx.quadraticCurveTo(-r * 0.14, -r * 0.14, 0, -r);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1, r * 0.2), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEmberMotes(
  ctx: CanvasRenderingContext2D,
  seed: number,
  color1: number,
  color2: number,
  count: number,
): void {
  ctx.save();
  let s = seed || 1337;
  const next = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
  for (let i = 0; i < count; i++) {
    const angle = next() * Math.PI * 2;
    const dist = 34 + next() * 24;
    const x = 72 + Math.cos(angle) * dist;
    const y = 72 + Math.sin(angle) * dist;
    const r = 1.2 + next() * 2.0;
    const col = i % 2 === 0 ? color1 : color2;
    const glow = ctx.createRadialGradient(x, y, 0.2, x, y, r * 3.2);
    glow.addColorStop(0, rgbaCss(col, 0.9));
    glow.addColorStop(1, rgbaCss(col, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff9e6';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFacetedDiamondGem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  bright: string,
  mid: string,
  deep: string,
  t: MotifTheme,
  glowHex?: number,
): void {
  ctx.save();
  if (glowHex !== undefined && t.glowStrength > 0.2) {
    const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, Math.max(rx, ry) * 2.2);
    halo.addColorStop(0, rgbaCss(glowHex, 0.55 * t.glowStrength));
    halo.addColorStop(1, rgbaCss(glowHex, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(rx, ry) * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gold bezel seat
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry - 2.4);
  ctx.lineTo(cx + rx + 2.4, cy);
  ctx.lineTo(cx, cy + ry + 2.4);
  ctx.lineTo(cx - rx - 2.4, cy);
  ctx.closePath();
  ctx.fillStyle = goldGrad(ctx, cx - rx, cy - ry, cx + rx, cy + ry, t);
  ctx.fill();
  ctx.strokeStyle = '#120a05';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Base gem facets (4 quadrants for 3D crystal depth)
  const drawFacet = (x1: number, y1: number, x2: number, y2: number, fill: string) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  drawFacet(cx, cy - ry, cx - rx, cy, bright);
  drawFacet(cx, cy - ry, cx + rx, cy, mid);
  drawFacet(cx + rx, cy, cx, cy + ry, deep);
  drawFacet(cx - rx, cy, cx, cy + ry, mid);

  // Inner bright table facet
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry * 0.52);
  ctx.lineTo(cx + rx * 0.48, cy);
  ctx.lineTo(cx, cy + ry * 0.52);
  ctx.lineTo(cx - rx * 0.48, cy);
  ctx.closePath();
  const tableGrad = ctx.createLinearGradient(cx - rx * 0.5, cy - ry * 0.5, cx + rx * 0.5, cy + ry * 0.5);
  tableGrad.addColorStop(0, '#ffffff');
  tableGrad.addColorStop(0.45, bright);
  tableGrad.addColorStop(1, mid);
  ctx.fillStyle = tableGrad;
  ctx.globalAlpha = 0.85;
  ctx.fill();
  ctx.globalAlpha = 1;

  // Crisp facet highlight glint
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.24, cy - ry * 0.28, Math.max(1.2, rx * 0.2), Math.max(1, ry * 0.14), -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFacetedOrb(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  bright: string,
  mid: string,
  deep: string,
  glowHex: number,
  strength: number,
): void {
  ctx.save();
  const halo = ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, r * 2.5);
  halo.addColorStop(0, rgbaCss(glowHex, 0.72 * Math.max(0.45, strength)));
  halo.addColorStop(0.5, rgbaCss(glowHex, 0.22 * Math.max(0.45, strength)));
  halo.addColorStop(1, rgbaCss(glowHex, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.5, 0, Math.PI * 2);
  ctx.fill();

  const sphere = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.34, r * 0.1, cx, cy, r);
  sphere.addColorStop(0, '#ffffff');
  sphere.addColorStop(0.28, bright);
  sphere.addColorStop(0.7, mid);
  sphere.addColorStop(1, deep);
  ctx.fillStyle = sphere;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Internal crystal facets
  ctx.strokeStyle = 'rgba(255,250,230,0.42)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.55, cy - r * 0.2);
  ctx.lineTo(cx, cy - r * 0.65);
  ctx.lineTo(cx + r * 0.52, cy - r * 0.12);
  ctx.lineTo(cx, cy + r * 0.55);
  ctx.closePath();
  ctx.stroke();

  // Rim stroke & specular gloss
  ctx.strokeStyle = 'rgba(255,244,210,0.75)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.32, cy - r * 0.34, r * 0.26, r * 0.16, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* ============================================================================
 * WEAPON PAINTERS (All 7 Archetypes + Abyss Scythe + Signature Variants)
 * ============================================================================ */

function paintAbyssScythe(ctx: CanvasRenderingContext2D, t: MotifTheme): void {
  paintBacklight(ctx, 72, 68, 62, 0x9333ea, Math.max(0.55, t.glowStrength), 0xf43f5e);

  ctx.save();
  // Curved forged dark-iron scythe shaft
  ctx.beginPath();
  ctx.moveTo(26, 122);
  ctx.bezierCurveTo(44, 102, 66, 76, 98, 48);
  ctx.lineCap = 'round';
  ctx.lineWidth = 11.5;
  ctx.strokeStyle = '#0e0814';
  ctx.stroke();
  ctx.lineWidth = 7.6;
  ctx.strokeStyle = ironGrad(ctx, 26, 122, 98, 48, t);
  ctx.stroke();

  // Violet-gold shaft bindings
  const bands: [number, number][] = [
    [42, 105],
    [58, 88],
    [76, 70],
  ];
  for (const [bx, by] of bands) {
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(-0.78);
    ctx.fillStyle = goldGrad(ctx, -6, -3, 6, 3, t);
    ctx.strokeStyle = '#120816';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-5.5, -2.5, 11, 5, 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Pommel barb & crimson jewel
  ctx.beginPath();
  ctx.moveTo(20, 127);
  ctx.lineTo(31, 110);
  ctx.lineTo(36, 116);
  ctx.closePath();
  ctx.fillStyle = goldGrad(ctx, 20, 127, 36, 110, t);
  ctx.fill();
  ctx.strokeStyle = '#100614';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  drawFacetedDiamondGem(ctx, 30, 117, 3.2, 4.2, '#ffb4c8', '#f43f5e', '#6e0a22', t, 0xf43f5e);

  // Sweeping Obsidian Crescent Reaper Blade (Row 1 #5 silhouette — clean non-intersecting clockwise contour)
  ctx.save();
  ctx.shadowColor = rgbaCss(0xf43f5e, 0.72);
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(18, 34);
  ctx.bezierCurveTo(48, 16, 86, 18, 108, 42);
  ctx.bezierCurveTo(118, 54, 122, 70, 115, 86);
  ctx.bezierCurveTo(110, 72, 102, 62, 92, 62);
  ctx.bezierCurveTo(78, 42, 52, 34, 18, 34);
  ctx.closePath();
  const bladeGrad = ctx.createLinearGradient(22, 24, 115, 76);
  bladeGrad.addColorStop(0, '#624b7c');
  bladeGrad.addColorStop(0.42, '#2d1c42');
  bladeGrad.addColorStop(0.85, '#190e26');
  bladeGrad.addColorStop(1, '#3b2454');
  ctx.fillStyle = bladeGrad;
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#100716';
  ctx.stroke();
  ctx.restore();

  // Glowing crimson razor edge along outer crescent
  ctx.save();
  ctx.shadowColor = '#f43f5e';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(20, 33);
  ctx.bezierCurveTo(48, 17, 86, 19, 108, 42);
  ctx.bezierCurveTo(117, 53, 121, 69, 115, 85);
  ctx.strokeStyle = '#fb7185';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#ffe4e6';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  // Sculpted gothic spine & baroque collar crest at shaft junction
  ctx.beginPath();
  ctx.moveTo(79, 54);
  ctx.bezierCurveTo(88, 38, 104, 36, 114, 52);
  ctx.bezierCurveTo(104, 54, 96, 60, 88, 67);
  ctx.closePath();
  ctx.fillStyle = goldGrad(ctx, 80, 38, 112, 66, t);
  ctx.fill();
  ctx.strokeStyle = '#120816';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  drawFacetedDiamondGem(ctx, 97, 49, 4.8, 5.4, '#ffc2d1', '#f43f5e', '#700921', t, 0xf43f5e);
  drawStarGlint(ctx, 30, 31, 7, '#ffe4e6', 0.9);
  drawStarGlint(ctx, 98, 49, 6, '#fda4af', 0.85);
  ctx.restore();
}

function paintGreatsword(ctx: CanvasRenderingContext2D, input: GildedIconBakeInput, t: MotifTheme): void {
  const id = (input.modelId ?? '').toLowerCase();
  const isFrost = id.includes('frost');
  const isDragonFlame = t.motif === 'dragon' && !isFrost;

  paintBacklight(
    ctx,
    76,
    66,
    64,
    isFrost ? 0x38bdf8 : isDragonFlame ? 0xff5a1f : t.glowHex,
    Math.max(isDragonFlame ? 0.8 : 0.25, t.glowStrength),
    isDragonFlame ? 0xf59e0b : undefined,
  );

  ctx.save();
  ctx.translate(72, 72);
  ctx.rotate(-Math.PI / 4);

  // Fiery/frost aura flame licks clinging to blade (Row 1 #1!)
  if (isDragonFlame || isFrost) {
    ctx.save();
    ctx.shadowColor = isFrost ? '#38bdf8' : '#ff5a1f';
    ctx.shadowBlur = 14;
    const auraGrad = ctx.createLinearGradient(-12, 0, 74, 0);
    if (isFrost) {
      auraGrad.addColorStop(0, 'rgba(56,189,248,0.18)');
      auraGrad.addColorStop(0.55, 'rgba(125,211,252,0.72)');
      auraGrad.addColorStop(1, 'rgba(240,249,255,0.95)');
    } else {
      auraGrad.addColorStop(0, 'rgba(234,88,12,0.22)');
      auraGrad.addColorStop(0.5, 'rgba(255,98,28,0.82)');
      auraGrad.addColorStop(1, 'rgba(254,240,138,0.95)');
    }
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.moveTo(-4, -13);
    ctx.quadraticCurveTo(18, -24, 34, -16);
    ctx.quadraticCurveTo(50, -23, 66, -9);
    ctx.lineTo(79, 0);
    ctx.lineTo(66, 9);
    ctx.quadraticCurveTo(48, 22, 32, 16);
    ctx.quadraticCurveTo(15, 23, -4, 13);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Broad beveled metallic greatsword blade
  ctx.beginPath();
  ctx.moveTo(-12, -11.5);
  ctx.lineTo(54, -10.5);
  ctx.lineTo(74, 0);
  ctx.lineTo(54, 10.5);
  ctx.lineTo(-12, 11.5);
  ctx.closePath();

  if (isDragonFlame) {
    const fg = ctx.createLinearGradient(-10, -11, 70, 11);
    fg.addColorStop(0, '#5a1d11');
    fg.addColorStop(0.35, '#cf3a14');
    fg.addColorStop(0.75, '#fb923c');
    fg.addColorStop(1, '#fff7cc');
    ctx.fillStyle = fg;
  } else if (isFrost) {
    const fg = ctx.createLinearGradient(-10, -11, 70, 11);
    fg.addColorStop(0, '#1e3a5f');
    fg.addColorStop(0.45, '#38bdf8');
    fg.addColorStop(0.85, '#bae6fd');
    fg.addColorStop(1, '#ffffff');
    ctx.fillStyle = fg;
  } else {
    const ig = ctx.createLinearGradient(0, -12, 0, 12);
    ig.addColorStop(0, '#e2e8f0');
    ig.addColorStop(0.48, '#94a3b8');
    ig.addColorStop(0.52, '#475569');
    ig.addColorStop(1, '#1e293b');
    ctx.fillStyle = ig;
  }
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = isDragonFlame ? '#fde68a' : isFrost ? '#e0f2fe' : '#1e1b18';
  ctx.stroke();

  // Dark recessed iron outer bevel overlay + fiery magma filigree veins inside blade
  if (isDragonFlame) {
    ctx.beginPath();
    ctx.moveTo(-10, -9);
    ctx.lineTo(44, -7.5);
    ctx.lineTo(36, -3);
    ctx.lineTo(-8, -3.5);
    ctx.closePath();
    ctx.fillStyle = 'rgba(26,12,8,0.68)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-10, 9);
    ctx.lineTo(44, 7.5);
    ctx.lineTo(36, 3);
    ctx.lineTo(-8, 3.5);
    ctx.closePath();
    ctx.fillStyle = 'rgba(26,12,8,0.68)';
    ctx.fill();

    // Glowing golden-white lava core spine & branching magma filigree veins
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(66, 0);
    ctx.strokeStyle = '#fff9db';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(18, -7);
    ctx.moveTo(22, 0);
    ctx.lineTo(32, 7.2);
    ctx.moveTo(36, 0);
    ctx.lineTo(46, -6.5);
    ctx.stroke();
  } else {
    // Crisp fuller bevel ridge
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(64, 0);
    ctx.strokeStyle = isFrost ? '#f0f9ff' : '#f8fafc';
    ctx.lineWidth = 2.1;
    ctx.stroke();
  }

  // Grip
  ctx.beginPath();
  ctx.roundRect(-52, -4.5, 36, 9, 3);
  ctx.fillStyle = ironGrad(ctx, -52, -5, -16, 5, t);
  ctx.fill();
  ctx.strokeStyle = '#140b06';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // Diagonal grip wrappings
  ctx.strokeStyle = goldGrad(ctx, -50, -4, -18, 4, t);
  ctx.lineWidth = 2;
  for (let gx = -46; gx <= -22; gx += 7.5) {
    ctx.beginPath();
    ctx.moveTo(gx, -4.5);
    ctx.lineTo(gx + 3, 4.5);
    ctx.stroke();
  }

  // Sculpted Dragon-Wing / Baroque Forged-Gold Crossguard
  ctx.beginPath();
  ctx.moveTo(-20, -6);
  ctx.bezierCurveTo(-18, -22, -6, -30, 8, -26);
  ctx.bezierCurveTo(0, -18, -2, -13, 4, -8);
  ctx.lineTo(8, 0);
  ctx.lineTo(4, 8);
  ctx.bezierCurveTo(-2, 13, 0, 18, 8, 26);
  ctx.bezierCurveTo(-6, 30, -18, 22, -20, 6);
  ctx.closePath();
  ctx.fillStyle = goldGrad(ctx, -20, -28, 10, 28, t);
  ctx.fill();
  ctx.strokeStyle = '#180d05';
  ctx.lineWidth = 2.1;
  ctx.stroke();

  // Center guard jewel & pommel jewel
  drawFacetedDiamondGem(
    ctx,
    -11,
    0,
    5.6,
    6.4,
    t.gemBright,
    t.gemMid,
    t.gemDeep,
    t,
    t.glowHex,
  );
  // Pommel cap
  ctx.beginPath();
  ctx.arc(-56, 0, 7.2, 0, Math.PI * 2);
  ctx.fillStyle = goldGrad(ctx, -63, -7, -49, 7, t);
  ctx.fill();
  ctx.strokeStyle = '#180d05';
  ctx.lineWidth = 1.9;
  ctx.stroke();
  drawFacetedDiamondGem(ctx, -56, 0, 3.6, 3.6, t.gemBright, t.gemMid, t.gemDeep, t);

  if (isDragonFlame || isFrost) {
    drawStarGlint(ctx, 52, -4, 7.5, '#fffbeb', 0.92);
  }
  ctx.restore();
}

function paintDoublesaber(ctx: CanvasRenderingContext2D, input: GildedIconBakeInput, t: MotifTheme): void {
  const id = (input.modelId ?? '').toLowerCase();
  const isAstral = id.includes('astral') || input.setId === 'astral_saber';
  const isNeon = id.includes('neon');

  const bladeA = isAstral ? 0x00f5ff : isNeon ? 0xe879f9 : input.primaryColor ?? 0xa855f7;
  const bladeB = isAstral ? 0xe879f9 : isNeon ? 0xf43f5e : 0x6366f1;

  // Dual balanced cyber backlight halos
  paintBacklight(ctx, 102, 42, 48, bladeA, 0.85);
  paintBacklight(ctx, 42, 102, 48, bladeB, 0.85);

  ctx.save();
  ctx.translate(72, 72);
  ctx.rotate(-Math.PI / 4);

  // SYMMETRICAL Twin Plasma Blades (clean twin-emitter!)
  const drawPlasmaBeam = (dir: 1 | -1, hex: number) => {
    const startX = dir * 23;
    const endX = dir * 74;

    ctx.save();
    // Wide outer atmospheric plasma glow
    ctx.shadowColor = hexCss(hex);
    ctx.shadowBlur = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, 0);
    ctx.lineTo(endX, 0);
    ctx.strokeStyle = rgbaCss(hex, 0.58);
    ctx.lineWidth = 15;
    ctx.stroke();

    // Vivid saturated plasma sheath
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(startX, 0);
    ctx.lineTo(endX, 0);
    ctx.strokeStyle = hexCss(mixHex(hex, 0xffffff, 0.25));
    ctx.lineWidth = 8.4;
    ctx.stroke();

    // Hot pure-white plasma core tapering gracefully to tip
    ctx.shadowBlur = 4;
    ctx.beginPath();
    ctx.moveTo(startX - dir * 1, -2.1);
    ctx.lineTo(endX - dir * 2, -0.9);
    ctx.lineTo(endX + dir * 2.5, 0);
    ctx.lineTo(endX - dir * 2, 0.9);
    ctx.lineTo(startX - dir * 1, 2.1);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  };

  drawPlasmaBeam(1, bladeA);
  drawPlasmaBeam(-1, bladeB);

  // Symmetrical Central Antique-Gold & Blackened-Titanium Twin-Emitter Hilt
  ctx.beginPath();
  ctx.roundRect(-24, -6.5, 48, 13, 3.5);
  ctx.fillStyle = ironGrad(ctx, -24, -7, 24, 7, t);
  ctx.fill();
  ctx.lineWidth = 2.1;
  ctx.strokeStyle = '#0d0b10';
  ctx.stroke();

  // Ribbed antique-gold grip rings (strictly mirrored left/right!)
  for (const rx of [-17, -11, 11, 17]) {
    ctx.fillStyle = goldGrad(ctx, rx - 2, -7.5, rx + 2, 7.5, t);
    ctx.strokeStyle = '#181008';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(rx - 2.2, -7.4, 4.4, 14.8, 1.4);
    ctx.fill();
    ctx.stroke();
  }

  // Symmetrical Flared Twin Emitter Shrouds
  for (const dir of [-1, 1] as const) {
    ctx.beginPath();
    ctx.moveTo(dir * 19, -7.2);
    ctx.lineTo(dir * 26.5, -9.8);
    ctx.lineTo(dir * 28, -5.5);
    ctx.lineTo(dir * 24, -4.5);
    ctx.lineTo(dir * 24, 4.5);
    ctx.lineTo(dir * 28, 5.5);
    ctx.lineTo(dir * 26.5, 9.8);
    ctx.lineTo(dir * 19, 7.2);
    ctx.closePath();
    ctx.fillStyle = goldGrad(ctx, dir * 19, -10, dir * 28, 10, t);
    ctx.fill();
    ctx.strokeStyle = '#120b06';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Glowing plasma vent ring at each emitter mouth
    ctx.strokeStyle = hexCss(dir === 1 ? bladeA : bladeB);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(dir * 24.5, -5.2);
    ctx.lineTo(dir * 24.5, 5.2);
    ctx.stroke();
  }

  // Central Gilded Kyber Crystal Window
  ctx.fillStyle = goldGrad(ctx, -7, -8.5, 7, 8.5, t);
  ctx.strokeStyle = '#120b06';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-6.8, -8.2, 13.6, 16.4, 3);
  ctx.fill();
  ctx.stroke();
  drawFacetedDiamondGem(
    ctx,
    0,
    0,
    4.6,
    5.4,
    '#e0f2fe',
    hexCss(bladeA),
    hexCss(bladeB),
    t,
    bladeA,
  );

  // Symmetrical star glints on emitter crowns
  drawStarGlint(ctx, 29, -1, 7, '#e0f2fe', 0.9);
  drawStarGlint(ctx, -29, 1, 7, '#fae8ff', 0.9);
  ctx.restore();
}

function paintFlyingSword(ctx: CanvasRenderingContext2D, input: GildedIconBakeInput, t: MotifTheme): void {
  const isSet = input.setId === 'celestial_lotus' || (input.modelId ?? '').includes('celestial');
  paintBacklight(ctx, 74, 68, 64, 0x2dd4bf, Math.max(0.7, t.glowStrength), 0xfde047);

  ctx.save();
  ctx.translate(72, 72);
  ctx.rotate(-Math.PI / 4);

  // Subtle spirit-echo blades for Celestial Lotus set
  if (isSet) {
    for (const [oy, ox] of [
      [-24, 10],
      [24, 10],
    ]) {
      ctx.save();
      ctx.globalAlpha = 0.65;
      ctx.shadowColor = '#2dd4bf';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(ox - 16, oy);
      ctx.lineTo(ox + 20, oy - 3.6);
      ctx.lineTo(ox + 34, oy);
      ctx.lineTo(ox + 20, oy + 3.6);
      ctx.closePath();
      ctx.fillStyle = '#99f6e4';
      ctx.fill();
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Luminous Celadon-Jade Cloisonné Jian Blade (Row 1 #3!)
  ctx.save();
  ctx.shadowColor = '#2dd4bf';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(-16, -7.8);
  ctx.quadraticCurveTo(22, -10.5, 56, -7.2);
  ctx.lineTo(76, 0);
  ctx.lineTo(56, 7.2);
  ctx.quadraticCurveTo(22, 10.5, -16, 7.8);
  ctx.closePath();
  const jadeGrad = ctx.createLinearGradient(-16, -10, 76, 10);
  jadeGrad.addColorStop(0, '#0f766e');
  jadeGrad.addColorStop(0.32, '#2dd4bf');
  jadeGrad.addColorStop(0.7, '#99f6e4');
  jadeGrad.addColorStop(1, '#f0fdfa');
  ctx.fillStyle = jadeGrad;
  ctx.fill();
  ctx.lineWidth = 1.9;
  ctx.strokeStyle = '#d9fff5';
  ctx.stroke();
  ctx.restore();

  // Golden cloud-scroll blade spine + bright translucent bevel
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.lineTo(68, 0);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Engraved gold collar runes at base of blade
  ctx.strokeStyle = goldGrad(ctx, -14, -7, 16, 7, t);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-8, -5.5);
  ctx.quadraticCurveTo(8, -2, 22, -4.5);
  ctx.moveTo(-8, 5.5);
  ctx.quadraticCurveTo(8, 2, 22, 4.5);
  ctx.stroke();

  // Slender sculpted jade-and-gold hilt
  ctx.beginPath();
  ctx.roundRect(-54, -3.8, 34, 7.6, 3);
  ctx.fillStyle = goldGrad(ctx, -54, -4, -20, 4, t);
  ctx.fill();
  ctx.strokeStyle = '#181006';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Blooming 5-Petal Antique-Gold Lotus Crossguard (Row 1 #3 signature!)
  const drawPetal = (ang: number, len: number, wid: number) => {
    ctx.save();
    ctx.translate(-17, 0);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.38, -wid, len * 0.85, -wid * 0.72, len, 0);
    ctx.bezierCurveTo(len * 0.85, wid * 0.72, len * 0.38, wid, 0, 0);
    ctx.closePath();
    ctx.fillStyle = goldGrad(ctx, 0, -wid, len, wid, t);
    ctx.fill();
    ctx.strokeStyle = '#241407';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  };
  drawPetal(-1.35, 22, 8.2);
  drawPetal(1.35, 22, 8.2);
  drawPetal(-0.62, 18, 7);
  drawPetal(0.62, 18, 7);
  drawPetal(0, 16, 6.2);

  // Jade lotus heart jewel & faceted jade pommel
  drawFacetedDiamondGem(ctx, -17, 0, 5.4, 5.4, '#d1fae5', '#10b981', '#064e3b', t, 0x2dd4bf);
  drawFacetedDiamondGem(ctx, -58, 0, 5.5, 4.6, '#ccfbf1', '#14b8a6', '#115e59', t, 0x2dd4bf);

  drawStarGlint(ctx, 50, -3, 8, '#ecfdf5', 0.92);
  ctx.restore();
}

function paintHammer(ctx: CanvasRenderingContext2D, input: GildedIconBakeInput, t: MotifTheme): void {
  const isThunder = t.motif === 'thunder' || (input.modelId ?? '').includes('thunder');
  paintBacklight(ctx, 84, 56, 62, isThunder ? 0x60a5fa : t.glowHex, Math.max(isThunder ? 0.8 : 0.2, t.glowStrength), 0xfacc15);

  ctx.save();
  ctx.translate(72, 72);
  ctx.rotate(-Math.PI / 4);

  // Handle (from pommel bottom-left to head top-right)
  ctx.beginPath();
  ctx.roundRect(-62, -5.5, 86, 11, 4);
  ctx.fillStyle = ironGrad(ctx, -62, -6, 24, 6, t);
  ctx.fill();
  ctx.strokeStyle = '#100c0a';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Leather cross-wrapping & gold rings
  ctx.strokeStyle = goldGrad(ctx, -58, -5, 16, 5, t);
  ctx.lineWidth = 2.2;
  for (let hx = -50; hx <= 6; hx += 10) {
    ctx.beginPath();
    ctx.moveTo(hx, -5.4);
    ctx.lineTo(hx + 4, 5.4);
    ctx.stroke();
  }
  for (const rx of [-52, -16, 8]) {
    ctx.fillStyle = goldGrad(ctx, rx - 3, -7.2, rx + 3, 7.2, t);
    ctx.strokeStyle = '#160d07';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(rx - 3, -7, 6, 14, 2);
    ctx.fill();
    ctx.stroke();
  }

  // Pommel jewel cap
  ctx.beginPath();
  ctx.arc(-63, 0, 7.8, 0, Math.PI * 2);
  ctx.fillStyle = goldGrad(ctx, -70, -8, -56, 8, t);
  ctx.fill();
  ctx.strokeStyle = '#120a05';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  drawFacetedDiamondGem(ctx, -63, 0, 3.8, 3.8, t.gemBright, t.gemMid, t.gemDeep, t);

  // Monumental Sculpted 3D Chamfered Warhammer Head (Row 1 #4!)
  const hx = 26;
  const hw = 30; // along shaft
  const hh = 58; // perpendicular to shaft
  const ch = 7;

  ctx.save();
  if (isThunder) {
    ctx.shadowColor = '#60a5fa';
    ctx.shadowBlur = 14;
  }
  ctx.beginPath();
  ctx.moveTo(hx - hw / 2 + ch, -hh / 2);
  ctx.lineTo(hx + hw / 2 - ch, -hh / 2);
  ctx.lineTo(hx + hw / 2, -hh / 2 + ch);
  ctx.lineTo(hx + hw / 2, hh / 2 - ch);
  ctx.lineTo(hx + hw / 2 - ch, hh / 2);
  ctx.lineTo(hx - hw / 2 + ch, hh / 2);
  ctx.lineTo(hx - hw / 2, hh / 2 - ch);
  ctx.lineTo(hx - hw / 2, -hh / 2 + ch);
  ctx.closePath();

  const headGrad = ctx.createLinearGradient(hx - 18, -32, hx + 18, 32);
  headGrad.addColorStop(0, isThunder ? '#93c5fd' : '#cbd5e1');
  headGrad.addColorStop(0.28, isThunder ? '#3b4c7a' : '#64748b');
  headGrad.addColorStop(0.72, isThunder ? '#1e2745' : '#334155');
  headGrad.addColorStop(1, '#11141f');
  ctx.fillStyle = headGrad;
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#0e0c12';
  ctx.stroke();
  ctx.restore();

  // Top & bottom beveled gold end-caps + Norse filigree panels
  ctx.strokeStyle = goldGrad(ctx, hx - 16, -30, hx + 16, 30, t);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(hx - hw / 2 + 3.5, -hh / 2 + 3.5, hw - 7, hh - 7, 4);
  ctx.stroke();

  // Glowing electric-sapphire rune bands on upper/lower hammer blocks
  if (isThunder) {
    ctx.save();
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 8;
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(hx - 9, -22);
    ctx.lineTo(hx + 9, -22);
    ctx.moveTo(hx - 9, 22);
    ctx.lineTo(hx + 9, 22);
    ctx.moveTo(hx - 6, -15);
    ctx.lineTo(hx + 6, -15);
    ctx.moveTo(hx - 6, 15);
    ctx.lineTo(hx + 6, 15);
    ctx.stroke();

    // Subtle jagged lightning arcs around hammer head
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(hx + 16, -24);
    ctx.lineTo(hx + 24, -14);
    ctx.lineTo(hx + 19, -7);
    ctx.lineTo(hx + 27, 4);
    ctx.moveTo(hx - 16, 18);
    ctx.lineTo(hx - 23, 8);
    ctx.lineTo(hx - 18, 1);
    ctx.stroke();
    ctx.restore();
  }

  // Center raised diamond medallion plaque & glowing faceted sapphire core
  ctx.fillStyle = goldGrad(ctx, hx - 11, -11, hx + 11, 11, t);
  ctx.strokeStyle = '#120c08';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(hx, -13);
  ctx.lineTo(hx + 13, 0);
  ctx.lineTo(hx, 13);
  ctx.lineTo(hx - 13, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawFacetedDiamondGem(
    ctx,
    hx,
    0,
    7.2,
    7.2,
    isThunder ? '#e0f2fe' : '#e2e8f0',
    isThunder ? '#38bdf8' : '#94a3b8',
    isThunder ? '#1d4ed8' : '#334155',
    t,
    isThunder ? 0x38bdf8 : undefined,
  );
  if (isThunder) {
    drawStarGlint(ctx, hx + 1, -1, 8, '#f0f9ff', 0.92);
  }
  ctx.restore();
}

function paintStaff(ctx: CanvasRenderingContext2D, input: GildedIconBakeInput, t: MotifTheme): void {
  const id = (input.modelId ?? '').toLowerCase();
  const isVoid = t.motif === 'abyss' || id.includes('void');
  const isFlame = t.motif === 'dragon' || id.includes('flame');

  const orbBright = isVoid ? '#f5d0fe' : isFlame ? '#fef08a' : '#e0f2fe';
  const orbMid = isVoid ? '#c026d3' : isFlame ? '#f97316' : '#38bdf8';
  const orbDeep = isVoid ? '#3b0764' : isFlame ? '#9a1c11' : '#1d4ed8';
  const orbGlow = isVoid ? 0xd946ef : isFlame ? 0xff6b22 : 0x38bdf8;

  paintBacklight(ctx, 96, 48, 60, orbGlow, Math.max(0.72, t.glowStrength));

  ctx.save();
  ctx.translate(72, 72);
  ctx.rotate(-Math.PI / 4);

  // Carved bronze/gold scepter shaft
  ctx.beginPath();
  ctx.roundRect(-62, -4.4, 84, 8.8, 3.5);
  ctx.fillStyle = isFlame || isVoid ? goldGrad(ctx, -62, -5, 22, 5, t) : ironGrad(ctx, -62, -5, 22, 5, t);
  ctx.fill();
  ctx.strokeStyle = '#160c06';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Spiraling ornate antique-gold filigree ribbons around upper shaft
  ctx.strokeStyle = goldGrad(ctx, -40, -10, 26, 10, t);
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-22, -5);
  ctx.bezierCurveTo(-12, -12, -2, 12, 8, -7);
  ctx.bezierCurveTo(16, -14, 22, 10, 30, -2);
  ctx.stroke();

  // Bottom glowing finial gemstone
  ctx.beginPath();
  ctx.moveTo(-58, -6);
  ctx.lineTo(-70, 0);
  ctx.lineTo(-58, 6);
  ctx.closePath();
  ctx.fillStyle = goldGrad(ctx, -70, -6, -58, 6, t);
  ctx.fill();
  ctx.strokeStyle = '#160c06';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  drawFacetedDiamondGem(ctx, -60, 0, 3.8, 3.8, orbBright, orbMid, orbDeep, t, orbGlow);

  // Grand Baroque Spiral Cradle Headpiece (Row 1 #6!)
  const ox = 38;
  ctx.beginPath();
  ctx.moveTo(16, -6);
  ctx.bezierCurveTo(20, -26, 48, -32, 62, -16);
  ctx.bezierCurveTo(68, -8, 66, 8, 56, 16);
  ctx.bezierCurveTo(44, 24, 24, 22, 18, 8);
  ctx.strokeStyle = '#180d05';
  ctx.lineWidth = 9.5;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = goldGrad(ctx, 16, -28, 64, 22, t);
  ctx.lineWidth = 5.6;
  ctx.stroke();

  // Secondary inner filigree horns clutching the orb
  ctx.beginPath();
  ctx.moveTo(18, 4);
  ctx.bezierCurveTo(26, 18, 46, 22, 56, 10);
  ctx.strokeStyle = '#180d05';
  ctx.lineWidth = 6.2;
  ctx.stroke();
  ctx.strokeStyle = goldGrad(ctx, 18, 4, 56, 20, t);
  ctx.lineWidth = 3.4;
  ctx.stroke();

  // Void staff extra cosmic halo ring
  if (isVoid) {
    ctx.save();
    ctx.translate(ox, -2);
    ctx.rotate(0.45);
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Radiant Faceted Elemental Sphere Core
  drawFacetedOrb(ctx, ox, -2, 14.5, orbBright, orbMid, orbDeep, orbGlow, Math.max(0.75, t.glowStrength));
  drawStarGlint(ctx, ox - 5, -7, 8, '#ffffff', 0.95);
  ctx.restore();
}

function paintBow(ctx: CanvasRenderingContext2D, input: GildedIconBakeInput, t: MotifTheme): void {
  const isPulse = t.motif === 'cyber' || (input.modelId ?? '').includes('pulse');
  const stringHex = isPulse ? 0x00f5ff : 0xfde047;
  paintBacklight(ctx, 74, 70, 58, stringHex, Math.max(0.55, t.glowStrength));

  ctx.save();
  // Taut luminous energy bowstring (Row 1 #7 diagonal recurve orientation!)
  ctx.save();
  ctx.shadowColor = hexCss(stringHex);
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(27, 120);
  ctx.lineTo(120, 27);
  ctx.strokeStyle = hexCss(stringHex);
  ctx.lineWidth = isPulse ? 2.8 : 2.1;
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.restore();

  // Sculpted Recurve Bow Stave arching from top-right (122,22) via top-left belly (48,48) to bottom-left (22,122)
  const drawStave = () => {
    ctx.beginPath();
    ctx.moveTo(124, 22);
    ctx.bezierCurveTo(108, 34, 94, 20, 74, 34);
    ctx.bezierCurveTo(56, 46, 46, 56, 34, 74);
    ctx.bezierCurveTo(20, 94, 34, 108, 22, 124);
  };

  drawStave();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 12.5;
  ctx.strokeStyle = '#120b06';
  ctx.stroke();

  drawStave();
  ctx.lineWidth = 8.4;
  ctx.strokeStyle = isPulse ? ironGrad(ctx, 26, 26, 118, 118, t) : goldGrad(ctx, 26, 26, 118, 118, t);
  ctx.stroke();

  // Inner dragonbone/gold spine ridge highlight
  drawStave();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = isPulse ? '#7dd3fc' : '#fff4cc';
  ctx.stroke();

  // Ornate center riser crest aligned precisely to the bow belly (52, 52)
  ctx.save();
  ctx.translate(52, 52);
  ctx.rotate(-Math.PI / 4);
  ctx.beginPath();
  ctx.moveTo(-18, -7);
  ctx.lineTo(0, -13);
  ctx.lineTo(18, -7);
  ctx.lineTo(14, 7);
  ctx.lineTo(0, 11);
  ctx.lineTo(-14, 7);
  ctx.closePath();
  ctx.fillStyle = goldGrad(ctx, -18, -12, 18, 12, t);
  ctx.fill();
  ctx.strokeStyle = '#140b06';
  ctx.lineWidth = 2;
  ctx.stroke();
  drawFacetedDiamondGem(
    ctx,
    0,
    -1,
    5.4,
    5.4,
    isPulse ? '#e0f2fe' : '#fef08a',
    isPulse ? '#00f5ff' : '#f59e0b',
    isPulse ? '#0369a1' : '#9a3412',
    t,
    stringHex,
  );
  ctx.restore();

  // Pulse crossbow glowing energy arrow knocked diagonally
  if (isPulse) {
    ctx.save();
    ctx.shadowColor = '#00f5ff';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(74, 74);
    ctx.lineTo(36, 36);
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 3.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(28, 28);
    ctx.lineTo(44, 34);
    ctx.lineTo(34, 44);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  }

  // Tip ornaments & optical glint
  drawStarGlint(ctx, 120, 26, 6.5, '#fffbeb', 0.9);
  drawStarGlint(ctx, 26, 120, 6.5, '#fffbeb', 0.85);
  ctx.restore();
}

function paintSaber(ctx: CanvasRenderingContext2D, input: GildedIconBakeInput, t: MotifTheme): void {
  const id = (input.modelId ?? '').toLowerCase();
  const isPlasma =
    id.includes('plasma') ||
    id.includes('crimson') ||
    id.includes('greed') ||
    t.motif === 'cyber' ||
    t.motif === 'gold';
  const isRune = id.includes('rune');

  const bladeHex =
    id.includes('crimson')
      ? 0xff2d55
      : id.includes('greed') || t.motif === 'gold'
        ? 0xfbbf24
        : isPlasma
          ? 0x00f5ff
          : isRune
            ? 0x38bdf8
            : 0xcbd5e1;

  paintBacklight(ctx, 82, 62, 60, bladeHex, isPlasma ? 0.85 : isRune ? 0.55 : 0.16);

  ctx.save();
  ctx.translate(72, 72);
  ctx.rotate(-Math.PI / 4);

  if (isPlasma) {
    // Glowing plasma blade
    ctx.save();
    ctx.shadowColor = hexCss(bladeHex);
    ctx.shadowBlur = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(72, 0);
    ctx.strokeStyle = rgbaCss(bladeHex, 0.55);
    ctx.lineWidth = 17;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(72, 0);
    ctx.strokeStyle = hexCss(mixHex(bladeHex, 0xffffff, 0.25));
    ctx.lineWidth = 9.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-14, -2.5);
    ctx.lineTo(68, -1.2);
    ctx.lineTo(75, 0);
    ctx.lineTo(68, 1.2);
    ctx.lineTo(-14, 2.5);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  } else {
    // Classic Forged-Iron / Arcane Rune Single-Hand Sword
    ctx.beginPath();
    ctx.moveTo(-16, -8);
    ctx.lineTo(54, -7.2);
    ctx.lineTo(74, 0);
    ctx.lineTo(54, 7.2);
    ctx.lineTo(-16, 8);
    ctx.closePath();
    const steel = ctx.createLinearGradient(0, -8, 0, 8);
    steel.addColorStop(0, '#f1f5f9');
    steel.addColorStop(0.46, isRune ? '#7dd3fc' : '#94a3b8');
    steel.addColorStop(0.54, isRune ? '#1d4ed8' : '#475569');
    steel.addColorStop(1, '#1e293b');
    ctx.fillStyle = steel;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#111318';
    ctx.stroke();

    // Central fuller line (glowing sapphire runes for rune sword)
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(64, 0);
    ctx.strokeStyle = isRune ? '#7dd3fc' : '#e2e8f0';
    ctx.lineWidth = isRune ? 2.6 : 1.8;
    ctx.stroke();
    if (isRune) {
      ctx.fillStyle = '#ffffff';
      for (const rx of [6, 20, 34, 48]) {
        ctx.beginPath();
        ctx.arc(rx, 0, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Hilt & Sculpted Antique-Gold Guard
  ctx.beginPath();
  ctx.roundRect(-56, -4.8, 38, 9.6, 3);
  ctx.fillStyle = ironGrad(ctx, -56, -5, -18, 5, t);
  ctx.fill();
  ctx.strokeStyle = '#120a06';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  for (const rx of [-46, -36, -26]) {
    ctx.fillStyle = goldGrad(ctx, rx - 2, -5.8, rx + 2, 5.8, t);
    ctx.fillRect(rx - 1.8, -5.2, 3.6, 10.4);
  }

  // Winged Emitter / Crossguard
  ctx.beginPath();
  ctx.moveTo(-22, -6);
  ctx.bezierCurveTo(-18, -19, -8, -22, -2, -16);
  ctx.lineTo(-10, -7);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-10, 7);
  ctx.lineTo(-2, 16);
  ctx.bezierCurveTo(-8, 22, -18, 19, -22, 6);
  ctx.closePath();
  ctx.fillStyle = goldGrad(ctx, -22, -20, -2, 20, t);
  ctx.fill();
  ctx.strokeStyle = '#160c05';
  ctx.lineWidth = 1.9;
  ctx.stroke();

  drawFacetedDiamondGem(
    ctx,
    -15,
    0,
    4.8,
    5.2,
    t.gemBright,
    id.includes('greed') ? '#10b981' : hexCss(bladeHex),
    t.gemDeep,
    t,
    bladeHex,
  );

  // Pommel
  ctx.beginPath();
  ctx.arc(-59, 0, 6.8, 0, Math.PI * 2);
  ctx.fillStyle = goldGrad(ctx, -66, -7, -52, 7, t);
  ctx.fill();
  ctx.strokeStyle = '#160c05';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  if (isPlasma || isRune) {
    drawStarGlint(ctx, 48, -2, 7.5, '#ffffff', 0.9);
  }
  ctx.restore();
}

function paintWeapon(ctx: CanvasRenderingContext2D, input: GildedIconBakeInput, t: MotifTheme): void {
  const id = (input.modelId ?? '').toLowerCase();
  if (
    id.includes('scythe') ||
    (input.weaponArchetype === 'greatsword' && (t.motif === 'abyss' || input.setId === 'abyss_reaper'))
  ) {
    paintAbyssScythe(ctx, t);
    return;
  }

  switch (input.weaponArchetype) {
    case 'greatsword':
      paintGreatsword(ctx, input, t);
      return;
    case 'doublesaber':
      paintDoublesaber(ctx, input, t);
      return;
    case 'flyingsword':
      paintFlyingSword(ctx, input, t);
      return;
    case 'hammer':
      paintHammer(ctx, input, t);
      return;
    case 'staff':
      paintStaff(ctx, input, t);
      return;
    case 'bow':
      paintBow(ctx, input, t);
      return;
    case 'saber':
    default:
      paintSaber(ctx, input, t);
      return;
  }
}

/* ============================================================================
 * HELMET PAINTERS (All 7 Motifs — Dragon Crown, Cyber Visor, Lotus, Abyss, Thunder, Gold, Iron)
 * ============================================================================ */

function paintHelmet(ctx: CanvasRenderingContext2D, input: GildedIconBakeInput, t: MotifTheme): void {
  paintBacklight(ctx, 72, 72, 60, t.glowHex, Math.max(0.35, t.glowStrength));
  ctx.save();

  if (t.motif === 'lotus') {
    // Imperial Jade-Gold Lotus Star Crown
    // Back halo aura ring
    ctx.strokeStyle = rgbaCss(0x2dd4bf, 0.55);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(72, 72, 46, 0, Math.PI * 2);
    ctx.stroke();

    // Flowing gold hairpin wings
    ctx.beginPath();
    ctx.moveTo(18, 72);
    ctx.lineTo(126, 72);
    ctx.strokeStyle = goldGrad(ctx, 18, 68, 126, 76, t);
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Sculpted gold lotus petals rising into crown
    const drawCrownPetal = (cx: number, cy: number, ang: number, h: number, w: number, jade: boolean) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-w, -h * 0.4, -w * 0.7, -h * 0.85, 0, -h);
      ctx.bezierCurveTo(w * 0.7, -h * 0.85, w, -h * 0.4, 0, 0);
      ctx.closePath();
      ctx.fillStyle = jade ? enamelGrad(ctx, -w, -h, w, 0, t) : goldGrad(ctx, -w, -h, w, 0, t);
      ctx.fill();
      ctx.strokeStyle = '#181007';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    };
    drawCrownPetal(72, 96, -0.78, 52, 16, false);
    drawCrownPetal(72, 96, 0.78, 52, 16, false);
    drawCrownPetal(72, 98, -0.38, 62, 18, true);
    drawCrownPetal(72, 98, 0.38, 62, 18, true);
    drawCrownPetal(72, 100, 0, 74, 21, true);

    // Ornate golden headband base
    ctx.beginPath();
    ctx.moveTo(32, 92);
    ctx.quadraticCurveTo(72, 114, 112, 92);
    ctx.lineTo(106, 106);
    ctx.quadraticCurveTo(72, 124, 38, 106);
    ctx.closePath();
    ctx.fillStyle = goldGrad(ctx, 32, 92, 112, 118, t);
    ctx.fill();
    ctx.strokeStyle = '#160d06';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    drawFacetedDiamondGem(ctx, 72, 86, 10, 12, '#d1fae5', '#2dd4bf', '#065f46', t, 0x2dd4bf);
    drawStarGlint(ctx, 72, 34, 8, '#fef9c3', 0.9);
    ctx.restore();
    return;
  }

  if (t.motif === 'gold') {
    // Imperial Golden Dragon-King Jeweled Crown
    ctx.beginPath();
    ctx.moveTo(28, 104);
    ctx.lineTo(20, 48);
    ctx.lineTo(44, 68);
    ctx.lineTo(54, 34);
    ctx.lineTo(66, 62);
    ctx.lineTo(72, 22);
    ctx.lineTo(78, 62);
    ctx.lineTo(90, 34);
    ctx.lineTo(100, 68);
    ctx.lineTo(124, 48);
    ctx.lineTo(116, 104);
    ctx.quadraticCurveTo(72, 118, 28, 104);
    ctx.closePath();
    ctx.fillStyle = goldGrad(ctx, 22, 24, 122, 114, t);
    ctx.fill();
    ctx.strokeStyle = '#1d1004';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Crimson inner crown velvet dome
    ctx.beginPath();
    ctx.arc(72, 86, 32, Math.PI, 0);
    ctx.fillStyle = 'rgba(136,19,24,0.68)';
    ctx.fill();

    // Base band with bevel
    ctx.beginPath();
    ctx.moveTo(28, 92);
    ctx.quadraticCurveTo(72, 104, 116, 92);
    ctx.lineTo(114, 106);
    ctx.quadraticCurveTo(72, 118, 30, 106);
    ctx.closePath();
    ctx.fillStyle = goldGrad(ctx, 28, 90, 116, 116, t);
    ctx.fill();
    ctx.strokeStyle = '#1d1004';
    ctx.lineWidth = 2;
    ctx.stroke();

    drawFacetedDiamondGem(ctx, 72, 84, 10, 12, '#a7f3d0', '#10b981', '#065f46', t, 0x34d399);
    drawFacetedDiamondGem(ctx, 44, 96, 5.5, 6.5, '#fecdd3', '#e11d48', '#881337', t);
    drawFacetedDiamondGem(ctx, 100, 96, 5.5, 6.5, '#fecdd3', '#e11d48', '#881337', t);
    drawStarGlint(ctx, 72, 22, 8, '#fffbeb', 0.95);
    ctx.restore();
    return;
  }

  if (t.motif === 'abyss') {
    // Abyss Reaper Draped Obsidian Hood + Crimson Glowing Skull Eyes
    ctx.beginPath();
    ctx.moveTo(72, 16);
    ctx.bezierCurveTo(106, 22, 122, 54, 116, 114);
    ctx.quadraticCurveTo(96, 124, 72, 120);
    ctx.quadraticCurveTo(48, 124, 28, 114);
    ctx.bezierCurveTo(22, 54, 38, 22, 72, 16);
    ctx.closePath();
    const hoodGrad = ctx.createLinearGradient(28, 18, 116, 118);
    hoodGrad.addColorStop(0, '#5b2d8a');
    hoodGrad.addColorStop(0.5, '#271042');
    hoodGrad.addColorStop(1, '#0d0618');
    ctx.fillStyle = hoodGrad;
    ctx.fill();
    ctx.strokeStyle = goldGrad(ctx, 26, 20, 118, 118, t);
    ctx.lineWidth = 3;
    ctx.stroke();

    // Hollow shadowed face opening
    ctx.beginPath();
    ctx.moveTo(72, 34);
    ctx.bezierCurveTo(94, 42, 98, 74, 88, 104);
    ctx.quadraticCurveTo(72, 114, 56, 104);
    ctx.bezierCurveTo(46, 74, 50, 42, 72, 34);
    ctx.closePath();
    ctx.fillStyle = '#07030c';
    ctx.fill();
    ctx.strokeStyle = goldGrad(ctx, 48, 36, 96, 108, t);
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Subtle spectral bone mask chin/nose
    ctx.beginPath();
    ctx.moveTo(58, 86);
    ctx.lineTo(64, 102);
    ctx.lineTo(80, 102);
    ctx.lineTo(86, 86);
    ctx.lineTo(72, 92);
    ctx.closePath();
    ctx.fillStyle = '#382a4a';
    ctx.fill();

    // Piercing glowing crimson eyes
    ctx.save();
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.moveTo(54, 68);
    ctx.lineTo(67, 73);
    ctx.lineTo(60, 78);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(90, 68);
    ctx.lineTo(77, 73);
    ctx.lineTo(84, 78);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(62, 73, 1.8, 0, Math.PI * 2);
    ctx.arc(82, 73, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawFacetedDiamondGem(ctx, 72, 30, 5.2, 6.2, '#fecdd3', '#f43f5e', '#700921', t, 0xf43f5e);
    ctx.restore();
    return;
  }

  // DRAGON / THUNDER / CYBER / IRON SCULPTED WAR HELM (Row 2 #1 flagship silhouette!)
  const isDragon = t.motif === 'dragon';
  const isThunder = t.motif === 'thunder';
  const isCyber = t.motif === 'cyber';

  // Side Horns (Dragon) or Valkyrie Wings (Thunder) or Cyber Sensor Fins
  if (isDragon) {
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.translate(72, 0);
      ctx.scale(side, 1);
      ctx.beginPath();
      ctx.moveTo(26, 62);
      ctx.bezierCurveTo(48, 52, 56, 32, 42, 16);
      ctx.bezierCurveTo(42, 32, 34, 42, 20, 44);
      ctx.closePath();
      const hornGrad = ctx.createLinearGradient(20, 58, 48, 16);
      hornGrad.addColorStop(0, '#5a3b1a');
      hornGrad.addColorStop(0.55, '#d6b06d');
      hornGrad.addColorStop(1, '#fff6d6');
      ctx.fillStyle = hornGrad;
      ctx.fill();
      ctx.strokeStyle = '#180d05';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Horn ridge striations
      ctx.strokeStyle = 'rgba(42,22,8,0.52)';
      ctx.lineWidth = 1.4;
      for (const [x1, y1, x2, y2] of [
        [28, 52, 35, 44],
        [34, 44, 42, 37],
        [39, 35, 46, 28],
      ]) {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.restore();
    }
  } else if (isThunder) {
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.translate(72, 0);
      ctx.scale(side, 1);
      ctx.beginPath();
      ctx.moveTo(24, 68);
      ctx.lineTo(58, 22);
      ctx.lineTo(54, 42);
      ctx.lineTo(62, 40);
      ctx.lineTo(48, 60);
      ctx.lineTo(55, 62);
      ctx.lineTo(28, 78);
      ctx.closePath();
      ctx.fillStyle = goldGrad(ctx, 24, 24, 60, 78, t);
      ctx.fill();
      ctx.strokeStyle = '#141226';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
    }
  } else if (isCyber) {
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.translate(72, 0);
      ctx.scale(side, 1);
      ctx.beginPath();
      ctx.moveTo(32, 66);
      ctx.lineTo(54, 34);
      ctx.lineTo(48, 62);
      ctx.lineTo(36, 78);
      ctx.closePath();
      ctx.fillStyle = goldGrad(ctx, 32, 34, 54, 78, t);
      ctx.fill();
      ctx.strokeStyle = '#0d1522';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Main Sculpted Vaulted Forged-Iron Helm Dome & Cheekplates
  ctx.beginPath();
  ctx.moveTo(72, 24);
  ctx.bezierCurveTo(96, 26, 110, 48, 110, 74);
  ctx.lineTo(106, 110);
  ctx.lineTo(84, 122);
  ctx.lineTo(84, 92);
  ctx.lineTo(72, 82);
  ctx.lineTo(60, 92);
  ctx.lineTo(60, 122);
  ctx.lineTo(38, 110);
  ctx.lineTo(34, 74);
  ctx.bezierCurveTo(34, 48, 48, 26, 72, 24);
  ctx.closePath();
  ctx.fillStyle = ironGrad(ctx, 34, 24, 110, 122, t);
  ctx.fill();
  ctx.strokeStyle = goldGrad(ctx, 34, 24, 110, 122, t);
  ctx.lineWidth = 3.6;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#120a05';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Dark inner face opening shadow
  ctx.beginPath();
  ctx.moveTo(48, 72);
  ctx.lineTo(72, 64);
  ctx.lineTo(96, 72);
  ctx.lineTo(88, 114);
  ctx.lineTo(72, 122);
  ctx.lineTo(56, 114);
  ctx.closePath();
  ctx.fillStyle = '#0a0706';
  ctx.fill();

  // Sculpted Gold Forehead Crest & Nasal Ridge
  ctx.beginPath();
  ctx.moveTo(72, 20);
  ctx.lineTo(82, 54);
  ctx.lineTo(72, 82);
  ctx.lineTo(62, 54);
  ctx.closePath();
  ctx.fillStyle = goldGrad(ctx, 62, 20, 82, 82, t);
  ctx.fill();
  ctx.strokeStyle = '#160d06';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Visor / Glowing Eyes
  if (isCyber) {
    ctx.save();
    ctx.shadowColor = '#00f5ff';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(42, 72);
    ctx.lineTo(72, 66);
    ctx.lineTo(102, 72);
    ctx.lineTo(96, 84);
    ctx.lineTo(72, 79);
    ctx.lineTo(48, 84);
    ctx.closePath();
    const vg = ctx.createLinearGradient(42, 72, 102, 82);
    vg.addColorStop(0, '#0284c7');
    vg.addColorStop(0.5, '#00f5ff');
    vg.addColorStop(1, '#e879f9');
    ctx.fillStyle = vg;
    ctx.fill();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  } else {
    const eyeHex = isDragon ? 0xff4518 : isThunder ? 0x38bdf8 : input.glowColor ?? 0x94a3b8;
    if (isDragon || isThunder || t.glowStrength > 0.3) {
      ctx.save();
      ctx.shadowColor = hexCss(eyeHex);
      ctx.shadowBlur = 10;
      ctx.fillStyle = hexCss(mixHex(eyeHex, 0xffffff, 0.25));
      ctx.beginPath();
      ctx.moveTo(50, 77);
      ctx.lineTo(65, 81);
      ctx.lineTo(58, 86);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(94, 77);
      ctx.lineTo(79, 81);
      ctx.lineTo(86, 86);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      // Classic iron visor slit
      ctx.fillStyle = '#09090b';
      ctx.fillRect(50, 77, 44, 6);
    }
  }

  // Forehead Center Gem
  drawFacetedDiamondGem(
    ctx,
    72,
    48,
    5.4,
    7.2,
    t.gemBright,
    t.gemMid,
    t.gemDeep,
    t,
    t.glowStrength > 0.25 ? t.glowHex : undefined,
  );
  ctx.restore();
}

/* ============================================================================
 * ARMOR PAINTERS (Crimson Dragon-Scale Cuirass, Cyber Mech, Lotus Robe, Thunder, Abyss, Iron/Cloth)
 * ============================================================================ */

function paintArmor(ctx: CanvasRenderingContext2D, t: MotifTheme): void {
  paintBacklight(ctx, 72, 72, 62, t.glowHex, Math.max(0.32, t.glowStrength));
  ctx.save();

  const isDragon = t.motif === 'dragon';
  const isCyber = t.motif === 'cyber';
  const isLotus = t.motif === 'lotus';
  const isCloth = t.motif === 'cloth';
  const isAbyss = t.motif === 'abyss';
  const isThunder = t.motif === 'thunder';

  // Sculpted Torso Cuirass Silhouette (Row 2 #2!)
  ctx.beginPath();
  ctx.moveTo(54, 24);
  ctx.quadraticCurveTo(72, 34, 90, 24);
  ctx.lineTo(106, 36);
  ctx.lineTo(100, 74);
  ctx.lineTo(94, 118);
  ctx.quadraticCurveTo(72, 128, 50, 118);
  ctx.lineTo(44, 74);
  ctx.lineTo(38, 36);
  ctx.closePath();

  if (isDragon) {
    const cg = ctx.createLinearGradient(42, 26, 102, 122);
    cg.addColorStop(0, '#ef4444');
    cg.addColorStop(0.42, '#991b1b');
    cg.addColorStop(1, '#3b0a0a');
    ctx.fillStyle = cg;
  } else if (isLotus) {
    const lg = ctx.createLinearGradient(42, 26, 102, 122);
    lg.addColorStop(0, '#2dd4bf');
    lg.addColorStop(0.48, '#115e59');
    lg.addColorStop(1, '#082f2e');
    ctx.fillStyle = lg;
  } else if (isThunder) {
    const tg = ctx.createLinearGradient(42, 26, 102, 122);
    tg.addColorStop(0, '#6366f1');
    tg.addColorStop(0.5, '#312e81');
    tg.addColorStop(1, '#12132e');
    ctx.fillStyle = tg;
  } else if (isAbyss) {
    const ag = ctx.createLinearGradient(42, 26, 102, 122);
    ag.addColorStop(0, '#581c87');
    ag.addColorStop(0.55, '#25103d');
    ag.addColorStop(1, '#0e0717');
    ctx.fillStyle = ag;
  } else if (isCyber) {
    ctx.fillStyle = ironGrad(ctx, 40, 24, 104, 122, t);
  } else if (isCloth) {
    const tg = ctx.createLinearGradient(42, 26, 102, 122);
    tg.addColorStop(0, '#64748b');
    tg.addColorStop(0.55, '#334155');
    tg.addColorStop(1, '#18202c');
    ctx.fillStyle = tg;
  } else {
    const ig = ctx.createLinearGradient(42, 26, 102, 122);
    ig.addColorStop(0, '#e2e8f0');
    ig.addColorStop(0.5, '#64748b');
    ig.addColorStop(1, '#1e293b');
    ctx.fillStyle = ig;
  }
  ctx.fill();
  ctx.strokeStyle = goldGrad(ctx, 40, 24, 104, 124, t);
  ctx.lineWidth = isCloth ? 2.4 : 3.4;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Layered Sculpted Pauldrons (Left & Right)
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.translate(72, 0);
    ctx.scale(side, 1);

    // Outer shoulder plate
    ctx.beginPath();
    ctx.moveTo(22, 28);
    ctx.bezierCurveTo(46, 26, 62, 42, 58, 66);
    ctx.bezierCurveTo(46, 70, 34, 66, 26, 56);
    ctx.closePath();
    ctx.fillStyle = isDragon
      ? '#b91c1c'
      : isLotus
        ? '#0f766e'
        : isThunder
          ? '#3730a3'
          : isAbyss
            ? '#3b0764'
            : ironGrad(ctx, 22, 28, 58, 68, t);
    ctx.fill();
    ctx.strokeStyle = goldGrad(ctx, 22, 28, 58, 68, t);
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Layered pauldron scale/flute ridges
    ctx.strokeStyle = goldGrad(ctx, 28, 36, 56, 62, t);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(28, 38);
    ctx.quadraticCurveTo(46, 39, 55, 50);
    ctx.moveTo(28, 48);
    ctx.quadraticCurveTo(44, 50, 54, 60);
    ctx.stroke();

    if (isAbyss) {
      // Gothic shoulder spike
      ctx.beginPath();
      ctx.moveTo(46, 36);
      ctx.lineTo(62, 20);
      ctx.lineTo(55, 44);
      ctx.closePath();
      ctx.fillStyle = goldGrad(ctx, 46, 20, 62, 44, t);
      ctx.fill();
    }
    ctx.restore();
  }

  // Motif-specific Torso Plate Relief Details
  if (isDragon) {
    // Sculpted V-pectoral plates & dragon scale striations
    ctx.strokeStyle = goldGrad(ctx, 46, 48, 98, 96, t);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(47, 56);
    ctx.lineTo(72, 72);
    ctx.lineTo(97, 56);
    ctx.moveTo(50, 74);
    ctx.lineTo(72, 88);
    ctx.lineTo(94, 74);
    ctx.moveTo(52, 92);
    ctx.lineTo(72, 102);
    ctx.lineTo(92, 92);
    ctx.stroke();
  } else if (isCyber) {
    // Glowing cyan/magenta energy conduits on exo-plate
    ctx.save();
    ctx.shadowColor = '#00f5ff';
    ctx.shadowBlur = 8;
    ctx.strokeStyle = '#00f5ff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(48, 52);
    ctx.lineTo(62, 62);
    ctx.lineTo(54, 96);
    ctx.moveTo(96, 52);
    ctx.lineTo(82, 62);
    ctx.lineTo(90, 96);
    ctx.stroke();
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(52, 104);
    ctx.lineTo(92, 104);
    ctx.stroke();
    ctx.restore();
  } else if (isLotus) {
    // Crossed Daoist gold lapel trim
    ctx.strokeStyle = goldGrad(ctx, 48, 34, 96, 114, t);
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(54, 30);
    ctx.lineTo(88, 96);
    ctx.moveTo(90, 30);
    ctx.lineTo(58, 86);
    ctx.stroke();
  } else {
    // Classic breastplate ribs / belt
    ctx.strokeStyle = goldGrad(ctx, 48, 50, 96, 104, t);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(49, 58);
    ctx.quadraticCurveTo(72, 68, 95, 58);
    ctx.moveTo(51, 98);
    ctx.lineTo(93, 98);
    ctx.stroke();
  }

  // Sculpted Waist Belt & Buckle
  ctx.fillStyle = ironGrad(ctx, 48, 98, 96, 112, t);
  ctx.fillRect(50, 98, 44, 11);
  ctx.strokeStyle = goldGrad(ctx, 48, 98, 96, 112, t);
  ctx.lineWidth = 2;
  ctx.strokeRect(50, 98, 44, 11);
  drawFacetedDiamondGem(ctx, 72, 103.5, 5.2, 6.2, t.gemBright, t.gemMid, t.gemDeep, t);

  // Centerpiece Chest Medallion / Core Jewel
  if (isCyber) {
    // Hexagonal cyan arc reactor
    ctx.save();
    ctx.shadowColor = '#00f5ff';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const x = 72 + Math.cos(a) * 12;
      const y = 62 + Math.sin(a) * 12;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = '#00f5ff';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  } else if (isLotus) {
    drawFacetedOrb(ctx, 72, 62, 10.5, '#d1fae5', '#2dd4bf', '#065f46', 0x2dd4bf, 0.9);
  } else if (!isCloth) {
    drawFacetedDiamondGem(
      ctx,
      72,
      62,
      9.5,
      12.5,
      isDragon ? '#fef08a' : t.gemBright,
      isDragon ? '#f97316' : t.gemMid,
      isDragon ? '#9a1c11' : t.gemDeep,
      t,
      t.glowStrength > 0.25 ? t.glowHex : undefined,
    );
  } else {
    // Simple brass clasp for cloth tunic
    ctx.fillStyle = goldGrad(ctx, 66, 52, 78, 64, t);
    ctx.beginPath();
    ctx.arc(72, 58, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/* ============================================================================
 * BOOTS PAINTERS (Pair of 3/4 Armored Greaves — Magma, Cyber, Lotus, Abyss, Leather/Iron)
 * ============================================================================ */

function paintBoots(ctx: CanvasRenderingContext2D, t: MotifTheme): void {
  paintBacklight(ctx, 72, 78, 58, t.glowHex, Math.max(0.32, t.glowStrength));
  ctx.save();

  const isDragon = t.motif === 'dragon';
  const isCyber = t.motif === 'cyber';
  const isLotus = t.motif === 'lotus';
  const isAbyss = t.motif === 'abyss';
  const isLeather = t.motif === 'leather';

  const drawSingleBoot = (ox: number, oy: number, scale: number, isFront: boolean) => {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // Boot shaft + armored foot silhouette (Row 2 #3 twin greaves!)
    ctx.beginPath();
    ctx.moveTo(-8, -42);
    ctx.lineTo(14, -50);
    ctx.lineTo(28, -36);
    ctx.lineTo(22, 16);
    ctx.lineTo(25, 36);
    ctx.quadraticCurveTo(18, 42, -6, 42);
    ctx.lineTo(-28, 38);
    ctx.bezierCurveTo(-34, 34, -32, 22, -20, 18);
    ctx.lineTo(-4, 8);
    ctx.closePath();

    if (isLeather) {
      const lg = ctx.createLinearGradient(-26, -46, 26, 42);
      lg.addColorStop(0, '#9a7b5c');
      lg.addColorStop(0.55, '#594230');
      lg.addColorStop(1, '#261a12');
      ctx.fillStyle = lg;
    } else if (isLotus) {
      const lg = ctx.createLinearGradient(-26, -46, 26, 42);
      lg.addColorStop(0, '#2dd4bf');
      lg.addColorStop(0.55, '#0f5c57');
      lg.addColorStop(1, '#082628');
      ctx.fillStyle = lg;
    } else {
      ctx.fillStyle = ironGrad(ctx, -26, -46, 26, 42, t);
    }
    ctx.fill();
    ctx.strokeStyle = isLeather ? '#1c120b' : goldGrad(ctx, -26, -48, 28, 42, t);
    ctx.lineWidth = isFront ? 3.1 : 2.6;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Heavy armored toe-cap & sole bevel
    ctx.beginPath();
    ctx.moveTo(-30, 34);
    ctx.lineTo(24, 34);
    ctx.lineTo(24, 41);
    ctx.lineTo(-28, 41);
    ctx.closePath();
    ctx.fillStyle = '#181414';
    ctx.fill();
    ctx.strokeStyle = isCyber ? '#00f5ff' : goldGrad(ctx, -28, 34, 24, 41, t);
    ctx.lineWidth = isCyber ? 2.2 : 1.5;
    ctx.stroke();

    // Motif shin artistry
    if (isDragon) {
      // Glowing molten magma fissure running down the greave (Row 2 #3!)
      ctx.save();
      ctx.shadowColor = '#ff5a1f';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(10, -24);
      ctx.lineTo(3, -4);
      ctx.lineTo(12, 10);
      ctx.lineTo(2, 24);
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.restore();
    } else if (isCyber) {
      // Cyan thruster vents & plasma ankle strips
      ctx.save();
      ctx.shadowColor = '#00f5ff';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = '#00f5ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(16, -24);
      ctx.moveTo(0, -6);
      ctx.lineTo(16, -12);
      ctx.moveTo(16, 12);
      ctx.lineTo(26, 18);
      ctx.stroke();
      ctx.restore();
    } else if (isLotus) {
      // Golden cloud-wing cuff curl
      ctx.beginPath();
      ctx.moveTo(18, -28);
      ctx.bezierCurveTo(36, -34, 40, -18, 24, -14);
      ctx.strokeStyle = goldGrad(ctx, 18, -32, 36, -14, t);
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.stroke();
    } else if (isAbyss) {
      // Crimson ghost-fire ankle wisps
      ctx.save();
      ctx.shadowColor = '#a855f7';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(14, 18);
      ctx.quadraticCurveTo(30, 6, 24, -12);
      ctx.stroke();
      ctx.restore();
    } else {
      // Leather straps & brass buckles
      ctx.strokeStyle = goldGrad(ctx, -6, -14, 20, 12, t);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-4, -14);
      ctx.lineTo(20, -14);
      ctx.moveTo(-4, 4);
      ctx.lineTo(18, 4);
      ctx.stroke();
    }

    // Knee-guard diamond jewel
    if (!isLeather) {
      drawFacetedDiamondGem(
        ctx,
        10,
        -31,
        5.5,
        7.5,
        isDragon ? '#fef08a' : t.gemBright,
        isDragon ? '#f97316' : t.gemMid,
        isDragon ? '#9a1c11' : t.gemDeep,
        t,
        t.glowStrength > 0.25 ? t.glowHex : undefined,
      );
    }

    ctx.restore();
  };

  // Back boot (left) then front boot (right) for authentic 3D pair overlap
  drawSingleBoot(52, 72, 0.84, false);
  drawSingleBoot(92, 82, 0.9, true);
  ctx.restore();
}

/* ============================================================================
 * WINGS & CAPES PAINTERS (Dragon Flame, Cyber Crystal, Lotus Bagua Halo, Thunder, Royal/Cloth)
 * ============================================================================ */

function paintWings(ctx: CanvasRenderingContext2D, input: GildedIconBakeInput, t: MotifTheme): void {
  const id = (input.modelId ?? '').toLowerCase();
  const isDragon = t.motif === 'dragon' || id.includes('dragon');
  const isCyber = t.motif === 'cyber' || id.includes('cyber');
  const isLotus = t.motif === 'lotus' || id.includes('lotus');
  const isThunder = t.motif === 'thunder' || id.includes('thunder');
  const isRoyalCape = id.includes('cape_royal');
  const isClothCape = t.motif === 'cloth' || id.includes('cape_cloth');

  paintBacklight(ctx, 72, 72, 66, t.glowHex, Math.max(isClothCape ? 0.1 : 0.72, t.glowStrength));
  ctx.save();

  if (isLotus) {
    // Golden-Jade Bagua 8-Sword Celestial Halo
    // Outer jade spirit ring
    ctx.save();
    ctx.shadowColor = '#2dd4bf';
    ctx.shadowBlur = 14;
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(72, 72, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 8 Radiating Luminous Miniature Flying Swords
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8 - Math.PI / 2;
      ctx.save();
      ctx.translate(72, 72);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(24, -3.5);
      ctx.lineTo(54, -4.2);
      ctx.lineTo(64, 0);
      ctx.lineTo(54, 4.2);
      ctx.lineTo(24, 3.5);
      ctx.closePath();
      const sg = ctx.createLinearGradient(24, 0, 64, 0);
      sg.addColorStop(0, '#0f766e');
      sg.addColorStop(0.55, '#5eead4');
      sg.addColorStop(1, '#ffffff');
      ctx.fillStyle = sg;
      ctx.fill();
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Tiny gold guard
      ctx.fillStyle = goldGrad(ctx, 20, -6, 26, 6, t);
      ctx.fillRect(22, -6.5, 4, 13);
      ctx.restore();
    }

    // Inner Octagonal Antique-Gold Bagua Ring
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i + Math.PI / 8;
      const x = 72 + Math.cos(a) * 26;
      const y = 72 + Math.sin(a) * 26;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = '#0f2828';
    ctx.fill();
    ctx.strokeStyle = goldGrad(ctx, 44, 44, 100, 100, t);
    ctx.lineWidth = 3.4;
    ctx.stroke();

    drawFacetedOrb(ctx, 72, 72, 12, '#d1fae5', '#2dd4bf', '#065f46', 0x2dd4bf, 0.95);
    drawStarGlint(ctx, 72, 72, 9, '#fffbeb', 0.9);
    ctx.restore();
    return;
  }

  if (isClothCape || isRoyalCape) {
    // Sculpted Draped Adventurer / Royal Gold-Brocade Mantle
    ctx.beginPath();
    ctx.moveTo(46, 26);
    ctx.quadraticCurveTo(72, 34, 98, 26);
    ctx.bezierCurveTo(114, 52, 122, 86, 118, 120);
    ctx.quadraticCurveTo(96, 112, 72, 124);
    ctx.quadraticCurveTo(48, 112, 26, 120);
    ctx.bezierCurveTo(22, 86, 30, 52, 46, 26);
    ctx.closePath();
    const cg = ctx.createLinearGradient(28, 26, 116, 124);
    if (isRoyalCape) {
      cg.addColorStop(0, '#ef4444');
      cg.addColorStop(0.5, '#991b1b');
      cg.addColorStop(1, '#3f080d');
    } else {
      cg.addColorStop(0, '#64748b');
      cg.addColorStop(0.55, '#334155');
      cg.addColorStop(1, '#111827');
    }
    ctx.fillStyle = cg;
    ctx.fill();
    ctx.strokeStyle = isRoyalCape ? goldGrad(ctx, 26, 26, 118, 124, t) : '#181414';
    ctx.lineWidth = isRoyalCape ? 4.2 : 2.6;
    ctx.stroke();

    // Sculpted vertical cloak folds
    ctx.strokeStyle = 'rgba(0,0,0,0.42)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(56, 38);
    ctx.quadraticCurveTo(48, 82, 44, 116);
    ctx.moveTo(88, 38);
    ctx.quadraticCurveTo(96, 82, 100, 116);
    ctx.moveTo(72, 42);
    ctx.lineTo(72, 120);
    ctx.stroke();

    // Shoulder Collar & Chain Clasp
    ctx.strokeStyle = goldGrad(ctx, 42, 24, 102, 42, t);
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(46, 32);
    ctx.quadraticCurveTo(72, 46, 98, 32);
    ctx.stroke();
    drawFacetedDiamondGem(
      ctx,
      46,
      32,
      5,
      5,
      t.gemBright,
      isRoyalCape ? '#fbbf24' : '#94a3b8',
      t.gemDeep,
      t,
    );
    drawFacetedDiamondGem(
      ctx,
      98,
      32,
      5,
      5,
      t.gemBright,
      isRoyalCape ? '#fbbf24' : '#94a3b8',
      t.gemDeep,
      t,
    );
    ctx.restore();
    return;
  }

  if (isCyber) {
    // Prismatic Crystal-Feather Cyber Wings in Ornate Antique-Gold Frames (Row 2 #5!)
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.translate(72, 74);
      ctx.scale(side, 1);

      const feathers: [number, number, number, number, string, string][] = [
        [-0.78, 60, 12, 14, '#e0f2fe', '#00f5ff'],
        [-0.45, 56, 11, 12, '#bae6fd', '#38bdf8'],
        [-0.12, 48, 10, 11, '#a5f3fc', '#818cf8'],
        [0.24, 44, 10, 10, '#ddd6fe', '#c084fc'],
        [0.64, 40, 9, 10, '#f5d0fe', '#e879f9'],
        [1.04, 34, 8, 9, '#a5f3fc', '#6366f1'],
      ];

      for (const [ang, len, w, start, c1, c2] of feathers) {
        ctx.save();
        ctx.rotate(ang);
        ctx.shadowColor = c2;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(start, 0);
        ctx.lineTo(start + len * 0.52, -w);
        ctx.lineTo(start + len, 0);
        ctx.lineTo(start + len * 0.52, w);
        ctx.closePath();
        const fg = ctx.createLinearGradient(start, -w, start + len, w);
        fg.addColorStop(0, c1);
        fg.addColorStop(0.55, c2);
        fg.addColorStop(1, '#ffffff');
        ctx.fillStyle = fg;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.82)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        // Inner crystal ridge
        ctx.beginPath();
        ctx.moveTo(start + 3, 0);
        ctx.lineTo(start + len - 3, 0);
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }

      // Ornate Sculpted Antique-Gold Wing Chassis Frame over crystal roots
      ctx.beginPath();
      ctx.moveTo(4, -6);
      ctx.bezierCurveTo(18, -28, 34, -36, 48, -32);
      ctx.bezierCurveTo(32, -16, 28, -2, 34, 18);
      ctx.bezierCurveTo(22, 16, 14, 12, 4, 8);
      ctx.closePath();
      ctx.fillStyle = goldGrad(ctx, 4, -34, 46, 18, t);
      ctx.fill();
      ctx.strokeStyle = '#140c06';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    drawStarGlint(ctx, 26, 36, 7.5, '#e0f2fe', 0.9);
    drawStarGlint(ctx, 118, 36, 7.5, '#fae8ff', 0.9);
    ctx.restore();
    return;
  }

  // DRAGON FLAME / THUNDER / ROYAL GOLD SPREAD WINGS (Row 2 #4!)
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.translate(72, 72);
    ctx.scale(side, 1);

    // Translucent stained-enamel glowing wing membrane
    ctx.save();
    ctx.shadowColor = hexCss(isDragon ? 0xff4d1a : isThunder ? 0x60a5fa : 0xf59e0b);
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(4, -4);
    ctx.bezierCurveTo(16, -34, 34, -48, 46, -42);
    ctx.bezierCurveTo(56, -24, 62, 6, 58, 38);
    ctx.quadraticCurveTo(44, 18, 36, 30);
    ctx.quadraticCurveTo(26, 12, 16, 22);
    ctx.quadraticCurveTo(10, 12, 4, 10);
    ctx.closePath();

    const mg = ctx.createLinearGradient(4, -40, 56, 36);
    if (isDragon) {
      mg.addColorStop(0, '#5c0e09');
      mg.addColorStop(0.35, '#dc2626');
      mg.addColorStop(0.72, '#f97316');
      mg.addColorStop(1, '#fde047');
    } else if (isThunder) {
      mg.addColorStop(0, '#1e1b4b');
      mg.addColorStop(0.45, '#4f46e5');
      mg.addColorStop(0.8, '#38bdf8');
      mg.addColorStop(1, '#e0f2fe');
    } else {
      mg.addColorStop(0, '#78350f');
      mg.addColorStop(0.45, '#f59e0b');
      mg.addColorStop(0.85, '#fef08a');
      mg.addColorStop(1, '#a7f3d0');
    }
    ctx.fillStyle = mg;
    ctx.fill();
    ctx.restore();

    // Sculpted Blackened-Iron & Gold-Edged Wing Finger Ribs
    const drawBone = (x1: number, y1: number, cx: number, cy: number, x2: number, y2: number, w: number) => {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx, cy, x2, y2);
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#120a05';
      ctx.lineWidth = w + 2.4;
      ctx.stroke();
      ctx.strokeStyle = goldGrad(ctx, x1, y1, x2, y2, t);
      ctx.lineWidth = w;
      ctx.stroke();
    };

    // Leading dragon wing spar + upper talon hook
    drawBone(4, -6, 22, -44, 48, -44, 5.2);
    drawBone(46, -44, 62, -14, 58, 40, 4);
    drawBone(38, -36, 44, -2, 36, 30, 3.2);
    drawBone(24, -26, 26, -2, 16, 22, 2.8);

    // Sharp top wing spur talon
    ctx.beginPath();
    ctx.moveTo(42, -43);
    ctx.lineTo(50, -56);
    ctx.lineTo(50, -40);
    ctx.closePath();
    ctx.fillStyle = goldGrad(ctx, 42, -56, 52, -40, t);
    ctx.fill();
    ctx.strokeStyle = '#140b05';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    if (t.motif === 'gold') {
      // Embedded emerald gems on gold wings
      drawFacetedDiamondGem(ctx, 34, -12, 4.5, 5.5, '#a7f3d0', '#10b981', '#065f46', t);
    }

    ctx.restore();
  }

  // Central Wing Clasp Crest
  drawFacetedDiamondGem(ctx, 72, 70, 5.8, 7.2, t.gemBright, t.gemMid, t.gemDeep, t, t.glowHex);
  ctx.restore();
}

/* ============================================================================
 * OFFHAND PAINTERS (Dragon Ruby Tower Shield, Cyber Holo Shield, Jade Sword Case, Grimoire, Round Buckler)
 * ============================================================================ */

function paintOffhand(ctx: CanvasRenderingContext2D, input: GildedIconBakeInput, t: MotifTheme): void {
  const id = (input.modelId ?? '').toLowerCase();
  const isDagger = id.includes('dagger') || id.includes('dirk') || id.includes('knife');
  const isSwordCase = id.includes('swordcase') || t.motif === 'lotus';
  const isGrimoire = id.includes('grimoire') || t.motif === 'abyss';
  const isHolo = id.includes('holo') || t.motif === 'cyber';
  const isRound = id.includes('round') || (t.motif === 'iron' && !isDagger);

  paintBacklight(ctx, 72, 72, 62, t.glowHex, Math.max(isRound ? 0.14 : 0.65, t.glowStrength));
  ctx.save();

  if (isDagger) {
    // Sculpted Filigree Assassin / Ceremonial Offhand Dagger
    ctx.save();
    ctx.translate(72, 72);
    ctx.rotate(-Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(-8, -9);
    ctx.quadraticCurveTo(22, -10, 56, 0);
    ctx.quadraticCurveTo(22, 10, -8, 9);
    ctx.closePath();
    ctx.fillStyle = ironGrad(ctx, -8, -9, 56, 9, t);
    ctx.fill();
    ctx.strokeStyle = goldGrad(ctx, -8, -9, 56, 9, t);
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(48, 0);
    ctx.strokeStyle = '#fffbeb';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Ornate curved filigree crossguard & hilt
    ctx.beginPath();
    ctx.roundRect(-48, -4.2, 34, 8.4, 3);
    ctx.fillStyle = goldGrad(ctx, -48, -5, -14, 5, t);
    ctx.fill();
    ctx.strokeStyle = '#180d05';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-16, -6);
    ctx.bezierCurveTo(-12, -22, 0, -24, 6, -15);
    ctx.lineTo(-4, -5);
    ctx.lineTo(-4, 5);
    ctx.lineTo(6, 15);
    ctx.bezierCurveTo(0, 24, -12, 22, -16, 6);
    ctx.closePath();
    ctx.fillStyle = goldGrad(ctx, -16, -22, 6, 22, t);
    ctx.fill();
    ctx.stroke();

    drawFacetedDiamondGem(ctx, -11, 0, 4.5, 4.5, t.gemBright, t.gemMid, t.gemDeep, t, t.glowHex);
    drawFacetedDiamondGem(ctx, -52, 0, 4.5, 4.5, t.gemBright, t.gemMid, t.gemDeep, t);
    ctx.restore();
    ctx.restore();
    return;
  }

  if (isSwordCase) {
    // Isometric Sculpted Jade-Gold Reliquary Sword Chest + 3 Hovering Jade Flying Swords (Row 2 #7!)
    // 1. Isometric Reliquary Box (lower half)
    // Left front face
    ctx.beginPath();
    ctx.moveTo(22, 84);
    ctx.lineTo(54, 100);
    ctx.lineTo(54, 126);
    ctx.lineTo(22, 108);
    ctx.closePath();
    ctx.fillStyle = '#163d3b';
    ctx.fill();
    ctx.strokeStyle = goldGrad(ctx, 22, 84, 54, 126, t);
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Right front face
    ctx.beginPath();
    ctx.moveTo(54, 100);
    ctx.lineTo(124, 78);
    ctx.lineTo(124, 102);
    ctx.lineTo(54, 126);
    ctx.closePath();
    const sideGrad = ctx.createLinearGradient(54, 80, 124, 122);
    sideGrad.addColorStop(0, '#1f5954');
    sideGrad.addColorStop(1, '#0d2b2b');
    ctx.fillStyle = sideGrad;
    ctx.fill();
    ctx.strokeStyle = goldGrad(ctx, 54, 78, 124, 126, t);
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Engraved gold cloud-scroll inset frame on right face
    ctx.strokeStyle = rgbaCss(0xfde68a, 0.52);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(62, 104);
    ctx.lineTo(116, 86);
    ctx.lineTo(116, 97);
    ctx.lineTo(62, 116);
    ctx.closePath();
    ctx.stroke();

    // Top lid face (exact isometric parallelogram with glowing jade cavity inside golden border)
    ctx.beginPath();
    ctx.moveTo(22, 84);
    ctx.lineTo(92, 62);
    ctx.lineTo(124, 78);
    ctx.lineTo(54, 100);
    ctx.closePath();
    const lidGrad = ctx.createLinearGradient(22, 84, 124, 78);
    lidGrad.addColorStop(0, '#134e4a');
    lidGrad.addColorStop(0.5, '#2dd4bf');
    lidGrad.addColorStop(1, '#0f766e');
    ctx.fillStyle = lidGrad;
    ctx.fill();
    ctx.strokeStyle = goldGrad(ctx, 22, 62, 124, 100, t);
    ctx.lineWidth = 3;
    ctx.stroke();

    // 2. Three Luminous Hovering Miniature Jade-Gold Flying Swords aligned to lid perspective!
    const drawMiniSword = (cx: number, cy: number, ang: number, len: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.shadowColor = '#2dd4bf';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(-len * 0.35, -3.6);
      ctx.lineTo(len * 0.45, -3.2);
      ctx.lineTo(len * 0.65, 0);
      ctx.lineTo(len * 0.45, 3.2);
      ctx.lineTo(-len * 0.35, 3.6);
      ctx.closePath();
      const sg = ctx.createLinearGradient(-len * 0.35, 0, len * 0.65, 0);
      sg.addColorStop(0, '#14b8a6');
      sg.addColorStop(0.6, '#99f6e4');
      sg.addColorStop(1, '#ffffff');
      ctx.fillStyle = sg;
      ctx.fill();
      ctx.strokeStyle = '#ecfdf5';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Gold guard & grip
      ctx.shadowBlur = 0;
      ctx.fillStyle = goldGrad(ctx, -len * 0.55, -7, -len * 0.3, 7, t);
      ctx.fillRect(-len * 0.38, -7, 4.2, 14);
      ctx.fillRect(-len * 0.58, -2.2, len * 0.22, 4.4);
      ctx.restore();
    };

    drawMiniSword(58, 34, -0.304, 58);
    drawMiniSword(76, 52, -0.304, 54);
    drawMiniSword(74, 78, -0.304, 48);

    drawStarGlint(ctx, 42, 34, 6.5, '#fef9c3', 0.9);
    drawStarGlint(ctx, 108, 48, 6, '#ccfbf1', 0.9);
    ctx.restore();
    return;
  }

  if (isGrimoire) {
    // Floating Jeweled Arcane Grimoire Spellbook
    ctx.save();
    ctx.translate(72, 72);
    ctx.rotate(-0.14);

    // Gilded parchment page edges peeking out right/bottom
    ctx.fillStyle = '#e7d5a8';
    ctx.strokeStyle = '#3b240c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-30, -44, 68, 92, 5);
    ctx.fill();
    ctx.stroke();

    // Rich amethyst-violet leather cover
    const bg = ctx.createLinearGradient(-36, -48, 34, 46);
    bg.addColorStop(0, '#6b21a8');
    bg.addColorStop(0.55, '#3b0764');
    bg.addColorStop(1, '#180529');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(-38, -48, 68, 92, 6);
    ctx.fill();
    ctx.strokeStyle = goldGrad(ctx, -38, -48, 30, 44, t);
    ctx.lineWidth = 3.6;
    ctx.stroke();

    // Heavy antique-gold spine & ornate corner clasps
    ctx.fillStyle = goldGrad(ctx, -38, -48, -24, 44, t);
    ctx.fillRect(-38, -46, 11, 88);
    for (const [cx, cy] of [
      [28, -46],
      [28, 42],
    ]) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx - 16, cy);
      ctx.lineTo(cx, cy + (cy < 0 ? 16 : -16));
      ctx.closePath();
      ctx.fillStyle = goldGrad(ctx, cx - 16, cy - 16, cx, cy + 16, t);
      ctx.fill();
    }

    // Glowing arcane runic circle & faceted amethyst crystal on cover
    ctx.save();
    ctx.shadowColor = '#c084fc';
    ctx.shadowBlur = 12;
    ctx.strokeStyle = '#f5d0fe';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(-2, -2, 21, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-2, -2, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    drawFacetedDiamondGem(ctx, -2, -2, 8.5, 11, '#fae8ff', '#c084fc', '#581c87', t, 0xc084fc);
    drawStarGlint(ctx, 18, -24, 7, '#fef08a', 0.9);
    ctx.restore();
    ctx.restore();
    return;
  }

  if (isHolo) {
    // Prismatic Hexagonal Cyber Holo-Shield in Antique-Gold Emitter Frame
    const hexPath = (r: number) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 2;
        const x = 72 + Math.cos(a) * r;
        const y = 72 + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    };

    // Glowing translucent energy barrier
    ctx.save();
    ctx.shadowColor = '#00f5ff';
    ctx.shadowBlur = 16;
    hexPath(52);
    const hg = ctx.createLinearGradient(24, 20, 120, 124);
    hg.addColorStop(0, 'rgba(0,245,255,0.82)');
    hg.addColorStop(0.5, 'rgba(56,189,248,0.45)');
    hg.addColorStop(1, 'rgba(232,121,249,0.78)');
    ctx.fillStyle = hg;
    ctx.fill();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();

    // Inner holographic hex grid
    ctx.strokeStyle = 'rgba(224,242,254,0.52)';
    ctx.lineWidth = 1.4;
    hexPath(36);
    ctx.stroke();
    hexPath(20);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(72 + Math.cos(a) * 20, 72 + Math.sin(a) * 20);
      ctx.lineTo(72 + Math.cos(a) * 52, 72 + Math.sin(a) * 52);
      ctx.stroke();
    }

    // Sculpted gold corner emitter brackets at 6 vertices
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      const vx = 72 + Math.cos(a) * 52;
      const vy = 72 + Math.sin(a) * 52;
      ctx.fillStyle = goldGrad(ctx, vx - 6, vy - 6, vx + 6, vy + 6, t);
      ctx.strokeStyle = '#0d1522';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(vx, vy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Central emitter diamond crystal
    drawFacetedDiamondGem(ctx, 72, 72, 10, 12, '#e0f2fe', '#00f5ff', '#0369a1', t, 0x00f5ff);
    drawStarGlint(ctx, 72, 72, 9, '#ffffff', 0.9);
    ctx.restore();
    return;
  }

  if (isRound) {
    // Classic Forged-Iron Round Buckler Shield
    ctx.beginPath();
    ctx.arc(72, 72, 50, 0, Math.PI * 2);
    ctx.fillStyle = ironGrad(ctx, 24, 24, 120, 120, t);
    ctx.fill();
    ctx.strokeStyle = goldGrad(ctx, 22, 22, 122, 122, t);
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = '#120d0a';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Raised metallic cross ribs
    ctx.strokeStyle = goldGrad(ctx, 26, 26, 118, 118, t);
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(72, 26);
    ctx.lineTo(72, 118);
    ctx.moveTo(26, 72);
    ctx.lineTo(118, 72);
    ctx.stroke();

    // 8 rim rivets
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i + Math.PI / 8;
      ctx.fillStyle = '#f1e2be';
      ctx.beginPath();
      ctx.arc(72 + Math.cos(a) * 44, 72 + Math.sin(a) * 44, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Domed iron/gold center boss
    ctx.beginPath();
    ctx.arc(72, 72, 15, 0, Math.PI * 2);
    ctx.fillStyle = goldGrad(ctx, 57, 57, 87, 87, t);
    ctx.fill();
    ctx.strokeStyle = '#140c06';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    return;
  }

  // DRAGON-BONE RUBY KITE TOWER SHIELD (Row 2 #6 flagship!)
  ctx.beginPath();
  ctx.moveTo(72, 18);
  ctx.quadraticCurveTo(96, 26, 116, 28);
  ctx.lineTo(114, 70);
  ctx.bezierCurveTo(112, 98, 94, 116, 72, 128);
  ctx.bezierCurveTo(50, 116, 32, 98, 30, 70);
  ctx.lineTo(28, 28);
  ctx.quadraticCurveTo(48, 26, 72, 18);
  ctx.closePath();
  ctx.fillStyle = ironGrad(ctx, 28, 18, 116, 128, t);
  ctx.fill();
  ctx.strokeStyle = goldGrad(ctx, 28, 18, 116, 128, t);
  ctx.lineWidth = 6.2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#140a05';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner recessed dark bevel & baroque gold filigree flame-scrolls flanking ruby
  ctx.beginPath();
  ctx.moveTo(72, 27);
  ctx.quadraticCurveTo(92, 34, 106, 36);
  ctx.lineTo(104, 69);
  ctx.bezierCurveTo(102, 92, 88, 106, 72, 117);
  ctx.bezierCurveTo(56, 106, 42, 92, 40, 69);
  ctx.lineTo(38, 36);
  ctx.quadraticCurveTo(52, 34, 72, 27);
  ctx.closePath();
  ctx.strokeStyle = rgbaCss(0xe6b963, 0.72);
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Swirling gold flame-crest wings framing centerpiece ruby
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.translate(72, 70);
    ctx.scale(side, 1);
    ctx.strokeStyle = goldGrad(ctx, 0, -34, 28, 34, t);
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(4, -26);
    ctx.bezierCurveTo(22, -20, 26, -2, 16, 12);
    ctx.bezierCurveTo(22, 18, 16, 32, 4, 34);
    ctx.stroke();
    ctx.restore();
  }

  // Grand Multifaceted Blazing Crimson Ruby Centerpiece
  drawFacetedDiamondGem(ctx, 72, 69, 16, 23, '#ff9eb5', '#dc2626', '#610611', t, 0xff3b30);
  drawStarGlint(ctx, 66, 58, 8.5, '#fff5f5', 0.95);
  ctx.restore();
}

/* ============================================================================
 * RING PAINTERS (Royal Filigree Dragon Ruby Signet, Astral Quantum Ring, Rune Band)
 * ============================================================================ */

function paintRing(ctx: CanvasRenderingContext2D, t: MotifTheme): void {
  const isCyber = t.motif === 'cyber';
  const isDragon = t.motif === 'dragon' || !isCyber;
  const isRune = t.motif === 'iron';

  paintBacklight(ctx, 72, 72, 58, isRune ? 0x38bdf8 : t.glowHex, Math.max(0.45, t.glowStrength));
  ctx.save();

  // 3/4 Perspective Heavy Sculpted Gold/Silver Signet Band (Row 3 #1!)
  ctx.save();
  ctx.translate(72, 82);
  ctx.rotate(-0.18);

  // Outer sculpted band torus
  ctx.beginPath();
  ctx.ellipse(0, 4, 42, 33, 0, 0, Math.PI * 2);
  ctx.fillStyle = goldGrad(ctx, -44, -28, 44, 38, t);
  ctx.fill();
  ctx.strokeStyle = '#180d05';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Dark enamel recessed band shoulder stripe
  ctx.beginPath();
  ctx.ellipse(0, 4, 36, 26, 0, 0, Math.PI * 2);
  ctx.strokeStyle = isCyber ? '#1e293b' : isRune ? '#1e3a5f' : '#3d0c10';
  ctx.lineWidth = 6.5;
  ctx.stroke();

  // Inner band hollow cutout (shows warm metallic inner rim!)
  ctx.beginPath();
  ctx.ellipse(0, 8, 26, 18, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#0d0907';
  ctx.fill();
  ctx.strokeStyle = goldGrad(ctx, -26, -10, 26, 24, t);
  ctx.lineWidth = 4;
  ctx.stroke();

  // Delicate gold scrollwork flourishes on the enamel shoulders
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-28, 12, 5, 0.2, 4.4);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(28, 12, 5, -1.2, 3.0);
  ctx.stroke();
  ctx.restore();

  if (isCyber) {
    // Tilted holographic magenta-cyan orbital ring around quantum crystal
    ctx.save();
    ctx.translate(72, 48);
    ctx.rotate(-0.35);
    ctx.shadowColor = '#00f5ff';
    ctx.shadowBlur = 10;
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    drawFacetedDiamondGem(ctx, 72, 46, 14, 14, '#e0f2fe', '#00f5ff', '#0369a1', t, 0x00f5ff);
    drawStarGlint(ctx, 68, 40, 8, '#ffffff', 0.95);
  } else if (isRune) {
    // Bezel-set sky sapphire rune stone
    drawFacetedDiamondGem(ctx, 72, 48, 13, 12, '#e0f2fe', '#38bdf8', '#1e40af', t, 0x38bdf8);
    drawStarGlint(ctx, 68, 44, 6.5, '#ffffff', 0.9);
  } else if (isDragon) {
    // Heart / Cushion-Cut Blazing Crimson Ruby Crown Setting (Row 3 #1!)
    ctx.save();
    ctx.translate(72, 49);
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 14;
    // Gold claw bezel
    ctx.beginPath();
    ctx.moveTo(0, 19);
    ctx.bezierCurveTo(-24, 6, -24, -17, -10, -19);
    ctx.bezierCurveTo(-3, -20, 0, -13, 0, -11);
    ctx.bezierCurveTo(0, -13, 3, -20, 10, -19);
    ctx.bezierCurveTo(24, -17, 24, 6, 0, 19);
    ctx.closePath();
    ctx.fillStyle = goldGrad(ctx, -22, -20, 22, 20, t);
    ctx.fill();
    ctx.strokeStyle = '#180b05';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner ruby heart facets
    ctx.scale(0.82, 0.82);
    ctx.beginPath();
    ctx.moveTo(0, 17);
    ctx.bezierCurveTo(-22, 5, -22, -16, -9, -18);
    ctx.bezierCurveTo(-2, -19, 0, -12, 0, -10);
    ctx.bezierCurveTo(0, -12, 2, -19, 9, -18);
    ctx.bezierCurveTo(22, -16, 22, 5, 0, 17);
    ctx.closePath();
    const rg = ctx.createLinearGradient(-16, -16, 16, 16);
    rg.addColorStop(0, '#ffb4c8');
    rg.addColorStop(0.38, '#e11d48');
    rg.addColorStop(0.82, '#881337');
    rg.addColorStop(1, '#4c0519');
    ctx.fillStyle = rg;
    ctx.fill();

    // Crisp crown heart highlight facet
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(-10, -6);
    ctx.lineTo(0, -4);
    ctx.lineTo(10, -6);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,215,225,0.42)';
    ctx.fill();
    ctx.restore();

    drawStarGlint(ctx, 64, 41, 8.5, '#fff5f5', 0.95);
  }
  ctx.restore();
}

/* ============================================================================
 * NECKLACE PAINTERS (Sunburst Reliquary Spirit-Sword Pendant, Royal Gold Dragon Gem, Silver Amulet)
 * ============================================================================ */

function paintNecklace(ctx: CanvasRenderingContext2D, t: MotifTheme): void {
  const isLotus = t.motif === 'lotus';
  const isGold = t.motif === 'gold';
  const isSilver = t.motif === 'iron';

  const coreGlow = isLotus ? 0x38bdf8 : isGold ? 0x10b981 : 0x38bdf8;
  paintBacklight(ctx, 72, 86, 56, coreGlow, Math.max(0.45, t.glowStrength));
  ctx.save();

  // Draped Finely Linked Antique-Gold / Silver Chain (Row 3 #2!)
  const drawChain = () => {
    ctx.beginPath();
    ctx.moveTo(32, 18);
    ctx.bezierCurveTo(36, 44, 52, 58, 72, 60);
    ctx.bezierCurveTo(92, 58, 108, 44, 112, 18);
  };
  drawChain();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#160d06';
  ctx.lineCap = 'round';
  ctx.stroke();

  drawChain();
  ctx.lineWidth = 4;
  ctx.strokeStyle = goldGrad(ctx, 32, 18, 112, 60, t);
  ctx.stroke();

  // Chain link bead texture
  ctx.setLineDash([2.5, 4.5]);
  drawChain();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#fff5d6';
  ctx.stroke();
  ctx.setLineDash([]);

  // Bail connector ring
  ctx.beginPath();
  ctx.arc(72, 59, 6.2, 0, Math.PI * 2);
  ctx.fillStyle = goldGrad(ctx, 66, 53, 78, 65, t);
  ctx.fill();
  ctx.strokeStyle = '#180d05';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  if (isGold) {
    // Royal Gold Dragon-Claw Emerald-Diamond Pendant
    ctx.beginPath();
    ctx.moveTo(72, 62);
    ctx.lineTo(100, 86);
    ctx.lineTo(72, 126);
    ctx.lineTo(44, 86);
    ctx.closePath();
    ctx.fillStyle = goldGrad(ctx, 44, 62, 100, 126, t);
    ctx.fill();
    ctx.strokeStyle = '#180d05';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    drawFacetedDiamondGem(ctx, 72, 92, 16, 22, '#a7f3d0', '#10b981', '#064e3b', t, 0x34d399);
    drawStarGlint(ctx, 66, 82, 8.5, '#ecfdf5', 0.95);
  } else if (isSilver) {
    // Octagonal Engraved Silver-Sapphire Amulet
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i + Math.PI / 8;
      const x = 72 + Math.cos(a) * 26;
      const y = 92 + Math.sin(a) * 26;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = ironGrad(ctx, 46, 66, 98, 118, t);
    ctx.fill();
    ctx.strokeStyle = goldGrad(ctx, 46, 66, 98, 118, t);
    ctx.lineWidth = 3.2;
    ctx.stroke();
    drawFacetedDiamondGem(ctx, 72, 92, 13, 15, '#e0f2fe', '#38bdf8', '#1e40af', t, 0x38bdf8);
  } else {
    // Antique-Gold 8-Point Sunburst Reliquary Pendant w/ Spirit-Sword Sapphire Core (Row 3 #2 flagship!)
    const cy = 92;
    // 8 Sunburst spikes around bezel
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i;
      ctx.save();
      ctx.translate(72, cy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-4.5, -24);
      ctx.lineTo(0, i % 2 === 0 ? -36 : -31);
      ctx.lineTo(4.5, -24);
      ctx.closePath();
      ctx.fillStyle = goldGrad(ctx, -4, -36, 4, -24, t);
      ctx.fill();
      ctx.strokeStyle = '#180d05';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // Sculpted circular reliquary gold rim
    ctx.beginPath();
    ctx.arc(72, cy, 27, 0, Math.PI * 2);
    ctx.fillStyle = goldGrad(ctx, 45, cy - 27, 99, cy + 27, t);
    ctx.fill();
    ctx.strokeStyle = '#180d05';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Glowing translucent sapphire-celadon glass core
    drawFacetedOrb(ctx, 72, cy, 20.5, '#bae6fd', '#0284c7', '#082f49', 0x38bdf8, 0.92);

    // Crisp Sculpted Golden Spirit-Sword Silhouette inside the pendant orb!
    ctx.save();
    ctx.translate(72, cy);
    // Blade pointing down
    ctx.beginPath();
    ctx.moveTo(0, 14.5);
    ctx.lineTo(3.2, -3);
    ctx.lineTo(-3.2, -3);
    ctx.closePath();
    ctx.fillStyle = '#fef08a';
    ctx.fill();
    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    // Crossguard & hilt
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-7.5, -5.8, 15, 3);
    ctx.fillRect(-1.8, -13, 3.6, 8);
    ctx.beginPath();
    ctx.arc(0, -13.5, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawStarGlint(ctx, 56, 78, 7.5, '#e0f2fe', 0.92);
  }
  ctx.restore();
}

/* ============================================================================
 * EMPTY SLOT ENGRAVED RECESSED VAULT RELIEF SILHOUETTES (`isEmpty: true`)
 * ============================================================================ */

function paintEmptySlotRelief(ctx: CanvasRenderingContext2D, slot: EquipSlot): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(204, 166, 102, 0.44)';
  ctx.fillStyle = 'rgba(42, 31, 23, 0.78)';
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Subtle recessed dark-iron circular vault plate behind emblem
  ctx.beginPath();
  ctx.arc(72, 72, 54, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(18, 13, 10, 0.42)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(150, 112, 58, 0.22)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Main engraved bronze-iron silhouette
  ctx.fillStyle = 'rgba(48, 35, 25, 0.85)';
  ctx.strokeStyle = 'rgba(188, 148, 86, 0.48)';
  ctx.lineWidth = 3.2;

  switch (slot) {
    case 'weapon':
      ctx.beginPath();
      ctx.moveTo(114, 30);
      ctx.lineTo(100, 62);
      ctx.lineTo(58, 96);
      ctx.lineTo(48, 86);
      ctx.lineTo(82, 44);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(40, 74);
      ctx.lineTo(70, 104);
      ctx.moveTo(52, 92);
      ctx.lineTo(30, 114);
      ctx.stroke();
      break;
    case 'offhand':
      ctx.beginPath();
      ctx.moveTo(72, 26);
      ctx.lineTo(110, 40);
      ctx.lineTo(106, 76);
      ctx.bezierCurveTo(102, 98, 88, 112, 72, 120);
      ctx.bezierCurveTo(56, 112, 42, 98, 38, 76);
      ctx.lineTo(34, 40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(72, 42);
      ctx.lineTo(72, 104);
      ctx.moveTo(48, 66);
      ctx.lineTo(96, 66);
      ctx.stroke();
      break;
    case 'helmet':
      ctx.beginPath();
      ctx.moveTo(42, 56);
      ctx.quadraticCurveTo(28, 38, 38, 24);
      ctx.quadraticCurveTo(44, 40, 52, 42);
      ctx.moveTo(102, 56);
      ctx.quadraticCurveTo(116, 38, 106, 24);
      ctx.quadraticCurveTo(100, 40, 92, 42);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(72, 30);
      ctx.bezierCurveTo(94, 32, 104, 52, 104, 78);
      ctx.lineTo(98, 110);
      ctx.lineTo(82, 116);
      ctx.lineTo(82, 90);
      ctx.lineTo(62, 90);
      ctx.lineTo(62, 116);
      ctx.lineTo(46, 110);
      ctx.lineTo(40, 78);
      ctx.bezierCurveTo(40, 52, 50, 32, 72, 30);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'armor':
      ctx.beginPath();
      ctx.moveTo(52, 28);
      ctx.quadraticCurveTo(72, 38, 92, 28);
      ctx.lineTo(116, 48);
      ctx.lineTo(104, 72);
      ctx.lineTo(94, 66);
      ctx.lineTo(94, 114);
      ctx.lineTo(50, 114);
      ctx.lineTo(50, 66);
      ctx.lineTo(40, 72);
      ctx.lineTo(28, 48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'boots':
      ctx.beginPath();
      ctx.moveTo(48, 30);
      ctx.lineTo(82, 30);
      ctx.lineTo(82, 82);
      ctx.lineTo(108, 92);
      ctx.quadraticCurveTo(116, 112, 100, 112);
      ctx.lineTo(42, 112);
      ctx.lineTo(42, 86);
      ctx.lineTo(48, 76);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'wings':
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.translate(72, 72);
        ctx.scale(side, 1);
        ctx.beginPath();
        ctx.moveTo(4, -2);
        ctx.bezierCurveTo(18, -36, 40, -40, 52, -26);
        ctx.bezierCurveTo(50, -6, 40, 6, 46, 22);
        ctx.bezierCurveTo(32, 28, 16, 22, 4, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      break;
    case 'ring':
      ctx.beginPath();
      ctx.ellipse(72, 84, 34, 26, 0, 0, Math.PI * 2);
      ctx.lineWidth = 9;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(72, 30);
      ctx.lineTo(90, 48);
      ctx.lineTo(72, 64);
      ctx.lineTo(54, 48);
      ctx.closePath();
      ctx.lineWidth = 3.2;
      ctx.fill();
      ctx.stroke();
      break;
    case 'necklace':
      ctx.beginPath();
      ctx.moveTo(36, 26);
      ctx.quadraticCurveTo(72, 70, 108, 26);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(72, 92, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(72, 80);
      ctx.lineTo(80, 92);
      ctx.lineTo(72, 104);
      ctx.lineTo(64, 92);
      ctx.closePath();
      ctx.stroke();
      break;
  }

  ctx.restore();
}

/* ============================================================================
 * Public Lazy PNG Bakery & Cache API
 * ============================================================================ */

function buildCacheKey(input: GildedIconBakeInput): string {
  if (input.isEmpty) {
    return `empty|${input.slot}`;
  }
  return [
    input.slot,
    input.weaponArchetype ?? '',
    input.modelId ?? '',
    input.motif ?? '',
    input.setId ?? '',
    input.rarity ?? '',
    input.primaryColor ?? 0,
    input.secondaryColor ?? 0,
    input.glowColor ?? 0,
    Math.round((input.glowIntensity ?? 0) * 10),
  ].join('|');
}

/**
 * Lazily bakes a crisp 144x144 I3 Gilded Relief & Jeweled Cloisonné PNG data URL
 * and caches it permanently by visual signature. Zero runtime CSS filters or SVG repaints!
 */
export function getGildedIconDataUrl(input: GildedIconBakeInput): string {
  const key = buildCacheKey(input);
  const cached = ICON_CACHE.get(key);
  if (cached !== undefined) {
    return cached;
  }

  if (typeof document === 'undefined') {
    return '';
  }

  const canvas = document.createElement('canvas');
  canvas.width = ICON_SIZE;
  canvas.height = ICON_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return '';
  }

  ctx.clearRect(0, 0, ICON_SIZE, ICON_SIZE);

  if (input.isEmpty) {
    paintEmptySlotRelief(ctx, input.slot);
  } else {
    const theme = resolveTheme(input);
    switch (input.slot) {
      case 'weapon':
        paintWeapon(ctx, input, theme);
        break;
      case 'helmet':
        paintHelmet(ctx, input, theme);
        break;
      case 'armor':
        paintArmor(ctx, theme);
        break;
      case 'boots':
        paintBoots(ctx, theme);
        break;
      case 'wings':
        paintWings(ctx, input, theme);
        break;
      case 'offhand':
        paintOffhand(ctx, input, theme);
        break;
      case 'ring':
        paintRing(ctx, theme);
        break;
      case 'necklace':
        paintNecklace(ctx, theme);
        break;
    }

    // Subtle heirloom dust motes for high-tier / darkgold items
    if (theme.isHighTier) {
      drawEmberMotes(
        ctx,
        hashKey(key),
        theme.isDarkGold ? 0xfde047 : theme.glowHex,
        theme.accentHex,
        theme.isDarkGold ? 5 : 3,
      );
    }
  }

  const dataUrl = canvas.toDataURL('image/png');
  if (ICON_CACHE.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = ICON_CACHE.keys().next().value;
    if (oldestKey !== undefined) {
      ICON_CACHE.delete(oldestKey);
    }
  }
  ICON_CACHE.set(key, dataUrl);
  return dataUrl;
}
