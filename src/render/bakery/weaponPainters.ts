import type { WeaponArchetype } from '../../types';
import { clamp, TWO_PI } from '../../utils/math';
import {
  cacheGetPair,
  cacheSetPair,
  type BakedRelicPair,
  type GlintPoint,
} from './bakeCache';
import {
  GOLD_ANTIQUE,
  GOLD_BRIGHT,
  OBSIDIAN_DEEP,
  OBSIDIAN_STEEL,
  carveBloomInterior,
  createWorldSurface,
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
 * Ten-Color Ciying Weapon Painters (`weaponPainters.ts`)
 * ============================================================================
 * Bakes all 7 WeaponArchetypes + Signature Reaper Scythe at commanding 1.25x–1.45x
 * Legend of Mir Warlord proportions using the 4-Layer Zero-Filter Ciying Recipe:
 *   - Oriented along +X with hand grip pivot at (0, 0) (`doublesaber` centered at (0, 0)).
 *   - Jagged dark-obsidian thorn spine (`暗钢锯齿棘刺刀脊`)
 *   - Antique-gold dragon-fang crossguard & faceted heart/diamond gems
 *   - Hollowed neon / 10-color prismatic streamer core (`镂空十彩流光核心`)
 *   - Incandescent white-gold edge core & diamond star-sparks.
 * ============================================================================ */

export interface WeaponBakeParams {
  archetype: WeaponArchetype;
  motif: string;
  modelId: string;
  primaryColor: number;
  secondaryColor: number;
  glowColor: number;
  glowIntensity: number;
  rarityRank: number;
  isPlasma: boolean;
  lengthScale: number;
  prismatic?: boolean;
}

function isPrismaticWeapon(p: WeaponBakeParams): boolean {
  if (p.prismatic) return true;
  const tag = `${p.motif} ${p.modelId}`.toLowerCase();
  return (
    tag.includes('dragon_sovereign') ||
    tag.includes('kaitian') ||
    tag.includes('prismatic')
  );
}

function isScytheVariant(p: WeaponBakeParams): boolean {
  const tag = `${p.motif} ${p.modelId}`.toLowerCase();
  return tag.includes('scythe') || tag.includes('abyss_reaper');
}

function drawMirDragonHilt(
  ctx: CanvasRenderingContext2D,
  gripBackX: number,
  guardX: number,
  guardSpanY: number,
  gemColor: number,
  prismatic: boolean,
  isSilver: boolean,
): void {
  const metal = isSilver ? 'silver' : 'gold';
  // Wrapped obsidian-leather warlord grip
  fillForgedObsidianPlate(
    ctx,
    () => {
      ctx.beginPath();
      ctx.roundRect(gripBackX, -2.8, guardX - gripBackX, 5.6, 1.8);
    },
    gripBackX,
    -3,
    guardX,
    3,
    0x1e2436,
    1.2,
  );
  // Criss-cross gold grip bindings
  ctx.save();
  ctx.strokeStyle = hexCss(isSilver ? 0xcbd5e1 : GOLD_ANTIQUE);
  ctx.lineWidth = 1.0;
  for (let gx = gripBackX + 3.5; gx < guardX - 2.5; gx += 4.2) {
    ctx.beginPath();
    ctx.moveTo(gx, -2.5);
    ctx.lineTo(gx + 2.0, 2.5);
    ctx.stroke();
  }
  ctx.restore();

  // Spiked claw pommel
  const tracePommel = () =>
    tracePoly(ctx, [
      gripBackX + 0.5,
      -3.8,
      gripBackX - 6.5,
      0,
      gripBackX + 0.5,
      3.8,
      gripBackX + 2.8,
      0,
    ]);
  fillForgedObsidianPlate(ctx, tracePommel, gripBackX - 7, -4, gripBackX + 3, 4, OBSIDIAN_STEEL, 1.1);
  strokeRoyalFiligree(ctx, tracePommel, 1.2, metal);

  // Swept jagged Ciying dragon-wing crossguard
  const traceGuard = () => {
    ctx.beginPath();
    ctx.moveTo(guardX - 2.5, -3.5);
    ctx.quadraticCurveTo(guardX + 1.5, -guardSpanY * 0.72, guardX + 8.5, -guardSpanY);
    ctx.lineTo(guardX + 5.2, -guardSpanY * 0.42);
    ctx.lineTo(guardX + 11.2, -3.2);
    ctx.lineTo(guardX + 11.2, 3.2);
    ctx.lineTo(guardX + 5.2, guardSpanY * 0.42);
    ctx.lineTo(guardX + 8.5, guardSpanY);
    ctx.quadraticCurveTo(guardX + 1.5, guardSpanY * 0.72, guardX - 2.5, 3.5);
    ctx.closePath();
  };
  fillForgedObsidianPlate(
    ctx,
    traceGuard,
    guardX - 3,
    -guardSpanY,
    guardX + 12,
    guardSpanY,
    OBSIDIAN_DEEP,
    1.3,
  );
  strokeRoyalFiligree(ctx, traceGuard, 1.55, metal);
  drawFacetedMirGem(ctx, guardX + 4.4, 0, 4.4, 3.4, 'heart', gemColor, 0, metal, prismatic);
}

/* ============================================================================
 * 1. GREATSWORD (`十彩刺影之刃 / 刺影斩龙刀 / 开天屠龙`)
 * ============================================================================ */
function paintCiyingGreatsword(
  p: WeaponBakeParams,
  streamer: CiyingStreamerStops,
  prismatic: boolean,
): BakedRelicPair {
  const L = 74 * clamp(p.lengthScale, 0.95, 1.6);
  const dpr = 3.4;
  const baseSurf = createWorldSurface(-26, L + 16, -24, 24, dpr);
  const bloomSurf = createWorldSurface(-26, L + 16, -24, 24, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const isLowTier = p.rarityRank <= 1 && p.glowIntensity < 0.25;
  const glowStr = Math.max(isLowTier ? 0.12 : 0.72, p.glowIntensity);

  // Outer jagged Ciying greatsword silhouette (Spec Sheet top-right cross-section!)
  const traceOuterBlade = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(8, -7.2);
    // Serrated dorsal dark-steel thorn hooks (`暗钢锯齿棘刺背`)
    c.lineTo(L * 0.22, -10.8);
    c.lineTo(L * 0.2, -6.6);
    c.lineTo(L * 0.44, -12.2);
    c.lineTo(L * 0.41, -7.2);
    c.lineTo(L * 0.68, -13.0);
    c.lineTo(L * 0.64, -7.8);
    c.lineTo(L * 0.85, -9.8);
    // Broad razor-beveled spear-cleaver tip
    c.lineTo(L, 0);
    // Sweeping lower razor cutting edge with twin fang notches
    c.lineTo(L * 0.78, 10.6);
    c.lineTo(L * 0.56, 8.2);
    c.lineTo(L * 0.59, 11.4);
    c.lineTo(L * 0.32, 7.8);
    c.lineTo(L * 0.34, 10.4);
    c.lineTo(8, 7.2);
    c.closePath();
  };

  // Layer ①: Forged obsidian-steel serrated outer blade frame
  fillForgedObsidianPlate(
    ctx,
    () => traceOuterBlade(ctx),
    8,
    -13,
    L,
    12,
    isLowTier ? 0x64748b : OBSIDIAN_STEEL,
    1.5,
  );

  // Layer ③: Wide hollowed Neon / Ten-Color Prismatic Streamer Core (`霓虹渐变流光层`)
  const traceHollowCore = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(13, -3.4);
    c.lineTo(L * 0.74, -5.2);
    c.lineTo(L * 0.94, 0);
    c.lineTo(L * 0.74, 5.2);
    c.lineTo(13, 3.4);
    c.closePath();
  };

  if (!isLowTier) {
    fillCiyingNeonCore(ctx, () => traceHollowCore(ctx), 13, -5, L * 0.95, 5, streamer, 1);

    // Lower razor edge luminous plasma bevel
    fillCiyingNeonCore(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(14, 6.0);
        ctx.lineTo(L * 0.78, 9.6);
        ctx.lineTo(L, 0);
        ctx.lineTo(L * 0.85, -8.6);
        ctx.lineTo(L * 0.93, 0);
        ctx.lineTo(L * 0.75, 6.8);
        ctx.lineTo(14, 4.4);
        ctx.closePath();
      },
      14,
      0,
      L,
      9,
      streamer,
      0.92,
    );
  }

  // Layer ②: Antique-gold dragon-rib filigree braces & dark-steel spine bridge
  strokeRoyalFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(12, -4.0);
      ctx.lineTo(L * 0.74, -5.6);
      ctx.moveTo(12, 4.0);
      ctx.lineTo(L * 0.74, 5.6);
    },
    1.25,
    isLowTier ? 'silver' : 'gold',
  );

  // Layer ④: Incandescent white-gold center filament & tip gleam (`白金流光核心`)
  if (!isLowTier) {
    strokeIncandescentSpine(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.lineTo(L * 0.97, 0);
      },
      1.35,
      streamer.hot,
    );
  }

  // Dragon-fang crossguard + grip centered at hand pivot (0, 0)
  drawMirDragonHilt(
    ctx,
    -16,
    4.5,
    15.5,
    p.glowColor || 0xff2e63,
    prismatic,
    isLowTier,
  );

  // Zero-filter volumetric bloom layer
  const glints: GlintPoint[] = [];
  if (!isLowTier) {
    paintZeroFilterFillBloom(
      bctx,
      () => traceHollowCore(bctx),
      streamer.primary,
      streamer.secondary,
      glowStr * 0.92,
      prismatic,
    );
    paintZeroFilterStrokeBloom(
      bctx,
      () => {
        bctx.beginPath();
        bctx.moveTo(14, 0);
        bctx.lineTo(L, 0);
        bctx.moveTo(L * 0.45, 7.8);
        bctx.lineTo(L * 0.78, 10.2);
        bctx.lineTo(L, 0);
        bctx.lineTo(L * 0.85, -9.4);
      },
      streamer.primary,
      streamer.secondary,
      0xffffff,
      glowStr,
      2.2,
      prismatic,
    );
    // Keep dark-steel dorsal thorns crisp!
    carveBloomInterior(
      bctx,
      () =>
        tracePoly(bctx, [
          10,
          -6.2,
          L * 0.68,
          -12.2,
          L * 0.65,
          -6.0,
          10,
          -4.5,
        ]),
      0.55,
    );

    const sparkCol = prismatic ? 0xffffff : streamer.hot;
    drawDiamondStarSpark(bctx, L * 0.92, 0, 6.2, sparkCol, 0.96);
    drawDiamondStarSpark(bctx, L * 0.52, 0, 4.5, sparkCol, 0.86);
    glints.push(
      { x: L * 0.93, y: 0, color: sparkCol, scale: 1.05 },
      { x: L * 0.52, y: 0, color: prismatic ? 0x00f0ff : streamer.secondary, scale: 0.82 },
      { x: 9.0, y: 0, color: 0xfff7d1, scale: 0.74 },
    );
  }

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: glints,
  };
}

