import { CanvasSource, Container, Graphics, Sprite, Texture } from 'pixi.js';
import {
  DARKGOLD_SET_META,
  PAPER_DOLL_LAYERS,
  RARITY_CONFIG,
  RARITY_RANK,
} from '../config/constants';
import type {
  ActiveSetBonus,
  DarkGoldSetId,
  EquipmentLoadout,
  FootprintEffectKind,
  ItemInstance,
  ParticleEffectKind,
  WeaponArchetype,
} from '../types';
import { clamp, damp, easeOutCubic, hexToCss, TWO_PI } from '../utils/math';
import {
  GOLD_ANTIQUE,
  GOLD_BRIGHT,
  GOLD_SPECULAR,
  OBSIDIAN_DEEP,
  OBSIDIAN_INK,
  getBakedArmorRelic,
  getBakedBootsRelic,
  getBakedHelmetRelic,
  getBakedOffhandRelic,
  getBakedWeaponRelic,
  getBakedWingRelic,
  hexCss,
  rgba,
  sampleTenColorPalette,
  type ArmorBakeKind,
  type BakedRelicLayer,
  type BootsBakeKind,
  type GlintPoint,
  type HelmetBakeKind,
  type OffhandBakeKind,
  type WeaponBakeParams,
  type WingBakeKind,
} from './bakery';
import type { GlowTextureAtlas } from './GlowTextures';

/* ============================================================================
 * 4.8-Head-Tall Hardcore Legend of Mir Warlord PaperDoll (`PaperDoll.ts`)
 * ============================================================================
 * - 100% Unified Zero-Filter Procedural Bakery (`src/render/bakery/`):
 *   All 6 visible slots (`weapon`, `offhand`, `wings`, `helmet`, `armor`, `boots`)
 *   render as cached high-DPI `{ base, bloom }` Sprites (PixiJS) and 2D Canvas
 *   draws (`renderPaperDollPortrait`) — zero duplicate vector polygon code!
 * - 0.2-Second Ten-Color Prismatic Cycling (`开天辟地套 每0.2秒变色一次`):
 *   Cycles 10 vivid Neon Mir colors every 0.2s via `Sprite.tint` on neutral-white
 *   additive `bloom` masks & the underfoot Ten-Color Soul Ring (`十彩魂环`) with
 *   ZERO per-frame texture re-baking!
 * - Overhead Shanda Crown Title (`盛大皇冠称号`):
 *   Pre-baked cached royal plaque Texture mounted outside `facingRoot` so Chinese
 *   typography never flips backwards when walking left!
 * ============================================================================ */

type HeroTitleTier = 0 | 1 | 2 | 3 | 4;

interface CrownTitleMeta {
  readonly tier: HeroTitleTier;
  readonly rawLabel: string;
  readonly textOnly: string;
  readonly isCrown: boolean;
  readonly borderCol: number;
  readonly textColTop: string;
  readonly textColBot: string;
}

const CROWN_TITLES: readonly CrownTitleMeta[] = [
  {
    tier: 0,
    rawLabel: '★新晋散人',
    textOnly: '新晋散人',
    isCrown: false,
    borderCol: 0x94a3b8,
    textColTop: '#f8fafc',
    textColBot: '#cbd5e1',
  },
  {
    tier: 1,
    rawLabel: '★冥王猎手',
    textOnly: '冥王猎手',
    isCrown: false,
    borderCol: 0x38bdf8,
    textColTop: '#e0f2fe',
    textColBot: '#38bdf8',
  },
  {
    tier: 2,
    rawLabel: '★紫霞宗师',
    textOnly: '紫霞宗师',
    isCrown: false,
    borderCol: 0xc084fc,
    textColTop: '#faf5ff',
    textColBot: '#c084fc',
  },
  {
    tier: 3,
    rawLabel: '★黄金耀阳尊者',
    textOnly: '黄金耀阳尊者',
    isCrown: false,
    borderCol: 0xffd700,
    textColTop: '#fffbeb',
    textColBot: '#fbbf24',
  },
  {
    tier: 4,
    rawLabel: '👑皇冠至尊·开天辟地',
    textOnly: '皇冠至尊·开天辟地',
    isCrown: true,
    borderCol: 0xff2e93,
    textColTop: '#fff9db',
    textColBot: '#ffd700',
  },
];

interface CachedTitlePlaque {
  canvas: HTMLCanvasElement;
  texture: Texture;
  worldWidth: number;
  worldHeight: number;
}

const titlePlaqueCache = new Map<HeroTitleTier, CachedTitlePlaque>();

function getOrBakeCrownTitlePlaque(tier: HeroTitleTier): CachedTitlePlaque {
  const hit = titlePlaqueCache.get(tier);
  if (hit && !hit.texture.destroyed) return hit;

  const meta = CROWN_TITLES[tier];
  const worldW = meta.isCrown ? 148 : tier === 3 ? 116 : 94;
  const worldH = 22;
  const dpr = 2.5;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(worldW * dpr);
  canvas.height = Math.round(worldH * dpr);
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.scale(dpr, dpr);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const cx = worldW * 0.5;
    const cy = worldH * 0.5;
    const hw = worldW * 0.5 - 3;
    const hh = worldH * 0.5 - 2.5;

    // Pointed Shanda / HERO Engine obsidian banner plaque
    const traceBanner = () => {
      ctx.beginPath();
      ctx.moveTo(cx - hw + 6, cy - hh);
      ctx.lineTo(cx + hw - 6, cy - hh);
      ctx.lineTo(cx + hw, cy);
      ctx.lineTo(cx + hw - 6, cy + hh);
      ctx.lineTo(cx - hw + 6, cy + hh);
      ctx.lineTo(cx - hw, cy);
      ctx.closePath();
    };

    traceBanner();
    const bg = ctx.createLinearGradient(0, cy - hh, 0, cy + hh);
    bg.addColorStop(0, 'rgba(18, 12, 28, 0.92)');
    bg.addColorStop(0.5, 'rgba(8, 6, 14, 0.95)');
    bg.addColorStop(1, 'rgba(20, 11, 18, 0.92)');
    ctx.fillStyle = bg;
    ctx.fill();

    // Outer & inner metallic / prismatic border
    if (meta.isCrown) {
      const pg = ctx.createLinearGradient(cx - hw, 0, cx + hw, 0);
      pg.addColorStop(0.0, '#ff2e63');
      pg.addColorStop(0.25, '#ffd700');
      pg.addColorStop(0.5, '#10f59a');
      pg.addColorStop(0.75, '#00f0ff');
      pg.addColorStop(1.0, '#ff2e93');
      ctx.strokeStyle = pg;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else {
      ctx.strokeStyle = hexCss(meta.borderCol);
      ctx.lineWidth = 1.35;
      ctx.stroke();
    }

    // Crisp vector Shanda Golden Crown (`👑`) or Star (`★`) emblem on the left
    const iconX = cx - hw + 14.5;
    if (meta.isCrown) {
      ctx.beginPath();
      ctx.moveTo(iconX - 5.5, cy + 3.8);
      ctx.lineTo(iconX - 6.5, cy - 3.2);
      ctx.lineTo(iconX - 2.6, cy + 0.4);
      ctx.lineTo(iconX, cy - 4.8);
      ctx.lineTo(iconX + 2.6, cy + 0.4);
      ctx.lineTo(iconX + 6.5, cy - 3.2);
      ctx.lineTo(iconX + 5.5, cy + 3.8);
      ctx.closePath();
      ctx.fillStyle = '#ffd700';
      ctx.fill();
      ctx.strokeStyle = '#241105';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(iconX, cy + 1.2, 1.3, 0, TWO_PI);
      ctx.fillStyle = '#ff2e63';
      ctx.fill();
    } else {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI * 0.5 + (i * Math.PI) / 5;
        const r = i % 2 === 0 ? 4.8 : 2.1;
        const sx = iconX + Math.cos(a) * r;
        const sy = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fillStyle = hexCss(meta.borderCol);
      ctx.fill();
    }

    // Crisp bold Chinese title typography
    ctx.font = '900 10.5px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const textX = cx + 6.5;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#050308';
    ctx.lineWidth = 2.8;
    ctx.strokeText(meta.textOnly, textX, cy + 0.5);

    const tg = ctx.createLinearGradient(0, cy - 6, 0, cy + 6);
    tg.addColorStop(0, meta.textColTop);
    tg.addColorStop(1, meta.textColBot);
    ctx.fillStyle = tg;
    ctx.fillText(meta.textOnly, textX, cy + 0.5);
  }

  const source = new CanvasSource({
    resource: canvas,
    scaleMode: 'linear',
    resolution: 1,
  });
  const plaque: CachedTitlePlaque = {
    canvas,
    texture: new Texture({ source }),
    worldWidth: worldW,
    worldHeight: worldH,
  };
  titlePlaqueCache.set(tier, plaque);
  return plaque;
}

/* ============================================================================
 * Shared Gear & Prismatic Resolution (100% Parity across PixiJS & 2D Portrait)
 * ============================================================================ */

type WingsSlotKind = 'none' | WingBakeKind;
type OffhandSlotKind = 'none' | OffhandBakeKind;

interface ResolvedDollVisuals {
  weapon: ItemInstance | null;
  weaponArchetype: WeaponArchetype;
  isPlasmaBlade: boolean;
  weaponGlow: number;
  weaponGlowColor: number;
  weaponPrimary: number;
  weaponSecondary: number;
  weaponLengthScale: number;
  weaponPrismatic: boolean;

  wings: ItemInstance | null;
  wingsKind: WingsSlotKind;
  wingsPrismatic: boolean;

  offhand: ItemInstance | null;
  offhandKind: OffhandSlotKind;
  offhandPrismatic: boolean;

  boots: ItemInstance | null;
  bootsKind: BootsBakeKind;
  bootsPrismatic: boolean;
  footprintKind: FootprintEffectKind;

  armor: ItemInstance | null;
  armorKind: ArmorBakeKind;
  armorPrismatic: boolean;
  hasArmorPulse: boolean;

  helmet: ItemInstance | null;
  helmetKind: HelmetBakeKind;
  helmetPrismatic: boolean;
  eyeGlowColor: number | null;

  highestRarityRank: number;
  anyPrismatic: boolean;
  globalSetPrismatic: boolean;
  titleTier: HeroTitleTier;

  soulRingBaseColor: number;
  soulRingScale: number;
  soulRingVisible: boolean;

  necklaceOrbitColor: number | null;
  necklaceOrbitCount: number;

  dominantSetId: DarkGoldSetId | null;
  dominantSetCount: number;
  setThemeColor: number;
  setAccentColor: number;
  ambientParticleKind: ParticleEffectKind;
  ambientParticleColor: number;
}

function isItemPrismaticFlag(item: ItemInstance | null): boolean {
  if (!item) return false;
  const vis = item.visual as { prismatic?: boolean; ciyingTierName?: string };
  if (vis.prismatic === true) return true;
  if (item.setId === 'dragon_sovereign') return true;
  const tag = `${item.visual.modelId ?? ''} ${vis.ciyingTierName ?? ''} ${item.name ?? ''}`.toLowerCase();
  return tag.includes('开天辟地') || tag.includes('kaitian') || tag.includes('prismatic');
}

function tagString(item: ItemInstance | null): string {
  if (!item) return '';
  return `${item.visual.modelId ?? ''} ${item.visual.motif ?? ''} ${item.setId ?? ''} ${item.name ?? ''}`.toLowerCase();
}

function hasAny(haystack: string, tokens: readonly string[]): boolean {
  for (let i = 0; i < tokens.length; i++) {
    if (haystack.includes(tokens[i])) return true;
  }
  return false;
}

function resolveWingsKind(item: ItemInstance | null): WingsSlotKind {
  if (!item) return 'none';
  const tags = tagString(item);
  if (hasAny(tags, ['celestial_lotus', 'lotus', 'jade', 'bagua', 'halo', 'sword_ring', '青莲', '剑轮', '八卦', '残月剑轮'])) {
    return 'lotus';
  }
  if (hasAny(tags, ['dragon_sovereign', 'dragon', 'flame', 'lava', 'demon', '开天', '刺影', '龙', '炎', '妖月'])) {
    return 'dragon';
  }
  if (hasAny(tags, ['astral_saber', 'cyber', 'holo', 'astral', 'mecha', 'photon', '耀阳', '星穹', '赛博', '全息'])) {
    return 'cyber';
  }
  if (hasAny(tags, ['asgard_thunder', 'thunder', 'storm', 'lightning', '紫霞', '雷'])) {
    return 'thunder';
  }
  if (hasAny(tags, ['abyss_reaper', 'abyss', 'shadow', 'reaper', 'void', '绿毒', '浴血', '幽影', '死神', '暗影'])) {
    return 'abyss';
  }
  if (hasAny(tags, ['greed_dragon', 'gold', 'gem', 'royal', 'king', '财宝', '宝石', '王'])) {
    return RARITY_RANK[item.rarity] >= RARITY_RANK.red ? 'angel' : 'royal_gold';
  }
  if (RARITY_RANK[item.rarity] >= RARITY_RANK.orange || item.visual.animatedWings) return 'angel';
  return 'cloth';
}

