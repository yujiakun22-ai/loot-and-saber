import { CanvasSource, Container, Graphics, Sprite, Texture } from 'pixi.js';
import { MAX_LOOT_DROPS, RARITY_CONFIG, RARITY_RANK } from '../../config/constants';
import type { EquipSlot, LootDropEntity, RarityTier } from '../../types';
import { clamp } from '../../utils/math';
import { ObjectPool } from '../../utils/pool';
import type { GlowTextureAtlas } from '../GlowTextures';

/** Hard performance caps from Scheme M3 specification */
const MAX_ACTIVE_PILLARS = 64;
const MAX_ACTIVE_NAMEPLATES = 48;
const MAX_NAMEPLATE_TEXTURE_CACHE = 128;

/** Canonical 10-Color Ciying Neon Spectrum (`每 0.2 秒十彩流光变色`) */
export const CIYING_TEN_COLOR_SPECTRUM: readonly number[] = [
  0xff2e63, // 1. 耀阳绯红
  0xff8c00, // 2. 炽焰流橙
  0xffe600, // 3. 皇冠耀金
  0x10f59a, // 4. 绿毒翡翠
  0x00f0ff, // 5. 寒冰极青
  0x3b82f6, // 6. 苍穹宝蓝
  0xa855f7, // 7. 紫霞魔紫
  0xff2e93, // 8. 十彩霓虹品红
  0xffffff, // 9. 开天炽白
  0xffd700, // 10. 黄金耀阳
] as const;

/** Zero-allocation smooth 0.2s per-color RGB sampler across the 10-color Ciying spectrum */
export function sampleCiyingTenColor(elapsedSec: number, phaseSteps = 0): number {
  const len = CIYING_TEN_COLOR_SPECTRUM.length;
  let pos = (elapsedSec * 5.0 + phaseSteps) % len;
  if (pos < 0) pos += len;
  const idxA = Math.floor(pos);
  const idxB = (idxA + 1) % len;
  const frac = pos - idxA;
  const colA = CIYING_TEN_COLOR_SPECTRUM[idxA];
  const colB = CIYING_TEN_COLOR_SPECTRUM[idxB];

  const rA = (colA >> 16) & 0xff;
  const gA = (colA >> 8) & 0xff;
  const bA = colA & 0xff;
  const rB = (colB >> 16) & 0xff;
  const gB = (colB >> 8) & 0xff;
  const bB = colB & 0xff;

  const r = Math.round(rA + (rB - rA) * frac);
  const g = Math.round(gA + (gB - gA) * frac);
  const b = Math.round(bA + (bB - bA) * frac);
  return (r << 16) | (g << 8) | b;
}

interface CachedNameplateTexture {
  texture: Texture;
  width: number;
  height: number;
}

interface PooledLootVisualNode {
  activeId: string | null;
  container: Container;
  shadow: Graphics;
  groundHalo: Sprite;
  groundRingPivot: Container;
  groundRing: Sprite;
  groundInnerRing: Sprite;
  beamOuter: Sprite;
  beamRibbon: Sprite;
  beamSideBand: Sprite;
  beamMain: Sprite;
  beamCore: Sprite;
  shaftFlare: Sprite;
  starFlare: Sprite;
  iconContainer: Container;
  iconGfx: Graphics;
  rarity: RarityTier;
  kind: LootDropEntity['kind'];
  hasBeam: boolean;
  beamTargetHeight: number;
  beamTargetWidth: number;
  beamBaseAlpha: number;
  isPrismatic: boolean;
  isRedTier: boolean;
  isHighTier: boolean;
  phaseSeed: number;
  // Pre-computed nameplate metadata (zero per-frame string allocation!)
  eligibleForNameplate: boolean;
  nameplatePriority: number;
  nameplateCacheKey: string;
  nameplateLabel: string;
}

interface NameplateCandidate {
  drop: LootDropEntity;
  node: PooledLootVisualNode;
  priority: number;
}

let sharedMeasureCtx: CanvasRenderingContext2D | null = null;
function getMeasureContext(): CanvasRenderingContext2D {
  if (!sharedMeasureCtx) {
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = 4;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to create 2D measure context for LootPillarPool');
    }
    sharedMeasureCtx = ctx;
  }
  return sharedMeasureCtx;
}

function isDropPrismatic(drop: LootDropEntity): boolean {
  if (drop.rarity === 'darkgold' || drop.kind === 'darkgold_shard' || drop.kind === 'dragon_chest') {
    return true;
  }
  const vis = drop.item?.visual as { prismatic?: boolean } | undefined;
  return Boolean(vis?.prismatic);
}

function buildDropNameplateInfo(drop: LootDropEntity): {
  eligible: boolean;
  priority: number;
  label: string;
  cacheKey: string;
} {
  const prismatic = isDropPrismatic(drop);

  if (drop.kind === 'item' && drop.item) {
    const rank = RARITY_RANK[drop.rarity];
    // Default display threshold: `blue` (寒冰刺影) and above
    if (rank < RARITY_RANK.blue) {
      return { eligible: false, priority: 0, label: '', cacheKey: '' };
    }
    const rawName = drop.item.name;
    const vis = drop.item.visual as { ciyingTierName?: string } | undefined;
    let label = rawName;
    if (!rawName.startsWith('【')) {
      if (drop.rarity === 'darkgold' || prismatic) {
        const tag = vis?.ciyingTierName || '开天十彩';
        label = `【${tag}】${rawName}`;
      } else if (drop.rarity === 'red') {
        label = `【耀阳至尊】${rawName}`;
      } else if (drop.rarity === 'orange') {
        label = `【残月】${rawName}`;
      }
    }
    const priority = rank * 100 + (prismatic ? 50 : 0) + Math.min(35, drop.item.itemLevel * 0.4);
    return {
      eligible: true,
      priority,
      label,
      cacheKey: `item|${drop.rarity}|${prismatic ? 1 : 0}|${label}`,
    };
  }

  if (drop.kind === 'dragon_chest') {
    const label = '【天关秘宝】十彩神匣';
    return { eligible: true, priority: 560, label, cacheKey: `chest|darkgold|1|${label}` };
  }

  if (drop.kind === 'darkgold_shard') {
    const amt = drop.amount && drop.amount > 1 ? `×${drop.amount}` : '';
    const label = `【神石】十彩神石${amt}`;
    return { eligible: true, priority: 540, label, cacheKey: `shard|darkgold|1|${label}` };
  }

  if (drop.kind === 'chapter_sigil') {
    const label = '【令牌】教主令牌';
    return { eligible: true, priority: 440, label, cacheKey: `sigil|orange|0|${label}` };
  }

  if (drop.kind === 'gold') {
    const amt = drop.amount ?? 0;
    const label =
      amt >= 10_000 ? `${Math.round(amt / 1000) / 10}万元宝` : amt >= 1000 ? '大堆元宝' : '元宝';
    return {
      eligible: true,
      // Lowest priority so equipment blue..darkgold always wins when >48 drops land!
      priority: 40 + Math.min(45, amt * 0.001),
      label,
      cacheKey: `gold|white|0|${label}`,
    };
  }

  return { eligible: false, priority: 0, label: '', cacheKey: '' };
}

