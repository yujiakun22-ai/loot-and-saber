import { RARITY_CONFIG, RARITY_RANK } from '../config/constants';
import {
  GOLD_ANTIQUE,
  GOLD_BRIGHT,
  OBSIDIAN_DEEP,
  OBSIDIAN_INK,
  getBakedArmorRelic,
  getBakedBootsRelic,
  getBakedHelmetRelic,
  getBakedOffhandRelic,
  getBakedWeaponRelic,
  getBakedWingRelic,
  getCachedIconDataUrl,
  hashString,
  paintAccessoryToCanvas,
  rgba,
  setCachedIconDataUrl,
  type ArmorBakeKind,
  type BakedRelicLayer,
  type BakedRelicPair,
  type BootsBakeKind,
  type HelmetBakeKind,
  type OffhandBakeKind,
  type WingBakeKind,
} from '../render/bakery';
import type { DarkGoldSetId, EquipSlot, RarityTier, WeaponArchetype } from '../types';
import { clamp, TWO_PI } from '../utils/math';

/* ============================================================================
 * Unified 144×144 Ten-Color Ciying Equipment Icon Bakery (`gildedIconBakery.ts`)
 * ============================================================================
 * Composes the exact `src/render/bakery/` 4-layer procedural painters directly
 * onto `144×144` Mir socket plaques so inventory icons, character inner-view,
 * and 60–120FPS battlefield PaperDoll share 100% 1:1 visual parity!
 * ============================================================================ */

export interface GildedIconBakeInput {
  slot: EquipSlot;
  weaponArchetype?: WeaponArchetype;
  modelId?: string;
  motif?: string;
  rarity?: RarityTier;
  setId?: DarkGoldSetId;
  primaryColor?: number;
  secondaryColor?: number;
  glowColor?: number;
  glowIntensity?: number;
  prismatic?: boolean;
  ciyingTierName?: string;
  isEmpty?: boolean;
}

const ICON_SIZE = 144;

function hasAny(haystack: string, tokens: readonly string[]): boolean {
  for (let i = 0; i < tokens.length; i++) {
    if (haystack.includes(tokens[i])) return true;
  }
  return false;
}

function resolveTagString(input: GildedIconBakeInput): string {
  return `${input.modelId ?? ''} ${input.motif ?? ''} ${input.setId ?? ''} ${input.ciyingTierName ?? ''}`.toLowerCase();
}

function isInputPrismatic(input: GildedIconBakeInput): boolean {
  if (input.prismatic) return true;
  if (input.setId === 'dragon_sovereign') return true;
  const tags = resolveTagString(input);
  return hasAny(tags, ['dragon_sovereign', 'kaitian', '开天', 'prismatic']);
}

function inferMotif(input: GildedIconBakeInput): string {
  if (input.motif) return input.motif.toLowerCase();
  const tags = resolveTagString(input);
  if (input.setId === 'dragon_sovereign' || hasAny(tags, ['dragon', 'crimson', 'flame'])) return 'dragon';
  if (input.setId === 'astral_saber' || hasAny(tags, ['cyber', 'astral', 'holo', 'plasma', 'neon', 'pulse'])) {
    return 'cyber';
  }
  if (input.setId === 'celestial_lotus' || hasAny(tags, ['lotus', 'swordcase', 'bagua'])) return 'lotus';
  if (input.setId === 'asgard_thunder' || hasAny(tags, ['thunder', 'asgard'])) return 'thunder';
  if (input.setId === 'abyss_reaper' || hasAny(tags, ['abyss', 'scythe', 'void', 'grimoire'])) return 'abyss';
  if (input.setId === 'greed_dragon' || hasAny(tags, ['gold', 'royal', 'greed'])) return 'gold';
  if (tags.includes('leather')) return 'leather';
  if (tags.includes('cloth')) return 'cloth';
  return 'iron';
}

