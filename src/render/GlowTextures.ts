import { Texture } from 'pixi.js';

/**
 * Pre-baked radial, linear & chromatic Canvas2D textures for 60–120FPS additive VFX.
 *
 * 60FPS Rule: NEVER allocate PixiJS BlurFilter / GlowFilter per particle or per frame.
 * Instead, tint these pure-white alpha-feathered textures and render with `blendMode = 'add'`.
 */
export interface GlowTextureAtlas {
  /** Soft radial bloom halo (torches, weapon glow, awakening aura, ground halos) */
  softGlow: Texture;
  /** Velocity-aligned elongated spark streak (horizontal along +X) */
  spark: Texture;
  /** Vertical light-pillar beam gradient (bottom-anchored radiant shaft tapering to top) */
  beamGrad: Texture;
  /** Multi-band vertical streamer shaft for T6/T7 sky-piercing dual-core Mir loot pillars */
  beamRibbon: Texture;
  /** Hollow glowing energy ring (frost nova, shockwaves, runes, portals) */
  ringGlow: Texture;
  /** Crisp 4-point star sparkle flare (crits, darkgold glints, weapon gleams) */
  star: Texture;
  /** Sharp elongated 4-point Ciying prism-thorn star spark (`刺影棱晶星芒`) */
  ciyingSpark: Texture;
  /** Pre-baked glowing crescent arc bloom for saber/blade slashes */
  slashGlow: Texture;
  /** Razor-thin outer chromatic crescent rim arc for Ten-Color Ciying slash layering */
  chromaticArc: Texture;
  /** Ornate concentric rune circle for T5–T7 loot halos, boss telegraphs & sanctuary pads */
  runeRing: Texture;
  /** Sculpted incandescent ember mote for braziers, dragon breath & meteor showers */
  ember: Texture;
  /** Radial fractured ground scorch-crack decal for meteor, lava & thunder impacts */
  impactCrack: Texture;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context for GlowTextureAtlas');
  }
  return [canvas, ctx];
}

function buildSoftGlowTexture(): Texture {
  const size = 128;
  const half = size * 0.5;
  const [canvas, ctx] = makeCanvas(size, size);

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.09, 'rgba(255, 255, 255, 0.96)');
  grad.addColorStop(0.2, 'rgba(255, 255, 255, 0.74)');
  grad.addColorStop(0.36, 'rgba(255, 255, 255, 0.36)');
  grad.addColorStop(0.56, 'rgba(255, 255, 255, 0.13)');
  grad.addColorStop(0.78, 'rgba(255, 255, 255, 0.03)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const core = ctx.createRadialGradient(half, half, 0, half, half, half * 0.24);
  core.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
  core.addColorStop(0.5, 'rgba(255, 255, 255, 0.35)');
  core.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  return Texture.from(canvas);
}

function buildSparkTexture(): Texture {
  const width = 112;
  const height = 44;
  const cx = width * 0.56;
  const cy = height * 0.5;
  const [canvas, ctx] = makeCanvas(width, height);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1.0, height / width);
  const outer = ctx.createRadialGradient(0, 0, 0, 0, 0, width * 0.54);
  outer.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
  outer.addColorStop(0.24, 'rgba(255, 255, 255, 0.64)');
  outer.addColorStop(0.55, 'rgba(255, 255, 255, 0.16)');
  outer.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.arc(0, 0, width * 0.54, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const midGrad = ctx.createLinearGradient(4, cy, width - 4, cy);
  midGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  midGrad.addColorStop(0.32, 'rgba(255, 255, 255, 0.72)');
  midGrad.addColorStop(0.68, 'rgba(255, 255, 255, 1.0)');
  midGrad.addColorStop(0.92, 'rgba(255, 255, 255, 0.9)');
  midGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = midGrad;
  ctx.beginPath();
  ctx.moveTo(4, cy);
  ctx.quadraticCurveTo(cx + 8, cy - 6.5, width - 4, cy);
  ctx.quadraticCurveTo(cx + 8, cy + 6.5, 4, cy);
  ctx.closePath();
  ctx.fill();

  const hotGrad = ctx.createLinearGradient(width * 0.25, cy, width - 5, cy);
  hotGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  hotGrad.addColorStop(0.55, 'rgba(255, 255, 255, 1.0)');
  hotGrad.addColorStop(0.88, 'rgba(255, 255, 255, 1.0)');
  hotGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = hotGrad;
  ctx.beginPath();
  ctx.moveTo(width * 0.25, cy);
  ctx.quadraticCurveTo(cx + 10, cy - 2.4, width - 5, cy);
  ctx.quadraticCurveTo(cx + 10, cy + 2.4, width * 0.25, cy);
  ctx.closePath();
  ctx.fill();

  return Texture.from(canvas);
}

