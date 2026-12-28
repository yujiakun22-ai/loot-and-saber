import type { DarkGoldSetId, RarityTier } from '../../types';
import { TWO_PI } from '../../utils/math';
import {
  GOLD_ANTIQUE,
  GOLD_BRIGHT,
  GOLD_DEEP,
  GOLD_INK,
  GOLD_SPECULAR,
  OBSIDIAN_DEEP,
  OBSIDIAN_INK,
  OBSIDIAN_STEEL,
  SILVER_DEEP,
  SILVER_MID,
  SILVER_SPEC,
  drawDiamondStarSpark,
  drawFacetedMirGem,
  fillCiyingNeonCore,
  fillForgedObsidianPlate,
  hexCss,
  lighten,
  resolveCiyingStreamer,
  rgba,
  strokeRoyalFiligree,
  tracePoly,
} from './ciyingPalette';

/* ============================================================================
 * Legend of Mir Special Rings & Honour Medals Painter (`accessoryPainters.ts`)
 * ============================================================================
 * Renders iconic Legend of Mir Ten-Color Ciying accessories onto a 144×144 icon
 * context with razor-crisp silhouettes:
 * - 麻痹特戒 (Mabi Paralysis Special Ring — Dragon-claw sapphire/lightning signet)
 * - 复活特戒 (Fuhuo Resurrection Special Ring — Phoenix-wing emerald/life signet)
 * - 护身特戒 (Hushen Mana-Shield Special Ring — Runic barrier cyan-jade signet)
 * - 唯我独尊神戒 (Supreme Overlord Ten-Color Ciying Spiked Crown Ring)
 * - 幸运虎齿项链 (Lucky Tiger-Tooth Necklace — 3 ivory-gold fangs + luck jade)
 * - 主宰虎齿勋章链 / 断水勋章链 (Overlord Winged Dragon Honour Medal & Chain)
 * ============================================================================ */

export interface AccessoryIconPaintParams {
  slot: 'ring' | 'necklace';
  modelId: string;
  motif: string;
  ciyingTierName?: string;
  setId?: DarkGoldSetId;
  rarity?: RarityTier;
  rarityRank: number;
  primaryColor: number;
  secondaryColor: number;
  glowColor: number;
  glowIntensity: number;
  prismatic?: boolean;
}

type MirRingArchetype = 'mabi' | 'fuhuo' | 'hushen' | 'supreme_ciying' | 'basic_band';
type MirNecklaceArchetype = 'tiger_tooth' | 'overlord_medal' | 'spirit_amulet';

function resolveMirRingArchetype(p: AccessoryIconPaintParams): MirRingArchetype {
  const tag = `${p.modelId} ${p.motif} ${p.ciyingTierName ?? ''} ${p.setId ?? ''}`.toLowerCase();
  if (
    p.modelId === 'ring_cyber' ||
    tag.includes('weiwo') ||
    tag.includes('supreme') ||
    tag.includes('唯我') ||
    tag.includes('独尊')
  ) {
    return 'supreme_ciying';
  }
  if (p.motif === 'lotus' || tag.includes('hushen') || tag.includes('护身')) {
    return 'hushen';
  }
  if (p.motif === 'dragon' || tag.includes('fuhuo') || tag.includes('revive') || tag.includes('复活')) {
    return 'fuhuo';
  }
  if (
    p.motif === 'gold' ||
    tag.includes('mabi') ||
    tag.includes('paralysis') ||
    tag.includes('麻痹') ||
    p.glowColor === 0x00e5ff
  ) {
    return 'mabi';
  }
  if (p.prismatic) {
    return 'supreme_ciying';
  }
  return p.rarityRank >= 2 ? 'mabi' : 'basic_band';
}

function resolveMirNecklaceArchetype(p: AccessoryIconPaintParams): MirNecklaceArchetype {
  const tag = `${p.modelId} ${p.motif} ${p.ciyingTierName ?? ''} ${p.setId ?? ''}`.toLowerCase();
  if (p.motif === 'lotus' || tag.includes('tiger') || tag.includes('huchi') || tag.includes('虎齿')) {
    return 'tiger_tooth';
  }
  if (
    p.prismatic ||
    p.motif === 'gold' ||
    tag.includes('medal') ||
    tag.includes('开天') ||
    p.rarity === 'darkgold'
  ) {
    return 'overlord_medal';
  }
  return 'spirit_amulet';
}

