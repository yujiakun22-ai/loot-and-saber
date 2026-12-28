import { clamp, TWO_PI } from '../../utils/math';
import { cacheGetPair, cacheSetPair, type BakedRelicPair, type GlintPoint } from './bakeCache';
import {
  GOLD_ANTIQUE,
  GOLD_BRIGHT,
  OBSIDIAN_DEEP,
  OBSIDIAN_INK,
  OBSIDIAN_STEEL,
  createWorldSurface,
  darken,
  drawDiamondStarSpark,
  drawFacetedMirGem,
  fillCiyingNeonCore,
  fillForgedObsidianPlate,
  finalizeSurface,
  hexCss,
  lighten,
  mixHex,
  paintZeroFilterFillBloom,
  paintZeroFilterStrokeBloom,
  resolveCiyingStreamer,
  strokeIncandescentSpine,
  strokeRoyalFiligree,
  tracePoly,
  type CiyingStreamerStops,
} from './ciyingPalette';

/* ============================================================================
 * Ten-Color Ciying 4.8-Head Mir Warlord Armor, Helmet & Greave-Boots Bakery
 * (`armorPainters.ts`)
 * ============================================================================
 * Bakes ALL 3 body slots (`armor`, `helmet`, `boots`) into cached high-DPI
 * `{ base, bloom }` pairs so BOTH PixiJS `PaperDoll` AND 2D `renderPaperDollPortrait`
 * AND `144×144` `gildedIconBakery` share 100% unified geometry with ZERO duplicate
 * vector code and ZERO per-frame polygon rasterization!
 *
 * 4.8-HEAD-TALL WARLORD ANCHOR CONTRACT:
 * - `getBakedBootsRelic` (`mode: 'single_leg'`):
 *     Hip pivot at (0, 0) (`leftLegPivot` / `rightLegPivot` at `y = -36`).
 *     Boot sole lands at `y = +36` (`y_world = 0` ground!).
 *   `getBakedBootsRelic` (`mode: 'icon_pair'`):
 *     Matched heroic pair of standing Ciying war-boots centered at (0, 0) for 144px icons!
 * - `getBakedArmorRelic`:
 *     Sternum / solar-plexus pivot at (0, 0) (`torsoPivot` at `y = -50`).
 *     Collar at `y = -14` (`-64` world), broad V-taper chest & towering jagged
 *     dragon-claw shoulder pauldrons (`x = ±34`, `y = -27`), armored vambraces,
 *     narrow waist belt at `y = +9`, and royal battle tassets/skirt down to `y = +34` (`-16` world).
 * - `getBakedHelmetRelic`:
 *     Head center pivot at (0, 0) (`headPivot` at `y = -72`).
 *     Chiseled Mir Warlord chin at `y = +7.5`, stern eyes at `y = -1.8`, skull crown
 *     at `y = -11.5` (`-83.5` world -> 4.75 heads tall!), and sweeping Ciying dragon
 *     crown horns reaching `y = -26` (`-98` world).
 *     When `includeFace === false`, renders a hollow forged-shadow interior for 144px icons!
 * ============================================================================ */

export type HelmetBakeKind =
  | 'none'
  | 'leather'
  | 'iron'
  | 'dragon'
  | 'cyber'
  | 'lotus'
  | 'reaper'
  | 'thunder'
  | 'gold_crown';

export type ArmorBakeKind =
  | 'base'
  | 'cloth'
  | 'plate'
  | 'dragon'
  | 'cyber'
  | 'lotus'
  | 'thunder'
  | 'abyss'
  | 'gold';

export type BootsBakeKind =
  | 'base'
  | 'leather'
  | 'iron'
  | 'dragon'
  | 'cyber'
  | 'cloud'
  | 'ghost_fire'
  | 'gold';

export interface HelmetBakeParams {
  kind: HelmetBakeKind;
  primaryColor: number;
  secondaryColor: number;
  glowColor: number;
  glowIntensity: number;
  eyeGlowColor: number | null;
  rarityRank: number;
  prismatic?: boolean;
  /** True on live PaperDoll / Portrait; false on standalone 144×144 helmet icons */
  includeFace?: boolean;
}

export interface ArmorBakeParams {
  kind: ArmorBakeKind;
  primaryColor: number;
  secondaryColor: number;
  glowColor: number;
  glowIntensity: number;
  rarityRank: number;
  prismatic?: boolean;
  /** True on PaperDoll / Portrait to include armored arms & battle skirt; false trims slightly for tight icon framing if desired */
  includeArms?: boolean;
}

export interface BootsBakeParams {
  kind: BootsBakeKind;
  primaryColor: number;
  secondaryColor: number;
  glowColor: number;
  glowIntensity: number;
  rarityRank: number;
  prismatic?: boolean;
  mode?: 'single_leg' | 'icon_pair';
}

/* ============================================================================
 * 1. ARMOR + CIYING DRAGON-CLAW PAULDRONS + HOLLOWED NEON CHEST CORE
 * ============================================================================ */