/* ============================================================================
 * 1B. REAPER SCYTHE (`绿毒刺影魔镰 / 浴血刺影魔镰`)
 * ============================================================================ */
function paintCiyingScythe(
  p: WeaponBakeParams,
  streamer: CiyingStreamerStops,
  prismatic: boolean,
): BakedRelicPair {
  const L = 72 * clamp(p.lengthScale, 0.95, 1.55);
  const dpr = 3.4;
  const baseSurf = createWorldSurface(-26, L + 16, -24, 44, dpr);
  const bloomSurf = createWorldSurface(-26, L + 16, -24, 44, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const glowStr = Math.max(0.8, p.glowIntensity);

  // Forged dark-obsidian polearm shaft along +X
  fillForgedObsidianPlate(
    ctx,
    () => {
      ctx.beginPath();
      ctx.roundRect(-20, -2.4, L * 0.86 + 20, 4.8, 2.0);
    },
    -20,
    -3,
    L * 0.86,
    3,
    OBSIDIAN_STEEL,
    1.3,
  );
  for (let bx = -10; bx <= L * 0.62; bx += 16) {
    strokeRoyalFiligree(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(bx, -3.0);
        ctx.lineTo(bx + 2.5, 3.0);
      },
      1.5,
      'gold',
    );
  }

  // Wicked serrated reaper crescent curving downward (+Y) from shaft head
  const headX = L * 0.78;
  const traceCrescent = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(headX - 8, -12);
    c.quadraticCurveTo(headX + 14, -15, L + 8, -4);
    c.quadraticCurveTo(L + 2, 20, headX - 10, 38);
    c.quadraticCurveTo(headX - 2, 18, headX - 6, 4);
    c.closePath();
  };
  fillForgedObsidianPlate(ctx, () => traceCrescent(ctx), headX - 12, -16, L + 8, 38, OBSIDIAN_DEEP, 1.5);

  const traceCore = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(headX - 2, -6);
    c.quadraticCurveTo(L + 3, -5, L + 2, 2);
    c.quadraticCurveTo(headX + 10, 18, headX - 8, 34);
    c.quadraticCurveTo(headX + 2, 15, headX - 2, -6);
    c.closePath();
  };
  fillCiyingNeonCore(ctx, () => traceCore(ctx), headX - 8, -6, L + 4, 34, streamer, 1);
  strokeRoyalFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(headX - 8, -10);
      ctx.lineTo(headX + 6, 4);
    },
    1.8,
    'gold',
  );
  drawFacetedMirGem(ctx, headX, -2, 4.5, 4.5, 'diamond', p.glowColor || 0xa855f7, 0, 'gold', prismatic);

  paintZeroFilterStrokeBloom(
    bctx,
    () => traceCore(bctx),
    streamer.primary,
    streamer.secondary,
    0xffffff,
    glowStr,
    2.2,
    prismatic,
  );
  const sparkCol = prismatic ? 0xffffff : streamer.hot;
  drawDiamondStarSpark(bctx, headX - 8, 34, 6.0, sparkCol, 0.95);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [
      { x: headX - 8, y: 34, color: sparkCol, scale: 1.0 },
      { x: headX, y: -2, color: sparkCol, scale: 0.8 },
    ],
  };
}