function buildBeamGradTexture(): Texture {
  const width = 88;
  const height = 256;
  const [canvas, ctx] = makeCanvas(width, height);

  // Razor-crisp sky-piercing column profile: feathered outer skirt + tight incandescent center spine
  const horiz = ctx.createLinearGradient(0, 0, width, 0);
  horiz.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  horiz.addColorStop(0.13, 'rgba(255, 255, 255, 0.11)');
  horiz.addColorStop(0.28, 'rgba(255, 255, 255, 0.38)');
  horiz.addColorStop(0.42, 'rgba(255, 255, 255, 0.88)');
  horiz.addColorStop(0.5, 'rgba(255, 255, 255, 1.0)');
  horiz.addColorStop(0.58, 'rgba(255, 255, 255, 0.88)');
  horiz.addColorStop(0.72, 'rgba(255, 255, 255, 0.38)');
  horiz.addColorStop(0.87, 'rgba(255, 255, 255, 0.11)');
  horiz.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = horiz;
  ctx.fillRect(0, 0, width, height);

  // Vertical alpha envelope: grounded radiant flare reaching cleanly into the upper sky
  ctx.globalCompositeOperation = 'destination-in';
  const vert = ctx.createLinearGradient(0, 0, 0, height);
  vert.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  vert.addColorStop(0.09, 'rgba(255, 255, 255, 0.22)');
  vert.addColorStop(0.34, 'rgba(255, 255, 255, 0.68)');
  vert.addColorStop(0.74, 'rgba(255, 255, 255, 0.97)');
  vert.addColorStop(0.92, 'rgba(255, 255, 255, 1.0)');
  vert.addColorStop(0.985, 'rgba(255, 255, 255, 0.88)');
  vert.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = vert;
  ctx.fillRect(0, 0, width, height);

  // Concentrated ground-contact bloom + crisp central laser filament
  ctx.globalCompositeOperation = 'source-over';
  const baseGlow = ctx.createRadialGradient(
    width * 0.5,
    height * 0.94,
    1,
    width * 0.5,
    height * 0.94,
    width * 0.47,
  );
  baseGlow.addColorStop(0.0, 'rgba(255, 255, 255, 0.99)');
  baseGlow.addColorStop(0.34, 'rgba(255, 255, 255, 0.56)');
  baseGlow.addColorStop(0.72, 'rgba(255, 255, 255, 0.14)');
  baseGlow.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = baseGlow;
  ctx.fillRect(0, height * 0.7, width, height * 0.3);

  const spineGrad = ctx.createLinearGradient(0, height * 0.05, 0, height * 0.985);
  spineGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  spineGrad.addColorStop(0.3, 'rgba(255, 255, 255, 0.52)');
  spineGrad.addColorStop(0.88, 'rgba(255, 255, 255, 0.96)');
  spineGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = spineGrad;
  ctx.fillRect(width * 0.5 - 2.4, height * 0.05, 4.8, height * 0.935);

  return Texture.from(canvas);
}