/* ============================================================================
 * Authentic Legend of Mir Ground Loot Silhouettes (`元宝堆` + Ciying Gear + Special Rings)
 * ============================================================================ */

function drawSyceeIngot(g: Graphics, cx: number, cy: number, scale: number, ink: number): void {
  const s = scale;
  // Classic Chinese Golden Sycee (`金元宝`): boat hull + upturned wings + convex gold belly dome
  g.poly([
    cx - 8.5 * s,
    cy - 1.5 * s,
    cx - 5.5 * s,
    cy + 3.8 * s,
    cx + 5.5 * s,
    cy + 3.8 * s,
    cx + 8.5 * s,
    cy - 1.5 * s,
    cx + 4.8 * s,
    cy + 0.4 * s,
    cx - 4.8 * s,
    cy + 0.4 * s,
  ])
    .fill({ color: 0xd97706 })
    .stroke({ color: ink, width: 1.5 });

  // Top golden boat rim crescent
  g.ellipse(cx, cy - 1.2 * s, 7.6 * s, 2.7 * s)
    .fill({ color: 0xfbbf24 })
    .stroke({ color: 0xfef08a, width: 0.9 });

  // Central gleaming gold dome (`元宝心`)
  g.ellipse(cx, cy - 2.3 * s, 3.8 * s, 2.1 * s)
    .fill({ color: 0xffe600 })
    .stroke({ color: 0xfffbeb, width: 0.9 });
}