/* ============================================================================
 * 2. SABER (`刺影裁决刃 / 冥王刺影斩 / 十彩至尊裁决`)
 * ============================================================================ */
function paintCiyingSaber(
  p: WeaponBakeParams,
  streamer: CiyingStreamerStops,
  prismatic: boolean,
): BakedRelicPair {
  const L = 64 * clamp(p.lengthScale, 0.95, 1.55);
  const dpr = 3.4;
  const baseSurf = createWorldSurface(-22, L + 14, -20, 20, dpr);
  const bloomSurf = createWorldSurface(-22, L + 14, -20, 20, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const isLowTier = p.rarityRank <= 1 && !p.isPlasma && p.glowIntensity < 0.25;
  const glowStr = Math.max(isLowTier ? 0.1 : 0.75, p.glowIntensity);

  // Heavy curved Legend of Mir Judgement / Ciying Scimitar-Saber silhouette (Spec Sheet Row 1 #1)
  const traceSaber = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(7, -5.2);
    c.lineTo(L * 0.3, -8.5);
    c.lineTo(L * 0.28, -5.4);
    c.lineTo(L * 0.58, -9.8);
    c.lineTo(L * 0.55, -6.0);
    c.lineTo(L * 0.84, -9.2);
    c.lineTo(L, -2.5);
    c.quadraticCurveTo(L * 0.84, 8.8, L * 0.5, 7.6);
    c.lineTo(7, 5.4);
    c.closePath();
  };

  fillForgedObsidianPlate(
    ctx,
    () => traceSaber(ctx),
    7,
    -10,
    L,
    9,
    isLowTier ? 0x64748b : OBSIDIAN_STEEL,
    1.4,
  );

  const traceNeonEdge = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.moveTo(11, -1.2);
    c.lineTo(L * 0.8, -3.2);
    c.lineTo(L, -2.5);
    c.quadraticCurveTo(L * 0.84, 8.2, L * 0.5, 6.8);
    c.lineTo(11, 4.4);
    c.closePath();
  };

  if (!isLowTier) {
    fillCiyingNeonCore(ctx, () => traceNeonEdge(ctx), 11, -3, L, 8, streamer, 1);
    strokeIncandescentSpine(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(13, 1.8);
        ctx.quadraticCurveTo(L * 0.68, 4.2, L - 1, -2.2);
      },
      1.25,
      streamer.hot,
    );
  }

  strokeRoyalFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(11, -2.0);
      ctx.lineTo(L * 0.78, -3.8);
    },
    1.2,
    isLowTier ? 'silver' : 'gold',
  );

  drawMirDragonHilt(ctx, -14, 4, 12.5, p.glowColor || 0xff8c00, prismatic, isLowTier);

  const glints: GlintPoint[] = [];
  if (!isLowTier) {
    paintZeroFilterFillBloom(
      bctx,
      () => traceNeonEdge(bctx),
      streamer.primary,
      streamer.secondary,
      glowStr * 0.9,
      prismatic,
    );
    paintZeroFilterStrokeBloom(
      bctx,
      () => {
        bctx.beginPath();
        bctx.moveTo(12, 4.2);
        bctx.quadraticCurveTo(L * 0.8, 7.8, L, -2.5);
      },
      streamer.primary,
      streamer.secondary,
      0xffffff,
      glowStr,
      2.0,
      prismatic,
    );
    const sparkCol = prismatic ? 0xffffff : streamer.hot;
    drawDiamondStarSpark(bctx, L - 2, -2.2, 5.6, sparkCol, 0.95);
    glints.push(
      { x: L - 2, y: -2.2, color: sparkCol, scale: 0.96 },
      { x: 8.5, y: 0, color: 0xfff7d1, scale: 0.7 },
    );
  }

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: glints,
  };
}