function resolveOffhandKind(item: ItemInstance | null): OffhandSlotKind {
  if (!item) return 'none';
  const tags = tagString(item);
  if (hasAny(tags, ['sword_case', 'swordcase', 'case', 'celestial_lotus', 'lotus', '剑匣', '符匣', '九霄'])) {
    return 'sword_case';
  }
  if (hasAny(tags, ['book', 'grimoire', 'tome', 'codex', 'spell', '魔典', '魔法书', '法典', '天书'])) {
    return 'spellbook';
  }
  if (hasAny(tags, ['holo', 'cyber', 'astral', 'energy', 'pulse', '耀阳', '全息', '折光'])) {
    return 'holo_shield';
  }
  if (hasAny(tags, ['dragon', 'tower', 'bone', 'lava', 'flame', '开天', '龙刺', '龙纹', '龙骨', '塔盾'])) {
    return 'dragon_tower';
  }
  if (hasAny(tags, ['dagger', 'blade', 'knife', 'short', '短刃', '匕'])) {
    return 'dagger';
  }
  if (item.visual.floatingOffhand) return 'spellbook';
  return 'round_shield';
}

function resolveBootsKind(item: ItemInstance | null): BootsBakeKind {
  if (!item) return 'base';
  const tags = tagString(item);
  if (hasAny(tags, ['dragon', 'lava', 'flame', 'magma', '开天', '熔岩', '炎'])) return 'dragon';
  if (hasAny(tags, ['cyber', 'astral', 'hover', 'thruster', 'plasma', '耀阳', '推进'])) return 'cyber';
  if (hasAny(tags, ['lotus', 'cloud', 'celestial', 'jade', '寒冰', '残月', '踏云', '踏雪'])) return 'cloud';
  if (hasAny(tags, ['abyss', 'reaper', 'ghost', 'shadow', '绿毒', '浴血', '鬼火', '幽影'])) return 'ghost_fire';
  if (hasAny(tags, ['gold', 'greed', 'royal', '黄金'])) return 'gold';
  if (hasAny(tags, ['iron', 'steel', 'plate', 'knight', '钢', '铁']) || RARITY_RANK[item.rarity] >= RARITY_RANK.blue) {
    return 'iron';
  }
  return 'leather';
}

function resolveArmorKind(item: ItemInstance | null): ArmorBakeKind {
  if (!item) return 'base';
  const tags = tagString(item);
  if (hasAny(tags, ['dragon_sovereign', 'dragon', 'scale', 'lava', '开天', '龙鳞', '炎皇'])) return 'dragon';
  if (hasAny(tags, ['astral_saber', 'cyber', 'mech', 'pulse', 'astral', '耀阳', '机甲', '脉冲'])) return 'cyber';
  if (hasAny(tags, ['celestial_lotus', 'lotus', 'robe', 'taiji', 'jade', '寒冰', '残月', '仙甲', '仙袍', '流云'])) {
    return 'lotus';
  }
  if (hasAny(tags, ['asgard_thunder', 'thunder', 'storm', '紫霞', '雷霆'])) return 'thunder';
  if (hasAny(tags, ['abyss_reaper', 'abyss', 'reaper', 'shadow', '绿毒', '浴血', '暗影', '幽影'])) return 'abyss';
  if (hasAny(tags, ['greed_dragon', 'gold', 'royal', '黄金'])) return 'gold';
  if (hasAny(tags, ['plate', 'iron', 'steel', 'mail', 'knight', '板甲', '铁']) || RARITY_RANK[item.rarity] >= RARITY_RANK.blue) {
    return 'plate';
  }
  return 'cloth';
}

function resolveHelmetKind(item: ItemInstance | null): HelmetBakeKind {
  if (!item) return 'none';
  const tags = tagString(item);
  if (hasAny(tags, ['dragon_sovereign', 'dragon', 'horn', '开天', '龙角', '炎皇'])) return 'dragon';
  if (hasAny(tags, ['astral_saber', 'cyber', 'visor', 'astral', '耀阳', '赛博', '目镜'])) return 'cyber';
  if (hasAny(tags, ['celestial_lotus', 'lotus', 'jade', '残月', '道冠', '玉莲', '仙冠'])) return 'lotus';
  if (hasAny(tags, ['abyss_reaper', 'abyss', 'reaper', 'hood', 'skull', '鬼面', '死神', '兜帽'])) return 'reaper';
  if (hasAny(tags, ['asgard_thunder', 'thunder', 'storm', '紫霞', '雷角', '雷神'])) return 'thunder';
  if (hasAny(tags, ['greed_dragon', 'gold', 'crown', 'king', '皇冠', '黄金', '王冠'])) return 'gold_crown';
  if (hasAny(tags, ['iron', 'steel', 'plate', 'knight', 'helm', '铁盔', '钢盔']) || RARITY_RANK[item.rarity] >= RARITY_RANK.blue) {
    return 'iron';
  }
  return 'leather';
}

function inferFootprintKind(boots: ItemInstance | null, bootsKind: BootsBakeKind): FootprintEffectKind {
  if (!boots) return 'none';
  if (boots.visual.footprintType && boots.visual.footprintType !== 'none') {
    return boots.visual.footprintType;
  }
  if (RARITY_RANK[boots.rarity] < RARITY_RANK.purple) return 'none';
  switch (bootsKind) {
    case 'dragon':
      return 'flame';
    case 'cyber':
      return 'plasma';
    case 'cloud':
      return 'cloud';
    case 'ghost_fire':
      return 'ghost_fire';
    case 'gold':
      return 'gold';
    default:
      return RARITY_RANK[boots.rarity] >= RARITY_RANK.orange ? 'flame' : 'none';
  }
}

function resolveDollVisuals(
  loadout: EquipmentLoadout,
  activeSets: readonly ActiveSetBonus[] = [],
): ResolvedDollVisuals {
  const { weapon, offhand, helmet, armor, boots, wings, ring, necklace } = loadout;
  const allPieces: ReadonlyArray<ItemInstance | null> = [
    weapon,
    offhand,
    helmet,
    armor,
    boots,
    wings,
    ring,
    necklace,
  ];

  let highestRarityRank = 0;
  let prismaticPieceCount = 0;
  let dragonSovereignCount = 0;

  for (const piece of allPieces) {
    if (!piece) continue;
    const rank = RARITY_RANK[piece.rarity];
    if (rank > highestRarityRank) highestRarityRank = rank;
    if (isItemPrismaticFlag(piece)) prismaticPieceCount += 1;
    if (piece.setId === 'dragon_sovereign') dragonSovereignCount += 1;
  }

  let dominantSetId: DarkGoldSetId | null = null;
  let dominantSetCount = 0;
  if (activeSets.length > 0) {
    for (let i = 0; i < activeSets.length; i++) {
      const s = activeSets[i];
      if (s.setId === 'dragon_sovereign' && s.equippedCount > dragonSovereignCount) {
        dragonSovereignCount = s.equippedCount;
      }
      if (s.equippedCount > dominantSetCount) {
        dominantSetCount = s.equippedCount;
        dominantSetId = s.setId;
      }
    }
  } else {
    const counts = new Map<DarkGoldSetId, number>();
    for (const piece of allPieces) {
      if (piece?.setId) {
        const next = (counts.get(piece.setId) ?? 0) + 1;
        counts.set(piece.setId, next);
        if (next > dominantSetCount) {
          dominantSetCount = next;
          dominantSetId = piece.setId;
        }
      }
    }
  }

  const globalSetPrismatic = dragonSovereignCount >= 4;
  const anyPrismatic = prismaticPieceCount > 0 || globalSetPrismatic;

  const weaponArchetype: WeaponArchetype = weapon?.weaponArchetype ?? 'saber';
  const weaponTags = tagString(weapon);
  const rarityGlow = weapon ? RARITY_CONFIG[weapon.rarity].paperDollGlow : 0;
  const weaponGlow = weapon ? Math.max(weapon.visual.glowIntensity, rarityGlow * 0.88) : 0;
  const weaponRank = weapon ? RARITY_RANK[weapon.rarity] : 0;
  const isPlasmaBlade =
    weapon !== null &&
    (weaponArchetype === 'doublesaber' ||
      hasAny(weaponTags, ['plasma', 'laser', 'light', 'saber', 'cyber', 'astral', '光剑', '星穹', '耀阳']) ||
      (weaponArchetype === 'saber' && (weaponRank >= RARITY_RANK.orange || weaponGlow >= 0.6)));

  const weaponPrimary = weapon?.visual.primaryColor ?? 0xcbd5e1;
  const weaponSecondary = weapon?.visual.secondaryColor ?? 0x64748b;
  const weaponGlowColor =
    weapon?.visual.glowColor ?? (weapon ? RARITY_CONFIG[weapon.rarity].colorInt : 0x38bdf8);
  const weaponLengthScale = clamp((weapon?.visual.bladeLength ?? 1.0) * 1.12, 0.95, 1.65);

  const wingsKind = resolveWingsKind(wings);
  const offhandKind = resolveOffhandKind(offhand);
  const bootsKind = resolveBootsKind(boots);
  const footprintKind = inferFootprintKind(boots, bootsKind);
  const armorKind = resolveArmorKind(armor);
  const helmetKind = resolveHelmetKind(helmet);

  const weaponPrismatic = globalSetPrismatic || isItemPrismaticFlag(weapon);
  const wingsPrismatic = globalSetPrismatic || isItemPrismaticFlag(wings);
  const offhandPrismatic = globalSetPrismatic || isItemPrismaticFlag(offhand);
  const armorPrismatic = globalSetPrismatic || isItemPrismaticFlag(armor);
  const helmetPrismatic = globalSetPrismatic || isItemPrismaticFlag(helmet);
  const bootsPrismatic = globalSetPrismatic || isItemPrismaticFlag(boots);

  const hasArmorPulse =
    anyPrismatic ||
    (armor !== null &&
      (armor.rarity === 'darkgold' ||
        armor.rarity === 'red' ||
        armor.visual.glowIntensity >= 0.7));

  let eyeGlowColor: number | null = null;
  if (helmet) {
    if (helmet.visual.eyeGlowColor !== undefined) {
      eyeGlowColor = helmet.visual.eyeGlowColor;
    } else if (RARITY_RANK[helmet.rarity] >= RARITY_RANK.purple) {
      eyeGlowColor = helmet.visual.glowColor || RARITY_CONFIG[helmet.rarity].colorInt;
    }
  }

  const setMeta = dominantSetId ? DARKGOLD_SET_META[dominantSetId] : null;
  const setThemeColor = setMeta?.themeColor ?? 0xf59e0b;
  const setAccentColor = setMeta?.accentColor ?? 0xfde047;

  // Shanda Crown Title progression synced with MirPowerAndTitle.ts (`★新晋散人` → `★冥王猎手` → `★紫霞宗师` → `★黄金耀阳尊者` → `👑皇冠至尊·开天辟地`)
  let titleTier: HeroTitleTier = 0;
  if (dragonSovereignCount >= 4 || prismaticPieceCount >= 4) {
    titleTier = 4;
  } else if (
    (dominantSetId === 'astral_saber' && dominantSetCount >= 4) ||
    highestRarityRank >= RARITY_RANK.red ||
    prismaticPieceCount > 0
  ) {
    titleTier = 3;
  } else if (
    ((dominantSetId === 'asgard_thunder' || dominantSetId === 'celestial_lotus') && dominantSetCount >= 3) ||
    highestRarityRank >= RARITY_RANK.purple
  ) {
    titleTier = 2;
  } else if (dominantSetCount >= 2 || highestRarityRank >= RARITY_RANK.green) {
    titleTier = 1;
  }

  // Underfoot Ten-Color Soul Ring (`十彩魂环`)
  const soulRingVisible =
    anyPrismatic ||
    highestRarityRank >= RARITY_RANK.blue ||
    ring !== null ||
    dominantSetCount >= 2;
  const soulRingBaseColor =
    ring && RARITY_RANK[ring.rarity] >= RARITY_RANK.purple
      ? ring.visual.glowColor || RARITY_CONFIG[ring.rarity].colorInt
      : dominantSetCount >= 2
        ? setThemeColor
        : weaponGlowColor;
  const soulRingScale = clamp(
    0.66 + highestRarityRank * 0.065 + Math.min(6, dominantSetCount) * 0.035,
    0.68,
    1.18,
  );

  let necklaceOrbitColor: number | null = null;
  let necklaceOrbitCount = 0;
  if (necklace && RARITY_RANK[necklace.rarity] >= RARITY_RANK.orange) {
    necklaceOrbitColor = necklace.visual.glowColor || RARITY_CONFIG[necklace.rarity].colorInt;
    necklaceOrbitCount = necklace.rarity === 'darkgold' ? 4 : necklace.rarity === 'red' ? 3 : 2;
  } else if (dominantSetCount >= 2) {
    necklaceOrbitColor = setAccentColor;
    necklaceOrbitCount = Math.min(4, dominantSetCount);
  }

  let ambientParticleKind: ParticleEffectKind = 'none';
  let ambientParticleColor = weaponGlowColor;
  if (weapon?.visual.particleType && weapon.visual.particleType !== 'none') {
    ambientParticleKind = weapon.visual.particleType;
    ambientParticleColor = weaponGlowColor;
  } else if (wings?.visual.particleType && wings.visual.particleType !== 'none') {
    ambientParticleKind = wings.visual.particleType;
    ambientParticleColor = wings.visual.glowColor;
  } else if (dominantSetCount >= 2) {
    ambientParticleKind = 'sparks';
    ambientParticleColor = setThemeColor;
  } else if (weaponRank >= RARITY_RANK.purple) {
    ambientParticleKind = isPlasmaBlade ? 'plasma_sparks' : 'sparks';
    ambientParticleColor = weaponGlowColor;
  }

  return {
    weapon,
    weaponArchetype,
    isPlasmaBlade,
    weaponGlow,
    weaponGlowColor,
    weaponPrimary,
    weaponSecondary,
    weaponLengthScale,
    weaponPrismatic,
    wings,
    wingsKind,
    wingsPrismatic,
    offhand,
    offhandKind,
    offhandPrismatic,
    boots,
    bootsKind,
    bootsPrismatic,
    footprintKind,
    armor,
    armorKind,
    armorPrismatic,
    hasArmorPulse,
    helmet,
    helmetKind,
    helmetPrismatic,
    eyeGlowColor,
    highestRarityRank,
    anyPrismatic,
    globalSetPrismatic,
    titleTier,
    soulRingBaseColor,
    soulRingScale,
    soulRingVisible,
    necklaceOrbitColor,
    necklaceOrbitCount,
    dominantSetId,
    dominantSetCount,
    setThemeColor,
    setAccentColor,
    ambientParticleKind,
    ambientParticleColor,
  };
}

