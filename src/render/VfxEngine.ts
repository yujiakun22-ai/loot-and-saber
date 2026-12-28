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
  bloomA: Sprite;
  bloomB: Sprite;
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
  core: Sprite;
  tail: Sprite;
  targetRing: Sprite;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  radius: number;
  color: number;
  age: number;
  fallDuration: number;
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
  lastText: string;
  lastColor: number;
  lastKind: DamageNumberKind;
}

interface PooledProjectileNode {
  container: Container;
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
  const segments = clampedArc > Math.PI * 1.1 ? 26 : 18;

  for (let b = 0; b < bladeCount; b++) {
    const angleOffset = b === 0 ? 0 : Math.PI;
    const halfArc = isDouble ? Math.min(clampedArc * 0.48, Math.PI * 0.65) : clampedArc * 0.5;

    const layers: Array<{ outerPad: number; innerThickness: number; fill: number; alpha: number }> =
      secondaryGlow
        ? [
            { outerPad: width * 0.3, innerThickness: width * 1.65, fill: color, alpha: 0.34 },
            { outerPad: width * 0.08, innerThickness: width * 1.0, fill: color, alpha: 0.88 },
            { outerPad: 0, innerThickness: Math.max(3, width * 0.32), fill: 0xffffff, alpha: 0.98 },
          ]
        : [
            { outerPad: width * 0.08, innerThickness: width * 1.0, fill: color, alpha: 0.84 },
            { outerPad: 0, innerThickness: Math.max(3, width * 0.3), fill: 0xffffff, alpha: 0.96 },
          ];

    for (const layer of layers) {
      const outerR = radius + layer.outerPad;

      // Build path directly with moveTo/lineTo (zero-GC, immune to PixiJS v8 Polygon array reference aliasing)
      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const a = angleOffset - halfArc + t * halfArc * 2;
        const px = offsetX + Math.cos(a) * outerR;
        const py = Math.sin(a) * outerR;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }

      // Tapered inner trailing curve (thicker toward leading tip for dynamic sweep feel)
      for (let i = segments; i >= 0; i--) {
        const t = i / segments;
        const a = angleOffset - halfArc + t * halfArc * 2;
        const belly = Math.sin(t * Math.PI);
        const leadBias = 0.62 + 0.38 * t;
        const localThick = layer.innerThickness * Math.pow(belly, 0.58) * leadBias;
        const r = Math.max(8, outerR - localThick);
        g.lineTo(offsetX + Math.cos(a) * r, Math.sin(a) * r);
      }

      g.closePath().fill({ color: layer.fill, alpha: layer.alpha });
    }
  }
}

