import { Container, Graphics, Sprite } from 'pixi.js';
import type { DragonPetState, DragonStage } from '../types';
import { clamp, TWO_PI } from '../utils/math';
import { sampleTenColorPalette } from './bakery';
import type { GlowTextureAtlas } from './GlowTextures';

const STAGE4_ORBIT_PEARLS = 5;

const INK_DARK = 0x120906;
const BONE_IVORY = 0xf1f5f9;
const BONE_SHADE = 0x94a3b8;
const SOUL_EMERALD = 0x10f59a;
const SOUL_CYAN = 0x00f0ff;

const TIGER_WHITE = 0xf8fafc;
const TIGER_SILVER = 0xcbd5e1;
const FLAME_RED = 0xff2e63;
const FLAME_ORANGE = 0xff8c00;

const QILIN_VIOLET = 0x581c87;
const QILIN_NEON = 0xa855f7;

const GOLD_LIGHT = 0xfffbeb;
const GOLD_BRIGHT = 0xffd700;
const GOLD_RICH = 0xd99416;
const GOLD_DEEP = 0x783d08;

/**
 * 4-Stage Authentic Legend of Mir Divine Beast Companion Renderer (`DragonPetRenderer.ts`):
 * - Stage 1 (`1阶·灵骨小神兽`): Classic Mir Taoist Summoned Spirit-Bone Beast with emerald soul-fire!
 * - Stage 2 (`2阶·烈焰铠甲白虎`): Fierce Armored White Tiger wearing spiked Ciying crimson-gold barding!
 * - Stage 3 (`3阶·紫霞雷电麒麟`): Mythical Zixia Thunder Qilin with crystal antlers & high-voltage wings!
 * - Stage 4 (`4阶·十彩黄金耀阳圣龙`): Serpentine S-coiling Imperial Golden Divine Dragon with
 *   5 orbiting Ten-Color Star Pearls & additive golden-prismatic aura!
 *
 * Strictly zero per-frame Graphics rebuilds and zero BlurFilter/GlowFilter.
 */
export class DragonPetRenderer {
  readonly container = new Container();

  private readonly shadow = new Graphics();
  private readonly groundHaloPlane = new Container();
  private readonly groundRuneRing: Sprite;
  private readonly bodyRoot = new Container();
  private readonly auraGlow: Sprite;
  private readonly haloRing: Sprite;
  private readonly wingLeftPivot = new Container();
  private readonly wingRightPivot = new Container();
  private readonly wingLeftGlow: Sprite;
  private readonly wingRightGlow: Sprite;
  private readonly wingLeftGfx = new Graphics();
  private readonly wingRightGfx = new Graphics();
  private readonly bodyGfx = new Graphics();
  private readonly coreGlow: Sprite;
  private readonly crownGlint: Sprite;
  private readonly orbitStars: Sprite[] = [];

  // Evolution flash burst
  private readonly evoRing: Sprite;
  private readonly evoStar: Sprite;
  private readonly evoGlow: Sprite;
  private evoFlashTimer = 0;
  private readonly evoFlashDuration = 0.85;

  private builtStage: DragonStage | 0 = 0;
  private facing: 1 | -1 = 1;
  private lastX = 0;
  private lastY = 0;
  private hasLastPos = false;