function inferWingKind(input: GildedIconBakeInput, rarityRank: number): WingBakeKind {
  const tags = resolveTagString(input);
  if (hasAny(tags, ['celestial_lotus', 'lotus', 'bagua', 'halo', 'sword_ring'])) return 'lotus';
  if (hasAny(tags, ['dragon_sovereign', 'dragon', 'flame', 'lava', 'demon'])) return 'dragon';
  if (hasAny(tags, ['astral_saber', 'cyber', 'holo', 'astral', 'photon'])) return 'cyber';
  if (hasAny(tags, ['asgard_thunder', 'thunder', 'storm', 'lightning'])) return 'thunder';
  if (hasAny(tags, ['greed_dragon', 'gold', 'gem', 'royal', 'king'])) {
    return rarityRank >= 5 ? 'angel' : 'royal_gold';
  }
  if (hasAny(tags, ['abyss_reaper', 'abyss', 'shadow', 'reaper', 'void'])) return 'abyss';
  if (rarityRank >= 4) return 'angel';
  return 'cloth';
}

function inferOffhandKind(input: GildedIconBakeInput): OffhandBakeKind {
  const tags = resolveTagString(input);
  if (hasAny(tags, ['sword_case', 'swordcase', 'case', 'celestial_lotus', 'lotus'])) return 'sword_case';
  if (hasAny(tags, ['book', 'grimoire', 'tome', 'codex', 'spell'])) return 'spellbook';
  if (hasAny(tags, ['holo', 'cyber', 'astral', 'energy', 'pulse'])) return 'holo_shield';
  if (hasAny(tags, ['dragon', 'tower', 'bone', 'lava', 'flame'])) return 'dragon_tower';
  if (hasAny(tags, ['dagger', 'blade', 'knife', 'short'])) return 'dagger';
  return 'round_shield';
}

function inferArmorKind(input: GildedIconBakeInput, rarityRank: number): ArmorBakeKind {
  const tags = resolveTagString(input);
  if (hasAny(tags, ['dragon_sovereign', 'dragon', 'scale', 'lava'])) return 'dragon';
  if (hasAny(tags, ['astral_saber', 'cyber', 'mech', 'pulse', 'astral'])) return 'cyber';
  if (hasAny(tags, ['celestial_lotus', 'lotus', 'robe', 'taiji', 'jade'])) return 'lotus';
  if (hasAny(tags, ['asgard_thunder', 'thunder', 'storm'])) return 'thunder';
  if (hasAny(tags, ['abyss_reaper', 'abyss', 'reaper', 'shadow'])) return 'abyss';
  if (hasAny(tags, ['greed_dragon', 'gold', 'royal'])) return 'gold';
  if (hasAny(tags, ['plate', 'iron', 'steel', 'knight']) || rarityRank >= 2) return 'plate';
  return 'cloth';
}

function inferHelmetKind(input: GildedIconBakeInput, rarityRank: number): HelmetBakeKind {
  const tags = resolveTagString(input);
  if (hasAny(tags, ['dragon_sovereign', 'dragon', 'horn'])) return 'dragon';
  if (hasAny(tags, ['astral_saber', 'cyber', 'visor', 'astral'])) return 'cyber';
  if (hasAny(tags, ['celestial_lotus', 'lotus', 'jade'])) return 'lotus';
  if (hasAny(tags, ['abyss_reaper', 'abyss', 'reaper', 'hood', 'skull'])) return 'reaper';
  if (hasAny(tags, ['asgard_thunder', 'thunder', 'storm'])) return 'thunder';
  if (hasAny(tags, ['greed_dragon', 'gold', 'crown', 'king'])) return 'gold_crown';
  if (hasAny(tags, ['iron', 'steel', 'plate', 'knight', 'helm']) || rarityRank >= 2) return 'iron';
  return 'leather';
}

function inferBootsKind(input: GildedIconBakeInput, rarityRank: number): BootsBakeKind {
  const tags = resolveTagString(input);
  if (hasAny(tags, ['dragon', 'lava', 'flame', 'magma'])) return 'dragon';
  if (hasAny(tags, ['cyber', 'astral', 'hover', 'thruster', 'plasma'])) return 'cyber';
  if (hasAny(tags, ['lotus', 'cloud', 'celestial', 'jade'])) return 'cloud';
  if (hasAny(tags, ['abyss', 'reaper', 'ghost', 'shadow'])) return 'ghost_fire';
  if (hasAny(tags, ['gold', 'greed', 'royal'])) return 'gold';
  if (hasAny(tags, ['iron', 'steel', 'plate']) || rarityRank >= 2) return 'iron';
  return 'leather';
}

/* ============================================================================
 * Mir Plaque Backlight, Auto-Fitting Layer Composer & Star Motes
 * ============================================================================ */