/* ============================================================================
 * 3. DOUBLESABER (`刺影狂雷双刃 / 黄金耀阳双斩刃`)
 * ============================================================================ */
function paintCiyingDoublesaber(
  p: WeaponBakeParams,
  streamer: CiyingStreamerStops,
  prismatic: boolean,
): BakedRelicPair {
  const halfL = 52 * clamp(p.lengthScale, 0.95, 1.5);
  const dpr = 3.4;
  const baseSurf = createWorldSurface(-halfL - 12, halfL + 12, -20, 20, dpr);
  const bloomSurf = createWorldSurface(-halfL - 12, halfL + 12, -20, 20, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const glowStr = Math.max(0.82, p.glowIntensity);

  // Twin symmetrical S-curved Ciying thunder-glaive blades along +X and -X
  for (const dir of [-1, 1] as const) {
    const sy = dir; // S-curve rotational symmetry for whirling cyclone feel!
    const traceHalf = (c: CanvasRenderingContext2D) => {
      c.beginPath();
      c.moveTo(dir * 8, -4.5 * sy);
      c.lineTo(dir * halfL * 0.45, -10.5 * sy);
      c.lineTo(dir * halfL * 0.42, -6.2 * sy);
      c.lineTo(dir * halfL * 0.76, -11.2 * sy);
      c.lineTo(dir * halfL, -1.5 * sy);
      c.quadraticCurveTo(dir * halfL * 0.75, 8.8 * sy, dir * halfL * 0.35, 6.2 * sy);
      c.lineTo(dir * 8, 4.2 * sy);
      c.closePath();
    };
    fillForgedObsidianPlate(ctx, () => traceHalf(ctx), -halfL, -12, halfL, 12, OBSIDIAN_STEEL, 1.35);

    const traceCore = (c: CanvasRenderingContext2D) => {
      c.beginPath();
      c.moveTo(dir * 11, -1.0 * sy);
      c.lineTo(dir * halfL * 0.78, -5.2 * sy);
      c.lineTo(dir * halfL, -1.5 * sy);
      c.quadraticCurveTo(dir * halfL * 0.72, 7.6 * sy, dir * 11, 3.4 * sy);
      c.closePath();
    };
    fillCiyingNeonCore(ctx, () => traceCore(ctx), dir * 11, -6, dir * halfL, 8, streamer, 1);
    strokeIncandescentSpine(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(dir * 12, 1.2 * sy);
        ctx.quadraticCurveTo(dir * halfL * 0.65, 3.8 * sy, dir * (halfL - 1), -1.4 * sy);
      },
      1.2,
      streamer.hot,
    );

    paintZeroFilterStrokeBloom(
      bctx,
      () => traceCore(bctx),
      streamer.primary,
      streamer.secondary,
      0xffffff,
      glowStr,
      1.9,
      prismatic,
    );
  }

  // Central sculpted jeweled hand-grip & twin crescent knuckle-guards at (0, 0)
  fillForgedObsidianPlate(
    ctx,
    () => {
      ctx.beginPath();
      ctx.roundRect(-9.5, -3.4, 19, 6.8, 2.5);
    },
    -10,
    -4,
    10,
    4,
    OBSIDIAN_DEEP,
    1.3,
  );
  strokeRoyalFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(-9, -6.5);
      ctx.quadraticCurveTo(0, -11, 9, -6.5);
      ctx.moveTo(-9, 6.5);
      ctx.quadraticCurveTo(0, 11, 9, 6.5);
    },
    1.6,
    'gold',
  );
  drawFacetedMirGem(ctx, 0, 0, 4.6, 4.6, 'octagon', p.glowColor || 0x00f0ff, 0, 'gold', prismatic);

  const sparkCol = prismatic ? 0xffffff : streamer.hot;
  drawDiamondStarSpark(bctx, halfL - 2, -1.5, 5.4, sparkCol, 0.95);
  drawDiamondStarSpark(bctx, -halfL + 2, 1.5, 5.4, sparkCol, 0.95);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [
      { x: halfL - 2, y: -1.5, color: sparkCol, scale: 0.95 },
      { x: -halfL + 2, y: 1.5, color: sparkCol, scale: 0.95 },
      { x: 0, y: 0, color: 0xfff7d1, scale: 0.72 },
    ],
  };
}

