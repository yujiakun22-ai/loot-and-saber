import { clamp, TWO_PI } from '../../utils/math';
import { cacheGetPair, cacheSetPair, type BakedRelicPair } from './bakeCache';
import {
  GOLD_ANTIQUE,
  GOLD_BRIGHT,
  GOLD_SPECULAR,
  OBSIDIAN_DEEP,
  OBSIDIAN_STEEL,
  SILVER_MID,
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
  strokeIncandescentSpine,
  strokeRoyalFiligree,
  tracePoly,
  type CiyingStreamerStops,
} from './ciyingPalette';

/* ============================================================================
 * Ten-Color Ciying Offhand Painters (`offhandPainters.ts`)
 * ============================================================================
 * - `dragon_tower`: 龙纹尖刺巨盾 / 开天十彩龙刺盾 (Spec Sheet Row 2 #5)
 * - `holo_shield`:  黄金耀阳神盾 / 棱晶折光刺盾
 * - `sword_case`:   十彩金符剑匣 / 寒冰乾坤符匣 (Spec Sheet Row 2 #6)
 * - `spellbook`:    紫霞天书魔典
 * - `round_shield`: 祖玛雕花圆盾
 * - `dagger`:       刺影副手短刃
 * ============================================================================ */

export type OffhandBakeKind =
  | 'round_shield'
  | 'dragon_tower'
  | 'holo_shield'
  | 'spellbook'
  | 'sword_case'
  | 'dagger';

export interface OffhandBakeParams {
  kind: OffhandBakeKind;
  primaryColor: number;
  secondaryColor: number;
  glowColor: number;
  glowIntensity: number;
  rarityRank: number;
  prismatic?: boolean;
}

function paintDragonSpikedTowerShield(
  p: OffhandBakeParams,
  streamer: CiyingStreamerStops,
  prismatic: boolean,
): BakedRelicPair {
  const dpr = 3.4;
  const baseSurf = createWorldSurface(-24, 24, -28, 30, dpr);
  const bloomSurf = createWorldSurface(-24, 24, -28, 30, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const glowStr = Math.max(0.75, p.glowIntensity);

  // Spiked dark-obsidian Ciying Dragon Kite/Tower Shield (Spec Sheet Row 2 #5!)
  const traceShield = (c: CanvasRenderingContext2D) =>
    tracePoly(c, [
      0,
      -21,
      10,
      -19,
      18,
      -24, // Top-right dragon horn spike
      16,
      -12,
      20,
      -5, // Mid-right barb
      15,
      5,
      13,
      15,
      0,
      26, // Bottom razor point
      -13,
      15,
      -15,
      5,
      -20,
      -5,
      -16,
      -12,
      -18,
      -24,
      -10,
      -19,
    ]);

  fillForgedObsidianPlate(ctx, () => traceShield(ctx), -20, -25, 20, 26, OBSIDIAN_DEEP, 1.55);

  // Hollowed neon / Ten-Color prismatic V-fissures flanking central dragon boss
  const traceVents = (c: CanvasRenderingContext2D) => {
    tracePoly(c, [-11, -13, -4, -9, -4, 10, -10, 4]);
    c.moveTo(11, -13);
    c.lineTo(4, -9);
    c.lineTo(4, 10);
    c.lineTo(10, 4);
    c.closePath();
  };
  fillCiyingNeonCore(ctx, () => traceVents(ctx), -12, -14, 12, 12, streamer, 1);

  // Embossed royal-gold dragon-crest frame & roaring spine
  strokeRoyalFiligree(
    ctx,
    () => {
      tracePoly(ctx, [0, -17, 13, -12, 11, 11, 0, 21, -11, 11, -13, -12]);
      ctx.moveTo(0, -15);
      ctx.lineTo(0, 18);
      ctx.moveTo(-9, -4);
      ctx.lineTo(0, 2);
      ctx.lineTo(9, -4);
    },
    1.55,
    'gold',
  );
  drawFacetedMirGem(ctx, 0, -3, 4.8, 5.8, 'diamond', p.glowColor || 0xff2e63, 0, 'gold', prismatic);

  paintZeroFilterFillBloom(
    bctx,
    () => traceVents(bctx),
    streamer.primary,
    streamer.secondary,
    glowStr * 0.9,
    prismatic,
  );
  paintZeroFilterStrokeBloom(
    bctx,
    () => tracePoly(bctx, [0, -18, 14, -12, 12, 12, 0, 23, -12, 12, -14, -12]),
    streamer.primary,
    streamer.secondary,
    0xffffff,
    glowStr * 0.75,
    1.6,
    prismatic,
  );
  const sparkCol = prismatic ? 0xffffff : streamer.hot;
  drawDiamondStarSpark(bctx, 0, -3, 5.4, sparkCol, 0.95);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [
      { x: 0, y: -3, color: sparkCol, scale: 0.95 },
      { x: 0, y: 23, color: GOLD_SPECULAR, scale: 0.72 },
    ],
  };
}