function paintMirPlaqueBackdrop(
  ctx: CanvasRenderingContext2D,
  rarity: RarityTier,
  glowColor: number,
  prismatic: boolean,
): void {
  const rank = RARITY_RANK[rarity];
  if (rank < 1) return;

  ctx.save();
  if (prismatic || rarity === 'darkgold') {
    const g1 = ctx.createRadialGradient(56, 56, 4, 72, 72, 68);
    g1.addColorStop(0.0, rgba(0xff2e93, 0.34));
    g1.addColorStop(0.45, rgba(0x00f0ff, 0.2));
    g1.addColorStop(0.8, rgba(0xffd700, 0.12));
    g1.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, ICON_SIZE, ICON_SIZE);
  } else {
    const strength = clamp(0.14 + rank * 0.08, 0.16, 0.52);
    const g = ctx.createRadialGradient(72, 72, 4, 72, 72, 64);
    g.addColorStop(0.0, rgba(glowColor, strength));
    g.addColorStop(0.55, rgba(glowColor, strength * 0.38));
    g.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, ICON_SIZE, ICON_SIZE);
  }
  ctx.restore();
}

function computeRotatedBounds(
  layer: BakedRelicLayer,
  rotationRad: number,
): { rcx: number; rcy: number; spanX: number; spanY: number } {
  const x0 = -layer.anchorX * layer.worldWidth;
  const x1 = (1 - layer.anchorX) * layer.worldWidth;
  const y0 = -layer.anchorY * layer.worldHeight;
  const y1 = (1 - layer.anchorY) * layer.worldHeight;
  const c = Math.cos(rotationRad);
  const s = Math.sin(rotationRad);

  const corners: readonly [number, number][] = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [cx, cy] of corners) {
    const rx = cx * c - cy * s;
    const ry = cx * s + cy * c;
    if (rx < minX) minX = rx;
    if (rx > maxX) maxX = rx;
    if (ry < minY) minY = ry;
    if (ry > maxY) maxY = ry;
  }

  return {
    rcx: (minX + maxX) * 0.5,
    rcy: (minY + maxY) * 0.5,
    spanX: Math.max(1, maxX - minX),
    spanY: Math.max(1, maxY - minY),
  };
}

let iconBloomTintCanvas: HTMLCanvasElement | null = null;
let iconBloomTintCtx: CanvasRenderingContext2D | null = null;

function drawTintedBloomToIcon(
  ctx: CanvasRenderingContext2D,
  bloom: BakedRelicLayer,
  alpha: number,
  prismatic = false,
): void {
  if (bloom.width <= 2 && bloom.height <= 2) return;
  const dx = -bloom.anchorX * bloom.worldWidth;
  const dy = -bloom.anchorY * bloom.worldHeight;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp(alpha, 0, 1);

  if (prismatic && typeof document !== 'undefined') {
    if (!iconBloomTintCanvas) {
      iconBloomTintCanvas = document.createElement('canvas');
      iconBloomTintCtx = iconBloomTintCanvas.getContext('2d');
    }
    if (iconBloomTintCanvas && iconBloomTintCtx) {
      if (iconBloomTintCanvas.width < bloom.width || iconBloomTintCanvas.height < bloom.height) {
        iconBloomTintCanvas.width = Math.max(iconBloomTintCanvas.width, bloom.width);
        iconBloomTintCanvas.height = Math.max(iconBloomTintCanvas.height, bloom.height);
      }
      iconBloomTintCtx.globalCompositeOperation = 'source-over';
      iconBloomTintCtx.clearRect(0, 0, bloom.width, bloom.height);
      iconBloomTintCtx.drawImage(bloom.canvas, 0, 0);
      iconBloomTintCtx.globalCompositeOperation = 'source-in';
      const rainbow = iconBloomTintCtx.createLinearGradient(0, bloom.height, bloom.width, 0);
      rainbow.addColorStop(0.0, '#ff2e63');
      rainbow.addColorStop(0.2, '#ffd700');
      rainbow.addColorStop(0.42, '#10f59a');
      rainbow.addColorStop(0.65, '#00f0ff');
      rainbow.addColorStop(0.84, '#a855f7');
      rainbow.addColorStop(1.0, '#ff2e93');
      iconBloomTintCtx.fillStyle = rainbow;
      iconBloomTintCtx.fillRect(0, 0, bloom.width, bloom.height);

      ctx.drawImage(
        iconBloomTintCanvas,
        0,
        0,
        bloom.width,
        bloom.height,
        dx,
        dy,
        bloom.worldWidth,
        bloom.worldHeight,
      );
      ctx.restore();
      return;
    }
  }

  ctx.drawImage(bloom.canvas, dx, dy, bloom.worldWidth, bloom.worldHeight);
  ctx.restore();
}