function buildWeaponBakeParams(v: ResolvedDollVisuals): WeaponBakeParams {
  const w = v.weapon;
  const motif = w?.visual.motif || w?.setId || 'iron';
  return {
    archetype: v.weaponArchetype,
    motif,
    modelId: w?.visual.modelId ?? '',
    primaryColor: v.weaponPrimary,
    secondaryColor: v.weaponSecondary,
    glowColor: v.weaponGlowColor,
    glowIntensity: v.weaponGlow,
    rarityRank: w ? RARITY_RANK[w.rarity] : 0,
    isPlasma: v.isPlasmaBlade,
    lengthScale: v.weaponLengthScale,
    prismatic: v.weaponPrismatic,
  };
}

/* ============================================================================
 * Sprite Layer & Twinkling Glint Pool Helpers
 * ============================================================================ */

interface AmbientMote {
  sprite: Sprite;
  phase: number;
  speed: number;
  radius: number;
  baseY: number;
}

interface PooledGlintSlot {
  sprite: Sprite;
  active: boolean;
  baseColor: number;
  baseScale: number;
  phase: number;
  speed: number;
}

const AMBIENT_MOTE_COUNT = 10;
const NECKLACE_MOTE_COUNT = 4;
const WEAPON_GLINT_POOL_SIZE = 4;
const WING_SIDE_GLINT_POOL_SIZE = 2;
const LOTUS_HALO_GLINT_POOL_SIZE = 4;
const OFFHAND_GLINT_POOL_SIZE = 2;
const ARMOR_GLINT_POOL_SIZE = 3;

function applyBakedLayerToSprite(
  sprite: Sprite,
  layer: BakedRelicLayer,
): { sx: number; sy: number } {
  sprite.texture = layer.texture;
  sprite.anchor.set(layer.anchorX, layer.anchorY);
  const sx = layer.worldWidth / Math.max(1, layer.texture.width);
  const sy = layer.worldHeight / Math.max(1, layer.texture.height);
  sprite.scale.set(sx, sy);
  sprite.visible = layer.width > 2 || layer.height > 2;
  return { sx, sy };
}

function createGlintPool(
  parent: Container,
  atlas: GlowTextureAtlas,
  count: number,
  seedOffset: number,
): PooledGlintSlot[] {
  const slots: PooledGlintSlot[] = [];
  for (let i = 0; i < count; i++) {
    const sprite = new Sprite(atlas.star);
    sprite.anchor.set(0.5);
    sprite.blendMode = 'add';
    sprite.visible = false;
    parent.addChild(sprite);
    slots.push({
      sprite,
      active: false,
      baseColor: 0xffffff,
      baseScale: 0.16,
      phase: seedOffset + i * 1.73,
      speed: 3.1 + (i % 3) * 0.72,
    });
  }
  return slots;
}

function populateGlintPool(
  slots: readonly PooledGlintSlot[],
  points: readonly GlintPoint[],
): void {
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    if (i < points.length) {
      const pt = points[i];
      slot.active = true;
      slot.baseColor = pt.color;
      slot.baseScale = clamp(pt.scale, 0.45, 1.35) * 0.14;
      slot.sprite.position.set(pt.x, pt.y);
      slot.sprite.tint = pt.color;
      slot.sprite.scale.set(slot.baseScale);
      slot.sprite.visible = true;
    } else {
      slot.active = false;
      slot.sprite.visible = false;
    }
  }
}

function animateGlintPool(
  slots: readonly PooledGlintSlot[],
  elapsedSec: number,
  boost = 1,
  overrideTint?: number,
): void {
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    if (!slot.active) {
      slot.sprite.visible = false;
      continue;
    }
    const wave = 0.5 + 0.5 * Math.sin(elapsedSec * slot.speed + slot.phase);
    const twinkle = wave * wave;
    slot.sprite.visible = true;
    slot.sprite.tint = overrideTint ?? slot.baseColor;
    slot.sprite.alpha = clamp((0.24 + 0.66 * twinkle) * boost, 0, 0.94);
    const sc = slot.baseScale * (0.7 + 0.46 * twinkle) * Math.min(1.2, boost);
    slot.sprite.scale.set(sc);
    slot.sprite.rotation = Math.sin(elapsedSec * 1.2 + slot.phase) * 0.35;
  }
}

/* ============================================================================
 * 4.8-Head-Tall Legend of Mir Warlord PixiJS v8 PaperDoll
 * ============================================================================ */

export class PaperDoll {
  readonly container = new Container();

  private readonly facingRoot = new Container();

  private readonly layer0Ground = new Container();
  private readonly layer1Wings = new Container();
  private readonly layer2Offhand = new Container();
  private readonly layer3Legs = new Container();
  private readonly layer4Torso = new Container();
  private readonly layer5Head = new Container();
  private readonly layer6Weapon = new Container();
  private readonly layer7Vfx = new Container();
  private readonly overheadTitleRoot = new Container();

  // Layer 0: Underfoot Multi-Ring Counter-Rotating Ten-Color Soul Ring (`十彩魂环`)
  private readonly groundShadow = new Graphics();
  private readonly soulRingPlane = new Container();
  private readonly groundRuneGlow: Sprite;
  private readonly soulOuterRune: Sprite;
  private readonly soulInnerRune: Sprite;
  private readonly soulCoreRing: Sprite;

  // Overhead Shanda Crown Title (`盛大皇冠称号`, outside `facingRoot`!)
  private readonly titleBackGlow: Sprite;
  private readonly titlePlaqueSprite = new Sprite(Texture.EMPTY);

  // Layer 1: 6pc Back Spirit + Ciying Razor-Crystal Blade-Wings & 8-Sword Bagua Wheel
  private readonly setBackSpiritPivot = new Container();
  private readonly setBackSpiritGlow: Sprite;
  private readonly setBackSpiritGfx = new Graphics();
  private readonly wingLeftPivot = new Container();
  private readonly wingRightPivot = new Container();
  private readonly lotusHaloPivot = new Container();
  private readonly wingLeftBaseSprite = new Sprite(Texture.EMPTY);
  private readonly wingLeftBloomSprite = new Sprite(Texture.EMPTY);
  private readonly wingRightBaseSprite = new Sprite(Texture.EMPTY);
  private readonly wingRightBloomSprite = new Sprite(Texture.EMPTY);
  private readonly lotusHaloBaseSprite = new Sprite(Texture.EMPTY);
  private readonly lotusHaloBloomSprite = new Sprite(Texture.EMPTY);
  private readonly wingLeftGlints: PooledGlintSlot[];
  private readonly wingRightGlints: PooledGlintSlot[];
  private readonly lotusHaloGlints: PooledGlintSlot[];
  private readonly wingGlowSprite: Sprite;
  private wingLeftBloomScaleX = 1;
  private wingLeftBloomScaleY = 1;
  private wingRightBloomScaleX = 1;
  private wingRightBloomScaleY = 1;
  private lotusHaloBloomScaleX = 1;
  private lotusHaloBloomScaleY = 1;
  private wingIsHalo = false;
  private wingGlowStrength = 0;

  // Layer 2: Baked Offhand
  private readonly offhandPivot = new Container();
  private readonly offhandBaseSprite = new Sprite(Texture.EMPTY);
  private readonly offhandBloomSprite = new Sprite(Texture.EMPTY);
  private readonly offhandGlints: PooledGlintSlot[];
  private readonly offhandGlow: Sprite;
  private offhandBloomScaleX = 1;
  private offhandBloomScaleY = 1;
  private offhandGlowStrength = 0;

  // Layer 3: Articulated 4.8-Head Warlord Legs & Baked Greave-Boots
  private readonly leftLegPivot = new Container();
  private readonly rightLegPivot = new Container();
  private readonly leftLegBaseSprite = new Sprite(Texture.EMPTY);
  private readonly leftLegBloomSprite = new Sprite(Texture.EMPTY);
  private readonly rightLegBaseSprite = new Sprite(Texture.EMPTY);
  private readonly rightLegBloomSprite = new Sprite(Texture.EMPTY);
  private readonly leftBootGlow: Sprite;
  private readonly rightBootGlow: Sprite;
  private legBloomScaleX = 1;
  private legBloomScaleY = 1;

  // Layer 4: Baked Broad V-Taper Ciying Armor + Dragon-Claw Pauldrons
  private readonly torsoPivot = new Container();
  private readonly torsoBaseSprite = new Sprite(Texture.EMPTY);
  private readonly torsoBloomSprite = new Sprite(Texture.EMPTY);
  private readonly armorGlints: PooledGlintSlot[];
  private readonly armorCoreGlow: Sprite;
  private torsoBloomScaleX = 1;
  private torsoBloomScaleY = 1;

  // Layer 5: Baked Chiseled Warlord Head & Horned Ciying Crown Helm
  private readonly headPivot = new Container();
  private readonly headBaseSprite = new Sprite(Texture.EMPTY);
  private readonly headBloomSprite = new Sprite(Texture.EMPTY);
  private readonly helmetAuraGlow: Sprite;
  private headBloomScaleX = 1;
  private headBloomScaleY = 1;

  // Layer 6: Commanding 1.25x–1.45x Ciying Main Weapon
  private readonly weaponPivot = new Container();
  private readonly weaponBaseSprite = new Sprite(Texture.EMPTY);
  private readonly weaponBloomSprite = new Sprite(Texture.EMPTY);
  private readonly weaponGlints: PooledGlintSlot[];
  private weaponBloomScaleX = 1;
  private weaponBloomScaleY = 1;

  // Layer 7: Additive VFX Overlay
  private readonly setBitSprites: Sprite[] = [];
  private readonly awakeningHalo: Sprite;
  private readonly awakeningStar: Sprite;
  private readonly ambientMotes: AmbientMote[] = [];
  private readonly necklaceMotes: Sprite[] = [];

  // Runtime animation state
  private visuals: ResolvedDollVisuals;
  private facing: 1 | -1 = 1;
  private walkPhase = 0;
  private swingTimer = 0;
  private swingDuration = 0.22;
  private swingAimAngle = 0;
  private swingArchetype: WeaponArchetype = 'saber';
  private swingDirSign = 1;
  private targetBladeScale = 1;
  private currentBladeScale = 1;