/* ============================================================================
 * 4. HAMMER (`紫雷尖刺战锤 / 紫霞刺影神锤`)
 * ============================================================================ */
function paintCiyingHammer(
  p: WeaponBakeParams,
  streamer: CiyingStreamerStops,
  prismatic: boolean,
): BakedRelicPair {
  const L = 58 * clamp(p.lengthScale, 0.95, 1.45);
  const dpr = 3.4;
  const baseSurf = createWorldSurface(-22, L + 20, -28, 28, dpr);
  const bloomSurf = createWorldSurface(-22, L + 20, -28, 28, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const isLowTier = p.rarityRank <= 1 && p.glowIntensity < 0.25;
  const glowStr = Math.max(isLowTier ? 0.1 : 0.78, p.glowIntensity);

  // Heavy iron-gold shaft
  fillForgedObsidianPlate(
    ctx,
    () => {
      ctx.beginPath();
      ctx.roundRect(-16, -2.6, L + 10, 5.2, 1.8);
    },
    -16,
    -3,
    L,
    3,
    OBSIDIAN_STEEL,
    1.3,
  );
  for (let gx = -10; gx <= L * 0.58; gx += 11) {
    strokeRoyalFiligree(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(gx, -3);
        ctx.lineTo(gx + 2, 3);
      },
      1.4,
      isLowTier ? 'silver' : 'gold',
    );
  }

  // Massive jagged double-faced Ciying warhammer head (Spec Sheet Row 1 #4)
  const hx = L * 0.74;
  const traceHead = (c: CanvasRenderingContext2D) =>
    tracePoly(c, [
      hx - 10,
      -17,
      hx - 4,
      -21,
      hx + 4,
      -21,
      hx + 10,
      -17,
      hx + 12,
      -7,
      L + 13,
      0, // Armor-piercing forward spike!
      hx + 12,
      7,
      hx + 10,
      17,
      hx + 4,
      21,
      hx - 4,
      21,
      hx - 10,
      17,
      hx - 8,
      0,
    ]);

  fillForgedObsidianPlate(
    ctx,
    () => traceHead(ctx),
    hx - 12,
    -22,
    L + 13,
    22,
    isLowTier ? 0x64748b : OBSIDIAN_DEEP,
    1.6,
  );

  // Twin hollowed neon thunder cells inside hammer faces
  const traceCells = (c: CanvasRenderingContext2D) => {
    tracePoly(c, [hx - 5, -15, hx + 5, -15, hx + 7, -6, hx - 4, -6]);
    c.moveTo(hx - 5, 15);
    c.lineTo(hx + 5, 15);
    c.lineTo(hx + 7, 6);
    c.lineTo(hx - 4, 6);
    c.closePath();
  };
  if (!isLowTier) {
    fillCiyingNeonCore(ctx, () => traceCells(ctx), hx - 6, -16, hx + 8, 16, streamer, 1);
  }

  strokeRoyalFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.roundRect(hx - 9.5, -18, 19, 36, 3);
    },
    1.55,
    isLowTier ? 'silver' : 'gold',
  );
  drawFacetedMirGem(ctx, hx, 0, 4.8, 4.8, 'octagon', p.glowColor || 0xa855f7, 0, 'gold', prismatic);

  const glints: GlintPoint[] = [];
  if (!isLowTier) {
    paintZeroFilterFillBloom(
      bctx,
      () => traceCells(bctx),
      streamer.primary,
      streamer.secondary,
      glowStr,
      prismatic,
    );
    paintZeroFilterStrokeBloom(
      bctx,
      () => {
        bctx.beginPath();
        bctx.moveTo(hx, -19);
        bctx.lineTo(hx, 19);
        bctx.moveTo(hx + 8, 0);
        bctx.lineTo(L + 12, 0);
      },
      streamer.primary,
      streamer.secondary,
      0xffffff,
      glowStr,
      2.0,
      prismatic,
    );
    const sparkCol = prismatic ? 0xffffff : streamer.hot;
    drawDiamondStarSpark(bctx, hx, -13, 5.2, sparkCol, 0.92);
    drawDiamondStarSpark(bctx, L + 11, 0, 5.2, sparkCol, 0.94);
    glints.push(
      { x: L + 11, y: 0, color: sparkCol, scale: 0.94 },
      { x: hx, y: -13, color: sparkCol, scale: 0.85 },
    );
  }

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: glints,
  };
}