function paintYaoyangPrismShield(
  p: OffhandBakeParams,
  streamer: CiyingStreamerStops,
  prismatic: boolean,
): BakedRelicPair {
  const dpr = 3.4;
  const baseSurf = createWorldSurface(-24, 24, -26, 28, dpr);
  const bloomSurf = createWorldSurface(-24, 24, -26, 28, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const glowStr = Math.max(0.8, p.glowIntensity);

  const traceAegis = (c: CanvasRenderingContext2D) =>
    tracePoly(c, [0, -21, 15, -14, 18, 0, 13, 15, 0, 23, -13, 15, -18, 0, -15, -14]);

  fillForgedObsidianPlate(ctx, () => traceAegis(ctx), -18, -21, 18, 23, OBSIDIAN_STEEL, 1.45);
  fillCiyingNeonCore(
    ctx,
    () => tracePoly(ctx, [0, -16, 11, -10, 13, 0, 9, 11, 0, 17, -9, 11, -13, 0, -11, -10]),
    -13,
    -16,
    13,
    17,
    streamer,
    0.94,
  );
  strokeRoyalFiligree(ctx, () => traceAegis(ctx), 1.6, 'gold');
  drawFacetedMirGem(ctx, 0, 0, 5.2, 6.4, 'octagon', p.glowColor || 0x00f0ff, 0, 'gold', prismatic);

  paintZeroFilterStrokeBloom(
    bctx,
    () => traceAegis(bctx),
    streamer.primary,
    streamer.secondary,
    0xffffff,
    glowStr * 0.85,
    1.8,
    prismatic,
  );
  const sparkCol = prismatic ? 0xffffff : streamer.hot;
  drawDiamondStarSpark(bctx, 0, 0, 5.6, sparkCol, 0.94);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [{ x: 0, y: 0, color: sparkCol, scale: 0.92 }],
  };
}

function paintGoldenTalismanSwordCase(
  p: OffhandBakeParams,
  streamer: CiyingStreamerStops,
  prismatic: boolean,
): BakedRelicPair {
  const dpr = 3.4;
  const baseSurf = createWorldSurface(-22, 22, -32, 28, dpr);
  const bloomSurf = createWorldSurface(-22, 22, -32, 28, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const glowStr = Math.max(0.8, p.glowIntensity);

  // 3 Emerging spirit-sword hilts above the golden Daoist casket (`金符剑匣` — Spec Sheet Top-3 & Row 2 #6!)
  for (const sx of [-5.5, 5.5, 0]) {
    const topY = sx === 0 ? -27 : -23;
    strokeIncandescentSpine(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(sx, -13);
        ctx.lineTo(sx, topY);
      },
      1.35,
      streamer.primary,
    );
    strokeRoyalFiligree(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(sx - 3.2, topY + 4.5);
        ctx.lineTo(sx + 3.2, topY + 4.5);
      },
      1.2,
      'gold',
    );
  }

  // Sculpted Royal-Gold & Dark-Jade Talisman Casket Body
  const traceBox = (c: CanvasRenderingContext2D) =>
    tracePoly(c, [-9.5, -14, 9.5, -14, 10.5, 14, 0, 21, -10.5, 14]);

  fillForgedObsidianPlate(ctx, () => traceBox(ctx), -11, -14, 11, 21, 0x3b2610, 1.45);
  strokeRoyalFiligree(
    ctx,
    () => {
      traceBox(ctx);
      ctx.moveTo(-9.5, -6);
      ctx.lineTo(9.5, -6);
      ctx.moveTo(-10, 8);
      ctx.lineTo(10, 8);
    },
    1.55,
    'gold',
  );

  // Glowing golden Daoist talisman seal strip down the center
  fillCiyingNeonCore(
    ctx,
    () => tracePoly(ctx, [-4.5, -11, 4.5, -11, 4.5, 12, 0, 16, -4.5, 12]),
    -5,
    -11,
    5,
    16,
    prismatic
      ? streamer
      : {
          deep: 0x78350f,
          primary: GOLD_BRIGHT,
          secondary: streamer.primary,
          hot: 0xfffbeb,
          prismatic: false,
        },
    0.92,
  );
  drawFacetedMirGem(ctx, 0, 1, 3.8, 4.5, 'diamond', p.glowColor || 0x2dd4bf, 0, 'gold', prismatic);

  paintZeroFilterStrokeBloom(
    bctx,
    () => {
      bctx.beginPath();
      bctx.moveTo(0, -27);
      bctx.lineTo(0, 16);
    },
    streamer.primary,
    GOLD_BRIGHT,
    0xffffff,
    glowStr * 0.85,
    1.8,
    prismatic,
  );
  const sparkCol = prismatic ? 0xffffff : GOLD_SPECULAR;
  drawDiamondStarSpark(bctx, 0, -27, 5.0, sparkCol, 0.92);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [
      { x: 0, y: -27, color: sparkCol, scale: 0.88 },
      { x: 0, y: 1, color: streamer.hot, scale: 0.72 },
    ],
  };
}