function drawPairFittedToIcon(
  ctx: CanvasRenderingContext2D,
  pair: BakedRelicPair,
  boxSize: number,
  rotationRad = 0,
  prismatic = false,
): void {
  const { base, bloom } = pair;
  const bounds = computeRotatedBounds(base, rotationRad);
  const scale = boxSize / Math.max(bounds.spanX, bounds.spanY);

  ctx.save();
  ctx.translate(72 - bounds.rcx * scale, 72 - bounds.rcy * scale);
  ctx.scale(scale, scale);
  if (rotationRad !== 0) {
    ctx.rotate(rotationRad);
  }

  // Soft drop shadow for embossed 3D Mir plaque presence
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.drawImage(
    base.canvas,
    -base.anchorX * base.worldWidth,
    -base.anchorY * base.worldHeight,
    base.worldWidth,
    base.worldHeight,
  );
  ctx.restore();

  drawTintedBloomToIcon(ctx, bloom, prismatic ? 0.54 : 0.44, prismatic);
  ctx.restore();
}

function drawIconSparkMotes(
  ctx: CanvasRenderingContext2D,
  seed: number,
  primaryCol: number,
  prismatic: boolean,
  count: number,
): void {
  let s = seed || 2026;
  const next = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
  const prismCols = [0xff2e93, 0x00f0ff, 0x10f59a, 0xffd700, 0xa855f7];

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < count; i++) {
    const a = next() * TWO_PI;
    const dist = 36 + next() * 22;
    const x = 72 + Math.cos(a) * dist;
    const y = 72 + Math.sin(a) * dist;
    const r = 1.6 + next() * 2.2;
    const col = prismatic ? prismCols[i % prismCols.length] : i % 2 === 0 ? primaryCol : GOLD_BRIGHT;

    const g = ctx.createRadialGradient(x, y, 0.1, x, y, r * 2.8);
    g.addColorStop(0, rgba(0xffffff, 0.95));
    g.addColorStop(0.35, rgba(col, 0.72));
    g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.8, 0, TWO_PI);
    ctx.fill();
  }
  ctx.restore();
}

/* ============================================================================
 * Empty Slot Engraved Vault Relief Silhouettes (`isEmpty: true`)
 * ============================================================================ */