/* ============================================================================
 * 5. STAFF (`十彩龙晶魂杖 / 嗜魂镇天法杖`)
 * ============================================================================ */
function paintCiyingStaff(
  p: WeaponBakeParams,
  streamer: CiyingStreamerStops,
  prismatic: boolean,
): BakedRelicPair {
  const L = 64 * clamp(p.lengthScale, 0.95, 1.45);
  const dpr = 3.4;
  const baseSurf = createWorldSurface(-24, L + 18, -24, 24, dpr);
  const bloomSurf = createWorldSurface(-24, L + 18, -24, 24, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const glowStr = Math.max(0.68, p.glowIntensity);

  // Sculpted obsidian-gold mage staff shaft
  fillForgedObsidianPlate(
    ctx,
    () => {
      ctx.beginPath();
      ctx.roundRect(-20, -2.2, L * 0.74 + 20, 4.4, 1.8);
    },
    -20,
    -2.5,
    L * 0.74,
    2.5,
    OBSIDIAN_STEEL,
    1.2,
  );
  strokeRoyalFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(L * 0.7, 0);
    },
    1.1,
    'gold',
  );

  // Twin sweeping dragon-claw crescent blades cradling the levitating Dragon Crystal Orb (Spec Sheet Row 1 #5)
  const orbX = L * 0.86;
  for (const dir of [-1, 1] as const) {
    const traceClaw = (c: CanvasRenderingContext2D) => {
      c.beginPath();
      c.moveTo(L * 0.66, dir * 2.5);
      c.quadraticCurveTo(orbX - 4, dir * 18.5, orbX + 12, dir * 8.5);
      c.quadraticCurveTo(orbX + 2, dir * 12.5, L * 0.74, dir * 1.5);
      c.closePath();
    };
    fillForgedObsidianPlate(ctx, () => traceClaw(ctx), L * 0.66, -19, orbX + 13, 19, OBSIDIAN_DEEP, 1.3);
    strokeRoyalFiligree(ctx, () => traceClaw(ctx), 1.45, 'gold');
  }

  // Levitating Ten-Color / Elemental Dragon Crystal Orb
  fillCiyingNeonCore(
    ctx,
    () => {
      ctx.beginPath();
      ctx.arc(orbX, 0, 8.2, 0, TWO_PI);
    },
    orbX - 8,
    -8,
    orbX + 8,
    8,
    streamer,
    1,
  );
  drawFacetedMirGem(ctx, orbX, 0, 7.2, 7.2, 'octagon', p.glowColor || 0x00f0ff, 0, 'gold', prismatic);

  paintZeroFilterFillBloom(
    bctx,
    () => {
      bctx.beginPath();
      bctx.arc(orbX, 0, 10.5, 0, TWO_PI);
    },
    streamer.primary,
    streamer.secondary,
    glowStr * 1.05,
    prismatic,
  );
  const sparkCol = prismatic ? 0xffffff : streamer.hot;
  drawDiamondStarSpark(bctx, orbX - 2, -2, 6.8, sparkCol, 0.98);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [
      { x: orbX, y: 0, color: sparkCol, scale: 1.1 },
      { x: L * 0.72, y: 0, color: 0xfff7d1, scale: 0.72 },
    ],
  };
}