function drawSculptedRingBand(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  thickness: number,
  metal: 'gold' | 'silver' | 'obsidian_gold',
): void {
  ctx.save();
  // Drop shadow
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, rx + 2, ry + 2, 0, 0, TWO_PI);
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = thickness + 3;
  ctx.stroke();

  // Outer ring contour minus inner hole via evenodd fill
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx + thickness * 0.5, ry + thickness * 0.5, 0, 0, TWO_PI);
  ctx.ellipse(cx, cy + 1.8, Math.max(4, rx - thickness * 0.5), Math.max(3, ry - thickness * 0.52), 0, 0, TWO_PI, true);

  const grad = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
  if (metal === 'silver') {
    grad.addColorStop(0.0, hexCss(SILVER_SPEC));
    grad.addColorStop(0.45, hexCss(SILVER_MID));
    grad.addColorStop(0.85, hexCss(SILVER_DEEP));
    grad.addColorStop(1.0, '#0f172a');
  } else if (metal === 'obsidian_gold') {
    grad.addColorStop(0.0, hexCss(OBSIDIAN_STEEL));
    grad.addColorStop(0.4, hexCss(OBSIDIAN_DEEP));
    grad.addColorStop(0.75, hexCss(GOLD_DEEP));
    grad.addColorStop(1.0, hexCss(OBSIDIAN_INK));
  } else {
    grad.addColorStop(0.0, hexCss(GOLD_SPECULAR));
    grad.addColorStop(0.32, hexCss(GOLD_BRIGHT));
    grad.addColorStop(0.72, hexCss(GOLD_ANTIQUE));
    grad.addColorStop(1.0, hexCss(GOLD_DEEP));
  }
  ctx.fillStyle = grad;
  ctx.fill('evenodd');

  ctx.strokeStyle = hexCss(metal === 'silver' ? 0x0b111e : GOLD_INK);
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Inner golden rim gleam
  ctx.beginPath();
  ctx.ellipse(cx, cy - 0.5, rx, ry, 0, 0.2, Math.PI - 0.2);
  ctx.strokeStyle = rgba(metal === 'silver' ? SILVER_SPEC : GOLD_SPECULAR, 0.72);
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();
}