function drawLootIcon(g: Graphics, drop: LootDropEntity): void {
  g.clear();
  const cfg = RARITY_CONFIG[drop.rarity];
  const prismatic = isDropPrismatic(drop);
  const col = prismatic ? 0xff2e93 : (drop.item?.visual.glowColor ?? cfg.colorInt);
  const pri = drop.item?.visual.primaryColor ?? cfg.colorInt;
  const ink = 0x09070c;

  switch (drop.kind) {
    case 'gold': {
      // Gleaming Pyramid Pile of Golden Sycee Ingots (`元宝堆`, matching Scheme M3 screenshot!)
      drawSyceeIngot(g, -5.2, 2.6, 0.88, ink);
      drawSyceeIngot(g, 5.2, 2.6, 0.88, ink);
      drawSyceeIngot(g, 0, -2.2, 0.98, ink);
      return;
    }
    case 'health_orb': {
      // Legend of Mir Healing Elixir (`疗伤神药/万年雪霜`)
      g.roundRect(-6.5, -4, 13, 12, 4.5).fill({ color: 0xe11d48 }).stroke({ color: ink, width: 2.0 });
      g.roundRect(-3.2, -9, 6.4, 5.2, 1.5).fill({ color: 0xfbbf24 }).stroke({ color: ink, width: 1.5 });
      g.circle(-2.2, 0.5, 2.4).fill({ color: 0xffffff, alpha: 0.88 });
      return;
    }
    case 'darkgold_shard': {
      // Ten-Color Divine Stone (`十彩神石`)
      g.poly([0, -13.5, 9, -2, 5, 11, -5, 11, -9, -2])
        .fill({ color: 0xff2e93 })
        .stroke({ color: ink, width: 2.2 });
      g.poly([0, -10, 5.2, -1.5, 0, 7.5, -5.2, -1.5]).fill({ color: 0x00f0ff });
      g.poly([0, -6.5, 2.4, -1.5, 0, 3.5, -2.4, -1.5]).fill({ color: 0xfffbeb });
      return;
    }
    case 'chapter_sigil': {
      // Overlord Token (`教主令牌`)
      g.roundRect(-8.5, -11, 17, 22, 3)
        .fill({ color: 0x3b0764 })
        .stroke({ color: 0xfbbf24, width: 2.0 });
      g.poly([0, -6.5, 5, 0, 0, 6.5, -5, 0]).fill({ color: 0xfde047 });
      return;
    }
    case 'dragon_chest': {
      // Glittering Golden Dragon Treasure Casket (`天关神秘宝匣`)
      g.roundRect(-14.5, -10.5, 29, 21, 4).fill({ color: 0x78350f }).stroke({ color: ink, width: 2.6 });
      g.roundRect(-13, -9.5, 26, 8, 3).fill({ color: 0xb45309 }).stroke({ color: 0xfde047, width: 1.6 });
      g.roundRect(-13.5, -3, 27, 4.6, 1.5).fill({ color: 0xfbbf24 });
      g.poly([-12, -9, -18, -16, -9, -11]).fill({ color: 0xfde047 }).stroke({ color: ink, width: 1.2 });
      g.poly([12, -9, 18, -16, 9, -11]).fill({ color: 0xfde047 }).stroke({ color: ink, width: 1.2 });
      g.poly([0, -5, 4.8, 0, 0, 5, -4.8, 0]).fill({ color: 0xff2e93 }).stroke({ color: 0xffffff, width: 1.4 });
      return;
    }
    case 'item': {
      const slot: EquipSlot = drop.item?.slot ?? 'weapon';
      const rimColor = prismatic ? 0xffd700 : cfg.colorInt;

      // Ground obsidian pedestal disc so equipment silhouette reads crisply against any floor
      g.ellipse(0, 4, 13.5, 6.5)
        .fill({ color: 0x07060d, alpha: 0.86 })
        .stroke({ color: rimColor, width: prismatic ? 2.0 : 1.5, alpha: 0.9 });

      switch (slot) {
        case 'weapon': {
          // Jagged Ciying Greatsword / Saber (`刺影锯齿神刃`) angled heroically
          g.poly([-9, 8, 7, -11, 12, -13, 10, -7, -5, 11])
            .fill({ color: 0x1e293b })
            .stroke({ color: ink, width: 2.0 });
          // Glowing neon/prismatic hollow core channel
          g.moveTo(-6, 6.5).lineTo(8.8, -9.8).stroke({ color: col, width: 3.4, cap: 'round' });
          if (prismatic) {
            g.moveTo(-2, 2).lineTo(8.5, -9.5).stroke({ color: 0x00f0ff, width: 2.2, cap: 'round' });
          }
          g.moveTo(-5, 5.5).lineTo(8.5, -9.5).stroke({ color: 0xffffff, width: 1.3, cap: 'round' });
          // Spiked golden dragon crossguard
          g.poly([-10.5, 3.5, -2.5, 11.5, -5.5, 12.5, -11.5, 6.5])
            .fill({ color: 0xfbbf24 })
            .stroke({ color: ink, width: 1.3 });
          break;
        }
        case 'armor': {
          // Spiky Ciying Dragon-Pauldron Heavy Plate (`十彩刺影神甲`)
          g.poly([-9, -8, -15, -13, -12, -3, -8, -2]).fill({ color: 0xfbbf24 }).stroke({ color: ink, width: 1.5 });
          g.poly([9, -8, 15, -13, 12, -3, 8, -2]).fill({ color: 0xfbbf24 }).stroke({ color: ink, width: 1.5 });
          g.poly([-9, -8, 9, -8, 7, 8, 0, 10.5, -7, 8])
            .fill({ color: 0x1e1b2e })
            .stroke({ color: rimColor, width: 1.8 });
          g.poly([0, -5.5, 4.2, 0, 0, 5.5, -4.2, 0]).fill({ color: col });
          g.circle(0, 0, 1.8).fill({ color: 0xffffff });
          break;
        }
        case 'helmet': {
          // Horned Ciying Warlord Crown Helm (`刺影尖角神盔`)
          g.poly([-6, -4, -13, -13, -4, -7]).fill({ color: 0xfbbf24 }).stroke({ color: ink, width: 1.4 });
          g.poly([6, -4, 13, -13, 4, -7]).fill({ color: 0xfbbf24 }).stroke({ color: ink, width: 1.4 });
          g.arc(0, 2, 8.2, Math.PI, 0).fill({ color: pri }).stroke({ color: rimColor, width: 1.8 });
          g.poly([0, -9.5, 3.2, -3, 0, 0, -3.2, -3]).fill({ color: col });
          break;
        }
        case 'wings': {
          // Multi-Pinion Ciying Razor-Crystal Wings (`刺影刀锋神翼`)
          g.poly([0, -1, -14, -11, -11, -2, -13, 4, -4, 5])
            .fill({ color: col })
            .stroke({ color: 0xffffff, width: 1.2 });
          g.poly([0, -1, 14, -11, 11, -2, 13, 4, 4, 5])
            .fill({ color: prismatic ? 0x00f0ff : col })
            .stroke({ color: 0xffffff, width: 1.2 });
          g.poly([0, -6, 3, 0, 0, 6, -3, 0]).fill({ color: 0xfde047 });
          break;
        }
        case 'offhand': {
          // Dragon-Thorn Crest Shield (`龙刺巨盾`)
          g.poly([0, -10.5, 9, -5.5, 7.2, 4.5, 0, 10, -7.2, 4.5, -9, -5.5])
            .fill({ color: 0x1e293b })
            .stroke({ color: 0xfbbf24, width: 2.0 });
          g.poly([0, -6, 4.5, -1, 0, 5.5, -4.5, -1]).fill({ color: col });
          break;
        }
        case 'boots': {
          // Spiked Mir War-Greaves (`刺影战靴`)
          g.roundRect(-6.5, -8, 6.8, 12, 2)
            .fill({ color: 0x1e293b })
            .stroke({ color: rimColor, width: 1.7 });
          g.roundRect(-6.5, 0.5, 13.5, 5.5, 2)
            .fill({ color: col })
            .stroke({ color: 0xfbbf24, width: 1.3 });
          break;
        }
        case 'ring': {
          // Iconic Mir Special Ring (`麻痹特戒 / 复活特戒` — gleaming ring band + oversized faceted gem!)
          g.ellipse(0, 1.5, 7.8, 5.6).stroke({ color: ink, width: 4.4 });
          g.ellipse(0, 1.5, 7.8, 5.6).stroke({ color: 0xfde047, width: 2.6 });
          g.poly([0, -9.5, 5.2, -4.5, 0, 0.5, -5.2, -4.5])
            .fill({ color: col })
            .stroke({ color: 0xffffff, width: 1.4 });
          g.circle(-1.2, -5.5, 1.4).fill({ color: 0xffffff });
          break;
        }
        case 'necklace': {
          // Sovereign Tiger-Tooth Medal Necklace (`主宰虎齿勋章链`)
          g.arc(0, -3.5, 7.2, 0.15, Math.PI - 0.15).stroke({ color: 0xfde047, width: 2.0 });
          g.poly([0, 0, 5.2, 5, 0, 10.5, -5.2, 5])
            .fill({ color: col })
            .stroke({ color: 0xffffff, width: 1.3 });
          break;
        }
      }
      return;
    }
  }
}