function paintWarlordArmor(
  p: ArmorBakeParams,
  streamer: CiyingStreamerStops,
  prismatic: boolean,
): BakedRelicPair {
  const dpr = 3.4;
  const includeArms = p.includeArms !== false;
  const baseSurf = createWorldSurface(-40, 40, -32, 38, dpr);
  const bloomSurf = createWorldSurface(-40, 40, -32, 38, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;

  const isLowTier = (p.kind === 'base' || p.kind === 'cloth') && p.rarityRank <= 1;
  const isPlateOnly = p.kind === 'plate' && p.rarityRank <= 2 && p.glowIntensity < 0.35;
  const isCiyingHigh = !isLowTier && !isPlateOnly;
  const glowStr = Math.max(isCiyingHigh ? 0.78 : 0.15, p.glowIntensity);
  const metal: 'gold' | 'silver' = isLowTier || isPlateOnly ? 'silver' : 'gold';
  const plateTint = isLowTier
    ? p.primaryColor || 0x475569
    : p.kind === 'plate'
      ? mixHex(OBSIDIAN_STEEL, p.primaryColor || 0x64748b, 0.45)
      : p.kind === 'gold'
        ? 0x4a3010
        : p.kind === 'lotus'
          ? 0x12383b
          : p.kind === 'abyss'
            ? 0x221236
            : OBSIDIAN_STEEL;

  // 1. Rear Crimson/Obsidian Flowing Warlord Battle-Cape Skirt (behind thighs, matching Inner-View & Screenshot!)
  if (p.kind !== 'base') {
    const skirtCol =
      p.kind === 'lotus'
        ? 0x0f5257
        : p.kind === 'abyss'
          ? 0x3b0764
          : p.kind === 'cyber'
            ? 0x172554
            : 0x6e111b;
    ctx.save();
    tracePoly(ctx, [-14, 7, 14, 7, 23, 33, 14, 30, 0, 35, -14, 30, -23, 33]);
    const sg = ctx.createLinearGradient(0, 7, 0, 35);
    sg.addColorStop(0, hexCss(skirtCol));
    sg.addColorStop(0.75, hexCss(darken(skirtCol, 0.42)));
    sg.addColorStop(1, hexCss(OBSIDIAN_INK));
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.strokeStyle = hexCss(metal === 'gold' ? GOLD_ANTIQUE : 0x64748b);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  // 2. Muscular Armored Vambraces & Gauntlet Arms (connecting shoulders to weapon/offhand pivots!)
  if (includeArms) {
    for (const dir of [-1, 1] as const) {
      const wristX = dir === 1 ? 18.5 : -20.5;
      const wristY = dir === 1 ? 5.0 : 4.0;
      fillForgedObsidianPlate(
        ctx,
        () =>
          tracePoly(ctx, [
            dir * 12,
            -11,
            dir * 18,
            -9,
            wristX + dir * 3.2,
            wristY - 2,
            wristX,
            wristY + 3.5,
            dir * 13,
            -1,
          ]),
        Math.min(dir * 12, wristX - 4),
        -11,
        Math.max(dir * 12, wristX + 4),
        wristY + 4,
        plateTint,
        1.3,
      );
      // Gold gauntlet cuff & armoured fist
      strokeRoyalFiligree(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(dir * 15.5, -3.5);
          ctx.lineTo(wristX + dir * 1.5, wristY - 0.5);
        },
        1.35,
        metal,
      );
      ctx.beginPath();
      ctx.arc(wristX, wristY + 0.8, 3.3, 0, TWO_PI);
      ctx.fillStyle = hexCss(OBSIDIAN_DEEP);
      ctx.fill();
      ctx.strokeStyle = hexCss(metal === 'gold' ? GOLD_ANTIQUE : 0x94a3b8);
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
  }

  // 3. Layered Armored Hip Tassets (Faulds) & Center Dragon-Fang Battle Tabard (`y = +8 .. +31`)
  for (const dir of [-1, 1] as const) {
    const traceTasset = (c: CanvasRenderingContext2D) =>
      tracePoly(c, [
        dir * 5,
        8.5,
        dir * 13.5,
        7.5,
        dir * 18.5,
        24.5,
        dir * 11.5,
        27.5,
        dir * 6.5,
        18.5,
      ]);
    fillForgedObsidianPlate(
      ctx,
      () => traceTasset(ctx),
      Math.min(dir * 5, dir * 19),
      7,
      Math.max(dir * 5, dir * 19),
      28,
      plateTint,
      1.35,
    );
    if (!isLowTier) {
      strokeRoyalFiligree(ctx, () => traceTasset(ctx), 1.15, metal);
    }
  }

  // Center long battle tabard with glowing Ciying rune spearhead
  const traceTabard = (c: CanvasRenderingContext2D) =>
    tracePoly(c, [-5.2, 9, 5.2, 9, 6.4, 25, 0, 32.5, -6.4, 25]);
  fillForgedObsidianPlate(ctx, () => traceTabard(ctx), -6.5, 9, 6.5, 33, OBSIDIAN_DEEP, 1.3);
  if (isCiyingHigh) {
    fillCiyingNeonCore(
      ctx,
      () => tracePoly(ctx, [-2.6, 13, 2.6, 13, 3.2, 23.5, 0, 28.5, -3.2, 23.5]),
      -3,
      13,
      3,
      29,
      streamer,
      0.92,
    );
  }
  if (!isLowTier) {
    strokeRoyalFiligree(ctx, () => traceTabard(ctx), 1.25, metal);
  }

  // 4. Broad Heroic V-Taper Mir Warlord Chest Cuirass (`y = -14 .. +9`, 34px upper chest -> 20px waist!)
  const traceCuirass = (c: CanvasRenderingContext2D) =>
    tracePoly(c, [
      -8.5,
      -14.5,
      0,
      -12.5,
      8.5,
      -14.5,
      17.2,
      -11.0,
      15.2,
      -1.5,
      10.4,
      8.8,
      0,
      11.2,
      -10.4,
      8.8,
      -15.2,
      -1.5,
      -17.2,
      -11.0,
    ]);
  fillForgedObsidianPlate(ctx, () => traceCuirass(ctx), -18, -15, 18, 12, plateTint, 1.55);

  // Layer ③: Hollowed V-Wing Neon / Ten-Color Prismatic Chest Core (`镂空十彩流光胸核`)!
  const traceChestCore = (c: CanvasRenderingContext2D) =>
    tracePoly(c, [
      0,
      -9.2,
      10.8,
      -12.2,
      8.6,
      -3.2,
      0,
      4.5,
      -8.6,
      -3.2,
      -10.8,
      -12.2,
    ]);

  if (isCiyingHigh) {
    fillCiyingNeonCore(ctx, () => traceChestCore(ctx), -11, -12, 11, 5, streamer, 1);
    // Sculpted obsidian dragon-rib bars crossing over the glowing reactor core!
    strokeRoyalFiligree(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(-11.5, -8.2);
        ctx.lineTo(0, -3.5);
        ctx.lineTo(11.5, -8.2);
        ctx.moveTo(-9.5, -2.5);
        ctx.lineTo(0, 2.5);
        ctx.lineTo(9.5, -2.5);
      },
      1.35,
      metal,
    );
    strokeIncandescentSpine(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(0, -8.2);
        ctx.lineTo(0, 3.5);
      },
      1.15,
      streamer.hot,
    );
  } else if (!isLowTier) {
    strokeRoyalFiligree(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(-12, -9);
        ctx.lineTo(0, -3);
        ctx.lineTo(12, -9);
      },
      1.4,
      metal,
    );
  }

  // Ornate Dragon-Crest Championship Waist Belt (`y = +7 .. +11`)
  strokeRoyalFiligree(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(-11.2, 8.2);
      ctx.lineTo(0, 10.8);
      ctx.lineTo(11.2, 8.2);
    },
    2.1,
    metal,
  );
  if (!isLowTier) {
    drawFacetedMirGem(
      ctx,
      0,
      9.4,
      3.4,
      3.8,
      'diamond',
      p.glowColor || GOLD_BRIGHT,
      0,
      metal,
      prismatic,
    );
  }

  // 5. Towering Jagged Ciying Dragon-Claw Shoulder Pauldrons (`刺影尖刺肩甲`)!
  const glints: GlintPoint[] = [];
  if (!isLowTier) {
    for (const dir of [-1, 1] as const) {
      if (isCiyingHigh) {
        // Upper razor horn + wide sweeping outer dragon-claw blade + lower serrated guard!
        const traceUpperHorn = (c: CanvasRenderingContext2D) =>
          tracePoly(c, [
            dir * 12,
            -13,
            dir * 23,
            -27.5, // Towering inner shoulder horn!
            dir * 21,
            -15,
          ]);
        fillForgedObsidianPlate(
          ctx,
          () => traceUpperHorn(ctx),
          Math.min(dir * 12, dir * 24),
          -28,
          Math.max(dir * 12, dir * 24),
          -13,
          OBSIDIAN_DEEP,
          1.35,
        );

        const traceMainPauldron = (c: CanvasRenderingContext2D) =>
          tracePoly(c, [
            dir * 10.5,
            -13.5,
            dir * 24,
            -20.5,
            dir * 35.5,
            -23.5, // Wide dramatic Mir Warlord shoulder spike!
            dir * 29.5,
            -12.5,
            dir * 33.5,
            -9.0, // Secondary serrated barb!
            dir * 22.5,
            -4.5,
            dir * 11.5,
            -6.0,
          ]);
        fillForgedObsidianPlate(
          ctx,
          () => traceMainPauldron(ctx),
          Math.min(dir * 10, dir * 36),
          -24,
          Math.max(dir * 10, dir * 36),
          -4,
          plateTint,
          1.5,
        );

        // Glowing neon slit inside each dragon-claw pauldron
        const tracePauldronSlit = (c: CanvasRenderingContext2D) =>
          tracePoly(c, [
            dir * 13.5,
            -11.5,
            dir * 31.5,
            -20.5,
            dir * 25.5,
            -11.0,
            dir * 14.0,
            -8.2,
          ]);
        fillCiyingNeonCore(
          ctx,
          () => tracePauldronSlit(ctx),
          dir * 13,
          -21,
          dir * 32,
          -8,
          streamer,
          0.96,
        );

        strokeRoyalFiligree(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(dir * 11, -13);
            ctx.lineTo(dir * 24, -20);
            ctx.lineTo(dir * 34.5, -23);
            ctx.moveTo(dir * 12, -6.5);
            ctx.lineTo(dir * 23, -5);
          },
          1.45,
          metal,
        );
        drawFacetedMirGem(
          ctx,
          dir * 18.5,
          -11.2,
          2.8,
          2.8,
          'diamond',
          p.glowColor || 0xff2e63,
          0,
          metal,
          prismatic,
        );

        paintZeroFilterFillBloom(
          bctx,
          () => tracePauldronSlit(bctx),
          streamer.primary,
          streamer.secondary,
          glowStr * 0.88,
          prismatic,
        );
      } else {
        // Standard knight plate rounded pauldrons
        const traceSimplePauldron = (c: CanvasRenderingContext2D) =>
          tracePoly(c, [dir * 11, -13, dir * 23, -15, dir * 22, -5, dir * 11, -5]);
        fillForgedObsidianPlate(
          ctx,
          () => traceSimplePauldron(ctx),
          Math.min(dir * 11, dir * 23),
          -15,
          Math.max(dir * 11, dir * 23),
          -5,
          plateTint,
          1.35,
        );
        strokeRoyalFiligree(ctx, () => traceSimplePauldron(ctx), 1.2, metal);
      }
    }
  }

  // Central Sternum Jewel
  if (!isLowTier) {
    drawFacetedMirGem(
      ctx,
      0,
      -5.5,
      4.0,
      4.8,
      'diamond',
      p.glowColor || 0xff2e63,
      0,
      metal,
      prismatic,
    );
  }

  if (isCiyingHigh) {
    paintZeroFilterFillBloom(
      bctx,
      () => traceChestCore(bctx),
      streamer.primary,
      streamer.secondary,
      glowStr * 1.0,
      prismatic,
    );
    paintZeroFilterStrokeBloom(
      bctx,
      () => {
        bctx.beginPath();
        bctx.moveTo(-10, -11);
        bctx.lineTo(0, 3.8);
        bctx.lineTo(10, -11);
      },
      streamer.primary,
      streamer.secondary,
      0xffffff,
      glowStr * 0.85,
      1.8,
      prismatic,
    );
    const sparkCol = prismatic ? 0xffffff : streamer.hot;
    drawDiamondStarSpark(bctx, 0, -5.5, 5.2, sparkCol, 0.94);
    glints.push(
      { x: 0, y: -5.5, color: sparkCol, scale: 0.95 },
      { x: -33, y: -22, color: sparkCol, scale: 0.72 },
      { x: 33, y: -22, color: sparkCol, scale: 0.72 },
    );
  }

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: glints,
  };
}