function paintMirSpecialRing(ctx: CanvasRenderingContext2D, p: AccessoryIconPaintParams): void {
  const kind = resolveMirRingArchetype(p);
  const streamer = resolveCiyingStreamer({
    motif: p.motif,
    setId: p.setId,
    rarity: p.rarity,
    rarityRank: p.rarityRank,
    primaryColor: p.primaryColor,
    secondaryColor: p.secondaryColor,
    glowColor: p.glowColor,
    prismatic: p.prismatic || kind === 'supreme_ciying',
  });

  const cx = 72;
  const bandCy = 86;

  if (kind === 'basic_band') {
    drawSculptedRingBand(ctx, cx, bandCy - 4, 30, 21, 10, 'silver');
    drawFacetedMirGem(ctx, cx, 57, 9, 8, 'diamond', p.glowColor || 0x38bdf8, 0, 'silver');
    return;
  }

  if (kind === 'mabi') {
    // 麻痹特戒 / 耀阳·麻痹神戒 (Spec Sheet Row 3 #1): Dragon-claw signet + electric paralysis orb & lightning arcs!
    const isYaoyangGold = p.motif === 'gold' || p.rarityRank >= 5;
    const bandMetal = isYaoyangGold ? 'gold' : 'silver';
    const orbCol = isYaoyangGold ? 0x38bdf8 : 0x00d4ff;
    const halo = ctx.createRadialGradient(cx, 54, 2, cx, 54, 44);
    halo.addColorStop(0, rgba(0x00f0ff, 0.55));
    halo.addColorStop(0.5, rgba(isYaoyangGold ? GOLD_BRIGHT : 0x3b82f6, 0.24));
    halo.addColorStop(1, rgba(0x3b82f6, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 144, 144);

    drawSculptedRingBand(ctx, cx, bandCy, 32, 22, 11.5, bandMetal);

    // Forged dark-steel & dragon-claw crown seat
    for (const dir of [-1, 1] as const) {
      fillForgedObsidianPlate(
        ctx,
        () =>
          tracePoly(ctx, [
            cx + dir * 12,
            66,
            cx + dir * 32,
            54,
            cx + dir * 24,
            40,
            cx + dir * 18,
            50,
            cx + dir * 8,
            56,
          ]),
        cx - 32,
        40,
        cx + 32,
        68,
        0x334155,
        1.8,
      );
      strokeRoyalFiligree(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(cx + dir * 27, 74);
          ctx.quadraticCurveTo(cx + dir * 24, 56, cx + dir * 15, 48);
        },
        2.4,
        bandMetal,
      );
    }

    drawFacetedMirGem(ctx, cx, 53, 16, 15, 'octagon', orbCol, 0, bandMetal);

    // Crackling paralysis lightning arcs flanking the gem
    ctx.save();
    ctx.strokeStyle = '#e0f2fe';
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 8;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(34, 48);
    ctx.lineTo(44, 42);
    ctx.lineTo(41, 52);
    ctx.lineTo(52, 47);
    ctx.moveTo(110, 48);
    ctx.lineTo(100, 42);
    ctx.lineTo(103, 52);
    ctx.lineTo(92, 47);
    ctx.stroke();
    ctx.restore();

    drawDiamondStarSpark(ctx, cx - 5, 47, 10, 0x00f0ff, 0.96);
    return;
  }

  if (kind === 'fuhuo') {
    // 复活特戒 (Spec Sheet Row 3 #2): Sculpted Imperial-Gold Phoenix-Wing Band + Vivid Emerald/Life Cabochon!
    const gemHex = p.motif === 'dragon' && p.rarity !== 'red' ? 0x10f59a : 0x10b981;
    const halo = ctx.createRadialGradient(cx, 54, 2, cx, 54, 46);
    halo.addColorStop(0, rgba(0x10f59a, 0.52));
    halo.addColorStop(0.55, rgba(GOLD_BRIGHT, 0.2));
    halo.addColorStop(1, rgba(0x10f59a, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 144, 144);

    drawSculptedRingBand(ctx, cx, bandCy, 32, 22, 12.5, 'gold');

    // Sweeping golden phoenix wings cradling the resurrection emerald
    for (const dir of [-1, 1] as const) {
      strokeRoyalFiligree(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(cx + dir * 13, 62);
          ctx.quadraticCurveTo(cx + dir * 34, 54, cx + dir * 36, 36);
          ctx.quadraticCurveTo(cx + dir * 24, 44, cx + dir * 15, 49);
        },
        3.2,
        'gold',
      );
    }

    drawFacetedMirGem(ctx, cx, 53, 16, 15, 'cabochon', gemHex, 0, 'gold');
    drawDiamondStarSpark(ctx, cx - 5, 47, 10, 0x6ee7b7, 0.95);
    drawDiamondStarSpark(ctx, cx + 18, 42, 6, GOLD_BRIGHT, 0.85);
    return;
  }

  if (kind === 'hushen') {
    // 护身特戒: Golden-Jade Sacred Aegis Signet Ring with Protective Runic Halo
    const halo = ctx.createRadialGradient(cx, 54, 2, cx, 54, 45);
    halo.addColorStop(0, rgba(0x2dd4bf, 0.52));
    halo.addColorStop(0.6, rgba(0xa855f7, 0.2));
    halo.addColorStop(1, rgba(0x2dd4bf, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 144, 144);

    drawSculptedRingBand(ctx, cx, bandCy, 31, 21, 11.5, 'gold');

    // Sacred octagonal barrier ring behind stone
    ctx.save();
    ctx.strokeStyle = rgba(GOLD_BRIGHT, 0.78);
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(cx, 53, 22, 0, TWO_PI);
    ctx.stroke();
    ctx.restore();

    drawFacetedMirGem(ctx, cx, 53, 15, 16, 'diamond', p.glowColor || 0x2dd4bf, 0, 'gold');
    drawDiamondStarSpark(ctx, cx - 4, 46, 9.5, 0x99f6e4, 0.94);
    return;
  }

  // 唯我独尊神戒 / 开天十彩主宰神戒 (`supreme_ciying`)
  const halo = ctx.createRadialGradient(cx, 54, 3, cx, 54, 52);
  halo.addColorStop(0, rgba(0xff2e93, 0.52));
  halo.addColorStop(0.45, rgba(0x00f0ff, 0.28));
  halo.addColorStop(0.8, rgba(0xffd700, 0.16));
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 144, 144);

  drawSculptedRingBand(ctx, cx, bandCy + 1, 33, 22, 12.5, 'obsidian_gold');

  // Jagged Ciying obsidian thorns + golden crown prongs around prismatic core
  for (const dir of [-1, 1] as const) {
    fillForgedObsidianPlate(
      ctx,
      () =>
        tracePoly(ctx, [
          cx + dir * 13,
          65,
          cx + dir * 39,
          50,
          cx + dir * 27,
          44,
          cx + dir * 33,
          30,
          cx + dir * 16,
          43,
        ]),
      cx - 40,
      28,
      cx + 40,
      68,
      OBSIDIAN_STEEL,
      2.0,
    );
    strokeRoyalFiligree(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(cx + dir * 30, 82);
        ctx.quadraticCurveTo(cx + dir * 22, 64, cx + dir * 14, 54);
      },
      2.6,
      'gold',
    );
  }

  // Royal 3-spike golden crown above gem
  fillForgedObsidianPlate(
    ctx,
    () => tracePoly(ctx, [cx - 12, 40, cx - 15, 24, cx - 5, 33, cx, 19, cx + 5, 33, cx + 15, 24, cx + 12, 40]),
    cx - 15,
    19,
    cx + 15,
    40,
    GOLD_ANTIQUE,
    1.6,
  );
  strokeRoyalFiligree(
    ctx,
    () => tracePoly(ctx, [cx - 12, 40, cx - 15, 24, cx - 5, 33, cx, 19, cx + 5, 33, cx + 15, 24, cx + 12, 40]),
    1.6,
    'gold',
  );

  // Hollowed Ten-Color Prismatic Heart Jewel
  fillCiyingNeonCore(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(cx, 33);
      ctx.lineTo(cx + 18, 53);
      ctx.lineTo(cx, 73);
      ctx.lineTo(cx - 18, 53);
      ctx.closePath();
    },
    cx - 18,
    33,
    cx + 18,
    73,
    streamer,
    1,
  );
  drawFacetedMirGem(ctx, cx, 53, 16.5, 17.5, 'diamond', 0xffd700, 0, 'gold', true);
  drawDiamondStarSpark(ctx, cx - 5, 45, 11, 0xffffff, 0.98);
  drawDiamondStarSpark(ctx, cx + 16, 34, 7, 0x00f0ff, 0.9);
}