  constructor(atlas: GlowTextureAtlas) {
    this.container.label = 'mir-warlord-paper-doll';
    this.container.sortableChildren = true;
    this.facingRoot.label = 'paper-doll-facing-root';
    this.facingRoot.sortableChildren = true;

    this.layer0Ground.zIndex = PAPER_DOLL_LAYERS.GROUND_SHADOW_AURA;
    this.facingRoot.zIndex = 1;
    this.overheadTitleRoot.zIndex = 20;

    this.layer1Wings.zIndex = PAPER_DOLL_LAYERS.WINGS_CAPE;
    this.layer2Offhand.zIndex = PAPER_DOLL_LAYERS.OFFHAND;
    this.layer3Legs.zIndex = PAPER_DOLL_LAYERS.LEGS_BOOTS;
    this.layer4Torso.zIndex = PAPER_DOLL_LAYERS.TORSO_ARMOR;
    this.layer5Head.zIndex = PAPER_DOLL_LAYERS.HEAD_HELMET;
    this.layer6Weapon.zIndex = PAPER_DOLL_LAYERS.MAIN_WEAPON;
    this.layer7Vfx.zIndex = PAPER_DOLL_LAYERS.ADDITIVE_VFX;

    // Ground Soul Ring & Overhead Crown Title sit outside `facingRoot` so horizontal flip never mirrors text/rings!
    this.container.addChild(this.layer0Ground, this.facingRoot, this.overheadTitleRoot);
    this.facingRoot.addChild(
      this.layer1Wings,
      this.layer2Offhand,
      this.layer3Legs,
      this.layer4Torso,
      this.layer5Head,
      this.layer6Weapon,
      this.layer7Vfx,
    );

    // --- Layer 0: Underfoot Multi-Ring Counter-Rotating Ten-Color Soul Ring (`十彩魂环`) ---
    this.groundShadow
      .ellipse(0, 1.5, 25, 10.5)
      .fill({ color: 0x04050a, alpha: 0.36 })
      .ellipse(0, 1.0, 18.5, 7.6)
      .fill({ color: 0x030408, alpha: 0.58 });

    this.groundRuneGlow = new Sprite(atlas.softGlow);
    this.groundRuneGlow.anchor.set(0.5);
    this.groundRuneGlow.blendMode = 'add';
    this.groundRuneGlow.position.set(0, 2);
    this.groundRuneGlow.visible = false;

    this.soulRingPlane.position.set(0, 2);
    this.soulRingPlane.scale.set(1, 0.43);

    this.soulOuterRune = new Sprite(atlas.runeRing);
    this.soulOuterRune.anchor.set(0.5);
    this.soulOuterRune.blendMode = 'add';

    this.soulInnerRune = new Sprite(atlas.runeRing);
    this.soulInnerRune.anchor.set(0.5);
    this.soulInnerRune.blendMode = 'add';

    this.soulCoreRing = new Sprite(atlas.ringGlow);
    this.soulCoreRing.anchor.set(0.5);
    this.soulCoreRing.blendMode = 'add';

    this.soulRingPlane.addChild(this.soulOuterRune, this.soulInnerRune, this.soulCoreRing);
    this.soulRingPlane.visible = false;

    this.layer0Ground.addChild(this.groundRuneGlow, this.soulRingPlane, this.groundShadow);

    // --- Overhead Shanda Crown Title (`盛大皇冠称号`) ---
    this.overheadTitleRoot.position.set(0, -110);
    this.titleBackGlow = new Sprite(atlas.softGlow);
    this.titleBackGlow.anchor.set(0.5);
    this.titleBackGlow.blendMode = 'add';
    this.titleBackGlow.scale.set(1.05, 0.32);
    this.titlePlaqueSprite.anchor.set(0.5);
    this.overheadTitleRoot.addChild(this.titleBackGlow, this.titlePlaqueSprite);

    // --- Layer 1: 6pc Back Spirit + Ciying Blade-Wings / 8-Sword Bagua Wheel ---
    this.setBackSpiritPivot.position.set(0, -64);
    this.setBackSpiritGlow = new Sprite(atlas.softGlow);
    this.setBackSpiritGlow.anchor.set(0.5);
    this.setBackSpiritGlow.blendMode = 'add';
    this.setBackSpiritGlow.position.set(0, -18);
    this.setBackSpiritGfx.blendMode = 'add';
    this.setBackSpiritPivot.visible = false;
    this.setBackSpiritPivot.addChild(this.setBackSpiritGlow, this.setBackSpiritGfx);

    this.wingGlowSprite = new Sprite(atlas.softGlow);
    this.wingGlowSprite.anchor.set(0.5);
    this.wingGlowSprite.blendMode = 'add';
    this.wingGlowSprite.position.set(0, -58);
    this.wingGlowSprite.visible = false;

    this.wingLeftBloomSprite.blendMode = 'add';
    this.wingRightBloomSprite.blendMode = 'add';
    this.lotusHaloBloomSprite.blendMode = 'add';

    this.wingLeftPivot.position.set(-8, -58);
    this.wingRightPivot.position.set(8, -58);
    this.lotusHaloPivot.position.set(0, -58);
    this.wingLeftPivot.addChild(this.wingLeftBaseSprite, this.wingLeftBloomSprite);
    this.wingRightPivot.addChild(this.wingRightBaseSprite, this.wingRightBloomSprite);
    this.lotusHaloPivot.addChild(this.lotusHaloBaseSprite, this.lotusHaloBloomSprite);

    this.wingLeftGlints = createGlintPool(this.wingLeftPivot, atlas, WING_SIDE_GLINT_POOL_SIZE, 0.4);
    this.wingRightGlints = createGlintPool(this.wingRightPivot, atlas, WING_SIDE_GLINT_POOL_SIZE, 1.3);
    this.lotusHaloGlints = createGlintPool(this.lotusHaloPivot, atlas, LOTUS_HALO_GLINT_POOL_SIZE, 2.1);

    this.layer1Wings.addChild(
      this.setBackSpiritPivot,
      this.wingGlowSprite,
      this.lotusHaloPivot,
      this.wingLeftPivot,
      this.wingRightPivot,
    );

    // --- Layer 2: Offhand ---
    this.offhandPivot.position.set(-21, -46);
    this.offhandGlow = new Sprite(atlas.softGlow);
    this.offhandGlow.anchor.set(0.5);
    this.offhandGlow.blendMode = 'add';
    this.offhandGlow.visible = false;
    this.offhandBloomSprite.blendMode = 'add';
    this.offhandPivot.addChild(this.offhandGlow, this.offhandBaseSprite, this.offhandBloomSprite);
    this.offhandGlints = createGlintPool(this.offhandPivot, atlas, OFFHAND_GLINT_POOL_SIZE, 3.2);
    this.layer2Offhand.addChild(this.offhandPivot);

    // --- Layer 3: Articulated 4.8-Head Warlord Legs & Greave-Boots (`y = -36` hip -> `0` sole) ---
    this.leftLegPivot.position.set(-8.5, -36);
    this.rightLegPivot.position.set(8.5, -36);
    this.leftBootGlow = new Sprite(atlas.softGlow);
    this.leftBootGlow.anchor.set(0.5);
    this.leftBootGlow.blendMode = 'add';
    this.leftBootGlow.position.set(1, 34);
    this.leftBootGlow.visible = false;
    this.rightBootGlow = new Sprite(atlas.softGlow);
    this.rightBootGlow.anchor.set(0.5);
    this.rightBootGlow.blendMode = 'add';
    this.rightBootGlow.position.set(1, 34);
    this.rightBootGlow.visible = false;

    this.leftLegBloomSprite.blendMode = 'add';
    this.rightLegBloomSprite.blendMode = 'add';
    this.leftLegPivot.addChild(this.leftBootGlow, this.leftLegBaseSprite, this.leftLegBloomSprite);
    this.rightLegPivot.addChild(this.rightBootGlow, this.rightLegBaseSprite, this.rightLegBloomSprite);
    this.layer3Legs.addChild(this.leftLegPivot, this.rightLegPivot);

    // --- Layer 4: Broad V-Taper Ciying Armor & Dragon-Claw Pauldrons (`y = -50`) ---
    this.torsoPivot.position.set(0, -50);
    this.torsoBloomSprite.blendMode = 'add';
    this.armorCoreGlow = new Sprite(atlas.softGlow);
    this.armorCoreGlow.anchor.set(0.5);
    this.armorCoreGlow.blendMode = 'add';
    this.armorCoreGlow.position.set(0, -5);
    this.armorCoreGlow.visible = false;
    this.torsoPivot.addChild(this.torsoBaseSprite, this.torsoBloomSprite, this.armorCoreGlow);
    this.armorGlints = createGlintPool(this.torsoPivot, atlas, ARMOR_GLINT_POOL_SIZE, 1.7);
    this.layer4Torso.addChild(this.torsoPivot);

    // --- Layer 5: Chiseled Warlord Head & Horned Ciying Crown Helm (`y = -72`) ---
    this.headPivot.position.set(0, -72);
    this.helmetAuraGlow = new Sprite(atlas.softGlow);
    this.helmetAuraGlow.anchor.set(0.5);
    this.helmetAuraGlow.blendMode = 'add';
    this.helmetAuraGlow.position.set(0, -6);
    this.helmetAuraGlow.visible = false;
    this.headBloomSprite.blendMode = 'add';
    this.headPivot.addChild(this.helmetAuraGlow, this.headBaseSprite, this.headBloomSprite);
    this.layer5Head.addChild(this.headPivot);

    // --- Layer 6: Commanding Ciying Main Weapon (`x = 18.5, y = -45`) ---
    this.weaponPivot.position.set(18.5, -45);
    this.weaponBloomSprite.blendMode = 'add';
    this.weaponPivot.addChild(this.weaponBaseSprite, this.weaponBloomSprite);
    this.weaponGlints = createGlintPool(this.weaponPivot, atlas, WEAPON_GLINT_POOL_SIZE, 0.9);
    this.layer6Weapon.addChild(this.weaponPivot);

    // --- Layer 7: Additive VFX Overlay ---
    this.awakeningHalo = new Sprite(atlas.softGlow);
    this.awakeningHalo.anchor.set(0.5);
    this.awakeningHalo.blendMode = 'add';
    this.awakeningHalo.position.set(0, -52);
    this.awakeningHalo.visible = false;

    this.awakeningStar = new Sprite(atlas.star);
    this.awakeningStar.anchor.set(0.5);
    this.awakeningStar.blendMode = 'add';
    this.awakeningStar.position.set(0, -54);
    this.awakeningStar.visible = false;

    this.layer7Vfx.addChild(this.awakeningHalo, this.awakeningStar);

    for (let i = 0; i < 4; i++) {
      const bit = new Sprite(atlas.spark);
      bit.anchor.set(0.5);
      bit.blendMode = 'add';
      bit.visible = false;
      this.layer7Vfx.addChild(bit);
      this.setBitSprites.push(bit);
    }

    for (let i = 0; i < AMBIENT_MOTE_COUNT; i++) {
      const sprite = new Sprite(i % 2 === 0 ? atlas.star : atlas.softGlow);
      sprite.anchor.set(0.5);
      sprite.blendMode = 'add';
      sprite.visible = false;
      this.layer7Vfx.addChild(sprite);
      this.ambientMotes.push({
        sprite,
        phase: (i / AMBIENT_MOTE_COUNT) * TWO_PI,
        speed: 1.4 + (i % 3) * 0.42,
        radius: 22 + (i % 4) * 7.5,
        baseY: -18 - (i % 5) * 14,
      });
    }

    for (let i = 0; i < NECKLACE_MOTE_COUNT; i++) {
      const sprite = new Sprite(atlas.star);
      sprite.anchor.set(0.5);
      sprite.blendMode = 'add';
      sprite.visible = false;
      this.layer7Vfx.addChild(sprite);
      this.necklaceMotes.push(sprite);
    }

    this.visuals = resolveDollVisuals({
      weapon: null,
      offhand: null,
      helmet: null,
      armor: null,
      boots: null,
      wings: null,
      ring: null,
      necklace: null,
    });
    this.rebuildAllSlots();
  }

  setLoadout(loadout: EquipmentLoadout, activeSets: readonly ActiveSetBonus[] = []): void {
    this.visuals = resolveDollVisuals(loadout, activeSets);
    this.rebuildAllSlots();
  }

  setFacing(facing: 1 | -1): void {
    this.facing = facing;
    this.facingRoot.scale.x = facing;
  }

  getFootprintKind(): FootprintEffectKind {
    return this.visuals.footprintKind;
  }

  setBladeScale(scale: number): void {
    this.targetBladeScale = clamp(scale, 0.9, 1.55);
  }

  triggerSwing(
    angleRad: number,
    archetype: WeaponArchetype,
    durationSec: number,
    bladeScale = 1,
  ): void {
    this.swingAimAngle = angleRad;
    this.swingArchetype = archetype;
    this.swingDuration = Math.max(0.12, durationSec);
    this.swingTimer = this.swingDuration;
    this.swingDirSign = -this.swingDirSign;
    this.targetBladeScale = clamp(bladeScale, 0.9, 1.55);
  }

