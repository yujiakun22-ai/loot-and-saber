import { clamp, TWO_PI } from '../../utils/math';
import {
  cacheGetWing,
  cacheSetWing,
  type BakedRelicLayer,
  type BakedWingRelic,
  type WingGlintPoint,
} from './bakeCache';
import {
  GOLD_BRIGHT,
  GOLD_SPECULAR,
  OBSIDIAN_DEEP,
  OBSIDIAN_INK,
  OBSIDIAN_STEEL,
  createEmptyLayer,
  createWorldSurface,
  darken,
  drawDiamondStarSpark,
  drawFacetedMirGem,
  fillCiyingNeonCore,
  fillForgedObsidianPlate,
  finalizeSurface,
  hexCss,
  paintZeroFilterFillBloom,
  paintZeroFilterStrokeBloom,
  resolveCiyingStreamer,
  rgba,
  strokeIncandescentSpine,
  strokeRoyalFiligree,
  tracePoly,
  type CiyingStreamerStops,
} from './ciyingPalette';

/* ============================================================================
 * Ten-Color Ciying Razor-Crystal Blade-Wings & 8-Sword Bagua Sword-Wheel
 * (`wingPainters.ts`)
 * ============================================================================
 * - Twin Razor-Crystal Blade-Wings (`刺影刀翼`): `leftBase`/`leftBloom` extend
 *   toward -X from shoulder pivot (0, 0); `rightBase`/`rightBloom` extend toward
 *   +X from shoulder pivot (0, 0). Built with 6 sweeping crystal-razor pinions,
 *   dark-obsidian serrated dorsal frame, antique-gold dragon sockets, and blazing
 *   neon / 10-color prismatic cores matching `ref_00.jpg` & `ten_color_ciying_mir_screenshot`!
 * - `lotus` (`isHalo === true`): 8-Sword Rotating Bagua Taiji Sword-Wheel
 *   (`八卦剑轮 / 寒冰残月剑轮`) centered at (0.5, 0.5).
 * ============================================================================ */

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
  prismatic?: boolean;
}

interface PinionSpec {
  readonly rx: number;
  readonly ry: number;
  readonly tx: number;
  readonly ty: number;
  readonly halfW: number;
}

const CIYING_RAZOR_PINIONS: readonly PinionSpec[] = [
  // 1. Towering primary apex blade-pinion sweeping high above shoulder!
  { rx: 10, ry: -8, tx: 76, ty: -48, halfW: 6.8 },
  // 2. Upper-mid sweeping razor crystal blade
  { rx: 12, ry: -4, tx: 72, ty: -28, halfW: 6.2 },
  // 3. Broad horizontal battle-blade pinion
  { rx: 12, ry: 1, tx: 64, ty: -10, halfW: 5.8 },
  // 4. Mid-lower sweeping crystal pinion
  { rx: 10, ry: 6, tx: 54, ty: 8, halfW: 5.2 },
  // 5. Lower razor spur feather
  { rx: 8, ry: 11, tx: 40, ty: 24, halfW: 4.5 },
  // 6. Inner tail-spur crystal dagger
  { rx: 5, ry: 15, tx: 24, ty: 34, halfW: 3.8 },
];