  constructor(atlas: GlowTextureAtlas) {
    this.container.label = 'mir-divine-beast';

    this.shadow
      .ellipse(0, 4.5, 19, 7.8)
      .fill({ color: 0x04050a, alpha: 0.34 })
      .ellipse(0, 4, 13.5, 5.5)
      .fill({ color: 0x030408, alpha: 0.52 });

    this.groundHaloPlane.position.set(0, 4);
    this.groundHaloPlane.scale.set(1, 0.42);
    this.groundRuneRing = new Sprite(atlas.runeRing);
    this.groundRuneRing.anchor.set(0.5);
    this.groundRuneRing.blendMode = 'add';
    this.groundRuneRing.visible = false;
    this.groundHaloPlane.addChild(this.groundRuneRing);

    this.auraGlow = new Sprite(atlas.softGlow);
    this.auraGlow.anchor.set(0.5);
    this.auraGlow.blendMode = 'add';
    this.auraGlow.position.set(0, -28);

    this.haloRing = new Sprite(atlas.ringGlow);
    this.haloRing.anchor.set(0.5);
    this.haloRing.blendMode = 'add';
    this.haloRing.position.set(0, -34);
    this.haloRing.visible = false;

    this.wingLeftPivot.position.set(-6, -28);
    this.wingRightPivot.position.set(6, -28);

    this.wingLeftGlow = new Sprite(atlas.softGlow);
    this.wingLeftGlow.anchor.set(0.5);
    this.wingLeftGlow.blendMode = 'add';
    this.wingLeftGlow.position.set(-18, -8);
    this.wingLeftGlow.visible = false;

    this.wingRightGlow = new Sprite(atlas.softGlow);
    this.wingRightGlow.anchor.set(0.5);
    this.wingRightGlow.blendMode = 'add';
    this.wingRightGlow.position.set(18, -8);
    this.wingRightGlow.visible = false;

    this.wingLeftPivot.addChild(this.wingLeftGlow, this.wingLeftGfx);
    this.wingRightPivot.addChild(this.wingRightGlow, this.wingRightGfx);

    this.coreGlow = new Sprite(atlas.softGlow);
    this.coreGlow.anchor.set(0.5);
    this.coreGlow.blendMode = 'add';
    this.coreGlow.position.set(0, -24);
    this.coreGlow.visible = false;

    this.crownGlint = new Sprite(atlas.star);
    this.crownGlint.anchor.set(0.5);
    this.crownGlint.blendMode = 'add';
    this.crownGlint.position.set(6, -54);
    this.crownGlint.visible = false;

    this.bodyRoot.addChild(
      this.auraGlow,
      this.haloRing,
      this.wingLeftPivot,
      this.wingRightPivot,
      this.bodyGfx,
      this.coreGlow,
      this.crownGlint,
    );

    this.evoRing = new Sprite(atlas.ringGlow);
    this.evoRing.anchor.set(0.5);
    this.evoRing.blendMode = 'add';
    this.evoRing.position.set(0, -28);
    this.evoRing.visible = false;

    this.evoGlow = new Sprite(atlas.softGlow);
    this.evoGlow.anchor.set(0.5);
    this.evoGlow.blendMode = 'add';
    this.evoGlow.position.set(0, -28);
    this.evoGlow.visible = false;

    this.evoStar = new Sprite(atlas.star);
    this.evoStar.anchor.set(0.5);
    this.evoStar.blendMode = 'add';
    this.evoStar.position.set(0, -28);
    this.evoStar.visible = false;

    this.container.addChild(this.groundHaloPlane, this.shadow, this.bodyRoot);

    for (let i = 0; i < STAGE4_ORBIT_PEARLS; i++) {
      const star = new Sprite(atlas.star);
      star.anchor.set(0.5);
      star.blendMode = 'add';
      star.visible = false;
      this.container.addChild(star);
      this.orbitStars.push(star);
    }

    this.container.addChild(this.evoGlow, this.evoRing, this.evoStar);

    this.rebuildStageVisuals(1);
  }

  triggerEvolutionFlash(): void {
    this.evoFlashTimer = this.evoFlashDuration;
    this.evoRing.visible = true;
    this.evoGlow.visible = true;
    this.evoStar.visible = true;
  }