/* ============================================================================
 * Scheme M3 Ten-Color Loot Pillar Pool + 48-Cap Floating Nameplate Pool
 * ============================================================================ */

export class LootPillarPool {
  readonly lootLayer = new Container();

  private readonly atlas: GlowTextureAtlas;
  private readonly pillarSubLayer = new Container();
  private readonly nameplateSubLayer = new Container();

  private readonly nodePool: ObjectPool<PooledLootVisualNode>;
  private readonly activeNodesById = new Map<string, PooledLootVisualNode>();
  private readonly activeIdsScratch = new Set<string>();

  // 48-Cap Pooled Floating Ground Item Nameplate Sprites (zero per-frame PIXI.Text!)
  private readonly nameplateSprites: Sprite[] = [];
  private readonly nameplateTextureCache = new Map<string, CachedNameplateTexture>();
  private readonly candidatesScratch: NameplateCandidate[] = [];
  private readonly gridBucketCounts = new Map<number, number>();

  private activeLootBeamCount = 0;

  constructor(atlas: GlowTextureAtlas) {
    this.atlas = atlas;

    this.lootLayer.label = 'dungeon-loot';
    this.pillarSubLayer.label = 'loot-pillars';
    this.nameplateSubLayer.label = 'loot-nameplates';
    this.pillarSubLayer.sortableChildren = true;

    this.lootLayer.addChild(this.pillarSubLayer, this.nameplateSubLayer);

    // Pre-allocate pooled loot visual nodes
    this.nodePool = new ObjectPool<PooledLootVisualNode>(
      () => this.buildPooledLootNode(),
      (node) => {
        node.activeId = null;
        node.container.visible = false;
        node.hasBeam = false;
        node.isPrismatic = false;
        node.isRedTier = false;
        node.isHighTier = false;
        node.eligibleForNameplate = false;
      },
      {
        initialSize: 36,
        maxSize: MAX_LOOT_DROPS + 16,
        allowEvictOldest: false,
      },
    );

    // Pre-allocate hard-capped 48 floating nameplate sprites
    for (let i = 0; i < MAX_ACTIVE_NAMEPLATES; i++) {
      const sp = new Sprite(Texture.EMPTY);
      sp.anchor.set(0.5, 1.0);
      sp.visible = false;
      this.nameplateSubLayer.addChild(sp);
      this.nameplateSprites.push(sp);
    }
  }

  private buildPooledLootNode(): PooledLootVisualNode {
    const container = new Container();
    container.visible = false;

    const groundHalo = new Sprite(this.atlas.softGlow);
    groundHalo.anchor.set(0.5);
    groundHalo.blendMode = 'add';

    const groundRingPivot = new Container();
    groundRingPivot.scale.set(1.0, 0.48);

    const groundRing = new Sprite(this.atlas.runeRing);
    groundRing.anchor.set(0.5);
    groundRing.blendMode = 'add';

    const groundInnerRing = new Sprite(this.atlas.ringGlow);
    groundInnerRing.anchor.set(0.5);
    groundInnerRing.blendMode = 'add';
    groundRingPivot.addChild(groundRing, groundInnerRing);

    const shadow = new Graphics();
    shadow.ellipse(0, 2, 12.5, 5.4).fill({ color: 0x05060b, alpha: 0.65 });

    const beamOuter = new Sprite(this.atlas.beamGrad);
    beamOuter.anchor.set(0.5, 1.0);
    beamOuter.blendMode = 'add';

    const beamRibbon = new Sprite(this.atlas.beamRibbon);
    beamRibbon.anchor.set(0.5, 1.0);
    beamRibbon.blendMode = 'add';

    const beamSideBand = new Sprite(this.atlas.beamRibbon);
    beamSideBand.anchor.set(0.5, 1.0);
    beamSideBand.blendMode = 'add';

    const beamMain = new Sprite(this.atlas.beamGrad);
    beamMain.anchor.set(0.5, 1.0);
    beamMain.blendMode = 'add';

    const beamCore = new Sprite(this.atlas.beamGrad);
    beamCore.anchor.set(0.5, 1.0);
    beamCore.blendMode = 'add';

    const shaftFlare = new Sprite(this.atlas.ciyingSpark);
    shaftFlare.anchor.set(0.5);
    shaftFlare.blendMode = 'add';

    const starFlare = new Sprite(this.atlas.ciyingSpark);
    starFlare.anchor.set(0.5);
    starFlare.blendMode = 'add';

    const iconContainer = new Container();
    const iconGfx = new Graphics();
    iconContainer.addChild(iconGfx);

    container.addChild(
      groundHalo,
      groundRingPivot,
      shadow,
      beamOuter,
      beamRibbon,
      beamSideBand,
      beamMain,
      beamCore,
      iconContainer,
      shaftFlare,
      starFlare,
    );

    this.pillarSubLayer.addChild(container);

    return {
      activeId: null,
      container,
      shadow,
      groundHalo,
      groundRingPivot,
      groundRing,
      groundInnerRing,
      beamOuter,
      beamRibbon,
      beamSideBand,
      beamMain,
      beamCore,
      shaftFlare,
      starFlare,
      iconContainer,
      iconGfx,
      rarity: 'white',
      kind: 'gold',
      hasBeam: false,
      beamTargetHeight: 0,
      beamTargetWidth: 16,
      beamBaseAlpha: 0.85,
      isPrismatic: false,
      isRedTier: false,
      isHighTier: false,
      phaseSeed: 0,
      eligibleForNameplate: false,
      nameplatePriority: 0,
      nameplateCacheKey: '',
      nameplateLabel: '',
    };
  }

