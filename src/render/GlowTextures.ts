import { Texture } from 'pixi.js';

/**
 * Pre-baked radial & linear gradient Canvas textures for 60FPS additive VFX.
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
  /** Hollow glowing energy ring (frost nova, shockwaves, runes, portals) */
  ringGlow: Texture;
  /** Crisp 4-point star sparkle flare (crits, darkgold glints, weapon gleams) */
  star: Texture;
  /** Pre-baked glowing crescent arc bloom for saber/blade slashes */
  slashGlow: Texture;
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
  grad.addColorStop(0.16, 'rgba(255, 255, 255, 0.88)');
  grad.addColorStop(0.36, 'rgba(255, 255, 255, 0.44)');
  grad.addColorStop(0.64, 'rgba(255, 255, 255, 0.14)');
  grad.addColorStop(0.86, 'rgba(255, 255, 255, 0.03)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return Texture.from(canvas);
}

function buildSparkTexture(): Texture {
  const width = 96;
  const height = 40;
  const cx = width * 0.5;
  const cy = height * 0.5;
  const [canvas, ctx] = makeCanvas(width, height);

  // Soft outer streak bloom
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1.0, height / width);
  const outer = ctx.createRadialGradient(0, 0, 0, 0, 0, cx);
  outer.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  outer.addColorStop(0.28, 'rgba(255, 255, 255, 0.72)');
  outer.addColorStop(0.62, 'rgba(255, 255, 255, 0.2)');
  outer.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.arc(0, 0, cx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Sharp bright diamond core
  const coreGrad = ctx.createLinearGradient(6, cy, width - 6, cy);
  coreGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  coreGrad.addColorStop(0.35, 'rgba(255, 255, 255, 0.92)');
  coreGrad.addColorStop(0.55, 'rgba(255, 255, 255, 1.0)');
  coreGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.moveTo(6, cy);
  ctx.quadraticCurveTo(cx, cy - 6, width - 6, cy);
  ctx.quadraticCurveTo(cx, cy + 6, 6, cy);
  ctx.closePath();
  ctx.fill();

  return Texture.from(canvas);
}

function buildBeamGradTexture(): Texture {
  const width = 64;
  const height = 256;
  const [canvas, ctx] = makeCanvas(width, height);

  // Draw horizontal column profile first
  const horiz = ctx.createLinearGradient(0, 0, width, 0);
  horiz.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  horiz.addColorStop(0.18, 'rgba(255, 255, 255, 0.22)');
  horiz.addColorStop(0.36, 'rgba(255, 255, 255, 0.72)');
  horiz.addColorStop(0.5, 'rgba(255, 255, 255, 1.0)');
  horiz.addColorStop(0.64, 'rgba(255, 255, 255, 0.72)');
  horiz.addColorStop(0.82, 'rgba(255, 255, 255, 0.22)');
  horiz.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = horiz;
  ctx.fillRect(0, 0, width, height);

  // Multiply vertical alpha envelope (bright grounded base tapering smoothly to sky)
  ctx.globalCompositeOperation = 'destination-in';
  const vert = ctx.createLinearGradient(0, 0, 0, height);
  vert.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  vert.addColorStop(0.16, 'rgba(255, 255, 255, 0.25)');
  vert.addColorStop(0.45, 'rgba(255, 255, 255, 0.72)');
  vert.addColorStop(0.84, 'rgba(255, 255, 255, 1.0)');
  vert.addColorStop(0.95, 'rgba(255, 255, 255, 0.95)');
  vert.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = vert;
  ctx.fillRect(0, 0, width, height);

  // Add subtle hot base flare near bottom center
  ctx.globalCompositeOperation = 'source-over';
  const baseGlow = ctx.createRadialGradient(
    width * 0.5,
    height * 0.92,
    2,
    width * 0.5,
    height * 0.92,
    width * 0.45,
  );
  baseGlow.addColorStop(0.0, 'rgba(255, 255, 255, 0.85)');
  baseGlow.addColorStop(0.5, 'rgba(255, 255, 255, 0.25)');
  baseGlow.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = baseGlow;
  ctx.fillRect(0, height * 0.7, width, height * 0.3);

  return Texture.from(canvas);
}

function buildRingGlowTexture(): Texture {
  const size = 128;
  const half = size * 0.5;
  const [canvas, ctx] = makeCanvas(size, size);

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  grad.addColorStop(0.56, 'rgba(255, 255, 255, 0.0)');
  grad.addColorStop(0.7, 'rgba(255, 255, 255, 0.36)');
  grad.addColorStop(0.79, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.85, 'rgba(255, 255, 255, 0.72)');
  grad.addColorStop(0.93, 'rgba(255, 255, 255, 0.18)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return Texture.from(canvas);
}

function buildStarTexture(): Texture {
  const size = 96;
  const half = size * 0.5;
  const [canvas, ctx] = makeCanvas(size, size);

  // Soft center bloom
  const halo = ctx.createRadialGradient(half, half, 0, half, half, half * 0.72);
  halo.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  halo.addColorStop(0.22, 'rgba(255, 255, 255, 0.65)');
  halo.addColorStop(0.55, 'rgba(255, 255, 255, 0.14)');
  halo.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Crisp 4-point primary rays + subtle diagonal rays
  const drawRay = (angle: number, len: number, thick: number, alpha: number) => {
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(-len, 0, len, 0);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    g.addColorStop(0.42, `rgba(255, 255, 255, ${alpha * 0.85})`);
    g.addColorStop(0.5, `rgba(255, 255, 255, ${alpha})`);
    g.addColorStop(0.58, `rgba(255, 255, 255, ${alpha * 0.85})`);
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

  drawRay(0, half * 0.94, 4.5, 1.0);
  drawRay(Math.PI * 0.5, half * 0.94, 4.5, 1.0);
  drawRay(Math.PI * 0.25, half * 0.52, 2.4, 0.55);
  drawRay(-Math.PI * 0.25, half * 0.52, 2.4, 0.55);

  return Texture.from(canvas);
}

function buildSlashGlowTexture(): Texture {
  const size = 160;
  const half = size * 0.5;
  const [canvas, ctx] = makeCanvas(size, size);

  // Layered feathered crescent arc centered around angle 0 (+X)
  const layers = [
    { outerR: 72, innerR: 40, spread: 1.24, alpha: 0.22 },
    { outerR: 70, innerR: 48, spread: 1.15, alpha: 0.45 },
    { outerR: 68, innerR: 56, spread: 1.05, alpha: 0.82 },
    { outerR: 67, innerR: 62, spread: 0.92, alpha: 1.0 },
  ];

  const steps = 28;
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
      // Taper inner radius toward outer edge at tips for razor crescent silhouette
      const tipFactor = Math.sin(t * Math.PI);
      const r = layer.outerR - (layer.outerR - layer.innerR) * Math.pow(tipFactor, 0.65);
      const x = half + Math.cos(a) * r;
      const y = half + Math.sin(a) * r;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(255, 255, 255, ${layer.alpha})`;
    ctx.fill();
  }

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
    ringGlow: buildRingGlowTexture(),
    star: buildStarTexture(),
    slashGlow: buildSlashGlowTexture(),
  };
}

/** Releases all GPU textures owned by a GlowTextureAtlas on full engine teardown */
export function destroyGlowTextureAtlas(atlas: GlowTextureAtlas): void {
  atlas.softGlow.destroy(true);
  atlas.spark.destroy(true);
  atlas.beamGrad.destroy(true);
  atlas.ringGlow.destroy(true);
  atlas.star.destroy(true);
  atlas.slashGlow.destroy(true);
}