  sync(pet: DragonPetState, dt: number, elapsedSec: number): void {
    const step = clamp(dt, 0, 0.05);

    if (this.builtStage !== pet.stage) {
      this.rebuildStageVisuals(pet.stage);
    }

    let speed = 0;
    if (this.hasLastPos && step > 0.0001) {
      const dx = pet.x - this.lastX;
      const dy = pet.y - this.lastY;
      speed = Math.hypot(dx, dy) / step;
      if (Math.abs(dx) > 1.2) {
        this.facing = dx > 0 ? 1 : -1;
      }
    }
    this.lastX = pet.x;
    this.lastY = pet.y;
    this.hasLastPos = true;

    this.container.position.set(pet.x, pet.y);
    this.container.zIndex = pet.y;

    const stageHoverLift = pet.stage === 1 ? 2 : pet.stage === 2 ? 3 : pet.stage === 3 ? 7 : 10;
    const hover = Math.sin(elapsedSec * 4.4) * (pet.stage === 4 ? 5.2 : 3.8);
    const isSwooping = speed > 140 || pet.targetLootId !== null;
    const flapFreq = isSwooping ? 13.5 : 7.8;
    const flapAmp = isSwooping ? 0.42 : 0.26;
    const flap = Math.sin(elapsedSec * flapFreq) * flapAmp;

    this.bodyRoot.y = -stageHoverLift + hover;
    this.bodyRoot.scale.x = this.facing;
    this.bodyRoot.rotation = isSwooping ? 0.12 : Math.sin(elapsedSec * 2.4) * 0.04;

    this.wingLeftPivot.rotation = -0.14 + flap;
    this.wingRightPivot.rotation = 0.14 - flap;

    const shadowFactor = clamp(1 - (stageHoverLift - hover) / 76, 0.58, 1.06);
    const stageShadowMult = 0.85 + pet.stage * 0.16;
    this.shadow.scale.set(shadowFactor * stageShadowMult);

    const pulse = 0.88 + 0.14 * Math.sin(elapsedSec * 5.0);
    const baseAuraScale = pet.stage === 1 ? 0.42 : pet.stage === 2 ? 0.58 : pet.stage === 3 ? 0.84 : 1.18;
    this.auraGlow.scale.set(baseAuraScale * pulse);
    this.auraGlow.alpha = (pet.stage === 1 ? 0.28 : pet.stage === 2 ? 0.4 : pet.stage === 3 ? 0.58 : 0.72) * pulse;

    if (this.groundRuneRing.visible) {
      this.groundRuneRing.rotation = elapsedSec * 1.1;
      const ringScale = (pet.stage === 4 ? 0.56 : 0.44) * pulse;
      this.groundRuneRing.scale.set(ringScale);
      this.groundRuneRing.alpha = pet.stage === 4 ? 0.58 : 0.36;
      if (pet.stage === 4) {
        this.groundRuneRing.tint = sampleTenColorPalette(elapsedSec, 1);
      }
    }

    if (this.wingLeftGlow.visible) {
      const wgAlpha = (pet.stage === 4 ? 0.46 : 0.35) + 0.12 * Math.sin(elapsedSec * 6.0);
      this.wingLeftGlow.alpha = wgAlpha;
      this.wingRightGlow.alpha = wgAlpha;
      if (pet.stage === 4) {
        this.wingLeftGlow.tint = sampleTenColorPalette(elapsedSec, 3);
      }
    }

    if (this.coreGlow.visible) {
      this.coreGlow.alpha = 0.52 + 0.28 * Math.sin(elapsedSec * 7.2);
    }

    if (this.crownGlint.visible) {
      const glint = 0.65 + 0.35 * Math.sin(elapsedSec * 6.4);
      this.crownGlint.scale.set(0.26 * glint);
      this.crownGlint.alpha = 0.82 * glint;
      this.crownGlint.rotation = elapsedSec * 1.8;
    }

    if (this.haloRing.visible) {
      this.haloRing.rotation = -elapsedSec * 1.25;
      this.haloRing.scale.set(0.64 * pulse);
      this.haloRing.alpha = 0.48 + 0.16 * Math.sin(elapsedSec * 4.2);
    }

    // Stage 4: 5 Orbiting Ten-Color & Imperial-Gold Star Pearls (`五星十彩圣龙珠`)
    const showOrbitStars = pet.stage === 4;
    for (let i = 0; i < STAGE4_ORBIT_PEARLS; i++) {
      const star = this.orbitStars[i];
      if (!showOrbitStars) {
        star.visible = false;
        continue;
      }
      const a = elapsedSec * 2.2 + (i / STAGE4_ORBIT_PEARLS) * TWO_PI;
      const rx = 31;
      const ry = 13;
      star.visible = true;
      star.tint = i % 2 === 0 ? GOLD_BRIGHT : sampleTenColorPalette(elapsedSec, i * 2);
      star.position.set(
        Math.cos(a) * rx,
        -48 - stageHoverLift + hover + Math.sin(a) * ry,
      );
      const twinkle = 0.78 + 0.24 * Math.sin(elapsedSec * 5.8 + i * 1.4);
      const depth = 0.5 + 0.5 * Math.sin(a);
      star.scale.set((0.22 + depth * 0.16) * twinkle);
      star.alpha = (0.64 + depth * 0.34) * twinkle;
      star.rotation = elapsedSec * 2.6 + i;
    }

    if (this.evoFlashTimer > 0) {
      this.evoFlashTimer = Math.max(0, this.evoFlashTimer - step);
      const t = 1 - this.evoFlashTimer / this.evoFlashDuration;
      const fade = Math.max(0, 1 - t * t);
      const yCenter = -28 - stageHoverLift + hover;

      this.evoRing.position.set(0, yCenter);
      this.evoRing.tint = GOLD_BRIGHT;
      this.evoRing.scale.set(0.35 + t * 2.2);
      this.evoRing.alpha = fade * 0.95;

      this.evoGlow.position.set(0, yCenter);
      this.evoGlow.tint = 0x00f0ff;
      this.evoGlow.scale.set(0.6 + t * 1.7);
      this.evoGlow.alpha = fade * 0.82;

      this.evoStar.position.set(0, yCenter);
      this.evoStar.tint = 0xffffff;
      this.evoStar.scale.set(1.4 * (1 - t * 0.55));
      this.evoStar.rotation = elapsedSec * 5;
      this.evoStar.alpha = fade;

      if (this.evoFlashTimer <= 0) {
        this.evoRing.visible = false;
        this.evoGlow.visible = false;
        this.evoStar.visible = false;
      }
    }
  }