/* ============================================================================
 * 2. SCULPTED 4.8-HEAD MIR WARLORD FACE & CIYING HORNED CROWN HELM
 * ============================================================================ */

function paintChiseledWarlordHeadBase(ctx: CanvasRenderingContext2D, bareHair: boolean): void {
  // Muscular armored neck column tucking into armor collar (`y = +5 .. +10.5`)
  tracePoly(ctx, [-4.4, 4.5, 4.4, 4.5, 5.2, 10.5, -5.2, 10.5]);
  ctx.fillStyle = '#c48f6b';
  ctx.fill();
  ctx.strokeStyle = '#24130e';
  ctx.lineWidth = 1.0;
  ctx.stroke();

  if (bareHair) {
    // Sweeping dark battle-locks behind neck & ears
    tracePoly(ctx, [-9.5, -3, -12.5, 6, -7.5, 8.5, 7.5, 8.5, 12.5, 6, 9.5, -3]);
    ctx.fillStyle = '#1b1524';
    ctx.fill();
  }

  // Chiseled heroic Legend of Mir Warlord jaw & cheekbones (compact 13.6×18px head — NOT chibi!)
  ctx.beginPath();
  ctx.moveTo(-7.0, -7.5);
  ctx.lineTo(7.0, -7.5);
  ctx.lineTo(7.2, -0.5);
  ctx.lineTo(5.4, 4.8);
  ctx.lineTo(0, 7.8); // Strong sculpted warrior chin!
  ctx.lineTo(-5.4, 4.8);
  ctx.lineTo(-7.2, -0.5);
  ctx.closePath();
  const skin = ctx.createLinearGradient(-6, -7, 6, 8);
  skin.addColorStop(0.0, '#fbd5b5');
  skin.addColorStop(0.55, '#e8b38c');
  skin.addColorStop(1.0, '#b57b56');
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.strokeStyle = '#2b1610';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Stern warrior nose bridge & confident battle-hardened mouth line
  ctx.strokeStyle = 'rgba(112, 58, 38, 0.78)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(0.4, -2.0);
  ctx.lineTo(0.9, 1.8);
  ctx.lineTo(-0.3, 2.2);
  ctx.moveTo(-2.3, 4.4);
  ctx.lineTo(2.4, 4.3);
  ctx.stroke();

  // Fierce sharp warrior eyes & dark sword-brows (`剑眉星目`)
  ctx.fillStyle = '#140f1d';
  tracePoly(ctx, [-5.4, -3.2, -1.3, -2.4, -1.5, -1.4, -5.2, -2.1]);
  ctx.fill();
  tracePoly(ctx, [5.4, -3.2, 1.3, -2.4, 1.5, -1.4, 5.2, -2.1]);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-4.4, -2.0, 2.5, 1.3);
  ctx.fillRect(2.1, -2.0, 2.5, 1.3);
  ctx.fillStyle = '#2a1810';
  ctx.fillRect(-3.5, -2.0, 1.3, 1.3);
  ctx.fillRect(2.8, -2.0, 1.3, 1.3);

  if (bareHair) {
    // Swept spiky black warlord hair + golden forehead headband (`幻彩狂雷` bare-head warlord style!)
    tracePoly(ctx, [
      -8.2,
      -2.0,
      -10.2,
      -8.5,
      -6.0,
      -13.5,
      0,
      -15.2,
      6.5,
      -13.5,
      10.2,
      -8.5,
      8.2,
      -2.0,
      5.8,
      -6.2,
      1.5,
      -4.2,
      -2.2,
      -6.5,
      -5.8,
      -4.5,
    ]);
    ctx.fillStyle = '#221a2e';
    ctx.fill();
    ctx.strokeStyle = hexCss(OBSIDIAN_INK);
    ctx.lineWidth = 1.25;
    ctx.stroke();

    strokeRoyalFiligree(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(-7.2, -4.8);
        ctx.quadraticCurveTo(0, -3.5, 7.2, -4.8);
      },
      1.3,
      'gold',
    );
  }
}