  private configureLootNode(node: PooledLootVisualNode, drop: LootDropEntity): void {
    const cfg = RARITY_CONFIG[drop.rarity];
    const rank = RARITY_RANK[drop.rarity];
    const prismatic = isDropPrismatic(drop);
    const isSpecialGolden = drop.kind === 'darkgold_shard' || drop.kind === 'dragon_chest';
    const isRedTier = !prismatic && drop.rarity === 'red';
    const isHighTier = rank >= RARITY_RANK.orange || prismatic || isSpecialGolden;

    const targetHeight =
      drop.beamHeight > 0
        ? drop.beamHeight
        : isSpecialGolden
          ? Math.max(480, RARITY_CONFIG.darkgold.beamHeight * 0.88)
          : drop.kind === 'chapter_sigil'
            ? 280
            : drop.kind === 'item'
              ? cfg.beamHeight
              : drop.kind === 'gold' && (drop.amount ?? 0) >= 500
                ? 56
                : 0;

    const targetWidth =
      prismatic || isSpecialGolden
        ? Math.max(54, RARITY_CONFIG.darkgold.beamWidth)
        : isRedTier
          ? Math.max(44, RARITY_CONFIG.red.beamWidth)
          : drop.kind === 'gold'
            ? 14
            : Math.max(16, cfg.beamWidth);

    const hasBeam = targetHeight > 0;

    node.activeId = drop.id;
    node.rarity = drop.rarity;
    node.kind = drop.kind;
    node.hasBeam = hasBeam;
    node.beamTargetHeight = targetHeight;
    node.beamTargetWidth = targetWidth;
    node.beamBaseAlpha =
      drop.kind === 'gold' ? 0.36 : cfg.beamAlpha > 0 ? cfg.beamAlpha : 0.88;
    node.isPrismatic = prismatic;
    node.isRedTier = isRedTier;
    node.isHighTier = isHighTier;
    node.phaseSeed = (drop.x * 0.037 + drop.y * 0.053) % 10;

    // Ground halo
    node.groundHalo.tint =
      drop.kind === 'health_orb'
        ? 0xf43f5e
        : drop.kind === 'gold' || prismatic
          ? 0xffd700
          : cfg.colorInt;
    node.groundHalo.scale.set(
      prismatic ? 0.96 : isRedTier ? 0.82 : hasBeam ? 0.58 : 0.32,
      prismatic ? 0.45 : isRedTier ? 0.38 : hasBeam ? 0.26 : 0.16,
    );
    node.groundHalo.visible = hasBeam || drop.kind === 'health_orb' || drop.kind === 'gold';

    // Ground rune circle
    node.groundRingPivot.visible = hasBeam && (rank >= RARITY_RANK.blue || isHighTier);
    node.groundRing.texture = isHighTier ? this.atlas.runeRing : this.atlas.ringGlow;
    node.groundRing.tint = prismatic ? 0xffd700 : isRedTier ? 0xff2e63 : cfg.colorInt;
    node.groundInnerRing.visible = prismatic || isRedTier;
    node.groundInnerRing.tint = prismatic ? 0x00f0ff : 0xffd700;

    // Multi-layered beam shafts
    node.beamOuter.visible = hasBeam && isHighTier;
    node.beamOuter.tint = prismatic
      ? 0xff2e93
      : isRedTier
        ? 0xbe123c
        : drop.rarity === 'orange'
          ? 0xea580c
          : cfg.colorInt;

    node.beamRibbon.visible = hasBeam && (prismatic || isRedTier);
    node.beamRibbon.tint = prismatic ? 0x00f0ff : 0xffd700;

    node.beamSideBand.visible = hasBeam && prismatic;
    node.beamSideBand.tint = 0x10f59a;

    node.beamMain.visible = hasBeam;
    node.beamMain.tint =
      drop.kind === 'gold' ? 0xfbbf24 : prismatic ? 0xffd700 : cfg.colorInt;

    node.beamCore.visible = hasBeam && (rank >= RARITY_RANK.purple || isHighTier);
    node.beamCore.tint = prismatic ? 0xfffef2 : isRedTier ? 0xffe4e6 : 0xffffff;

    node.shaftFlare.visible = hasBeam && (prismatic || isRedTier);
    node.shaftFlare.tint = prismatic ? 0xffffff : 0xffe066;

    node.starFlare.visible =
      (hasBeam && isHighTier) || drop.kind === 'gold';
    node.starFlare.texture =
      prismatic || isRedTier ? this.atlas.ciyingSpark : this.atlas.star;
    node.starFlare.tint =
      drop.kind === 'gold'
        ? 0xfff3b0
        : prismatic
          ? 0xffffff
          : isRedTier
            ? 0xffe066
            : 0xfde68a;

    drawLootIcon(node.iconGfx, drop);

    const np = buildDropNameplateInfo(drop);
    node.eligibleForNameplate = np.eligible;
    node.nameplatePriority = np.priority;
    node.nameplateLabel = np.label;
    node.nameplateCacheKey = np.cacheKey;

    node.container.visible = true;
  }