  private rebuildStageVisuals(stage: DragonStage): void {
    this.builtStage = stage;
    const b = this.bodyGfx;
    const wl = this.wingLeftGfx;
    const wr = this.wingRightGfx;
    b.clear();
    wl.clear();
    wr.clear();

    this.groundRuneRing.visible = false;
    this.haloRing.visible = false;
    this.coreGlow.visible = false;
    this.crownGlint.visible = false;
    this.wingLeftGlow.visible = false;
    this.wingRightGlow.visible = false;

    if (stage === 1) {
      // =======================================================================
      // STAGE 1: 1阶·灵骨小神兽 (Classic Mir Taoist Summoned Spirit-Bone Beast!)
      // =======================================================================
      this.auraGlow.tint = SOUL_EMERALD;
      this.coreGlow.visible = true;
      this.coreGlow.tint = SOUL_EMERALD;
      this.coreGlow.position.set(0, -21);
      this.coreGlow.scale.set(0.32);
      this.wingLeftPivot.position.set(-7, -25);
      this.wingRightPivot.position.set(7, -25);

      const drawBoneFin = (g: Graphics, dir: -1 | 1) => {
        // Floating spirit-bone shoulder blades & emerald ghost-fire wisps
        g.poly([0, 0, dir * 13, -11, dir * 16, -2, dir * 9, 4])
          .fill({ color: BONE_IVORY })
          .stroke({ color: INK_DARK, width: 1.7 });
        g.poly([dir * 3, -1, dir * 12, -8, dir * 13, 0])
          .fill({ color: SOUL_EMERALD, alpha: 0.82 });
      };
      drawBoneFin(wl, -1);
      drawBoneFin(wr, 1);

      //Segmented spiked skeletal tail + emerald ghost-flame tip
      b.moveTo(-8, -15)
        .quadraticCurveTo(-19, -12, -23, -23)
        .stroke({ color: INK_DARK, width: 5.0, cap: 'round' });
      b.moveTo(-8, -15)
        .quadraticCurveTo(-19, -12, -23, -23)
        .stroke({ color: BONE_IVORY, width: 2.8, cap: 'round' });
      b.poly([-23, -23, -29, -29, -22, -31, -19, -23])
        .fill({ color: SOUL_EMERALD })
        .stroke({ color: INK_DARK, width: 1.3 });

      // Clawed bone feet
      b.poly([-9, -9, -4, -9, -3, -5, -10, -5]).fill({ color: BONE_SHADE }).stroke({ color: INK_DARK, width: 1.4 });
      b.poly([4, -9, 9, -9, 10, -5, 3, -5]).fill({ color: BONE_SHADE }).stroke({ color: INK_DARK, width: 1.4 });

      // Spirit-bone ribcage surrounding blazing emerald-cyan soul core
      b.roundRect(-9.5, -27, 19, 16, 5)
        .fill({ color: 0x092e26 })
        .stroke({ color: INK_DARK, width: 2.0 });
      b.circle(0, -19.5, 4.8).fill({ color: SOUL_EMERALD, alpha: 0.9 });
      for (const ry of [-24, -20, -16]) {
        b.moveTo(-8.5, ry).quadraticCurveTo(0, ry + 1.5, 8.5, ry)
          .stroke({ color: BONE_IVORY, width: 2.0, cap: 'round' });
      }

      // Fierce horned Mir Divine Beast Bone Skull (`道士神兽骷髅角头`)
      b.poly([-9, -34, -5, -41, 6, -41, 14, -34, 12, -26, -7, -26])
        .fill({ color: BONE_IVORY })
        .stroke({ color: INK_DARK, width: 2.0 });
      // Curved bone horns
      b.poly([-4, -40, -13, -49, -8, -37]).fill({ color: BONE_SHADE }).stroke({ color: INK_DARK, width: 1.5 });
      b.poly([5, -40, 14, -49, 9, -37]).fill({ color: BONE_SHADE }).stroke({ color: INK_DARK, width: 1.5 });
      // Blazing emerald soul-fire eye sockets & fangs
      b.ellipse(0, -33, 2.5, 2.0).fill({ color: INK_DARK });
      b.ellipse(7.5, -33, 2.5, 2.0).fill({ color: INK_DARK });
      b.circle(0.2, -33, 1.5).fill({ color: SOUL_CYAN });
      b.circle(7.7, -33, 1.5).fill({ color: SOUL_CYAN });
      b.poly([3, -26, 4.5, -23.2, 6, -26, 8, -26, 9.5, -23.2, 11, -26]).fill({ color: 0xffffff });
      return;
    }

    if (stage === 2) {
      // =======================================================================
      // STAGE 2: 2阶·烈焰铠甲白虎 (Armored White Tiger in Ciying Flame Barding!)
      // =======================================================================
      this.auraGlow.tint = FLAME_ORANGE;
      this.wingLeftGlow.visible = true;
      this.wingRightGlow.visible = true;
      this.wingLeftGlow.tint = FLAME_ORANGE;
      this.wingRightGlow.tint = FLAME_RED;
      this.wingLeftGlow.scale.set(0.42, 0.34);
      this.wingRightGlow.scale.set(0.42, 0.34);
      this.wingLeftPivot.position.set(-9, -27);
      this.wingRightPivot.position.set(9, -27);

      const drawFlameTigerWing = (g: Graphics, dir: -1 | 1) => {
        g.poly([0, 0, dir * 16, -16, dir * 30, -14, dir * 23, -2, dir * 26, 6, dir * 12, 8, 0, 5])
          .fill({ color: FLAME_RED })
          .stroke({ color: INK_DARK, width: 2.0 });
        g.poly([dir * 4, 0, dir * 16, -11, dir * 25, -10, dir * 18, 2])
          .fill({ color: GOLD_BRIGHT, alpha: 0.85 });
        g.moveTo(0, 0).lineTo(dir * 16, -16).lineTo(dir * 30, -14)
          .stroke({ color: GOLD_RICH, width: 2.2, cap: 'round' });
      };
      drawFlameTigerWing(wl, -1);
      drawFlameTigerWing(wr, 1);

      // Whipping white-tiger tail with blazing flame plume
      b.moveTo(-11, -16).quadraticCurveTo(-24, -12, -28, -26)
        .stroke({ color: INK_DARK, width: 6.2, cap: 'round' });
      b.moveTo(-11, -16).quadraticCurveTo(-24, -12, -28, -26)
        .stroke({ color: TIGER_WHITE, width: 3.8, cap: 'round' });
      b.poly([-28, -26, -34, -33, -26, -35, -24, -26])
        .fill({ color: FLAME_ORANGE })
        .stroke({ color: GOLD_BRIGHT, width: 1.3 });

      // Powerful White Tiger paws with gold claw-guards
      b.ellipse(-7, -9.5, 4.8, 3.2).fill({ color: TIGER_WHITE }).stroke({ color: INK_DARK, width: 1.8 });
      b.ellipse(7, -9.5, 4.8, 3.2).fill({ color: TIGER_WHITE }).stroke({ color: INK_DARK, width: 1.8 });

      // Muscular Snow-White Tiger torso + obsidian stripes + Ciying Crimson-Gold Chest Barding
      b.roundRect(-12, -29, 24, 18.5, 7)
        .fill({ color: TIGER_WHITE })
        .stroke({ color: INK_DARK, width: 2.1 });
      // Obsidian tiger stripes on flanks
      b.moveTo(-10, -24).lineTo(-5, -22).moveTo(-10, -19).lineTo(-4, -18)
        .moveTo(10, -24).lineTo(5, -22).moveTo(10, -19).lineTo(4, -18)
        .stroke({ color: 0x1e293b, width: 2.0, cap: 'round' });
      // Spiked Ciying gold & ruby chest harness
      b.poly([-8.5, -26, 8.5, -26, 6, -14, 0, -11.5, -6, -14])
        .fill({ color: 0x7f1d1d })
        .stroke({ color: GOLD_BRIGHT, width: 1.8 });
      b.poly([0, -23.5, 3.8, -19, 0, -14.5, -3.8, -19]).fill({ color: FLAME_ORANGE });

      // Noble Roaring White Tiger Head + Golden `王` Forehead Crest + Cheek Ruff!
      b.poly([-12, -35, -16, -32, -12, -28, 12, -28, 16, -32, 12, -35])
        .fill({ color: TIGER_SILVER })
        .stroke({ color: INK_DARK, width: 1.5 });
      b.roundRect(-10, -44, 21, 16, 6)
        .fill({ color: TIGER_WHITE })
        .stroke({ color: INK_DARK, width: 2.1 });
      // Tiger ears
      b.poly([-9, -42, -12, -50, -3, -44]).fill({ color: TIGER_WHITE }).stroke({ color: INK_DARK, width: 1.8 });
      b.poly([10, -42, 13, -50, 4, -44]).fill({ color: TIGER_WHITE }).stroke({ color: INK_DARK, width: 1.8 });
      // Golden `王` Tiger-King forehead mark!
      b.moveTo(-2, -41.5).lineTo(4, -41.5)
        .moveTo(-1, -39).lineTo(3, -39)
        .moveTo(-2, -36.5).lineTo(4, -36.5)
        .moveTo(1, -41.5).lineTo(1, -36.5)
        .stroke({ color: GOLD_RICH, width: 1.5, cap: 'round' });
      // Fierce blazing amber tiger eyes & fangs
      b.poly([-4, -36, 0.5, -34.5, -0.5, -33, -4, -34]).fill({ color: FLAME_ORANGE });
      b.poly([10, -36, 5.5, -34.5, 6.5, -33, 10, -34]).fill({ color: FLAME_ORANGE });
      b.poly([-1, -28, 0.5, -24.5, 2, -28, 5, -28, 6.5, -24.5, 8, -28]).fill({ color: 0xffffff });
      return;
    }

    if (stage === 3) {
      // =======================================================================
      // STAGE 3: 3阶·紫霞雷电麒麟 (Zixia Thunder Qilin with Lightning Antlers!)
      // =======================================================================
      this.auraGlow.tint = QILIN_NEON;
      this.groundRuneRing.visible = true;
      this.groundRuneRing.tint = QILIN_NEON;
      this.coreGlow.visible = true;
      this.coreGlow.tint = SOUL_CYAN;
      this.coreGlow.position.set(1, -22);
      this.coreGlow.scale.set(0.44);
      this.wingLeftGlow.visible = true;
      this.wingRightGlow.visible = true;
      this.wingLeftGlow.tint = QILIN_NEON;
      this.wingRightGlow.tint = SOUL_CYAN;
      this.wingLeftGlow.scale.set(0.5, 0.4);
      this.wingRightGlow.scale.set(0.5, 0.4);
      this.wingLeftPivot.position.set(-9, -30);
      this.wingRightPivot.position.set(9, -30);

      const drawQilinThunderWing = (g: Graphics, dir: -1 | 1) => {
        // Multi-pinion jagged Ciying lightning-crystal wings
        g.poly([
          0, 0,
          dir * 18, -22,
          dir * 40, -24,
          dir * 30, -9,
          dir * 36, 2,
          dir * 23, 6,
          dir * 25, 15,
          dir * 10, 9,
        ])
          .fill({ color: QILIN_VIOLET, alpha: 0.96 })
          .stroke({ color: INK_DARK, width: 2.2 });
        g.poly([dir * 4, -1, dir * 18, -16, dir * 35, -18, dir * 26, -2, dir * 16, 6])
          .fill({ color: QILIN_NEON, alpha: 0.88 });
        g.poly([dir * 8, -5, dir * 24, -14, dir * 20, -2])
          .fill({ color: SOUL_CYAN, alpha: 0.72 });
        g.moveTo(0, 0).lineTo(dir * 18, -22).lineTo(dir * 40, -24)
          .stroke({ color: GOLD_BRIGHT, width: 2.3, cap: 'round' });
      };
      drawQilinThunderWing(wl, -1);
      drawQilinThunderWing(wr, 1);

      // Thunder-flame Qilin cloud tail
      b.moveTo(-10, -17).quadraticCurveTo(-26, -12, -31, -29)
        .stroke({ color: INK_DARK, width: 6.8, cap: 'round' });
      b.moveTo(-10, -17).quadraticCurveTo(-26, -12, -31, -29)
        .stroke({ color: QILIN_VIOLET, width: 4.2, cap: 'round' });
      b.poly([-31, -29, -40, -36, -29, -39, -25, -34, -26, -27])
        .fill({ color: SOUL_CYAN })
        .stroke({ color: GOLD_BRIGHT, width: 1.5 });

      // Cloud-wreathed golden Qilin hooves
      b.ellipse(-7, -10, 4.5, 3.0).fill({ color: GOLD_BRIGHT }).stroke({ color: INK_DARK, width: 1.7 });
      b.ellipse(7, -10, 4.5, 3.0).fill({ color: GOLD_BRIGHT }).stroke({ color: INK_DARK, width: 1.7 });

      // Royal Amethyst-Scaled Qilin Body + Golden Lightning Cuirass
      b.roundRect(-12, -32, 24, 21, 8)
        .fill({ color: QILIN_VIOLET })
        .stroke({ color: INK_DARK, width: 2.2 });
      b.poly([-8, -29, 8, -29, 6, -13, 0, -11, -6, -13])
        .fill({ color: 0x1e1b4b })
        .stroke({ color: GOLD_BRIGHT, width: 1.7 });
      b.poly([0, -27, 5, -21, 0, -15, -5, -21])
        .fill({ color: SOUL_CYAN })
        .stroke({ color: 0xffffff, width: 1.3 });

      // Majestic Dragon-Scaled Qilin Head + Branched Cyan-Gold Lightning Antlers!
      b.poly([-10, -39, -5, -48, 6, -48, 16, -40, 14, -31, -7.5, -31])
        .fill({ color: 0x7e22ce })
        .stroke({ color: INK_DARK, width: 2.2 });
      // Twin branched lightning antlers
      for (const [hx, tx, fx] of [[-4, -18, -11], [6, 20, 13]] as const) {
        b.moveTo(hx, -46).lineTo(tx, -62).moveTo((hx + tx) * 0.5, -54).lineTo(fx, -63)
          .stroke({ color: SOUL_CYAN, width: 3.0, cap: 'round' });
        b.moveTo(hx, -46).lineTo(tx, -62)
          .stroke({ color: 0xffffff, width: 1.2, cap: 'round' });
      }
      // Blazing cyan lightning eyes
      b.poly([-2.5, -40, 3.2, -38.2, 2.2, -36.2, -2, -37.5]).fill({ color: SOUL_CYAN });
      b.poly([11, -40, 5.5, -38.2, 6.5, -36.2, 10.5, -37.5]).fill({ color: SOUL_CYAN });
      return;
    }

    // =========================================================================
    // STAGE 4: 4阶·十彩黄金耀阳圣龙 (Serpentine Coiling Imperial Golden Dragon!)
    // Matches the gleaming S-coiled golden dragon in `ten_color_ciying_mir_screenshot`!
    // =========================================================================
    this.auraGlow.tint = GOLD_BRIGHT;
    this.groundRuneRing.visible = true;
    this.groundRuneRing.tint = GOLD_BRIGHT;
    this.haloRing.visible = true;
    this.haloRing.tint = GOLD_BRIGHT;
    this.coreGlow.visible = true;
    this.coreGlow.tint = GOLD_LIGHT;
    this.coreGlow.position.set(2, -26);
    this.coreGlow.scale.set(0.5);
    this.crownGlint.visible = true;
    this.crownGlint.tint = 0xffffff;
    this.crownGlint.position.set(5, -55);

    this.wingLeftGlow.visible = true;
    this.wingRightGlow.visible = true;
    this.wingLeftGlow.tint = 0x00f0ff;
    this.wingRightGlow.tint = GOLD_BRIGHT;
    this.wingLeftGlow.scale.set(0.6, 0.46);
    this.wingRightGlow.scale.set(0.6, 0.46);
    this.wingLeftPivot.position.set(-8, -34);
    this.wingRightPivot.position.set(8, -34);

    const drawImperialGoldenWing = (g: Graphics, dir: -1 | 1) => {
      // Razor-faceted Ten-Color Golden Ciying Divine Wings
      g.poly([
        0, -1,
        dir * 19, -25,
        dir * 45, -28,
        dir * 35, -11,
        dir * 42, 2,
        dir * 29, 7,
        dir * 31, 17,
        dir * 15, 12,
        0, 9,
      ])
        .fill({ color: GOLD_RICH, alpha: 0.97 })
        .stroke({ color: INK_DARK, width: 2.3 });
      g.poly([dir * 4, 0, dir * 19, -19, dir * 39, -21, dir * 32, -2, dir * 21, 9])
        .fill({ color: GOLD_LIGHT, alpha: 0.9 });
      // Prismatic Ten-Color refraction facets across the golden pinions
      g.poly([dir * 8, -4, dir * 23, -17, dir * 36, -16, dir * 26, -2])
        .fill({ color: 0x00f0ff, alpha: 0.44 });
      g.poly([dir * 11, 2, dir * 33, 3, dir * 21, 12])
        .fill({ color: 0xff2e93, alpha: 0.38 });
      g.moveTo(0, -1).lineTo(dir * 19, -25).lineTo(dir * 45, -28)
        .stroke({ color: GOLD_BRIGHT, width: 2.8, cap: 'round' });
      g.moveTo(dir * 2, -3).lineTo(dir * 19, -25).lineTo(dir * 43, -27.5)
        .stroke({ color: 0xffffff, width: 1.2, cap: 'round' });
    };
    drawImperialGoldenWing(wl, -1);
    drawImperialGoldenWing(wr, 1);

    // Majestic S-Coiling Serpentine Eastern Imperial Golden Dragon Body (`盘旋黄金圣龙躯干`)!
    // Lower tail coil sweeping left -> S-curving up through center chest -> arched neck at top!
    const traceSerpentineSpine = (g: Graphics) =>
      g.moveTo(-28, -22)
        .bezierCurveTo(-22, -6, 12, -6, 11, -20)
        .bezierCurveTo(10, -32, -10, -30, -4, -44);

    // Dark bronze-ink outer outline
    traceSerpentineSpine(b).stroke({ color: INK_DARK, width: 15.0, cap: 'round' });
    // Rich burnished imperial-gold dragon body
    traceSerpentineSpine(b).stroke({ color: GOLD_RICH, width: 11.4, cap: 'round' });
    // Sunlit golden scale ridge
    traceSerpentineSpine(b).stroke({ color: GOLD_BRIGHT, width: 7.4, cap: 'round' });
    // Incandescent champagne-ivory belly/crest highlight
    traceSerpentineSpine(b).stroke({ color: GOLD_LIGHT, width: 2.8, cap: 'round' });

    // Radiant dorsal golden dragon spine fins along the S-coil
    const dorsalSpikes: readonly [number, number, number, number][] = [
      [-18, -14, -23, -21],
      [-5, -10, -6, -18],
      [11, -15, 18, -19],
      [5, -28, 12, -34],
      [-5, -35, -13, -40],
    ];
    for (const [sx, sy, tx, ty] of dorsalSpikes) {
      b.poly([sx - 2, sy, tx, ty, sx + 2, sy + 2])
        .fill({ color: GOLD_LIGHT })
        .stroke({ color: GOLD_DEEP, width: 1.1 });
    }

    // Star-plume golden dragon tail tip
    b.poly([-28, -22, -37, -30, -27, -31, -24, -36, -23, -23])
      .fill({ color: GOLD_BRIGHT })
      .stroke({ color: INK_DARK, width: 1.6 });

    // Imperial 4-clawed golden fore-talons clutching a blazing Ten-Color Dragon Pearl!
    b.poly([9, -24, 17, -23, 15, -18, 9, -20])
      .fill({ color: GOLD_BRIGHT })
      .stroke({ color: INK_DARK, width: 1.5 });
    b.circle(15.5, -26, 4.2)
      .fill({ color: 0x00f0ff })
      .stroke({ color: 0xffffff, width: 1.4 });

    // Regal Horned Eastern Imperial Dragon Head (`黄金圣龙头` facing forward +X at top of S-coil!)
    // Sweeping imperial antler-horns & flaming golden mane
    b.moveTo(-6, -50).quadraticCurveTo(-19, -59, -25, -67).quadraticCurveTo(-13, -57, -10, -47).closePath()
      .fill({ color: GOLD_LIGHT })
      .stroke({ color: INK_DARK, width: 1.8 });
    b.moveTo(1, -51).quadraticCurveTo(-6, -61, -11, -69).quadraticCurveTo(-1, -59, 4, -50).closePath()
      .fill({ color: GOLD_BRIGHT })
      .stroke({ color: INK_DARK, width: 1.7 });

    // Sculpted roaring/noble Eastern golden dragon snout, jaw & flowing whiskers
    b.poly([-10, -44, -6, -53, 6, -53, 17, -46, 18, -42, 11, -40, 15, -36, 7, -35, -7, -37])
      .fill({ color: GOLD_BRIGHT })
      .stroke({ color: INK_DARK, width: 2.2 });
    // Flowing golden dragon whiskers (`龙须`)!
    b.moveTo(16, -44).quadraticCurveTo(25, -48, 28, -41)
      .stroke({ color: GOLD_LIGHT, width: 1.7, cap: 'round' });
    b.moveTo(14, -37).quadraticCurveTo(22, -34, 24, -39)
      .stroke({ color: GOLD_BRIGHT, width: 1.5, cap: 'round' });

    // Forehead Ten-Color Sovereign Ruby-Diamond & Blazing Celestial Eyes
    b.poly([4, -57, 7.5, -51.5, 4, -47, 0.5, -51.5])
      .fill({ color: 0xff2e63 })
      .stroke({ color: 0xffffff, width: 1.2 });
    b.poly([2, -46.5, 9.5, -45, 7.5, -42.5, 2, -44]).fill({ color: 0xffffff });
    b.circle(6.2, -44.5, 1.6).fill({ color: 0x00f0ff });
  }

  destroy(): void {
    this.container.destroy({ children: true });
  }
}