function drawProjectileShape(
  g: Graphics,
  style: ProjectileVisualStyle,
  color: number,
  radius: number,
): void {
  g.clear();
  const r = Math.max(8, radius);

  switch (style) {
    case 'wave': {
      const arcR = r * 2.05;
      // Center crescent belly directly over projectile hitbox (0, 0) so glow hugs the wave
      drawCrescentIntoGraphics(g, arcR, 1.85, Math.max(10, r * 0.72), color, false, true, -arcR * 0.78);
      break;
    }
    case 'fireball': {
      g.circle(0, 0, r * 0.95).fill({ color, alpha: 0.85 });
      g.circle(r * 0.14, 0, r * 0.55).fill({ color: 0xfff5c0, alpha: 0.96 });
      g.poly([
        -r * 1.9,
        0,
        -r * 0.3,
        -r * 0.75,
        -r * 0.1,
        0,
        -r * 0.3,
        r * 0.75,
      ]).fill({ color, alpha: 0.65 });
      break;
    }
    case 'sword': {
      const len = r * 2.2;
      // Glowing oriental flying sword blade + hilt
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
      ]).fill({ color, alpha: 0.9 });
      g.poly([
        len * 0.94,
        0,
        len * 0.58,
        -r * 0.16,
        -len * 0.45,
        -r * 0.1,
        -len * 0.45,
        r * 0.1,
        len * 0.58,
        r * 0.16,
      ]).fill({ color: 0xffffff, alpha: 0.98 });
      // Crossguard + pommel
      g.roundRect(-len * 0.66, -r * 0.58, r * 0.24, r * 1.16, 2).fill({
        color: 0xfde047,
        alpha: 0.95,
      });
      g.roundRect(-len * 1.0, -r * 0.16, r * 0.4, r * 0.32, 2).fill({
        color: 0x1e293b,
        alpha: 1,
      });
      break;
    }
    case 'arrow': {
      const len = r * 2.1;
      g.moveTo(-len * 0.9, 0)
        .lineTo(len * 0.8, 0)
        .stroke({ color, width: 4.5, alpha: 0.9, cap: 'round' });
      g.moveTo(-len * 0.7, 0)
        .lineTo(len * 0.7, 0)
        .stroke({ color: 0xffffff, width: 2, alpha: 0.98, cap: 'round' });
      g.poly([len, 0, len * 0.45, -r * 0.48, len * 0.62, 0, len * 0.45, r * 0.48]).fill({
        color: 0xffffff,
        alpha: 0.98,
      });
      break;
    }
    case 'orb': {
      g.circle(0, 0, r * 0.85).fill({ color, alpha: 0.85 });
      g.circle(0, 0, r * 0.46).fill({ color: 0xffffff, alpha: 0.98 });
      g.circle(0, 0, r * 1.15).stroke({ color, width: 2, alpha: 0.65 });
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
  private readonly ultimateFloorGfx = new Graphics();
  private readonly dragonBreathGfx = new Graphics();
  private readonly dragonBreathGlow: Sprite;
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

    // Pre-allocate pooled slash crescent ribbons
    this.slashPool = new ObjectPool<PooledSlash>(
      () => {
        const container = new Container();
        container.visible = false;

        const bloomA = new Sprite(this.atlas.slashGlow);
        bloomA.anchor.set(0.5);
        bloomA.blendMode = 'add';

        const bloomB = new Sprite(this.atlas.slashGlow);
        bloomB.anchor.set(0.5);
        bloomB.blendMode = 'add';
        bloomB.visible = false;

        const ribbon = new Graphics();
        ribbon.blendMode = 'add';

        container.addChild(bloomA, bloomB, ribbon);
        this.midLayer.addChild(container);
        return {
          container,
          ribbon,
          bloomA,
          bloomB,
          age: 0,
          lifetime: 0.2,
          baseAngle: 0,
          spinSpeed: 0,
          startScale: 0.9,
          endScale: 1.08,
        };
      },
      (s) => {
        s.container.visible = false;
        s.bloomB.visible = false;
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

    // Pre-allocate pooled meteors
    this.meteorPool = new ObjectPool<PooledMeteor>(
      () => {
        const container = new Container();
        container.visible = false;

        const tail = new Sprite(this.atlas.spark);
        tail.anchor.set(0.82, 0.5);
        tail.blendMode = 'add';

        const core = new Sprite(this.atlas.softGlow);
        core.anchor.set(0.5);
        core.blendMode = 'add';

        container.addChild(tail, core);
        this.midLayer.addChild(container);

        const targetRing = new Sprite(this.atlas.ringGlow);
        targetRing.anchor.set(0.5);
        targetRing.blendMode = 'add';
        targetRing.visible = false;
        this.groundLayer.addChild(targetRing);

        return {
          container,
          core,
          tail,
          targetRing,
          startX: 0,
          startY: 0,
          targetX: 0,
          targetY: 0,
          radius: 90,
          color: 0xff6b2c,
          age: 0,
          fallDuration: 0.34,
          impacted: false,
        };
      },
      (m) => {
        m.container.visible = false;
        m.targetRing.visible = false;
        m.age = 0;
        m.impacted = false;
      },
      {
        initialSize: 8,
        maxSize: MAX_METEORS,
        allowEvictOldest: true,
      },
    );

    // Pre-allocate pooled floating combat damage numbers
    this.damageTextPool = new ObjectPool<PooledDamageText>(
      () => {
        const node = new Text({
          text: '0',
          style: {
            fontFamily: 'system-ui, "Microsoft YaHei", "PingFang SC", sans-serif',
            fontSize: 22,
            fontWeight: '900',
            fill: 0xffffff,
            stroke: { color: 0x090b12, width: 4.5, join: 'round' },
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

    // Pre-allocate pooled projectile visuals
    this.projectilePool = new ObjectPool<PooledProjectileNode>(
      () => {
        const container = new Container();
        container.visible = false;

        const glow = new Sprite(this.atlas.softGlow);
        glow.anchor.set(0.5);
        glow.blendMode = 'add';

        const shape = new Graphics();
        shape.blendMode = 'add';

        container.addChild(glow, shape);
        this.midLayer.addChild(container);
        return {
          container,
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

    // Pre-allocate sustained ultimate floor seal & Dragon Sovereign sweeping breath cone
    this.ultimateFloorGfx.blendMode = 'add';
    this.ultimateFloorGfx.visible = false;
    this.groundLayer.addChild(this.ultimateFloorGfx);

    this.dragonBreathGfx.blendMode = 'add';
    this.dragonBreathGfx.visible = false;
    this.dragonBreathGlow = new Sprite(this.atlas.softGlow);
    this.dragonBreathGlow.anchor.set(0.5);
    this.dragonBreathGlow.blendMode = 'add';
    this.dragonBreathGlow.visible = false;
    this.midLayer.addChild(this.dragonBreathGlow, this.dragonBreathGfx);

    // Pre-allocate orbit sword visual nodes
    for (let i = 0; i < MAX_ORBIT_SWORD_NODES; i++) {
      const container = new Container();
      container.visible = false;
      const glow = new Sprite(this.atlas.softGlow);
      glow.anchor.set(0.5);
      glow.blendMode = 'add';
      glow.scale.set(0.55);
      glow.alpha = 0.65;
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

  /** Spawns lush additive lightsaber / blade crescent slash ribbons */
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
    const drawRadius = Math.max(28, radius);
    const drawWidth = Math.max(10, width);

    drawCrescentIntoGraphics(
      slot.ribbon,
      drawRadius,
      arcRad,
      drawWidth,
      color,
      isDouble,
      this.budget.enableSecondaryGlow,
    );

    // Position additive crescent bloom sprites cleanly over the ribbon
    const bloomScale = (drawRadius * 2.15) / 140;
    slot.bloomA.tint = color;
    slot.bloomA.scale.set(bloomScale);
    slot.bloomA.rotation = 0;
    slot.bloomA.alpha = this.budget.enableSecondaryGlow ? 0.56 : 0.35;

    if (isDouble) {
      slot.bloomB.visible = true;
      slot.bloomB.tint = color;
      slot.bloomB.scale.set(bloomScale);
      slot.bloomB.rotation = Math.PI;
      slot.bloomB.alpha = this.budget.enableSecondaryGlow ? 0.56 : 0.35;
    } else {
      slot.bloomB.visible = false;
    }

    slot.container.position.set(x, y);
    slot.baseAngle = angleRad;
    slot.spinSpeed = isDouble ? 13.5 : arcDeg >= 190 ? 2.4 : 1.8;
    slot.container.rotation = angleRad - slot.spinSpeed * 0.04;
    slot.startScale = 0.88;
    slot.endScale = isDouble ? 1.12 : 1.07;
    slot.container.scale.set(slot.startScale);
    slot.container.alpha = 1;
    slot.container.visible = true;
    slot.age = 0;
    slot.lifetime = isDouble ? 0.26 : 0.21;

    // Emit glowing plasma sparks tracing the blade rim
    const sparkCount = Math.max(
      2,
      Math.round((isDouble ? 10 : 6) * this.budget.particleSpawnScale),
    );
    const halfArc = Math.min(arcRad * 0.5, Math.PI);
    for (let i = 0; i < sparkCount; i++) {
      const a = angleRad + randRange(-halfArc, halfArc) + (isDouble && i % 2 === 1 ? Math.PI : 0);
      const r = drawRadius * randRange(0.75, 1.04);
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      const tangent = a + Math.PI * 0.5;
      const spd = randRange(70, 190);
      this.emitParticle({
        texture: i % 3 === 0 ? this.atlas.star : this.atlas.spark,
        x: px,
        y: py,
        vx: Math.cos(tangent) * spd + Math.cos(a) * 55,
        vy: Math.sin(tangent) * spd + Math.sin(a) * 55,
        color: i % 4 === 0 ? 0xffffff : color,
        lifetime: randRange(0.16, 0.32),
        startScaleX: i % 3 === 0 ? 0.26 : 0.42,
        startScaleY: i % 3 === 0 ? 0.26 : 0.24,
        endScaleX: 0.04,
        endScaleY: 0.04,
        startAlpha: 0.95,
        drag: 5.5,
        orientToVelocity: i % 3 !== 0,
      });
    }
  }

  /** Crisp additive spark burst + impact star flash */
  spawnHitSparks(x: number, y: number, color: number, count = 8): void {
    const scaled = Math.max(2, Math.round(count * this.budget.particleSpawnScale));

    // Quick white-hot impact flash
    this.emitParticle({
      texture: this.atlas.star,
      x,
      y,
      vx: 0,
      vy: 0,
      color: 0xffffff,
      lifetime: 0.12,
      startScaleX: 0.48,
      endScaleX: 0.08,
      startAlpha: 0.95,
      rotation: randRange(0, Math.PI),
      rotationSpeed: 4,
    });

    for (let i = 0; i < scaled; i++) {
      const a = randRange(0, Math.PI * 2);
      const spd = randRange(95, 290);
      const isHot = i % 3 === 0;
      this.emitParticle({
        texture: this.atlas.spark,
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color: isHot ? 0xffffff : color,
        lifetime: randRange(0.14, 0.28),
        startScaleX: randRange(0.28, 0.56),
        startScaleY: randRange(0.16, 0.3),
        endScaleX: 0.04,
        endScaleY: 0.04,
        startAlpha: 1,
        drag: 6.5,
        orientToVelocity: true,
      });
    }
  }

  /** Jagged glowing chain-lightning arcs connecting sequential world points */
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
      const segs = Math.max(3, Math.min(8, Math.round(dist / 36)));
      const nx = dist > 0.01 ? -dy / dist : 0;
      const ny = dist > 0.01 ? dx / dist : 0;

      if (i === 0) LIGHTNING_PTS_SCRATCH.push(a.x, a.y);
      for (let s = 1; s < segs; s++) {
        const t = s / segs;
        const jitter = randRange(-14, 14);
        LIGHTNING_PTS_SCRATCH.push(
          a.x + dx * t + nx * jitter,
          a.y + dy * t + ny * jitter,
        );
      }
      LIGHTNING_PTS_SCRATCH.push(b.x, b.y);
    }

    const strokeJagged = (strokeColor: number, strokeWidth: number, strokeAlpha: number) => {
      g.moveTo(LIGHTNING_PTS_SCRATCH[0], LIGHTNING_PTS_SCRATCH[1]);
      for (let i = 2; i < LIGHTNING_PTS_SCRATCH.length; i += 2) {
        g.lineTo(LIGHTNING_PTS_SCRATCH[i], LIGHTNING_PTS_SCRATCH[i + 1]);
      }
      g.stroke({ color: strokeColor, width: strokeWidth, alpha: strokeAlpha, cap: 'round', join: 'round' });
    };

    strokeJagged(color, 10, 0.38);
    strokeJagged(color, 4.5, 0.92);
    strokeJagged(0xffffff, 2, 1.0);

    g.alpha = 1;
    g.visible = true;
    bolt.age = 0;
    bolt.lifetime = 0.24;

    // Electric node flashes at each chained target
    for (let i = 0; i < points.length; i++) {
      const pt = points[i];
      this.emitParticle({
        texture: this.atlas.star,
        x: pt.x,
        y: pt.y,
        vx: 0,
        vy: 0,
        color,
        lifetime: 0.2,
        startScaleX: 0.52,
        endScaleX: 0.06,
        startAlpha: 0.95,
        rotation: randRange(0, Math.PI),
      });
    }
  }

  /** Falling blazing meteor with ground warning circle and explosive fiery impact */
  spawnMeteor(x: number, y: number, radius: number, color = 0xff5a1f): void {
    const m = this.meteorPool.acquire();
    if (!m) {
      this.spawnExplosion(x, y, radius, color);
      return;
    }

    m.startX = x + 155;
    m.startY = y - 295;
    m.targetX = x;
    m.targetY = y;
    m.radius = Math.max(48, radius);
    m.color = color;
    m.age = 0;
    m.fallDuration = 0.3;
    m.impacted = false;

    const fallAngle = Math.atan2(m.targetY - m.startY, m.targetX - m.startX);
    m.container.position.set(m.startX, m.startY);
    m.container.visible = true;

    m.tail.tint = color;
    m.tail.rotation = fallAngle;
    m.tail.scale.set(2.4, 1.3);
    m.tail.alpha = 0.92;

    m.core.tint = 0xfff3b0;
    m.core.scale.set(0.75);
    m.core.alpha = 1;

    m.targetRing.position.set(x, y);
    m.targetRing.tint = color;
    const ringScale = (m.radius * 2) / 110;
    m.targetRing.scale.set(ringScale * 0.65);
    m.targetRing.alpha = 0.72;
    m.targetRing.visible = true;
  }

  /** Expanding icy frost ring + crystalline star burst */
  spawnFrostNova(x: number, y: number, radius: number): void {
    const targetScale = (Math.max(52, radius) * 2.1) / 112;

    // Ground expanding ice shockwave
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
      startAlpha: 0.95,
      onGround: true,
      priority: 'epic',
    });

    // Secondary soft icy mist
    if (this.budget.enableSecondaryGlow) {
      this.emitParticle({
        texture: this.atlas.softGlow,
        x,
        y,
        vx: 0,
        vy: 0,
        color: 0xbae6fd,
        lifetime: 0.36,
        startScaleX: 0.3,
        endScaleX: targetScale * 0.9,
        startAlpha: 0.55,
        onGround: true,
      });
    }

    const shards = Math.max(6, Math.round(14 * this.budget.particleSpawnScale));
    for (let i = 0; i < shards; i++) {
      const a = (i / shards) * Math.PI * 2 + randRange(-0.18, 0.18);
      const spd = randRange(radius * 1.4, radius * 2.5);
      this.emitParticle({
        texture: i % 2 === 0 ? this.atlas.star : this.atlas.spark,
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color: i % 3 === 0 ? 0xffffff : 0x7dd3fc,
        lifetime: randRange(0.28, 0.48),
        startScaleX: i % 2 === 0 ? 0.38 : 0.48,
        startScaleY: i % 2 === 0 ? 0.38 : 0.24,
        endScaleX: 0.04,
        endScaleY: 0.04,
        startAlpha: 0.95,
        drag: 4.2,
        rotationSpeed: i % 2 === 0 ? 5 : 0,
        orientToVelocity: i % 2 !== 0,
      });
    }
  }

  /** Fiery / arcane AOE explosion with core flash, shockwave ring & radial sparks */
  spawnExplosion(x: number, y: number, radius: number, color: number): void {
    const scale = (Math.max(44, radius) * 2.15) / 116;

    // Bright hot center bloom
    this.emitParticle({
      texture: this.atlas.softGlow,
      x,
      y,
      vx: 0,
      vy: 0,
      color: 0xfff7d6,
      lifetime: 0.22,
      startScaleX: scale * 0.45,
      endScaleX: scale * 1.05,
      startAlpha: 0.95,
      priority: 'epic',
    });

    // Colored outer fire/energy bloom
    this.emitParticle({
      texture: this.atlas.softGlow,
      x,
      y,
      vx: 0,
      vy: 0,
      color,
      lifetime: 0.34,
      startScaleX: scale * 0.55,
      endScaleX: scale * 1.3,
      startAlpha: 0.72,
      priority: 'epic',
    });

    // Expanding shockwave ring
    this.emitParticle({
      texture: this.atlas.ringGlow,
      x,
      y,
      vx: 0,
      vy: 0,
      color,
      lifetime: 0.32,
      startScaleX: 0.2,
      endScaleX: scale * 1.15,
      startAlpha: 0.92,
      onGround: true,
      priority: 'epic',
    });

    const count = Math.max(6, Math.round(14 * this.budget.particleSpawnScale));
    for (let i = 0; i < count; i++) {
      const a = randRange(0, Math.PI * 2);
      const spd = randRange(radius * 1.2, radius * 3.0);
      this.emitParticle({
        texture: i % 4 === 0 ? this.atlas.star : this.atlas.spark,
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color: i % 3 === 0 ? 0xfef08a : color,
        lifetime: randRange(0.2, 0.42),
        startScaleX: randRange(0.35, 0.65),
        startScaleY: randRange(0.22, 0.38),
        endScaleX: 0.04,
        endScaleY: 0.04,
        startAlpha: 1,
        drag: 5.0,
        orientToVelocity: i % 4 !== 0,
      });
    }
  }

  /** Emits purple+ boot footprint ground particle while hero moves */
  spawnFootprint(x: number, y: number, kind: FootprintEffectKind): void {
    if (kind === 'none' || !this.budget.enableFootprints) return;

    let color = 0xf97316;
    let tex = this.atlas.softGlow;
    let scaleX = 0.28;
    let scaleY = 0.18;

    switch (kind) {
      case 'flame':
        color = 0xff5a1f;
        tex = this.atlas.softGlow;
        scaleX = 0.3;
        scaleY = 0.2;
        break;
      case 'plasma':
        color = 0x00f5ff;
        tex = this.atlas.ringGlow;
        scaleX = 0.26;
        scaleY = 0.17;
        break;
      case 'cloud':
        color = 0x99f6e4;
        tex = this.atlas.softGlow;
        scaleX = 0.34;
        scaleY = 0.22;
        break;
      case 'ghost_fire':
        color = 0xa855f7;
        tex = this.atlas.softGlow;
        scaleX = 0.28;
        scaleY = 0.2;
        break;
      case 'gold':
        color = 0xfbbf24;
        tex = this.atlas.star;
        scaleX = 0.28;
        scaleY = 0.28;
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
      startAlpha: 0.65,
      drag: 2.5,
      onGround: true,
    });
  }

  /** Spawns a pooled floating combat damage/status/heal number */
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

    const isCrit = kind === 'crit' || kind === 'mega_crit';
    const fontSize =
      kind === 'mega_crit'
        ? 30
        : kind === 'crit'
          ? 25
          : kind === 'status'
            ? 18
            : kind === 'gold' || kind === 'heal'
              ? 19
              : 20;

    if (item.lastText !== text) {
      item.node.text = text;
      item.lastText = text;
    }
    if (item.lastColor !== color || item.lastKind !== kind) {
      item.node.style.fill = color;
      item.node.style.fontSize = fontSize;
      item.node.style.stroke = {
        color: kind === 'mega_crit' ? 0x450a0a : 0x090b12,
        width: isCrit ? 5.5 : 4,
        join: 'round',
      };
      item.lastColor = color;
      item.lastKind = kind;
    }

    item.x = x + randRange(-14, 14);
    item.y = y + randRange(-8, 4);
    item.vx = randRange(-28, 28);
    item.vy = isCrit ? randRange(-115, -85) : kind === 'heal' || kind === 'gold' ? -58 : randRange(-82, -55);
    item.age = 0;
    item.lifetime = kind === 'mega_crit' ? 0.96 : isCrit ? 0.84 : 0.68;
    item.baseScale = scale * (kind === 'mega_crit' ? 1.18 : isCrit ? 1.08 : 0.96);
    item.isCrit = isCrit;

    item.node.position.set(item.x, item.y);
    item.node.scale.set(item.baseScale * 0.45);
    item.node.alpha = 1;
    item.node.visible = true;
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
      node.glow.tint = color;
      if (style === 'wave') {
        const glowScale = (radius * 2.9) / 96;
        node.glow.position.set(radius * 0.14, 0);
        node.glow.scale.set(glowScale * 0.68, glowScale * 1.32);
      } else {
        const glowScale =
          style === 'fireball' ? (radius * 2.8) / 80 : (radius * 2.2) / 96;
        node.glow.position.set(0, 0);
        node.glow.scale.set(glowScale);
      }
      node.glow.alpha = this.budget.enableSecondaryGlow ? 0.65 : 0.35;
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
        const interval = p.style === 'fireball' ? 0.035 : 0.055;
        if (node.trailTimer >= interval) {
          node.trailTimer = 0;
          this.emitParticle({
            texture: p.style === 'fireball' ? this.atlas.softGlow : this.atlas.spark,
            x: p.x - Math.cos(p.angle) * 8,
            y: p.y - Math.sin(p.angle) * 8,
            vx: -Math.cos(p.angle) * 35 + randRange(-18, 18),
            vy: -Math.sin(p.angle) * 35 + randRange(-18, 18),
            color: p.color,
            lifetime: 0.18,
            startScaleX: p.style === 'fireball' ? 0.28 : 0.3,
            startScaleY: p.style === 'fireball' ? 0.28 : 0.15,
            endScaleX: 0.03,
            endScaleY: 0.03,
            startAlpha: 0.72,
            drag: 4,
            orientToVelocity: p.style !== 'fireball',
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
    this.flashDuration = 0.25;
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
      this.redrawDragonSovereignCone(x, y, angleRad, 0);
    } else {
      this.dragonBreathGfx.visible = false;
      this.dragonBreathGlow.visible = false;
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
   * - Stage 1: fiery baby fireball burst
   * - Stage 2: 48° sweeping flame cone
   * - Stage 3: piercing crimson-gold dragon flame lance beam
   * - Stage 4: astral prism-gold cosmic dragon beam + starburst nova
   */
  spawnDragonBreath(x: number, y: number, angleRad: number, stage: DragonStage): void {
    const ca = Math.cos(angleRad);
    const sa = Math.sin(angleRad);

    if (stage === 1) {
      // Cute baby dragon fireball puff
      this.emitParticle({
        texture: this.atlas.softGlow,
        x: x + ca * 18,
        y: y + sa * 18,
        vx: ca * 260,
        vy: sa * 260,
        color: 0xff6b2c,
        lifetime: 0.32,
        startScaleX: 0.45,
        endScaleX: 0.14,
        startAlpha: 0.95,
        drag: 1.8,
      });
      const sparks = Math.max(3, Math.round(6 * this.budget.particleSpawnScale));
      for (let i = 0; i < sparks; i++) {
        const a = angleRad + randRange(-0.28, 0.28);
        const spd = randRange(160, 320);
        this.emitParticle({
          texture: this.atlas.spark,
          x: x + ca * 14,
          y: y + sa * 14,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          color: i % 2 === 0 ? 0xfef08a : 0xf97316,
          lifetime: 0.28,
          startScaleX: 0.42,
          startScaleY: 0.22,
          endScaleX: 0.04,
          endScaleY: 0.04,
          startAlpha: 0.95,
          drag: 3.5,
          orientToVelocity: true,
        });
      }
      return;
    }

    const beam = this.beamPool.acquire();
    if (beam) {
      const g = beam.gfx;
      g.clear();
      const len = stage === 2 ? 195 : stage === 3 ? 305 : 375;
      const spread = stage === 2 ? 0.42 : stage === 3 ? 0.16 : 0.22;
      const outerColor = stage === 4 ? 0x38bdf8 : stage === 3 ? 0xff3b1f : 0xf97316;
      const midColor = stage === 4 ? 0xfbbf24 : 0xf59e0b;

      const drawCone = (coneLen: number, halfSpread: number, fillCol: number, alpha: number) => {
        const halfW = Math.tan(halfSpread) * coneLen;
        g.moveTo(0, -6)
          .lineTo(coneLen, -halfW)
          .lineTo(coneLen * 1.06, 0)
          .lineTo(coneLen, halfW)
          .lineTo(0, 6)
          .closePath()
          .fill({ color: fillCol, alpha });
      };

      drawCone(len, spread * 1.22, outerColor, 0.34);
      drawCone(len * 0.96, spread * 0.78, midColor, 0.76);
      drawCone(len * 0.9, spread * 0.34, 0xffffff, 0.96);

      beam.container.position.set(x, y);
      beam.container.rotation = angleRad;
      beam.container.visible = true;
      beam.originGlow.tint = midColor;
      beam.originGlow.scale.set(stage === 4 ? 0.95 : 0.65);
      beam.originGlow.alpha = 0.9;
      beam.age = 0;
      beam.lifetime = stage === 4 ? 0.46 : stage === 3 ? 0.38 : 0.32;
      beam.startAlpha = 1;
    }

    const sparkCount = Math.max(5, Math.round((stage * 4 + 2) * this.budget.particleSpawnScale));
    for (let i = 0; i < sparkCount; i++) {
      const a = angleRad + randRange(-0.34, 0.34);
      const spd = randRange(180, 420 + stage * 45);
      const col = stage === 4 ? (i % 3 === 0 ? 0x38bdf8 : i % 3 === 1 ? 0xfde047 : 0xffffff) : i % 2 === 0 ? 0xfef08a : 0xff5a1f;
      this.emitParticle({
        texture: stage === 4 && i % 3 === 0 ? this.atlas.star : this.atlas.spark,
        x: x + ca * 16,
        y: y + sa * 16,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color: col,
        lifetime: randRange(0.24, 0.46),
        startScaleX: stage === 4 ? 0.56 : 0.46,
        startScaleY: stage === 4 && i % 3 === 0 ? 0.56 : 0.24,
        endScaleX: 0.04,
        endScaleY: 0.04,
        startAlpha: 0.96,
        drag: 3.4,
        rotationSpeed: stage === 4 && i % 3 === 0 ? 4.5 : 0,
        orientToVelocity: !(stage === 4 && i % 3 === 0),
        priority: stage >= 3 ? 'epic' : 'normal',
      });
    }

    // Stage 4 bonus astral starburst nova at beam muzzle!
    if (stage === 4) {
      this.emitParticle({
        texture: this.atlas.ringGlow,
        x: x + ca * 26,
        y: y + sa * 26,
        vx: 0,
        vy: 0,
        color: 0x38bdf8,
        lifetime: 0.36,
        startScaleX: 0.2,
        endScaleX: 1.5,
        startAlpha: 0.9,
        priority: 'epic',
      });
    }
  }

  /** Celebratory golden treasure chest opening sparkle burst */
  spawnChestOpenBurst(x: number, y: number): void {
    this.spawnEpicDropFlash(0xfbbf24);

    this.emitParticle({
      texture: this.atlas.ringGlow,
      x,
      y,
      vx: 0,
      vy: 0,
      color: 0xfbbf24,
      lifetime: 0.48,
      startScaleX: 0.2,
      endScaleX: 2.4,
      startAlpha: 0.95,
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
      lifetime: 0.42,
      startScaleX: 0.5,
      endScaleX: 1.9,
      startAlpha: 0.85,
      priority: 'epic',
    });

    const count = Math.max(10, Math.round(20 * Math.max(0.65, this.budget.particleSpawnScale)));
    for (let i = 0; i < count; i++) {
      const a = randRange(-Math.PI * 0.9, -Math.PI * 0.1);
      const spd = randRange(130, 320);
      this.emitParticle({
        texture: i % 2 === 0 ? this.atlas.star : this.atlas.spark,
        x: x + randRange(-14, 14),
        y: y - 10,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        color: i % 3 === 0 ? 0xffffff : 0xfde047,
        lifetime: randRange(0.4, 0.72),
        startScaleX: i % 2 === 0 ? 0.48 : 0.54,
        startScaleY: i % 2 === 0 ? 0.48 : 0.24,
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
      lifetime: 0.65,
      startScaleX: 1.4,
      startScaleY: 1.8,
      endScaleX: 0.2,
      endScaleY: 2.3,
      startAlpha: 0.95,
      priority: 'epic',
    });

    // Triple expanding concentric evolution rings
    const ringColors = [0xffffff, 0xfbbf24, 0x38bdf8];
    for (let i = 0; i < ringColors.length; i++) {
      this.emitParticle({
        texture: this.atlas.ringGlow,
        x,
        y,
        vx: 0,
        vy: 0,
        color: ringColors[i],
        lifetime: 0.42 + i * 0.14,
        startScaleX: 0.2,
        endScaleX: 1.8 + i * 0.9,
        startAlpha: 0.95,
        onGround: true,
        priority: 'epic',
      });
    }

    // Celebratory star fountain
    const count = Math.max(12, Math.round(24 * Math.max(0.65, this.budget.particleSpawnScale)));
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TWO_PI;
      const spd = randRange(120, 320);
      this.emitParticle({
        texture: i % 2 === 0 ? this.atlas.star : this.atlas.spark,
        x,
        y: y - 20,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 65,
        color: i % 3 === 0 ? 0x38bdf8 : i % 3 === 1 ? 0xfde047 : 0xffffff,
        lifetime: randRange(0.45, 0.78),
        startScaleX: i % 2 === 0 ? 0.52 : 0.6,
        startScaleY: i % 2 === 0 ? 0.52 : 0.28,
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
    const g = this.ultimateFloorGfx;
    g.clear();
    g.position.set(x, y);
    g.rotation = 0;
    g.visible = true;

    if (setId === 'astral_saber') {
      // Cyber hexagonal star-grid floor seal!
      g.circle(0, 0, 210).stroke({ color: theme, width: 3.5, alpha: 0.75 });
      g.circle(0, 0, 155).stroke({ color: accent, width: 2.2, alpha: 0.68 });
      for (let i = 0; i < 6; i++) {
        const a1 = (i / 6) * TWO_PI;
        const a2 = ((i + 2) / 6) * TWO_PI;
        g.moveTo(Math.cos(a1) * 205, Math.sin(a1) * 205)
          .lineTo(Math.cos(a2) * 205, Math.sin(a2) * 205)
          .stroke({ color: i % 2 === 0 ? theme : accent, width: 2.2, alpha: 0.62 });
      }
    } else if (setId === 'celestial_lotus') {
      // Blooming celestial jade-gold lotus array
      g.circle(0, 0, 195).stroke({ color: theme, width: 3.2, alpha: 0.72 });
      g.circle(0, 0, 130).stroke({ color: accent, width: 2.0, alpha: 0.72 });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TWO_PI;
        g.ellipse(Math.cos(a) * 160, Math.sin(a) * 160, 28, 12)
          .stroke({ color: i % 2 === 0 ? theme : accent, width: 2.2, alpha: 0.68 });
      }
    } else if (setId === 'abyss_reaper') {
      // Dark crimson-violet reaper domain circle
      g.circle(0, 0, 200).stroke({ color: theme, width: 4, alpha: 0.75 });
      g.circle(0, 0, 165).stroke({ color: accent, width: 2.4, alpha: 0.78 });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TWO_PI;
        g.moveTo(Math.cos(a) * 165, Math.sin(a) * 165)
          .lineTo(Math.cos(a + 0.12) * 218, Math.sin(a + 0.12) * 218)
          .stroke({ color: accent, width: 2.5, alpha: 0.65 });
      }
    } else {
      // Radiant golden/dragon/thunder floor ring
      g.circle(0, 0, 175).stroke({ color: theme, width: 3.5, alpha: 0.62 });
      g.circle(0, 0, 120).stroke({ color: accent, width: 2.0, alpha: 0.56 });
    }
  }

  private redrawDragonSovereignCone(x: number, y: number, angleRad: number, elapsed: number): void {
    const g = this.dragonBreathGfx;
    g.clear();
    const sweep = Math.sin(elapsed * 4.2) * 0.24;
    const beamAngle = angleRad + sweep;
    const pulse = 0.92 + 0.1 * Math.sin(elapsed * 26);
    const len = 460 * pulse;

    const drawCone = (coneLen: number, halfSpread: number, col: number, alpha: number) => {
      const hw = Math.tan(halfSpread) * coneLen;
      g.moveTo(10, -14)
        .lineTo(coneLen, -hw)
        .lineTo(coneLen * 1.07, 0)
        .lineTo(coneLen, hw)
        .lineTo(10, 14)
        .closePath()
        .fill({ color: col, alpha });
    };

    drawCone(len, 0.34, 0xdc2626, 0.3);
    drawCone(len * 0.96, 0.24, 0xff5a1f, 0.64);
    drawCone(len * 0.92, 0.13, 0xfbbf24, 0.85);
    drawCone(len * 0.85, 0.055, 0xffffff, 0.96);

    g.position.set(x, y - 20);
    g.rotation = beamAngle;

    this.dragonBreathGlow.position.set(x + Math.cos(beamAngle) * 26, y - 20 + Math.sin(beamAngle) * 26);
    this.dragonBreathGlow.tint = 0xff6b2c;
    this.dragonBreathGlow.scale.set(1.25 * pulse);
    this.dragonBreathGlow.alpha = 0.85;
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

    s.startX = tx + randRange(isLotus ? 75 : 40, isLotus ? 135 : 85);
    s.startY = ty - randRange(270, 350);
    s.targetX = tx;
    s.targetY = ty;
    s.color = color;
    s.accent = accent;
    s.age = 0;
    s.fallDuration = isLotus ? 0.19 : 0.22;
    s.holdDuration = isLotus ? 0.16 : 0.32;
    s.impacted = false;
    s.isLotus = isLotus;

    const g = s.gfx;
    g.clear();
    const len = isLotus ? 56 : 82;
    const halfW = isLotus ? 6 : 9.5;
    // Giant glowing falling blade pointing along +X
    g.moveTo(len * 0.5, 0)
      .lineTo(len * 0.18, -halfW)
      .lineTo(-len * 0.5, -halfW * 0.55)
      .lineTo(-len * 0.5, halfW * 0.55)
      .lineTo(len * 0.18, halfW)
      .closePath()
      .fill({ color, alpha: 0.88 });
    g.moveTo(len * 0.46, 0)
      .lineTo(len * 0.16, -halfW * 0.4)
      .lineTo(-len * 0.44, -halfW * 0.22)
      .lineTo(-len * 0.44, halfW * 0.22)
      .lineTo(len * 0.16, halfW * 0.4)
      .closePath()
      .fill({ color: 0xffffff, alpha: 0.98 });
    g.roundRect(-len * 0.56, -halfW * 1.1, 6, halfW * 2.2, 2).fill({ color: accent, alpha: 0.95 });

    const fallAngle = Math.atan2(ty - s.startY, tx - s.startX);
    s.container.position.set(s.startX, s.startY);
    s.container.rotation = fallAngle;
    s.container.alpha = 1;
    s.container.visible = true;

    s.glow.tint = color;
    s.glow.scale.set(isLotus ? 0.65 : 0.95, isLotus ? 0.3 : 0.4);
    s.glow.alpha = 0.72;
  }

  private spawnCrisscrossLaser(x1: number, y1: number, x2: number, y2: number, color: number): void {
    const beam = this.beamPool.acquire();
    if (!beam) return;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.max(40, Math.hypot(dx, dy));
    const angle = Math.atan2(dy, dx);
    const g = beam.gfx;
    g.clear();
    g.roundRect(0, -10, len, 20, 10).fill({ color, alpha: 0.3 });
    g.roundRect(0, -4.5, len, 9, 4.5).fill({ color, alpha: 0.88 });
    g.roundRect(0, -1.8, len, 3.6, 1.8).fill({ color: 0xffffff, alpha: 1.0 });

    beam.container.position.set(x1, y1);
    beam.container.rotation = angle;
    beam.container.visible = true;
    beam.originGlow.tint = color;
    beam.originGlow.scale.set(0.55);
    beam.originGlow.alpha = 0.8;
    beam.age = 0;
    beam.lifetime = 0.28;
    beam.startAlpha = 1;
  }

  private updateActiveUltimate(step: number): void {
    const u = this.activeUltimate;
    if (!u) return;

    u.elapsed += step;
    if (u.elapsed >= u.duration) {
      this.activeUltimate = null;
      this.ultimateFloorGfx.visible = false;
      this.dragonBreathGfx.visible = false;
      this.dragonBreathGlow.visible = false;
      return;
    }

    const fadeOut = u.duration - u.elapsed < 0.55 ? (u.duration - u.elapsed) / 0.55 : 1;
    const spreadX = Math.min(340, u.roomW * 0.28);
    const spreadY = Math.min(220, u.roomH * 0.28);

    // Animate persistent floor seal
    this.ultimateFloorGfx.position.set(u.x, u.y);
    this.ultimateFloorGfx.rotation += step * (u.setId === 'astral_saber' ? 0.55 : u.setId === 'celestial_lotus' ? -0.75 : 0.35);
    this.ultimateFloorGfx.alpha = fadeOut * (0.55 + 0.22 * Math.sin(u.elapsed * 6));

    u.waveTimer -= step;
    u.secondaryTimer -= step;

    switch (u.setId) {
      case 'dragon_sovereign': {
        this.redrawDragonSovereignCone(u.x, u.y, u.angleRad, u.elapsed);
        this.dragonBreathGfx.alpha = fadeOut;
        this.dragonBreathGlow.alpha = fadeOut * 0.85;
        if (u.waveTimer <= 0) {
          u.waveTimer = 0.06;
          const beamAngle = u.angleRad + Math.sin(u.elapsed * 4.2) * 0.24;
          const sparks = Math.max(2, Math.round(4 * this.budget.particleSpawnScale));
          for (let i = 0; i < sparks; i++) {
            const a = beamAngle + randRange(-0.24, 0.24);
            const spd = randRange(360, 680);
            this.emitParticle({
              texture: i % 3 === 0 ? this.atlas.softGlow : this.atlas.spark,
              x: u.x + Math.cos(beamAngle) * 26,
              y: u.y - 20 + Math.sin(beamAngle) * 26,
              vx: Math.cos(a) * spd,
              vy: Math.sin(a) * spd,
              color: i % 2 === 0 ? 0xfbbf24 : 0xff4d1a,
              lifetime: randRange(0.28, 0.52),
              startScaleX: i % 3 === 0 ? 0.55 : 0.72,
              startScaleY: i % 3 === 0 ? 0.55 : 0.3,
              endScaleX: 0.08,
              endScaleY: 0.08,
              startAlpha: 0.92 * fadeOut,
              drag: 1.5,
              orientToVelocity: i % 3 !== 0,
              priority: 'epic',
            });
          }
        }
        break;
      }

      case 'astral_saber': {
        if (u.waveTimer <= 0) {
          u.waveTimer = 0.16;
          const tx = clamp(u.x + randRange(-spreadX, spreadX), 80, u.roomW - 80);
          const ty = clamp(u.y + randRange(-spreadY, spreadY), 80, u.roomH - 80);
          const isCyan = Math.random() > 0.42;
          this.spawnSkySwordStrike(tx, ty, isCyan ? 0x00f5ff : 0xc026d3, isCyan ? 0xc026d3 : 0x00f5ff, false);
        }
        if (u.secondaryTimer <= 0) {
          u.secondaryTimer = 0.34;
          const a = randRange(0, TWO_PI);
          const cx = clamp(u.x + randRange(-160, 160), 120, u.roomW - 120);
          const cy = clamp(u.y + randRange(-110, 110), 120, u.roomH - 120);
          this.spawnCrisscrossLaser(
            cx - Math.cos(a) * 240,
            cy - Math.sin(a) * 240,
            cx + Math.cos(a) * 240,
            cy + Math.sin(a) * 240,
            Math.random() > 0.5 ? 0x00f5ff : 0xe879f9,
          );
        }
        break;
      }

      case 'celestial_lotus': {
        if (u.waveTimer <= 0) {
          u.waveTimer = 0.11;
          const tx = clamp(u.x + randRange(-spreadX, spreadX), 80, u.roomW - 80);
          const ty = clamp(u.y + randRange(-spreadY, spreadY), 80, u.roomH - 80);
          this.spawnSkySwordStrike(tx, ty, Math.random() > 0.3 ? 0x2dd4bf : 0xfde047, 0xfde047, true);
        }
        break;
      }

      case 'asgard_thunder': {
        if (u.waveTimer <= 0) {
          u.waveTimer = 0.17;
          const tx = clamp(u.x + randRange(-spreadX, spreadX), 80, u.roomW - 80);
          const ty = clamp(u.y + randRange(-spreadY, spreadY), 80, u.roomH - 80);
          this.spawnChainLightning(
            [
              { x: tx + randRange(-26, 26), y: ty - 340 },
              { x: tx + randRange(-14, 14), y: ty - 160 },
              { x: tx, y: ty },
            ],
            Math.random() > 0.45 ? 0x818cf8 : 0xfacc15,
          );
          this.emitParticle({
            texture: this.atlas.ringGlow,
            x: tx,
            y: ty,
            vx: 0,
            vy: 0,
            color: 0xfacc15,
            lifetime: 0.34,
            startScaleX: 0.22,
            endScaleX: 1.45,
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
            color: 0xc7d2fe,
            lifetime: 0.16,
            startScaleX: 0.85,
            startScaleY: 1.45,
            endScaleX: 0.1,
            endScaleY: 1.5,
            startAlpha: 0.9,
            priority: 'epic',
          });
        }
        break;
      }

      case 'abyss_reaper': {
        if (u.waveTimer <= 0) {
          u.waveTimer = 0.18;
          const tx = clamp(u.x + randRange(-spreadX, spreadX), 90, u.roomW - 90);
          const ty = clamp(u.y + randRange(-spreadY, spreadY), 90, u.roomH - 90);
          const slashAngle = randRange(0, TWO_PI);
          this.spawnSlashArc(
            tx,
            ty,
            slashAngle,
            randRange(95, 138),
            165,
            Math.random() > 0.45 ? 0xf43f5e : 0xa855f7,
            24,
            false,
          );
          this.spawnCrisscrossLaser(
            tx - Math.cos(slashAngle) * 110,
            ty - Math.sin(slashAngle) * 110,
            tx + Math.cos(slashAngle) * 110,
            ty + Math.sin(slashAngle) * 110,
            0x9333ea,
          );
        }
        break;
      }

      case 'greed_dragon': {
        if (u.waveTimer <= 0) {
          u.waveTimer = 0.13;
          const tx = clamp(u.x + randRange(-spreadX, spreadX), 80, u.roomW - 80);
          const ty = clamp(u.y + randRange(-spreadY, spreadY), 80, u.roomH - 80);
          this.emitParticle({
            texture: this.atlas.ringGlow,
            x: tx,
            y: ty,
            vx: 0,
            vy: 0,
            color: Math.random() > 0.35 ? 0xfbbf24 : 0x34d399,
            lifetime: 0.42,
            startScaleX: 0.18,
            endScaleX: 1.35,
            startAlpha: 0.88,
            onGround: true,
            priority: 'epic',
          });
          const coins = Math.max(3, Math.round(5 * this.budget.particleSpawnScale));
          for (let i = 0; i < coins; i++) {
            this.emitParticle({
              texture: this.atlas.star,
              x: tx + randRange(-26, 26),
              y: ty - randRange(160, 250),
              vx: randRange(-40, 40),
              vy: randRange(360, 520),
              color: i % 3 === 0 ? 0x34d399 : 0xfde047,
              lifetime: 0.48,
              startScaleX: 0.44,
              endScaleX: 0.16,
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

    // Double expanding energy shockwaves
    this.emitParticle({
      texture: this.atlas.ringGlow,
      x,
      y,
      vx: 0,
      vy: 0,
      color: 0xffffff,
      lifetime: 0.45,
      startScaleX: 0.25,
      endScaleX: 3.4,
      startAlpha: 1.0,
      onGround: true,
      priority: 'epic',
    });
    this.emitParticle({
      texture: this.atlas.ringGlow,
      x,
      y,
      vx: 0,
      vy: 0,
      color,
      lifetime: 0.58,
      startScaleX: 0.35,
      endScaleX: 4.5,
      startAlpha: 0.95,
      onGround: true,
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
      lifetime: 0.42,
      startScaleX: 2.2,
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
      lifetime: 0.52,
      startScaleX: 0.8,
      endScaleX: 3.2,
      startAlpha: 0.85,
      priority: 'epic',
    });

    // Radial plasma/star nova
    const count = Math.max(14, Math.round(28 * Math.max(0.65, this.budget.particleSpawnScale)));
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + randRange(-0.1, 0.1);
      const spd = randRange(180, 440);
      const isStar = i % 3 === 0;
      this.emitParticle({
        texture: isStar ? this.atlas.star : this.atlas.spark,
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color: i % 4 === 0 ? 0xffffff : color,
        lifetime: randRange(0.32, 0.62),
        startScaleX: isStar ? 0.55 : 0.72,
        startScaleY: isStar ? 0.55 : 0.34,
        endScaleX: 0.04,
        endScaleY: 0.04,
        startAlpha: 1,
        drag: 3.4,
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

    // 2. Update slash arcs
    this.slashPool.updateActive((s) => {
      s.age += step;
      if (s.age >= s.lifetime) return false;
      const t = s.age / s.lifetime;
      const ease = easeOutCubic(t);
      s.container.rotation = s.baseAngle + s.spinSpeed * (s.age - 0.04);
      const sc = s.startScale + (s.endScale - s.startScale) * ease;
      s.container.scale.set(sc);
      s.container.alpha = t < 0.2 ? 1 : Math.max(0, 1 - (t - 0.2) / 0.8);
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

    // 4. Update falling meteors
    this.meteorPool.updateActive((m) => {
      m.age += step;
      const t = clamp(m.age / m.fallDuration, 0, 1);
      const curX = m.startX + (m.targetX - m.startX) * t;
      const curY = m.startY + (m.targetY - m.startY) * t;
      m.container.position.set(curX, curY);

      const ringScale = ((m.radius * 2) / 110) * (0.55 + 0.45 * t);
      m.targetRing.scale.set(ringScale);
      m.targetRing.alpha = 0.4 + 0.55 * t;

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
          this.emitParticle({
            texture: this.atlas.ringGlow,
            x: s.targetX,
            y: s.targetY,
            vx: 0,
            vy: 0,
            color: s.color,
            lifetime: 0.36,
            startScaleX: 0.18,
            endScaleX: s.isLotus ? 1.15 : 1.55,
            startAlpha: 0.92,
            onGround: true,
            priority: 'epic',
          });
          this.spawnHitSparks(s.targetX, s.targetY, s.accent, s.isLotus ? 4 : 6);
        }
        const holdT = (s.age - s.fallDuration) / Math.max(0.05, s.holdDuration);
        s.container.alpha = Math.max(0, 1 - holdT);
      }
      return true;
    });

    // 4d. Step sustained Dark Gold Set Awakening Ultimate director
    this.updateActiveUltimate(step);

    // 5. Update floating damage numbers
    this.damageTextPool.updateActive((d) => {
      d.age += step;
      if (d.age >= d.lifetime) return false;
      const t = d.age / d.lifetime;

      d.vy += (d.isCrit ? 190 : 120) * step;
      d.vx *= Math.exp(-3.2 * step);
      d.x += d.vx * step;
      d.y += d.vy * step;
      d.node.position.set(d.x, d.y);

      const popScale =
        t < 0.22
          ? d.baseScale * (0.45 + 0.68 * easeOutBack(t / 0.22))
          : d.baseScale * (1.13 - 0.18 * ((t - 0.22) / 0.78));
      d.node.scale.set(popScale);
      d.node.alpha = t < 0.58 ? 1 : Math.max(0, 1 - (t - 0.58) / 0.42);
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
    this.ultimateFloorGfx.visible = false;
    this.dragonBreathGfx.clear();
    this.dragonBreathGfx.visible = false;
    this.dragonBreathGlow.visible = false;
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