/* ============================================================================
 * 6. FLYINGSWORD (`十彩皓月玄天剑 / 残月無雙神剑`)
 * ============================================================================ */
function paintCiyingFlyingsword(
  p: WeaponBakeParams,
  streamer: CiyingStreamerStops,
  prismatic: boolean,
): BakedRelicPair {
  const L = 68 * clamp(p.lengthScale, 0.95, 1.55);
  const dpr = 3.4;
  const baseSurf = createWorldSurface(-24, L + 14, -18, 18, dpr);
  const bloomSurf = createWorldSurface(-24, L + 14, -18, 18, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const glowStr = Math.max(0.8, p.glowIntensity);

  // Double-edged Daoist Immortal Talisman Longsword (`皓月玄天剑` — Spec Sheet Row 1 #6)
  const traceBlade = (c: CanvasRenderingContext2D) =>
    tracePoly(c, [
      7,
      -5.5,
      L * 0.25,
      -7.2,
      L * 0.23,
      -4.8,
      L * 0.82,
      -5.2,
      L,
      0,
      L * 0.82,
      5.2,
      L * 0.23,
      4.8,
      L * 0.25,
      7.2,
      7,
      5.5,
    ]);

  fillForgedObsidianPlate(ctx, () => traceBlade(ctx), 7, -8, L, 8, OBSIDIAN_STEEL, 1.35);

  const traceCore = (c: CanvasRenderingContext2D) =>
    tracePoly(c, [11, -2.8, L * 0.82, -3.2, L - 1, 0, L * 0.82, 3.2, 11, 2.8]);

  fillCiyingNeonCore(ctx, () => traceCore(ctx), 11, -3.5, L, 3.5, streamer, 1);
  strokeIncandescentSpine(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(L - 1.5, 0);
    },
    1.3,
    streamer.hot,
  );

  // Lotus-wing golden guard & jade-gold pommel tassel
  drawMirDragonHilt(ctx, -14, 4, 13.0, p.glowColor || 0x2dd4bf, prismatic, false);

  paintZeroFilterStrokeBloom(
    bctx,
    () => traceCore(bctx),
    streamer.primary,
    streamer.secondary,
    0xffffff,
    glowStr,
    2.0,
    prismatic,
  );
  const sparkCol = prismatic ? 0xffffff : streamer.hot;
  drawDiamondStarSpark(bctx, L - 1.5, 0, 5.8, sparkCol, 0.96);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [
      { x: L - 1.5, y: 0, color: sparkCol, scale: 1.0 },
      { x: L * 0.48, y: 0, color: sparkCol, scale: 0.76 },
    ],
  };
}

/* ============================================================================
 * 7. BOW (`破日刺影神弓`)
 * ============================================================================ */