  update(
    dt: number,
    isMoving: boolean,
    elapsedSec: number,
    awakeningActive = false,
  ): void {
    const step = clamp(dt, 0, 0.05);
    const v = this.visuals;

    // 0.2s Ten-Color Prismatic Cycling (`开天辟地套 每0.2秒变色一次`)!
    const prismCol0 = v.anyPrismatic ? sampleTenColorPalette(elapsedSec, 0) : 0xffffff;
    const prismCol1 = v.anyPrismatic ? sampleTenColorPalette(elapsedSec, 2) : 0xffffff;
    const prismCol2 = v.anyPrismatic ? sampleTenColorPalette(elapsedSec, 5) : 0xffffff;

    // 1. Walk stride & heroic warlord breathing
    if (isMoving) {
      this.walkPhase += step * 13.0;
    } else {
      this.walkPhase = damp(this.walkPhase, Math.round(this.walkPhase / Math.PI) * Math.PI, 8, step);
    }

    const walkSin = isMoving ? Math.sin(this.walkPhase) : 0;
    const walkBob = isMoving ? Math.abs(Math.cos(this.walkPhase)) * 3.6 : 0;
    const breath = Math.sin(elapsedSec * 3.4) * 1.35;
    const bodyLift = -walkBob + breath;

    this.leftLegPivot.rotation = walkSin * 0.34;
    this.rightLegPivot.rotation = -walkSin * 0.34;
    this.leftLegPivot.y = -36 - Math.max(0, walkSin) * 2.4;
    this.rightLegPivot.y = -36 - Math.max(0, -walkSin) * 2.4;

    this.torsoPivot.y = -50 + bodyLift;
    this.headPivot.y = -72 + bodyLift * 1.06;
    this.headPivot.rotation = isMoving ? walkSin * 0.04 : Math.sin(elapsedSec * 1.8) * 0.02;

    // Overhead Shanda Crown Title gentle hover & prismatic back-glow
    this.overheadTitleRoot.y = -111 + bodyLift * 0.45;
    if (v.titleTier === 4 || v.anyPrismatic) {
      this.titleBackGlow.visible = true;
      this.titleBackGlow.tint = prismCol1;
      this.titleBackGlow.alpha = 0.34 + 0.12 * Math.sin(elapsedSec * 5.2);
    } else if (v.titleTier >= 2) {
      this.titleBackGlow.visible = true;
      this.titleBackGlow.tint = CROWN_TITLES[v.titleTier].borderCol;
      this.titleBackGlow.alpha = 0.22;
    } else {
      this.titleBackGlow.visible = false;
    }

    // 2. Underfoot Multi-Ring Counter-Rotating Ten-Color Soul Ring (`十彩魂环`)
    if (v.soulRingVisible || awakeningActive) {
      this.soulRingPlane.visible = true;
      this.groundRuneGlow.visible = true;

      const cOuter = v.anyPrismatic ? prismCol0 : awakeningActive ? v.setThemeColor : v.soulRingBaseColor;
      const cInner = v.anyPrismatic ? prismCol1 : awakeningActive ? v.setAccentColor : GOLD_BRIGHT;
      const cCore = v.anyPrismatic ? prismCol2 : cOuter;

      const pulse = 1 + Math.sin(elapsedSec * 4.4) * 0.06 + (awakeningActive ? 0.18 : 0);
      const baseSc = v.soulRingScale * pulse;

      this.soulOuterRune.tint = cOuter;
      this.soulOuterRune.scale.set(baseSc * 0.86);
      this.soulOuterRune.rotation = elapsedSec * 0.68;
      this.soulOuterRune.alpha = v.anyPrismatic || awakeningActive ? 0.88 : 0.64;

      this.soulInnerRune.tint = cInner;
      this.soulInnerRune.scale.set(baseSc * 0.62);
      this.soulInnerRune.rotation = -elapsedSec * 1.12;
      this.soulInnerRune.alpha = v.anyPrismatic || awakeningActive ? 0.82 : 0.52;

      this.soulCoreRing.tint = cCore;
      this.soulCoreRing.scale.set(baseSc * 0.94);
      this.soulCoreRing.alpha = v.anyPrismatic ? 0.62 : 0.38;

      this.groundRuneGlow.tint = cOuter;
      this.groundRuneGlow.scale.set(baseSc * 1.04, baseSc * 0.46);
      this.groundRuneGlow.alpha = awakeningActive ? 0.54 : v.anyPrismatic ? 0.42 : 0.28;
    } else {
      this.soulRingPlane.visible = false;
      this.groundRuneGlow.visible = false;
    }

    // 3. Ciying Razor-Crystal Blade-Wings & 8-Sword Bagua Taiji Wheel
    const flapSpeed = 5.0;
    const flapAmp = isMoving ? 0.18 : 0.1;
    const flap = Math.sin(elapsedSec * flapSpeed) * flapAmp;
    const wingBloomBreath = 0.88 + 0.12 * Math.sin(elapsedSec * 4.4);
    const wingBloomScalePulse = 1 + 0.018 * Math.sin(elapsedSec * 3.8);
    const wingBloomAlpha = v.wingsPrismatic
      ? clamp(0.56 * wingBloomBreath * (awakeningActive ? 1.18 : 1.0), 0.44, 0.78)
      : clamp(
          (0.28 + Math.min(1, this.wingGlowStrength) * 0.16) *
            wingBloomBreath *
            (awakeningActive ? 1.24 : 1.0),
          0.22,
          0.48,
        );
    const wingTint = v.wingsPrismatic ? prismCol1 : 0xffffff;
    const glintBoost = awakeningActive ? 1.18 : 1.0;

    this.wingLeftPivot.y = -58 + bodyLift;
    this.wingRightPivot.y = -58 + bodyLift;
    this.lotusHaloPivot.y = -58 + bodyLift;

    if (this.wingIsHalo) {
      this.lotusHaloPivot.rotation = elapsedSec * 0.64;
      const haloScale = 1 + Math.sin(elapsedSec * 3.1) * 0.025 + (awakeningActive ? 0.08 : 0);
      this.lotusHaloPivot.scale.set(haloScale);
      if (this.lotusHaloBloomSprite.visible) {
        this.lotusHaloBloomSprite.tint = wingTint;
        this.lotusHaloBloomSprite.alpha = wingBloomAlpha;
        this.lotusHaloBloomSprite.scale.set(
          this.lotusHaloBloomScaleX * wingBloomScalePulse,
          this.lotusHaloBloomScaleY * wingBloomScalePulse,
        );
      }
      animateGlintPool(this.lotusHaloGlints, elapsedSec, glintBoost, v.wingsPrismatic ? prismCol0 : undefined);
    } else if (v.wingsKind !== 'none') {
      const isCape = v.wingsKind === 'cloth' || v.wingsKind === 'royal_gold';
      const capeSway = Math.sin(elapsedSec * 4.4) * (isMoving ? 0.07 : 0.028);
      const wingExpand = !isCape && v.globalSetPrismatic ? 1.06 : 1.0;
      this.wingLeftPivot.scale.set(wingExpand);
      this.wingRightPivot.scale.set(wingExpand);
      this.wingLeftPivot.rotation = isCape ? capeSway : -0.06 + flap;
      this.wingRightPivot.rotation = isCape ? -capeSway : 0.06 - flap;

      if (this.wingLeftBloomSprite.visible) {
        this.wingLeftBloomSprite.tint = wingTint;
        this.wingLeftBloomSprite.alpha = wingBloomAlpha;
        this.wingLeftBloomSprite.scale.set(
          this.wingLeftBloomScaleX * wingBloomScalePulse,
          this.wingLeftBloomScaleY * wingBloomScalePulse,
        );
      }
      if (this.wingRightBloomSprite.visible) {
        this.wingRightBloomSprite.tint = v.wingsPrismatic ? prismCol2 : 0xffffff;
        this.wingRightBloomSprite.alpha = wingBloomAlpha;
        this.wingRightBloomSprite.scale.set(
          this.wingRightBloomScaleX * wingBloomScalePulse,
          this.wingRightBloomScaleY * wingBloomScalePulse,
        );
      }
      animateGlintPool(this.wingLeftGlints, elapsedSec, glintBoost, v.wingsPrismatic ? prismCol1 : undefined);
      animateGlintPool(this.wingRightGlints, elapsedSec, glintBoost, v.wingsPrismatic ? prismCol2 : undefined);
    }

    if (this.wingGlowSprite.visible) {
      this.wingGlowSprite.y = -58 + bodyLift;
      if (v.wingsPrismatic) this.wingGlowSprite.tint = prismCol1;
      this.wingGlowSprite.alpha = (v.wingsPrismatic ? 0.24 : 0.16) + Math.sin(elapsedSec * 4.5) * 0.05;
    }

    // 4. Offhand Shield / Floating Golden Talisman Sword-Case
    const isFloatingOffhand =
      v.offhandKind === 'spellbook' || v.offhandKind === 'sword_case' || Boolean(v.offhand?.visual.floatingOffhand);
    if (isFloatingOffhand) {
      this.offhandPivot.x = -33;
      this.offhandPivot.y = -58 + Math.sin(elapsedSec * 4.2) * 4.2;
      this.offhandPivot.rotation = Math.sin(elapsedSec * 2.8) * 0.1;
    } else {
      this.offhandPivot.x = -21;
      this.offhandPivot.y = -45 + bodyLift - walkSin * 1.3;
      this.offhandPivot.rotation = walkSin * 0.07;
    }
    if (this.offhandBloomSprite.visible) {
      const offBreath = 0.88 + 0.12 * Math.sin(elapsedSec * 4.2 + 0.8);
      this.offhandBloomSprite.tint = v.offhandPrismatic ? prismCol1 : 0xffffff;
      this.offhandBloomSprite.alpha = v.offhandPrismatic
        ? 0.54 * offBreath
        : clamp((0.28 + Math.min(1, this.offhandGlowStrength) * 0.15) * offBreath, 0.22, 0.48);
      this.offhandBloomSprite.scale.set(this.offhandBloomScaleX, this.offhandBloomScaleY);
    }
    animateGlintPool(this.offhandGlints, elapsedSec, glintBoost, v.offhandPrismatic ? prismCol1 : undefined);

    // 5. Armor, Helmet & Boots Prismatic / Breathing Bloom
    const armorBreath = 0.86 + 0.14 * Math.sin(elapsedSec * 4.6);
    if (this.torsoBloomSprite.visible) {
      this.torsoBloomSprite.tint = v.armorPrismatic ? prismCol0 : 0xffffff;
      this.torsoBloomSprite.alpha = v.armorPrismatic ? 0.58 * armorBreath : 0.38 * armorBreath;
      this.torsoBloomSprite.scale.set(this.torsoBloomScaleX, this.torsoBloomScaleY);
    }
    animateGlintPool(this.armorGlints, elapsedSec, glintBoost, v.armorPrismatic ? prismCol0 : undefined);

    if (v.hasArmorPulse || awakeningActive) {
      this.armorCoreGlow.visible = true;
      this.armorCoreGlow.tint = v.armorPrismatic
        ? prismCol0
        : v.armor?.visual.glowColor ?? v.setThemeColor;
      this.armorCoreGlow.alpha = (awakeningActive ? 0.56 : 0.34) * armorBreath;
    }

    if (this.headBloomSprite.visible) {
      this.headBloomSprite.tint = v.helmetPrismatic ? prismCol1 : 0xffffff;
      this.headBloomSprite.alpha = v.helmetPrismatic ? 0.56 * armorBreath : 0.4 * armorBreath;
      this.headBloomSprite.scale.set(this.headBloomScaleX, this.headBloomScaleY);
    }

    if (this.leftLegBloomSprite.visible) {
      const bootTint = v.bootsPrismatic ? prismCol2 : 0xffffff;
      const bootAlpha = v.bootsPrismatic ? 0.52 * armorBreath : 0.36 * armorBreath;
      this.leftLegBloomSprite.tint = bootTint;
      this.rightLegBloomSprite.tint = bootTint;
      this.leftLegBloomSprite.alpha = bootAlpha;
      this.rightLegBloomSprite.alpha = bootAlpha;
      this.leftLegBloomSprite.scale.set(this.legBloomScaleX, this.legBloomScaleY);
      this.rightLegBloomSprite.scale.set(this.legBloomScaleX, this.legBloomScaleY);
    }
    if (this.leftBootGlow.visible && v.bootsPrismatic) {
      this.leftBootGlow.tint = prismCol2;
      this.rightBootGlow.tint = prismCol2;
    }

    // 6. Commanding 1.25x–1.45x Ciying Main Weapon Swing & Prismatic Bloom
    this.currentBladeScale = damp(this.currentBladeScale, this.targetBladeScale, 8, step);
    const setBladeBonus =
      v.dominantSetId === 'astral_saber' && v.dominantSetCount >= 6
        ? 1.14
        : v.dominantSetId === 'dragon_sovereign' && v.dominantSetCount >= 6
          ? 1.1
          : 1.0;
    this.weaponPivot.scale.set(this.currentBladeScale * setBladeBonus);
    this.weaponPivot.x = 18.5;
    this.weaponPivot.y = -45 + bodyLift;

    if (this.swingTimer > 0) {
      this.swingTimer = Math.max(0, this.swingTimer - step);
      const progress = 1 - this.swingTimer / this.swingDuration;
      const eased = easeOutCubic(progress);
      const localAim = this.facing === 1 ? this.swingAimAngle : Math.PI - this.swingAimAngle;

      if (this.swingArchetype === 'doublesaber') {
        this.weaponPivot.rotation = localAim + eased * TWO_PI * this.swingDirSign;
      } else if (this.swingArchetype === 'staff' || this.swingArchetype === 'bow') {
        const recoil = Math.sin(progress * Math.PI) * 6.0;
        this.weaponPivot.x = 18.5 + Math.cos(localAim) * recoil;
        this.weaponPivot.y = -45 + bodyLift + Math.sin(localAim) * recoil;
        this.weaponPivot.rotation = localAim;
      } else if (this.swingArchetype === 'flyingsword') {
        const thrust = Math.sin(progress * Math.PI) * 15;
        this.weaponPivot.x = 20 + Math.cos(localAim) * thrust;
        this.weaponPivot.y = -48 + bodyLift + Math.sin(localAim) * thrust;
        this.weaponPivot.rotation = localAim;
      } else {
        const sweepHalf =
          this.swingArchetype === 'greatsword'
            ? 1.72
            : this.swingArchetype === 'hammer'
              ? 1.55
              : 1.35;
        this.weaponPivot.rotation =
          localAim + (-sweepHalf + eased * sweepHalf * 2) * this.swingDirSign;
      }
    } else {
      if (v.weaponArchetype === 'flyingsword') {
        this.weaponPivot.x = 28;
        this.weaponPivot.y = -56 + Math.sin(elapsedSec * 4.5) * 4.5;
        this.weaponPivot.rotation = -0.78 + Math.sin(elapsedSec * 3.1) * 0.12;
      } else if (v.weaponArchetype === 'staff') {
        this.weaponPivot.rotation = -1.14 + Math.sin(elapsedSec * 2.4) * 0.05;
      } else if (v.weaponArchetype === 'bow') {
        this.weaponPivot.rotation = -0.14 + Math.sin(elapsedSec * 2.4) * 0.05;
      } else if (v.weaponArchetype === 'doublesaber') {
        this.weaponPivot.rotation = -0.62 + Math.sin(elapsedSec * 3.4) * 0.1;
      } else {
        this.weaponPivot.rotation = -0.68 + Math.sin(elapsedSec * 3.2) * 0.07 + walkSin * 0.11;
      }
    }

    if (this.weaponBloomSprite.visible) {
      const wepBreath = 0.88 + 0.12 * Math.sin(elapsedSec * 4.8);
      const wepScalePulse = 1 + 0.02 * Math.sin(elapsedSec * 4.0);
      this.weaponBloomSprite.tint = v.weaponPrismatic ? prismCol0 : 0xffffff;
      this.weaponBloomSprite.alpha = v.weaponPrismatic
        ? clamp(0.62 * wepBreath * (awakeningActive ? 1.18 : 1.0), 0.48, 0.82)
        : clamp(
            (0.3 + Math.min(1, v.weaponGlow) * 0.16) * wepBreath * (awakeningActive ? 1.24 : 1.0),
            0.24,
            0.54,
          );
      this.weaponBloomSprite.scale.set(
        this.weaponBloomScaleX * wepScalePulse,
        this.weaponBloomScaleY * wepScalePulse,
      );
    }
    animateGlintPool(this.weaponGlints, elapsedSec, glintBoost, v.weaponPrismatic ? prismCol0 : undefined);

    // 7. Layer 7: Ambient Ten-Color / Elemental Sparks, Orbiting Motes, 6pc Back Spirit & Awakening
    const showMotes = v.ambientParticleKind !== 'none' || v.anyPrismatic || awakeningActive;
    const baseMoteCol = v.anyPrismatic ? prismCol0 : awakeningActive ? v.setThemeColor : v.ambientParticleColor;
    for (let i = 0; i < AMBIENT_MOTE_COUNT; i++) {
      const m = this.ambientMotes[i];
      if (!showMotes) {
        m.sprite.visible = false;
        continue;
      }
      const cycle = (elapsedSec * m.speed + m.phase) % TWO_PI;
      const norm = cycle / TWO_PI;
      m.sprite.visible = true;
      m.sprite.tint = v.anyPrismatic
        ? sampleTenColorPalette(elapsedSec, i)
        : i % 3 === 0 && awakeningActive
          ? 0xffffff
          : baseMoteCol;
      m.sprite.position.set(
        Math.cos(cycle * 1.4 + i) * (m.radius + (awakeningActive ? 10 : 0)),
        m.baseY - norm * (awakeningActive ? 48 : 34) + bodyLift,
      );
      const sc = (0.14 + Math.sin(norm * Math.PI) * 0.22) * (awakeningActive ? 1.35 : 1);
      m.sprite.scale.set(sc);
      m.sprite.alpha = Math.sin(norm * Math.PI) * (awakeningActive ? 0.96 : 0.78);
      m.sprite.rotation = elapsedSec * 3 + i;
    }

    const orbitCount = awakeningActive ? NECKLACE_MOTE_COUNT : v.necklaceOrbitCount;
    const orbitColor = v.anyPrismatic
      ? prismCol1
      : awakeningActive
        ? v.setAccentColor
        : (v.necklaceOrbitColor ?? 0xfbbf24);
    for (let i = 0; i < NECKLACE_MOTE_COUNT; i++) {
      const s = this.necklaceMotes[i];
      if (i >= orbitCount) {
        s.visible = false;
        continue;
      }
      const a = elapsedSec * 2.7 + (i / Math.max(1, orbitCount)) * TWO_PI;
      s.visible = true;
      s.tint = orbitColor;
      s.position.set(Math.cos(a) * 35, -48 + Math.sin(a) * 13 + bodyLift);
      const depthScale = 0.2 + 0.15 * (0.5 + 0.5 * Math.sin(a));
      s.scale.set(depthScale);
      s.alpha = 0.56 + 0.42 * (0.5 + 0.5 * Math.sin(a));
      s.rotation = elapsedSec * 4;
    }

    if (this.setBackSpiritPivot.visible) {
      this.setBackSpiritPivot.position.set(0, -64 + bodyLift * 0.8 + Math.sin(elapsedSec * 2.8) * 3.0);
      this.setBackSpiritGfx.tint = v.anyPrismatic ? prismCol1 : 0xffffff;
      this.setBackSpiritGlow.tint = v.anyPrismatic ? prismCol0 : v.setThemeColor;
      this.setBackSpiritGfx.alpha = awakeningActive ? 0.9 : 0.68 + 0.18 * Math.sin(elapsedSec * 3.8);
      this.setBackSpiritGlow.alpha = awakeningActive ? 0.5 : 0.26;
    }

    const showAstralBits = v.dominantSetId === 'astral_saber' && v.dominantSetCount >= 5;
    const showGreedGems = v.dominantSetId === 'greed_dragon' && v.dominantSetCount >= 3;
    for (let i = 0; i < this.setBitSprites.length; i++) {
      const bit = this.setBitSprites[i];
      if (!showAstralBits && !showGreedGems) {
        bit.visible = false;
        continue;
      }
      const a = elapsedSec * (showAstralBits ? 3.8 : 2.5) + (i / this.setBitSprites.length) * TWO_PI;
      const rx = showAstralBits ? 48 : 38;
      const ry = showAstralBits ? 20 : 15;
      bit.visible = true;
      bit.tint = showAstralBits ? (i % 2 === 0 ? 0x00f0ff : 0xffd700) : (i % 2 === 0 ? 0xffd700 : 0x10f59a);
      bit.position.set(Math.cos(a) * rx, -48 + Math.sin(a) * ry + bodyLift);
      bit.rotation = showAstralBits ? a + Math.PI * 0.5 : elapsedSec * 3;
      bit.scale.set(showAstralBits ? 0.3 : 0.24, showAstralBits ? 0.15 : 0.24);
      bit.alpha = 0.85;
    }

    if (awakeningActive) {
      const pulse = 1 + Math.sin(elapsedSec * 11) * 0.14;
      const awCol = v.anyPrismatic ? prismCol0 : v.setThemeColor;
      this.awakeningHalo.visible = true;
      this.awakeningHalo.tint = awCol;
      this.awakeningHalo.scale.set(1.45 * pulse);
      this.awakeningHalo.alpha = 0.62 + 0.18 * Math.sin(elapsedSec * 9);
      this.awakeningHalo.y = -52 + bodyLift;

      this.awakeningStar.visible = true;
      this.awakeningStar.tint = v.anyPrismatic ? prismCol1 : v.setAccentColor;
      this.awakeningStar.scale.set(1.15 * pulse);
      this.awakeningStar.rotation = elapsedSec * 2.6;
      this.awakeningStar.alpha = 0.78;
      this.awakeningStar.y = -54 + bodyLift;
    } else {
      this.awakeningHalo.visible = false;
      this.awakeningStar.visible = false;
    }
  }