function paintWarlordHelmet(
  p: HelmetBakeParams,
  streamer: CiyingStreamerStops,
  prismatic: boolean,
): BakedRelicPair {
  const dpr = 3.4;
  const includeFace = p.includeFace !== false;
  const baseSurf = createWorldSurface(-30, 30, -30, 14, dpr);
  const bloomSurf = createWorldSurface(-30, 30, -30, 14, dpr);
  const ctx = baseSurf.ctx;
  const bctx = bloomSurf.ctx;

  if (p.kind === 'none') {
    paintChiseledWarlordHeadBase(ctx, true);
    return {
      base: finalizeSurface(baseSurf),
      bloom: finalizeSurface(bloomSurf),
      glintPoints: [],
    };
  }

  const isLowTier = (p.kind === 'leather' || p.kind === 'iron') && p.rarityRank <= 1;
  const metal: 'gold' | 'silver' = isLowTier ? 'silver' : 'gold';
  const glowStr = Math.max(isLowTier ? 0.1 : 0.78, p.glowIntensity);

  if (includeFace && p.kind !== 'reaper') {
    paintChiseledWarlordHeadBase(ctx, false);
  } else {
    // Hollow dark forged interior for standalone 144×144 icon or reaper hood!
    tracePoly(ctx, [-8.2, -7.5, 8.2, -7.5, 7.6, 5.5, 0, 8.5, -7.6, 5.5]);
    ctx.fillStyle = '#07060d';
    ctx.fill();
  }

  if (p.kind === 'lotus') {
    // 皓月天尊道冠 / 残月無雙道冠: Aristocratic Daoist Jade-Gold Immortal Hair-Crown & Hairpin
    if (includeFace) {
      // Flowing dark-silver/black immortal hair framing temples
      tracePoly(ctx, [-8.2, -4, -9.8, 7, -6.4, 7, -6.8, -4]);
      ctx.fillStyle = '#1e2436';
      ctx.fill();
      tracePoly(ctx, [8.2, -4, 9.8, 7, 6.4, 7, 6.8, -4]);
      ctx.fill();
    }
    fillForgedObsidianPlate(
      ctx,
      () => tracePoly(ctx, [-8.5, -5.2, 8.5, -5.2, 7.5, -11.5, -7.5, -11.5]),
      -9,
      -12,
      9,
      -5,
      0x114247,
      1.3,
    );
    // Horizontal jade-gold spirit hairpin
    strokeRoyalFiligree(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(-16.5, -12.2);
        ctx.lineTo(16.5, -12.2);
      },
      1.6,
      'gold',
    );
    const traceLotusCrest = (c: CanvasRenderingContext2D) =>
      tracePoly(c, [0, -24.5, 5.5, -14.5, 3.8, -8.5, -3.8, -8.5, -5.5, -14.5]);
    fillForgedObsidianPlate(ctx, () => traceLotusCrest(ctx), -6, -25, 6, -8, 0x134e4a, 1.3);
    fillCiyingNeonCore(
      ctx,
      () => tracePoly(ctx, [0, -22.5, 3.5, -14.5, 0, -9.5, -3.5, -14.5]),
      -4,
      -23,
      4,
      -9,
      streamer,
      1,
    );
    strokeRoyalFiligree(ctx, () => traceLotusCrest(ctx), 1.35, 'gold');
    drawFacetedMirGem(ctx, 0, -13.5, 3.2, 4.2, 'diamond', p.glowColor || 0x00f0ff, 0, 'gold', prismatic);
  } else if (p.kind === 'reaper') {
    // 浴血刺影鬼面盔 / 死神刺兜: Spiked Obsidian Hood + Glowing Demon Visor
    const traceHood = (c: CanvasRenderingContext2D) =>
      tracePoly(c, [
        -11.5,
        7.5,
        -13.5,
        -5.5,
        -8.5,
        -16.5,
        0,
        -22.5,
        8.5,
        -16.5,
        13.5,
        -5.5,
        11.5,
        7.5,
        7.2,
        4.5,
        7.5,
        -3.5,
        -7.5,
        -3.5,
        -7.2,
        4.5,
      ]);
    fillForgedObsidianPlate(ctx, () => traceHood(ctx), -14, -23, 14, 8, 0x220c38, 1.5);
    for (const dir of [-1, 1] as const) {
      fillForgedObsidianPlate(
        ctx,
        () => tracePoly(ctx, [dir * 7, -11, dir * 19, -23, dir * 11.5, -6]),
        Math.min(dir * 7, dir * 19),
        -23,
        Math.max(dir * 7, dir * 19),
        -6,
        OBSIDIAN_STEEL,
        1.3,
      );
    }
    strokeRoyalFiligree(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(-8.5, -4.0);
        ctx.lineTo(0, -1.5);
        ctx.lineTo(8.5, -4.0);
      },
      1.45,
      'gold',
    );
    drawFacetedMirGem(ctx, 0, -11.5, 3.0, 4.0, 'diamond', p.glowColor || 0xd946ef, 0, 'gold', prismatic);
  } else {
    // Classic Hardcore Legend of Mir Ciying Horned War-Helm & Sovereign Crown (`刺影尖角神盔` — Spec Sheet Row 2 #1!)
    // Cheek guards & skull dome leaving heroic jaw/mouth framed cleanly
    const traceDome = (c: CanvasRenderingContext2D) => {
      c.beginPath();
      c.moveTo(-9.2, -3.5);
      c.quadraticCurveTo(-9.5, -14.5, 0, -15.2);
      c.quadraticCurveTo(9.5, -14.5, 9.2, -3.5);
      c.lineTo(9.6, 5.2);
      c.lineTo(5.6, 7.2);
      c.lineTo(5.8, -1.0);
      c.lineTo(0, -0.2); // Nasal guard tip!
      c.lineTo(-5.8, -1.0);
      c.lineTo(-5.6, 7.2);
      c.lineTo(-9.6, 5.2);
      c.closePath();
    };
    fillForgedObsidianPlate(
      ctx,
      () => traceDome(ctx),
      -10,
      -16,
      10,
      8,
      isLowTier ? 0x64748b : p.kind === 'gold_crown' ? 0x5c380e : OBSIDIAN_STEEL,
      1.45,
    );

    // Sweeping Twin Dragon-Horns / Lightning Wings (`刺影尖角`)!
    if (!isLowTier) {
      for (const dir of [-1, 1] as const) {
        const traceHorn = (c: CanvasRenderingContext2D) => {
          c.beginPath();
          c.moveTo(dir * 7.2, -9.5);
          c.quadraticCurveTo(dir * 18.5, -14.5, dir * 22.5, -26.5);
          c.quadraticCurveTo(dir * 18.0, -9.5, dir * 9.2, -4.5);
          c.closePath();
        };
        fillForgedObsidianPlate(
          ctx,
          () => traceHorn(ctx),
          Math.min(dir * 7, dir * 23),
          -27,
          Math.max(dir * 7, dir * 23),
          -4,
          OBSIDIAN_DEEP,
          1.4,
        );
        fillCiyingNeonCore(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(dir * 8.5, -8.2);
            ctx.quadraticCurveTo(dir * 17.5, -13.5, dir * 21.8, -25.5);
            ctx.quadraticCurveTo(dir * 16.5, -10.5, dir * 9.2, -6.0);
            ctx.closePath();
          },
          dir * 8,
          -26,
          dir * 22,
          -6,
          streamer,
          0.95,
        );
        strokeRoyalFiligree(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(dir * 7.5, -9.2);
            ctx.quadraticCurveTo(dir * 18, -14, dir * 22, -26);
          },
          1.35,
          metal,
        );
      }

      // Towering Central Royal Dragon-Crown Fin
      const traceCrest = (c: CanvasRenderingContext2D) =>
        tracePoly(c, [0, -25.5, 4.8, -14.0, 2.8, -4.0, 0, 0.2, -2.8, -4.0, -4.8, -14.0]);
      fillForgedObsidianPlate(ctx, () => traceCrest(ctx), -5, -26, 5, 1, OBSIDIAN_DEEP, 1.3);
      strokeRoyalFiligree(
        ctx,
        () => {
          traceCrest(ctx);
          ctx.moveTo(-9.2, -4.2);
          ctx.lineTo(0, -1.8);
          ctx.lineTo(9.2, -4.2);
        },
        1.45,
        metal,
      );
      drawFacetedMirGem(
        ctx,
        0,
        -10.5,
        3.0,
        4.2,
        'diamond',
        p.glowColor || 0xff2e63,
        0,
        metal,
        prismatic,
      );
    } else {
      // Simple iron brow band
      strokeRoyalFiligree(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-9.2, -4.2);
          ctx.lineTo(9.2, -4.2);
        },
        1.4,
        'silver',
      );
    }
  }

  // Blazing Visor Eye-Slits (`发光战神双眸`)!
  const eyeCol = p.eyeGlowColor ?? (isLowTier ? null : p.glowColor || streamer.primary);
  const glints: GlintPoint[] = [];
  if (eyeCol !== null || !includeFace) {
    const eCol = eyeCol ?? 0xff8c00;
    for (const dir of [-1, 1] as const) {
      tracePoly(ctx, [dir * 1.6, -1.5, dir * 5.6, -2.5, dir * 4.8, -0.8, dir * 1.8, -0.5]);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      paintZeroFilterStrokeBloom(
        bctx,
        () => {
          bctx.beginPath();
          bctx.moveTo(dir * 1.6, -1.2);
          bctx.lineTo(dir * 5.6, -2.2);
        },
        eCol,
        lighten(eCol, 0.5),
        0xffffff,
        Math.max(0.65, glowStr),
        1.6,
        prismatic,
      );
    }
  }

  if (!isLowTier) {
    paintZeroFilterStrokeBloom(
      bctx,
      () => {
        bctx.beginPath();
        bctx.moveTo(-8, -9);
        bctx.quadraticCurveTo(-18, -14, -22, -25.5);
        bctx.moveTo(8, -9);
        bctx.quadraticCurveTo(18, -14, 22, -25.5);
        bctx.moveTo(0, -24);
        bctx.lineTo(0, -8);
      },
      streamer.primary,
      streamer.secondary,
      0xffffff,
      glowStr * 0.85,
      1.6,
      prismatic,
    );
    const sparkCol = prismatic ? 0xffffff : streamer.hot;
    drawDiamondStarSpark(bctx, 0, -10.5, 4.4, sparkCol, 0.92);
    glints.push({ x: 0, y: -10.5, color: sparkCol, scale: 0.82 });
  }

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: glints,
  };
}