function paintMirNecklaceOrMedal(ctx: CanvasRenderingContext2D, p: AccessoryIconPaintParams): void {
  const kind = resolveMirNecklaceArchetype(p);
  const cx = 72;

  // Heavy braided antique-gold / mithril Legend of Mir necklace chain arc
  const isSilver = kind === 'spirit_amulet' && p.rarityRank < 2;
  ctx.save();
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const angle = Math.PI * (0.08 + t * 0.84);
    const lx = cx - Math.cos(angle) * 38;
    const ly = 24 + Math.sin(angle) * 44;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(angle - Math.PI * 0.5);
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.4, 2.7, 0, 0, TWO_PI);
    ctx.strokeStyle = isSilver ? hexCss(SILVER_MID) : hexCss(i % 2 === 0 ? GOLD_BRIGHT : GOLD_ANTIQUE);
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  if (kind === 'tiger_tooth') {
    // 幸运虎齿项链 (Spec Sheet Row 3 #3): 3 curved ivory tiger fangs in gold caps + jade luck bead!
    const fangs: ReadonlyArray<{ ox: number; oy: number; rot: number; sc: number }> = [
      { ox: -19, oy: 74, rot: 0.34, sc: 0.82 },
      { ox: 19, oy: 74, rot: -0.34, sc: 0.82 },
      { ox: 0, oy: 78, rot: 0, sc: 1.08 },
    ];

    for (const f of fangs) {
      ctx.save();
      ctx.translate(cx + f.ox, f.oy);
      ctx.rotate(f.rot);
      ctx.scale(f.sc, f.sc);

      // Curved sacred ivory tiger fang
      ctx.beginPath();
      ctx.moveTo(-6.5, 0);
      ctx.quadraticCurveTo(-7.5, 22, 3.5, 38);
      ctx.quadraticCurveTo(9.5, 20, 6.5, 0);
      ctx.closePath();
      const ivory = ctx.createLinearGradient(-7, 0, 8, 36);
      ivory.addColorStop(0.0, '#fffbeb');
      ivory.addColorStop(0.55, '#f5e6c8');
      ivory.addColorStop(1.0, '#b89768');
      ctx.fillStyle = ivory;
      ctx.fill();
      ctx.strokeStyle = hexCss(GOLD_INK);
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Engraved gold fang socket cap
      tracePoly(ctx, [-7.5, -3, 7.5, -3, 6.8, 7, 0, 10.5, -6.8, 7]);
      ctx.fillStyle = hexCss(GOLD_ANTIQUE);
      ctx.fill();
      strokeRoyalFiligree(ctx, () => tracePoly(ctx, [-7.5, -3, 7.5, -3, 6.8, 7, 0, 10.5, -6.8, 7]), 1.6, 'gold');
      ctx.restore();
    }

    // Glowing emerald luck bead at center clasp
    drawFacetedMirGem(ctx, cx, 71, 7.5, 7.5, 'cabochon', 0x10f59a, 0, 'gold');
    drawDiamondStarSpark(ctx, cx - 3, 68, 7.5, 0x6ee7b7, 0.92);
    return;
  }

  if (kind === 'spirit_amulet') {
    drawFacetedMirGem(ctx, cx, 88, 15, 19, 'diamond', p.glowColor || 0x38bdf8, 0, isSilver ? 'silver' : 'gold');
    drawDiamondStarSpark(ctx, cx - 4, 81, 8, lighten(p.glowColor || 0x38bdf8, 0.4), 0.9);
    return;
  }

  // 主宰虎齿勋章链 / 十彩战神荣誉勋章 (`overlord_medal`)
  const isPrismatic = Boolean(p.prismatic) || p.rarity === 'darkgold';
  const streamer = resolveCiyingStreamer({
    motif: p.motif,
    setId: p.setId,
    rarity: p.rarity,
    rarityRank: p.rarityRank,
    primaryColor: p.primaryColor,
    secondaryColor: p.secondaryColor,
    glowColor: p.glowColor,
    prismatic: isPrismatic,
  });

  // Spiked dark-obsidian & royal-gold winged Mir Honour Medal + flanking sacred Tiger-Fangs (`主宰虎齿勋章链`)
  for (const dir of [-1, 1] as const) {
    // Flanking curved sacred ivory tiger-tooth tusks behind the Honour Medal
    ctx.save();
    ctx.translate(cx + dir * 22, 82);
    ctx.rotate(-dir * 0.28);
    ctx.beginPath();
    ctx.moveTo(-4.5, 0);
    ctx.quadraticCurveTo(-5, 16, dir * 4, 30);
    ctx.quadraticCurveTo(6.5, 15, 4.5, 0);
    ctx.closePath();
    ctx.fillStyle = '#fef3c7';
    ctx.fill();
    ctx.strokeStyle = hexCss(GOLD_INK);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    fillForgedObsidianPlate(
      ctx,
      () =>
        tracePoly(ctx, [
          cx + dir * 14,
          76,
          cx + dir * 42,
          64,
          cx + dir * 35,
          82,
          cx + dir * 40,
          94,
          cx + dir * 22,
          98,
          cx + dir * 14,
          94,
        ]),
      cx - 42,
      64,
      cx + 42,
      100,
      OBSIDIAN_STEEL,
      2.0,
    );
    strokeRoyalFiligree(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(cx + dir * 15, 76);
        ctx.lineTo(cx + dir * 40, 65);
        ctx.moveTo(cx + dir * 16, 86);
        ctx.lineTo(cx + dir * 37, 92);
      },
      2.0,
      'gold',
    );
  }

  // Central octagonal Ciying shield medallion + streamer core
  const traceShield = () =>
    tracePoly(ctx, [cx, 60, cx + 20, 70, cx + 18, 98, cx, 120, cx - 18, 98, cx - 20, 70]);
  fillForgedObsidianPlate(ctx, traceShield, cx - 20, 60, cx + 20, 120, OBSIDIAN_DEEP, 2.2);
  strokeRoyalFiligree(ctx, traceShield, 2.4, 'gold');

  fillCiyingNeonCore(
    ctx,
    () => tracePoly(ctx, [cx, 67, cx + 13, 75, cx + 11, 95, cx, 111, cx - 11, 95, cx - 13, 75]),
    cx - 13,
    67,
    cx + 13,
    111,
    streamer,
    0.95,
  );

  drawFacetedMirGem(ctx, cx, 88, 10.5, 13.5, 'diamond', p.glowColor || 0xff2e63, 0, 'gold', isPrismatic);
  drawDiamondStarSpark(ctx, cx - 3, 82, 9.5, 0xffffff, 0.96);
}

/**
 * Entry point used by `gildedIconBakery.ts` to paint unmistakable Mir Special Rings & Medals.
 */
export function paintAccessoryToCanvas(
  ctx: CanvasRenderingContext2D,
  params: AccessoryIconPaintParams,
): void {
  if (params.slot === 'ring') {
    paintMirSpecialRing(ctx, params);
  } else {
    paintMirNecklaceOrMedal(ctx, params);
  }
}