function paintCiyingBladeWingSide(
  side: 'left' | 'right',
  p: WingBakeParams,
  streamer: CiyingStreamerStops,
  prismatic: boolean,
): {
  base: BakedRelicLayer;
  bloom: BakedRelicLayer;
  glints: WingGlintPoint[];
} {
  const dir = side === 'right' ? 1 : -1;
  const dpr = 3.2;
  const minX = dir === 1 ? -10 : -84;
  const maxX = dir === 1 ? 84 : 10;
  const baseSurf = createWorldSurface(minX, maxX, -56, 42, dpr);
  const bloomSurf = createWorldSurface(minX, maxX, -56, 42, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const glowStr = Math.max(0.76, p.glowIntensity);

  // Subtle variant streamer shift per wing kind when non-prismatic
  const isThunder = p.kind === 'thunder';
  const isAbyss = p.kind === 'abyss';
  const glints: WingGlintPoint[] = [];

  // Render pinions from bottom-inner (6) to top-apex (1) for authentic overlapping depth!
  for (let i = CIYING_RAZOR_PINIONS.length - 1; i >= 0; i--) {
    const pn = CIYING_RAZOR_PINIONS[i];
    const rx = dir * pn.rx;
    const ry = pn.ry;
    const tx = dir * pn.tx;
    const ty = pn.ty;

    const dx = tx - rx;
    const dy = ty - ry;
    const len = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / len;
    const uy = dy / len;
    // Normal pointing "upward" relative to pinion sweep
    const nx = -uy * dir;
    const ny = ux * dir;

    const mx = rx + dx * 0.54;
    const my = ry + dy * 0.54;

    const tracePinion = (c: CanvasRenderingContext2D) => {
      c.beginPath();
      c.moveTo(rx, ry);
      c.quadraticCurveTo(
        mx + nx * pn.halfW * 1.15,
        my + ny * pn.halfW * 1.15,
        tx,
        ty,
      );
      c.quadraticCurveTo(
        mx - nx * pn.halfW * 1.35,
        my - ny * pn.halfW * 1.35,
        rx + ux * 3,
        ry - ny * 2.5,
      );
      c.closePath();
    };

    // Dark forged steel dorsal rim backing
    fillForgedObsidianPlate(
      ctx,
      () => tracePinion(ctx),
      Math.min(rx, tx),
      Math.min(ry, ty) - 8,
      Math.max(rx, tx),
      Math.max(ry, ty) + 8,
      isAbyss ? 0x261538 : OBSIDIAN_STEEL,
      1.2,
    );

    // Luminous Ten-Color / Tier Neon Crystal Pinion Interior!
    // For prismatic wings, give each pinion a slight rainbow phase shift along its span so the whole wing fans into a 10-color prism!
    const traceInnerCrystal = (c: CanvasRenderingContext2D) => {
      c.beginPath();
      c.moveTo(rx + ux * 3, ry + uy * 3);
      c.quadraticCurveTo(
        mx + nx * pn.halfW * 0.65,
        my + ny * pn.halfW * 0.65,
        tx - ux * 1.2,
        ty - uy * 1.2,
      );
      c.quadraticCurveTo(
        mx - nx * pn.halfW * 1.12,
        my - ny * pn.halfW * 1.12,
        rx + ux * 4,
        ry - ny * 1.8,
      );
      c.closePath();
    };

    fillCiyingNeonCore(
      ctx,
      () => traceInnerCrystal(ctx),
      rx,
      ry + i * 3,
      tx,
      ty - i * 2,
      streamer,
      0.96,
    );

    // Incandescent white-gold razor spine along each crystal blade-feather
    strokeIncandescentSpine(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(rx + ux * 5, ry + uy * 5);
        ctx.lineTo(tx - ux * 1.5, ty - uy * 1.5);
      },
      i <= 1 ? 1.25 : 0.95,
      streamer.hot,
    );

    // Jagged lightning notch accent for `thunder` wings
    if (isThunder && i <= 2) {
      ctx.save();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(rx + dx * 0.3, ry + dy * 0.3);
      ctx.lineTo(mx + nx * 2.5, my + ny * 2.5);
      ctx.lineTo(rx + dx * 0.78, ry + dy * 0.78);
      ctx.stroke();
      ctx.restore();
    }

    // Zero-filter feathered optical bloom on the additive bloom surface
    paintZeroFilterFillBloom(
      bctx,
      () => traceInnerCrystal(bctx),
      streamer.primary,
      streamer.secondary,
      glowStr * (i <= 2 ? 0.95 : 0.75),
      prismatic,
    );
    if (i <= 2) {
      paintZeroFilterStrokeBloom(
        bctx,
        () => {
          bctx.beginPath();
          bctx.moveTo(rx + ux * 6, ry + uy * 6);
          bctx.lineTo(tx, ty);
        },
        streamer.primary,
        streamer.secondary,
        0xffffff,
        glowStr * 0.9,
        1.7,
        prismatic,
      );
    }
  }

  // Layer ① & ②: Arched Dark-Obsidian Serrated Dragon-Claw Wing Bone & Royal-Gold Shoulder Socket!
  const traceWingBone = (c: CanvasRenderingContext2D) =>
    tracePoly(c, [
      0,
      -3,
      dir * 14,
      -18,
      dir * 19,
      -26, // Dragon-claw horn spur!
      dir * 22,
      -19,
      dir * 42,
      -31,
      dir * 34,
      -21,
      dir * 18,
      -10,
      dir * 11,
      6,
      dir * 3,
      10,
    ]);

  fillForgedObsidianPlate(
    ctx,
    () => traceWingBone(ctx),
    Math.min(0, dir * 44),
    -32,
    Math.max(0, dir * 44),
    12,
    OBSIDIAN_DEEP,
    1.45,
  );
  strokeRoyalFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(dir * 2, -2);
      ctx.quadraticCurveTo(dir * 16, -17, dir * 39, -29);
      ctx.moveTo(dir * 4, 4);
      ctx.quadraticCurveTo(dir * 13, 0, dir * 16, -10);
    },
    1.6,
    'gold',
  );
  drawFacetedMirGem(
    ctx,
    dir * 11,
    -7,
    3.8,
    3.8,
    'diamond',
    p.glowColor || 0xff2e93,
    0,
    'gold',
    prismatic,
  );

  const sparkCol = prismatic ? 0xffffff : streamer.hot;
  drawDiamondStarSpark(bctx, dir * 74, -47, 5.6, sparkCol, 0.94);
  drawDiamondStarSpark(bctx, dir * 68, -27, 4.6, sparkCol, 0.88);
  glints.push(
    { side, x: dir * 74, y: -47, color: sparkCol, scale: 0.96 },
    { side, x: dir * 62, y: -10, color: prismatic ? 0x00f0ff : streamer.secondary, scale: 0.82 },
  );

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glints,
  };
}