/* ============================================================================
 * 3. ARTICULATED MIR WARLORD THIGH, KNEE POLEYN & CIYING GREAVE-BOOTS
 * ============================================================================ */

function drawSingleGreaveBootGeometry(
  ctx: CanvasRenderingContext2D,
  bctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  p: BootsBakeParams,
  streamer: CiyingStreamerStops,
  prismatic: boolean,
  drawThigh: boolean,
): void {
  const isLowTier = (p.kind === 'base' || p.kind === 'leather') && p.rarityRank <= 1;
  const metal: 'gold' | 'silver' = isLowTier || (p.kind === 'iron' && p.rarityRank <= 2) ? 'silver' : 'gold';
  const plateTint = isLowTier
    ? p.primaryColor || 0x44403c
    : p.kind === 'gold'
      ? 0x5c3a10
      : p.kind === 'cloud'
        ? 0x11484d
        : OBSIDIAN_STEEL;
  const glowStr = Math.max(isLowTier ? 0.08 : 0.72, p.glowIntensity);

  ctx.save();
  ctx.translate(ox, oy);
  bctx.save();
  bctx.translate(ox, oy);

  if (drawThigh) {
    // Upper armored thigh cuisse (`y = 0 .. 15`)
    fillForgedObsidianPlate(
      ctx,
      () => tracePoly(ctx, [-4.8, 0, 4.8, 0, 4.4, 15.5, -4.4, 15.5]),
      -5,
      0,
      5,
      16,
      0x181c2c,
      1.25,
    );
  }

  // Flared Legend of Mir Armored Shin Greave (`y = 14 .. 31`)
  const traceGreave = (c: CanvasRenderingContext2D) =>
    tracePoly(c, [
      -5.0,
      14.5,
      5.2,
      14.5,
      6.0,
      21.5,
      4.8,
      30.5,
      -4.6,
      30.5,
      -5.6,
      22.0,
    ]);
  fillForgedObsidianPlate(ctx, () => traceGreave(ctx), -6, 14, 6, 31, plateTint, 1.35);

  // Rear calf flame-spur / cyber-wing fin (`烈焰战靴` — Spec Sheet Row 2 #3!)
  if (!isLowTier) {
    const traceFin = (c: CanvasRenderingContext2D) =>
      tracePoly(c, [-4.8, 17.5, -10.5, 13.5, -8.2, 23.5, -4.6, 26.5]);
    fillForgedObsidianPlate(ctx, () => traceFin(ctx), -11, 13, -4, 27, OBSIDIAN_DEEP, 1.15);
    fillCiyingNeonCore(ctx, () => traceFin(ctx), -10, 14, -5, 26, streamer, 0.94);
    paintZeroFilterFillBloom(
      bctx,
      () => traceFin(bctx),
      streamer.primary,
      streamer.secondary,
      glowStr * 0.85,
      prismatic,
    );
  }

  // Glowing vertical Ciying neon shin channel
  if (!isLowTier && p.rarityRank >= 2) {
    const traceShinCore = (c: CanvasRenderingContext2D) =>
      tracePoly(c, [-1.4, 17.5, 2.2, 17.5, 1.8, 29.5, -1.2, 29.5]);
    fillCiyingNeonCore(ctx, () => traceShinCore(ctx), -2, 17, 3, 30, streamer, 1);
    paintZeroFilterStrokeBloom(
      bctx,
      () => {
        bctx.beginPath();
        bctx.moveTo(0.4, 17.5);
        bctx.lineTo(0.4, 30.5);
      },
      streamer.primary,
      streamer.secondary,
      0xffffff,
      glowStr * 0.82,
      1.4,
      prismatic,
    );
  }

  // Heavy Clawed Sabaton Foot (`y = 29 .. 36`, pointing slightly forward toward +X!)
  const traceSabaton = (c: CanvasRenderingContext2D) =>
    tracePoly(c, [
      -5.2,
      29.5,
      5.0,
      29.5,
      9.8,
      33.5,
      10.4,
      35.8,
      -5.6,
      35.8,
      -6.0,
      32.5,
    ]);
  fillForgedObsidianPlate(ctx, () => traceSabaton(ctx), -6, 29, 11, 36, plateTint, 1.35);
  if (!isLowTier) {
    strokeRoyalFiligree(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(-4.8, 30.0);
        ctx.lineTo(4.8, 30.0);
        ctx.lineTo(9.5, 34.5);
      },
      1.2,
      metal,
    );
  }

  // Sharp Spiked Knee Poleyn (`刺影尖刺护膝` at `y = 14.5`)
  const traceKnee = (c: CanvasRenderingContext2D) =>
    tracePoly(c, [0.5, 9.8, 5.4, 14.5, 0.5, 19.2, -4.6, 14.5]);
  fillForgedObsidianPlate(ctx, () => traceKnee(ctx), -5, 9, 6, 20, plateTint, 1.25);
  if (!isLowTier) {
    strokeRoyalFiligree(ctx, () => traceKnee(ctx), 1.2, metal);
    drawFacetedMirGem(
      ctx,
      0.5,
      14.5,
      2.0,
      2.4,
      'diamond',
      p.glowColor || GOLD_BRIGHT,
      0,
      metal,
      prismatic,
    );
  }

  ctx.restore();
  bctx.restore();
}