  /** Synchronizes ground drops, 0.2s Ten-Color sky-piercing loot pillars, and 48-cap de-overlapped nameplates */
  syncLootDrops(drops: readonly LootDropEntity[], elapsedSec: number): void {
    this.activeIdsScratch.clear();
    this.candidatesScratch.length = 0;
    let beamCount = 0;

    for (let i = 0; i < drops.length; i++) {
      const drop = drops[i];
      if (drop.collected) continue;
      this.activeIdsScratch.add(drop.id);

      let node = this.activeNodesById.get(drop.id);
      if (!node) {
        const acquired = this.nodePool.acquire();
        if (!acquired) continue;
        this.configureLootNode(acquired, drop);
        this.activeNodesById.set(drop.id, acquired);
        node = acquired;
      }

      node.container.position.set(drop.x, drop.y);
      node.container.zIndex = drop.y;

      const z = Math.max(0, drop.z);
      const hover = drop.landed ? Math.sin(elapsedSec * 4.5 + drop.x * 0.05) * 3.0 : 0;
      node.iconContainer.y = -z - 8 - hover;

      const shadowScale = clamp(1 - z / 150, 0.35, 1);
      node.shadow.scale.set(shadowScale);
      node.shadow.alpha = 0.62 * shadowScale;

      // Enforce hard cap of 64 simultaneous vertical light beams
      const allowBeamNow =
        node.hasBeam && (beamCount < MAX_ACTIVE_PILLARS || node.isHighTier);

      if (allowBeamNow) {
        beamCount++;
        const growProgress = drop.landed ? 1 : clamp(drop.age * 3.6, 0.28, 0.9);
        const pulse = 0.92 + 0.08 * Math.sin(elapsedSec * 5.6 + node.phaseSeed);
        const shimmer = 0.88 + 0.12 * Math.sin(elapsedSec * 10.5 + node.phaseSeed * 1.7);
        const height = node.beamTargetHeight * growProgress * (0.97 + 0.03 * pulse);
        const width = node.beamTargetWidth * (0.95 + 0.07 * pulse);

        node.beamMain.visible = true;
        node.beamMain.width = width;
        node.beamMain.height = height;
        node.beamMain.alpha = node.beamBaseAlpha * (0.88 + 0.12 * pulse);

        if (node.isPrismatic) {
          // 0.2s Ten-Color Ciying Multi-Band Sky-Piercing Pillar (`十彩霓虹双芯巨型通天光柱`)!
          const colA = sampleCiyingTenColor(elapsedSec, node.phaseSeed);
          const colB = sampleCiyingTenColor(elapsedSec, node.phaseSeed + 3.3);
          const colC = sampleCiyingTenColor(elapsedSec, node.phaseSeed + 6.6);

          node.beamOuter.visible = true;
          node.beamOuter.tint = colA;
          node.beamOuter.width = width * 2.05;
          node.beamOuter.height = height * 1.08;
          node.beamOuter.alpha = 0.72 * pulse;

          node.beamRibbon.visible = true;
          node.beamRibbon.tint = colB;
          node.beamRibbon.width = width * 1.52;
          node.beamRibbon.height = height * 1.03;
          node.beamRibbon.alpha = 0.86 * shimmer;

          node.beamSideBand.visible = true;
          node.beamSideBand.tint = colC;
          node.beamSideBand.width = width * 1.12;
          node.beamSideBand.height = height * 0.99;
          node.beamSideBand.alpha = 0.74 * pulse;

          // Keep central pillar warm gold-prismatic around a blazing white-gold laser core!
          node.beamMain.tint = 0xffd700;
          node.beamCore.visible = true;
          node.beamCore.width = width * 0.38;
          node.beamCore.height = height * 0.97;
          node.beamCore.alpha = 1.0;

          // Rising prismatic diamond flare traveling up the pillar shaft
          const travel = ((elapsedSec * 0.85 + node.phaseSeed * 0.1) % 1.0);
          node.shaftFlare.visible = true;
          node.shaftFlare.tint = colB;
          node.shaftFlare.y = -18 - travel * (height * 0.82);
          node.shaftFlare.rotation = elapsedSec * 4.2;
          node.shaftFlare.scale.set(0.42 * (1 - travel * 0.55));
          node.shaftFlare.alpha = Math.sin(travel * Math.PI) * 0.92;

          node.groundHalo.tint = colA;
          node.groundRingPivot.visible = true;
          node.groundRing.tint = colB;
          node.groundRing.scale.set(0.74 * pulse);
          node.groundRing.rotation = elapsedSec * 0.95;
          node.groundRing.alpha = 0.92;

          node.groundInnerRing.visible = true;
          node.groundInnerRing.tint = colC;
          node.groundInnerRing.scale.set(0.56 * shimmer);
          node.groundInnerRing.rotation = -elapsedSec * 1.4;
          node.groundInnerRing.alpha = 0.86;
        } else if (node.isRedTier) {
          // T6 `耀阳至尊`: Electric Crimson-Gold Pulsing Pillar!
          const elec = 0.5 + 0.5 * Math.sin(elapsedSec * 18 + node.phaseSeed);
          node.beamOuter.visible = true;
          node.beamOuter.width = width * 1.72;
          node.beamOuter.height = height * 1.05;
          node.beamOuter.alpha = 0.64 * pulse;

          node.beamRibbon.visible = true;
          node.beamRibbon.tint = elec > 0.5 ? 0xffd700 : 0xff2e63;
          node.beamRibbon.width = width * 1.32;
          node.beamRibbon.height = height * 0.98;
          node.beamRibbon.alpha = 0.52 + 0.34 * elec;

          node.beamCore.visible = true;
          node.beamCore.width = width * 0.34;
          node.beamCore.height = height * 0.96;
          node.beamCore.alpha = 0.96;

          const travel = ((elapsedSec * 1.05 + node.phaseSeed * 0.13) % 1.0);
          node.shaftFlare.visible = true;
          node.shaftFlare.y = -16 - travel * (height * 0.78);
          node.shaftFlare.rotation = -elapsedSec * 5.0;
          node.shaftFlare.scale.set(0.34 * (1 - travel * 0.5));
          node.shaftFlare.alpha = Math.sin(travel * Math.PI) * 0.85;

          node.groundRingPivot.visible = true;
          node.groundRing.scale.set(0.6 * pulse);
          node.groundRing.rotation = elapsedSec * 0.72;
          node.groundRing.alpha = 0.82 * pulse;
          node.groundInnerRing.visible = true;
          node.groundInnerRing.scale.set(0.42 * shimmer);
          node.groundInnerRing.alpha = 0.72;
        } else {
          node.beamRibbon.visible = false;
          node.beamSideBand.visible = false;
          node.shaftFlare.visible = false;

          if (node.beamCore.visible) {
            node.beamCore.width = width * 0.32;
            node.beamCore.height = height * 0.95;
            node.beamCore.alpha = Math.min(1, node.beamBaseAlpha * (0.9 + 0.1 * shimmer));
          }
          if (node.beamOuter.visible) {
            node.beamOuter.width = width * 1.55;
            node.beamOuter.height = height * 1.05;
            node.beamOuter.alpha = 0.48 * pulse;
          }
          if (node.groundRingPivot.visible) {
            node.groundRing.scale.set((node.isHighTier ? 0.52 : 0.38) * pulse);
            node.groundRing.rotation = elapsedSec * 0.48;
            node.groundRing.alpha = (node.isHighTier ? 0.72 : 0.5) * pulse;
          }
        }

        if (node.starFlare.visible) {
          node.starFlare.y = node.iconContainer.y;
          node.starFlare.rotation = elapsedSec * (node.isPrismatic ? 3.2 : 1.9);
          node.starFlare.scale.set(
            (node.isPrismatic ? 0.54 : drop.kind === 'gold' ? 0.24 : 0.36) + 0.12 * shimmer,
          );
          node.starFlare.alpha = 0.84 + 0.16 * shimmer;
        }
      } else {
        node.beamMain.visible = false;
        node.beamCore.visible = false;
        node.beamOuter.visible = false;
        node.beamRibbon.visible = false;
        node.beamSideBand.visible = false;
        node.shaftFlare.visible = false;

        if (node.starFlare.visible && drop.kind === 'gold') {
          const glint = 0.5 + 0.5 * Math.sin(elapsedSec * 7.5 + node.phaseSeed);
          node.starFlare.y = node.iconContainer.y - 3;
          node.starFlare.rotation = elapsedSec * 1.6;
          node.starFlare.scale.set(0.18 + 0.1 * glint);
          node.starFlare.alpha = 0.55 + 0.4 * glint;
        }
      }

      if (node.groundHalo.visible) {
        const haloPulse = 0.9 + 0.12 * Math.sin(elapsedSec * 4.4 + drop.y * 0.05);
        node.groundHalo.alpha = (node.isHighTier ? 0.76 : 0.46) * haloPulse;
      }

      // Queue landed eligible items into nameplate candidates
      if (drop.landed && node.eligibleForNameplate) {
        this.candidatesScratch.push({
          drop,
          node,
          priority: node.nameplatePriority,
        });
      }
    }

    this.activeLootBeamCount = beamCount;

    // Recycle collected/despawned loot visual nodes back to ObjectPool
    for (const [id, node] of this.activeNodesById) {
      if (!this.activeIdsScratch.has(id)) {
        this.activeNodesById.delete(id);
        this.nodePool.release(node);
      }
    }

    // Update 48-Cap Pooled Floating Ground Item Nameplates with 2D Grid De-Overlap!
    this.syncFloatingNameplates(elapsedSec);
  }

