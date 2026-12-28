import { Container, Graphics, Sprite } from 'pixi.js';
import type { DragonPetState, DragonStage } from '../types';
import { clamp, TWO_PI } from '../utils/math';
import type { GlowTextureAtlas } from './GlowTextures';

const STAGE4_ORBIT_STARS = 5;

/**
 * Q-style flying Dragon Companion renderer across all 4 visual evolution stages:
 * - Stage 1: 蛋壳萌幼龙 (Eggshell Baby Dragon)
 * - Stage 2: 装甲亚龙 (Armored Young Drake)
 * - Stage 3: 烈焰真龙 (Blazing True Dragon)
 * - Stage 4: 星辰彩金神龙 (Astral Prism-Gold Divine Dragon + orbiting astral stars!)
 *
 * Mount `container` inside `mapRenderer.entityLayer` (Y-sorted via `container.zIndex = pet.y`).
 * Zero per-frame Graphics rebuilds; pure additive pre-baked glow sprites.
 */
export class DragonPetRenderer {
  readonly container = new Container();

  private readonly shadow = new Graphics();
  private readonly bodyRoot = new Container();
  private readonly auraGlow: Sprite;
  private readonly haloRing: Sprite;
  private readonly wingLeftPivot = new Container();
  private readonly wingRightPivot = new Container();
  private readonly wingLeftGfx = new Graphics();
  private readonly wingRightGfx = new Graphics();
  private readonly bodyGfx = new Graphics();
  private readonly coreGlow: Sprite;
  private readonly orbitStars: Sprite[] = [];

  // Evolution flash burst (triggered on stage-up!)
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
    this.container.label = 'dragon-pet';

    // Ground ellipse shadow (stays on floor while dragon hovers above)
    this.shadow.ellipse(0, 4, 15, 6.5).fill({ color: 0x05070e, alpha: 0.45 });

    this.auraGlow = new Sprite(atlas.softGlow);
    this.auraGlow.anchor.set(0.5);
    this.auraGlow.blendMode = 'add';
    this.auraGlow.position.set(0, -28);

    this.haloRing = new Sprite(atlas.ringGlow);
    this.haloRing.anchor.set(0.5);
    this.haloRing.blendMode = 'add';
    this.haloRing.position.set(0, -34);
    this.haloRing.visible = false;

    this.wingLeftPivot.position.set(-5, -27);
    this.wingRightPivot.position.set(5, -27);
    this.wingLeftPivot.addChild(this.wingLeftGfx);
    this.wingRightPivot.addChild(this.wingRightGfx);

    this.coreGlow = new Sprite(atlas.softGlow);
    this.coreGlow.anchor.set(0.5);
    this.coreGlow.blendMode = 'add';
    this.coreGlow.position.set(0, -25);
    this.coreGlow.visible = false;

    this.bodyRoot.addChild(
      this.auraGlow,
      this.haloRing,
      this.wingLeftPivot,
      this.wingRightPivot,
      this.bodyGfx,
      this.coreGlow,
    );

    // Stage 4 orbiting astral sparkles
    for (let i = 0; i < STAGE4_ORBIT_STARS; i++) {
      const star = new Sprite(atlas.star);
      star.anchor.set(0.5);
      star.blendMode = 'add';
      star.visible = false;
      this.container.addChild(star);
      this.orbitStars.push(star);
    }

    // Evolution flash overlay sprites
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

    this.container.addChild(
      this.shadow,
      this.bodyRoot,
      this.evoGlow,
      this.evoRing,
      this.evoStar,
    );

