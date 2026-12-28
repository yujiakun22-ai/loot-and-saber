import { Container, Graphics, Sprite, Text } from 'pixi.js';
import {
  DARKGOLD_SET_META,
  MAX_DAMAGE_NUMBERS,
  MAX_PARTICLES,
  MAX_PROJECTILES,
  MAX_TRAILS,
} from '../config/constants';
import type {
  DamageNumberKind,
  DarkGoldSetId,
  DragonStage,
  FootprintEffectKind,
  Vec2,
} from '../types';
import { clamp, DEG_TO_RAD, easeOutBack, easeOutCubic, randRange, TWO_PI } from '../utils/math';
import type { VfxBudget } from '../utils/perf';
import { ObjectPool } from '../utils/pool';
import type { GlowTextureAtlas } from './GlowTextures';

export type ProjectileVisualStyle = 'wave' | 'fireball' | 'sword' | 'arrow' | 'orb';

export interface ProjectileVisualData {
  id: string;
  x: number;
  y: number;
  angle: number;
  color: number;
  style: ProjectileVisualStyle;
  radius?: number;
  alive?: boolean;
}

export interface OrbitSwordVisualData {
  x: number;
  y: number;
  angle: number;
  color: number;
}

export interface VfxMetrics {
  activeParticles: number;
  activeTrails: number;
  activeDamageNumbers: number;
}

interface PooledParticle {
  sprite: Sprite;
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  gravity: number;
  age: number;
  lifetime: number;
  startScaleX: number;
  startScaleY: number;
  endScaleX: number;
  endScaleY: number;
  startAlpha: number;
  rotationSpeed: number;
  orientToVelocity: boolean;
  onGround: boolean;
}

interface PooledSlash {
  container: Container;
  ribbon: Graphics;
  outerBloomA: Sprite;
  outerBloomB: Sprite;
  bloomA: Sprite;
  bloomB: Sprite;
  tipFlareA: Sprite;
  tipFlareB: Sprite;
  arcGlintA: Sprite;
  arcGlintB: Sprite;
  tipBaseScale: number;
  age: number;
  lifetime: number;
  baseAngle: number;
  spinSpeed: number;
  startScale: number;
  endScale: number;
}

interface PooledLightning {
  gfx: Graphics;
  age: number;
  lifetime: number;
}

interface PooledMeteor {
  container: Container;
  outerTail: Sprite;
  tail: Sprite;
  core: Sprite;
  rockGfx: Graphics;
  groundPivot: Container;
  targetRing: Sprite;
  innerRing: Sprite;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  radius: number;
  color: number;
  age: number;
  fallDuration: number;
  trailTimer: number;
  impacted: boolean;
}

interface PooledDamageText {
  node: Text;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  lifetime: number;
  baseScale: number;
  isCrit: boolean;
  isMegaCrit: boolean;
  lastText: string;
  lastColor: number;
  lastKind: DamageNumberKind;
}

interface PooledProjectileNode {
  container: Container;
  outerGlow: Sprite;
  glow: Sprite;
  shape: Graphics;
  activeId: string | null;
  lastStyle: ProjectileVisualStyle | null;
  lastColor: number;
  lastRadius: number;
  trailTimer: number;
  staleFrames: number;
}

interface PooledBeam {
  container: Container;
  gfx: Graphics;
  originGlow: Sprite;
  age: number;
  lifetime: number;
  startAlpha: number;
}

interface PooledSkySword {
  container: Container;
  gfx: Graphics;
  glow: Sprite;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  color: number;
  accent: number;
  age: number;
  fallDuration: number;
  holdDuration: number;
  impacted: boolean;
  isLotus: boolean;
}

interface ActiveSetUltimate {
  setId: DarkGoldSetId;
  x: number;
  y: number;
  angleRad: number;
  roomW: number;
  roomH: number;
  elapsed: number;
  duration: number;
  waveTimer: number;
  secondaryTimer: number;
}

const DEFAULT_BUDGET: VfxBudget = {
  quality: 'high',
  maxParticles: MAX_PARTICLES,
  maxTrails: MAX_TRAILS,
  maxDamageNumbers: MAX_DAMAGE_NUMBERS,
  particleSpawnScale: 1.0,
  enableSecondaryGlow: true,
  enableFootprints: true,
  enableScreenFlash: true,
};

const MAX_LIGHTNING_BOLTS = 32;
const MAX_METEORS = 24;
const MAX_BEAMS = 24;
const MAX_SKY_SWORDS = 28;
const MAX_ORBIT_SWORD_NODES = 16;
const LIGHTNING_PTS_SCRATCH: number[] = [];

// Pre-allocated style descriptors for crisp gilded damage popups (zero GC on style swap)
const DAMAGE_STROKE_MEGA = { color: 0x260605, width: 4.5, join: 'round' as const };
const DAMAGE_STROKE_CRIT = { color: 0x160a04, width: 4.0, join: 'round' as const };
const DAMAGE_STROKE_NORMAL = { color: 0x090b12, width: 3.4, join: 'round' as const };
const DAMAGE_SHADOW_MEGA = { color: 0x140404, alpha: 0.9, distance: 2.2, angle: Math.PI * 0.5, blur: 0 };
const DAMAGE_SHADOW_CRIT = { color: 0x0d0704, alpha: 0.85, distance: 1.8, angle: Math.PI * 0.5, blur: 0 };
const DAMAGE_SHADOW_NORMAL = { color: 0x05070c, alpha: 0.75, distance: 1.4, angle: Math.PI * 0.5, blur: 0 };

/** Pure bitwise color helpers (zero allocation) for multi-tone blazing sword & energy gradients */
function deriveHotOuterColor(color: number): number {
  const r = (color >> 16) & 0xff;
  const g = (color >> 8) & 0xff;
  const b = color & 0xff;
  // Warm fiery/gold palettes shift outer aura toward deep molten crimson-orange
  if (r > 180 && r > b * 1.45) {
    const nr = Math.min(255, Math.round(r * 0.95));
    const ng = Math.max(24, Math.round(g * 0.34));
    const nb = Math.max(10, Math.round(b * 0.25));
    return (nr << 16) | (ng << 8) | nb;
  }
  // Cool / arcane palettes deepen toward saturated electric halo
  const nr = Math.round(r * 0.68);
  const ng = Math.round(g * 0.72);
  const nb = Math.min(255, Math.round(b * 0.95 + 22));
  return (nr << 16) | (ng << 8) | nb;
}

function deriveHotMidColor(color: number): number {
  const r = (color >> 16) & 0xff;
  const g = (color >> 8) & 0xff;
  const b = color & 0xff;
  if (r > 180 && r > b * 1.45) {
    // Shift warm blades toward blazing incandescent amber-gold
    const nr = Math.min(255, Math.round(r + (255 - r) * 0.65));
    const ng = Math.min(255, Math.round(g + (232 - g) * 0.58));
    const nb = Math.min(255, Math.round(b + (110 - b) * 0.4));
    return (nr << 16) | (ng << 8) | nb;
  }
  const nr = Math.min(255, Math.round(r + (255 - r) * 0.45));
  const ng = Math.min(255, Math.round(g + (255 - g) * 0.48));
  const nb = Math.min(255, Math.round(b + (255 - b) * 0.45));
  return (nr << 16) | (ng << 8) | nb;
}