  destroy(): void {
    // Detach shared cached bakery & title textures before destroying display tree!
    this.titlePlaqueSprite.texture = Texture.EMPTY;
    this.wingLeftBaseSprite.texture = Texture.EMPTY;
    this.wingLeftBloomSprite.texture = Texture.EMPTY;
    this.wingRightBaseSprite.texture = Texture.EMPTY;
    this.wingRightBloomSprite.texture = Texture.EMPTY;
    this.lotusHaloBaseSprite.texture = Texture.EMPTY;
    this.lotusHaloBloomSprite.texture = Texture.EMPTY;
    this.offhandBaseSprite.texture = Texture.EMPTY;
    this.offhandBloomSprite.texture = Texture.EMPTY;
    this.leftLegBaseSprite.texture = Texture.EMPTY;
    this.leftLegBloomSprite.texture = Texture.EMPTY;
    this.rightLegBaseSprite.texture = Texture.EMPTY;
    this.rightLegBloomSprite.texture = Texture.EMPTY;
    this.torsoBaseSprite.texture = Texture.EMPTY;
    this.torsoBloomSprite.texture = Texture.EMPTY;
    this.headBaseSprite.texture = Texture.EMPTY;
    this.headBloomSprite.texture = Texture.EMPTY;
    this.weaponBaseSprite.texture = Texture.EMPTY;
    this.weaponBloomSprite.texture = Texture.EMPTY;
    this.container.destroy({ children: true });
  }

  /* ==========================================================================
   * Slot Rebuilders (Only run on discrete gear change!)
   * ========================================================================== */

  private rebuildAllSlots(): void {
    this.rebuildCrownTitle();
    this.rebuildWings();
    this.rebuildOffhand();
    this.rebuildBoots();
    this.rebuildTorso();
    this.rebuildHelmet();
    this.rebuildWeapon();
    this.rebuildBackSpirit();
  }

  private rebuildCrownTitle(): void {
    const plaque = getOrBakeCrownTitlePlaque(this.visuals.titleTier);
    this.titlePlaqueSprite.texture = plaque.texture;
    const sx = plaque.worldWidth / Math.max(1, plaque.texture.width);
    const sy = plaque.worldHeight / Math.max(1, plaque.texture.height);
    this.titlePlaqueSprite.scale.set(sx, sy);
  }

  private rebuildWings(): void {
    const v = this.visuals;
    const item = v.wings;
    this.wingLeftBaseSprite.visible = false;
    this.wingLeftBloomSprite.visible = false;
    this.wingRightBaseSprite.visible = false;
    this.wingRightBloomSprite.visible = false;
    this.lotusHaloBaseSprite.visible = false;
    this.lotusHaloBloomSprite.visible = false;
    this.wingLeftPivot.visible = false;
    this.wingRightPivot.visible = false;
    this.lotusHaloPivot.visible = false;
    this.wingGlowSprite.visible = false;
    this.wingIsHalo = false;
    this.wingGlowStrength = 0;
    populateGlintPool(this.wingLeftGlints, []);
    populateGlintPool(this.wingRightGlints, []);
    populateGlintPool(this.lotusHaloGlints, []);

    if (!item || v.wingsKind === 'none') return;

    const glow = item.visual.glowColor;
    const glowStrength = Math.max(item.visual.glowIntensity, RARITY_CONFIG[item.rarity].paperDollGlow);
    this.wingGlowStrength = glowStrength;

    if (glowStrength >= 0.35 || v.wingsPrismatic) {
      this.wingGlowSprite.visible = true;
      this.wingGlowSprite.tint = glow;
      this.wingGlowSprite.scale.set(1.12 + glowStrength * 0.25, 0.88 + glowStrength * 0.2);
    }

    const baked = getBakedWingRelic({
      kind: v.wingsKind,
      primaryColor: item.visual.primaryColor,
      secondaryColor: item.visual.secondaryColor,
      glowColor: glow,
      glowIntensity: glowStrength,
      rarityRank: RARITY_RANK[item.rarity],
      prismatic: v.wingsPrismatic,
    });

    this.wingIsHalo = baked.isHalo;

    if (baked.isHalo && baked.haloBase && baked.haloBloom) {
      this.lotusHaloPivot.visible = true;
      applyBakedLayerToSprite(this.lotusHaloBaseSprite, baked.haloBase);
      const bs = applyBakedLayerToSprite(this.lotusHaloBloomSprite, baked.haloBloom);
      this.lotusHaloBloomScaleX = bs.sx;
      this.lotusHaloBloomScaleY = bs.sy;
      populateGlintPool(
        this.lotusHaloGlints,
        baked.glintPoints.filter((pt) => pt.side === 'halo'),
      );
    } else {
      this.wingLeftPivot.visible = true;
      this.wingRightPivot.visible = true;
      applyBakedLayerToSprite(this.wingLeftBaseSprite, baked.leftBase);
      const lbs = applyBakedLayerToSprite(this.wingLeftBloomSprite, baked.leftBloom);
      this.wingLeftBloomScaleX = lbs.sx;
      this.wingLeftBloomScaleY = lbs.sy;

      applyBakedLayerToSprite(this.wingRightBaseSprite, baked.rightBase);
      const rbs = applyBakedLayerToSprite(this.wingRightBloomSprite, baked.rightBloom);
      this.wingRightBloomScaleX = rbs.sx;
      this.wingRightBloomScaleY = rbs.sy;

      populateGlintPool(
        this.wingLeftGlints,
        baked.glintPoints.filter((pt) => pt.side === 'left'),
      );
      populateGlintPool(
        this.wingRightGlints,
        baked.glintPoints.filter((pt) => pt.side === 'right'),
      );
    }
  }

  private rebuildOffhand(): void {
    const v = this.visuals;
    const item = v.offhand;
    this.offhandBaseSprite.visible = false;
    this.offhandBloomSprite.visible = false;
    this.offhandGlow.visible = false;
    this.offhandGlowStrength = 0;
    populateGlintPool(this.offhandGlints, []);

    if (!item || v.offhandKind === 'none') return;

    const glow = item.visual.glowColor;
    const glowStrength = Math.max(item.visual.glowIntensity, RARITY_CONFIG[item.rarity].paperDollGlow);
    this.offhandGlowStrength = glowStrength;

    if (glowStrength >= 0.3) {
      this.offhandGlow.visible = true;
      this.offhandGlow.tint = glow;
      this.offhandGlow.scale.set(0.38 + glowStrength * 0.12);
      this.offhandGlow.alpha = 0.18;
    }

    const baked = getBakedOffhandRelic({
      kind: v.offhandKind,
      primaryColor: item.visual.primaryColor,
      secondaryColor: item.visual.secondaryColor,
      glowColor: glow,
      glowIntensity: glowStrength,
      rarityRank: RARITY_RANK[item.rarity],
      prismatic: v.offhandPrismatic,
    });

    applyBakedLayerToSprite(this.offhandBaseSprite, baked.base);
    const bs = applyBakedLayerToSprite(this.offhandBloomSprite, baked.bloom);
    this.offhandBloomScaleX = bs.sx;
    this.offhandBloomScaleY = bs.sy;
    populateGlintPool(this.offhandGlints, baked.glintPoints);
  }

  private rebuildBoots(): void {
    const v = this.visuals;
    const item = v.boots;
    const glow = item?.visual.glowColor ?? 0x38bdf8;
    const glowStr = item
      ? Math.max(item.visual.glowIntensity, RARITY_CONFIG[item.rarity].paperDollGlow)
      : 0;
    const rank = item ? RARITY_RANK[item.rarity] : 0;

    const baked = getBakedBootsRelic({
      kind: v.bootsKind,
      primaryColor: item?.visual.primaryColor ?? 0x44403c,
      secondaryColor: item?.visual.secondaryColor ?? 0x94a3b8,
      glowColor: glow,
      glowIntensity: glowStr,
      rarityRank: rank,
      prismatic: v.bootsPrismatic,
      mode: 'single_leg',
    });

    applyBakedLayerToSprite(this.leftLegBaseSprite, baked.base);
    applyBakedLayerToSprite(this.rightLegBaseSprite, baked.base);
    const bs = applyBakedLayerToSprite(this.leftLegBloomSprite, baked.bloom);
    applyBakedLayerToSprite(this.rightLegBloomSprite, baked.bloom);
    this.legBloomScaleX = bs.sx;
    this.legBloomScaleY = bs.sy;

    const showBootGlow = rank >= RARITY_RANK.purple || v.bootsPrismatic;
    this.leftBootGlow.visible = showBootGlow;
    this.rightBootGlow.visible = showBootGlow;
    if (showBootGlow) {
      this.leftBootGlow.tint = glow;
      this.rightBootGlow.tint = glow;
      this.leftBootGlow.scale.set(0.28, 0.16);
      this.rightBootGlow.scale.set(0.28, 0.16);
      this.leftBootGlow.alpha = 0.65;
      this.rightBootGlow.alpha = 0.65;
    }
  }