function paintCiyingBow(
  p: WeaponBakeParams,
  streamer: CiyingStreamerStops,
  prismatic: boolean,
): BakedRelicPair {
  const R = 32 * clamp(p.lengthScale, 0.95, 1.35);
  const dpr = 3.4;
  const baseSurf = createWorldSurface(-22, R + 24, -R - 14, R + 14, dpr);
  const bloomSurf = createWorldSurface(-22, R + 24, -R - 14, R + 14, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const glowStr = Math.max(0.76, p.glowIntensity);

  // Glowing taut energy bowstring
  ctx.save();
  ctx.strokeStyle = rgba(0xfff7d1, 0.88);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-10, -R);
  ctx.lineTo(-14, 0);
  ctx.lineTo(-10, R);
  ctx.stroke();
  ctx.restore();

  // Upper & lower serrated Ciying dragon-wing bow limbs (Spec Sheet Row 1 #7)
  for (const dir of [-1, 1] as const) {
    const traceLimb = (c: CanvasRenderingContext2D) => {
      c.beginPath();
      c.moveTo(0, dir * 3.5);
      c.quadraticCurveTo(15, dir * R * 0.52, -10, dir * (R + 3));
      c.quadraticCurveTo(4, dir * R * 0.65, -4, dir * 3.5);
      c.closePath();
    };
    fillForgedObsidianPlate(ctx, () => traceLimb(ctx), -12, -R - 4, 18, R + 4, OBSIDIAN_STEEL, 1.35);
    fillCiyingNeonCore(ctx, () => traceLimb(ctx), -10, dir * 4, 14, dir * R, streamer, 0.85);
    strokeRoyalFiligree(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(1, dir * 4);
        ctx.quadraticCurveTo(13, dir * R * 0.48, -9, dir * R);
      },
      1.35,
      'gold',
    );
  }

  // Nocked incandescent sun-breaker arrow pointing along +X
  strokeIncandescentSpine(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.lineTo(R + 12, 0);
    },
    1.45,
    streamer.primary,
  );
  tracePoly(ctx, [R + 15, 0, R + 5, -4.2, R + 7.5, 0, R + 5, 4.2]);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  drawFacetedMirGem(ctx, 2, 0, 4.5, 4.5, 'diamond', p.glowColor || 0xff8c00, 0, 'gold', prismatic);

  paintZeroFilterStrokeBloom(
    bctx,
    () => {
      bctx.beginPath();
      bctx.moveTo(-13, 0);
      bctx.lineTo(R + 14, 0);
      bctx.moveTo(-9, -R);
      bctx.quadraticCurveTo(14, 0, -9, R);
    },
    streamer.primary,
    streamer.secondary,
    0xffffff,
    glowStr,
    1.8,
    prismatic,
  );
  const sparkCol = prismatic ? 0xffffff : streamer.hot;
  drawDiamondStarSpark(bctx, R + 13, 0, 5.8, sparkCol, 0.96);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [
      { x: R + 13, y: 0, color: sparkCol, scale: 1.0 },
      { x: 2, y: 0, color: GOLD_BRIGHT, scale: 0.78 },
    ],
  };
}

/**
 * Public cached entry point for all Ten-Color Ciying weapons.
 */
export function getBakedWeaponRelic(params: WeaponBakeParams): BakedRelicPair {
  const prismatic = isPrismaticWeapon(params);
  const scythe = isScytheVariant(params);
  const key = [
    'ciying_w',
    params.archetype,
    scythe ? 'scythe' : 'std',
    prismatic ? 'prism' : 'solid',
    params.motif,
    params.primaryColor & 0xffffff,
    params.secondaryColor & 0xffffff,
    params.glowColor & 0xffffff,
    Math.round(clamp(params.glowIntensity, 0, 2) * 20),
    params.rarityRank,
    params.isPlasma ? 1 : 0,
    Math.round(clamp(params.lengthScale, 0.8, 1.8) * 20),
  ].join('|');

  const cached = cacheGetPair(key);
  if (cached) return cached;

  const streamer = resolveCiyingStreamer({
    motif: params.motif,
    rarityRank: params.rarityRank,
    primaryColor: params.primaryColor,
    secondaryColor: params.secondaryColor,
    glowColor: params.glowColor,
    prismatic,
  });

  let baked: BakedRelicPair;
  if (scythe) {
    baked = paintCiyingScythe(params, streamer, prismatic);
  } else {
    switch (params.archetype) {
      case 'greatsword':
        baked = paintCiyingGreatsword(params, streamer, prismatic);
        break;
      case 'doublesaber':
        baked = paintCiyingDoublesaber(params, streamer, prismatic);
        break;
      case 'hammer':
        baked = paintCiyingHammer(params, streamer, prismatic);
        break;
      case 'staff':
        baked = paintCiyingStaff(params, streamer, prismatic);
        break;
      case 'flyingsword':
        baked = paintCiyingFlyingsword(params, streamer, prismatic);
        break;
      case 'bow':
        baked = paintCiyingBow(params, streamer, prismatic);
        break;
      case 'saber':
      default:
        baked = paintCiyingSaber(params, streamer, prismatic);
        break;
    }
  }

  cacheSetPair(key, baked);
  return baked;
}