  private syncFloatingNameplates(elapsedSec: number): void {
    const candidates = this.candidatesScratch;
    if (candidates.length > 1) {
      // Highest priority (`darkgold > red > orange > purple > blue > gold`) placed first!
      candidates.sort((a, b) => b.priority - a.priority);
    }

    const activeCount = Math.min(MAX_ACTIVE_NAMEPLATES, candidates.length);
    this.gridBucketCounts.clear();

    const BUCKET_W = 94;
    const BUCKET_H = 36;
    const SLOT_STEP_Y = 18;

    for (let i = 0; i < activeCount; i++) {
      const { drop, node } = candidates[i];
      const sp = this.nameplateSprites[i];

      const texEntry = this.getOrBakeNameplateTexture(
        node.nameplateCacheKey,
        node.nameplateLabel,
        node.rarity,
        node.isPrismatic,
        node.kind,
      );

      if (sp.texture !== texEntry.texture) {
        sp.texture = texEntry.texture;
        sp.width = texEntry.width;
        sp.height = texEntry.height;
      }

      // Lightweight integer-keyed 2D spatial grid vertical de-overlap (zero string alloc!)
      const bx = Math.round(drop.x / BUCKET_W) + 2048;
      const by = Math.round(drop.y / BUCKET_H) + 2048;
      const bucketKey = (bx << 16) | (by & 0xffff);
      const slotOffset = this.gridBucketCounts.get(bucketKey) ?? 0;
      this.gridBucketCounts.set(bucketKey, slotOffset + 1);

      const stackRow = slotOffset % 7;
      const xStagger = slotOffset >= 7 ? ((slotOffset % 2 === 0 ? 1 : -1) * 32) : 0;
      const subtleBob =
        node.isPrismatic ? Math.sin(elapsedSec * 5.2 + node.phaseSeed) * 1.4 : 0;

      sp.position.set(
        Math.round(drop.x + xStagger),
        Math.round(drop.y - 26 - stackRow * SLOT_STEP_Y - subtleBob),
      );
      sp.alpha = 0.97;
      sp.visible = true;
    }

    for (let i = activeCount; i < MAX_ACTIVE_NAMEPLATES; i++) {
      this.nameplateSprites[i].visible = false;
    }
  }

  private getOrBakeNameplateTexture(
    cacheKey: string,
    labelText: string,
    rarity: RarityTier,
    isPrismatic: boolean,
    kind: LootDropEntity['kind'],
  ): CachedNameplateTexture {
    const existing = this.nameplateTextureCache.get(cacheKey);
    if (existing) {
      // O(1) LRU promotion
      this.nameplateTextureCache.delete(cacheKey);
      this.nameplateTextureCache.set(cacheKey, existing);
      return existing;
    }

    const baked = this.bakeNameplateTexture(labelText, rarity, isPrismatic, kind);
    this.nameplateTextureCache.set(cacheKey, baked);

    while (this.nameplateTextureCache.size > MAX_NAMEPLATE_TEXTURE_CACHE) {
      const oldestKey = this.nameplateTextureCache.keys().next().value;
      if (oldestKey === undefined) break;
      const evicted = this.nameplateTextureCache.get(oldestKey);
      this.nameplateTextureCache.delete(oldestKey);
      if (evicted && !evicted.texture.destroyed) {
        evicted.texture.destroy(true);
      }
    }

    return baked;
  }