function paintWarMantleHalf(
  side: 'left' | 'right',
  p: WingBakeParams,
  prismatic: boolean,
): {
  base: BakedRelicLayer;
  bloom: BakedRelicLayer;
  glints: WingGlintPoint[];
} {
  const dir = side === 'right' ? 1 : -1;
  const isRoyal = p.kind === 'royal_gold' || p.rarityRank >= 3;
  const dpr = 3.2;
  const minX = dir === 1 ? -6 : -36;
  const maxX = dir === 1 ? 36 : 6;
  const baseSurf = createWorldSurface(minX, maxX, -12, 54, dpr);
  const bloomSurf = createWorldSurface(minX, maxX, -12, 54, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;

  const pri = isRoyal ? p.primaryColor || 0xb91c1c : p.primaryColor || 0x334155;

  const traceCape = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(0, -4);
    c.lineTo(dir * 16, -2);
    c.quadraticCurveTo(dir * 28, 22, dir * 30, 46);
    c.lineTo(dir * 18, 41);
    c.lineTo(dir * 10, 48);
    c.lineTo(0, 42);
    c.closePath();
  };

  ctx.save();
  traceCape(ctx);
  const cg = ctx.createLinearGradient(0, -4, dir * 26, 48);
  cg.addColorStop(0.0, hexCss(pri));
  cg.addColorStop(0.65, hexCss(darken(pri, 0.38)));
  cg.addColorStop(1.0, hexCss(OBSIDIAN_INK));
  ctx.fillStyle = cg;
  ctx.fill();
  ctx.strokeStyle = hexCss(OBSIDIAN_INK);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  if (isRoyal) {
    strokeRoyalFiligree(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(dir * 15, -1);
        ctx.quadraticCurveTo(dir * 26, 22, dir * 28, 44);
        ctx.lineTo(dir * 18, 40);
        ctx.lineTo(dir * 10, 46);
      },
      1.6,
      'gold',
    );
    drawFacetedMirGem(ctx, dir * 10, 1, 3.2, 3.2, 'diamond', p.glowColor || GOLD_BRIGHT, 0, 'gold', prismatic);
    paintZeroFilterStrokeBloom(
      bctx,
      () => {
        bctx.beginPath();
        bctx.moveTo(dir * 15, 0);
        bctx.quadraticCurveTo(dir * 26, 22, dir * 28, 44);
      },
      p.glowColor || GOLD_BRIGHT,
      GOLD_SPECULAR,
      0xffffff,
      Math.max(0.45, p.glowIntensity * 0.7),
      1.6,
      prismatic,
    );
  }

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glints: isRoyal
      ? [{ side, x: dir * 10, y: 1, color: GOLD_SPECULAR, scale: 0.72 }]
      : [],
  };
}