function drawSingleCrescentBand(
  g: Graphics,
  radius: number,
  angleOffset: number,
  halfArc: number,
  segments: number,
  outerPad: number,
  innerThickness: number,
  fill: number,
  alpha: number,
  offsetX: number,
  taperPower = 0.62,
): void {
  const outerR = radius + outerPad;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = angleOffset - halfArc + t * halfArc * 2;
    const px = offsetX + Math.cos(a) * outerR;
    const py = Math.sin(a) * outerR;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  // Tapered inner trailing curve (thicker toward leading tip for sleek gossamer cleave sweep)
  for (let i = segments; i >= 0; i--) {
    const t = i / segments;
    const a = angleOffset - halfArc + t * halfArc * 2;
    const belly = Math.sin(t * Math.PI);
    const leadBias = 0.48 + 0.52 * t;
    const localThick = innerThickness * Math.pow(belly, taperPower) * leadBias;
    const r = Math.max(8, outerR - localThick);
    g.lineTo(offsetX + Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath().fill({ color: fill, alpha });
}

function drawCrescentIntoGraphics(
  g: Graphics,
  radius: number,
  arcRad: number,
  width: number,
  color: number,
  isDouble: boolean,
  secondaryGlow: boolean,
  offsetX = 0,
): void {
  g.clear();
  const bladeCount = isDouble ? 2 : 1;
  const clampedArc = clamp(arcRad, 0.45, Math.PI * 1.92);
  const segments = clampedArc > Math.PI * 1.1 ? 32 : 24;
  const outerAuraCol = deriveHotOuterColor(color);
  const hotMidCol = deriveHotMidColor(color);

  for (let b = 0; b < bladeCount; b++) {
    const angleOffset = b === 0 ? 0 : Math.PI;
    const halfArc = isDouble ? Math.min(clampedArc * 0.48, Math.PI * 0.68) : clampedArc * 0.5;

    // W3 Volumetric 5-layer translucent optical bloom falloff (feathered atmospheric veil, no harsh stripe!)
    // Layer 1: Wide misty atmospheric gossamer halo
    if (secondaryGlow) {
      drawSingleCrescentBand(
        g,
        radius,
        angleOffset,
        Math.min(Math.PI * 0.98, halfArc + 0.12),
        segments,
        width * 0.68,
        width * 2.55,
        outerAuraCol,
        0.11,
        offsetX,
        0.72,
      );

      // Layer 2: Soft feathered outer optical bloom skirt
      drawSingleCrescentBand(
        g,
        radius,
        angleOffset,
        Math.min(Math.PI * 0.96, halfArc + 0.06),
        segments,
        width * 0.4,
        width * 1.82,
        outerAuraCol,
        0.18,
        offsetX,
        0.66,
      );
    }

    // Layer 3: Translucent saturated energy veil (silky glass glow, not opaque cartoon block)
    drawSingleCrescentBand(
      g,
      radius,
      angleOffset,
      halfArc,
      segments,
      width * 0.18,
      width * 1.18,
      color,
      secondaryGlow ? 0.34 : 0.52,
      offsetX,
      0.62,
    );

    // Layer 4: Luminous incandescent inner bevel sheen
    drawSingleCrescentBand(
      g,
      radius,
      angleOffset,
      halfArc * 0.94,
      segments,
      width * 0.05,
      width * 0.56,
      hotMidCol,
      secondaryGlow ? 0.54 : 0.68,
      offsetX,
      0.58,
    );

    // Layer 5: Razor-sharp honed white-gold leading bevel edge
    drawSingleCrescentBand(
      g,
      radius,
      angleOffset,
      halfArc * 0.89,
      segments,
      0,
      Math.max(2.2, width * 0.2),
      0xfffef6,
      0.96,
      offsetX,
      0.52,
    );

    // Specular jewel-bevel pinpoint rim line along the outer leading sweep
    const specStart = angleOffset - halfArc * 0.82;
    const specEnd = angleOffset + halfArc * 0.88;
    const specSteps = 16;
    for (let i = 0; i <= specSteps; i++) {
      const a = specStart + (i / specSteps) * (specEnd - specStart);
      const px = offsetX + Math.cos(a) * (radius - 0.4);
      const py = Math.sin(a) * (radius - 0.4);
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.stroke({
      color: 0xffffff,
      width: Math.max(1.2, width * 0.065),
      alpha: 0.9,
      cap: 'round',
    });

    // Delicate gossamer trailing silk-wisp filaments inside the slash wake
    if (secondaryGlow && width >= 11) {
      const streak1R = Math.max(12, radius - width * 0.34);
      const streak2R = Math.max(10, radius - width * 0.64);
      const streak3R = Math.max(9, radius - width * 0.96);

      const s1Start = angleOffset - halfArc * 0.86;
      const s1End = angleOffset + halfArc * 0.84;
      for (let i = 0; i <= 14; i++) {
        const a = s1Start + (i / 14) * (s1End - s1Start);
        const px = offsetX + Math.cos(a) * streak1R;
        const py = Math.sin(a) * streak1R;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.stroke({ color: 0xfff9db, width: Math.max(1.1, width * 0.055), alpha: 0.42, cap: 'round' });

      const s2Start = angleOffset - halfArc * 0.78;
      const s2End = angleOffset + halfArc * 0.68;
      for (let i = 0; i <= 12; i++) {
        const a = s2Start + (i / 12) * (s2End - s2Start);
        const px = offsetX + Math.cos(a) * streak2R;
        const py = Math.sin(a) * streak2R;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.stroke({ color: hotMidCol, width: Math.max(1.0, width * 0.05), alpha: 0.3, cap: 'round' });

      const s3Start = angleOffset - halfArc * 0.66;
      const s3End = angleOffset + halfArc * 0.48;
      for (let i = 0; i <= 10; i++) {
        const a = s3Start + (i / 10) * (s3End - s3Start);
        const px = offsetX + Math.cos(a) * streak3R;
        const py = Math.sin(a) * streak3R;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.stroke({ color: outerAuraCol, width: Math.max(0.9, width * 0.045), alpha: 0.2, cap: 'round' });
    }
  }
}

function drawMeteorRock(g: Graphics): void {
  g.clear();
  // Craggy dark-obsidian meteor core rimmed with molten gold-orange fissures
  g.poly([-12, -5, -5, -13, 6, -11, 14, -2, 10, 10, -2, 13, -13, 6])
    .fill({ color: 0x29110d, alpha: 0.96 })
    .stroke({ color: 0xff6b2c, width: 2.2 });
  // Glowing lava magma veins across meteorite face
  g.moveTo(-8, -4).lineTo(-1, -1).lineTo(7, -6).stroke({ color: 0xfde047, width: 1.8, cap: 'round' });
  g.moveTo(-1, -1).lineTo(3, 8).stroke({ color: 0xff5a1f, width: 2.0, cap: 'round' });
  g.circle(2, -1, 4.2).fill({ color: 0xfff3b0, alpha: 0.92 });
}

function drawProjectileShape(
  g: Graphics,
  style: ProjectileVisualStyle,
  color: number,
  radius: number,
): void {
  g.clear();
  const r = Math.max(8, radius);
  const outerCol = deriveHotOuterColor(color);
  const midCol = deriveHotMidColor(color);

  switch (style) {
    case 'wave': {
      const arcR = r * 2.15;
      // Center crescent belly directly over projectile hitbox (0, 0) so glow hugs the wave
      drawCrescentIntoGraphics(g, arcR, 1.92, Math.max(11, r * 0.78), color, false, true, -arcR * 0.78);
      break;
    }
    case 'fireball': {
      // Sweeping molten comet envelope + blazing core
      g.poly([
        -r * 2.35,
        0,
        -r * 0.45,
        -r * 0.96,
        r * 0.45,
        -r * 0.55,
        r * 1.1,
        0,
        r * 0.45,
        r * 0.55,
        -r * 0.45,
        r * 0.96,
      ]).fill({ color: outerCol, alpha: 0.55 });
      g.circle(0, 0, r * 0.98).fill({ color, alpha: 0.9 });
      g.poly([-r * 1.85, 0, -r * 0.25, -r * 0.62, r * 0.65, 0, -r * 0.25, r * 0.62]).fill({
        color: midCol,
        alpha: 0.78,
      });
      g.circle(r * 0.16, 0, r * 0.56).fill({ color: 0xfff8cc, alpha: 0.98 });
      g.circle(r * 0.24, 0, r * 0.28).fill({ color: 0xffffff, alpha: 1.0 });
      break;
    }
    case 'sword': {
      const len = r * 2.3;
      // Outer energy sheath around flying sword
      g.poly([
        len * 1.12,
        0,
        len * 0.66,
        -r * 0.54,
        -len * 0.58,
        -r * 0.34,
        -len * 0.58,
        r * 0.34,
        len * 0.66,
        r * 0.54,
      ]).fill({ color: outerCol, alpha: 0.38 });
      // Main luminous celadon/energy blade
      g.poly([
        len,
        0,
        len * 0.65,
        -r * 0.38,
        -len * 0.55,
        -r * 0.22,
        -len * 0.55,
        r * 0.22,
        len * 0.65,
        r * 0.38,
      ]).fill({ color, alpha: 0.94 });
      // Incandescent white-gold blade spine
      g.poly([
        len * 0.95,
        0,
        len * 0.58,
        -r * 0.16,
        -len * 0.46,
        -r * 0.09,
        -len * 0.46,
        r * 0.09,
        len * 0.58,
        r * 0.16,
      ]).fill({ color: 0xffffff, alpha: 0.99 });
      // Forged gilded crossguard + dark hilt + pommel jewel
      g.poly([
        -len * 0.56,
        -r * 0.68,
        -len * 0.42,
        -r * 0.42,
        -len * 0.42,
        r * 0.42,
        -len * 0.56,
        r * 0.68,
        -len * 0.7,
        r * 0.46,
        -len * 0.7,
        -r * 0.46,
      ]).fill({ color: 0xfbbf24, alpha: 0.98 });
      g.roundRect(-len * 1.02, -r * 0.16, r * 0.42, r * 0.32, 2).fill({
        color: 0x1e293b,
        alpha: 1,
      });
      g.circle(-len * 1.04, 0, r * 0.18).fill({ color: 0xfde047, alpha: 0.98 });
      break;
    }
    case 'arrow': {
      const len = r * 2.2;
      g.moveTo(-len * 0.95, 0)
        .lineTo(len * 0.85, 0)
        .stroke({ color: outerCol, width: 7.5, alpha: 0.38, cap: 'round' });
      g.moveTo(-len * 0.9, 0)
        .lineTo(len * 0.8, 0)
        .stroke({ color, width: 4.4, alpha: 0.94, cap: 'round' });
      g.moveTo(-len * 0.7, 0)
        .lineTo(len * 0.75, 0)
        .stroke({ color: 0xffffff, width: 2.0, alpha: 0.99, cap: 'round' });
      // Sleek luminous arrowhead & energy fletching
      g.poly([len * 1.08, 0, len * 0.45, -r * 0.5, len * 0.64, 0, len * 0.45, r * 0.5]).fill({
        color: 0xfffbeb,
        alpha: 0.99,
      });
      g.poly([-len * 0.96, 0, -len * 0.62, -r * 0.38, -len * 0.72, 0, -len * 0.62, r * 0.38]).fill({
        color: midCol,
        alpha: 0.85,
      });
      break;
    }
    case 'orb': {
      g.circle(0, 0, r * 1.18).stroke({ color: outerCol, width: 3.2, alpha: 0.45 });
      g.circle(0, 0, r * 0.92).fill({ color, alpha: 0.88 });
      g.circle(0, 0, r * 0.62).fill({ color: midCol, alpha: 0.92 });
      g.circle(0, 0, r * 0.38).fill({ color: 0xffffff, alpha: 1.0 });
      g.circle(0, 0, r * 1.15).stroke({ color: 0xffffff, width: 1.4, alpha: 0.62 });
      break;
    }
  }
}

/**
 * Zero-GC pooled PixiJS v8 VFX renderer obeying adaptive VfxBudget caps.
 *
 * Layer mounting guide:
 * - Mount `groundLayer`, `midLayer`, `topLayer` in world space (inside camera container).
 * - Mount `screenLayer` in screen space (directly on `app.stage` above world) for the
 *   epic red/darkgold drop screen-edge vignette flash.
 */
export class VfxEngine {
  readonly groundLayer = new Container();
  readonly midLayer = new Container();
  readonly topLayer = new Container();
  readonly screenLayer = new Container();

  private readonly atlas: GlowTextureAtlas;
  private budget: VfxBudget = DEFAULT_BUDGET;

  private readonly particlePool: ObjectPool<PooledParticle>;
  private readonly slashPool: ObjectPool<PooledSlash>;
  private readonly lightningPool: ObjectPool<PooledLightning>;
  private readonly meteorPool: ObjectPool<PooledMeteor>;
  private readonly beamPool: ObjectPool<PooledBeam>;
  private readonly skySwordPool: ObjectPool<PooledSkySword>;
  private readonly damageTextPool: ObjectPool<PooledDamageText>;
  private readonly projectilePool: ObjectPool<PooledProjectileNode>;
  private readonly activeProjectilesById = new Map<string, PooledProjectileNode>();
  private readonly syncedIdsScratch = new Set<string>();

  // Multi-second Dark Gold Set Awakening Ultimate director (zero per-frame alloc)
  private readonly ultimateFloorPivot = new Container();
  private readonly ultimateFloorGfx = new Graphics();
  private readonly ultimateFloorRing: Sprite;
  private readonly dragonBreathGfx = new Graphics();
  private readonly dragonBreathGlow: Sprite;
  private readonly dragonBreathStar: Sprite;
  private activeUltimate: ActiveSetUltimate | null = null;

  private readonly orbitSwordNodes: Container[] = [];
  private readonly orbitSwordShapes: Graphics[] = [];
  private readonly orbitSwordGlows: Sprite[] = [];
  private readonly orbitSwordColors: number[] = [];

  // Screen-edge vignette flash (4 edge additive glow bars, never obscures center action)
  private readonly flashContainer = new Container();
  private readonly flashEdges: [Sprite, Sprite, Sprite, Sprite];
  private flashTimer = 0;
  private flashDuration = 0.24;

  constructor(atlas: GlowTextureAtlas) {
    this.atlas = atlas;

    this.groundLayer.label = 'vfx-ground';
    this.midLayer.label = 'vfx-mid';
    this.topLayer.label = 'vfx-top';
    this.screenLayer.label = 'vfx-screen';

    // Pre-allocate pooled particles
    this.particlePool = new ObjectPool<PooledParticle>(
      () => {
        const sprite = new Sprite(this.atlas.spark);
        sprite.anchor.set(0.5);
        sprite.blendMode = 'add';
        sprite.visible = false;
        this.midLayer.addChild(sprite);
        return {
          sprite,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          drag: 0,
          gravity: 0,
          age: 0,
          lifetime: 0.3,
          startScaleX: 1,
          startScaleY: 1,
          endScaleX: 0,
          endScaleY: 0,
          startAlpha: 1,
          rotationSpeed: 0,
          orientToVelocity: false,
          onGround: false,
        };
      },
      (p) => {
        p.sprite.visible = false;
        p.sprite.alpha = 0;
        p.age = 0;
        p.lifetime = 0.3;
        p.drag = 0;
        p.gravity = 0;
        p.rotationSpeed = 0;
        p.orientToVelocity = false;
      },
      {
        initialSize: Math.min(220, MAX_PARTICLES),
        maxSize: MAX_PARTICLES,
        allowEvictOldest: true,
      },
    );

    // Pre-allocate pooled multi-layered slash crescent ribbons + glowing blade-tip star flares
    this.slashPool = new ObjectPool<PooledSlash>(
      () => {
        const container = new Container();
        container.visible = false;

        const outerBloomA = new Sprite(this.atlas.slashGlow);
        outerBloomA.anchor.set(0.5);
        outerBloomA.blendMode = 'add';

        const outerBloomB = new Sprite(this.atlas.slashGlow);
        outerBloomB.anchor.set(0.5);
        outerBloomB.blendMode = 'add';
        outerBloomB.visible = false;

        const bloomA = new Sprite(this.atlas.slashGlow);
        bloomA.anchor.set(0.5);
        bloomA.blendMode = 'add';

        const bloomB = new Sprite(this.atlas.slashGlow);
        bloomB.anchor.set(0.5);
        bloomB.blendMode = 'add';
        bloomB.visible = false;

        const ribbon = new Graphics();
        ribbon.blendMode = 'add';

        const tipFlareA = new Sprite(this.atlas.star);
        tipFlareA.anchor.set(0.5);
        tipFlareA.blendMode = 'add';

        const tipFlareB = new Sprite(this.atlas.star);
        tipFlareB.anchor.set(0.5);
        tipFlareB.blendMode = 'add';
        tipFlareB.visible = false;

        const arcGlintA = new Sprite(this.atlas.star);
        arcGlintA.anchor.set(0.5);
        arcGlintA.blendMode = 'add';
        arcGlintA.visible = false;

        const arcGlintB = new Sprite(this.atlas.star);
        arcGlintB.anchor.set(0.5);
        arcGlintB.blendMode = 'add';
        arcGlintB.visible = false;

        container.addChild(
          outerBloomA,
          outerBloomB,
          bloomA,
          bloomB,
          ribbon,
          tipFlareA,
          tipFlareB,
          arcGlintA,
          arcGlintB,
        );
        this.midLayer.addChild(container);
        return {
          container,
          ribbon,
          outerBloomA,
          outerBloomB,
          bloomA,
          bloomB,
          tipFlareA,
          tipFlareB,
          arcGlintA,
          arcGlintB,
          tipBaseScale: 0.55,
          age: 0,
          lifetime: 0.22,
          baseAngle: 0,
          spinSpeed: 0,
          startScale: 0.9,
          endScale: 1.08,
        };
      },
      (s) => {
        s.container.visible = false;
        s.outerBloomB.visible = false;
        s.bloomB.visible = false;
        s.tipFlareB.visible = false;
        s.arcGlintA.visible = false;
        s.arcGlintB.visible = false;
        s.age = 0;
      },
      {
        initialSize: Math.min(48, MAX_TRAILS),
        maxSize: MAX_TRAILS,
        allowEvictOldest: true,
      },
    );

    // Pre-allocate pooled chain lightning bolts
    this.lightningPool = new ObjectPool<PooledLightning>(
      () => {
        const gfx = new Graphics();
        gfx.blendMode = 'add';
        gfx.visible = false;
        this.midLayer.addChild(gfx);
        return { gfx, age: 0, lifetime: 0.22 };
      },
      (b) => {
        b.gfx.visible = false;
        b.age = 0;
      },
      {
        initialSize: 12,
        maxSize: MAX_LIGHTNING_BOLTS,
        allowEvictOldest: true,
      },
    );

    // Pre-allocate pooled blazing meteors with comet wake, obsidian rock & runic impact rings
    this.meteorPool = new ObjectPool<PooledMeteor>(
      () => {
        const container = new Container();
        container.visible = false;

        const outerTail = new Sprite(this.atlas.spark);
        outerTail.anchor.set(0.84, 0.5);
        outerTail.blendMode = 'add';

        const tail = new Sprite(this.atlas.spark);
        tail.anchor.set(0.82, 0.5);
        tail.blendMode = 'add';

        const core = new Sprite(this.atlas.softGlow);
        core.anchor.set(0.5);
        core.blendMode = 'add';

        const rockGfx = new Graphics();
        drawMeteorRock(rockGfx);

        container.addChild(outerTail, tail, core, rockGfx);
        this.midLayer.addChild(container);

        const groundPivot = new Container();
        groundPivot.scale.set(1, 0.64);
        groundPivot.visible = false;

        const targetRing = new Sprite(this.atlas.runeRing);
        targetRing.anchor.set(0.5);
        targetRing.blendMode = 'add';

        const innerRing = new Sprite(this.atlas.ringGlow);
        innerRing.anchor.set(0.5);
        innerRing.blendMode = 'add';

        groundPivot.addChild(targetRing, innerRing);
        this.groundLayer.addChild(groundPivot);

        return {
          container,
          outerTail,
          tail,
          core,
          rockGfx,
          groundPivot,
          targetRing,
          innerRing,
          startX: 0,
          startY: 0,
          targetX: 0,
          targetY: 0,
          radius: 90,
          color: 0xff6b2c,
          age: 0,
          fallDuration: 0.34,
          trailTimer: 0,
          impacted: false,
        };
      },
      (m) => {
        m.container.visible = false;
        m.groundPivot.visible = false;
        m.age = 0;
        m.trailTimer = 0;
        m.impacted = false;
      },
      {
        initialSize: 8,
        maxSize: MAX_METEORS,
        allowEvictOldest: true,
      },
    );

    // Pre-allocate pooled floating combat damage numbers (2x crisp forged-gold outlined typography)
    this.damageTextPool = new ObjectPool<PooledDamageText>(
      () => {
        const node = new Text({
          text: '0',
          resolution: 2,
          style: {
            fontFamily: 'Impact, "Arial Black", "Microsoft YaHei", "PingFang SC", system-ui, sans-serif',
            fontSize: 18,
            fontWeight: '900',
            fill: 0xffffff,
            stroke: DAMAGE_STROKE_NORMAL,
            dropShadow: DAMAGE_SHADOW_NORMAL,
            letterSpacing: 0.5,
          },
        });
        node.anchor.set(0.5);
        node.visible = false;
        this.topLayer.addChild(node);
        return {
          node,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          age: 0,
          lifetime: 0.72,
          baseScale: 1,
          isCrit: false,
          isMegaCrit: false,
          lastText: '0',
          lastColor: 0xffffff,
          lastKind: 'normal',
        };
      },
      (d) => {
        d.node.visible = false;
        d.age = 0;
      },
      {
        initialSize: Math.min(48, MAX_DAMAGE_NUMBERS),
        maxSize: MAX_DAMAGE_NUMBERS,
        allowEvictOldest: true,
      },
    );

    // Pre-allocate pooled projectile visuals (outer flame/energy aura + core glow + crisp shape)
    this.projectilePool = new ObjectPool<PooledProjectileNode>(
      () => {
        const container = new Container();
        container.visible = false;

        const outerGlow = new Sprite(this.atlas.softGlow);
        outerGlow.anchor.set(0.5);
        outerGlow.blendMode = 'add';

        const glow = new Sprite(this.atlas.softGlow);
        glow.anchor.set(0.5);
        glow.blendMode = 'add';

        const shape = new Graphics();
        shape.blendMode = 'add';

        container.addChild(outerGlow, glow, shape);
        this.midLayer.addChild(container);
        return {
          container,
          outerGlow,
          glow,
          shape,
          activeId: null,
          lastStyle: null,
          lastColor: -1,
          lastRadius: -1,
          trailTimer: 0,
          staleFrames: 0,
        };
      },
      (p) => {
        p.container.visible = false;
        p.activeId = null;
        p.trailTimer = 0;
        p.staleFrames = 0;
      },
      {
        initialSize: Math.min(48, MAX_PROJECTILES),
        maxSize: MAX_PROJECTILES,
        allowEvictOldest: true,
      },
    );

    // Pre-allocate pooled laser/breath beams
    this.beamPool = new ObjectPool<PooledBeam>(
      () => {
        const container = new Container();
        container.visible = false;
        const originGlow = new Sprite(this.atlas.softGlow);
        originGlow.anchor.set(0.5);
        originGlow.blendMode = 'add';
        const gfx = new Graphics();
        gfx.blendMode = 'add';
        container.addChild(originGlow, gfx);
        this.midLayer.addChild(container);
        return { container, gfx, originGlow, age: 0, lifetime: 0.35, startAlpha: 1 };
      },
      (b) => {
        b.container.visible = false;
        b.age = 0;
      },
      {
        initialSize: 10,
        maxSize: MAX_BEAMS,
        allowEvictOldest: true,
      },
    );

    // Pre-allocate pooled sky-falling laser/immortal swords for Astral Saber & Celestial Lotus ultimates
    this.skySwordPool = new ObjectPool<PooledSkySword>(
      () => {
        const container = new Container();
        container.visible = false;
        const glow = new Sprite(this.atlas.softGlow);
        glow.anchor.set(0.5);
        glow.blendMode = 'add';
        const gfx = new Graphics();
        gfx.blendMode = 'add';
        container.addChild(glow, gfx);
        this.midLayer.addChild(container);
        return {
          container,
          gfx,
          glow,
          startX: 0,
          startY: 0,
          targetX: 0,
          targetY: 0,
          color: 0x00f5ff,
          accent: 0xc026d3,
          age: 0,
          fallDuration: 0.24,
          holdDuration: 0.26,
          impacted: false,
          isLotus: false,
        };
      },
      (s) => {
        s.container.visible = false;
        s.age = 0;
        s.impacted = false;
      },
      {
        initialSize: 12,
        maxSize: MAX_SKY_SWORDS,
        allowEvictOldest: true,
      },
    );

    // Pre-allocate sustained ultimate floor seal + rotating runeRing inside isometric ground pivot
    this.ultimateFloorPivot.scale.set(1, 0.72);
    this.ultimateFloorPivot.visible = false;
    this.ultimateFloorGfx.blendMode = 'add';
    this.ultimateFloorRing = new Sprite(this.atlas.runeRing);
    this.ultimateFloorRing.anchor.set(0.5);
    this.ultimateFloorRing.blendMode = 'add';
    this.ultimateFloorPivot.addChild(this.ultimateFloorRing, this.ultimateFloorGfx);
    this.groundLayer.addChild(this.ultimateFloorPivot);

    this.dragonBreathGfx.blendMode = 'add';
    this.dragonBreathGfx.visible = false;
    this.dragonBreathGlow = new Sprite(this.atlas.softGlow);
    this.dragonBreathGlow.anchor.set(0.5);
    this.dragonBreathGlow.blendMode = 'add';
    this.dragonBreathGlow.visible = false;
    this.dragonBreathStar = new Sprite(this.atlas.star);
    this.dragonBreathStar.anchor.set(0.5);
    this.dragonBreathStar.blendMode = 'add';
    this.dragonBreathStar.visible = false;
    this.midLayer.addChild(this.dragonBreathGlow, this.dragonBreathGfx, this.dragonBreathStar);

    // Pre-allocate orbit sword visual nodes
    for (let i = 0; i < MAX_ORBIT_SWORD_NODES; i++) {
      const container = new Container();
      container.visible = false;
      const glow = new Sprite(this.atlas.softGlow);
      glow.anchor.set(0.5);
      glow.blendMode = 'add';
      glow.scale.set(0.58);
      glow.alpha = 0.7;
      const shape = new Graphics();
      shape.blendMode = 'add';
      container.addChild(glow, shape);
      this.midLayer.addChild(container);

      this.orbitSwordNodes.push(container);
      this.orbitSwordShapes.push(shape);
      this.orbitSwordGlows.push(glow);
      this.orbitSwordColors.push(-1);
    }

    // Build screen-edge additive flash overlay
    this.flashContainer.visible = false;
    const topEdge = new Sprite(this.atlas.softGlow);
    const bottomEdge = new Sprite(this.atlas.softGlow);
    const leftEdge = new Sprite(this.atlas.softGlow);
    const rightEdge = new Sprite(this.atlas.softGlow);
    this.flashEdges = [topEdge, bottomEdge, leftEdge, rightEdge];
    for (const edge of this.flashEdges) {
      edge.anchor.set(0.5);
      edge.blendMode = 'add';
      this.flashContainer.addChild(edge);
    }
    this.screenLayer.addChild(this.flashContainer);
  }

  /** Helper to spawn a single pooled particle obeying current VfxBudget */
  private emitParticle(opts: {
    texture: Sprite['texture'];
    x: number;
    y: number;
    vx: number;
    vy: number;
    color: number;
    lifetime: number;
    startScaleX: number;
    startScaleY?: number;
    endScaleX: number;
    endScaleY?: number;
    startAlpha?: number;
    drag?: number;
    gravity?: number;
    rotation?: number;
    rotationSpeed?: number;
    orientToVelocity?: boolean;
    onGround?: boolean;
    priority?: 'normal' | 'epic';
  }): void {
    const cap = opts.priority === 'epic' ? MAX_PARTICLES : this.budget.maxParticles;
    if (this.particlePool.activeCount >= cap) {
      if (opts.priority !== 'epic') {
        return;
      }
    }

    const p = this.particlePool.acquire();
    if (!p) return;

    const wantGround = opts.onGround ?? false;
    if (p.onGround !== wantGround) {
      p.onGround = wantGround;
      (wantGround ? this.groundLayer : this.midLayer).addChild(p.sprite);
    }

    p.sprite.texture = opts.texture;
    p.sprite.tint = opts.color;
    p.sprite.position.set(opts.x, opts.y);
    p.sprite.scale.set(opts.startScaleX, opts.startScaleY ?? opts.startScaleX);
    p.sprite.alpha = opts.startAlpha ?? 1;
    p.sprite.rotation =
      opts.rotation ?? (opts.orientToVelocity ? Math.atan2(opts.vy, opts.vx) : 0);
    p.sprite.visible = true;

    p.x = opts.x;
    p.y = opts.y;
    p.vx = opts.vx;
    p.vy = opts.vy;
    p.drag = opts.drag ?? 3.5;
    p.gravity = opts.gravity ?? 0;
    p.age = 0;
    p.lifetime = Math.max(0.05, opts.lifetime);
    p.startScaleX = opts.startScaleX;
    p.startScaleY = opts.startScaleY ?? opts.startScaleX;
    p.endScaleX = opts.endScaleX;
    p.endScaleY = opts.endScaleY ?? opts.endScaleX;
    p.startAlpha = opts.startAlpha ?? 1;
    p.rotationSpeed = opts.rotationSpeed ?? 0;
    p.orientToVelocity = opts.orientToVelocity ?? false;
  }

  /** Spawns blazing multi-layered heroic blade crescent slash arcs + tip flares & ember showers */
  spawnSlashArc(
    x: number,
    y: number,
    angleRad: number,
    radius: number,
    arcDeg: number,
    color: number,
    width: number,
    isDouble = false,
  ): void {
    if (this.slashPool.activeCount >= this.budget.maxTrails && this.slashPool.activeCount > 0) {
      this.slashPool.releaseAt(0);
    }
    const slot = this.slashPool.acquire();
    if (!slot) return;

    const arcRad = clamp(arcDeg, 35, 360) * DEG_TO_RAD;
    const drawRadius = Math.max(30, radius);
    const drawWidth = Math.max(11, width);
    const outerAuraCol = deriveHotOuterColor(color);
    const hotMidCol = deriveHotMidColor(color);
    const halfArc = isDouble ? Math.min(arcRad * 0.48, Math.PI * 0.68) : Math.min(arcRad * 0.5, Math.PI * 0.96);

    drawCrescentIntoGraphics(
      slot.ribbon,
      drawRadius,
      arcRad,
      drawWidth,
      color,
      isDouble,
      this.budget.enableSecondaryGlow,
    );

    // Position soft volumetric outer optical halo & feathered crescent bloom sprites cleanly over the ribbon
    const bloomScale = (drawRadius * 2.2) / 140;
    slot.outerBloomA.visible = this.budget.enableSecondaryGlow;
    if (this.budget.enableSecondaryGlow) {
      slot.outerBloomA.tint = outerAuraCol;
      slot.outerBloomA.scale.set(bloomScale * 1.24);
      slot.outerBloomA.rotation = -0.05;
      slot.outerBloomA.alpha = 0.34;
    }

    slot.bloomA.tint = color;
    slot.bloomA.scale.set(bloomScale * 1.04);
    slot.bloomA.rotation = 0;
    slot.bloomA.alpha = this.budget.enableSecondaryGlow ? 0.54 : 0.36;

    // Pinpoint jewel-bevel star flare riding the razor leading tip of the slash arc!
    const leadTipAngle = halfArc * 0.87;
    const tipBaseScale = clamp(drawRadius / 165, 0.4, 0.92);
    slot.tipBaseScale = tipBaseScale;
    slot.tipFlareA.visible = true;
    slot.tipFlareA.tint = 0xfff9e2;
    slot.tipFlareA.position.set(
      Math.cos(leadTipAngle) * drawRadius,
      Math.sin(leadTipAngle) * drawRadius,
    );
    slot.tipFlareA.scale.set(tipBaseScale);
    slot.tipFlareA.rotation = randRange(0, Math.PI * 0.5);
    slot.tipFlareA.alpha = 1;

    // Secondary sparkling pinpoint star glints dancing along the blade sweep arc
    const glintAngleA = halfArc * 0.3;
    slot.arcGlintA.visible = true;
    slot.arcGlintA.tint = 0xffffff;
    slot.arcGlintA.position.set(
      Math.cos(glintAngleA) * (drawRadius * 0.985),
      Math.sin(glintAngleA) * (drawRadius * 0.985),
    );
    slot.arcGlintA.scale.set(tipBaseScale * 0.62);
    slot.arcGlintA.rotation = randRange(0, Math.PI * 0.5);
    slot.arcGlintA.alpha = 0.92;

    if (isDouble) {
      slot.outerBloomB.visible = this.budget.enableSecondaryGlow;
      if (this.budget.enableSecondaryGlow) {
        slot.outerBloomB.tint = outerAuraCol;
        slot.outerBloomB.scale.set(bloomScale * 1.24);
        slot.outerBloomB.rotation = Math.PI - 0.05;
        slot.outerBloomB.alpha = 0.34;
      }

      slot.bloomB.visible = true;
      slot.bloomB.tint = color;
      slot.bloomB.scale.set(bloomScale * 1.04);
      slot.bloomB.rotation = Math.PI;
      slot.bloomB.alpha = this.budget.enableSecondaryGlow ? 0.54 : 0.36;

      slot.tipFlareB.visible = true;
      slot.tipFlareB.tint = 0xfff9e2;
      slot.tipFlareB.position.set(
        Math.cos(Math.PI + leadTipAngle) * drawRadius,
        Math.sin(Math.PI + leadTipAngle) * drawRadius,
      );
      slot.tipFlareB.scale.set(tipBaseScale);
      slot.tipFlareB.rotation = randRange(0, Math.PI * 0.5);
      slot.tipFlareB.alpha = 1;

      slot.arcGlintB.visible = true;
      slot.arcGlintB.tint = 0xffffff;
      slot.arcGlintB.position.set(
        Math.cos(Math.PI + glintAngleA) * (drawRadius * 0.985),
        Math.sin(Math.PI + glintAngleA) * (drawRadius * 0.985),
      );
      slot.arcGlintB.scale.set(tipBaseScale * 0.62);
      slot.arcGlintB.rotation = randRange(0, Math.PI * 0.5);
      slot.arcGlintB.alpha = 0.92;
    } else {
      slot.outerBloomB.visible = false;
      slot.bloomB.visible = false;
      slot.tipFlareB.visible = false;

      // Trailing mid-wake jewel sparkle glint on single slash arcs
      if (this.budget.enableSecondaryGlow) {
        const glintAngleB = -halfArc * 0.28;
        slot.arcGlintB.visible = true;
        slot.arcGlintB.tint = hotMidCol;
        slot.arcGlintB.position.set(
          Math.cos(glintAngleB) * (drawRadius * 0.93),
          Math.sin(glintAngleB) * (drawRadius * 0.93),
        );
        slot.arcGlintB.scale.set(tipBaseScale * 0.52);
        slot.arcGlintB.rotation = randRange(0, Math.PI * 0.5);
        slot.arcGlintB.alpha = 0.82;
      } else {
        slot.arcGlintB.visible = false;
      }
    }

    slot.container.position.set(x, y);
    slot.baseAngle = angleRad;
    slot.spinSpeed = isDouble ? 13.8 : arcDeg >= 190 ? 2.6 : 1.95;
    slot.container.rotation = angleRad - slot.spinSpeed * 0.04;
    slot.startScale = 0.86;
    slot.endScale = isDouble ? 1.14 : 1.09;
    slot.container.scale.set(slot.startScale);
    slot.container.alpha = 1;
    slot.container.visible = true;
    slot.age = 0;
    slot.lifetime = isDouble ? 0.28 : 0.24;

    // Emit sparkling pinpoint star glints + gossamer embers & fine blade sparks along the swing arc
    const sparkCount = Math.max(
      4,
      Math.round((isDouble ? 14 : 10) * this.budget.particleSpawnScale),
    );
    const emitHalfArc = Math.min(arcRad * 0.5, Math.PI);
    for (let i = 0; i < sparkCount; i++) {
      const t = sparkCount > 1 ? i / (sparkCount - 1) : 0.5;
      const a =
        angleRad -
        emitHalfArc +
        t * emitHalfArc * 2 +
        randRange(-0.12, 0.12) +
        (isDouble && i % 2 === 1 ? Math.PI : 0);
      const r = drawRadius * randRange(0.78, 1.06);
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      const tangent = a + Math.PI * 0.5;
      const kindMod = i % 4;
      const isStarGlint = kindMod === 0 || kindMod === 2;
      const isEmber = kindMod === 1;
      const spd = isStarGlint ? randRange(42, 128) : randRange(105, 240);
      const tex = isStarGlint ? this.atlas.star : isEmber ? this.atlas.ember : this.atlas.spark;
      const pColor =
        kindMod === 0
          ? 0xffffff
          : kindMod === 2
            ? 0xfff5cc
            : isEmber
              ? hotMidCol
              : color;

      this.emitParticle({
        texture: tex,
        x: px,
        y: py,
        vx: Math.cos(tangent) * spd + Math.cos(a) * (isStarGlint ? 36 : 68),
        vy: Math.sin(tangent) * spd + Math.sin(a) * (isStarGlint ? 36 : 68),
        color: pColor,
        lifetime: isStarGlint ? randRange(0.22, 0.4) : randRange(0.18, 0.34),
        startScaleX: kindMod === 0 ? 0.32 : kindMod === 2 ? 0.22 : isEmber ? 0.34 : 0.44,
        startScaleY: kindMod === 0 ? 0.32 : kindMod === 2 ? 0.22 : isEmber ? 0.24 : 0.19,
        endScaleX: 0.03,
        endScaleY: 0.03,
        startAlpha: isStarGlint ? 0.96 : 0.92,
        drag: isStarGlint ? 4.8 : isEmber ? 4.2 : 5.6,
        rotation: isStarGlint ? randRange(0, Math.PI * 0.5) : undefined,
        rotationSpeed: isStarGlint ? (kindMod === 0 ? 6.2 : -5.4) : 0,
        orientToVelocity: !isStarGlint,
      });
    }
  }

  /** Crisp additive spark burst + molten embers + impact star flash */
  spawnHitSparks(x: number, y: number, color: number, count = 8): void {
    const scaled = Math.max(2, Math.round(count * this.budget.particleSpawnScale));
    const hotMid = deriveHotMidColor(color);

    // Quick white-gold impact flash star
    this.emitParticle({
      texture: this.atlas.star,
      x,
      y,
      vx: 0,
      vy: 0,
      color: 0xfff8d6,
      lifetime: 0.14,
      startScaleX: 0.56,
      endScaleX: 0.08,
      startAlpha: 1,
      rotation: randRange(0, Math.PI),
      rotationSpeed: 4.5,
    });

    for (let i = 0; i < scaled; i++) {
      const a = randRange(0, Math.PI * 2);
      const spd = randRange(105, 310);
      const isHot = i % 3 === 0;
      const isEmber = i % 3 === 1;
      this.emitParticle({
        texture: isEmber ? this.atlas.ember : this.atlas.spark,
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color: isHot ? 0xffffff : isEmber ? hotMid : color,
        lifetime: randRange(0.16, 0.32),
        startScaleX: isEmber ? randRange(0.24, 0.42) : randRange(0.3, 0.58),
        startScaleY: isEmber ? randRange(0.2, 0.32) : randRange(0.15, 0.28),
        endScaleX: 0.04,
        endScaleY: 0.04,
        startAlpha: 1,
        drag: isEmber ? 4.8 : 6.4,
        gravity: isEmber ? 110 : 0,
        orientToVelocity: true,
      });
    }
  }

  /** Jagged glowing chain-lightning arcs with crackling fork branches connecting world points */
  spawnChainLightning(points: readonly Vec2[], color = 0x60a5fa): void {
    if (points.length < 2) return;
    const bolt = this.lightningPool.acquire();
    if (!bolt) return;

    const g = bolt.gfx;
    g.clear();

    // Build jagged polyline across each hop using zero-GC scratch buffer
    LIGHTNING_PTS_SCRATCH.length = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const segs = Math.max(3, Math.min(8, Math.round(dist / 34)));
      const nx = dist > 0.01 ? -dy / dist : 0;
      const ny = dist > 0.01 ? dx / dist : 0;

      if (i === 0) LIGHTNING_PTS_SCRATCH.push(a.x, a.y);
      for (let s = 1; s < segs; s++) {
        const t = s / segs;
        const jitter = randRange(-16, 16);
        LIGHTNING_PTS_SCRATCH.push(a.x + dx * t + nx * jitter, a.y + dy * t + ny * jitter);
      }
      LIGHTNING_PTS_SCRATCH.push(b.x, b.y);
    }

    const strokeJagged = (strokeColor: number, strokeWidth: number, strokeAlpha: number) => {
      g.moveTo(LIGHTNING_PTS_SCRATCH[0], LIGHTNING_PTS_SCRATCH[1]);
      for (let i = 2; i < LIGHTNING_PTS_SCRATCH.length; i += 2) {
        g.lineTo(LIGHTNING_PTS_SCRATCH[i], LIGHTNING_PTS_SCRATCH[i + 1]);
      }
      g.stroke({
        color: strokeColor,
        width: strokeWidth,
        alpha: strokeAlpha,
        cap: 'round',
        join: 'round',
      });
    };

    strokeJagged(color, 13, 0.32);
    strokeJagged(color, 5.4, 0.92);
    strokeJagged(0xffffff, 2.2, 1.0);

    // Subtle crackling fork sub-branches off mid vertices (zero allocation)
    if (this.budget.enableSecondaryGlow && LIGHTNING_PTS_SCRATCH.length >= 8) {
      const stepIdx = Math.max(4, Math.floor(LIGHTNING_PTS_SCRATCH.length / 4) & ~1);
      for (let idx = 4; idx < LIGHTNING_PTS_SCRATCH.length - 2; idx += stepIdx) {
        const bx = LIGHTNING_PTS_SCRATCH[idx];
        const by = LIGHTNING_PTS_SCRATCH[idx + 1];
        const fa = randRange(0, TWO_PI);
        const mx = bx + Math.cos(fa) * 18;
        const my = by + Math.sin(fa) * 18;
        const ex = mx + Math.cos(fa + randRange(-0.6, 0.6)) * 18;
        const ey = my + Math.sin(fa + randRange(-0.6, 0.6)) * 18;
        g.moveTo(bx, by).lineTo(mx, my).lineTo(ex, ey).stroke({
          color,
          width: 2.6,
          alpha: 0.72,
          cap: 'round',
        });
        g.moveTo(bx, by).lineTo(mx, my).lineTo(ex, ey).stroke({
          color: 0xffffff,
          width: 1.1,
          alpha: 0.9,
          cap: 'round',
        });
      }
    }

    g.alpha = 1;
    g.visible = true;
    bolt.age = 0;
    bolt.lifetime = 0.25;

    // Electric node star flashes at each chained target
    for (let i = 0; i < points.length; i++) {
      const pt = points[i];
      this.emitParticle({
        texture: this.atlas.star,
        x: pt.x,
        y: pt.y,
        vx: 0,
        vy: 0,
        color: i === points.length - 1 ? 0xffffff : color,
        lifetime: 0.22,
        startScaleX: 0.58,
        endScaleX: 0.06,
        startAlpha: 0.98,
        rotation: randRange(0, Math.PI),
        rotationSpeed: 5,
      });
    }
  }

  /** Falling blazing meteor with comet tail, rotating runic target ring & molten ground-crack impact */
  spawnMeteor(x: number, y: number, radius: number, color = 0xff5a1f): void {
    const m = this.meteorPool.acquire();
    if (!m) {
      this.spawnExplosion(x, y, radius, color);
      return;
    }

    m.startX = x + 175;
    m.startY = y - 320;
    m.targetX = x;
    m.targetY = y;
    m.radius = Math.max(48, radius);
    m.color = color;
    m.age = 0;
    m.fallDuration = 0.32;
    m.trailTimer = 0;
    m.impacted = false;

    const fallAngle = Math.atan2(m.targetY - m.startY, m.targetX - m.startX);
    const outerCol = deriveHotOuterColor(color);
    m.container.position.set(m.startX, m.startY);
    m.container.visible = true;

    m.outerTail.tint = outerCol;
    m.outerTail.rotation = fallAngle;
    m.outerTail.scale.set(3.1, 1.85);
    m.outerTail.alpha = 0.72;

    m.tail.tint = 0xffd15c;
    m.tail.rotation = fallAngle;
    m.tail.scale.set(2.4, 1.05);
    m.tail.alpha = 0.96;

    m.core.tint = 0xfff5c0;
    m.core.scale.set(0.88);
    m.core.alpha = 1;
    m.rockGfx.rotation = fallAngle;

    const ringScale = (m.radius * 2) / 138;
    m.groundPivot.position.set(x, y);
    m.groundPivot.visible = true;

    m.targetRing.tint = color;
    m.targetRing.scale.set(ringScale * 0.92);
    m.targetRing.rotation = 0;
    m.targetRing.alpha = 0.72;

    m.innerRing.tint = 0xfde047;
    m.innerRing.scale.set(ringScale * 0.9);
    m.innerRing.alpha = 0.65;
  }

  /** Expanding icy frost ring + crystalline rune halo & star shard burst */
  spawnFrostNova(x: number, y: number, radius: number): void {
    const targetScale = (Math.max(52, radius) * 2.15) / 112;

    // Ground expanding ice shockwave + ornate runeRing (uniform circular scale so rotation never tumbles)
    this.emitParticle({
      texture: this.atlas.ringGlow,
      x,
      y,
      vx: 0,
      vy: 0,
      color: 0x38bdf8,
      lifetime: 0.42,
      startScaleX: 0.25,
      endScaleX: targetScale,
      startAlpha: 0.96,
      onGround: true,
      priority: 'epic',
    });

    if (this.budget.enableSecondaryGlow) {
      this.emitParticle({
        texture: this.atlas.runeRing,
        x,
        y,
        vx: 0,
        vy: 0,
        color: 0x7dd3fc,
        lifetime: 0.46,
        startScaleX: 0.26,
        endScaleX: targetScale * 0.82,
        startAlpha: 0.74,
        rotationSpeed: 1.8,
        onGround: true,
      });
      this.emitParticle({
        texture: this.atlas.softGlow,
        x,
        y,
        vx: 0,
        vy: 0,
        color: 0xbae6fd,
        lifetime: 0.36,
        startScaleX: 0.32,
        endScaleX: targetScale * 0.92,
        startAlpha: 0.56,
        onGround: true,
      });
    }

    const shards = Math.max(6, Math.round(14 * this.budget.particleSpawnScale));
    for (let i = 0; i < shards; i++) {
      const a = (i / shards) * Math.PI * 2 + randRange(-0.18, 0.18);
      const spd = randRange(radius * 1.4, radius * 2.6);
      this.emitParticle({
        texture: i % 2 === 0 ? this.atlas.star : this.atlas.spark,
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color: i % 3 === 0 ? 0xffffff : 0x7dd3fc,
        lifetime: randRange(0.28, 0.48),
        startScaleX: i % 2 === 0 ? 0.4 : 0.5,
        startScaleY: i % 2 === 0 ? 0.4 : 0.24,
        endScaleX: 0.04,
        endScaleY: 0.04,
        startAlpha: 0.96,
        drag: 4.2,
        rotationSpeed: i % 2 === 0 ? 5 : 0,
        orientToVelocity: i % 2 !== 0,
      });
    }
  }

  /** Fiery / arcane AOE explosion with core star flash, molten cracks, shockwave ring & radial ember eruption */
  spawnExplosion(x: number, y: number, radius: number, color: number): void {
    const scale = (Math.max(44, radius) * 2.15) / 116;
    const outerCol = deriveHotOuterColor(color);
    const hotMid = deriveHotMidColor(color);

    // Scorched molten ground-crack decal on heavy explosions (uniform circular scale with random orientation)
    if (radius >= 65) {
      const crackScale = (radius * 1.95) / 138;
      this.emitParticle({
        texture: this.atlas.impactCrack,
        x,
        y,
        vx: 0,
        vy: 0,
        color,
        lifetime: 0.62,
        startScaleX: crackScale * 0.76,
        endScaleX: crackScale * 0.98,
        startAlpha: 0.88,
        rotation: randRange(0, TWO_PI),
        onGround: true,
        priority: 'epic',
      });
    }

    // Incandescent core flash star
    this.emitParticle({
      texture: this.atlas.star,
      x,
      y,
      vx: 0,
      vy: 0,
      color: 0xfffbeb,
      lifetime: 0.2,
      startScaleX: scale * 1.15,
      endScaleX: 0.12,
      startAlpha: 1,
      rotation: randRange(0, Math.PI),
      rotationSpeed: 3.5,
      priority: 'epic',
    });

    // Bright hot center bloom
    this.emitParticle({
      texture: this.atlas.softGlow,
      x,
      y,
      vx: 0,
      vy: 0,
      color: 0xfff4c2,
      lifetime: 0.24,
      startScaleX: scale * 0.45,
      endScaleX: scale * 1.08,
      startAlpha: 0.96,
      priority: 'epic',
    });

    // Saturated molten outer fire/energy bloom
    this.emitParticle({
      texture: this.atlas.softGlow,
      x,
      y,
      vx: 0,
      vy: 0,
      color: outerCol,
      lifetime: 0.36,
      startScaleX: scale * 0.55,
      endScaleX: scale * 1.38,
      startAlpha: 0.78,
      priority: 'epic',
    });

    // Expanding shockwave ring (2.5D flattened on ground)
    this.emitParticle({
      texture: this.atlas.ringGlow,
      x,
      y,
      vx: 0,
      vy: 0,
      color: hotMid,
      lifetime: 0.34,
      startScaleX: 0.22,
      startScaleY: 0.16,
      endScaleX: scale * 1.24,
      endScaleY: scale * 0.86,
      startAlpha: 0.95,
      onGround: true,
      priority: 'epic',
    });

    const count = Math.max(7, Math.round(16 * this.budget.particleSpawnScale));
    for (let i = 0; i < count; i++) {
      const a = randRange(0, Math.PI * 2);
      const spd = randRange(radius * 1.25, radius * 3.15);
      const mod = i % 4;
      const tex = mod === 0 ? this.atlas.star : mod === 1 ? this.atlas.ember : this.atlas.spark;
      this.emitParticle({
        texture: tex,
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - (mod === 1 ? 45 : 0),
        color: mod === 0 ? 0xfff8cc : mod === 1 ? hotMid : color,
        lifetime: randRange(0.24, 0.48),
        startScaleX: mod === 1 ? randRange(0.32, 0.54) : randRange(0.36, 0.68),
        startScaleY: mod === 1 ? randRange(0.26, 0.42) : randRange(0.2, 0.34),
        endScaleX: 0.04,
        endScaleY: 0.04,
        startAlpha: 1,
        drag: mod === 1 ? 3.8 : 5.0,
        gravity: mod === 1 ? 180 : 0,
        rotationSpeed: mod === 0 ? 5 : 0,
        orientToVelocity: mod !== 0,
      });
    }
  }

  /** Emits purple+ boot footprint ground particle while hero moves */
  spawnFootprint(x: number, y: number, kind: FootprintEffectKind): void {
    if (kind === 'none' || !this.budget.enableFootprints) return;

    let color = 0xf97316;
    let tex = this.atlas.ember;
    let scaleX = 0.32;
    let scaleY = 0.22;

    switch (kind) {
      case 'flame':
        color = 0xff5a1f;
        tex = this.atlas.ember;
        scaleX = 0.34;
        scaleY = 0.22;
        break;
      case 'plasma':
        color = 0x00f5ff;
        tex = this.atlas.ringGlow;
        scaleX = 0.28;
        scaleY = 0.18;
        break;
      case 'cloud':
        color = 0x99f6e4;
        tex = this.atlas.softGlow;
        scaleX = 0.34;
        scaleY = 0.22;
        break;
      case 'ghost_fire':
        color = 0xa855f7;
        tex = this.atlas.ember;
        scaleX = 0.32;
        scaleY = 0.22;
        break;
      case 'gold':
        color = 0xfbbf24;
        tex = this.atlas.star;
        scaleX = 0.3;
        scaleY = 0.3;
        break;
    }

    this.emitParticle({
      texture: tex,
      x: x + randRange(-5, 5),
      y: y + randRange(-3, 3),
      vx: randRange(-12, 12),
      vy: randRange(-14, -4),
      color,
      lifetime: 0.55,
      startScaleX: scaleX,
      startScaleY: scaleY,
      endScaleX: scaleX * 1.45,
      endScaleY: scaleY * 1.45,
      startAlpha: 0.72,
      drag: 2.5,
      onGround: true,
    });
  }

  /** Spawns a pooled floating combat damage/status/heal number with bold gilded-gold crit typography */
  spawnDamageNumber(
    x: number,
    y: number,
    text: string,
    kind: DamageNumberKind,
    color: number,
    scale = 1,
  ): void {
    if (this.damageTextPool.activeCount >= this.budget.maxDamageNumbers && this.damageTextPool.activeCount > 0) {
      this.damageTextPool.releaseAt(0);
    }
    const item = this.damageTextPool.acquire();
    if (!item) return;

    const isMegaCrit = kind === 'mega_crit';
    const isCrit = kind === 'crit' || isMegaCrit;

    // Upgrade crit & mega-crit popups to razor-crisp dark-outlined gilded-gold impact typography (Proposal 1!)
    const effectiveColor = isMegaCrit ? 0xffe066 : kind === 'crit' ? 0xffcf40 : color;
    const fontSize = isMegaCrit
      ? 26
      : kind === 'crit'
        ? 22
        : kind === 'status'
          ? 16
          : kind === 'gold' || kind === 'heal'
            ? 17
            : 18;

    if (item.lastText !== text) {
      item.node.text = text;
      item.lastText = text;
    }
    if (item.lastColor !== effectiveColor || item.lastKind !== kind) {
      item.node.style.fill = effectiveColor;
      item.node.style.fontSize = fontSize;
      item.node.style.stroke = isMegaCrit
        ? DAMAGE_STROKE_MEGA
        : isCrit
          ? DAMAGE_STROKE_CRIT
          : DAMAGE_STROKE_NORMAL;
      item.node.style.dropShadow = isMegaCrit
        ? DAMAGE_SHADOW_MEGA
        : isCrit
          ? DAMAGE_SHADOW_CRIT
          : DAMAGE_SHADOW_NORMAL;
      item.lastColor = effectiveColor;
      item.lastKind = kind;
    }

    item.x = x + randRange(-14, 14);
    item.y = y + randRange(-10, 4);
    item.vx = randRange(-24, 24);
    item.vy = isMegaCrit
      ? randRange(-118, -94)
      : isCrit
        ? randRange(-104, -80)
        : kind === 'heal' || kind === 'gold'
          ? -56
          : randRange(-78, -54);
    item.age = 0;
    item.lifetime = isMegaCrit ? 0.96 : isCrit ? 0.84 : 0.68;
    const clampedCaller = clamp(scale, 0.78, 1.15);
    item.baseScale = clamp(
      clampedCaller * (isMegaCrit ? 1.05 : isCrit ? 1.0 : 0.94),
      0.78,
      1.15,
    );
    item.isCrit = isCrit;
    item.isMegaCrit = isMegaCrit;

    item.node.position.set(item.x, item.y);
    item.node.scale.set(item.baseScale * 0.48);
    item.node.alpha = 1;
    item.node.visible = true;

    // Subtle crisp star glint behind mega-crit numbers
    if (isMegaCrit && this.budget.enableSecondaryGlow) {
      this.emitParticle({
        texture: this.atlas.star,
        x: item.x,
        y: item.y,
        vx: 0,
        vy: -20,
        color: 0xffd15c,
        lifetime: 0.18,
        startScaleX: 0.44,
        endScaleX: 0.08,
        startAlpha: 0.72,
        rotationSpeed: 3.6,
      });
    }
  }

  /** Creates or updates a single projectile visual by ID */
  spawnProjectileVisual(
    id: string,
    x: number,
    y: number,
    angle: number,
    color: number,
    style: ProjectileVisualStyle,
    radius = 14,
  ): void {
    let node = this.activeProjectilesById.get(id);
    if (!node) {
      const acquired = this.projectilePool.acquire();
      if (!acquired) return;
      if (acquired.activeId && this.activeProjectilesById.get(acquired.activeId) === acquired) {
        this.activeProjectilesById.delete(acquired.activeId);
      }
      node = acquired;
      node.activeId = id;
      this.activeProjectilesById.set(id, node);
    }

    if (node.lastStyle !== style || node.lastColor !== color || node.lastRadius !== radius) {
      drawProjectileShape(node.shape, style, color, radius);
      const outerCol = deriveHotOuterColor(color);
      node.outerGlow.tint = outerCol;
      node.outerGlow.visible = this.budget.enableSecondaryGlow;
      node.glow.tint = color;

      if (style === 'wave') {
        const glowScale = (radius * 3.0) / 96;
        node.glow.position.set(radius * 0.14, 0);
        node.glow.scale.set(glowScale * 0.7, glowScale * 1.38);
        node.outerGlow.position.set(radius * 0.04, 0);
        node.outerGlow.scale.set(glowScale * 0.92, glowScale * 1.6);
      } else {
        const glowScale =
          style === 'fireball' ? (radius * 2.95) / 80 : (radius * 2.35) / 96;
        node.glow.position.set(0, 0);
        node.glow.scale.set(glowScale);
        node.outerGlow.position.set(style === 'fireball' ? -radius * 0.35 : 0, 0);
        node.outerGlow.scale.set(glowScale * 1.45, glowScale * (style === 'sword' ? 0.72 : 1.3));
      }
      node.glow.alpha = this.budget.enableSecondaryGlow ? 0.72 : 0.4;
      node.outerGlow.alpha = 0.42;
      node.lastStyle = style;
      node.lastColor = color;
      node.lastRadius = radius;
    }

    node.container.position.set(x, y);
    node.container.rotation = angle;
    node.container.visible = true;
    node.staleFrames = 0;
  }

  /** Synchronizes all live simulation projectiles in one zero-allocation pass */
  syncProjectiles(projectiles: readonly ProjectileVisualData[], dt = 1 / 60): void {
    this.syncedIdsScratch.clear();

    for (let i = 0; i < projectiles.length; i++) {
      const p = projectiles[i];
      if (p.alive === false) continue;
      this.syncedIdsScratch.add(p.id);
      this.spawnProjectileVisual(p.id, p.x, p.y, p.angle, p.color, p.style, p.radius ?? 14);

      const node = this.activeProjectilesById.get(p.id);
      if (node) {
        node.trailTimer += dt;
        const interval = p.style === 'fireball' ? 0.032 : p.style === 'sword' ? 0.045 : 0.055;
        if (node.trailTimer >= interval) {
          node.trailTimer = 0;
          const isFire = p.style === 'fireball';
          this.emitParticle({
            texture: isFire ? this.atlas.ember : this.atlas.spark,
            x: p.x - Math.cos(p.angle) * 9,
            y: p.y - Math.sin(p.angle) * 9,
            vx: -Math.cos(p.angle) * 42 + randRange(-22, 22),
            vy: -Math.sin(p.angle) * 42 + randRange(-22, 22),
            color: isFire ? deriveHotMidColor(p.color) : p.color,
            lifetime: isFire ? 0.22 : 0.19,
            startScaleX: isFire ? 0.34 : 0.34,
            startScaleY: isFire ? 0.26 : 0.16,
            endScaleX: 0.03,
            endScaleY: 0.03,
            startAlpha: 0.8,
            drag: 4,
            orientToVelocity: true,
          });
        }
      }
    }

    // Recycle projectiles no longer present in simulation
    for (const [id, node] of this.activeProjectilesById) {
      if (!this.syncedIdsScratch.has(id)) {
        this.activeProjectilesById.delete(id);
        this.projectilePool.release(node);
      }
    }
  }

  /** Renders orbiting glowing mini-swords (e.g. `orbit_swords` affix / Astral Saber 5pc) */
  syncOrbitSwords(swords: readonly OrbitSwordVisualData[]): void {
    const count = Math.min(swords.length, MAX_ORBIT_SWORD_NODES);
    for (let i = 0; i < count; i++) {
      const s = swords[i];
      const node = this.orbitSwordNodes[i];
      if (this.orbitSwordColors[i] !== s.color) {
        drawProjectileShape(this.orbitSwordShapes[i], 'sword', s.color, 11);
        this.orbitSwordGlows[i].tint = s.color;
        this.orbitSwordColors[i] = s.color;
      }
      node.position.set(s.x, s.y);
      node.rotation = s.angle;
      node.visible = true;
    }
    for (let i = count; i < MAX_ORBIT_SWORD_NODES; i++) {
      this.orbitSwordNodes[i].visible = false;
    }
  }

  /** Brief additive screen-edge vignette flash for Red/DarkGold epic drops */
  spawnEpicDropFlash(color: number): void {
    if (!this.budget.enableScreenFlash) return;
    this.flashDuration = 0.26;
    this.flashTimer = this.flashDuration;
    this.flashContainer.visible = true;
    for (const edge of this.flashEdges) {
      edge.tint = color;
    }
  }

  /** Launches a dedicated multi-second pooled Awakening Ultimate spectacle for any of the 6 Dark Gold Sets */
  spawnSetAwakeningVfx(
    setId: DarkGoldSetId,
    x: number,
    y: number,
    angleRad: number,
    roomW = 1360,
    roomH = 860,
  ): void {
    const meta = DARKGOLD_SET_META[setId];
    this.spawnAwakeningBurst(x, y, meta.themeColor);

    this.activeUltimate = {
      setId,
      x,
      y,
      angleRad,
      roomW: Math.max(400, roomW),
      roomH: Math.max(300, roomH),
      elapsed: 0,
      duration: Math.max(3.8, meta.awakeningDurationSec),
      waveTimer: 0,
      secondaryTimer: 0,
    };

    this.rebuildUltimateFloorSeal(setId, x, y, meta.themeColor, meta.accentColor);
    if (setId === 'dragon_sovereign') {
      this.dragonBreathGfx.visible = true;
      this.dragonBreathGlow.visible = true;
      this.dragonBreathStar.visible = true;
      this.redrawDragonSovereignCone(x, y, angleRad, 0);
    } else {
      this.dragonBreathGfx.visible = false;
      this.dragonBreathGlow.visible = false;
      this.dragonBreathStar.visible = false;
    }
  }

  /** Optional per-frame hero anchor sync so Dragon Sovereign breath cone & seals follow the player smoothly */
  updateAwakeningAnchor(x: number, y: number, angleRad: number): void {
    if (!this.activeUltimate) return;
    this.activeUltimate.x = x;
    this.activeUltimate.y = y;
    this.activeUltimate.angleRad = angleRad;
  }

  /**
   * Renders Stage 1–4 Dragon Companion breath attack VFX:
   * - Stage 1: fiery baby fireball stream with incandescent white-gold core + embers
   * - Stage 2: 48° multi-layered sweeping flame cone
   * - Stage 3: piercing crimson-gold dragon flame lance beam + muzzle shockwave
   * - Stage 4: astral prism-gold cosmic dragon beam + runic muzzle starburst nova
   */
  spawnDragonBreath(x: number, y: number, angleRad: number, stage: DragonStage): void {
    const ca = Math.cos(angleRad);
    const sa = Math.sin(angleRad);

    if (stage === 1) {
      // Adorable golden-orange baby dragon fire stream (matches Proposal 1 companion breath!)
      this.emitParticle({
        texture: this.atlas.softGlow,
        x: x + ca * 18,
        y: y + sa * 18,
        vx: ca * 265,
        vy: sa * 265,
        color: 0xff5a1f,
        lifetime: 0.34,
        startScaleX: 0.56,
        endScaleX: 0.16,
        startAlpha: 0.92,
        drag: 1.8,
      });
      this.emitParticle({
        texture: this.atlas.softGlow,
        x: x + ca * 20,
        y: y + sa * 20,
        vx: ca * 285,
        vy: sa * 285,
        color: 0xfff3b0,
        lifetime: 0.24,
        startScaleX: 0.3,
        endScaleX: 0.08,
        startAlpha: 1,
        drag: 1.8,
      });
      const sparks = Math.max(4, Math.round(8 * this.budget.particleSpawnScale));
      for (let i = 0; i < sparks; i++) {
        const a = angleRad + randRange(-0.28, 0.28);
        const spd = randRange(165, 335);
        this.emitParticle({
          texture: i % 2 === 0 ? this.atlas.ember : this.atlas.spark,
          x: x + ca * 14,
          y: y + sa * 14,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          color: i % 3 === 0 ? 0xfff8cc : i % 3 === 1 ? 0xfbbf24 : 0xff5a1f,
          lifetime: 0.3,
          startScaleX: 0.44,
          startScaleY: 0.24,
          endScaleX: 0.05,
          endScaleY: 0.05,
          startAlpha: 0.96,
          drag: 3.4,
          orientToVelocity: true,
        });
      }
      return;
    }

    const beam = this.beamPool.acquire();
    if (beam) {
      const g = beam.gfx;
      g.clear();
      g.blendMode = 'add';
      const len = stage === 2 ? 195 : stage === 3 ? 285 : 340;
      const spread = stage === 2 ? 0.34 : stage === 3 ? 0.15 : 0.17;
      // Luminous golden-starlight & astral flame palette (soft feathered additive plume, never a solid polygon!)
      const deepColor = stage === 4 ? 0xf59e0b : stage === 3 ? 0xb91c1c : 0xea3c12;
      const outerColor = stage === 4 ? 0x38bdf8 : stage === 3 ? 0xff4d1a : 0xf97316;
      const midColor = stage === 4 ? 0xfde047 : 0xfbbf24;

      const drawSoftPlume = (coneLen: number, halfSpread: number, fillCol: number, alpha: number) => {
        const halfW = Math.tan(halfSpread) * coneLen;
        const midX = coneLen * 0.58;
        const midW = halfW * 0.78;
        g.moveTo(4, -4)
          .quadraticCurveTo(midX, -midW, coneLen, -halfW * 0.36)
          .quadraticCurveTo(coneLen * 1.08, 0, coneLen, halfW * 0.36)
          .quadraticCurveTo(midX, midW, 4, 4)
          .closePath()
          .fill({ color: fillCol, alpha });
      };

      drawSoftPlume(len * 1.02, spread * 1.32, deepColor, 0.16);
      drawSoftPlume(len * 0.98, spread * 0.96, outerColor, stage === 4 ? 0.24 : 0.32);
      drawSoftPlume(len * 0.9, spread * 0.58, midColor, 0.44);
      drawSoftPlume(len * 0.76, spread * 0.24, 0xfff8dc, 0.58);

      beam.container.position.set(x, y);
      beam.container.rotation = angleRad;
      beam.container.visible = true;
      beam.originGlow.tint = midColor;
      beam.originGlow.scale.set(stage === 4 ? 0.92 : 0.7);
      beam.originGlow.alpha = 0.74;
      beam.age = 0;
      beam.lifetime = stage === 4 ? 0.42 : stage === 3 ? 0.36 : 0.32;
      beam.startAlpha = 0.92;
    }

    // Billowing luminous softGlow fire/starlight puffs along the breath stream for organic volume
    const plumeSteps = stage === 4 ? 5 : 4;
    const plumeLen = stage === 2 ? 165 : stage === 3 ? 240 : 290;
    for (let p = 0; p < plumeSteps; p++) {
      const frac = (p + 0.4) / plumeSteps;
      const dist = 24 + frac * plumeLen * 0.65;
      const jitter = randRange(-0.14, 0.14);
      const a = angleRad + jitter;
      const spd = randRange(150, 260) * (1 - frac * 0.35);
      const col =
        stage === 4
          ? p % 2 === 0
            ? 0xfde047
            : 0x38bdf8
          : p % 2 === 0
            ? 0xff6b2c
            : 0xfbbf24;
      this.emitParticle({
        texture: this.atlas.softGlow,
        x: x + Math.cos(a) * dist,
        y: y + Math.sin(a) * dist,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color: col,
        lifetime: randRange(0.24, 0.4),
        startScaleX: 0.34 + frac * 0.42,
        endScaleX: 0.12 + frac * 0.2,
        startAlpha: 0.48,
        drag: 2.8,
        priority: stage >= 3 ? 'epic' : 'normal',
      });
    }

    const sparkCount = Math.max(6, Math.round((stage * 4 + 4) * this.budget.particleSpawnScale));
    for (let i = 0; i < sparkCount; i++) {
      const a = angleRad + randRange(-0.28, 0.28);
      const spd = randRange(210, 440 + stage * 42);
      const col =
        stage === 4
          ? i % 3 === 0
            ? 0xfde047
            : i % 3 === 1
              ? 0x7dd3fc
              : 0xfff8dc
          : i % 3 === 0
            ? 0xfff8cc
            : i % 3 === 1
              ? 0xfbbf24
              : 0xff4d1a;
      const isStar = stage === 4 && i % 3 === 0;
      const tex = isStar ? this.atlas.star : i % 2 === 0 ? this.atlas.ember : this.atlas.spark;
      this.emitParticle({
        texture: tex,
        x: x + ca * 16,
        y: y + sa * 16,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color: col,
        lifetime: randRange(0.26, 0.48),
        startScaleX: isStar ? 0.46 : stage === 4 ? 0.54 : 0.46,
        startScaleY: isStar ? 0.46 : 0.24,
        endScaleX: 0.04,
        endScaleY: 0.04,
        startAlpha: 0.92,
        drag: 3.1,
        rotationSpeed: isStar ? 4.5 : 0,
        orientToVelocity: !isStar,
        priority: stage >= 3 ? 'epic' : 'normal',
      });
    }

    // Stage 3/4 bonus muzzle ring / starlight burst!
    if (stage >= 3) {
      this.emitParticle({
        texture: stage === 4 ? this.atlas.star : this.atlas.ringGlow,
        x: x + ca * 24,
        y: y + sa * 24,
        vx: 0,
        vy: 0,
        color: stage === 4 ? 0xfde047 : 0xfbbf24,
        lifetime: 0.34,
        startScaleX: stage === 4 ? 0.88 : 0.2,
        endScaleX: stage === 4 ? 0.18 : 0.95,
        startAlpha: 0.85,
        rotationSpeed: stage === 4 ? 3.5 : 0,
        priority: 'epic',
      });
    }
  }

  /** Celebratory golden treasure chest opening sparkle burst */
  spawnChestOpenBurst(x: number, y: number): void {
    this.spawnEpicDropFlash(0xfbbf24);

    this.emitParticle({
      texture: this.atlas.runeRing,
      x,
      y,
      vx: 0,
      vy: 0,
      color: 0xfbbf24,
      lifetime: 0.54,
      startScaleX: 0.24,
      endScaleX: 2.1,
      startAlpha: 0.96,
      rotationSpeed: 1.8,
      onGround: true,
      priority: 'epic',
    });

    this.emitParticle({
      texture: this.atlas.softGlow,
      x,
      y: y - 10,
      vx: 0,
      vy: 0,
      color: 0xfde047,
      lifetime: 0.44,
      startScaleX: 0.52,
      endScaleX: 2.0,
      startAlpha: 0.88,
      priority: 'epic',
    });

    const count = Math.max(10, Math.round(22 * Math.max(0.65, this.budget.particleSpawnScale)));
    for (let i = 0; i < count; i++) {
      const a = randRange(-Math.PI * 0.92, -Math.PI * 0.08);
      const spd = randRange(135, 330);
      this.emitParticle({
        texture: i % 2 === 0 ? this.atlas.star : this.atlas.ember,
        x: x + randRange(-14, 14),
        y: y - 10,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 45,
        color: i % 3 === 0 ? 0xffffff : 0xfde047,
        lifetime: randRange(0.42, 0.74),
        startScaleX: i % 2 === 0 ? 0.5 : 0.48,
        startScaleY: i % 2 === 0 ? 0.5 : 0.28,
        endScaleX: 0.05,
        endScaleY: 0.05,
        startAlpha: 1,
        drag: 2.2,
        gravity: 220,
        rotationSpeed: i % 2 === 0 ? 5 : 0,
        orientToVelocity: i % 2 !== 0,
        priority: 'epic',
      });
    }
  }

  /** Celebratory golden-prism evolution burst when Dragon Companion advances a stage */
  spawnEvolutionBurst(x: number, y: number): void {
    this.spawnEpicDropFlash(0xfbbf24);

    // Rising radiant golden pillar flash
    this.emitParticle({
      texture: this.atlas.beamGrad,
      x,
      y: y + 10,
      vx: 0,
      vy: -40,
      color: 0xfde047,
      lifetime: 0.68,
      startScaleX: 1.5,
      startScaleY: 1.9,
      endScaleX: 0.2,
      endScaleY: 2.4,
      startAlpha: 0.98,
      priority: 'epic',
    });

    // Triple expanding concentric evolution rings (uniform circular scale so runeRing never tumbles)
    const ringColors = [0xffffff, 0xfbbf24, 0x38bdf8];
    for (let i = 0; i < ringColors.length; i++) {
      this.emitParticle({
        texture: i === 1 ? this.atlas.runeRing : this.atlas.ringGlow,
        x,
        y,
        vx: 0,
        vy: 0,
        color: ringColors[i],
        lifetime: 0.44 + i * 0.14,
        startScaleX: 0.22,
        endScaleX: 1.75 + i * 0.85,
        startAlpha: 0.96,
        rotationSpeed: i === 1 ? 1.8 : 0,
        onGround: true,
        priority: 'epic',
      });
    }

    // Celebratory star fountain
    const count = Math.max(12, Math.round(24 * Math.max(0.65, this.budget.particleSpawnScale)));
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TWO_PI;
      const spd = randRange(125, 330);
      this.emitParticle({
        texture: i % 2 === 0 ? this.atlas.star : this.atlas.spark,
        x,
        y: y - 20,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 68,
        color: i % 3 === 0 ? 0x38bdf8 : i % 3 === 1 ? 0xfde047 : 0xffffff,
        lifetime: randRange(0.45, 0.78),
        startScaleX: i % 2 === 0 ? 0.54 : 0.62,
        startScaleY: i % 2 === 0 ? 0.54 : 0.28,
        endScaleX: 0.05,
        endScaleY: 0.05,
        startAlpha: 1,
        drag: 2.6,
        gravity: 160,
        rotationSpeed: i % 2 === 0 ? 5 : 0,
        orientToVelocity: i % 2 !== 0,
        priority: 'epic',
      });
    }
  }

  private rebuildUltimateFloorSeal(
    setId: DarkGoldSetId,
    x: number,
    y: number,
    theme: number,
    accent: number,
  ): void {
    this.ultimateFloorPivot.position.set(x, y);
    this.ultimateFloorPivot.visible = true;

    const g = this.ultimateFloorGfx;
    g.clear();
    g.position.set(0, 0);
    g.rotation = 0;

    this.ultimateFloorRing.position.set(0, 0);
    this.ultimateFloorRing.tint = accent;
    this.ultimateFloorRing.scale.set(2.85);
    this.ultimateFloorRing.rotation = 0;
    this.ultimateFloorRing.alpha = 0.65;

    if (setId === 'dragon_sovereign') {
      // Grand molten crimson-gold Dragon Sovereign imperial awakening seal
      g.circle(0, 0, 215).stroke({ color: 0xff4d1a, width: 4.5, alpha: 0.8 });
      g.circle(0, 0, 172).stroke({ color: 0xfbbf24, width: 2.6, alpha: 0.85 });
      g.circle(0, 0, 118).stroke({ color: 0xfde047, width: 2.0, alpha: 0.68 });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TWO_PI;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const nx = -sa;
        const ny = ca;
        g.moveTo(ca * 172 + nx * 12, sa * 172 + ny * 12)
          .lineTo(ca * 238, sa * 238)
          .lineTo(ca * 172 - nx * 12, sa * 172 - ny * 12)
          .closePath()
          .fill({ color: i % 2 === 0 ? 0xff4d1a : 0xfbbf24, alpha: 0.42 });
      }
    } else if (setId === 'astral_saber') {
      // Cyber hexagonal star-grid floor seal!
      g.circle(0, 0, 215).stroke({ color: theme, width: 3.8, alpha: 0.82 });
      g.circle(0, 0, 158).stroke({ color: accent, width: 2.4, alpha: 0.76 });
      for (let i = 0; i < 6; i++) {
        const a1 = (i / 6) * TWO_PI;
        const a2 = ((i + 2) / 6) * TWO_PI;
        g.moveTo(Math.cos(a1) * 210, Math.sin(a1) * 210)
          .lineTo(Math.cos(a2) * 210, Math.sin(a2) * 210)
          .stroke({ color: i % 2 === 0 ? theme : accent, width: 2.4, alpha: 0.68 });
      }
    } else if (setId === 'celestial_lotus') {
      // Blooming celestial jade-gold 8-petal lotus Bagua array
      g.circle(0, 0, 205).stroke({ color: theme, width: 3.4, alpha: 0.78 });
      g.circle(0, 0, 134).stroke({ color: accent, width: 2.2, alpha: 0.78 });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TWO_PI;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const nx = -sa;
        const ny = ca;
        g.moveTo(ca * 116, sa * 116)
          .lineTo(ca * 168 + nx * 18, sa * 168 + ny * 18)
          .lineTo(ca * 214, sa * 214)
          .lineTo(ca * 168 - nx * 18, sa * 168 - ny * 18)
          .closePath()
          .stroke({ color: i % 2 === 0 ? theme : accent, width: 2.2, alpha: 0.75 });
      }
    } else if (setId === 'abyss_reaper') {
      // Dark crimson-violet reaper domain circle with sweeping scythe teeth
      g.circle(0, 0, 205).stroke({ color: theme, width: 4.2, alpha: 0.78 });
      g.circle(0, 0, 165).stroke({ color: accent, width: 2.6, alpha: 0.82 });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TWO_PI;
        g.moveTo(Math.cos(a) * 165, Math.sin(a) * 165)
          .lineTo(Math.cos(a + 0.14) * 224, Math.sin(a + 0.14) * 224)
          .stroke({ color: accent, width: 2.8, alpha: 0.7 });
      }
    } else {
      // Radiant thunder / golden dragon floor ring
      g.circle(0, 0, 185).stroke({ color: theme, width: 3.8, alpha: 0.7 });
      g.circle(0, 0, 128).stroke({ color: accent, width: 2.4, alpha: 0.65 });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TWO_PI;
        g.moveTo(Math.cos(a) * 128, Math.sin(a) * 128)
          .lineTo(Math.cos(a) * 185, Math.sin(a) * 185)
          .stroke({ color: accent, width: 2.0, alpha: 0.5 });
      }
    }
  }

  private redrawDragonSovereignCone(x: number, y: number, angleRad: number, elapsed: number): void {
    const g = this.dragonBreathGfx;
    g.clear();
    const sweep = Math.sin(elapsed * 4.2) * 0.25;
    const beamAngle = angleRad + sweep;
    const pulse = 0.93 + 0.11 * Math.sin(elapsed * 28);
    const waveA = Math.sin(elapsed * 22) * 16;
    const waveB = Math.cos(elapsed * 19) * 14;
    const len = 495 * pulse;

    const drawRoaringCone = (
      coneLen: number,
      halfSpread: number,
      col: number,
      alpha: number,
      rippleAmp: number,
    ) => {
      const hw = Math.tan(halfSpread) * coneLen;
      const midLen = coneLen * 0.56;
      const midW = hw * 0.72;
      g.moveTo(8, -12)
        .quadraticCurveTo(midLen, -midW + waveA * rippleAmp, coneLen, -hw * 0.58 - waveB * rippleAmp)
        .quadraticCurveTo(coneLen * 1.09, waveA * rippleAmp * 0.35, coneLen, hw * 0.58 + waveB * rippleAmp)
        .quadraticCurveTo(midLen, midW - waveA * rippleAmp, 8, 12)
        .closePath()
        .fill({ color: col, alpha });
    };

    // 5-layer volumetric crimson -> volcanic orange -> molten gold -> incandescent dragon fire breath!
    drawRoaringCone(len * 1.04, 0.38, 0x991b1b, 0.22, 1.0);
    drawRoaringCone(len, 0.3, 0xdc2626, 0.32, 0.8);
    drawRoaringCone(len * 0.96, 0.21, 0xff5a1f, 0.48, 0.55);
    drawRoaringCone(len * 0.9, 0.12, 0xfbbf24, 0.64, 0.3);
    drawRoaringCone(len * 0.82, 0.05, 0xfff8dc, 0.76, 0.12);

    g.position.set(x, y - 20);
    g.rotation = beamAngle;

    const mx = x + Math.cos(beamAngle) * 28;
    const my = y - 20 + Math.sin(beamAngle) * 28;
    this.dragonBreathGlow.position.set(mx, my);
    this.dragonBreathGlow.tint = 0xff5a1f;
    this.dragonBreathGlow.scale.set(1.5 * pulse);
    this.dragonBreathGlow.alpha = 0.9;

    this.dragonBreathStar.position.set(mx, my);
    this.dragonBreathStar.tint = 0xfff3b0;
    this.dragonBreathStar.rotation = elapsed * 7.5;
    this.dragonBreathStar.scale.set(1.05 * pulse);
    this.dragonBreathStar.alpha = 0.95;
  }

  private spawnSkySwordStrike(
    tx: number,
    ty: number,
    color: number,
    accent: number,
    isLotus: boolean,
  ): void {
    const s = this.skySwordPool.acquire();
    if (!s) return;

    s.startX = tx + randRange(isLotus ? 75 : 42, isLotus ? 140 : 88);
    s.startY = ty - randRange(290, 370);
    s.targetX = tx;
    s.targetY = ty;
    s.color = color;
    s.accent = accent;
    s.age = 0;
    s.fallDuration = isLotus ? 0.18 : 0.21;
    s.holdDuration = isLotus ? 0.18 : 0.34;
    s.impacted = false;
    s.isLotus = isLotus;

    const g = s.gfx;
    g.clear();
    const len = isLotus ? 62 : 92;
    const halfW = isLotus ? 6.5 : 10.5;
    const outerCol = deriveHotOuterColor(color);

    // Outer luminous energy envelope
    g.moveTo(len * 0.58, 0)
      .lineTo(len * 0.2, -halfW * 1.45)
      .lineTo(-len * 0.56, -halfW * 0.78)
      .lineTo(-len * 0.56, halfW * 0.78)
      .lineTo(len * 0.2, halfW * 1.45)
      .closePath()
      .fill({ color: outerCol, alpha: 0.35 });

    // Giant glowing falling blade pointing along +X
    g.moveTo(len * 0.52, 0)
      .lineTo(len * 0.18, -halfW)
      .lineTo(-len * 0.5, -halfW * 0.55)
      .lineTo(-len * 0.5, halfW * 0.55)
      .lineTo(len * 0.18, halfW)
      .closePath()
      .fill({ color, alpha: 0.92 });

    // Razor incandescent white spine
    g.moveTo(len * 0.48, 0)
      .lineTo(len * 0.16, -halfW * 0.38)
      .lineTo(-len * 0.44, -halfW * 0.2)
      .lineTo(-len * 0.44, halfW * 0.2)
      .lineTo(len * 0.16, halfW * 0.38)
      .closePath()
      .fill({ color: 0xffffff, alpha: 0.99 });

    // Ornate hilt guard (imperial lotus gold / cyber magenta emitter)
    g.poly([
      -len * 0.5,
      -halfW * 1.35,
      -len * 0.4,
      -halfW * 0.7,
      -len * 0.4,
      halfW * 0.7,
      -len * 0.5,
      halfW * 1.35,
      -len * 0.62,
      halfW * 0.8,
      -len * 0.62,
      -halfW * 0.8,
    ]).fill({ color: accent, alpha: 0.98 });

    const fallAngle = Math.atan2(ty - s.startY, tx - s.startX);
    s.container.position.set(s.startX, s.startY);
    s.container.rotation = fallAngle;
    s.container.alpha = 1;
    s.container.visible = true;

    s.glow.tint = color;
    s.glow.scale.set(isLotus ? 0.72 : 1.08, isLotus ? 0.32 : 0.44);
    s.glow.alpha = 0.82;
  }

  private spawnCrisscrossLaser(x1: number, y1: number, x2: number, y2: number, color: number): void {
    const beam = this.beamPool.acquire();
    if (!beam) return;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.max(40, Math.hypot(dx, dy));
    const angle = Math.atan2(dy, dx);
    const outerCol = deriveHotOuterColor(color);
    const g = beam.gfx;
    g.clear();
    g.roundRect(0, -14, len, 28, 14).fill({ color: outerCol, alpha: 0.24 });
    g.roundRect(0, -6, len, 12, 6).fill({ color, alpha: 0.88 });
    g.roundRect(0, -2.2, len, 4.4, 2.2).fill({ color: 0xffffff, alpha: 1.0 });

    beam.container.position.set(x1, y1);
    beam.container.rotation = angle;
    beam.container.visible = true;
    beam.originGlow.tint = color;
    beam.originGlow.scale.set(0.68);
    beam.originGlow.alpha = 0.88;
    beam.age = 0;
    beam.lifetime = 0.3;
    beam.startAlpha = 1;

    // Crisp neon star flares at laser endpoints
    this.emitParticle({
      texture: this.atlas.star,
      x: x1,
      y: y1,
      vx: 0,
      vy: 0,
      color: 0xffffff,
      lifetime: 0.2,
      startScaleX: 0.48,
      endScaleX: 0.06,
      startAlpha: 0.95,
      rotationSpeed: 5,
      priority: 'epic',
    });
    this.emitParticle({
      texture: this.atlas.star,
      x: x2,
      y: y2,
      vx: 0,
      vy: 0,
      color,
      lifetime: 0.22,
      startScaleX: 0.56,
      endScaleX: 0.08,
      startAlpha: 0.95,
      rotationSpeed: -5,
      priority: 'epic',
    });
  }

  private updateActiveUltimate(step: number): void {
    const u = this.activeUltimate;
    if (!u) return;

    u.elapsed += step;
    if (u.elapsed >= u.duration) {
      this.activeUltimate = null;
      this.ultimateFloorPivot.visible = false;
      this.dragonBreathGfx.visible = false;
      this.dragonBreathGlow.visible = false;
      this.dragonBreathStar.visible = false;
      return;
    }

    const fadeOut = u.duration - u.elapsed < 0.55 ? (u.duration - u.elapsed) / 0.55 : 1;
    const spreadX = Math.min(340, u.roomW * 0.28);
    const spreadY = Math.min(220, u.roomH * 0.28);

    // Animate persistent floor seal & counter-rotating runic ring flat inside isometric pivot
    this.ultimateFloorPivot.position.set(u.x, u.y);
    this.ultimateFloorGfx.rotation +=
      step * (u.setId === 'astral_saber' ? 0.58 : u.setId === 'celestial_lotus' ? -0.78 : 0.38);
    this.ultimateFloorGfx.alpha = fadeOut * (0.58 + 0.22 * Math.sin(u.elapsed * 6));

    this.ultimateFloorRing.rotation -= step * 0.42;
    this.ultimateFloorRing.alpha = fadeOut * (0.48 + 0.18 * Math.cos(u.elapsed * 5));

    u.waveTimer -= step;
    u.secondaryTimer -= step;

    switch (u.setId) {
      case 'dragon_sovereign': {
        this.redrawDragonSovereignCone(u.x, u.y, u.angleRad, u.elapsed);
        this.dragonBreathGfx.alpha = fadeOut;
        this.dragonBreathGlow.alpha = fadeOut * 0.9;
        this.dragonBreathStar.alpha = fadeOut * 0.95;

        const beamAngle = u.angleRad + Math.sin(u.elapsed * 4.2) * 0.25;
        // Roaring ember + flame waves streaming down the dragon breath cone
        if (u.waveTimer <= 0) {
          u.waveTimer = 0.055;
          const sparks = Math.max(3, Math.round(5 * this.budget.particleSpawnScale));
          for (let i = 0; i < sparks; i++) {
            const a = beamAngle + randRange(-0.26, 0.26);
            const spd = randRange(390, 720);
            const mod = i % 3;
            this.emitParticle({
              texture:
                mod === 0 ? this.atlas.softGlow : mod === 1 ? this.atlas.ember : this.atlas.spark,
              x: u.x + Math.cos(beamAngle) * 28,
              y: u.y - 20 + Math.sin(beamAngle) * 28,
              vx: Math.cos(a) * spd,
              vy: Math.sin(a) * spd,
              color: mod === 0 ? 0xff4d1a : mod === 1 ? 0xfbbf24 : 0xfff5cc,
              lifetime: randRange(0.28, 0.54),
              startScaleX: mod === 0 ? 0.6 : mod === 1 ? 0.56 : 0.76,
              startScaleY: mod === 0 ? 0.6 : mod === 1 ? 0.38 : 0.3,
              endScaleX: 0.08,
              endScaleY: 0.08,
              startAlpha: 0.95 * fadeOut,
              drag: 1.5,
              orientToVelocity: mod !== 0,
              priority: 'epic',
            });
          }
        }

        // Ground lava blasts erupting along the scorching breath path!
        if (u.secondaryTimer <= 0) {
          u.secondaryTimer = 0.26;
          const dist = randRange(130, 420);
          const scatter = randRange(-0.18, 0.18);
          const bx = clamp(u.x + Math.cos(beamAngle + scatter) * dist, 75, u.roomW - 75);
          const by = clamp(u.y + Math.sin(beamAngle + scatter) * dist, 75, u.roomH - 75);
          this.emitParticle({
            texture: this.atlas.impactCrack,
            x: bx,
            y: by,
            vx: 0,
            vy: 0,
            color: 0xff5a1f,
            lifetime: 0.62,
            startScaleX: 0.68,
            endScaleX: 0.98,
            startAlpha: 0.9 * fadeOut,
            rotation: randRange(0, TWO_PI),
            onGround: true,
            priority: 'epic',
          });
          this.emitParticle({
            texture: this.atlas.ringGlow,
            x: bx,
            y: by,
            vx: 0,
            vy: 0,
            color: 0xfbbf24,
            lifetime: 0.38,
            startScaleX: 0.22,
            startScaleY: 0.16,
            endScaleX: 1.38,
            endScaleY: 0.92,
            startAlpha: 0.92 * fadeOut,
            onGround: true,
            priority: 'epic',
          });
          for (let e = 0; e < 3; e++) {
            this.emitParticle({
              texture: this.atlas.ember,
              x: bx + randRange(-14, 14),
              y: by,
              vx: randRange(-65, 65),
              vy: randRange(-190, -95),
              color: e === 0 ? 0xfff5cc : 0xff6b2c,
              lifetime: 0.42,
              startScaleX: 0.42,
              startScaleY: 0.3,
              endScaleX: 0.05,
              endScaleY: 0.05,
              startAlpha: 0.95 * fadeOut,
              gravity: 240,
              orientToVelocity: true,
              priority: 'epic',
            });
          }
        }
        break;
      }

      case 'astral_saber': {
        if (u.waveTimer <= 0) {
          u.waveTimer = 0.15;
          const tx = clamp(u.x + randRange(-spreadX, spreadX), 80, u.roomW - 80);
          const ty = clamp(u.y + randRange(-spreadY, spreadY), 80, u.roomH - 80);
          const isCyan = Math.random() > 0.42;
          this.spawnSkySwordStrike(
            tx,
            ty,
            isCyan ? 0x00f5ff : 0xc026d3,
            isCyan ? 0xc026d3 : 0x00f5ff,
            false,
          );
        }
        if (u.secondaryTimer <= 0) {
          u.secondaryTimer = 0.3;
          const a = randRange(0, TWO_PI);
          const cx = clamp(u.x + randRange(-165, 165), 120, u.roomW - 120);
          const cy = clamp(u.y + randRange(-115, 115), 120, u.roomH - 120);
          const colA = Math.random() > 0.5 ? 0x00f5ff : 0xe879f9;
          this.spawnCrisscrossLaser(
            cx - Math.cos(a) * 260,
            cy - Math.sin(a) * 260,
            cx + Math.cos(a) * 260,
            cy + Math.sin(a) * 260,
            colA,
          );
          // Cross-slash paired photon beam
          const a2 = a + Math.PI * 0.5 + randRange(-0.22, 0.22);
          this.spawnCrisscrossLaser(
            cx - Math.cos(a2) * 210,
            cy - Math.sin(a2) * 210,
            cx + Math.cos(a2) * 210,
            cy + Math.sin(a2) * 210,
            colA === 0x00f5ff ? 0xe879f9 : 0x00f5ff,
          );
        }
        break;
      }

      case 'celestial_lotus': {
        if (u.waveTimer <= 0) {
          u.waveTimer = 0.1;
          const tx = clamp(u.x + randRange(-spreadX, spreadX), 80, u.roomW - 80);
          const ty = clamp(u.y + randRange(-spreadY, spreadY), 80, u.roomH - 80);
          this.spawnSkySwordStrike(
            tx,
            ty,
            Math.random() > 0.3 ? 0x2dd4bf : 0xfde047,
            0xfde047,
            true,
          );
        }
        if (u.secondaryTimer <= 0) {
          u.secondaryTimer = 0.42;
          // Blooming celestial jade-gold lotus shockwave around hero
          this.emitParticle({
            texture: this.atlas.runeRing,
            x: u.x,
            y: u.y,
            vx: 0,
            vy: 0,
            color: 0x2dd4bf,
            lifetime: 0.55,
            startScaleX: 0.42,
            endScaleX: 2.35,
            startAlpha: 0.85 * fadeOut,
            rotationSpeed: -1.6,
            onGround: true,
            priority: 'epic',
          });
        }
        break;
      }

      case 'asgard_thunder': {
        if (u.waveTimer <= 0) {
          u.waveTimer = 0.16;
          const tx = clamp(u.x + randRange(-spreadX, spreadX), 80, u.roomW - 80);
          const ty = clamp(u.y + randRange(-spreadY, spreadY), 80, u.roomH - 80);
          const boltCol = Math.random() > 0.45 ? 0x818cf8 : 0xfacc15;
          this.spawnChainLightning(
            [
              { x: tx + randRange(-26, 26), y: ty - 350 },
              { x: tx + randRange(-16, 16), y: ty - 170 },
              { x: tx, y: ty },
            ],
            boltCol,
          );
          this.emitParticle({
            texture: this.atlas.impactCrack,
            x: tx,
            y: ty,
            vx: 0,
            vy: 0,
            color: boltCol,
            lifetime: 0.48,
            startScaleX: 0.6,
            endScaleX: 0.88,
            startAlpha: 0.88,
            rotation: randRange(0, TWO_PI),
            onGround: true,
            priority: 'epic',
          });
          this.emitParticle({
            texture: this.atlas.ringGlow,
            x: tx,
            y: ty,
            vx: 0,
            vy: 0,
            color: 0xfacc15,
            lifetime: 0.36,
            startScaleX: 0.22,
            startScaleY: 0.16,
            endScaleX: 1.55,
            endScaleY: 1.05,
            startAlpha: 0.95,
            onGround: true,
            priority: 'epic',
          });
          this.emitParticle({
            texture: this.atlas.beamGrad,
            x: tx,
            y: ty + 8,
            vx: 0,
            vy: 0,
            color: 0xe0e7ff,
            lifetime: 0.18,
            startScaleX: 0.95,
            startScaleY: 1.55,
            endScaleX: 0.1,
            endScaleY: 1.6,
            startAlpha: 0.94,
            priority: 'epic',
          });
        }
        break;
      }

      case 'abyss_reaper': {
        if (u.waveTimer <= 0) {
          u.waveTimer = 0.17;
          const tx = clamp(u.x + randRange(-spreadX, spreadX), 90, u.roomW - 90);
          const ty = clamp(u.y + randRange(-spreadY, spreadY), 90, u.roomH - 90);
          const slashAngle = randRange(0, TWO_PI);
          this.spawnSlashArc(
            tx,
            ty,
            slashAngle,
            randRange(100, 145),
            175,
            Math.random() > 0.45 ? 0xf43f5e : 0xa855f7,
            26,
            false,
          );
          this.spawnCrisscrossLaser(
            tx - Math.cos(slashAngle) * 120,
            ty - Math.sin(slashAngle) * 120,
            tx + Math.cos(slashAngle) * 120,
            ty + Math.sin(slashAngle) * 120,
            0x9333ea,
          );
          this.emitParticle({
            texture: this.atlas.ember,
            x: tx + randRange(-18, 18),
            y: ty + 10,
            vx: randRange(-25, 25),
            vy: randRange(-115, -55),
            color: 0xf43f5e,
            lifetime: 0.52,
            startScaleX: 0.46,
            startScaleY: 0.34,
            endScaleX: 0.06,
            endScaleY: 0.06,
            startAlpha: 0.9,
            orientToVelocity: true,
            priority: 'epic',
          });
        }
        break;
      }

      case 'greed_dragon': {
        if (u.waveTimer <= 0) {
          u.waveTimer = 0.13;
          const tx = clamp(u.x + randRange(-spreadX, spreadX), 80, u.roomW - 80);
          const ty = clamp(u.y + randRange(-spreadY, spreadY), 80, u.roomH - 80);
          const isGold = Math.random() > 0.32;
          this.emitParticle({
            texture: this.atlas.runeRing,
            x: tx,
            y: ty,
            vx: 0,
            vy: 0,
            color: isGold ? 0xfbbf24 : 0x34d399,
            lifetime: 0.45,
            startScaleX: 0.2,
            endScaleX: 1.28,
            startAlpha: 0.9,
            rotationSpeed: 1.8,
            onGround: true,
            priority: 'epic',
          });
          if (Math.random() > 0.45) {
            this.emitParticle({
              texture: this.atlas.beamGrad,
              x: tx,
              y: ty + 8,
              vx: 0,
              vy: 0,
              color: isGold ? 0xfde047 : 0x34d399,
              lifetime: 0.28,
              startScaleX: 0.62,
              startScaleY: 1.15,
              endScaleX: 0.08,
              endScaleY: 1.3,
              startAlpha: 0.82,
              priority: 'epic',
            });
          }
          const coins = Math.max(3, Math.round(5 * this.budget.particleSpawnScale));
          for (let i = 0; i < coins; i++) {
            this.emitParticle({
              texture: i % 2 === 0 ? this.atlas.star : this.atlas.ember,
              x: tx + randRange(-26, 26),
              y: ty - randRange(165, 260),
              vx: randRange(-40, 40),
              vy: randRange(370, 540),
              color: i % 3 === 0 ? 0x34d399 : 0xfde047,
              lifetime: 0.5,
              startScaleX: 0.46,
              endScaleX: 0.14,
              startAlpha: 1,
              rotationSpeed: 6,
              priority: 'epic',
            });
          }
        }
        break;
      }
    }
  }

  /** Massive high-dopamine Awakening ultimate activation burst */
  spawnAwakeningBurst(x: number, y: number, color: number): void {
    this.spawnEpicDropFlash(color);

    // Double expanding energy shockwaves + ornate runeRing burst (uniform scale so rotation never tumbles)
    this.emitParticle({
      texture: this.atlas.ringGlow,
      x,
      y,
      vx: 0,
      vy: 0,
      color: 0xffffff,
      lifetime: 0.45,
      startScaleX: 0.25,
      endScaleX: 3.1,
      startAlpha: 1.0,
      onGround: true,
      priority: 'epic',
    });
    this.emitParticle({
      texture: this.atlas.runeRing,
      x,
      y,
      vx: 0,
      vy: 0,
      color,
      lifetime: 0.62,
      startScaleX: 0.32,
      endScaleX: 3.9,
      startAlpha: 0.96,
      rotationSpeed: 2.0,
      onGround: true,
      priority: 'epic',
    });

    // Sky-piercing awakening flash column
    this.emitParticle({
      texture: this.atlas.beamGrad,
      x,
      y: y + 14,
      vx: 0,
      vy: 0,
      color,
      lifetime: 0.46,
      startScaleX: 1.65,
      startScaleY: 2.1,
      endScaleX: 0.18,
      endScaleY: 2.4,
      startAlpha: 0.92,
      priority: 'epic',
    });

    // Blazing core star + halo
    this.emitParticle({
      texture: this.atlas.star,
      x,
      y,
      vx: 0,
      vy: 0,
      color: 0xffffff,
      lifetime: 0.44,
      startScaleX: 2.4,
      endScaleX: 0.3,
      startAlpha: 1.0,
      rotationSpeed: 3.2,
      priority: 'epic',
    });
    this.emitParticle({
      texture: this.atlas.softGlow,
      x,
      y,
      vx: 0,
      vy: 0,
      color,
      lifetime: 0.54,
      startScaleX: 0.85,
      endScaleX: 3.3,
      startAlpha: 0.86,
      priority: 'epic',
    });

    // Radial plasma/ember/star nova
    const count = Math.max(14, Math.round(28 * Math.max(0.65, this.budget.particleSpawnScale)));
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + randRange(-0.1, 0.1);
      const spd = randRange(190, 450);
      const mod = i % 3;
      const isStar = mod === 0;
      this.emitParticle({
        texture: isStar ? this.atlas.star : mod === 1 ? this.atlas.ember : this.atlas.spark,
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color: i % 4 === 0 ? 0xffffff : color,
        lifetime: randRange(0.34, 0.64),
        startScaleX: isStar ? 0.58 : 0.74,
        startScaleY: isStar ? 0.58 : 0.34,
        endScaleX: 0.04,
        endScaleY: 0.04,
        startAlpha: 1,
        drag: 3.3,
        rotationSpeed: isStar ? 4 : 0,
        orientToVelocity: !isStar,
        priority: 'epic',
      });
    }
  }

  /** Single-pass zero-GC frame update for all pooled VFX */
  update(dt: number, budget: VfxBudget, screenW: number, screenH: number): void {
    this.budget = budget;
    const step = clamp(dt, 0, 0.05);

    // 1. Update particles
    this.particlePool.updateActive((p) => {
      p.age += step;
      if (p.age >= p.lifetime) return false;
      const t = p.age / p.lifetime;

      if (p.drag > 0) {
        const dampFactor = Math.exp(-p.drag * step);
        p.vx *= dampFactor;
        p.vy *= dampFactor;
      }
      p.vy += p.gravity * step;
      p.x += p.vx * step;
      p.y += p.vy * step;

      p.sprite.position.set(p.x, p.y);
      p.sprite.scale.set(
        p.startScaleX + (p.endScaleX - p.startScaleX) * t,
        p.startScaleY + (p.endScaleY - p.startScaleY) * t,
      );
      p.sprite.alpha = p.startAlpha * (1 - t * t);

      if (p.orientToVelocity && (p.vx !== 0 || p.vy !== 0)) {
        p.sprite.rotation = Math.atan2(p.vy, p.vx);
      } else if (p.rotationSpeed !== 0) {
        p.sprite.rotation += p.rotationSpeed * step;
      }
      return true;
    });

    // 2. Update multi-layered W3 optical-bloom slash arcs, leading tip flares & sparkling arc glints
    this.slashPool.updateActive((s) => {
      s.age += step;
      if (s.age >= s.lifetime) return false;
      const t = s.age / s.lifetime;
      const ease = easeOutCubic(t);
      s.container.rotation = s.baseAngle + s.spinSpeed * (s.age - 0.04);
      const sc = s.startScale + (s.endScale - s.startScale) * ease;
      s.container.scale.set(sc);
      const fadeNorm = t < 0.16 ? 0 : (t - 0.16) / 0.84;
      s.container.alpha = Math.max(0, Math.pow(1 - fadeNorm, 1.45));

      const tipPulse = s.tipBaseScale * (1.24 - t * 0.88);
      s.tipFlareA.scale.set(Math.max(0.08, tipPulse));
      s.tipFlareA.rotation += step * 8.5;
      if (s.tipFlareB.visible) {
        s.tipFlareB.scale.set(Math.max(0.08, tipPulse));
        s.tipFlareB.rotation -= step * 8.5;
      }
      if (s.arcGlintA.visible) {
        const twinkleA = 0.55 + 0.45 * Math.sin(t * Math.PI * 1.6 + 0.5);
        s.arcGlintA.scale.set(Math.max(0.06, s.tipBaseScale * 0.68 * twinkleA * (1 - t * 0.5)));
        s.arcGlintA.rotation += step * 7.2;
      }
      if (s.arcGlintB.visible) {
        const twinkleB = 0.5 + 0.5 * Math.sin(t * Math.PI * 1.8 + 1.4);
        s.arcGlintB.scale.set(Math.max(0.05, s.tipBaseScale * 0.58 * twinkleB * (1 - t * 0.45)));
        s.arcGlintB.rotation -= step * 6.8;
      }
      return true;
    });

    // 3. Update chain lightning bolts
    this.lightningPool.updateActive((b) => {
      b.age += step;
      if (b.age >= b.lifetime) return false;
      const t = b.age / b.lifetime;
      // High-frequency electric flicker before vanishing
      b.gfx.alpha = (1 - t) * (t < 0.35 ? 1 : 0.6 + 0.4 * Math.sin(b.age * 95));
      return true;
    });

    // 4. Update falling meteors + fiery comet trail embers + ground warning runeRing
    this.meteorPool.updateActive((m) => {
      m.age += step;
      const t = clamp(m.age / m.fallDuration, 0, 1);
      const curX = m.startX + (m.targetX - m.startX) * t;
      const curY = m.startY + (m.targetY - m.startY) * t;
      m.container.position.set(curX, curY);
      m.rockGfx.rotation += step * 9;

      const ringBase = (m.radius * 2) / 138;
      m.targetRing.rotation += step * 2.6;
      m.targetRing.scale.set(ringBase * (0.84 + 0.16 * t));
      m.targetRing.alpha = 0.48 + 0.48 * t;

      // Shrinking anticipation ring converges smoothly on impact!
      const shrink = 1.0 - 0.78 * t;
      m.innerRing.scale.set(ringBase * shrink);
      m.innerRing.alpha = 0.52 + 0.45 * t;

      // Comet ember trail during descent (respecting VfxBudget)
      m.trailTimer += step;
      if (m.trailTimer >= 0.045 && t < 0.94) {
        m.trailTimer = 0;
        this.emitParticle({
          texture: this.atlas.ember,
          x: curX + randRange(-7, 7),
          y: curY + randRange(-7, 7),
          vx: randRange(-38, 38),
          vy: randRange(-55, 10),
          color: Math.random() > 0.4 ? 0xff6b2c : 0xfde047,
          lifetime: 0.24,
          startScaleX: 0.4,
          startScaleY: 0.28,
          endScaleX: 0.05,
          endScaleY: 0.05,
          startAlpha: 0.9,
          drag: 3.2,
          orientToVelocity: true,
        });
      }

      if (t >= 1 && !m.impacted) {
        m.impacted = true;
        this.spawnExplosion(m.targetX, m.targetY, m.radius, m.color);
        return false;
      }
      return true;
    });

    // 4b. Update pooled beams (dragon breath & Astral crisscross lasers)
    this.beamPool.updateActive((b) => {
      b.age += step;
      if (b.age >= b.lifetime) return false;
      const t = b.age / b.lifetime;
      b.container.alpha = b.startAlpha * (1 - t * t);
      b.container.scale.y = 1 - t * 0.45;
      return true;
    });

    // 4c. Update sky-falling swords (Astral Saber & Celestial Lotus ultimates)
    this.skySwordPool.updateActive((s) => {
      s.age += step;
      const total = s.fallDuration + s.holdDuration;
      if (s.age >= total) return false;
      if (s.age < s.fallDuration) {
        const t = clamp(s.age / s.fallDuration, 0, 1);
        s.container.position.set(
          s.startX + (s.targetX - s.startX) * t,
          s.startY + (s.targetY - s.startY) * t,
        );
      } else {
        s.container.position.set(s.targetX, s.targetY);
        if (!s.impacted) {
          s.impacted = true;
          // Blooming lotus shockwave or photon sword impact pillar + runeRing!
          this.emitParticle({
            texture: this.atlas.runeRing,
            x: s.targetX,
            y: s.targetY,
            vx: 0,
            vy: 0,
            color: s.color,
            lifetime: 0.42,
            startScaleX: 0.2,
            endScaleX: s.isLotus ? 1.25 : 1.55,
            startAlpha: 0.94,
            rotationSpeed: s.isLotus ? -2.2 : 2.2,
            onGround: true,
            priority: 'epic',
          });
          if (!s.isLotus) {
            this.emitParticle({
              texture: this.atlas.beamGrad,
              x: s.targetX,
              y: s.targetY + 6,
              vx: 0,
              vy: 0,
              color: s.color,
              lifetime: 0.2,
              startScaleX: 0.65,
              startScaleY: 1.25,
              endScaleX: 0.08,
              endScaleY: 1.35,
              startAlpha: 0.85,
              priority: 'epic',
            });
          } else {
            this.emitParticle({
              texture: this.atlas.ringGlow,
              x: s.targetX,
              y: s.targetY,
              vx: 0,
              vy: 0,
              color: 0xfde047,
              lifetime: 0.34,
              startScaleX: 0.16,
              startScaleY: 0.12,
              endScaleX: 1.0,
              endScaleY: 0.72,
              startAlpha: 0.9,
              onGround: true,
              priority: 'epic',
            });
          }
          this.spawnHitSparks(s.targetX, s.targetY, s.accent, s.isLotus ? 4 : 6);
        }
        const holdT = (s.age - s.fallDuration) / Math.max(0.05, s.holdDuration);
        s.container.alpha = Math.max(0, 1 - holdT);
      }
      return true;
    });

    // 4d. Step sustained Dark Gold Set Awakening Ultimate director
    this.updateActiveUltimate(step);

    // 5. Update floating damage numbers with punchy impact pop-scale easing
    this.damageTextPool.updateActive((d) => {
      d.age += step;
      if (d.age >= d.lifetime) return false;
      const t = d.age / d.lifetime;

      d.vy += (d.isMegaCrit ? 215 : d.isCrit ? 190 : 120) * step;
      d.vx *= Math.exp(-3.4 * step);
      d.x += d.vx * step;
      d.y += d.vy * step;
      d.node.position.set(d.x, d.y);

      const peakMul = d.isMegaCrit ? 1.16 : d.isCrit ? 1.12 : 1.05;
      const popScale =
        t < 0.18
          ? d.baseScale * (0.48 + (peakMul - 0.48) * easeOutBack(t / 0.18))
          : d.baseScale * (peakMul - 0.14 * ((t - 0.18) / 0.82));
      d.node.scale.set(popScale);
      d.node.alpha = t < 0.6 ? 1 : Math.max(0, 1 - (t - 0.6) / 0.4);
      return true;
    });

    // 6. Update screen-edge epic drop vignette flash
    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - step);
      const ratio = this.flashTimer / Math.max(0.01, this.flashDuration);
      const alpha = Math.sin(ratio * Math.PI) * 0.62;
      const w = Math.max(320, screenW);
      const h = Math.max(200, screenH);
      const edgeThickness = Math.max(96, Math.min(w, h) * 0.22);

      const [topEdge, bottomEdge, leftEdge, rightEdge] = this.flashEdges;
      topEdge.position.set(w * 0.5, 0);
      topEdge.width = w * 1.35;
      topEdge.height = edgeThickness * 2;
      topEdge.alpha = alpha;

      bottomEdge.position.set(w * 0.5, h);
      bottomEdge.width = w * 1.35;
      bottomEdge.height = edgeThickness * 2;
      bottomEdge.alpha = alpha;

      leftEdge.position.set(0, h * 0.5);
      leftEdge.width = edgeThickness * 2;
      leftEdge.height = h * 1.35;
      leftEdge.alpha = alpha;

      rightEdge.position.set(w, h * 0.5);
      rightEdge.width = edgeThickness * 2;
      rightEdge.height = h * 1.35;
      rightEdge.alpha = alpha;

      if (this.flashTimer <= 0) {
        this.flashContainer.visible = false;
      }
    }
  }

  getMetrics(): VfxMetrics {
    return {
      activeParticles: this.particlePool.activeCount,
      activeTrails:
        this.slashPool.activeCount +
        this.lightningPool.activeCount +
        this.meteorPool.activeCount +
        this.beamPool.activeCount +
        this.skySwordPool.activeCount,
      activeDamageNumbers: this.damageTextPool.activeCount,
    };
  }

  /** Immediately recycles all live VFX (e.g. on room transition or dungeon restart) */
  clear(): void {
    this.particlePool.releaseAll();
    this.slashPool.releaseAll();
    this.lightningPool.releaseAll();
    this.meteorPool.releaseAll();
    this.beamPool.releaseAll();
    this.skySwordPool.releaseAll();
    this.damageTextPool.releaseAll();
    this.projectilePool.releaseAll();
    this.activeProjectilesById.clear();
    this.activeUltimate = null;
    this.ultimateFloorGfx.clear();
    this.ultimateFloorPivot.visible = false;
    this.dragonBreathGfx.clear();
    this.dragonBreathGfx.visible = false;
    this.dragonBreathGlow.visible = false;
    this.dragonBreathStar.visible = false;
    for (let i = 0; i < this.orbitSwordNodes.length; i++) {
      this.orbitSwordNodes[i].visible = false;
    }
    this.flashTimer = 0;
    this.flashContainer.visible = false;
  }

  destroy(): void {
    this.clear();
    this.groundLayer.destroy({ children: true });
    this.midLayer.destroy({ children: true });
    this.topLayer.destroy({ children: true });
    this.screenLayer.destroy({ children: true });
  }
}