  private bakeNameplateTexture(
    labelText: string,
    rarity: RarityTier,
    isPrismatic: boolean,
    kind: LootDropEntity['kind'],
  ): CachedNameplateTexture {
    const dpr = 2;
    const isEpic = isPrismatic || rarity === 'darkgold' || rarity === 'red';
    const font = isEpic
      ? '900 12.5px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif'
      : '800 11.5px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';

    const mCtx = getMeasureContext();
    mCtx.font = font;
    const textW = mCtx.measureText(labelText).width;

    const padX = isEpic ? 9 : 7;
    const logicalW = Math.max(36, Math.ceil(textW + padX * 2));
    const logicalH = isEpic ? 22 : 19;

    const canvas = document.createElement('canvas');
    canvas.width = logicalW * dpr;
    canvas.height = logicalH * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to create 2D context for loot nameplate');
    }

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, logicalW, logicalH);

    // 1. Dark semi-transparent obsidian plaque (`rgba(8, 6, 12, 0.84)`)
    ctx.fillStyle = isPrismatic ? 'rgba(10, 6, 16, 0.88)' : 'rgba(8, 6, 12, 0.84)';
    ctx.beginPath();
    ctx.roundRect(0.75, 0.75, logicalW - 1.5, logicalH - 1.5, 3.5);
    ctx.fill();

    // Subtle top highlight band
    if (isEpic) {
      const sheen = ctx.createLinearGradient(0, 1, 0, logicalH * 0.55);
      sheen.addColorStop(0, isPrismatic ? 'rgba(255, 224, 102, 0.16)' : 'rgba(255, 46, 99, 0.16)');
      sheen.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(1.5, 1.5, logicalW - 3, logicalH * 0.5);
    }

    // 2. Crisp 1px tier-colored border (multi-hue prismatic gold-magenta-cyan-emerald for `darkgold`!)
    let textColor = '#F8FAFC';
    if (isPrismatic || rarity === 'darkgold') {
      const borderGrad = ctx.createLinearGradient(0, 0, logicalW, logicalH);
      borderGrad.addColorStop(0.0, '#FFE066');
      borderGrad.addColorStop(0.28, '#FF2E93');
      borderGrad.addColorStop(0.55, '#00F0FF');
      borderGrad.addColorStop(0.8, '#10F59A');
      borderGrad.addColorStop(1.0, '#FFE066');
      ctx.strokeStyle = borderGrad;
      ctx.lineWidth = 1.4;
      textColor = '#FFE875';
    } else if (rarity === 'red') {
      const redGrad = ctx.createLinearGradient(0, 0, logicalW, 0);
      redGrad.addColorStop(0, '#FF2E63');
      redGrad.addColorStop(0.5, '#FFD700');
      redGrad.addColorStop(1, '#FF2E63');
      ctx.strokeStyle = redGrad;
      ctx.lineWidth = 1.25;
      textColor = '#FF6B8B';
    } else if (kind === 'gold') {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
      ctx.lineWidth = 1.0;
      textColor = '#FDE047';
    } else if (rarity === 'orange' || kind === 'chapter_sigil') {
      ctx.strokeStyle = '#FB923C';
      ctx.lineWidth = 1.15;
      textColor = '#FDBA74';
    } else if (rarity === 'purple') {
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 1.1;
      textColor = '#E9D5FF';
    } else if (rarity === 'blue') {
      ctx.strokeStyle = '#00E5FF';
      ctx.lineWidth = 1.05;
      textColor = '#67E8F9';
    } else {
      ctx.strokeStyle = RARITY_CONFIG[rarity].colorHex;
      ctx.lineWidth = 1.0;
      textColor = RARITY_CONFIG[rarity].colorHex;
    }

    ctx.beginPath();
    ctx.roundRect(0.75, 0.75, logicalW - 1.5, logicalH - 1.5, 3.5);
    ctx.stroke();

    // 3. Bold crisp dark-outlined Chinese item name
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const midX = logicalW * 0.5;
    const midY = logicalH * 0.5 + 0.5;

    ctx.strokeStyle = '#040308';
    ctx.lineWidth = 2.8;
    ctx.strokeText(labelText, midX, midY);

    if (isPrismatic || rarity === 'darkgold') {
      const txtGrad = ctx.createLinearGradient(midX - textW * 0.5, 0, midX + textW * 0.5, 0);
      txtGrad.addColorStop(0.0, '#FFE066');
      txtGrad.addColorStop(0.35, '#FFF7CC');
      txtGrad.addColorStop(0.7, '#FF7AD9');
      txtGrad.addColorStop(1.0, '#7DF9FF');
      ctx.fillStyle = txtGrad;
    } else {
      ctx.fillStyle = textColor;
    }
    ctx.fillText(labelText, midX, midY);

    const source = new CanvasSource({
      resource: canvas,
      scaleMode: 'linear',
      resolution: dpr,
    });
    return {
      texture: new Texture({ source }),
      width: logicalW,
      height: logicalH,
    };
  }

  getActiveLootBeamCount(): number {
    return this.activeLootBeamCount;
  }

  clear(): void {
    this.activeNodesById.clear();
    this.nodePool.releaseAll();
    for (let i = 0; i < this.nameplateSprites.length; i++) {
      this.nameplateSprites[i].visible = false;
    }
    this.activeLootBeamCount = 0;
  }

  destroy(): void {
    this.clear();
    for (const entry of this.nameplateTextureCache.values()) {
      if (!entry.texture.destroyed) {
        entry.texture.destroy(true);
      }
    }
    this.nameplateTextureCache.clear();
    this.lootLayer.destroy({ children: true });
  }
}