/**
 * Twin-fluted vertical streamer shaft for Scheme M3 T6/T7 Ten-Color loot pillars.
 * Creates crisp flanking rainbow energy bands around the central pillar core with zero filters.
 */
function buildBeamRibbonTexture(): Texture {
  const width = 96;
  const height = 256;
  const [canvas, ctx] = makeCanvas(width, height);

  // Twin side-fluted luminous bands (peaks at x=0.26 and x=0.74 with hollow inner channel)
  const horiz = ctx.createLinearGradient(0, 0, width, 0);
  horiz.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  horiz.addColorStop(0.12, 'rgba(255, 255, 255, 0.18)');
  horiz.addColorStop(0.24, 'rgba(255, 255, 255, 0.92)');
  horiz.addColorStop(0.33, 'rgba(255, 255, 255, 0.35)');
  horiz.addColorStop(0.5, 'rgba(255, 255, 255, 0.12)');
  horiz.addColorStop(0.67, 'rgba(255, 255, 255, 0.35)');
  horiz.addColorStop(0.76, 'rgba(255, 255, 255, 0.92)');
  horiz.addColorStop(0.88, 'rgba(255, 255, 255, 0.18)');
  horiz.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = horiz;
  ctx.fillRect(0, 0, width, height);

  // Fine upward energy streamer filaments
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.fillRect(width * 0.24 - 1.1, height * 0.08, 2.2, height * 0.88);
  ctx.fillRect(width * 0.76 - 1.1, height * 0.08, 2.2, height * 0.88);

  // Smooth skyward taper
  ctx.globalCompositeOperation = 'destination-in';
  const vert = ctx.createLinearGradient(0, 0, 0, height);
  vert.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  vert.addColorStop(0.08, 'rgba(255, 255, 255, 0.24)');
  vert.addColorStop(0.36, 'rgba(255, 255, 255, 0.75)');
  vert.addColorStop(0.82, 'rgba(255, 255, 255, 0.98)');
  vert.addColorStop(0.96, 'rgba(255, 255, 255, 0.86)');
  vert.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = vert;
  ctx.fillRect(0, 0, width, height);

  return Texture.from(canvas);
}