    this.rebuildStageVisuals(1);
  }

  /** Triggers a bright golden-prism evolution burst directly on the dragon companion */
  triggerEvolutionFlash(): void {
    this.evoFlashTimer = this.evoFlashDuration;
    this.evoRing.visible = true;
    this.evoGlow.visible = true;
    this.evoStar.visible = true;
  }

  /** Synchronizes dragon transform, evolution stage, wing flap, hover bob & Stage 4 astral stars */
  sync(pet: DragonPetState, dt: number, elapsedSec: number): void {
    const step = clamp(dt, 0, 0.05);

    if (this.builtStage !== pet.stage) {
      this.rebuildStageVisuals(pet.stage);
    }

    // Determine flight velocity & facing direction cleanly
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

    // Hover bob & dynamic bank tilt when zipping to vacuum loot
    const stageHoverLift = pet.stage === 1 ? 0 : pet.stage === 2 ? 4 : pet.stage === 3 ? 7 : 10;
    const hover = Math.sin(elapsedSec * 4.6) * 5.2;
    const isSwooping = speed > 140 || pet.targetLootId !== null;
    const flapFreq = isSwooping ? 14.5 : pet.stage === 1 ? 10.5 : 8.2;
    const flapAmp = isSwooping ? 0.52 : 0.34;
    const flap = Math.sin(elapsedSec * flapFreq) * flapAmp;

    this.bodyRoot.y = -stageHoverLift + hover;
    this.bodyRoot.scale.x = this.facing;
    this.bodyRoot.rotation = isSwooping ? 0.14 : Math.sin(elapsedSec * 2.6) * 0.05;

    this.wingLeftPivot.rotation = -0.18 + flap;
    this.wingRightPivot.rotation = 0.18 - flap;

    // Ground shadow responds to hover height
    const shadowFactor = clamp(1 - (stageHoverLift - hover) / 70, 0.55, 1.05);
    const stageShadowMult = 0.85 + pet.stage * 0.16;
    this.shadow.scale.set(shadowFactor * stageShadowMult);

    // Stage additive aura breathing
    const pulse = 0.88 + 0.14 * Math.sin(elapsedSec * 5.2);
    const baseAuraScale = pet.stage === 1 ? 0.38 : pet.stage === 2 ? 0.52 : pet.stage === 3 ? 0.78 : 1.08;
    this.auraGlow.scale.set(baseAuraScale * pulse);
    this.auraGlow.alpha = (pet.stage === 1 ? 0.28 : pet.stage === 2 ? 0.38 : pet.stage === 3 ? 0.54 : 0.68) * pulse;

    if (this.coreGlow.visible) {
      this.coreGlow.alpha = 0.55 + 0.3 * Math.sin(elapsedSec * 8);
    }

    if (this.haloRing.visible) {
      this.haloRing.rotation = elapsedSec * 1.4;
      this.haloRing.scale.set(0.56 * pulse);
      this.haloRing.alpha = 0.58 + 0.2 * Math.sin(elapsedSec * 4.4);
    }

    // Stage 4 orbiting astral prism-gold stars!
    const showOrbitStars = pet.stage === 4;
    for (let i = 0; i < STAGE4_ORBIT_STARS; i++) {
      const star = this.orbitStars[i];
      if (!showOrbitStars) {
        star.visible = false;
        continue;
      }
      const a = elapsedSec * 2.9 + (i / STAGE4_ORBIT_STARS) * TWO_PI;
      const rx = 30;
      const ry = 13;
      star.visible = true;
      star.tint = i % 2 === 0 ? 0xfde047 : 0x38bdf8;
      star.position.set(
        Math.cos(a) * rx,
        -34 - stageHoverLift + hover + Math.sin(a) * ry,
      );
      const depth = 0.5 + 0.5 * Math.sin(a);
      star.scale.set(0.2 + depth * 0.18);
      star.alpha = 0.55 + depth * 0.42;
      star.rotation = elapsedSec * 4 + i;
    }

    // Update evolution flash burst animation
    if (this.evoFlashTimer > 0) {
      this.evoFlashTimer = Math.max(0, this.evoFlashTimer - step);
      const t = 1 - this.evoFlashTimer / this.evoFlashDuration;
      const fade = Math.max(0, 1 - t * t);
      const yCenter = -28 - stageHoverLift + hover;

      this.evoRing.position.set(0, yCenter);
      this.evoRing.tint = 0xfbbf24;
      this.evoRing.scale.set(0.35 + t * 2.1);
      this.evoRing.alpha = fade * 0.95;

      this.evoGlow.position.set(0, yCenter);
      this.evoGlow.tint = 0x38bdf8;
      this.evoGlow.scale.set(0.6 + t * 1.6);
      this.evoGlow.alpha = fade * 0.8;

      this.evoStar.position.set(0, yCenter);
      this.evoStar.tint = 0xffffff;
      this.evoStar.scale.set(1.35 * (1 - t * 0.55));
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

    this.haloRing.visible = false;
    this.coreGlow.visible = false;

    if (stage === 1) {
      // STAGE 1: 蛋壳萌幼龙 — Adorable chibi ruby hatchling in cracked cream eggshell!
      this.auraGlow.tint = 0xfb923c;
      this.wingLeftPivot.position.set(-6, -24);
      this.wingRightPivot.position.set(6, -24);

      // Tiny flutter wings
      wl.poly([0, 0, -11, -7, -13, 2, -4, 5]).fill({ color: 0xf97316 }).stroke({ color: 0x7c2d12, width: 1.4 });
      wr.poly([0, 0, 11, -7, 13, 2, 4, 5]).fill({ color: 0xf97316 }).stroke({ color: 0x7c2d12, width: 1.4 });

      // Cute wagging baby tail
      b.moveTo(-7, -18).quadraticCurveTo(-16, -15, -18, -22).stroke({ color: 0xea580c, width: 3.5, cap: 'round' });

      // Chubby hatchling body & big cute head
      b.circle(0, -25, 10.5).fill({ color: 0xf97316 }).stroke({ color: 0x7c2d12, width: 1.6 });
      // Cracked cream eggshell bottom cup!
      b.poly([-11, -21, -7, -24, -3, -20, 1, -24, 5, -20, 9, -23, 11, -19, 9, -12, 0, -10, -9, -12])
        .fill({ color: 0xfef3c7 })
        .stroke({ color: 0xb45309, width: 1.6 });
      // Cute tiny horn nubs
      b.poly([-5, -34, -8, -39, -2, -35]).fill({ color: 0xfde047 });
      b.poly([5, -34, 8, -39, 2, -35]).fill({ color: 0xfde047 });
      // Big adorable sparkly eyes
      b.circle(-2.5, -28, 2.5).fill({ color: 0x1e1b2e });
      b.circle(4.5, -28, 2.5).fill({ color: 0x1e1b2e });
      b.circle(-1.8, -28.8, 1.0).fill({ color: 0xffffff });
      b.circle(5.2, -28.8, 1.0).fill({ color: 0xffffff });
      return;
    }

    if (stage === 2) {
      // STAGE 2: 装甲亚龙 — Sleek Armored Young Drake with steel-gold shoulder/chest plates!
      this.auraGlow.tint = 0xf59e0b;
      this.wingLeftPivot.position.set(-7, -26);
      this.wingRightPivot.position.set(7, -26);

      const drawDrakeWing = (g: Graphics, dir: -1 | 1) => {
        g.poly([0, 0, dir * 12, -12, dir * 24, -10, dir * 19, 2, dir * 22, 8, dir * 9, 7, 0, 6])
          .fill({ color: 0xb91c1c })
          .stroke({ color: 0xfbbf24, width: 1.8 });
        g.poly([dir * 3, 1, dir * 14, -7, dir * 17, 2]).fill({ color: 0xf97316, alpha: 0.65 });
      };
      drawDrakeWing(wl, -1);
      drawDrakeWing(wr, 1);

      // Flame-tipped drake tail
      b.moveTo(-8, -16).quadraticCurveTo(-20, -12, -23, -23).stroke({ color: 0xdc2626, width: 4.2, cap: 'round' });
      b.circle(-24, -24, 3.6).fill({ color: 0xfbbf24 });

      // Armored drake torso & steel chestplate
      b.roundRect(-9.5, -28, 19, 16, 6).fill({ color: 0xdc2626 }).stroke({ color: 0x450a0a, width: 1.6 });
      b.poly([-8, -24, 8, -24, 6, -15, -6, -15]).fill({ color: 0x94a3b8 }).stroke({ color: 0xfbbf24, width: 1.5 });
      b.circle(0, -19.5, 2.6).fill({ color: 0xf59e0b });

      // Fierce drake head + metallic crest & horns
      b.circle(2, -33, 9.5).fill({ color: 0xef4444 }).stroke({ color: 0x7f1d1d, width: 1.6 });
      b.poly([-4, -40, -12, -49, -1, -42]).fill({ color: 0xfde047 }).stroke({ color: 0x92400e, width: 1.2 });
      b.poly([6, -40, 14, -49, 9, -41]).fill({ color: 0xfde047 }).stroke({ color: 0x92400e, width: 1.2 });
      // Fierce glowing amber eyes
      b.ellipse(0, -33, 2.4, 1.8).fill({ color: 0xfef08a });
      b.ellipse(6.5, -33, 2.4, 1.8).fill({ color: 0xfef08a });
      return;
    }

    if (stage === 3) {
      // STAGE 3: 烈焰真龙 — Majestic Blazing True Dragon with wide fiery wings & magma core!
      this.auraGlow.tint = 0xff4d1a;
      this.coreGlow.visible = true;
      this.coreGlow.tint = 0xff6b2c;
      this.coreGlow.scale.set(0.36);
      this.wingLeftPivot.position.set(-8, -28);
      this.wingRightPivot.position.set(8, -28);

      const drawFlameWing = (g: Graphics, dir: -1 | 1) => {
        g.poly([
          0, 0,
          dir * 16, -18,
          dir * 34, -19,
          dir * 29, -3,
          dir * 35, 6,
          dir * 20, 9,
          dir * 16, 16,
          dir * 6, 9,
          0, 8,
        ])
          .fill({ color: 0x991b1b, alpha: 0.96 })
          .stroke({ color: 0xf59e0b, width: 2.2 });
        g.poly([dir * 4, 1, dir * 16, -12, dir * 28, -11, dir * 21, 3]).fill({ color: 0xff5a1f, alpha: 0.72 });
        g.moveTo(0, 0).lineTo(dir * 16, -18).lineTo(dir * 34, -19).stroke({ color: 0xfde047, width: 2.2, cap: 'round' });
      };
      drawFlameWing(wl, -1);
      drawFlameWing(wr, 1);

      // Blazing spiked flame tail
      b.moveTo(-9, -15).quadraticCurveTo(-24, -11, -28, -26).stroke({ color: 0x991b1b, width: 4.8, cap: 'round' });
      b.poly([-28, -26, -34, -33, -24, -31]).fill({ color: 0xfbbf24 });

      // Regal crimson dragon torso + glowing lava core
      b.roundRect(-11, -30, 22, 19, 7).fill({ color: 0xb91c1c }).stroke({ color: 0xf59e0b, width: 2.0 });
      b.poly([0, -27, 5, -21, 0, -15, -5, -21]).fill({ color: 0xff6b2c });
      b.circle(0, -21, 2.4).fill({ color: 0xfef08a });

      // Horned True Dragon head + fiery crest
      b.poly([-9, -37, -5, -45, 5, -46, 12, -39, 10, -30, -7, -30])
        .fill({ color: 0xdc2626 })
        .stroke({ color: 0xf59e0b, width: 1.9 });
      b.poly([-4, -44, -17, -57, -9, -43]).fill({ color: 0xf59e0b }).stroke({ color: 0xfef08a, width: 1.4 });
      b.poly([6, -44, 19, -57, 11, -43]).fill({ color: 0xf59e0b }).stroke({ color: 0xfef08a, width: 1.4 });
      // Blazing golden dragon eyes
      b.poly([-2, -38, 3, -36.5, -1, -35]).fill({ color: 0xfef08a });
      b.poly([9, -38, 4.5, -36.5, 8.5, -35]).fill({ color: 0xfef08a });
      return;
    }

    // STAGE 4: 星辰彩金神龙 — Astral Prism-Gold Divine Dragon!
    this.auraGlow.tint = 0xfbbf24;
    this.haloRing.visible = true;
    this.haloRing.tint = 0x38bdf8;
    this.coreGlow.visible = true;
    this.coreGlow.tint = 0x38bdf8;
    this.coreGlow.scale.set(0.45);
    this.wingLeftPivot.position.set(-9, -30);
    this.wingRightPivot.position.set(9, -30);

    const drawAstralWing = (g: Graphics, dir: -1 | 1) => {
      // Sweeping prismatic golden-cyan celestial wings with luminous white tips
      g.poly([
        0, -2,
        dir * 18, -22,
        dir * 40, -24,
        dir * 34, -5,
        dir * 42, 6,
        dir * 24, 11,
        dir * 20, 19,
        dir * 8, 11,
        0, 9,
      ])
        .fill({ color: 0xf59e0b, alpha: 0.94 })
        .stroke({ color: 0xfef08a, width: 2.4 });
      // Prismatic cyan-white energy feathers inside wings
      g.poly([dir * 6, -2, dir * 20, -16, dir * 35, -16, dir * 25, 2]).fill({ color: 0x38bdf8, alpha: 0.72 });
      g.poly([dir * 10, 2, dir * 34, 4, dir * 20, 12]).fill({ color: 0xc084fc, alpha: 0.62 });
      g.moveTo(0, -2)
        .lineTo(dir * 18, -22)
        .lineTo(dir * 40, -24)
        .stroke({ color: 0xffffff, width: 2.2, cap: 'round' });
    };
    drawAstralWing(wl, -1);
    drawAstralWing(wr, 1);

    // Radiant star-tipped golden tail
    b.moveTo(-10, -16).quadraticCurveTo(-27, -10, -32, -28).stroke({ color: 0xf59e0b, width: 5, cap: 'round' });
    b.poly([-32, -28, -39, -36, -28, -34, -26, -25]).fill({ color: 0x38bdf8 }).stroke({ color: 0xffffff, width: 1.4 });

    // Golden-crystalline celestial body + star core
    b.roundRect(-12, -32, 24, 21, 8).fill({ color: 0xfbbf24 }).stroke({ color: 0x92400e, width: 2.0 });
    b.poly([0, -29, 6, -22, 0, -15, -6, -22]).fill({ color: 0x38bdf8 }).stroke({ color: 0xffffff, width: 1.4 });
    b.circle(0, -22, 2.6).fill({ color: 0xffffff });

    // Divine golden-crowned dragon head + prismatic crystal horns!
    b.poly([-10, -40, -5, -49, 6, -50, 14, -41, 11, -31, -8, -31])
      .fill({ color: 0xfde047 })
      .stroke({ color: 0xb45309, width: 2.0 });
    b.poly([-5, -48, -20, -64, -10, -47]).fill({ color: 0x38bdf8 }).stroke({ color: 0xffffff, width: 1.6 });
    b.poly([7, -48, 22, -64, 12, -47]).fill({ color: 0x38bdf8 }).stroke({ color: 0xffffff, width: 1.6 });
    // Center crown diamond gem
    b.poly([1, -55, 5, -48, 1, -44, -3, -48]).fill({ color: 0xf43f5e }).stroke({ color: 0xffffff, width: 1.2 });
    // Glowing cyan celestial eyes
    b.ellipse(0, -40, 2.8, 1.8).fill({ color: 0x00f5ff });
    b.ellipse(8.5, -40, 2.8, 1.8).fill({ color: 0x00f5ff });
    b.circle(0, -40, 1.1).fill({ color: 0xffffff });
    b.circle(8.5, -40, 1.1).fill({ color: 0xffffff });
  }

  destroy(): void {
    this.container.destroy({ children: true });
  }
}
