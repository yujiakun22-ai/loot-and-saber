import { Container, Graphics, Sprite } from 'pixi.js';
import type { DragonPetState, DragonStage } from '../types';
import { clamp, TWO_PI } from '../utils/math';
import type { GlowTextureAtlas } from './GlowTextures';

const STAGE4_ORBIT_STARS = 5;

const INK_BRONZE = 0x2c1207;
const INK_DRAGON = 0x1c0809;
const GOLD_LIGHT = 0xfef9c3;
const GOLD_BRIGHT = 0xfde047;
const GOLD_RICH = 0xf59e0b;
const GOLD_DEEP = 0x92400e;

/**
 * Q-style flying Dragon Companion renderer across all 4 visual evolution stages:
 * - Stage 1: 蛋壳萌幼龙 (Eggshell Baby Dragon)
 * - Stage 2: 装甲亚龙 (Armored Young Drake)
 * - Stage 3: 烈焰真龙 (Blazing True Dragon)
 * - Stage 4: 星辰彩金神龙 (Astral Prism-Gold Divine Dragon + orbiting 5-star golden crown!)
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
  private readonly wingLeftGlow: Sprite;
  private readonly wingRightGlow: Sprite;
  private readonly wingLeftGfx = new Graphics();
  private readonly wingRightGfx = new Graphics();
  private readonly bodyGfx = new Graphics();
  private readonly coreGlow: Sprite;
  private readonly crownGlint: Sprite;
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

    // Dual-layer soft floor ellipse shadow (stays grounded while dragon hovers above)
    this.shadow
      .ellipse(0, 4.5, 17, 7.2)
      .fill({ color: 0x05060c, alpha: 0.28 })
      .ellipse(0, 4, 12.5, 5.2)
      .fill({ color: 0x04050a, alpha: 0.44 });

    this.auraGlow = new Sprite(atlas.softGlow);
    this.auraGlow.anchor.set(0.5);
    this.auraGlow.blendMode = 'add';
    this.auraGlow.position.set(0, -28);

    this.haloRing = new Sprite(atlas.ringGlow);
    this.haloRing.anchor.set(0.5);
    this.haloRing.blendMode = 'add';
    this.haloRing.position.set(0, -35);
    this.haloRing.visible = false;

    this.wingLeftPivot.position.set(-5, -27);
    this.wingRightPivot.position.set(5, -27);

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
    this.crownGlint.position.set(2, -49);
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

    this.container.addChild(this.shadow, this.bodyRoot);

    // Stage 4 gracefully orbiting 5 golden celestial stars above the dragon's crown!
    for (let i = 0; i < STAGE4_ORBIT_STARS; i++) {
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

  /** Triggers a bright golden-prism evolution burst directly on the dragon companion */
  triggerEvolutionFlash(): void {
    this.evoFlashTimer = this.evoFlashDuration;
    this.evoRing.visible = true;
    this.evoGlow.visible = true;
    this.evoStar.visible = true;
  }

  /** Synchronizes dragon transform, evolution stage, wing flap, hover bob & Stage 4 golden stars */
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
    const stageHoverLift = pet.stage === 1 ? 0 : pet.stage === 2 ? 4 : pet.stage === 3 ? 7 : 11;
    const hover = Math.sin(elapsedSec * 4.6) * 5.0;
    const isSwooping = speed > 140 || pet.targetLootId !== null;
    const flapFreq = isSwooping ? 14.5 : pet.stage === 1 ? 10.5 : 8.0;
    const flapAmp = isSwooping ? 0.5 : 0.32;
    const flap = Math.sin(elapsedSec * flapFreq) * flapAmp;

    this.bodyRoot.y = -stageHoverLift + hover;
    this.bodyRoot.scale.x = this.facing;
    this.bodyRoot.rotation = isSwooping ? 0.14 : Math.sin(elapsedSec * 2.5) * 0.045;

    this.wingLeftPivot.rotation = -0.16 + flap;
    this.wingRightPivot.rotation = 0.16 - flap;

    // Ground shadow responds to hover height
    const shadowFactor = clamp(1 - (stageHoverLift - hover) / 72, 0.55, 1.05);
    const stageShadowMult = 0.85 + pet.stage * 0.16;
    this.shadow.scale.set(shadowFactor * stageShadowMult);

    // Stage additive aura & luminous wing glow breathing
    const pulse = 0.88 + 0.14 * Math.sin(elapsedSec * 5.0);
    const baseAuraScale = pet.stage === 1 ? 0.4 : pet.stage === 2 ? 0.54 : pet.stage === 3 ? 0.82 : 1.12;
    this.auraGlow.scale.set(baseAuraScale * pulse);
    this.auraGlow.alpha = (pet.stage === 1 ? 0.28 : pet.stage === 2 ? 0.38 : pet.stage === 3 ? 0.56 : 0.72) * pulse;

    if (this.wingLeftGlow.visible) {
      const wgAlpha = (pet.stage === 4 ? 0.44 : 0.34) + 0.14 * Math.sin(elapsedSec * 6.2);
      this.wingLeftGlow.alpha = wgAlpha;
      this.wingRightGlow.alpha = wgAlpha;
    }

    if (this.coreGlow.visible) {
      this.coreGlow.alpha = 0.55 + 0.3 * Math.sin(elapsedSec * 7.8);
    }

    if (this.crownGlint.visible) {
      const glint = 0.65 + 0.35 * Math.sin(elapsedSec * 6.4);
      this.crownGlint.scale.set(0.24 * glint);
      this.crownGlint.alpha = 0.78 * glint;
      this.crownGlint.rotation = elapsedSec * 1.8;
    }

    if (this.haloRing.visible) {
      this.haloRing.rotation = elapsedSec * 1.15;
      this.haloRing.scale.set(0.62 * pulse);
      this.haloRing.alpha = 0.54 + 0.18 * Math.sin(elapsedSec * 4.2);
    }

    // Stage 4 gracefully orbiting 5 golden stars crowning the divine dragon (matching Proposal 1 mockup!)
    const showOrbitStars = pet.stage === 4;
    for (let i = 0; i < STAGE4_ORBIT_STARS; i++) {
      const star = this.orbitStars[i];
      if (!showOrbitStars) {
        star.visible = false;
        continue;
      }
      const a = elapsedSec * 2.1 + (i / STAGE4_ORBIT_STARS) * TWO_PI;
      const rx = 28;
      const ry = 12;
      star.visible = true;
      // Warm luminous golden stars with gentle starlight-ivory sparkle alternation
      star.tint = i === 2 ? 0xe0f2fe : i % 2 === 0 ? GOLD_BRIGHT : GOLD_LIGHT;
      star.position.set(
        Math.cos(a) * rx,
        -46 - stageHoverLift + hover + Math.sin(a) * ry,
      );
      const twinkle = 0.78 + 0.26 * Math.sin(elapsedSec * 5.6 + i * 1.4);
      const depth = 0.5 + 0.5 * Math.sin(a);
      star.scale.set((0.22 + depth * 0.16) * twinkle);
      star.alpha = (0.64 + depth * 0.34) * twinkle;
      star.rotation = elapsedSec * 2.4 + i;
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
    this.crownGlint.visible = false;
    this.wingLeftGlow.visible = false;
    this.wingRightGlow.visible = false;

    if (stage === 1) {
      // STAGE 1: 蛋壳萌幼龙 — Adorable chibi ruby-orange hatchling nestled in a cracked ivory eggshell!
      this.auraGlow.tint = 0xfb923c;
      this.wingLeftPivot.position.set(-7, -24);
      this.wingRightPivot.position.set(7, -24);

      const drawBabyWing = (g: Graphics, dir: -1 | 1) => {
        g.poly([0, 0, dir * 12, -8, dir * 15, 1, dir * 8, 6, dir * 2, 5])
          .fill({ color: 0xf97316 })
          .stroke({ color: INK_BRONZE, width: 1.8 });
        g.poly([dir * 2.5, 0.5, dir * 10, -4.5, dir * 11, 2.5]).fill({ color: 0xfdba74, alpha: 0.75 });
      };
      drawBabyWing(wl, -1);
      drawBabyWing(wr, 1);

      // Cute wagging spade-tipped hatchling tail
      b.moveTo(-7, -17)
        .quadraticCurveTo(-17, -14, -20, -22)
        .stroke({ color: INK_BRONZE, width: 5.2, cap: 'round' });
      b.moveTo(-7, -17)
        .quadraticCurveTo(-17, -14, -20, -22)
        .stroke({ color: 0xea580c, width: 3.0, cap: 'round' });
      b.poly([-20, -22, -25, -25, -21, -28, -17, -23])
        .fill({ color: GOLD_BRIGHT })
        .stroke({ color: INK_BRONZE, width: 1.3 });

      // Plump baby dragon head & upper torso
      b.circle(0.5, -26, 11.2)
        .fill({ color: 0xf97316 })
        .stroke({ color: INK_BRONZE, width: 2.0 });
      // Forehead highlight sheen
      b.ellipse(-2.5, -31.5, 5.2, 2.6).fill({ color: 0xfdba74, alpha: 0.55 });

      // Tiny golden horn nubs with dark-bronze ink outlines
      b.poly([-5.5, -35, -9, -41.5, -1.5, -36.5])
        .fill({ color: GOLD_BRIGHT })
        .stroke({ color: INK_BRONZE, width: 1.5 });
      b.poly([5.5, -35, 9, -41.5, 1.5, -36.5])
        .fill({ color: GOLD_BRIGHT })
        .stroke({ color: INK_BRONZE, width: 1.5 });

      // Snug cracked ivory-cream eggshell cup with underside shading & zigzag cracks!
      b.poly([-12, -21, -7.5, -25, -3.5, -20.5, 0.5, -25, 4.5, -20.5, 8.5, -24.5, 12, -20, 10, -11.5, 0, -9, -10, -11.5])
        .fill({ color: 0xfef3c7 })
        .stroke({ color: INK_BRONZE, width: 2.0 });
      b.poly([-9.5, -15, 0, -12.5, 9.5, -15, 8.5, -11.5, 0, -9.5, -8.5, -11.5])
        .fill({ color: 0xe5cca0, alpha: 0.72 });
      // Eggshell crack lines & cute golden speckles
      b.moveTo(-3.5, -20.5).lineTo(-5, -16.5).lineTo(-2.5, -14.5)
        .moveTo(4.5, -20.5).lineTo(6, -17)
        .stroke({ color: 0x92400e, width: 1.2, cap: 'round' });
      b.circle(3, -15, 1.3).fill({ color: 0xf59e0b, alpha: 0.65 });

      // Big adorable sparkly eyes, rosy cheeks & happy hatchling smile
      b.circle(-2.4, -28.5, 2.7).fill({ color: 0x161224 });
      b.circle(5.0, -28.5, 2.7).fill({ color: 0x161224 });
      b.circle(-1.6, -29.4, 1.1).fill({ color: 0xffffff });
      b.circle(5.8, -29.4, 1.1).fill({ color: 0xffffff });
      b.circle(-3.0, -27.4, 0.5).fill({ color: 0xffffff, alpha: 0.85 });
      b.circle(4.4, -27.4, 0.5).fill({ color: 0xffffff, alpha: 0.85 });
      b.ellipse(-6.2, -25.6, 1.8, 1.0).fill({ color: 0xfb7185, alpha: 0.55 });
      b.ellipse(8.2, -25.6, 1.8, 1.0).fill({ color: 0xfb7185, alpha: 0.55 });
      b.moveTo(0.2, -25.2).quadraticCurveTo(1.6, -24.0, 3.0, -25.2)
        .stroke({ color: INK_BRONZE, width: 1.2, cap: 'round' });
      return;
    }

    if (stage === 2) {
      // STAGE 2: 装甲亚龙 — Sleek Armored Young Drake with riveted steel-gold plates & flame tail!
      this.auraGlow.tint = GOLD_RICH;
      this.wingLeftPivot.position.set(-8, -27);
      this.wingRightPivot.position.set(8, -27);

      const drawDrakeWing = (g: Graphics, dir: -1 | 1) => {
        g.moveTo(0, 0)
          .lineTo(dir * 13, -14)
          .lineTo(dir * 27, -12)
          .quadraticCurveTo(dir * 21, -2, dir * 24, 6)
          .quadraticCurveTo(dir * 14, 5, dir * 11, 11)
          .lineTo(0, 7)
          .closePath()
          .fill({ color: 0x991b1b })
          .stroke({ color: INK_DRAGON, width: 2.0 });
        g.poly([dir * 3, 1, dir * 13, -10, dir * 22, -8, dir * 18, 3, dir * 9, 5])
          .fill({ color: 0xf97316, alpha: 0.78 });
        g.moveTo(0, 0).lineTo(dir * 13, -14).lineTo(dir * 27, -12)
          .stroke({ color: GOLD_RICH, width: 2.2, cap: 'round' });
        g.moveTo(dir * 13, -14).lineTo(dir * 23, 5)
          .stroke({ color: GOLD_RICH, width: 1.2 });
      };
      drawDrakeWing(wl, -1);
      drawDrakeWing(wr, 1);

      // Flame-tipped curling drake tail
      b.moveTo(-8, -16)
        .quadraticCurveTo(-21, -11, -25, -24)
        .stroke({ color: INK_DRAGON, width: 6.2, cap: 'round' });
      b.moveTo(-8, -16)
        .quadraticCurveTo(-21, -11, -25, -24)
        .stroke({ color: 0xdc2626, width: 3.8, cap: 'round' });
      b.poly([-25, -24, -31, -29, -24, -32, -21, -24])
        .fill({ color: GOLD_RICH })
        .stroke({ color: INK_BRONZE, width: 1.3 });
      b.circle(-25.5, -27, 2.0).fill({ color: GOLD_LIGHT });

      // Cute tucked drake hind claws
      b.ellipse(-5, -11, 3.6, 2.6).fill({ color: 0xb91c1c }).stroke({ color: INK_DRAGON, width: 1.5 });
      b.ellipse(5, -11, 3.6, 2.6).fill({ color: 0xb91c1c }).stroke({ color: INK_DRAGON, width: 1.5 });

      // Armored crimson drake torso + riveted steel-and-gold chestplate
      b.roundRect(-10, -29, 20, 17, 6.5)
        .fill({ color: 0xdc2626 })
        .stroke({ color: INK_DRAGON, width: 2.0 });
      b.poly([-8.5, -25.5, 8.5, -25.5, 6.5, -15, 0, -13, -6.5, -15])
        .fill({ color: 0x94a3b8 })
        .stroke({ color: GOLD_RICH, width: 1.8 });
      b.poly([-7, -24, 7, -24, 5.5, -20.5, -5.5, -20.5]).fill({ color: 0xe2e8f0, alpha: 0.6 });
      b.poly([0, -23.5, 3.4, -19.5, 0, -15.5, -3.4, -19.5])
        .fill({ color: GOLD_RICH })
        .stroke({ color: GOLD_LIGHT, width: 1.0 });

      // Fierce drake head + metallic brow crest + swept golden horns
      b.poly([-8.5, -36, -4, -43.5, 5.5, -43.5, 13.5, -36.5, 11.5, -28.5, -6.5, -28.5])
        .fill({ color: 0xef4444 })
        .stroke({ color: INK_DRAGON, width: 2.0 });
      // Metallic nose/forehead plate
      b.poly([-2, -43, 4.5, -43, 7, -36, 0, -36])
        .fill({ color: 0x94a3b8 })
        .stroke({ color: GOLD_RICH, width: 1.2 });
      // Swept gold drake horns
      b.poly([-4, -41.5, -14, -52, -8, -40])
        .fill({ color: GOLD_BRIGHT })
        .stroke({ color: INK_BRONZE, width: 1.6 });
      b.poly([5.5, -41.5, 15.5, -52, 9.5, -40])
        .fill({ color: GOLD_BRIGHT })
        .stroke({ color: INK_BRONZE, width: 1.6 });

      // Expressive fierce glowing amber eyes
      b.ellipse(-0.5, -34, 2.7, 2.1).fill({ color: INK_DRAGON });
      b.ellipse(7.0, -34, 2.7, 2.1).fill({ color: INK_DRAGON });
      b.ellipse(-0.4, -34, 2.0, 1.4).fill({ color: GOLD_BRIGHT });
      b.ellipse(7.1, -34, 2.0, 1.4).fill({ color: GOLD_BRIGHT });
      b.circle(0.1, -34.4, 0.75).fill({ color: 0xffffff });
      b.circle(7.6, -34.4, 0.75).fill({ color: 0xffffff });
      return;
    }

    if (stage === 3) {
      // STAGE 3: 烈焰真龙 — Majestic Blazing True Dragon with multi-ribbed fiery wings & molten core!
      this.auraGlow.tint = 0xff4d1a;
      this.coreGlow.visible = true;
      this.coreGlow.tint = 0xff6b2c;
      this.coreGlow.position.set(0, -21);
      this.coreGlow.scale.set(0.42);
      this.wingLeftGlow.visible = true;
      this.wingRightGlow.visible = true;
      this.wingLeftGlow.tint = 0xff5a1f;
      this.wingRightGlow.tint = 0xff5a1f;
      this.wingLeftGlow.scale.set(0.48, 0.38);
      this.wingRightGlow.scale.set(0.48, 0.38);
      this.wingLeftPivot.position.set(-9, -29);
      this.wingRightPivot.position.set(9, -29);

      const drawFlameWing = (g: Graphics, dir: -1 | 1) => {
        g.moveTo(0, 0)
          .lineTo(dir * 16, -20)
          .lineTo(dir * 38, -22)
          .quadraticCurveTo(dir * 31, -8, dir * 36, 2)
          .quadraticCurveTo(dir * 26, 6, dir * 28, 15)
          .quadraticCurveTo(dir * 17, 10, dir * 13, 18)
          .lineTo(0, 9)
          .closePath()
          .fill({ color: 0x881313, alpha: 0.96 })
          .stroke({ color: INK_DRAGON, width: 2.3 });
        // Translucent glowing molten-orange & gold inner membranes
        g.poly([dir * 4, 1, dir * 16, -14, dir * 32, -15, dir * 26, 0, dir * 15, 8])
          .fill({ color: 0xff5a1f, alpha: 0.85 });
        g.poly([dir * 9, -6, dir * 24, -12, dir * 20, -1])
          .fill({ color: GOLD_BRIGHT, alpha: 0.72 });
        // Radiating gold wing ribs & upper talon
        g.moveTo(dir * 16, -20).lineTo(dir * 35, 2)
          .moveTo(dir * 16, -20).lineTo(dir * 27, 14)
          .stroke({ color: GOLD_RICH, width: 1.5 });
        g.moveTo(0, 0).lineTo(dir * 16, -20).lineTo(dir * 38, -22)
          .stroke({ color: INK_DRAGON, width: 4.2, cap: 'round' });
        g.moveTo(0, 0).lineTo(dir * 16, -20).lineTo(dir * 38, -22)
          .stroke({ color: GOLD_RICH, width: 2.3, cap: 'round' });
        g.poly([dir * 14.5, -19, dir * 18, -27, dir * 20.5, -20])
          .fill({ color: GOLD_LIGHT })
          .stroke({ color: INK_DRAGON, width: 1.3 });
      };
      drawFlameWing(wl, -1);
      drawFlameWing(wr, 1);

      // Spiked blazing dragon tail
      b.moveTo(-9, -15)
        .quadraticCurveTo(-25, -10, -30, -27)
        .stroke({ color: INK_DRAGON, width: 7.0, cap: 'round' });
      b.moveTo(-9, -15)
        .quadraticCurveTo(-25, -10, -30, -27)
        .stroke({ color: 0x991b1b, width: 4.5, cap: 'round' });
      b.poly([-30, -27, -38, -34, -27, -36, -25, -26])
        .fill({ color: 0xff5a1f })
        .stroke({ color: GOLD_BRIGHT, width: 1.4 });
      b.poly([-30, -28, -34, -32.5, -28.5, -33])
        .fill({ color: GOLD_LIGHT });

      // Clawed legs
      b.ellipse(-6, -10.5, 4.2, 3.0).fill({ color: 0x991b1b }).stroke({ color: INK_DRAGON, width: 1.7 });
      b.ellipse(6, -10.5, 4.2, 3.0).fill({ color: 0x991b1b }).stroke({ color: INK_DRAGON, width: 1.7 });

      // Regal crimson dragon torso + segmented gold belly scales + molten magma diamond heart
      b.roundRect(-11.5, -31, 23, 20, 7.5)
        .fill({ color: 0xb91c1c })
        .stroke({ color: INK_DRAGON, width: 2.2 });
      b.poly([-6.5, -28, 6.5, -28, 5, -13, -5, -13])
        .fill({ color: 0xf59e0b, alpha: 0.85 })
        .stroke({ color: GOLD_DEEP, width: 1.2 });
      b.moveTo(-5, -23.5).lineTo(5, -23.5).moveTo(-4.5, -18.5).lineTo(4.5, -18.5)
        .stroke({ color: 0x7c2d12, width: 1.2 });
      b.poly([0, -27.5, 5.2, -21, 0, -14.5, -5.2, -21])
        .fill({ color: 0xff5a1f })
        .stroke({ color: GOLD_BRIGHT, width: 1.3 });
      b.circle(0, -21, 2.3).fill({ color: GOLD_LIGHT });

      // Noble horned True Dragon head + fiery crest & sweeping gold-rimmed horns
      b.poly([-10, -38, -5.5, -46.5, 5.5, -47, 15, -39, 13, -30, -7.5, -30])
        .fill({ color: 0xdc2626 })
        .stroke({ color: INK_DRAGON, width: 2.2 });
      // Cheek mane fins
      b.poly([-8.5, -35, -14, -39, -9, -31]).fill({ color: GOLD_RICH }).stroke({ color: INK_DRAGON, width: 1.3 });
      // Twin curved golden dragon horns
      b.moveTo(-4.5, -45).quadraticCurveTo(-13, -53, -19, -60).quadraticCurveTo(-11, -50, -9.5, -43).closePath()
        .fill({ color: GOLD_RICH })
        .stroke({ color: INK_DRAGON, width: 1.7 });
      b.moveTo(5.5, -45).quadraticCurveTo(14, -53, 20, -60).quadraticCurveTo(12, -50, 10.5, -43).closePath()
        .fill({ color: GOLD_RICH })
        .stroke({ color: INK_DRAGON, width: 1.7 });
      // Blazing golden dragon eyes
      b.poly([-3, -39, 3.2, -37.2, 2.2, -35.2, -2.2, -36.5]).fill({ color: GOLD_BRIGHT });
      b.poly([10.5, -39, 5.2, -37.2, 6.2, -35.2, 9.8, -36.5]).fill({ color: GOLD_BRIGHT });
      b.circle(0.5, -37.2, 1.0).fill({ color: 0xffffff });
      b.circle(8.2, -37.2, 1.0).fill({ color: 0xffffff });
      return;
    }

    // STAGE 4: 星辰彩金神龙 — Proposal 1 Mockup Flagship!
    // Cute-yet-majestic sunlit champagne-gold Divine Dragon with sculpted crown-crest,
    // luminous prismatic golden wings, expressive sparkling eyes, and 5 orbiting golden stars!
    this.auraGlow.tint = GOLD_BRIGHT;
    this.haloRing.visible = true;
    this.haloRing.tint = GOLD_BRIGHT;
    this.coreGlow.visible = true;
    this.coreGlow.tint = GOLD_LIGHT;
    this.coreGlow.position.set(1, -22);
    this.coreGlow.scale.set(0.46);
    this.crownGlint.visible = true;
    this.crownGlint.tint = 0xffffff;
    this.crownGlint.position.set(2, -49.5);

    this.wingLeftGlow.visible = true;
    this.wingRightGlow.visible = true;
    this.wingLeftGlow.tint = 0x7dd3fc;
    this.wingRightGlow.tint = GOLD_BRIGHT;
    this.wingLeftGlow.scale.set(0.56, 0.44);
    this.wingRightGlow.scale.set(0.56, 0.44);
    this.wingLeftPivot.position.set(-9, -30);
    this.wingRightPivot.position.set(9, -30);

    const drawDivineGoldenWing = (g: Graphics, dir: -1 | 1) => {
      // Sweeping golden-rimmed celestial dragon wings with luminous ivory-gold & subtle prismatic sheen
      g.moveTo(0, -1)
        .lineTo(dir * 18, -23)
        .lineTo(dir * 42, -26)
        .quadraticCurveTo(dir * 34, -10, dir * 40, 2)
        .quadraticCurveTo(dir * 28, 7, dir * 30, 16)
        .quadraticCurveTo(dir * 19, 11, dir * 15, 20)
        .quadraticCurveTo(dir * 8, 12, 0, 10)
        .closePath()
        .fill({ color: GOLD_RICH, alpha: 0.96 })
        .stroke({ color: INK_BRONZE, width: 2.3 });

      // Luminous sunlit champagne-gold inner membrane
      g.poly([dir * 4, 0, dir * 18, -17, dir * 37, -19, dir * 31, -2, dir * 21, 9, dir * 8, 8])
        .fill({ color: GOLD_LIGHT, alpha: 0.88 });

      // Delicate prismatic sky-cyan & pearlescent shimmer facets (Astral Prism-Gold signature!)
      g.poly([dir * 8, -4, dir * 22, -16, dir * 34, -15, dir * 25, -2])
        .fill({ color: 0x7dd3fc, alpha: 0.42 });
      g.poly([dir * 11, 2, dir * 32, 3, dir * 20, 12])
        .fill({ color: 0xe9d5ff, alpha: 0.36 });

      // Sculpted golden wing ribs
      g.moveTo(dir * 18, -23).lineTo(dir * 38, 2)
        .moveTo(dir * 18, -23).lineTo(dir * 29, 15)
        .moveTo(dir * 15, -18).lineTo(dir * 15, 19)
        .stroke({ color: GOLD_DEEP, width: 1.5, cap: 'round' });

      // Gleaming imperial-gold leading wing bone + pure-white specular rim
      g.moveTo(0, -1)
        .lineTo(dir * 18, -23)
        .lineTo(dir * 42, -26)
        .stroke({ color: INK_BRONZE, width: 4.5, cap: 'round' });
      g.moveTo(0, -1)
        .lineTo(dir * 18, -23)
        .lineTo(dir * 42, -26)
        .stroke({ color: GOLD_BRIGHT, width: 2.5, cap: 'round' });
      g.moveTo(dir * 2, -3)
        .lineTo(dir * 18, -23)
        .lineTo(dir * 40, -25.5)
        .stroke({ color: 0xffffff, width: 1.1, cap: 'round' });
    };
    drawDivineGoldenWing(wl, -1);
    drawDivineGoldenWing(wr, 1);

    // Graceful curling golden tail tipped with a radiant golden-star plume!
    b.moveTo(-10, -16)
      .quadraticCurveTo(-27, -9, -32, -26)
      .stroke({ color: INK_BRONZE, width: 7.2, cap: 'round' });
    b.moveTo(-10, -16)
      .quadraticCurveTo(-27, -9, -32, -26)
      .stroke({ color: GOLD_RICH, width: 4.6, cap: 'round' });
    b.moveTo(-11, -16.5)
      .quadraticCurveTo(-25, -11, -30.5, -24.5)
      .stroke({ color: GOLD_LIGHT, width: 1.5, cap: 'round' });
    // Star-plume tail tip
    b.poly([-32, -26, -40, -34, -30, -33, -27, -38, -26, -26])
      .fill({ color: GOLD_BRIGHT })
      .stroke({ color: INK_BRONZE, width: 1.5 });
    b.circle(-31.5, -30.5, 2.2).fill({ color: 0xffffff });

    // Adorable tucked golden forepaws & hind paws (like the cute floating mockup dragon!)
    b.ellipse(-7, -10.5, 4.4, 3.2).fill({ color: GOLD_RICH }).stroke({ color: INK_BRONZE, width: 1.8 });
    b.ellipse(5.5, -10.5, 4.4, 3.2).fill({ color: GOLD_RICH }).stroke({ color: INK_BRONZE, width: 1.8 });
    b.ellipse(9.5, -19.5, 3.6, 2.5).fill({ color: GOLD_BRIGHT }).stroke({ color: INK_BRONZE, width: 1.6 });

    // Sunlit champagne-gold Q-style dragon body + creamy ivory segmented belly plates
    b.roundRect(-12, -32, 24, 21.5, 8.5)
      .fill({ color: GOLD_BRIGHT })
      .stroke({ color: INK_BRONZE, width: 2.2 });
    // Warm amber back shading
    b.roundRect(-10.5, -30.5, 11, 18, 5)
      .fill({ color: GOLD_RICH, alpha: 0.45 });
    // Segmented cream-gold belly scales
    b.poly([-4.5, -29, 7.5, -29, 6.2, -13, -3.2, -13])
      .fill({ color: GOLD_LIGHT })
      .stroke({ color: GOLD_DEEP, width: 1.2 });
    b.moveTo(-3.2, -24.5).lineTo(6.5, -24.5)
      .moveTo(-2.8, -20).lineTo(6.2, -20)
      .moveTo(-2.4, -15.8).lineTo(5.6, -15.8)
      .stroke({ color: GOLD_RICH, width: 1.2 });
    // Celestial star-diamond chest gem
    b.poly([1.8, -27.5, 5.8, -22, 1.8, -16.5, -2.2, -22])
      .fill({ color: 0x38bdf8 })
      .stroke({ color: 0xffffff, width: 1.3 });
    b.circle(1.8, -22, 1.8).fill({ color: 0xffffff });

    // Expressive cute-yet-regal Divine Golden Dragon Head + Swept Crown Crest Horns!
    // Swept multi-pronged crown-like golden crest horns fanning majestically back (exact mockup silhouette!)
    b.moveTo(-6, -46).quadraticCurveTo(-18, -56, -24, -64).quadraticCurveTo(-12, -54, -10.5, -45).closePath()
      .fill({ color: GOLD_LIGHT })
      .stroke({ color: INK_BRONZE, width: 1.8 });
    b.moveTo(0, -48).quadraticCurveTo(-6, -58, -10, -66).quadraticCurveTo(-2, -56, 3.5, -47.5).closePath()
      .fill({ color: GOLD_BRIGHT })
      .stroke({ color: INK_BRONZE, width: 1.7 });
    b.moveTo(6.5, -47).quadraticCurveTo(15, -56, 20, -64).quadraticCurveTo(13, -53, 11.5, -45).closePath()
      .fill({ color: GOLD_LIGHT })
      .stroke({ color: INK_BRONZE, width: 1.8 });

    // Cheek frill fins behind head
    b.poly([-9.5, -39, -16.5, -43, -13, -36, -16, -32.5, -8.5, -33])
      .fill({ color: GOLD_RICH })
      .stroke({ color: INK_BRONZE, width: 1.5 });

    // Sculpted cute golden dragon head with gentle snout
    b.moveTo(-10.5, -39)
      .quadraticCurveTo(-10, -49, 1, -49.5)
      .quadraticCurveTo(11, -49.5, 14.5, -41.5)
      .lineTo(17.5, -37.5)
      .quadraticCurveTo(17.5, -32.5, 12, -31)
      .lineTo(-6.5, -31)
      .quadraticCurveTo(-11, -33, -10.5, -39)
      .closePath()
      .fill({ color: GOLD_BRIGHT })
      .stroke({ color: INK_BRONZE, width: 2.2 });

    // Soft forehead specular gleam & smiling snout line
    b.ellipse(-1, -45, 6.2, 2.4).fill({ color: 0xffffff, alpha: 0.45 });
    b.moveTo(10.5, -34.2).quadraticCurveTo(14, -33.2, 16.2, -35.2)
      .stroke({ color: INK_BRONZE, width: 1.3, cap: 'round' });
    b.circle(15.2, -38.4, 0.9).fill({ color: INK_BRONZE });

    // Forehead celestial ruby-gold crown diamond
    b.poly([2, -53, 5.4, -47.5, 2, -43.5, -1.4, -47.5])
      .fill({ color: 0xf43f5e })
      .stroke({ color: 0xffffff, width: 1.2 });

    // Large expressive cute dark-rimmed celestial eyes with vivid double white highlights!
    b.ellipse(1.5, -40.2, 3.1, 3.5).fill({ color: 0x161224 });
    b.ellipse(9.5, -40.2, 2.8, 3.3).fill({ color: 0x161224 });
    b.ellipse(1.8, -39.2, 1.8, 1.7).fill({ color: 0x38bdf8, alpha: 0.9 });
    b.ellipse(9.8, -39.2, 1.6, 1.6).fill({ color: 0x38bdf8, alpha: 0.9 });
    b.circle(2.5, -41.6, 1.2).fill({ color: 0xffffff });
    b.circle(10.3, -41.5, 1.1).fill({ color: 0xffffff });
    b.circle(0.8, -38.6, 0.55).fill({ color: 0xffffff, alpha: 0.9 });
    b.circle(9.0, -38.6, 0.5).fill({ color: 0xffffff, alpha: 0.9 });
  }

  destroy(): void {
    this.container.destroy({ children: true });
  }
}