function buildRingGlowTexture(): Texture {
  const size = 128;
  const half = size * 0.5;
  const [canvas, ctx] = makeCanvas(size, size);

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  grad.addColorStop(0.58, 'rgba(255, 255, 255, 0.0)');
  grad.addColorStop(0.7, 'rgba(255, 255, 255, 0.24)');
  grad.addColorStop(0.785, 'rgba(255, 255, 255, 0.94)');
  grad.addColorStop(0.815, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.855, 'rgba(255, 255, 255, 0.62)');
  grad.addColorStop(0.93, 'rgba(255, 255, 255, 0.14)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return Texture.from(canvas);
}

function buildStarTexture(): Texture {
  const size = 96;
  const half = size * 0.5;
  const [canvas, ctx] = makeCanvas(size, size);

  const halo = ctx.createRadialGradient(half, half, 0, half, half, half * 0.66);
  halo.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  halo.addColorStop(0.14, 'rgba(255, 255, 255, 0.88)');
  halo.addColorStop(0.32, 'rgba(255, 255, 255, 0.34)');
  halo.addColorStop(0.62, 'rgba(255, 255, 255, 0.06)');
  halo.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  const drawRay = (angle: number, len: number, thick: number, alpha: number) => {
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(-len, 0, len, 0);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    g.addColorStop(0.36, `rgba(255, 255, 255, ${alpha * 0.55})`);
    g.addColorStop(0.47, `rgba(255, 255, 255, ${alpha})`);
    g.addColorStop(0.5, `rgba(255, 255, 255, ${alpha})`);
    g.addColorStop(0.53, `rgba(255, 255, 255, ${alpha})`);
    g.addColorStop(0.64, `rgba(255, 255, 255, ${alpha * 0.55})`);
    g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.quadraticCurveTo(0, -thick, len, 0);
    ctx.quadraticCurveTo(0, thick, -len, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  drawRay(0, half * 0.95, 5.2, 0.42);
  drawRay(Math.PI * 0.5, half * 0.95, 5.2, 0.42);
  drawRay(0, half * 0.96, 2.2, 1.0);
  drawRay(Math.PI * 0.5, half * 0.96, 2.2, 1.0);
  drawRay(Math.PI * 0.25, half * 0.58, 1.8, 0.65);
  drawRay(-Math.PI * 0.25, half * 0.58, 1.8, 0.65);

  return Texture.from(canvas);
}

/**
 * Razor-faceted Ciying diamond-thorn star (`刺影残影棱晶星芒`) for Ten-Color slash wakes & mega-crits.
 */
function buildCiyingSparkTexture(): Texture {
  const size = 96;
  const half = size * 0.5;
  const [canvas, ctx] = makeCanvas(size, size);

  const glow = ctx.createRadialGradient(half, half, 0, half, half, half * 0.56);
  glow.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  glow.addColorStop(0.22, 'rgba(255, 255, 255, 0.72)');
  glow.addColorStop(0.55, 'rgba(255, 255, 255, 0.16)');
  glow.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  // Faceted central diamond crystal
  ctx.save();
  ctx.translate(half, half);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(9, 0);
  ctx.lineTo(0, 13);
  ctx.lineTo(-9, 0);
  ctx.closePath();
  ctx.fill();

  // Asymmetric long horizontal needle & crisp vertical cross-spike
  const drawBladeSpike = (angle: number, len: number, width: number, alpha: number) => {
    ctx.save();
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(-len, 0, len, 0);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    g.addColorStop(0.42, `rgba(255, 255, 255, ${alpha})`);
    g.addColorStop(0.58, `rgba(255, 255, 255, ${alpha})`);
    g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.lineTo(0, -width);
    ctx.lineTo(len, 0);
    ctx.lineTo(0, width);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  drawBladeSpike(0, half * 0.96, 3.6, 1.0);
  drawBladeSpike(Math.PI * 0.5, half * 0.84, 3.0, 0.95);
  drawBladeSpike(Math.PI * 0.25, half * 0.46, 1.6, 0.72);
  drawBladeSpike(-Math.PI * 0.25, half * 0.46, 1.6, 0.72);
  ctx.restore();

  return Texture.from(canvas);
}

function buildSlashGlowTexture(): Texture {
  const size = 160;
  const half = size * 0.5;
  const [canvas, ctx] = makeCanvas(size, size);

  const layers = [
    { outerR: 75, innerR: 30, spread: 1.32, alpha: 0.14, leadBias: 0.42 },
    { outerR: 73, innerR: 40, spread: 1.24, alpha: 0.28, leadBias: 0.45 },
    { outerR: 70.5, innerR: 50, spread: 1.14, alpha: 0.56, leadBias: 0.5 },
    { outerR: 69, innerR: 58, spread: 1.02, alpha: 0.88, leadBias: 0.55 },
    { outerR: 68.5, innerR: 64.2, spread: 0.9, alpha: 1.0, leadBias: 0.6 },
  ];

  const steps = 36;
  for (const layer of layers) {
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = -layer.spread + t * layer.spread * 2;
      const x = half + Math.cos(a) * layer.outerR;
      const y = half + Math.sin(a) * layer.outerR;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const t = i / steps;
      const a = -layer.spread + t * layer.spread * 2;
      const tipFactor = Math.sin(t * Math.PI);
      const directional = 1 - layer.leadBias + layer.leadBias * t;
      const thick = (layer.outerR - layer.innerR) * Math.pow(tipFactor, 0.58) * directional;
      const r = layer.outerR - thick;
      ctx.lineTo(half + Math.cos(a) * r, half + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(255, 255, 255, ${layer.alpha})`;
    ctx.fill();
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(half, half, 67.8, -0.78, 0.88);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(half, half, 55, -0.92, 0.68);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(half, half, 45, -0.82, 0.44);
  ctx.stroke();
  ctx.restore();

  return Texture.from(canvas);
}

/**
 * Razor-sharp outer crescent chromatic edge ribbon (`半径 ~70`) for layering neon magenta & cyan
 * Ciying prismatic fringes around high-tier weapon swings with zero filters.
 */
function buildChromaticArcTexture(): Texture {
  const size = 160;
  const half = size * 0.5;
  const [canvas, ctx] = makeCanvas(size, size);

  const bands = [
    { outerR: 74.5, innerR: 63.5, spread: 1.24, alpha: 0.24 },
    { outerR: 72.5, innerR: 66.2, spread: 1.16, alpha: 0.64 },
    { outerR: 71.2, innerR: 68.4, spread: 1.06, alpha: 0.98 },
  ];

  const steps = 40;
  for (const b of bands) {
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = -b.spread + t * b.spread * 2;
      const x = half + Math.cos(a) * b.outerR;
      const y = half + Math.sin(a) * b.outerR;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const t = i / steps;
      const a = -b.spread + t * b.spread * 2;
      const taper = Math.sin(t * Math.PI);
      const lead = 0.42 + 0.58 * t;
      const r = b.outerR - (b.outerR - b.innerR) * Math.pow(taper, 0.55) * lead;
      ctx.lineTo(half + Math.cos(a) * r, half + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(255, 255, 255, ${b.alpha})`;
    ctx.fill();
  }

  return Texture.from(canvas);
}

function buildRuneRingTexture(): Texture {
  const size = 160;
  const half = size * 0.5;
  const [canvas, ctx] = makeCanvas(size, size);

  const band = ctx.createRadialGradient(half, half, half * 0.5, half, half, half);
  band.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  band.addColorStop(0.42, 'rgba(255, 255, 255, 0.22)');
  band.addColorStop(0.68, 'rgba(255, 255, 255, 0.42)');
  band.addColorStop(0.84, 'rgba(255, 255, 255, 0.14)');
  band.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(half, half);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, 67, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 54, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1.3;
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const a = pass * (Math.PI * 0.25) + i * Math.PI * 0.5;
      const x = Math.cos(a) * 53;
      const y = Math.sin(a) * 53;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.beginPath();
      ctx.moveTo(60.5, -4.4);
      ctx.lineTo(65.5, 0);
      ctx.lineTo(60.5, 4.4);
      ctx.lineTo(55.5, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(56.5, 0);
      ctx.lineTo(64.5, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
  return Texture.from(canvas);
}

function buildEmberTexture(): Texture {
  const size = 64;
  const half = size * 0.5;
  const [canvas, ctx] = makeCanvas(size, size);

  const halo = ctx.createRadialGradient(half, half, 0, half, half, half * 0.92);
  halo.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  halo.addColorStop(0.24, 'rgba(255, 255, 255, 0.72)');
  halo.addColorStop(0.55, 'rgba(255, 255, 255, 0.22)');
  halo.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
  ctx.beginPath();
  ctx.moveTo(half + 15, half);
  ctx.quadraticCurveTo(half + 4, half - 7.5, half - 14, half);
  ctx.quadraticCurveTo(half + 4, half + 7.5, half + 15, half);
  ctx.closePath();
  ctx.fill();

  return Texture.from(canvas);
}

function buildImpactCrackTexture(): Texture {
  const size = 160;
  const half = size * 0.5;
  const [canvas, ctx] = makeCanvas(size, size);

  const centerGlow = ctx.createRadialGradient(half, half, 0, half, half, half * 0.56);
  centerGlow.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
  centerGlow.addColorStop(0.25, 'rgba(255, 255, 255, 0.52)');
  centerGlow.addColorStop(0.65, 'rgba(255, 255, 255, 0.1)');
  centerGlow.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, size, size);

  const cracks: Array<{ angle: number; len: number; bend1: number; bend2: number; forkSide: number }> = [
    { angle: 0.12, len: 68, bend1: 7, bend2: -6, forkSide: 1 },
    { angle: 1.05, len: 62, bend1: -6, bend2: 5, forkSide: -1 },
    { angle: 1.92, len: 70, bend1: 8, bend2: -5, forkSide: 1 },
    { angle: 2.84, len: 64, bend1: -7, bend2: 6, forkSide: -1 },
    { angle: 3.76, len: 69, bend1: 6, bend2: -7, forkSide: 1 },
    { angle: 4.68, len: 60, bend1: -5, bend2: 5, forkSide: -1 },
    { angle: 5.52, len: 66, bend1: 7, bend2: -4, forkSide: 1 },
  ];

  const traceCracks = () => {
    ctx.beginPath();
    for (const c of cracks) {
      const ca = Math.cos(c.angle);
      const sa = Math.sin(c.angle);
      const nx = -sa;
      const ny = ca;
      const p1x = half + ca * (c.len * 0.34) + nx * c.bend1;
      const p1y = half + sa * (c.len * 0.34) + ny * c.bend1;
      const p2x = half + ca * (c.len * 0.68) + nx * c.bend2;
      const p2y = half + sa * (c.len * 0.68) + ny * c.bend2;
      const p3x = half + ca * c.len;
      const p3y = half + sa * c.len;

      ctx.moveTo(half, half);
      ctx.lineTo(p1x, p1y);
      ctx.lineTo(p2x, p2y);
      ctx.lineTo(p3x, p3y);

      const fx = p1x + (ca * 0.72 + nx * c.forkSide * 0.68) * (c.len * 0.36);
      const fy = p1y + (sa * 0.72 + ny * c.forkSide * 0.68) * (c.len * 0.36);
      ctx.moveTo(p1x, p1y);
      ctx.lineTo(fx, fy);
    }
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  traceCracks();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 7.5;
  ctx.stroke();

  traceCracks();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  traceCracks();
  ctx.strokeStyle = 'rgba(255, 255, 255, 1.0)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.restore();

  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(half, half, half * 0.48, half, half, half);
  mask.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  mask.addColorStop(0.75, 'rgba(255, 255, 255, 0.85)');
  mask.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, size, size);

  return Texture.from(canvas);
}

/**
 * Generates the shared pre-baked additive glow texture atlas using offscreen HTMLCanvasElements.
 * Call once during engine boot and share across PaperDoll, VfxEngine, and DungeonMapRenderer.
 */
export function createGlowTextureAtlas(): GlowTextureAtlas {
  return {
    softGlow: buildSoftGlowTexture(),
    spark: buildSparkTexture(),
    beamGrad: buildBeamGradTexture(),
    beamRibbon: buildBeamRibbonTexture(),
    ringGlow: buildRingGlowTexture(),
    star: buildStarTexture(),
    ciyingSpark: buildCiyingSparkTexture(),
    slashGlow: buildSlashGlowTexture(),
    chromaticArc: buildChromaticArcTexture(),
    runeRing: buildRuneRingTexture(),
    ember: buildEmberTexture(),
    impactCrack: buildImpactCrackTexture(),
  };
}

/** Releases all GPU textures owned by a GlowTextureAtlas on full engine teardown */
export function destroyGlowTextureAtlas(atlas: GlowTextureAtlas): void {
  atlas.softGlow.destroy(true);
  atlas.spark.destroy(true);
  atlas.beamGrad.destroy(true);
  atlas.beamRibbon.destroy(true);
  atlas.ringGlow.destroy(true);
  atlas.star.destroy(true);
  atlas.ciyingSpark.destroy(true);
  atlas.slashGlow.destroy(true);
  atlas.chromaticArc.destroy(true);
  atlas.runeRing.destroy(true);
  atlas.ember.destroy(true);
  atlas.impactCrack.destroy(true);
}