function paintWarlordBoots(
  p: BootsBakeParams,
  streamer: CiyingStreamerStops,
  prismatic: boolean,
): BakedRelicPair {
  const dpr = 3.4;
  const mode = p.mode ?? 'single_leg';

  if (mode === 'icon_pair') {
    // Standalone 144×144 Equipment Icon Mode: Matched heroic pair of Ciying War-Boots!
    const baseSurf = createWorldSurface(-24, 24, -22, 22, dpr);
    const bloomSurf = createWorldSurface(-24, 24, -22, 22, dpr);
    // Shift y = 10..36 so boots center cleanly around (0, 0)
    drawSingleGreaveBootGeometry(baseSurf.ctx, bloomSurf.ctx, -7.5, -24.5, p, streamer, prismatic, false);
    drawSingleGreaveBootGeometry(baseSurf.ctx, bloomSurf.ctx, 5.5, -21.5, p, streamer, prismatic, false);
    return {
      base: finalizeSurface(baseSurf),
      bloom: finalizeSurface(bloomSurf),
      glintPoints: [],
    };
  }

  // PaperDoll Articulated Single-Leg Mode: Hip at (0, 0) -> Sole at y = +36
  const baseSurf = createWorldSurface(-13, 14, -3, 39, dpr);
  const bloomSurf = createWorldSurface(-13, 14, -3, 39, dpr);
  drawSingleGreaveBootGeometry(baseSurf.ctx, bloomSurf.ctx, 0, 0, p, streamer, prismatic, true);

  return {
    base: finalizeSurface(baseSurf),
    bloom: finalizeSurface(bloomSurf),
    glintPoints: [],
  };
}