function paintEmptySlotRelief(ctx: CanvasRenderingContext2D, slot: EquipSlot): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(72, 72, 53, 0, TWO_PI);
  ctx.fillStyle = rgba(OBSIDIAN_INK, 0.48);
  ctx.fill();
  ctx.strokeStyle = rgba(GOLD_ANTIQUE, 0.24);
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = rgba(OBSIDIAN_DEEP, 0.88);
  ctx.strokeStyle = rgba(GOLD_ANTIQUE, 0.5);
  ctx.lineWidth = 3.0;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (slot) {
    case 'weapon':
      ctx.beginPath();
      ctx.moveTo(114, 30);
      ctx.lineTo(98, 62);
      ctx.lineTo(58, 96);
      ctx.lineTo(48, 86);
      ctx.lineTo(82, 46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(40, 74);
      ctx.lineTo(70, 104);
      ctx.moveTo(52, 92);
      ctx.lineTo(30, 114);
      ctx.stroke();
      break;
    case 'offhand':
      ctx.beginPath();
      ctx.moveTo(72, 26);
      ctx.lineTo(108, 40);
      ctx.lineTo(104, 78);
      ctx.quadraticCurveTo(96, 106, 72, 118);
      ctx.quadraticCurveTo(48, 106, 40, 78);
      ctx.lineTo(36, 40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'helmet':
      ctx.beginPath();
      ctx.moveTo(44, 52);
      ctx.quadraticCurveTo(28, 34, 38, 22);
      ctx.moveTo(100, 52);
      ctx.quadraticCurveTo(116, 34, 106, 22);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(72, 32);
      ctx.bezierCurveTo(94, 34, 102, 54, 102, 78);
      ctx.lineTo(96, 110);
      ctx.lineTo(82, 114);
      ctx.lineTo(82, 88);
      ctx.lineTo(62, 88);
      ctx.lineTo(62, 114);
      ctx.lineTo(48, 110);
      ctx.lineTo(42, 78);
      ctx.bezierCurveTo(42, 54, 50, 34, 72, 32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'armor':
      ctx.beginPath();
      ctx.moveTo(52, 32);
      ctx.quadraticCurveTo(72, 42, 92, 32);
      ctx.lineTo(118, 24);
      ctx.lineTo(106, 56);
      ctx.lineTo(94, 62);
      ctx.lineTo(92, 114);
      ctx.lineTo(52, 114);
      ctx.lineTo(50, 62);
      ctx.lineTo(38, 56);
      ctx.lineTo(26, 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'boots':
      ctx.beginPath();
      ctx.moveTo(48, 32);
      ctx.lineTo(82, 32);
      ctx.lineTo(82, 84);
      ctx.lineTo(108, 94);
      ctx.lineTo(106, 112);
      ctx.lineTo(44, 112);
      ctx.lineTo(44, 84);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'wings':
      for (const s of [-1, 1] as const) {
        ctx.save();
        ctx.translate(72, 76);
        ctx.scale(s, 1);
        ctx.beginPath();
        ctx.moveTo(5, -2);
        ctx.lineTo(50, -38);
        ctx.lineTo(42, -12);
        ctx.lineTo(48, 4);
        ctx.lineTo(30, 18);
        ctx.lineTo(6, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      break;
    case 'ring':
      ctx.beginPath();
      ctx.ellipse(72, 86, 32, 22, 0, 0, TWO_PI);
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(72, 32);
      ctx.lineTo(88, 48);
      ctx.lineTo(72, 64);
      ctx.lineTo(56, 48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'necklace':
      ctx.beginPath();
      ctx.moveTo(36, 28);
      ctx.quadraticCurveTo(72, 72, 108, 28);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(72, 92, 20, 0, TWO_PI);
      ctx.fill();
      ctx.stroke();
      break;
  }

  ctx.restore();
}

/* ============================================================================
 * Public Lazy 144×144 PNG Bakery & 512-Entry LRU Cache Entry Point
 * ============================================================================ */

function buildIconCacheKey(input: GildedIconBakeInput): string {
  if (input.isEmpty) {
    return `ciying_empty|${input.slot}`;
  }
  return [
    'ciying_i144',
    input.slot,
    input.weaponArchetype ?? '',
    input.modelId ?? '',
    input.motif ?? '',
    input.setId ?? '',
    input.rarity ?? '',
    input.prismatic ? 1 : 0,
    (input.primaryColor ?? 0) & 0xffffff,
    (input.secondaryColor ?? 0) & 0xffffff,
    (input.glowColor ?? 0) & 0xffffff,
    Math.round((input.glowIntensity ?? 0) * 10),
  ].join('|');
}

export function getGildedIconDataUrl(input: GildedIconBakeInput): string {
  const key = buildIconCacheKey(input);
  const cached = getCachedIconDataUrl(key);
  if (cached !== undefined) {
    return cached;
  }

  if (typeof document === 'undefined') {
    return '';
  }

  const canvas = document.createElement('canvas');
  canvas.width = ICON_SIZE;
  canvas.height = ICON_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return '';
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, ICON_SIZE, ICON_SIZE);

  if (input.isEmpty) {
    paintEmptySlotRelief(ctx, input.slot);
  } else {
    const rarity: RarityTier = input.rarity ?? (input.setId ? 'darkgold' : 'white');
    const rarityRank = RARITY_RANK[rarity];
    const prismatic = isInputPrismatic(input);
    const motif = inferMotif(input);
    const primaryColor = input.primaryColor ?? 0x94a3b8;
    const secondaryColor = input.secondaryColor ?? 0xd9a74a;
    const glowColor = input.glowColor ?? RARITY_CONFIG[rarity].colorInt;
    const glowIntensity = Math.max(
      input.glowIntensity ?? 0,
      RARITY_CONFIG[rarity].paperDollGlow,
    );

    paintMirPlaqueBackdrop(ctx, rarity, glowColor, prismatic);

    switch (input.slot) {
      case 'weapon': {
        const arch: WeaponArchetype = input.weaponArchetype ?? 'saber';
        const isPlasma =
          arch === 'doublesaber' ||
          motif === 'cyber' ||
          (arch === 'saber' && (rarityRank >= 4 || glowIntensity >= 0.6));
        const pair = getBakedWeaponRelic({
          archetype: arch,
          motif: input.setId ?? motif,
          modelId: input.modelId ?? '',
          primaryColor,
          secondaryColor,
          glowColor,
          glowIntensity,
          rarityRank,
          isPlasma,
          lengthScale: 1.15,
          prismatic,
        });
        drawPairFittedToIcon(ctx, pair, 122, -Math.PI * 0.25, prismatic);
        break;
      }
      case 'wings': {
        const kind = inferWingKind(input, rarityRank);
        const wing = getBakedWingRelic({
          kind,
          primaryColor,
          secondaryColor,
          glowColor,
          glowIntensity,
          rarityRank,
          prismatic,
        });
        if (wing.isHalo && wing.haloBase && wing.haloBloom) {
          drawPairFittedToIcon(
            ctx,
            { base: wing.haloBase, bloom: wing.haloBloom, glintPoints: [] },
            122,
            0,
            prismatic,
          );
        } else {
          // Compose symmetrical spread Ciying Razor-Crystal Blade-Wings!
          const wingScale = kind === 'cloth' || kind === 'royal_gold' ? 1.55 : 0.72;
          const cy = kind === 'cloth' || kind === 'royal_gold' ? 42 : 82;
          for (const side of ['left', 'right'] as const) {
            const base = side === 'left' ? wing.leftBase : wing.rightBase;
            const bloom = side === 'left' ? wing.leftBloom : wing.rightBloom;
            const ox = side === 'left' ? 67 : 77;
            ctx.save();
            ctx.translate(ox, cy);
            ctx.scale(wingScale, wingScale);
            ctx.drawImage(
              base.canvas,
              -base.anchorX * base.worldWidth,
              -base.anchorY * base.worldHeight,
              base.worldWidth,
              base.worldHeight,
            );
            drawTintedBloomToIcon(ctx, bloom, prismatic ? 0.52 : 0.42, prismatic);
            ctx.restore();
          }
        }
        break;
      }
      case 'offhand': {
        const pair = getBakedOffhandRelic({
          kind: inferOffhandKind(input),
          primaryColor,
          secondaryColor,
          glowColor,
          glowIntensity,
          rarityRank,
          prismatic,
        });
        drawPairFittedToIcon(ctx, pair, 114, 0, prismatic);
        break;
      }
      case 'helmet': {
        const pair = getBakedHelmetRelic({
          kind: inferHelmetKind(input, rarityRank),
          primaryColor,
          secondaryColor,
          glowColor,
          glowIntensity,
          eyeGlowColor: glowColor,
          rarityRank,
          prismatic,
          includeFace: false,
        });
        drawPairFittedToIcon(ctx, pair, 116, 0, prismatic);
        break;
      }
      case 'armor': {
        const pair = getBakedArmorRelic({
          kind: inferArmorKind(input, rarityRank),
          primaryColor,
          secondaryColor,
          glowColor,
          glowIntensity,
          rarityRank,
          prismatic,
          includeArms: false,
        });
        drawPairFittedToIcon(ctx, pair, 122, 0, prismatic);
        break;
      }
      case 'boots': {
        const pair = getBakedBootsRelic({
          kind: inferBootsKind(input, rarityRank),
          primaryColor,
          secondaryColor,
          glowColor,
          glowIntensity,
          rarityRank,
          prismatic,
          mode: 'icon_pair',
        });
        drawPairFittedToIcon(ctx, pair, 116, 0, prismatic);
        break;
      }
      case 'ring':
      case 'necklace': {
        paintAccessoryToCanvas(ctx, {
          slot: input.slot,
          modelId: input.modelId ?? '',
          motif,
          ciyingTierName: input.ciyingTierName,
          setId: input.setId,
          rarity,
          rarityRank,
          primaryColor,
          secondaryColor,
          glowColor,
          glowIntensity,
          prismatic,
        });
        break;
      }
    }

    if (rarityRank >= 4 || prismatic) {
      drawIconSparkMotes(ctx, hashString(key), glowColor, prismatic, prismatic ? 6 : 4);
    }
  }

  const dataUrl = canvas.toDataURL('image/png');
  setCachedIconDataUrl(key, dataUrl);
  return dataUrl;
}