function paintZixiaGrimoire(
  p: OffhandBakeParams,
  streamer: CiyingStreamerStops,
  prismatic: boolean,
): BakedRelicPair {
  const dpr = 3.4;
  const baseSurf = createWorldSurface(-24, 24, -26, 22, dpr);
  const bloomSurf = createWorldSurface(-24, 24, -26, 22, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const glowStr = Math.max(0.75, p.glowIntensity);

  for (const s of [-1, 1] as const) {
    fillForgedObsidianPlate(
      ctx,
      () => tracePoly(ctx, [s * 15, -8, s * 0.8, -5.5, s * 0.8, 11.5, s * 14, 9.2]),
      -15,
      -8,
      15,
      12,
      0x2e1065,
      1.3,
    );
    strokeRoyalFiligree(
      ctx,
      () => tracePoly(ctx, [s * 15, -8, s * 0.8, -5.5, s * 0.8, 11.5, s * 14, 9.2]),
      1.25,
      'gold',
    );
    tracePoly(ctx, [s * 13, -6.6, s * 1.6, -4.6, s * 1.6, 9.8, s * 12, 7.8]);
    ctx.fillStyle = '#fef3c7';
    ctx.fill();
  }

  drawFacetedMirGem(ctx, 0, -13, 4.8, 6.2, 'diamond', p.glowColor || 0xa855f7, 0, 'gold', prismatic);
  paintZeroFilterFillBloom(
    bctx,
    () => {
      bctx.beginPath();
      bctx.arc(0, -13, 7, 0, TWO_PI);
    },
    streamer.primary,
    streamer.secondary,
    glowStr * 0.9,
    prismatic,
  );
  const sparkCol = prismatic ? 0xffffff : streamer.hot;
  drawDiamondStarSpark(bctx, 0, -13, 5.2, sparkCol, 0.94);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [{ x: 0, y: -13, color: sparkCol, scale: 0.92 }],
  };
}

function paintZumaRoundBuckler(
  p: OffhandBakeParams,
  streamer: CiyingStreamerStops,
  prismatic: boolean,
): BakedRelicPair {
  const dpr = 3.4;
  const baseSurf = createWorldSurface(-20, 20, -20, 20, dpr);
  const bloomSurf = createWorldSurface(-20, 20, -20, 20, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;
  const isGold = p.rarityRank >= 3;

  fillForgedObsidianPlate(
    ctx,
    () => {
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, TWO_PI);
    },
    -14,
    -14,
    14,
    14,
    p.rarityRank <= 1 ? 0x475569 : OBSIDIAN_STEEL,
    1.5,
  );
  strokeRoyalFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.arc(0, 0, 11.4, 0, TWO_PI);
    },
    1.45,
    isGold ? 'gold' : 'silver',
  );
  drawFacetedMirGem(
    ctx,
    0,
    0,
    4.2,
    4.2,
    'cabochon',
    p.glowIntensity > 0.2 ? p.glowColor : SILVER_MID,
    0,
    isGold ? 'gold' : 'silver',
    prismatic,
  );

  if (p.glowIntensity >= 0.25) {
    paintZeroFilterStrokeBloom(
      bctx,
      () => {
        bctx.beginPath();
        bctx.arc(0, 0, 11.8, 0, TWO_PI);
      },
      streamer.primary,
      streamer.secondary,
      0xffffff,
      p.glowIntensity * 0.72,
      1.4,
      prismatic,
    );
  }

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints:
      p.glowIntensity >= 0.25 ? [{ x: 0, y: 0, color: streamer.hot, scale: 0.72 }] : [],
  };
}