/* ============================================================================
 * Public Cached Entry Points (`helmet`, `armor`, `boots`)
 * ============================================================================ */

export function getBakedArmorRelic(params: ArmorBakeParams): BakedRelicPair {
  const prismatic = Boolean(params.prismatic);
  const includeArms = params.includeArms !== false;
  const key = [
    'ciying_arm',
    params.kind,
    prismatic ? 'prism' : 'solid',
    includeArms ? 'arms' : 'core',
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

  const baked = paintWarlordArmor(params, streamer, prismatic);
  cacheSetPair(key, baked);
  return baked;
}

export function getBakedHelmetRelic(params: HelmetBakeParams): BakedRelicPair {
  const prismatic = Boolean(params.prismatic);
  const includeFace = params.includeFace !== false;
  const key = [
    'ciying_hlm',
    params.kind,
    prismatic ? 'prism' : 'solid',
    includeFace ? 'face' : 'icon',
    params.primaryColor & 0xffffff,
    params.secondaryColor & 0xffffff,
    params.glowColor & 0xffffff,
    params.eyeGlowColor === null ? -1 : params.eyeGlowColor & 0xffffff,
    Math.round(clamp(params.glowIntensity, 0, 2) * 20),
    params.rarityRank,
  ].join('|');

  const cached = cacheGetPair(key);
  if (cached) return cached;

  const streamer = resolveCiyingStreamer({
    motif: params.kind === 'reaper' ? 'abyss' : params.kind,
    rarityRank: params.rarityRank,
    primaryColor: params.primaryColor,
    secondaryColor: params.secondaryColor,
    glowColor: params.glowColor,
    prismatic,
  });

  const baked = paintWarlordHelmet(params, streamer, prismatic);
  cacheSetPair(key, baked);
  return baked;
}

export function getBakedBootsRelic(params: BootsBakeParams): BakedRelicPair {
  const prismatic = Boolean(params.prismatic);
  const mode = params.mode ?? 'single_leg';
  const key = [
    'ciying_bts',
    params.kind,
    mode,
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
    motif: params.kind === 'cloud' ? 'lotus' : params.kind === 'ghost_fire' ? 'abyss' : params.kind,
    rarityRank: params.rarityRank,
    primaryColor: params.primaryColor,
    secondaryColor: params.secondaryColor,
    glowColor: params.glowColor,
    prismatic,
  });

  const baked = paintWarlordBoots(params, streamer, prismatic);
  cacheSetPair(key, baked);
  return baked;
}