  private rebuildTorso(): void {
    const v = this.visuals;
    const item = v.armor;
    const glow = item?.visual.glowColor ?? 0x38bdf8;
    const glowStr = item
      ? Math.max(item.visual.glowIntensity, RARITY_CONFIG[item.rarity].paperDollGlow)
      : 0;
    const rank = item ? RARITY_RANK[item.rarity] : 0;

    const baked = getBakedArmorRelic({
      kind: v.armorKind,
      primaryColor: item?.visual.primaryColor ?? 0x475569,
      secondaryColor: item?.visual.secondaryColor ?? 0x94a3b8,
      glowColor: glow,
      glowIntensity: glowStr,
      rarityRank: rank,
      prismatic: v.armorPrismatic,
      includeArms: true,
    });

    applyBakedLayerToSprite(this.torsoBaseSprite, baked.base);
    const bs = applyBakedLayerToSprite(this.torsoBloomSprite, baked.bloom);
    this.torsoBloomScaleX = bs.sx;
    this.torsoBloomScaleY = bs.sy;
    populateGlintPool(this.armorGlints, baked.glintPoints);

    this.armorCoreGlow.visible = v.hasArmorPulse;
    if (v.hasArmorPulse) {
      this.armorCoreGlow.tint = glow;
      this.armorCoreGlow.scale.set(0.38);
    }
  }

  private rebuildHelmet(): void {
    const v = this.visuals;
    const item = v.helmet;
    const glow = item?.visual.glowColor ?? 0x38bdf8;
    const glowStr = item
      ? Math.max(item.visual.glowIntensity, RARITY_CONFIG[item.rarity].paperDollGlow)
      : 0;
    const rank = item ? RARITY_RANK[item.rarity] : 0;

    const baked = getBakedHelmetRelic({
      kind: v.helmetKind,
      primaryColor: item?.visual.primaryColor ?? 0x64748b,
      secondaryColor: item?.visual.secondaryColor ?? 0xd9a74a,
      glowColor: glow,
      glowIntensity: glowStr,
      eyeGlowColor: v.eyeGlowColor,
      rarityRank: rank,
      prismatic: v.helmetPrismatic,
      includeFace: true,
    });

    applyBakedLayerToSprite(this.headBaseSprite, baked.base);
    const bs = applyBakedLayerToSprite(this.headBloomSprite, baked.bloom);
    this.headBloomScaleX = bs.sx;
    this.headBloomScaleY = bs.sy;

    const showHalo = rank >= RARITY_RANK.orange || v.helmetPrismatic;
    this.helmetAuraGlow.visible = showHalo;
    if (showHalo) {
      this.helmetAuraGlow.tint = glow;
      this.helmetAuraGlow.scale.set(0.36);
      this.helmetAuraGlow.alpha = 0.24;
    }
  }

  private rebuildWeapon(): void {
    const v = this.visuals;
    const baked = getBakedWeaponRelic(buildWeaponBakeParams(v));
    applyBakedLayerToSprite(this.weaponBaseSprite, baked.base);
    const bs = applyBakedLayerToSprite(this.weaponBloomSprite, baked.bloom);
    this.weaponBloomScaleX = bs.sx;
    this.weaponBloomScaleY = bs.sy;
    populateGlintPool(this.weaponGlints, baked.glintPoints);
  }

  private rebuildBackSpirit(): void {
    const v = this.visuals;
    const g = this.setBackSpiritGfx;
    g.clear();
    this.setBackSpiritPivot.visible = false;

    if (v.dominantSetId === 'dragon_sovereign' && v.dominantSetCount >= 6) {
      this.setBackSpiritPivot.visible = true;
      this.setBackSpiritGlow.visible = true;
      this.setBackSpiritGlow.scale.set(1.25);
      // Spectral Roaring Kai-Tian Dragon Spirit Crest hovering behind the warlord!
      g.moveTo(-12, 18)
        .bezierCurveTo(-34, 0, -32, -28, -14, -44)
        .quadraticCurveTo(0, -52, 14, -46)
        .lineTo(26, -40)
        .lineTo(18, -32)
        .lineTo(24, -25)
        .lineTo(10, -24)
        .quadraticCurveTo(-6, -24, -6, 14)
        .closePath()
        .fill({ color: 0xffffff, alpha: 0.26 })
        .stroke({ color: 0xfff8dc, width: 2.2 });
    }
  }
}

/* ============================================================================
 * 100% Parity 2D Canvas Inner-View Portrait Renderer (`renderPaperDollPortrait`)
 * ============================================================================ */

let portraitTintScratch: HTMLCanvasElement | null = null;
let portraitTintScratchCtx: CanvasRenderingContext2D | null = null;

function drawBakedLayer2d(
  ctx: CanvasRenderingContext2D,
  layer: BakedRelicLayer,
  alpha = 1,
  additive = false,
  scaleBoost = 1,
  tintHex = 0xffffff,
): void {
  if (layer.width <= 2 && layer.height <= 2) return;
  ctx.save();
  if (additive) {
    ctx.globalCompositeOperation = 'lighter';
  }
  ctx.globalAlpha = clamp(alpha, 0, 1);
  const dw = layer.worldWidth * scaleBoost;
  const dh = layer.worldHeight * scaleBoost;
  const dx = -layer.anchorX * dw;
  const dy = -layer.anchorY * dh;

  if (additive && tintHex !== 0xffffff && typeof document !== 'undefined') {
    if (!portraitTintScratch) {
      portraitTintScratch = document.createElement('canvas');
      portraitTintScratchCtx = portraitTintScratch.getContext('2d');
    }
    if (portraitTintScratch && portraitTintScratchCtx) {
      if (
        portraitTintScratch.width < layer.width ||
        portraitTintScratch.height < layer.height
      ) {
        portraitTintScratch.width = Math.max(portraitTintScratch.width, layer.width);
        portraitTintScratch.height = Math.max(portraitTintScratch.height, layer.height);
      }
      portraitTintScratchCtx.globalCompositeOperation = 'source-over';
      portraitTintScratchCtx.clearRect(0, 0, layer.width, layer.height);
      portraitTintScratchCtx.drawImage(layer.canvas, 0, 0);
      portraitTintScratchCtx.globalCompositeOperation = 'source-in';
      portraitTintScratchCtx.fillStyle = hexToCss(tintHex);
      portraitTintScratchCtx.fillRect(0, 0, layer.width, layer.height);

      ctx.drawImage(portraitTintScratch, 0, 0, layer.width, layer.height, dx, dy, dw, dh);
      ctx.restore();
      return;
    }
  }

  ctx.drawImage(layer.canvas, dx, dy, dw, dh);
  ctx.restore();
}