function paintCiyingParryingDagger(
  p: OffhandBakeParams,
  streamer: CiyingStreamerStops,
  prismatic: boolean,
): BakedRelicPair {
  const dpr = 3.4;
  const baseSurf = createWorldSurface(-16, 16, -26, 22, dpr);
  const bloomSurf = createWorldSurface(-16, 16, -26, 22, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;

  const traceDagger = (c: CanvasRenderingContext2D) =>
    tracePoly(c, [0, -21, 5.2, -3, 0, 4, -5.2, -3]);
  fillForgedObsidianPlate(ctx, () => traceDagger(ctx), -6, -21, 6, 4, OBSIDIAN_STEEL, 1.3);
  fillCiyingNeonCore(
    ctx,
    () => tracePoly(ctx, [0, -19, 3.0, -3, 0, 2, -3.0, -3]),
    -3,
    -19,
    3,
    2,
    streamer,
    1,
  );
  strokeRoyalFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(-7.5, 4.5);
      ctx.quadraticCurveTo(0, 1.5, 7.5, 4.5);
    },
    1.5,
    'gold',
  );
  ctx.fillStyle = hexCss(GOLD_ANTIQUE);
  ctx.fillRect(-1.8, 4.5, 3.6, 8);
  drawFacetedMirGem(ctx, 0, 3.8, 2.4, 2.4, 'diamond', p.glowColor || 0x00f0ff, 0, 'gold', prismatic);

  paintZeroFilterStrokeBloom(
    bctx,
    () => traceDagger(bctx),
    streamer.primary,
    streamer.secondary,
    0xffffff,
    Math.max(0.45, p.glowIntensity * 0.8),
    1.4,
    prismatic,
  );

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [{ x: 0, y: -19, color: prismatic ? 0xffffff : streamer.hot, scale: 0.76 }],
  };
}

/**
 * Public cached entry point for all Ten-Color Ciying Offhands.
 */
export function getBakedOffhandRelic(params: OffhandBakeParams): BakedRelicPair {
  const prismatic = Boolean(params.prismatic);
  const key = [
    'ciying_o',
    params.kind,
    prismatic ? 'prism' : 'solid',
    params.primaryColor & 0xffffff,
    params.secondaryColor & 0xffffff,
    params.glowColor & 0xffffff,
    Math.round(clamp(params.glowIntensity, 0, 2) * 20),
    params.rarityRank,
  ].join('|');

  const cached = cacheGetPair(key);
  if (cached) return cached;

  const streamer = resolveCiyingStreamer({
    motif: params.kind,
    rarityRank: params.rarityRank,
    primaryColor: params.primaryColor,
    secondaryColor: params.secondaryColor,
    glowColor: params.glowColor,
    prismatic,
  });

  let baked: BakedRelicPair;
  switch (params.kind) {
    case 'dragon_tower':
      baked = paintDragonSpikedTowerShield(params, streamer, prismatic);
      break;
    case 'holo_shield':
      baked = paintYaoyangPrismShield(params, streamer, prismatic);
      break;
    case 'sword_case':
      baked = paintGoldenTalismanSwordCase(params, streamer, prismatic);
      break;
    case 'spellbook':
      baked = paintZixiaGrimoire(params, streamer, prismatic);
      break;
    case 'dagger':
      baked = paintCiyingParryingDagger(params, streamer, prismatic);
      break;
    case 'round_shield':
    default:
      baked = paintZumaRoundBuckler(params, streamer, prismatic);
      break;
  }

  cacheSetPair(key, baked);
  return baked;
}