/**
 * 8-Sword Rotating Bagua Taiji Sword-Wheel (`八卦剑轮 / 寒冰残月剑轮` — Spec Sheet Top-3 & Row 2 #7!)
 */
function paintBaguaTaijiSwordWheel(
  p: WingBakeParams,
  streamer: CiyingStreamerStops,
  prismatic: boolean,
): BakedWingRelic {
  const dpr = 3.2;
  const R = 54;
  const baseSurf = createWorldSurface(-R, R, -R, R, dpr);
  const bloomSurf = createWorldSurface(-R, R, -R, R, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const glowStr = Math.max(0.85, p.glowIntensity);

  // Outer & inner golden Bagua octagonal/circular rings
  strokeRoyalFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.arc(0, 0, 31, 0, TWO_PI);
      ctx.moveTo(22, 0);
      ctx.arc(0, 0, 22, 0, TWO_PI);
    },
    1.65,
    'gold',
  );

  // 8 Bagua Trigram bars (`☰☱☲☳☴☵☶☷`) between inner & outer rings
  ctx.save();
  ctx.strokeStyle = rgba(GOLD_SPECULAR, 0.88);
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TWO_PI + Math.PI / 8;
    ctx.save();
    ctx.rotate(a);
    for (let bar = 0; bar < 3; bar++) {
      const rx = 24.2 + bar * 2.1;
      const broken = ((i >> bar) & 1) === 1;
      ctx.beginPath();
      if (broken) {
        ctx.moveTo(rx, -3.4);
        ctx.lineTo(rx, -0.8);
        ctx.moveTo(rx, 0.8);
        ctx.lineTo(rx, 3.4);
      } else {
        ctx.moveTo(rx, -3.4);
        ctx.lineTo(rx, 3.4);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();

  // Central Yin-Yang Taiji Seal (visible behind shoulder halo & prominent in 144×144 icon!)
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, TWO_PI);
  ctx.fillStyle = hexCss(OBSIDIAN_DEEP);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 11, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.arc(0, 5.5, 5.5, Math.PI * 0.5, -Math.PI * 0.5);
  ctx.arc(0, -5.5, 5.5, Math.PI * 0.5, -Math.PI * 0.5, true);
  ctx.closePath();
  ctx.fillStyle = hexCss(GOLD_SPECULAR);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -5.5, 1.8, 0, TWO_PI);
  ctx.fillStyle = hexCss(GOLD_SPECULAR);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 5.5, 1.8, 0, TWO_PI);
  ctx.fillStyle = hexCss(OBSIDIAN_DEEP);
  ctx.fill();
  strokeRoyalFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.arc(0, 0, 11.4, 0, TWO_PI);
    },
    1.3,
    'gold',
  );
  ctx.restore();

  // 8 Outward-Radiating Ten-Color / Ice-Jade Spirit Swords!
  const swordColors = [
    0x00f0ff,
    0xffd700,
    0x10f59a,
    0xff2e63,
    0x00f0ff,
    0xff8c00,
    0xa855f7,
    0xffe600,
  ];
  const glints: WingGlintPoint[] = [];

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TWO_PI - Math.PI * 0.5;
    const swordCol = prismatic
      ? swordColors[i]
      : i % 2 === 0
        ? streamer.primary
        : GOLD_BRIGHT;

    ctx.save();
    ctx.rotate(a);

    // Spirit-sword hilt & lotus guard at r = 27..31
    strokeRoyalFiligree(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(26, 0);
        ctx.lineTo(31, 0);
        ctx.moveTo(30.5, -4.5);
        ctx.lineTo(32, 0);
        ctx.lineTo(30.5, 4.5);
      },
      1.35,
      'gold',
    );

    // Spirit-sword crystal blade from r = 31 to r = 50
    const traceSword = (c: CanvasRenderingContext2D) =>
      tracePoly(c, [31.5, -2.5, 45, -2.1, 50.5, 0, 45, 2.1, 31.5, 2.5]);

    fillForgedObsidianPlate(ctx, () => traceSword(ctx), 31, -3, 51, 3, OBSIDIAN_STEEL, 0.95);
    fillCiyingNeonCore(
      ctx,
      () => tracePoly(ctx, [32.2, -1.6, 45, -1.3, 49.8, 0, 45, 1.3, 32.2, 1.6]),
      32,
      -2,
      50,
      2,
      {
        deep: darken(swordCol, 0.5),
        primary: swordCol,
        secondary: GOLD_BRIGHT,
        hot: 0xffffff,
        prismatic: false,
      },
      1,
    );
    strokeIncandescentSpine(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(33, 0);
        ctx.lineTo(49.2, 0);
      },
      0.85,
      swordCol,
    );
    ctx.restore();

    // Bloom on each sword & outer Bagua ring
    bctx.save();
    bctx.rotate(a);
    paintZeroFilterStrokeBloom(
      bctx,
      () => {
        bctx.beginPath();
        bctx.moveTo(32, 0);
        bctx.lineTo(50, 0);
      },
      swordCol,
      0xffffff,
      0xffffff,
      glowStr * 0.85,
      1.6,
      prismatic,
    );
    bctx.restore();

    if (i % 2 === 0) {
      glints.push({
        side: 'halo',
        x: Math.cos(a) * 49.5,
        y: Math.sin(a) * 49.5,
        color: prismatic ? 0xffffff : swordCol,
        scale: 0.84,
      });
    }
  }

  paintZeroFilterStrokeBloom(
    bctx,
    () => {
      bctx.beginPath();
      bctx.arc(0, 0, 31, 0, TWO_PI);
    },
    streamer.primary,
    GOLD_BRIGHT,
    0xffffff,
    glowStr * 0.72,
    1.5,
    prismatic,
  );

  const empty = createEmptyLayer();
  return {
    leftBase: empty,
    leftBloom: createEmptyLayer(),
    rightBase: createEmptyLayer(),
    rightBloom: createEmptyLayer(),
    isHalo: true,
    haloBase: finalizeSurface(baseSurf),
    haloBloom: finalizeSurface(bloomSurf),
    glintPoints: glints,
  };
}