function drawStarSparkle2d(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  colorCss: string,
  alpha: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.fillStyle = colorCss;
  const w = r * 0.2;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(w, -w);
  ctx.lineTo(r, 0);
  ctx.lineTo(w, w);
  ctx.lineTo(0, r);
  ctx.lineTo(-w, w);
  ctx.lineTo(-r, 0);
  ctx.lineTo(-w, -w);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRadialGlow2d(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  colorHex: number,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / Math.max(1, rx));
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, rgba(colorHex, alpha));
  g.addColorStop(0.45, rgba(colorHex, alpha * 0.42));
  g.addColorStop(1, rgba(colorHex, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

function drawRelicGlints2d(
  ctx: CanvasRenderingContext2D,
  glints: readonly GlintPoint[],
  elapsedSec: number,
  seedOffset = 0,
  overrideColorHex?: number,
): void {
  for (let i = 0; i < glints.length; i++) {
    const pt = glints[i];
    const phase = seedOffset + i * 1.73;
    const wave = 0.5 + 0.5 * Math.sin(elapsedSec * (3.1 + (i % 3) * 0.72) + phase);
    const sparkle = wave * wave;
    const alpha = clamp(0.24 + 0.66 * sparkle, 0, 0.92);
    const radius = clamp(pt.scale, 0.45, 1.35) * (2.6 + 2.4 * sparkle);
    drawStarSparkle2d(
      ctx,
      pt.x,
      pt.y,
      radius,
      hexToCss(overrideColorHex ?? pt.color),
      alpha,
    );
  }
}

function drawSoulRing2d(
  ctx: CanvasRenderingContext2D,
  elapsedSec: number,
  scaleFactor: number,
  outerCol: number,
  innerCol: number,
  coreCol: number,
): void {
  const rOuter = 44 * scaleFactor;
  const rInner = 31 * scaleFactor;

  drawRadialGlow2d(ctx, 0, 2, rOuter * 1.25, rOuter * 0.52, outerCol, 0.36);

  ctx.save();
  ctx.translate(0, 2);
  ctx.scale(1, 0.43);
  ctx.globalCompositeOperation = 'lighter';

  // Outer rotating Soul Halo ring + 8 rune diamonds
  ctx.save();
  ctx.rotate(elapsedSec * 0.68);
  ctx.strokeStyle = hexToCss(outerCol);
  ctx.lineWidth = 2.4;
  ctx.globalAlpha = 0.86;
  ctx.beginPath();
  ctx.arc(0, 0, rOuter, 0, TWO_PI);
  ctx.stroke();

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TWO_PI;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(rOuter, -3.5);
    ctx.lineTo(rOuter + 4, 0);
    ctx.lineTo(rOuter, 3.5);
    ctx.lineTo(rOuter - 4, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Counter-rotating inner inscribed octagram Soul Ring
  ctx.save();
  ctx.rotate(-elapsedSec * 1.12);
  ctx.strokeStyle = hexToCss(innerCol);
  ctx.lineWidth = 1.8;
  ctx.globalAlpha = 0.82;
  ctx.beginPath();
  ctx.arc(0, 0, rInner, 0, TWO_PI);
  ctx.stroke();

  ctx.globalAlpha = 0.46;
  ctx.lineWidth = 1.2;
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const a = pass * (Math.PI * 0.25) + i * Math.PI * 0.5;
      const sx = Math.cos(a) * (rInner - 1.5);
      const sy = Math.sin(a) * (rInner - 1.5);
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Pulsing outer core halo rim
  ctx.strokeStyle = hexToCss(coreCol);
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = 0.5 + 0.2 * Math.sin(elapsedSec * 4.5);
  ctx.beginPath();
  ctx.arc(0, 0, rOuter * 1.14, 0, TWO_PI);
  ctx.stroke();

  ctx.restore();
}

/**
 * Renders the live 4.8-Head-Tall Legend of Mir Warlord + Ten-Color Ciying Wings +
 * Diagonal Greatsword + Underfoot Ten-Color Soul Ring + Shanda Crown Title onto
 * `EquipmentModal`'s inner-view `<canvas>` with zero clipping at any aspect ratio!
 */
export function renderPaperDollPortrait(
  canvas: HTMLCanvasElement,
  loadout: EquipmentLoadout,
  elapsedSec: number,
  activeSets: readonly ActiveSetBonus[] = [],
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (canvas.clientWidth > 0 && canvas.clientHeight > 0) {
    const dpr =
      typeof window !== 'undefined' ? Math.max(2, Math.min(2.5, window.devicePixelRatio || 1)) : 2;
    const targetW = Math.max(2, Math.round(canvas.clientWidth * dpr));
    const targetH = Math.max(2, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
  }

  const w = canvas.width;
  const h = canvas.height;
  if (w <= 0 || h <= 0) return;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, w, h);

  const v = resolveDollVisuals(loadout, activeSets);
  const prismCol0 = v.anyPrismatic ? sampleTenColorPalette(elapsedSec, 0) : 0xffffff;
  const prismCol1 = v.anyPrismatic ? sampleTenColorPalette(elapsedSec, 2) : 0xffffff;
  const prismCol2 = v.anyPrismatic ? sampleTenColorPalette(elapsedSec, 5) : 0xffffff;

  // Ambient inner-view altar aura
  const backdropTint = v.anyPrismatic
    ? prismCol0
    : v.dominantSetId
      ? v.setThemeColor
      : v.weaponGlowColor;
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.52, 6, w * 0.5, h * 0.52, Math.max(w, h) * 0.58);
  bg.addColorStop(0, rgba(backdropTint, 0.22));
  bg.addColorStop(0.55, rgba(OBSIDIAN_DEEP, 0.3));
  bg.addColorStop(1, rgba(OBSIDIAN_INK, 0));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Exact world-space framing box: [-99..+99] X (198) and [-136..+24] Y (160) -> ZERO CLIPPING GUARANTEED!
  const WORLD_SPAN_X = 198;
  const WORLD_MIN_Y = -136;
  const WORLD_MAX_Y = 24;
  const WORLD_SPAN_Y = WORLD_MAX_Y - WORLD_MIN_Y;
  const scale = Math.min(w / WORLD_SPAN_X, h / WORLD_SPAN_Y);
  const originX = w * 0.5;
  const originY = h * 0.5 - (WORLD_MIN_Y + WORLD_MAX_Y) * 0.5 * scale;

  const breath = Math.sin(elapsedSec * 3.4) * 1.25;
  const flap = Math.sin(elapsedSec * 5.0) * 0.085;

  ctx.save();
  ctx.translate(originX, originY);
  ctx.scale(scale, scale);

  // --- LAYER 0: Underfoot Counter-Rotating Ten-Color Soul Ring (`十彩魂环`) ---
  if (v.soulRingVisible) {
    drawSoulRing2d(
      ctx,
      elapsedSec,
      v.soulRingScale,
      v.anyPrismatic ? prismCol0 : v.soulRingBaseColor,
      v.anyPrismatic ? prismCol1 : GOLD_BRIGHT,
      v.anyPrismatic ? prismCol2 : v.soulRingBaseColor,
    );
  }
  ctx.fillStyle = 'rgba(3, 4, 10, 0.68)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 23, 8.2, 0, 0, TWO_PI);
  ctx.fill();

  // --- LAYER 1: Ciying Razor-Crystal Blade-Wings / 8-Sword Bagua Taiji Wheel ---
  if (v.wings && v.wingsKind !== 'none') {
    const glow = v.wings.visual.glowColor;
    const glowStr = Math.max(v.wings.visual.glowIntensity, RARITY_CONFIG[v.wings.rarity].paperDollGlow);
    const bakedWing = getBakedWingRelic({
      kind: v.wingsKind,
      primaryColor: v.wings.visual.primaryColor,
      secondaryColor: v.wings.visual.secondaryColor,
      glowColor: glow,
      glowIntensity: glowStr,
      rarityRank: RARITY_RANK[v.wings.rarity],
      prismatic: v.wingsPrismatic,
    });

    const wingBreath = 0.88 + 0.12 * Math.sin(elapsedSec * 4.4);
    const wingScalePulse = 1 + 0.018 * Math.sin(elapsedSec * 3.8);
    const wingAlpha = v.wingsPrismatic
      ? 0.56 * wingBreath
      : clamp((0.26 + Math.min(1, glowStr) * 0.16) * wingBreath, 0.22, 0.46);

    if (bakedWing.isHalo && bakedWing.haloBase && bakedWing.haloBloom) {
      ctx.save();
      ctx.translate(0, -58 + breath);
      ctx.rotate(elapsedSec * 0.64);
      drawBakedLayer2d(ctx, bakedWing.haloBase, 1, false, 1);
      drawBakedLayer2d(
        ctx,
        bakedWing.haloBloom,
        wingAlpha,
        true,
        wingScalePulse,
        v.wingsPrismatic ? prismCol1 : 0xffffff,
      );
      drawRelicGlints2d(
        ctx,
        bakedWing.glintPoints.filter((pt) => pt.side === 'halo'),
        elapsedSec,
        2.1,
        v.wingsPrismatic ? prismCol0 : undefined,
      );
      ctx.restore();
    } else {
      const isCape = v.wingsKind === 'cloth' || v.wingsKind === 'royal_gold';
      const capeSway = Math.sin(elapsedSec * 4.2) * 0.03;

      ctx.save();
      ctx.translate(-8, -58 + breath);
      ctx.rotate(isCape ? capeSway : -0.06 + flap);
      drawBakedLayer2d(ctx, bakedWing.leftBase, 1, false, 1);
      drawBakedLayer2d(
        ctx,
        bakedWing.leftBloom,
        wingAlpha,
        true,
        wingScalePulse,
        v.wingsPrismatic ? prismCol1 : 0xffffff,
      );
      drawRelicGlints2d(
        ctx,
        bakedWing.glintPoints.filter((pt) => pt.side === 'left'),
        elapsedSec,
        0.4,
        v.wingsPrismatic ? prismCol1 : undefined,
      );
      ctx.restore();

      ctx.save();
      ctx.translate(8, -58 + breath);
      ctx.rotate(isCape ? -capeSway : 0.06 - flap);
      drawBakedLayer2d(ctx, bakedWing.rightBase, 1, false, 1);
      drawBakedLayer2d(
        ctx,
        bakedWing.rightBloom,
        wingAlpha,
        true,
        wingScalePulse,
        v.wingsPrismatic ? prismCol2 : 0xffffff,
      );
      drawRelicGlints2d(
        ctx,
        bakedWing.glintPoints.filter((pt) => pt.side === 'right'),
        elapsedSec,
        1.3,
        v.wingsPrismatic ? prismCol2 : undefined,
      );
      ctx.restore();
    }
  }

  // --- LAYER 2: Offhand ---
  if (v.offhand && v.offhandKind !== 'none') {
    const glow = v.offhand.visual.glowColor;
    const glowStr = Math.max(v.offhand.visual.glowIntensity, RARITY_CONFIG[v.offhand.rarity].paperDollGlow);
    const floating =
      v.offhandKind === 'spellbook' || v.offhandKind === 'sword_case' || Boolean(v.offhand.visual.floatingOffhand);
    const ox = floating ? -33 : -21;
    const oy = floating ? -58 + Math.sin(elapsedSec * 4.2) * 3.6 : -45 + breath;
    const bakedOffhand = getBakedOffhandRelic({
      kind: v.offhandKind,
      primaryColor: v.offhand.visual.primaryColor,
      secondaryColor: v.offhand.visual.secondaryColor,
      glowColor: glow,
      glowIntensity: glowStr,
      rarityRank: RARITY_RANK[v.offhand.rarity],
      prismatic: v.offhandPrismatic,
    });
    const offBreath = 0.88 + 0.12 * Math.sin(elapsedSec * 4.2 + 0.8);
    ctx.save();
    ctx.translate(ox, oy);
    if (floating) ctx.rotate(Math.sin(elapsedSec * 2.8) * 0.08);
    drawBakedLayer2d(ctx, bakedOffhand.base, 1, false, 1);
    drawBakedLayer2d(
      ctx,
      bakedOffhand.bloom,
      v.offhandPrismatic ? 0.54 * offBreath : 0.36 * offBreath,
      true,
      1,
      v.offhandPrismatic ? prismCol1 : 0xffffff,
    );
    drawRelicGlints2d(
      ctx,
      bakedOffhand.glintPoints,
      elapsedSec,
      3.2,
      v.offhandPrismatic ? prismCol1 : undefined,
    );
    ctx.restore();
  }

  // --- LAYER 3: 4.8-Head Warlord Legs & Baked Greave-Boots ---
  {
    const item = v.boots;
    const glow = item?.visual.glowColor ?? 0x38bdf8;
    const glowStr = item
      ? Math.max(item.visual.glowIntensity, RARITY_CONFIG[item.rarity].paperDollGlow)
      : 0;
    const rank = item ? RARITY_RANK[item.rarity] : 0;
    const bakedBoots = getBakedBootsRelic({
      kind: v.bootsKind,
      primaryColor: item?.visual.primaryColor ?? 0x44403c,
      secondaryColor: item?.visual.secondaryColor ?? 0x94a3b8,
      glowColor: glow,
      glowIntensity: glowStr,
      rarityRank: rank,
      prismatic: v.bootsPrismatic,
      mode: 'single_leg',
    });

    for (const lx of [-8.5, 8.5]) {
      ctx.save();
      ctx.translate(lx, -36);
      drawBakedLayer2d(ctx, bakedBoots.base, 1, false, 1);
      drawBakedLayer2d(
        ctx,
        bakedBoots.bloom,
        v.bootsPrismatic ? 0.5 : 0.35,
        true,
        1,
        v.bootsPrismatic ? prismCol2 : 0xffffff,
      );
      ctx.restore();
    }
  }

  // --- LAYER 4: Broad V-Taper Ciying Armor + Dragon-Claw Pauldrons ---
  {
    const item = v.armor;
    const glow = item?.visual.glowColor ?? 0x38bdf8;
    const glowStr = item
      ? Math.max(item.visual.glowIntensity, RARITY_CONFIG[item.rarity].paperDollGlow)
      : 0;
    const rank = item ? RARITY_RANK[item.rarity] : 0;
    const bakedArmor = getBakedArmorRelic({
      kind: v.armorKind,
      primaryColor: item?.visual.primaryColor ?? 0x475569,
      secondaryColor: item?.visual.secondaryColor ?? 0x94a3b8,
      glowColor: glow,
      glowIntensity: glowStr,
      rarityRank: rank,
      prismatic: v.armorPrismatic,
      includeArms: true,
    });
    const armorBreath = 0.86 + 0.14 * Math.sin(elapsedSec * 4.6);
    ctx.save();
    ctx.translate(0, -50 + breath);
    drawBakedLayer2d(ctx, bakedArmor.base, 1, false, 1);
    drawBakedLayer2d(
      ctx,
      bakedArmor.bloom,
      (v.armorPrismatic ? 0.58 : 0.38) * armorBreath,
      true,
      1,
      v.armorPrismatic ? prismCol0 : 0xffffff,
    );
    drawRelicGlints2d(
      ctx,
      bakedArmor.glintPoints,
      elapsedSec,
      1.7,
      v.armorPrismatic ? prismCol0 : undefined,
    );
    ctx.restore();
  }

  // --- LAYER 5: Chiseled Warlord Head & Horned Ciying Crown Helm ---
  {
    const item = v.helmet;
    const glow = item?.visual.glowColor ?? 0x38bdf8;
    const glowStr = item
      ? Math.max(item.visual.glowIntensity, RARITY_CONFIG[item.rarity].paperDollGlow)
      : 0;
    const rank = item ? RARITY_RANK[item.rarity] : 0;
    const bakedHelm = getBakedHelmetRelic({
      kind: v.helmetKind,
      primaryColor: item?.visual.primaryColor ?? 0x64748b,
      secondaryColor: item?.visual.secondaryColor ?? 0xd9a74a,
      glowColor: glow,
      glowIntensity: glowStr,
      eyeGlowColor: v.eyeGlowColor,
      rarityRank: rank,
      prismatic: v.helmetPrismatic,
      includeFace: true,
    });
    ctx.save();
    ctx.translate(0, -72 + breath * 1.06);
    drawBakedLayer2d(ctx, bakedHelm.base, 1, false, 1);
    drawBakedLayer2d(
      ctx,
      bakedHelm.bloom,
      v.helmetPrismatic ? 0.54 : 0.38,
      true,
      1,
      v.helmetPrismatic ? prismCol1 : 0xffffff,
    );
    ctx.restore();
  }

  // --- LAYER 6: Commanding Ciying Main Weapon (held diagonally inside portrait frame without clipping!) ---
  {
    const bakedWeapon = getBakedWeaponRelic(buildWeaponBakeParams(v));
    const wepX = v.weaponArchetype === 'flyingsword' ? 25 : v.weaponArchetype === 'doublesaber' ? 14 : 18.5;
    const wepY =
      v.weaponArchetype === 'flyingsword'
        ? -56 + Math.sin(elapsedSec * 4.5) * 3.2
        : -45 + breath;
    const wepRot =
      v.weaponArchetype === 'bow'
        ? -0.35
        : v.weaponArchetype === 'doublesaber'
          ? -0.88 + Math.sin(elapsedSec * 3.2) * 0.04
          : -0.92 + Math.sin(elapsedSec * 3.2) * 0.04;
    const portraitWeaponScale = 0.88;

    const wepBreath = 0.88 + 0.12 * Math.sin(elapsedSec * 4.8);
    ctx.save();
    ctx.translate(wepX, wepY);
    ctx.rotate(wepRot);
    ctx.scale(portraitWeaponScale, portraitWeaponScale);
    drawBakedLayer2d(ctx, bakedWeapon.base, 1, false, 1);
    drawBakedLayer2d(
      ctx,
      bakedWeapon.bloom,
      (v.weaponPrismatic ? 0.62 : 0.38) * wepBreath,
      true,
      1 + 0.018 * Math.sin(elapsedSec * 4.0),
      v.weaponPrismatic ? prismCol0 : 0xffffff,
    );
    drawRelicGlints2d(
      ctx,
      bakedWeapon.glintPoints,
      elapsedSec,
      0.9,
      v.weaponPrismatic ? prismCol0 : undefined,
    );
    ctx.restore();
  }

  // --- LAYER 7: Ambient Ten-Color Stardust & Overhead Shanda Crown Title Plaque ---
  if (v.ambientParticleKind !== 'none' || v.anyPrismatic) {
    for (let i = 0; i < 8; i++) {
      const cycle = (elapsedSec * (1.2 + (i % 3) * 0.35) + i * 0.95) % TWO_PI;
      const norm = cycle / TWO_PI;
      const px = Math.cos(cycle * 1.4 + i) * (24 + (i % 3) * 10);
      const py = -16 - norm * 78;
      const alpha = Math.sin(norm * Math.PI) * 0.88;
      const col = v.anyPrismatic
        ? sampleTenColorPalette(elapsedSec, i)
        : i % 2 === 0
          ? v.ambientParticleColor
          : GOLD_SPECULAR;
      drawStarSparkle2d(ctx, px, py, 4.4, hexToCss(col), alpha);
    }
  }

  // Overhead Shanda Crown Title Plaque (`y = -114`, cleanly inside `WORLD_MIN_Y = -130`!)
  {
    const plaque = getOrBakeCrownTitlePlaque(v.titleTier);
    const ty = -115 + breath * 0.4;
    if (v.titleTier >= 2 || v.anyPrismatic) {
      drawRadialGlow2d(
        ctx,
        0,
        ty,
        plaque.worldWidth * 0.56,
        14,
        v.anyPrismatic || v.titleTier === 4 ? prismCol1 : CROWN_TITLES[v.titleTier].borderCol,
        0.34,
      );
    }
    ctx.drawImage(
      plaque.canvas,
      -plaque.worldWidth * 0.5,
      ty - plaque.worldHeight * 0.5,
      plaque.worldWidth,
      plaque.worldHeight,
    );
  }

  ctx.restore();
}

// Keep unused palette constant referenced cleanly for tree-shaking safety
void GOLD_ANTIQUE;