/**
 * Public cached entry point for all Ten-Color Ciying Wings & 8-Sword Bagua Sword-Wheels.
 */
export function getBakedWingRelic(params: WingBakeParams): BakedWingRelic {
  const prismatic = Boolean(params.prismatic);
  const key = [
    'ciying_wng',
    params.kind,
    prismatic ? 'prism' : 'solid',
    params.primaryColor & 0xffffff,
    params.secondaryColor & 0xffffff,
    params.glowColor & 0xffffff,
    Math.round(clamp(params.glowIntensity, 0, 2) * 20),
    params.rarityRank,
  ].join('|');

  const cached = cacheGetWing(key);
  if (cached) return cached;

  const streamer = resolveCiyingStreamer({
    motif: params.kind,
    rarityRank: params.rarityRank,
    primaryColor: params.primaryColor,
    secondaryColor: params.secondaryColor,
    glowColor: params.glowColor,
    prismatic,
  });

  let baked: BakedWingRelic;
  if (params.kind === 'lotus') {
    baked = paintBaguaTaijiSwordWheel(params, streamer, prismatic);
  } else if (params.kind === 'cloth' || params.kind === 'royal_gold') {
    const left = paintWarMantleHalf('left', params, prismatic);
    const right = paintWarMantleHalf('right', params, prismatic);
    baked = {
      leftBase: left.base,
      leftBloom: left.bloom,
      rightBase: right.base,
      rightBloom: right.bloom,
      isHalo: false,
      glintPoints: [...left.glints, ...right.glints],
    };
  } else {
    const left = paintCiyingBladeWingSide('left', params, streamer, prismatic);
    const right = paintCiyingBladeWingSide('right', params, streamer, prismatic);
    baked = {
      leftBase: left.base,
      leftBloom: left.bloom,
      rightBase: right.base,
      rightBloom: right.bloom,
      isHalo: false,
      glintPoints: [...left.glints, ...right.glints],
    };
  }

  cacheSetWing(key, baked);
  return baked;
}
