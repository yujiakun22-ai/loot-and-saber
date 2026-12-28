import { Container, Graphics, Sprite } from 'pixi.js';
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
import type { GlowTextureAtlas } from './GlowTextures';

/* ============================================================================
 * Dark Gilded Forge Palette Constants (Proposal 1: 暗黑铸金 · 史诗浮雕风)
 * ============================================================================ */

const INK_DARK = 0x0b0811;
const INK_WARM = 0x1b0d09;
const GOLD_BRIGHT = 0xfef08a;
const GOLD_RICH = 0xf59e0b;
const GOLD_DEEP = 0x92400e;
const BONE_IVORY = 0xf5deb3;
const MAGMA_CORE = 0xfff8dc;
const MAGMA_ORANGE = 0xff6b1a;

/* ============================================================================
 * Shared Style Resolution (used identically by PixiJS PaperDoll & 2D Portrait)
 * ============================================================================ */

type WingsKind = 'none' | 'cloth' | 'royal_gold' | 'dragon' | 'cyber' | 'lotus' | 'thunder' | 'abyss' | 'angel';
type OffhandKind = 'none' | 'round_shield' | 'dragon_tower' | 'holo_shield' | 'spellbook' | 'sword_case' | 'dagger';
type BootsKind = 'base' | 'leather' | 'iron' | 'dragon' | 'cyber' | 'cloud' | 'ghost_fire' | 'gold';
type ArmorKind = 'base' | 'cloth' | 'plate' | 'dragon' | 'cyber' | 'lotus' | 'thunder' | 'abyss' | 'gold';
type HelmetKind = 'none' | 'leather' | 'iron' | 'dragon' | 'cyber' | 'lotus' | 'reaper' | 'thunder' | 'gold_crown';

interface ResolvedDollVisuals {
  weapon: ItemInstance | null;
  weaponArchetype: WeaponArchetype;
  isPlasmaBlade: boolean;
  isDragonGreatsword: boolean;
  isScytheWeapon: boolean;
  isGreedSaber: boolean;
  isAsgardHammer: boolean;
  isCelestialBlade: boolean;
  weaponGlow: number;
  weaponGlowColor: number;
  weaponPrimary: number;
  weaponSecondary: number;
  weaponLengthScale: number;

  wings: ItemInstance | null;
  wingsKind: WingsKind;

  offhand: ItemInstance | null;
  offhandKind: OffhandKind;

  boots: ItemInstance | null;
  bootsKind: BootsKind;
  footprintKind: FootprintEffectKind;

  armor: ItemInstance | null;
  armorKind: ArmorKind;
  hasArmorPulse: boolean;

  helmet: ItemInstance | null;
  helmetKind: HelmetKind;
  eyeGlowColor: number | null;

  ringAuraColor: number | null;
  necklaceOrbitColor: number | null;
  necklaceOrbitCount: number;

  dominantSetId: DarkGoldSetId | null;
  dominantSetCount: number;
  setThemeColor: number;
  setAccentColor: number;
  ambientParticleKind: ParticleEffectKind;
  ambientParticleColor: number;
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

function resolveWingsKind(item: ItemInstance | null): WingsKind {
  if (!item) return 'none';
  const tags = tagString(item);
  if (hasAny(tags, ['dragon_sovereign', 'dragon', 'flame', 'lava', 'demon', '龙', '炎'])) return 'dragon';
  if (hasAny(tags, ['astral_saber', 'cyber', 'holo', 'astral', 'mecha', 'photon', '星穹', '赛博', '全息'])) return 'cyber';
  if (hasAny(tags, ['celestial_lotus', 'lotus', 'jade', 'bagua', 'halo', 'sword_ring', '青莲', '剑轮', '八卦'])) return 'lotus';
  if (hasAny(tags, ['asgard_thunder', 'thunder', 'storm', 'lightning', '雷'])) return 'thunder';
  if (hasAny(tags, ['greed_dragon', 'gold', 'gem', 'royal', 'king', '财宝', '宝石', '王'])) return 'royal_gold';
  if (hasAny(tags, ['abyss_reaper', 'abyss', 'shadow', 'reaper', 'void', '幽影', '死神', '暗影'])) return 'abyss';
  if (RARITY_RANK[item.rarity] >= RARITY_RANK.orange || item.visual.animatedWings) return 'angel';
  return 'cloth';
}

function resolveOffhandKind(item: ItemInstance | null): OffhandKind {
  if (!item) return 'none';
  const tags = tagString(item);
  if (hasAny(tags, ['sword_case', 'swordcase', 'case', 'scabbard', 'sheath', 'celestial_lotus', 'lotus', '剑匣', '九霄'])) return 'sword_case';
  if (hasAny(tags, ['book', 'grimoire', 'tome', 'codex', 'spell', '魔典', '魔法书', '法典', '魔导书'])) return 'spellbook';
  if (hasAny(tags, ['holo', 'cyber', 'astral', 'energy', 'pulse', '全息', '折光', '能量盾'])) return 'holo_shield';
  if (hasAny(tags, ['dragon', 'tower', 'bone', 'lava', 'flame', '龙骨', '塔盾'])) return 'dragon_tower';
  if (hasAny(tags, ['dagger', 'blade', 'knife', 'short', '短刃', '匕'])) return 'dagger';
  if (item.visual.floatingOffhand) return 'spellbook';
  return 'round_shield';
}

function resolveBootsKind(item: ItemInstance | null): BootsKind {
  if (!item) return 'base';
  const tags = tagString(item);
  if (hasAny(tags, ['dragon', 'lava', 'flame', 'magma', '熔岩', '炎'])) return 'dragon';
  if (hasAny(tags, ['cyber', 'astral', 'hover', 'thruster', 'plasma', '推进', '反重力'])) return 'cyber';
  if (hasAny(tags, ['lotus', 'cloud', 'celestial', 'jade', '踏云', '流光'])) return 'cloud';
  if (hasAny(tags, ['abyss', 'reaper', 'ghost', 'shadow', '鬼火', '幽影', '幽冥'])) return 'ghost_fire';
  if (hasAny(tags, ['gold', 'greed', 'royal', '黄金'])) return 'gold';
  if (hasAny(tags, ['iron', 'steel', 'plate', 'knight', '钢', '铁']) || RARITY_RANK[item.rarity] >= RARITY_RANK.blue) {
    return 'iron';
  }
  return 'leather';
}

function resolveArmorKind(item: ItemInstance | null): ArmorKind {
  if (!item) return 'base';
  const tags = tagString(item);
  if (hasAny(tags, ['dragon_sovereign', 'dragon', 'scale', 'lava', '龙鳞', '炎皇'])) return 'dragon';
  if (hasAny(tags, ['astral_saber', 'cyber', 'mech', 'pulse', 'astral', '零式', '机甲', '脉冲'])) return 'cyber';
  if (hasAny(tags, ['celestial_lotus', 'lotus', 'robe', 'taiji', 'jade', '仙甲', '仙袍', '流云', '太极'])) return 'lotus';
  if (hasAny(tags, ['asgard_thunder', 'thunder', 'storm', '雷霆'])) return 'thunder';
  if (hasAny(tags, ['abyss_reaper', 'abyss', 'reaper', 'shadow', '暗影', '幽影'])) return 'abyss';
  if (hasAny(tags, ['greed_dragon', 'gold', 'royal', '黄金'])) return 'gold';
  if (hasAny(tags, ['plate', 'iron', 'steel', 'mail', 'knight', '板甲', '锁甲', '铁']) || RARITY_RANK[item.rarity] >= RARITY_RANK.blue) {
    return 'plate';
  }
  return 'cloth';
}

function resolveHelmetKind(item: ItemInstance | null): HelmetKind {
  if (!item) return 'none';
  const tags = tagString(item);
  if (hasAny(tags, ['dragon_sovereign', 'dragon', 'horn', '龙角', '炎皇'])) return 'dragon';
  if (hasAny(tags, ['astral_saber', 'cyber', 'visor', 'astral', 'goggle', '赛博', '目镜', '光脉'])) return 'cyber';
  if (hasAny(tags, ['celestial_lotus', 'lotus', 'jade', '玉莲', '仙冠', '星冠', '仙玉'])) return 'lotus';
  if (hasAny(tags, ['abyss_reaper', 'abyss', 'reaper', 'hood', 'skull', '死神', '兜帽', '骷髅'])) return 'reaper';
  if (hasAny(tags, ['asgard_thunder', 'thunder', 'storm', '雷角', '雷神'])) return 'thunder';
  if (hasAny(tags, ['greed_dragon', 'gold', 'crown', 'king', '黄金', '王冠', '龙王冠'])) return 'gold_crown';
  if (hasAny(tags, ['iron', 'steel', 'plate', 'knight', 'helm', '铁盔', '钢盔', '铁卫']) || RARITY_RANK[item.rarity] >= RARITY_RANK.blue) {
    return 'iron';
  }
  return 'leather';
}

function inferFootprintKind(boots: ItemInstance | null, bootsKind: BootsKind): FootprintEffectKind {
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
  const weapon = loadout.weapon;
  const offhand = loadout.offhand;
  const helmet = loadout.helmet;
  const armor = loadout.armor;
  const boots = loadout.boots;
  const wings = loadout.wings;
  const ring = loadout.ring;
  const necklace = loadout.necklace;

  const weaponArchetype: WeaponArchetype = weapon?.weaponArchetype ?? 'saber';
  const weaponTags = tagString(weapon);
  const rarityGlow = weapon ? RARITY_CONFIG[weapon.rarity].paperDollGlow : 0;
  const weaponGlow = weapon ? Math.max(weapon.visual.glowIntensity, rarityGlow * 0.85) : 0;
  const weaponRank = weapon ? RARITY_RANK[weapon.rarity] : 0;
  const isPlasmaBlade =
    weapon !== null &&
    (weaponArchetype === 'doublesaber' ||
      hasAny(weaponTags, ['plasma', 'laser', 'light', 'saber', 'cyber', 'astral', 'star', 'photon', '光剑', '激光', '星穹', '点金']) ||
      (weaponArchetype === 'saber' && (weaponRank >= RARITY_RANK.orange || weaponGlow >= 0.6)));
  const isScytheWeapon =
    weapon !== null && hasAny(weaponTags, ['scythe', 'abyss_reaper', '镰刀', '死神镰']);
  const isDragonGreatsword =
    weapon !== null &&
    weaponArchetype === 'greatsword' &&
    !isScytheWeapon &&
    hasAny(weaponTags, ['dragon_sovereign', 'dragon', 'lava', 'flame', '真龙', '炎龙', '熔岩']);
  const isGreedSaber =
    weapon !== null && hasAny(weaponTags, ['greed_dragon', 'saber_gold_greed', '点金']);
  const isAsgardHammer =
    weapon !== null &&
    weaponArchetype === 'hammer' &&
    hasAny(weaponTags, ['asgard_thunder', 'thunder', 'storm', '雷神', '雷霆']);
  const isCelestialBlade =
    weapon !== null &&
    weaponArchetype === 'flyingsword' &&
    hasAny(weaponTags, ['celestial_lotus', 'lotus', '青莲', '诛仙', '青云']);

  const weaponPrimary = weapon?.visual.primaryColor ?? 0xcbd5e1;
  const weaponSecondary = weapon?.visual.secondaryColor ?? 0x64748b;
  const weaponGlowColor =
    weapon?.visual.glowColor ?? (weapon ? RARITY_CONFIG[weapon.rarity].colorInt : 0x38bdf8);
  const weaponLengthScale = clamp(weapon?.visual.bladeLength ?? 1.0, 0.85, 1.65);

  const wingsKind = resolveWingsKind(wings);
  const offhandKind = resolveOffhandKind(offhand);
  const bootsKind = resolveBootsKind(boots);
  const footprintKind = inferFootprintKind(boots, bootsKind);
  const armorKind = resolveArmorKind(armor);
  const helmetKind = resolveHelmetKind(helmet);

  const hasArmorPulse =
    armor !== null &&
    (armor.rarity === 'darkgold' ||
      armor.rarity === 'red' ||
      armor.visual.glowIntensity >= 0.75);

  let eyeGlowColor: number | null = null;
  if (helmet) {
    if (helmet.visual.eyeGlowColor !== undefined) {
      eyeGlowColor = helmet.visual.eyeGlowColor;
    } else if (
      RARITY_RANK[helmet.rarity] >= RARITY_RANK.purple ||
      helmetKind === 'dragon' ||
      helmetKind === 'cyber' ||
      helmetKind === 'reaper' ||
      helmetKind === 'thunder'
    ) {
      eyeGlowColor = helmet.visual.glowColor || RARITY_CONFIG[helmet.rarity].colorInt;
    }
  }

  // Pick strongest active Dark Gold set (or infer from loadout if activeSets omitted)
  let dominantSetId: DarkGoldSetId | null = null;
  let dominantSetCount = 0;
  if (activeSets.length > 0) {
    for (let i = 0; i < activeSets.length; i++) {
      const s = activeSets[i];
      if (s.equippedCount > dominantSetCount) {
        dominantSetCount = s.equippedCount;
        dominantSetId = s.setId;
      }
    }
  } else {
    const counts = new Map<DarkGoldSetId, number>();
    const allSlots: Array<ItemInstance | null> = [weapon, offhand, helmet, armor, boots, wings, ring, necklace];
    for (const piece of allSlots) {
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

  const setMeta = dominantSetId ? DARKGOLD_SET_META[dominantSetId] : null;
  const setThemeColor = setMeta?.themeColor ?? 0xf59e0b;
  const setAccentColor = setMeta?.accentColor ?? 0xfde047;

  // Ring ground rune aura (Orange/Red/DarkGold ring OR 3+ set pieces)
  let ringAuraColor: number | null = null;
  if (ring && (RARITY_RANK[ring.rarity] >= RARITY_RANK.orange || ring.visual.auraType === 'rune_circle')) {
    ringAuraColor = ring.visual.glowColor || RARITY_CONFIG[ring.rarity].colorInt;
  } else if (dominantSetCount >= 3) {
    ringAuraColor = setThemeColor;
  }

  // Necklace orbiting motes (Orange/Red/DarkGold necklace OR 2+ set pieces)
  let necklaceOrbitColor: number | null = null;
  let necklaceOrbitCount = 0;
  if (necklace && RARITY_RANK[necklace.rarity] >= RARITY_RANK.orange) {
    necklaceOrbitColor = necklace.visual.glowColor || RARITY_CONFIG[necklace.rarity].colorInt;
    necklaceOrbitCount = necklace.rarity === 'darkgold' ? 4 : necklace.rarity === 'red' ? 3 : 2;
  } else if (dominantSetCount >= 2) {
    necklaceOrbitColor = setAccentColor;
    necklaceOrbitCount = Math.min(4, dominantSetCount);
  }

  // Ambient character particles
  let ambientParticleKind: ParticleEffectKind = 'none';
  let ambientParticleColor = weaponGlowColor;
  if (weapon?.visual.particleType && weapon.visual.particleType !== 'none') {
    ambientParticleKind = weapon.visual.particleType;
    ambientParticleColor = weaponGlowColor;
  } else if (wings?.visual.particleType && wings.visual.particleType !== 'none') {
    ambientParticleKind = wings.visual.particleType;
    ambientParticleColor = wings.visual.glowColor;
  } else if (dominantSetCount >= 2) {
    ambientParticleKind =
      dominantSetId === 'dragon_sovereign'
        ? 'flame'
        : dominantSetId === 'astral_saber'
          ? 'plasma_sparks'
          : dominantSetId === 'celestial_lotus'
            ? 'lotus_petals'
            : dominantSetId === 'asgard_thunder'
              ? 'lightning'
              : dominantSetId === 'abyss_reaper'
                ? 'shadow_wisp'
                : 'gold_glint';
    ambientParticleColor = setThemeColor;
  } else if (weaponRank >= RARITY_RANK.purple) {
    ambientParticleKind = isPlasmaBlade ? 'plasma_sparks' : 'sparks';
    ambientParticleColor = weaponGlowColor;
  }

  return {
    weapon,
    weaponArchetype,
    isPlasmaBlade,
    isDragonGreatsword,
    isScytheWeapon,
    isGreedSaber,
    isAsgardHammer,
    isCelestialBlade,
    weaponGlow,
    weaponGlowColor,
    weaponPrimary,
    weaponSecondary,
    weaponLengthScale,
    wings,
    wingsKind,
    offhand,
    offhandKind,
    boots,
    bootsKind,
    footprintKind,
    armor,
    armorKind,
    hasArmorPulse,
    helmet,
    helmetKind,
    eyeGlowColor,
    ringAuraColor,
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

function darkenHex(hex: number, factor: number): number {
  const r = Math.max(0, Math.min(255, Math.round(((hex >> 16) & 0xff) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((hex >> 8) & 0xff) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((hex & 0xff) * factor)));
  return (r << 16) | (g << 8) | b;
}

function lightenHex(hex: number, amount: number): number {
  const r = Math.min(255, Math.round(((hex >> 16) & 0xff) + (255 - ((hex >> 16) & 0xff)) * amount));
  const g = Math.min(255, Math.round(((hex >> 8) & 0xff) + (255 - ((hex >> 8) & 0xff)) * amount));
  const b = Math.min(255, Math.round((hex & 0xff) + (255 - (hex & 0xff)) * amount));
  return (r << 16) | (g << 8) | b;
}

/* ============================================================================
 * PixiJS v8 Layered PaperDoll Class (8 Layers matching PAPER_DOLL_LAYERS)
 * ============================================================================ */

interface AmbientMote {
  sprite: Sprite;
  phase: number;
  speed: number;
  radius: number;
  baseY: number;
}

const AMBIENT_MOTE_COUNT = 10;
const NECKLACE_MOTE_COUNT = 4;

export class PaperDoll {
  readonly container = new Container();

  // Root flipped horizontally for facing (1 = right, -1 = left)
  private readonly facingRoot = new Container();

  // Exact 8 layers matching PAPER_DOLL_LAYERS (0..7)
  private readonly layer0Ground = new Container();
  private readonly layer1Wings = new Container();
  private readonly layer2Offhand = new Container();
  private readonly layer3Legs = new Container();
  private readonly layer4Torso = new Container();
  private readonly layer5Head = new Container();
  private readonly layer6Weapon = new Container();
  private readonly layer7Vfx = new Container();

  // Layer 0 nodes
  private readonly groundShadow = new Graphics();
  private readonly groundRuneSealPivot = new Container();
  private readonly groundRuneSeal = new Graphics();
  private readonly groundRuneRing: Sprite;
  private readonly groundRuneGlow: Sprite;

  // Layer 1 nodes (6pc Back Spirit + Left & Right animated wing halves + center halo/cape)
  private readonly setBackSpiritPivot = new Container();
  private readonly setBackSpiritGlow: Sprite;
  private readonly setBackSpiritGfx = new Graphics();
  private readonly wingLeftPivot = new Container();
  private readonly wingRightPivot = new Container();
  private readonly wingCenterPivot = new Container();
  private readonly wingLeftGfx = new Graphics();
  private readonly wingRightGfx = new Graphics();
  private readonly wingCenterGfx = new Graphics();
  private readonly wingGlowSprite: Sprite;

  // Layer 2 nodes (Offhand)
  private readonly offhandPivot = new Container();
  private readonly offhandGfx = new Graphics();
  private readonly offhandGlow: Sprite;

  // Layer 3 nodes (Articulated Left & Right chibi legs/boots)
  private readonly leftLegPivot = new Container();
  private readonly rightLegPivot = new Container();
  private readonly leftLegGfx = new Graphics();
  private readonly rightLegGfx = new Graphics();
  private readonly leftBootGlow: Sprite;
  private readonly rightBootGlow: Sprite;

  // Layer 4 nodes (Torso + Chest Armor + Pauldrons + Breathing Pulse)
  private readonly torsoPivot = new Container();
  private readonly torsoGfx = new Graphics();
  private readonly armorPulseGfx = new Graphics();
  private readonly armorCoreGlow: Sprite;

  // Layer 5 nodes (Chibi Head + Face + Helmet + Glowing Eyes)
  private readonly headPivot = new Container();
  private readonly headBaseGfx = new Graphics();
  private readonly helmetGfx = new Graphics();
  private readonly eyeGlowGfx = new Graphics();
  private readonly helmetAuraGlow: Sprite;

  // Layer 6 nodes (Main Weapon Pivot + Plasma/Molten Additive Aura)
  private readonly weaponPivot = new Container();
  private readonly weaponGfx = new Graphics();
  private readonly weaponGlowA: Sprite;
  private readonly weaponGlowB: Sprite;

  // Layer 7 nodes (Additive VFX: Ambient sparks, Orbiting necklace motes, Set evolution auras, Awakening)
  private readonly setAuraGfx = new Graphics();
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
    this.container.label = 'paper-doll';
    this.facingRoot.label = 'paper-doll-facing-root';

    // Assign explicit Z indices matching PAPER_DOLL_LAYERS
    this.layer0Ground.zIndex = PAPER_DOLL_LAYERS.GROUND_SHADOW_AURA;
    this.layer1Wings.zIndex = PAPER_DOLL_LAYERS.WINGS_CAPE;
    this.layer2Offhand.zIndex = PAPER_DOLL_LAYERS.OFFHAND;
    this.layer3Legs.zIndex = PAPER_DOLL_LAYERS.LEGS_BOOTS;
    this.layer4Torso.zIndex = PAPER_DOLL_LAYERS.TORSO_ARMOR;
    this.layer5Head.zIndex = PAPER_DOLL_LAYERS.HEAD_HELMET;
    this.layer6Weapon.zIndex = PAPER_DOLL_LAYERS.MAIN_WEAPON;
    this.layer7Vfx.zIndex = PAPER_DOLL_LAYERS.ADDITIVE_VFX;

    // Ground layer sits outside horizontal flip so floor shadow/rings never invert awkwardly
    this.container.addChild(this.layer0Ground);
    this.container.addChild(this.facingRoot);
    this.facingRoot.addChild(
      this.layer1Wings,
      this.layer2Offhand,
      this.layer3Legs,
      this.layer4Torso,
      this.layer5Head,
      this.layer6Weapon,
      this.layer7Vfx,
    );

    // --- Layer 0 setup ---
    this.groundShadow
      .ellipse(0, 1.5, 24, 10.5)
      .fill({ color: 0x05060c, alpha: 0.32 })
      .ellipse(0, 1, 18.5, 7.8)
      .fill({ color: 0x04050a, alpha: 0.54 });

    this.groundRuneGlow = new Sprite(atlas.softGlow);
    this.groundRuneGlow.anchor.set(0.5);
    this.groundRuneGlow.blendMode = 'add';
    this.groundRuneGlow.scale.set(0.74, 0.34);
    this.groundRuneGlow.visible = false;

    this.groundRuneRing = new Sprite(atlas.ringGlow);
    this.groundRuneRing.anchor.set(0.5);
    this.groundRuneRing.blendMode = 'add';
    this.groundRuneRing.scale.set(0.66, 0.3);
    this.groundRuneRing.visible = false;

    this.groundRuneSealPivot.position.set(0, 1);
    this.groundRuneSealPivot.scale.set(1, 0.44);
    this.groundRuneSeal.blendMode = 'add';
    this.groundRuneSeal.visible = false;
    this.groundRuneSealPivot.addChild(this.groundRuneSeal);

    this.layer0Ground.addChild(
      this.groundRuneGlow,
      this.groundRuneSealPivot,
      this.groundRuneRing,
      this.groundShadow,
    );

    // --- Layer 1 setup (6pc Back Spirit + Wings / Cape) ---
    this.setBackSpiritPivot.position.set(0, -38);
    this.setBackSpiritGlow = new Sprite(atlas.softGlow);
    this.setBackSpiritGlow.anchor.set(0.5);
    this.setBackSpiritGlow.blendMode = 'add';
    this.setBackSpiritGlow.position.set(0, -20);
    this.setBackSpiritGlow.visible = false;
    this.setBackSpiritGfx.blendMode = 'add';
    this.setBackSpiritPivot.visible = false;
    this.setBackSpiritPivot.addChild(this.setBackSpiritGlow, this.setBackSpiritGfx);

    this.wingGlowSprite = new Sprite(atlas.softGlow);
    this.wingGlowSprite.anchor.set(0.5);
    this.wingGlowSprite.blendMode = 'add';
    this.wingGlowSprite.position.set(0, -32);
    this.wingGlowSprite.visible = false;

    this.wingLeftPivot.position.set(-6, -32);
    this.wingRightPivot.position.set(6, -32);
    this.wingCenterPivot.position.set(0, -34);
    this.wingLeftPivot.addChild(this.wingLeftGfx);
    this.wingRightPivot.addChild(this.wingRightGfx);
    this.wingCenterPivot.addChild(this.wingCenterGfx);

    this.layer1Wings.addChild(
      this.setBackSpiritPivot,
      this.wingGlowSprite,
      this.wingCenterPivot,
      this.wingLeftPivot,
      this.wingRightPivot,
    );

    // --- Layer 2 setup (Offhand) ---
    this.offhandPivot.position.set(-18, -24);
    this.offhandGlow = new Sprite(atlas.softGlow);
    this.offhandGlow.anchor.set(0.5);
    this.offhandGlow.blendMode = 'add';
    this.offhandGlow.visible = false;
    this.offhandPivot.addChild(this.offhandGlow, this.offhandGfx);
    this.layer2Offhand.addChild(this.offhandPivot);

    // --- Layer 3 setup (Legs + Boots) ---
    this.leftLegPivot.position.set(-6, -15);
    this.rightLegPivot.position.set(6, -15);
    this.leftBootGlow = new Sprite(atlas.softGlow);
    this.leftBootGlow.anchor.set(0.5);
    this.leftBootGlow.blendMode = 'add';
    this.leftBootGlow.position.set(0, 12.5);
    this.leftBootGlow.visible = false;
    this.rightBootGlow = new Sprite(atlas.softGlow);
    this.rightBootGlow.anchor.set(0.5);
    this.rightBootGlow.blendMode = 'add';
    this.rightBootGlow.position.set(0, 12.5);
    this.rightBootGlow.visible = false;

    this.leftLegPivot.addChild(this.leftBootGlow, this.leftLegGfx);
    this.rightLegPivot.addChild(this.rightBootGlow, this.rightLegGfx);
    this.layer3Legs.addChild(this.leftLegPivot, this.rightLegPivot);

    // --- Layer 4 setup (Torso + Chest Armor + Pauldrons) ---
    this.torsoPivot.position.set(0, -24);
    this.armorPulseGfx.blendMode = 'add';
    this.armorCoreGlow = new Sprite(atlas.softGlow);
    this.armorCoreGlow.anchor.set(0.5);
    this.armorCoreGlow.blendMode = 'add';
    this.armorCoreGlow.position.set(0, -2);
    this.armorCoreGlow.visible = false;
    this.torsoPivot.addChild(this.torsoGfx, this.armorPulseGfx, this.armorCoreGlow);
    this.layer4Torso.addChild(this.torsoPivot);

    // --- Layer 5 setup (Chibi Head + Helmet + Glowing Eyes) ---
    this.headPivot.position.set(0, -47);
    this.helmetAuraGlow = new Sprite(atlas.softGlow);
    this.helmetAuraGlow.anchor.set(0.5);
    this.helmetAuraGlow.blendMode = 'add';
    this.helmetAuraGlow.position.set(0, -5);
    this.helmetAuraGlow.visible = false;
    this.eyeGlowGfx.blendMode = 'add';
    this.headPivot.addChild(
      this.helmetAuraGlow,
      this.headBaseGfx,
      this.helmetGfx,
      this.eyeGlowGfx,
    );
    this.layer5Head.addChild(this.headPivot);

    // --- Layer 6 setup (Main Weapon pivoted in front hand) ---
    this.weaponPivot.position.set(14, -22);
    this.weaponGlowA = new Sprite(atlas.softGlow);
    this.weaponGlowA.anchor.set(0.5);
    this.weaponGlowA.blendMode = 'add';
    this.weaponGlowA.visible = false;

    this.weaponGlowB = new Sprite(atlas.softGlow);
    this.weaponGlowB.anchor.set(0.5);
    this.weaponGlowB.blendMode = 'add';
    this.weaponGlowB.visible = false;

    this.weaponPivot.addChild(this.weaponGlowA, this.weaponGlowB, this.weaponGfx);
    this.layer6Weapon.addChild(this.weaponPivot);

    // --- Layer 7 setup (Additive VFX Overlay) ---
    this.setAuraGfx.blendMode = 'add';
    this.awakeningHalo = new Sprite(atlas.softGlow);
    this.awakeningHalo.anchor.set(0.5);
    this.awakeningHalo.blendMode = 'add';
    this.awakeningHalo.position.set(0, -32);
    this.awakeningHalo.visible = false;

    this.awakeningStar = new Sprite(atlas.star);
    this.awakeningStar.anchor.set(0.5);
    this.awakeningStar.blendMode = 'add';
    this.awakeningStar.position.set(0, -34);
    this.awakeningStar.visible = false;

    this.layer7Vfx.addChild(this.awakeningHalo, this.awakeningStar, this.setAuraGfx);

    // 4 orbiting set laser bits / greed gems (Astral 5pc+ / Greed 3pc)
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
        speed: 1.35 + (i % 3) * 0.42,
        radius: 17 + (i % 4) * 6.5,
        baseY: -10 - (i % 5) * 10,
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

    // Draw base chibi head once and initialize with empty loadout
    this.drawBaseChibiHead();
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

  /** Instantly updates all 8 Paper Doll layers whenever the player changes gear */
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

  /** Smoothly adjusts weapon scale (e.g. blood_giant_blade kill stacks) */
  setBladeScale(scale: number): void {
    this.targetBladeScale = clamp(scale, 0.9, 1.55);
  }

  /** Triggers weapon swing / cast animation independently pivoted in front hand */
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

  /** Smoothly animates walk cycle, wings flapping, floating offhand, weapon swing & set/awakening glow */
  update(
    dt: number,
    isMoving: boolean,
    elapsedSec: number,
    awakeningActive = false,
  ): void {
    const step = clamp(dt, 0, 0.05);
    const v = this.visuals;

    // 1. Walk & idle breathing
    if (isMoving) {
      this.walkPhase += step * 13.5;
    } else {
      this.walkPhase = damp(this.walkPhase, Math.round(this.walkPhase / Math.PI) * Math.PI, 8, step);
    }

    const walkSin = isMoving ? Math.sin(this.walkPhase) : 0;
    const walkBob = isMoving ? Math.abs(Math.cos(this.walkPhase)) * 3.4 : 0;
    const breath = Math.sin(elapsedSec * 3.6) * 1.3;

    // Legs walk stride
    this.leftLegPivot.rotation = walkSin * 0.42;
    this.rightLegPivot.rotation = -walkSin * 0.42;
    this.leftLegPivot.y = -15 - Math.max(0, walkSin) * 2.2;
    this.rightLegPivot.y = -15 - Math.max(0, -walkSin) * 2.2;

    // Torso & head breathing/bob
    const bodyLift = -walkBob + breath;
    this.torsoPivot.y = -24 + bodyLift;
    this.headPivot.y = -47 + bodyLift * 1.08;
    this.headPivot.rotation = isMoving ? walkSin * 0.05 : Math.sin(elapsedSec * 1.9) * 0.025;

    // 2. Ground rune aura rotation & pulse
    if (v.ringAuraColor !== null || awakeningActive) {
      const auraCol = awakeningActive ? v.setThemeColor : (v.ringAuraColor ?? GOLD_RICH);
      this.groundRuneRing.visible = true;
      this.groundRuneGlow.visible = true;
      this.groundRuneRing.tint = auraCol;
      this.groundRuneGlow.tint = auraCol;
      const pulse = 1 + Math.sin(elapsedSec * 4.5) * 0.08 + (awakeningActive ? 0.24 : 0);
      this.groundRuneRing.scale.set(0.68 * pulse, 0.31 * pulse);
      this.groundRuneGlow.scale.set(0.76 * pulse, 0.36 * pulse);
      this.groundRuneRing.alpha = awakeningActive ? 0.92 : 0.6 + Math.sin(elapsedSec * 4) * 0.14;
      this.groundRuneGlow.alpha = awakeningActive ? 0.6 : 0.34;
      if (this.groundRuneSeal.visible) {
        this.groundRuneSeal.rotation = elapsedSec * 0.65;
        this.groundRuneSeal.alpha = awakeningActive ? 0.85 : 0.48 + Math.sin(elapsedSec * 3.4) * 0.14;
      }
    } else {
      this.groundRuneRing.visible = false;
      this.groundRuneGlow.visible = false;
    }

    // 3. Wings / cape physics sway & flapping
    const flapSpeed = v.wingsKind === 'dragon' || v.wingsKind === 'angel' ? 6.0 : 4.2;
    const flapAmp = isMoving ? 0.24 : 0.14;
    const flap = Math.sin(elapsedSec * flapSpeed) * flapAmp;
    this.wingLeftPivot.y = -32 + bodyLift;
    this.wingRightPivot.y = -32 + bodyLift;
    this.wingCenterPivot.y = -34 + bodyLift;

    if (v.wingsKind === 'lotus') {
      this.wingCenterPivot.rotation = elapsedSec * 1.25;
      this.wingCenterPivot.scale.set(1);
    } else if (v.wingsKind === 'cloth' || v.wingsKind === 'royal_gold' || v.wingsKind === 'thunder') {
      this.wingCenterPivot.rotation = Math.sin(elapsedSec * 4.6) * (isMoving ? 0.14 : 0.05) + (isMoving ? 0.16 : 0);
      this.wingCenterPivot.scale.set(1, 1 + (isMoving ? 0.08 : 0));
    } else {
      const wingExpand =
        v.dominantSetId === 'dragon_sovereign' && v.dominantSetCount >= 4 ? 1.14 : 1.0;
      this.wingCenterPivot.rotation = 0;
      this.wingCenterPivot.scale.set(1);
      this.wingLeftPivot.scale.set(wingExpand);
      this.wingRightPivot.scale.set(wingExpand);
      this.wingLeftPivot.rotation = -0.09 + flap;
      this.wingRightPivot.rotation = 0.09 - flap;
    }

    if (this.wingGlowSprite.visible) {
      this.wingGlowSprite.y = -32 + bodyLift;
      this.wingGlowSprite.alpha = 0.36 + Math.sin(elapsedSec * 5) * 0.14;
    }

    // 4. Offhand (hover bob for spellbooks / sword cases, heroic hold for shields)
    const isFloatingOffhand =
      v.offhandKind === 'spellbook' || v.offhandKind === 'sword_case' || Boolean(v.offhand?.visual.floatingOffhand);
    if (isFloatingOffhand) {
      this.offhandPivot.x = -24;
      this.offhandPivot.y = -33 + Math.sin(elapsedSec * 4.4) * 4.2;
      this.offhandPivot.rotation = Math.sin(elapsedSec * 2.8) * 0.11;
    } else {
      this.offhandPivot.x = -18;
      this.offhandPivot.y = -23 + bodyLift - walkSin * 1.4;
      this.offhandPivot.rotation = walkSin * 0.08;
    }

    // 5. Armor darkgold breathing pulse
    if (v.hasArmorPulse || awakeningActive) {
      const pulse = 0.45 + 0.52 * (0.5 + 0.5 * Math.sin(elapsedSec * 4.8));
      this.armorPulseGfx.alpha = awakeningActive ? 0.98 : pulse * 0.9;
      this.armorCoreGlow.alpha = awakeningActive ? 0.88 : pulse * 0.66;
    }

    // 6. Main Weapon swing interpolation + blade growth scale (Astral Saber 6pc extends double-saber!)
    this.currentBladeScale = damp(this.currentBladeScale, this.targetBladeScale, 8, step);
    const setBladeBonus =
      v.dominantSetId === 'astral_saber' && v.dominantSetCount >= 6
        ? 1.24
        : v.dominantSetId === 'dragon_sovereign' && v.dominantSetCount >= 6
          ? 1.14
          : 1.0;
    const totalBladeScale = this.currentBladeScale * v.weaponLengthScale * setBladeBonus;
    this.weaponPivot.scale.set(totalBladeScale);
    this.weaponPivot.x = 13.5;
    this.weaponPivot.y = -22 + bodyLift;

    if (this.swingTimer > 0) {
      this.swingTimer = Math.max(0, this.swingTimer - step);
      const progress = 1 - this.swingTimer / this.swingDuration;
      const eased = easeOutCubic(progress);
      // Mirror world angle into local facing space so flipping mid-swing never glitches
      const localAim = this.facing === 1 ? this.swingAimAngle : Math.PI - this.swingAimAngle;

      if (this.swingArchetype === 'doublesaber') {
        this.weaponPivot.rotation = localAim + eased * TWO_PI * this.swingDirSign;
      } else if (this.swingArchetype === 'staff' || this.swingArchetype === 'bow') {
        const recoil = Math.sin(progress * Math.PI) * 5.5;
        this.weaponPivot.x = 13.5 + Math.cos(localAim) * recoil;
        this.weaponPivot.y = -22 + bodyLift + Math.sin(localAim) * recoil;
        this.weaponPivot.rotation = localAim;
      } else if (this.swingArchetype === 'flyingsword') {
        const thrust = Math.sin(progress * Math.PI) * 14;
        this.weaponPivot.x = 15 + Math.cos(localAim) * thrust;
        this.weaponPivot.y = -26 + bodyLift + Math.sin(localAim) * thrust;
        this.weaponPivot.rotation = localAim;
      } else {
        const sweepHalf =
          this.swingArchetype === 'greatsword'
            ? 1.72
            : this.swingArchetype === 'hammer'
              ? 1.55
              : 1.32;
        this.weaponPivot.rotation =
          localAim + (-sweepHalf + eased * sweepHalf * 2) * this.swingDirSign;
      }
    } else {
      // Heroic idle weapon stance
      if (v.weaponArchetype === 'flyingsword') {
        this.weaponPivot.x = 23;
        this.weaponPivot.y = -34 + Math.sin(elapsedSec * 4.5) * 4.5;
        this.weaponPivot.rotation = -0.75 + Math.sin(elapsedSec * 3.1) * 0.14;
      } else if (v.weaponArchetype === 'staff') {
        this.weaponPivot.rotation = -1.12 + Math.sin(elapsedSec * 2.4) * 0.05;
      } else if (v.weaponArchetype === 'bow') {
        this.weaponPivot.rotation = -0.12 + Math.sin(elapsedSec * 2.4) * 0.05;
      } else if (v.weaponArchetype === 'doublesaber') {
        this.weaponPivot.rotation = -0.58 + Math.sin(elapsedSec * 3.4) * 0.12;
      } else {
        this.weaponPivot.rotation = -0.72 + Math.sin(elapsedSec * 3.2) * 0.08 + walkSin * 0.12;
      }
    }

    // Pulse plasma/molten weapon glow softly
    if (this.weaponGlowA.visible) {
      const saberFlicker = 0.82 + 0.18 * Math.sin(elapsedSec * 20);
      this.weaponGlowA.alpha = Math.min(1, (0.52 + v.weaponGlow * 0.34) * saberFlicker);
      if (this.weaponGlowB.visible) {
        this.weaponGlowB.alpha = this.weaponGlowA.alpha * 0.92;
      }
    }

    // 7. Layer 7: Ambient micro-sparks, Necklace orbiting motes, Set 6pc aura & Awakening burst!
    const showMotes = v.ambientParticleKind !== 'none' || awakeningActive;
    const activeMoteColor = awakeningActive ? v.setThemeColor : v.ambientParticleColor;
    for (let i = 0; i < AMBIENT_MOTE_COUNT; i++) {
      const m = this.ambientMotes[i];
      if (!showMotes) {
        m.sprite.visible = false;
        continue;
      }
      const cycle = (elapsedSec * m.speed + m.phase) % TWO_PI;
      const norm = cycle / TWO_PI;
      m.sprite.visible = true;
      m.sprite.tint = i % 3 === 0 && awakeningActive ? 0xffffff : i % 4 === 0 ? v.setAccentColor : activeMoteColor;
      m.sprite.position.set(
        Math.cos(cycle * 1.4 + i) * (m.radius + (awakeningActive ? 9 : 0)),
        m.baseY - norm * (awakeningActive ? 38 : 25) + bodyLift,
      );
      const sc = (0.14 + Math.sin(norm * Math.PI) * 0.22) * (awakeningActive ? 1.35 : 1);
      m.sprite.scale.set(sc);
      m.sprite.alpha = Math.sin(norm * Math.PI) * (awakeningActive ? 0.96 : 0.76);
      m.sprite.rotation = elapsedSec * 3 + i;
    }

    // Necklace / set orbiting light motes
    const orbitCount = awakeningActive ? NECKLACE_MOTE_COUNT : v.necklaceOrbitCount;
    const orbitColor = awakeningActive ? v.setAccentColor : (v.necklaceOrbitColor ?? 0xfbbf24);
    for (let i = 0; i < NECKLACE_MOTE_COUNT; i++) {
      const s = this.necklaceMotes[i];
      if (i >= orbitCount) {
        s.visible = false;
        continue;
      }
      const a = elapsedSec * 2.8 + (i / Math.max(1, orbitCount)) * TWO_PI;
      s.visible = true;
      s.tint = orbitColor;
      s.position.set(Math.cos(a) * 29, -28 + Math.sin(a) * 11 + bodyLift);
      const depthScale = 0.2 + 0.15 * (0.5 + 0.5 * Math.sin(a));
      s.scale.set(depthScale);
      s.alpha = 0.54 + 0.44 * (0.5 + 0.5 * Math.sin(a));
      s.rotation = elapsedSec * 4;
    }

    // Back spirit silhouette (Dragon Sovereign 6pc roaring phantom dragon / Celestial Lotus 5pc+ Bagua sword wheel)
    if (this.setBackSpiritPivot.visible) {
      if (v.dominantSetId === 'celestial_lotus') {
        this.setBackSpiritPivot.position.set(0, -36 + bodyLift);
        this.setBackSpiritGfx.rotation = -elapsedSec * 0.85;
        this.setBackSpiritPivot.scale.set(1 + Math.sin(elapsedSec * 3.2) * 0.03);
        this.setBackSpiritGfx.alpha = 0.76 + 0.2 * Math.sin(elapsedSec * 4);
        this.setBackSpiritGlow.alpha = 0.42 + 0.14 * Math.sin(elapsedSec * 4);
      } else {
        // Dragon Sovereign 6pc roaring phantom dragon breathing behind hero's shoulders!
        const spiritBreath = Math.sin(elapsedSec * 2.8) * 3.2;
        this.setBackSpiritPivot.position.set(0, -40 + bodyLift * 0.75 + spiritBreath);
        this.setBackSpiritGfx.rotation = Math.sin(elapsedSec * 2.1) * 0.045;
        const roarScale = 1 + Math.sin(elapsedSec * 3.2) * 0.055 + (awakeningActive ? 0.12 : 0);
        this.setBackSpiritPivot.scale.set(roarScale);
        this.setBackSpiritGfx.alpha = awakeningActive
          ? 0.94
          : 0.74 + 0.2 * Math.sin(elapsedSec * 3.8);
        this.setBackSpiritGlow.alpha = awakeningActive
          ? 0.68
          : 0.36 + 0.16 * Math.sin(elapsedSec * 3.8);
      }
    }

    // Set foreground persistent aura animation (all 6 Dark Gold sets!)
    if (this.setAuraGfx.visible) {
      this.setAuraGfx.y = -32 + bodyLift;
      if (v.dominantSetId === 'astral_saber' || v.dominantSetId === 'celestial_lotus') {
        this.setAuraGfx.rotation = elapsedSec * 0.95;
        this.setAuraGfx.scale.set(1);
        this.setAuraGfx.alpha = 0.68 + 0.24 * Math.sin(elapsedSec * 4.8);
      } else if (v.dominantSetId === 'asgard_thunder') {
        // High-frequency electric crackle flicker!
        this.setAuraGfx.rotation = Math.sin(elapsedSec * 17) * 0.14;
        this.setAuraGfx.scale.set(1);
        this.setAuraGfx.alpha = 0.48 + 0.5 * Math.abs(Math.sin(elapsedSec * 22));
      } else if (v.dominantSetId === 'abyss_reaper') {
        this.setAuraGfx.rotation = -elapsedSec * 0.75;
        this.setAuraGfx.scale.set(1);
        this.setAuraGfx.alpha = 0.6 + 0.28 * Math.sin(elapsedSec * 5.6);
      } else {
        this.setAuraGfx.rotation = 0;
        const sc = 1 + Math.sin(elapsedSec * 3.8) * 0.06;
        this.setAuraGfx.scale.set(sc);
        this.setAuraGfx.alpha = 0.62 + 0.26 * Math.sin(elapsedSec * 4.6);
      }
    }

    // Orbiting laser funnel bits (Astral Saber 5pc+) or floating treasure gems (Greed Dragon 3pc)
    const showAstralBits = v.dominantSetId === 'astral_saber' && v.dominantSetCount >= 5;
    const showGreedGems = v.dominantSetId === 'greed_dragon' && v.dominantSetCount >= 3;
    for (let i = 0; i < this.setBitSprites.length; i++) {
      const bit = this.setBitSprites[i];
      if (!showAstralBits && !showGreedGems) {
        bit.visible = false;
        continue;
      }
      const a = elapsedSec * (showAstralBits ? 4.4 : 2.5) + (i / this.setBitSprites.length) * TWO_PI;
      const rx = showAstralBits ? 35 : 30;
      const ry = showAstralBits ? 20 : 14;
      bit.visible = true;
      bit.tint = showAstralBits ? (i % 2 === 0 ? 0x00f5ff : 0xc026d3) : (i % 2 === 0 ? 0xfbbf24 : 0x34d399);
      bit.position.set(Math.cos(a) * rx, -30 + Math.sin(a) * ry + bodyLift);
      bit.rotation = showAstralBits ? a + Math.PI * 0.5 : elapsedSec * 3;
      bit.scale.set(showAstralBits ? 0.36 : 0.26, showAstralBits ? 0.17 : 0.26);
      bit.alpha = 0.92;
    }

    // Awakening golden/dragon/cyber burst aura!
    if (awakeningActive) {
      const pulse = 1 + Math.sin(elapsedSec * 11) * 0.14;
      this.awakeningHalo.visible = true;
      this.awakeningHalo.tint = v.setThemeColor;
      this.awakeningHalo.scale.set(1.22 * pulse);
      this.awakeningHalo.alpha = 0.6 + 0.18 * Math.sin(elapsedSec * 9);
      this.awakeningHalo.y = -32 + bodyLift;

      this.awakeningStar.visible = true;
      this.awakeningStar.tint = v.setAccentColor;
      this.awakeningStar.scale.set(0.98 * pulse);
      this.awakeningStar.rotation = elapsedSec * 2.6;
      this.awakeningStar.alpha = 0.76;
      this.awakeningStar.y = -34 + bodyLift;
    } else {
      this.awakeningHalo.visible = false;
      this.awakeningStar.visible = false;
    }
  }

  destroy(): void {
    this.container.destroy({ children: true });
  }

  /* ==========================================================================
   * Procedural PixiJS v8 Slot Builders (only invoked on setLoadout!)
   * ========================================================================== */

  private rebuildAllSlots(): void {
    this.rebuildWings();
    this.rebuildOffhand();
    this.rebuildBoots();
    this.rebuildTorso();
    this.rebuildHelmet();
    this.rebuildWeapon();
    this.rebuildSetAura();
  }

  private drawBaseChibiHead(): void {
    const g = this.headBaseGfx;
    g.clear();

    // Crisp forged-ink chibi hair back silhouette
    g.circle(0, -2, 16.0)
      .fill({ color: 0x261b2c })
      .stroke({ color: INK_DARK, width: 2.0 });

    // Warm heroic anime face with subtle lower-cheek shading
    g.circle(0, 0, 13.8)
      .fill({ color: 0xfde2c8 })
      .stroke({ color: 0x3b211a, width: 1.9 });
    g.moveTo(Math.cos(0.25) * 12.2, 1.4 + Math.sin(0.25) * 12.2)
      .arc(0, 1.4, 12.2, 0.25, Math.PI - 0.25)
      .stroke({ color: 0xf5c8a2, width: 2.2, alpha: 0.65 });

    // Layered spiky heroic front hair bangs with subtle gloss highlight
    g.poly([
      -14.2, -3.5,
      -12.5, -14,
      -5.5, -17.2,
      1.2, -18.2,
      9.4, -15.2,
      14.2, -5.5,
      10.2, -7.8,
      5.4, -3.5,
      1.0, -9.2,
      -4.2, -3.6,
      -9.2, -8.2,
    ])
      .fill({ color: 0x31233a })
      .stroke({ color: INK_DARK, width: 1.4 });
    g.moveTo(-7.5, -12.5)
      .quadraticCurveTo(0, -15.4, 7.2, -11.8)
      .stroke({ color: 0x6b527c, width: 1.5, alpha: 0.72, cap: 'round' });

    // Expressive large chibi eyes (slightly offset forward toward +X facing)
    g.ellipse(-3.5, 1.5, 2.6, 3.3).fill({ color: 0x161224 });
    g.ellipse(5.5, 1.5, 2.6, 3.3).fill({ color: 0x161224 });
    // Deep iris rim
    g.ellipse(-3.3, 2.3, 1.6, 1.4).fill({ color: 0x4c3c6e, alpha: 0.85 });
    g.ellipse(5.7, 2.3, 1.6, 1.4).fill({ color: 0x4c3c6e, alpha: 0.85 });
    // Crisp dual eye sparkle highlights
    g.circle(-2.6, 0.2, 1.1).fill({ color: 0xffffff });
    g.circle(6.4, 0.2, 1.1).fill({ color: 0xffffff });
    g.circle(-4.2, 2.7, 0.55).fill({ color: 0xffffff, alpha: 0.8 });
    g.circle(4.8, 2.7, 0.55).fill({ color: 0xffffff, alpha: 0.8 });
    // Subtle cheek blush + confident heroic smirk
    g.ellipse(-7.5, 5.2, 2.2, 1.1).fill({ color: 0xfb7185, alpha: 0.38 });
    g.ellipse(8.8, 5.2, 2.2, 1.1).fill({ color: 0xfb7185, alpha: 0.38 });
    g.moveTo(-1, 6.8)
      .quadraticCurveTo(1.8, 8.4, 4.5, 6.5)
      .stroke({ color: 0x6e3528, width: 1.4, cap: 'round' });
  }

  private rebuildWings(): void {
    const v = this.visuals;
    const item = v.wings;
    this.wingLeftGfx.clear();
    this.wingRightGfx.clear();
    this.wingCenterGfx.clear();
    this.wingGlowSprite.visible = false;

    if (!item || v.wingsKind === 'none') return;

    const pri = item.visual.primaryColor;
    const sec = item.visual.secondaryColor;
    const glow = item.visual.glowColor;
    const glowStrength = Math.max(item.visual.glowIntensity, RARITY_CONFIG[item.rarity].paperDollGlow);

    if (glowStrength >= 0.35) {
      this.wingGlowSprite.visible = true;
      this.wingGlowSprite.tint = glow;
      this.wingGlowSprite.scale.set(0.92 + glowStrength * 0.28, 0.78 + glowStrength * 0.22);
    }

    switch (v.wingsKind) {
      case 'cloth': {
        this.wingCenterGfx
          .poly([-12.5, -2, 12.5, -2, 17, 27, 6, 23, -3.5, 28, -16, 24])
          .fill({ color: pri })
          .stroke({ color: INK_DARK, width: 2.0 });
        // Shaded inner fold & gilded collar mantle
        this.wingCenterGfx
          .poly([-5, 4, 5, 4, 7, 23, -4, 25])
          .fill({ color: darkenHex(pri, 0.74), alpha: 0.55 });
        this.wingCenterGfx
          .poly([-11, -2, 11, -2, 9, 5.5, -9, 5.5])
          .fill({ color: sec })
          .stroke({ color: darkenHex(sec, 0.45), width: 1.2 });
        break;
      }

      case 'royal_gold': {
        // Opulent Greed Dragon jeweled velvet-and-gold royal cape!
        const g = this.wingCenterGfx;
        g.poly([-15, -4, 15, -4, 24, 29, 12, 33, 0, 35, -12, 33, -24, 29])
          .fill({ color: darkenHex(pri, 0.85) })
          .stroke({ color: INK_WARM, width: 2.4 });
        // Rich inner crimson-gold royal drapery
        g.poly([-11, 0, 11, 0, 17, 27, 0, 31, -17, 27])
          .fill({ color: 0x991b1b, alpha: 0.88 })
          .stroke({ color: GOLD_RICH, width: 2.2 });
        // Thick gilded filigree lower trim
        g.moveTo(-22, 27.5)
          .lineTo(-11, 31.5)
          .lineTo(0, 33.5)
          .lineTo(11, 31.5)
          .lineTo(22, 27.5)
          .stroke({ color: GOLD_BRIGHT, width: 2.0, cap: 'round' });
        // Ornate shoulder mantle & treasure medallions
        g.poly([-15, -4, 15, -4, 13, 4, 0, 7, -13, 4])
          .fill({ color: GOLD_RICH })
          .stroke({ color: GOLD_DEEP, width: 1.5 });
        g.circle(-11, 21.5, 3.6).fill({ color: 0x10b981 }).stroke({ color: GOLD_BRIGHT, width: 1.5 });
        g.circle(0, 24.5, 4.4).fill({ color: 0x34d399 }).stroke({ color: GOLD_BRIGHT, width: 1.7 });
        g.circle(11, 21.5, 3.6).fill({ color: 0xf43f5e }).stroke({ color: GOLD_BRIGHT, width: 1.5 });
        g.circle(0, 23.6, 1.5).fill({ color: 0xffffff, alpha: 0.9 });
        break;
      }

      case 'thunder': {
        // Asgardian Storm-Indigo Battle Cape with gilded clasp & branching lightning veins
        const g = this.wingCenterGfx;
        g.poly([-14, -4, 14, -4, 25, 22, 13, 30, 5, 22, 0, 32, -5, 22, -14, 30, -24, 22])
          .fill({ color: darkenHex(pri, 0.72) })
          .stroke({ color: INK_DARK, width: 2.3 });
        g.poly([-11, -2, 11, -2, 19, 20, 0, 26, -19, 20])
          .fill({ color: pri, alpha: 0.85 })
          .stroke({ color: GOLD_RICH, width: 1.8 });
        // Crackling twin Nordic lightning bolts
        g.moveTo(-8, 1)
          .lineTo(-15, 11)
          .lineTo(-8, 13)
          .lineTo(-14, 24)
          .stroke({ color: 0xfacc15, width: 2.5, cap: 'round' });
        g.moveTo(-8, 1)
          .lineTo(-15, 11)
          .lineTo(-8, 13)
          .lineTo(-14, 24)
          .stroke({ color: 0xffffff, width: 1.0, cap: 'round' });
        g.moveTo(8, 1)
          .lineTo(15, 11)
          .lineTo(8, 13)
          .lineTo(14, 24)
          .stroke({ color: 0xfacc15, width: 2.5, cap: 'round' });
        g.moveTo(8, 1)
          .lineTo(15, 11)
          .lineTo(8, 13)
          .lineTo(14, 24)
          .stroke({ color: 0xffffff, width: 1.0, cap: 'round' });
        break;
      }

      case 'dragon': {
        // Flagship Proposal 1: 真龙炽焰双翼 — Massive articulated multi-ribbed fiery dragon wings!
        const drawDragonWing = (g: Graphics, dir: -1 | 1) => {
          // 1. Deep forged-ink scalloped outer membrane silhouette
          g.moveTo(0, 1)
            .lineTo(dir * 19, -22)
            .lineTo(dir * 45, -26)
            .quadraticCurveTo(dir * 38, -11, dir * 43, -2)
            .quadraticCurveTo(dir * 34, 3, dir * 36, 13)
            .quadraticCurveTo(dir * 25, 11, dir * 23, 21)
            .quadraticCurveTo(dir * 12, 12, dir * 8, 17)
            .quadraticCurveTo(dir * 4, 10, 0, 10)
            .closePath()
            .fill({ color: 0x991b1b, alpha: 0.96 })
            .stroke({ color: INK_WARM, width: 2.6 });

          // 2. Luminous molten-orange middle membrane glow (3 webbed panels)
          g.moveTo(dir * 3, 2)
            .lineTo(dir * 18, -17)
            .lineTo(dir * 41, -21)
            .quadraticCurveTo(dir * 34, -10, dir * 37, -3)
            .lineTo(dir * 28, 8)
            .lineTo(dir * 19, 14)
            .lineTo(dir * 8, 10)
            .closePath()
            .fill({ color: MAGMA_ORANGE, alpha: 0.86 });

          // 3. Hot translucent golden-amber fiery inner pockets near wing ribs
          g.poly([dir * 6, 1, dir * 18, -14, dir * 34, -16, dir * 28, -4, dir * 16, 4])
            .fill({ color: 0xfbbf24, alpha: 0.78 });
          g.poly([dir * 14, -10, dir * 29, -13, dir * 22, -4])
            .fill({ color: GOLD_BRIGHT, alpha: 0.62 });

          // 4. Articulated radiating finger-ribs (dark-obsidian with glowing molten rim)
          g.moveTo(dir * 19, -22).lineTo(dir * 43, -2)
            .stroke({ color: INK_WARM, width: 2.8, cap: 'round' });
          g.moveTo(dir * 19, -22).lineTo(dir * 43, -2)
            .stroke({ color: GOLD_RICH, width: 1.4, cap: 'round' });

          g.moveTo(dir * 19, -22).lineTo(dir * 36, 13)
            .stroke({ color: INK_WARM, width: 2.5, cap: 'round' });
          g.moveTo(dir * 19, -22).lineTo(dir * 36, 13)
            .stroke({ color: GOLD_RICH, width: 1.2, cap: 'round' });

          g.moveTo(dir * 16, -17).lineTo(dir * 23, 21)
            .stroke({ color: INK_WARM, width: 2.2, cap: 'round' });
          g.moveTo(dir * 16, -17).lineTo(dir * 23, 21)
            .stroke({ color: sec, width: 1.1, cap: 'round' });

          // 5. Heavy sculpted main leading wing-arm bone + sharp golden thumb-claw!
          g.moveTo(0, 1)
            .lineTo(dir * 19, -22)
            .lineTo(dir * 45, -26)
            .stroke({ color: INK_WARM, width: 5.0, cap: 'round' });
          g.moveTo(0, 1)
            .lineTo(dir * 19, -22)
            .lineTo(dir * 45, -26)
            .stroke({ color: GOLD_RICH, width: 2.8, cap: 'round' });
          g.moveTo(dir * 2, -1)
            .lineTo(dir * 19, -22)
            .lineTo(dir * 43, -25.5)
            .stroke({ color: GOLD_BRIGHT, width: 1.2, cap: 'round' });

          // Upper dragon wing elbow claw spike
          g.poly([dir * 17, -21, dir * 21, -31, dir * 24, -22])
            .fill({ color: BONE_IVORY })
            .stroke({ color: INK_WARM, width: 1.6 });
        };
        drawDragonWing(this.wingLeftGfx, -1);
        drawDragonWing(this.wingRightGfx, 1);
        break;
      }

      case 'cyber': {
        // Astral Saber 6pc: Multi-feather vivid holographic cyber light-wings!
        const drawCyberWing = (g: Graphics, dir: -1 | 1) => {
          // Dark-titanium sculpted mechanical wing strut + glowing cyan emitter vent
          g.poly([0, -3, dir * 11, -13, dir * 16, -6, dir * 11, 5, dir * 2, 7])
            .fill({ color: 0x0f172a })
            .stroke({ color: INK_DARK, width: 2.0 });
          g.poly([dir * 3, -2, dir * 10, -9, dir * 13, -5, dir * 6, 3])
            .fill({ color: 0x1e293b })
            .stroke({ color: glow, width: 1.4 });
          g.circle(dir * 8, -3, 2.2).fill({ color: 0xffffff });

          // 4 sweeping holographic photon feather blades (alternating cyan & magenta)
          const blades = [
            { x0: 9, y0: -14, x1: 48, y1: -26, x2: 39, y2: -13, col: glow, core: 0xffffff },
            { x0: 12, y0: -6, x1: 45, y1: -11, x2: 36, y2: -1, col: sec, core: 0xf5d0fe },
            { x0: 11, y0: 2, x1: 39, y1: 4, x2: 30, y2: 12, col: glow, core: 0xe0f2fe },
            { x0: 8, y0: 8, x1: 29, y1: 14, x2: 20, y2: 21, col: sec, core: 0xffffff },
          ];
          for (const b of blades) {
            g.poly([dir * b.x0, b.y0, dir * b.x1, b.y1, dir * b.x2, b.y2])
              .fill({ color: b.col, alpha: 0.78 })
              .stroke({ color: 0xffffff, width: 1.3, alpha: 0.92 });
            g.moveTo(dir * (b.x0 + 3), (b.y0 + b.y2) * 0.5)
              .lineTo(dir * (b.x1 - 4), b.y1 + 1.5)
              .stroke({ color: b.core, width: 1.2, alpha: 0.9, cap: 'round' });
          }
        };
        drawCyberWing(this.wingLeftGfx, -1);
        drawCyberWing(this.wingRightGfx, 1);
        break;
      }

      case 'lotus': {
        // Celestial Lotus 6pc: 九剑八卦光轮 — Radiant multi-ring golden-jade Bagua sword halo!
        const g = this.wingCenterGfx;
        // Soft jade halo ring + forged gold outer/inner rings
        g.circle(0, 0, 29).stroke({ color: glow, width: 4.0, alpha: 0.55 });
        g.circle(0, 0, 27).stroke({ color: GOLD_RICH, width: 2.4, alpha: 0.95 });
        g.circle(0, 0, 21).stroke({ color: GOLD_BRIGHT, width: 1.6, alpha: 0.92 });
        g.circle(0, 0, 17).stroke({ color: glow, width: 1.4, alpha: 0.75 });

        // 8-Trigram (Bagua) golden rune dashes + 8 detailed radiant floating immortal swords!
        const swords = 8;
        for (let i = 0; i < swords; i++) {
          const a = (i / swords) * TWO_PI;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          const px = -sa;
          const py = ca;

          // Trigram tangential bar between rings
          const rTri = 24;
          g.moveTo(ca * rTri - px * 3.8, sa * rTri - py * 3.8)
            .lineTo(ca * rTri + px * 3.8, sa * rTri + py * 3.8)
            .stroke({ color: GOLD_BRIGHT, width: 1.6, alpha: 0.9 });

          // Radiant mini immortal sword pointing outward
          const rHilt = 18.5;
          const rGuard = 22.5;
          const rTip = 39.5;
          // Golden crossguard
          g.moveTo(ca * rGuard - px * 4.2, sa * rGuard - py * 4.2)
            .lineTo(ca * rGuard + px * 4.2, sa * rGuard + py * 4.2)
            .stroke({ color: GOLD_RICH, width: 2.0, cap: 'round' });
          // Hilt
          g.moveTo(ca * rHilt, sa * rHilt)
            .lineTo(ca * rGuard, sa * rGuard)
            .stroke({ color: GOLD_DEEP, width: 2.0 });
          // Glowing celadon-gold sword blade
          g.poly([
            ca * rTip,
            sa * rTip,
            ca * (rGuard + 4) + px * 2.9,
            sa * (rGuard + 4) + py * 2.9,
            ca * rGuard,
            sa * rGuard,
            ca * (rGuard + 4) - px * 2.9,
            sa * (rGuard + 4) - py * 2.9,
          ])
            .fill({ color: i % 2 === 0 ? glow : GOLD_BRIGHT, alpha: 0.95 })
            .stroke({ color: INK_DARK, width: 0.9, alpha: 0.7 });
          // Pure white razor spine
          g.moveTo(ca * (rGuard + 1), sa * (rGuard + 1))
            .lineTo(ca * (rTip - 2.5), sa * (rTip - 2.5))
            .stroke({ color: 0xffffff, width: 1.3, alpha: 0.96 });
        }
        break;
      }

      case 'abyss': {
        // Tattered shadowy obsidian-violet demon-reaper wings with crimson-violet rim
        const drawAbyssWing = (g: Graphics, dir: -1 | 1) => {
          g.moveTo(0, -1)
            .lineTo(dir * 18, -21)
            .lineTo(dir * 42, -18)
            .quadraticCurveTo(dir * 33, -7, dir * 37, 5)
            .quadraticCurveTo(dir * 26, 7, dir * 28, 17)
            .quadraticCurveTo(dir * 16, 11, dir * 13, 23)
            .lineTo(0, 11)
            .closePath()
            .fill({ color: 0x160b24, alpha: 0.96 })
            .stroke({ color: glow, width: 2.0 });
          g.poly([dir * 5, 0, dir * 22, -13, dir * 32, -11, dir * 24, 3])
            .fill({ color: 0x3b0764, alpha: 0.7 });
          g.moveTo(0, -1)
            .lineTo(dir * 18, -21)
            .lineTo(dir * 42, -18)
            .stroke({ color: sec, width: 2.0, cap: 'round' });
        };
        drawAbyssWing(this.wingLeftGfx, -1);
        drawAbyssWing(this.wingRightGfx, 1);
        break;
      }

      case 'angel': {
        // Layered luminous feathered wings with gold spine & bright highlights
        const drawFeatherWing = (g: Graphics, dir: -1 | 1) => {
          g.poly([
            0, -2,
            dir * 17, -20,
            dir * 40, -18,
            dir * 35, -5,
            dir * 38, 4,
            dir * 27, 11,
            dir * 26, 19,
            dir * 11, 14,
            0, 9,
          ])
            .fill({ color: lightenHex(pri, 0.28), alpha: 0.96 })
            .stroke({ color: INK_DARK, width: 2.0 });
          g.poly([dir * 6, -1, dir * 28, -13, dir * 24, 5, dir * 10, 7])
            .fill({ color: 0xffffff, alpha: 0.65 });
          g.moveTo(0, -2)
            .lineTo(dir * 17, -20)
            .lineTo(dir * 39, -18)
            .stroke({ color: GOLD_BRIGHT, width: 2.2, cap: 'round' });
        };
        drawFeatherWing(this.wingLeftGfx, -1);
        drawFeatherWing(this.wingRightGfx, 1);
        break;
      }
    }
  }

  private rebuildOffhand(): void {
    const v = this.visuals;
    const item = v.offhand;
    const g = this.offhandGfx;
    g.clear();
    this.offhandGlow.visible = false;

    if (!item || v.offhandKind === 'none') return;

    const pri = item.visual.primaryColor;
    const sec = item.visual.secondaryColor;
    const glow = item.visual.glowColor;
    const glowStrength = Math.max(item.visual.glowIntensity, RARITY_CONFIG[item.rarity].paperDollGlow);

    if (glowStrength >= 0.3) {
      this.offhandGlow.visible = true;
      this.offhandGlow.tint = glow;
      this.offhandGlow.scale.set(0.4 + glowStrength * 0.16);
      this.offhandGlow.alpha = 0.48 + glowStrength * 0.2;
    }

    switch (v.offhandKind) {
      case 'round_shield': {
        g.circle(0, 0, 12.2)
          .fill({ color: pri })
          .stroke({ color: INK_DARK, width: 2.2 });
        g.circle(0, 0, 9.6)
          .fill({ color: darkenHex(pri, 0.8) })
          .stroke({ color: sec, width: 2.0 });
        g.moveTo(Math.cos(-Math.PI * 0.85) * 7.6, Math.sin(-Math.PI * 0.85) * 7.6)
          .arc(0, 0, 7.6, -Math.PI * 0.85, -Math.PI * 0.15)
          .stroke({ color: 0xffffff, width: 1.4, alpha: 0.55 });
        g.circle(0, 0, 4.2)
          .fill({ color: glowStrength > 0.3 ? glow : sec })
          .stroke({ color: INK_DARK, width: 1.2 });
        g.circle(-1.2, -1.2, 1.3).fill({ color: 0xffffff, alpha: 0.85 });
        break;
      }

      case 'dragon_tower': {
        // Proposal 1 Flagship: 龙骨燃血塔盾 — Sculpted dragon-bone horned tower shield with burning crest!
        // Dark obsidian-crimson forged body
        g.poly([
          -12, -15,
          -6, -21,
          0, -18,
          6, -21,
          12, -15,
          13.5, 4,
          7, 14,
          0, 21,
          -7, 14,
          -13.5, 4,
        ])
          .fill({ color: 0x1c0c0a })
          .stroke({ color: INK_WARM, width: 2.6 });

        // Carved ivory-gold dragon-bone outer brow & spiky jaw frame
        g.poly([
          -11.5, -14,
          -6.5, -20.5,
          0, -16.5,
          6.5, -20.5,
          11.5, -14,
          12.5, 3,
          0, 19.5,
          -12.5, 3,
        ])
          .fill({ color: darkenHex(pri, 0.72) })
          .stroke({ color: BONE_IVORY, width: 2.4 });

        // Gold sculpted cheek ridges flanking upper shield
        g.poly([-12, -13, -15, -19, -7, -18, -8, -9])
          .fill({ color: GOLD_RICH })
          .stroke({ color: INK_WARM, width: 1.5 });
        g.poly([12, -13, 15, -19, 7, -18, 8, -9])
          .fill({ color: GOLD_RICH })
          .stroke({ color: INK_WARM, width: 1.5 });

        // Burning molten magma cracks across dark shield face
        g.moveTo(-7, -10).lineTo(-3, -3).lineTo(-8, 4)
          .stroke({ color: MAGMA_ORANGE, width: 2.0, cap: 'round' });
        g.moveTo(7, -10).lineTo(3, -3).lineTo(8, 4)
          .stroke({ color: MAGMA_ORANGE, width: 2.0, cap: 'round' });
        g.moveTo(0, 7).lineTo(0, 15)
          .stroke({ color: GOLD_BRIGHT, width: 2.0, cap: 'round' });

        // Sculpted blazing dragon-crest emblem at center
        g.poly([0, -11, 6.5, -2, 4, 8, 0, 12, -4, 8, -6.5, -2])
          .fill({ color: glow })
          .stroke({ color: GOLD_BRIGHT, width: 1.5 });
        g.poly([0, -7, 3.5, -1, 0, 7, -3.5, -1])
          .fill({ color: MAGMA_CORE, alpha: 0.96 });
        break;
      }

      case 'holo_shield': {
        // Astral Saber 6pc: Crisp hexagonal glowing refractive energy shield!
        const outer: number[] = [];
        const mid: number[] = [];
        const inner: number[] = [];
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TWO_PI - Math.PI * 0.5;
          outer.push(Math.cos(a) * 15, Math.sin(a) * 17.5);
          mid.push(Math.cos(a) * 11, Math.sin(a) * 12.8);
          inner.push(Math.cos(a) * 6, Math.sin(a) * 7);
        }
        g.poly(outer)
          .fill({ color: glow, alpha: 0.32 })
          .stroke({ color: 0xffffff, width: 2.2, alpha: 0.96 });
        g.poly(mid)
          .fill({ color: sec, alpha: 0.24 })
          .stroke({ color: glow, width: 1.5, alpha: 0.92 });
        // Refractive radial facets
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TWO_PI - Math.PI * 0.5;
          g.moveTo(Math.cos(a) * 6, Math.sin(a) * 7)
            .lineTo(Math.cos(a) * 15, Math.sin(a) * 17.5)
            .stroke({ color: 0xffffff, width: 1.0, alpha: 0.65 });
        }
        // Central dark-titanium holo emitter hub
        g.poly(inner)
          .fill({ color: 0x0f172a, alpha: 0.9 })
          .stroke({ color: sec, width: 1.6 });
        g.circle(0, 0, 2.8).fill({ color: 0xffffff });
        break;
      }

      case 'spellbook': {
        // Hovering gilded ancient grimoire with open parchment pages & floating rune diamond
        g.poly([-14, -7.5, -1, -5.5, -1, 10, -13, 8])
          .fill({ color: 0xfef3c7 })
          .stroke({ color: pri, width: 2.4 });
        g.poly([14, -7.5, 1, -5.5, 1, 10, 13, 8])
          .fill({ color: 0xfef3c7 })
          .stroke({ color: pri, width: 2.4 });
        // Spine & rune script lines
        g.moveTo(0, -6).lineTo(0, 10).stroke({ color: GOLD_RICH, width: 2.0 });
        g.moveTo(-10, -3).lineTo(-4, -2).moveTo(-10, 1).lineTo(-4, 2)
          .moveTo(4, -2).lineTo(10, -3).moveTo(4, 2).lineTo(10, 1)
          .stroke({ color: darkenHex(pri, 0.65), width: 1.1, alpha: 0.75 });
        // Levitating arcane gem above open pages
        g.poly([0, -18, 4.2, -12, 0, -6.5, -4.2, -12])
          .fill({ color: glow })
          .stroke({ color: 0xffffff, width: 1.2 });
        g.circle(0, -12, 1.8).fill({ color: 0xffffff });
        break;
      }

      case 'sword_case': {
        // Celestial Lotus 6pc: 九霄悬浮剑匣 — Ornate open floating jade-gold sword case emitting rays!
        // Radiant jade rays fanning upward from open case
        g.poly([-7, -12, -12, -26, -3, -24, 0, -28, 3, -24, 12, -26, 7, -12])
          .fill({ color: glow, alpha: 0.36 });
        // Carved hexagonal celadon-gold case body
        g.poly([-7, -12, 7, -12, 8.5, 11, 0, 17, -8.5, 11])
          .fill({ color: darkenHex(pri, 0.62) })
          .stroke({ color: INK_DARK, width: 2.2 });
        g.poly([-5.5, -10.5, 5.5, -10.5, 6.8, 9.5, 0, 14.5, -6.8, 9.5])
          .fill({ color: pri })
          .stroke({ color: GOLD_RICH, width: 1.7 });
        // Central golden lotus medallion
        g.circle(0, 1, 3.6).fill({ color: GOLD_BRIGHT }).stroke({ color: GOLD_DEEP, width: 1.1 });
        g.circle(0, 1, 1.8).fill({ color: glow });

        // 5 gleaming mini immortal sword hilts peeking out in a graceful fan!
        const hilts = [
          { x: -5.5, dx: -3.2, len: 9 },
          { x: -2.8, dx: -1.4, len: 11 },
          { x: 0, dx: 0, len: 13 },
          { x: 2.8, dx: 1.4, len: 11 },
          { x: 5.5, dx: 3.2, len: 9 },
        ];
        for (const h of hilts) {
          g.moveTo(h.x, -12)
            .lineTo(h.x + h.dx, -12 - h.len)
            .stroke({ color: 0xffffff, width: 2.0, cap: 'round' });
          g.moveTo(h.x + h.dx * 0.55 - 2.3, -12 - h.len * 0.55)
            .lineTo(h.x + h.dx * 0.55 + 2.3, -12 - h.len * 0.55)
            .stroke({ color: GOLD_BRIGHT, width: 1.7, cap: 'round' });
        }
        break;
      }

      case 'dagger': {
        g.poly([0, -17, 4.4, -2, 0, 5, -4.4, -2])
          .fill({ color: glowStrength > 0.35 ? lightenHex(pri, 0.5) : pri })
          .stroke({ color: INK_DARK, width: 1.8 });
        g.moveTo(0, -14).lineTo(0, 2).stroke({ color: 0xffffff, width: 1.4, alpha: 0.9 });
        g.roundRect(-6, 3, 12, 3.2, 1.2).fill({ color: GOLD_RICH }).stroke({ color: INK_DARK, width: 1.1 });
        g.roundRect(-2.2, 6, 4.4, 6.5, 1.2).fill({ color: 0x1e293b }).stroke({ color: sec, width: 1.0 });
        break;
      }
    }
  }

  private rebuildBoots(): void {
    const v = this.visuals;
    const item = v.boots;
    const pri = item?.visual.primaryColor ?? 0x475569;
    const sec = item?.visual.secondaryColor ?? 0x94a3b8;
    const glow = item?.visual.glowColor ?? 0x38bdf8;
    const showBootGlow =
      v.bootsKind === 'dragon' ||
      v.bootsKind === 'cyber' ||
      v.bootsKind === 'cloud' ||
      v.bootsKind === 'ghost_fire' ||
      (item !== null && RARITY_RANK[item.rarity] >= RARITY_RANK.purple);

    this.leftBootGlow.visible = showBootGlow;
    this.rightBootGlow.visible = showBootGlow;
    if (showBootGlow) {
      this.leftBootGlow.tint = glow;
      this.rightBootGlow.tint = glow;
      this.leftBootGlow.scale.set(0.28, 0.18);
      this.rightBootGlow.scale.set(0.28, 0.18);
      this.leftBootGlow.alpha = 0.78;
      this.rightBootGlow.alpha = 0.78;
    }

    const drawBoot = (g: Graphics) => {
      g.clear();
      // Armored upper thigh / cuisse with crisp ink outline
      g.roundRect(-4.6, -0.5, 9.2, 8.2, 3)
        .fill({ color: 0x1a1e2e })
        .stroke({ color: INK_DARK, width: 1.6 });

      // Main sculpted greave & armored boot body
      g.roundRect(-5.6, 5.2, 12.2, 9.4, 3.4)
        .fill({ color: pri })
        .stroke({ color: INK_DARK, width: 1.9 });

      // Metallic bevel highlight on toe-cap
      g.roundRect(-2.5, 7.2, 7.6, 3.2, 1.6)
        .fill({ color: lightenHex(pri, 0.25), alpha: 0.72 });

      // Sculpted knee-guard / boot cuff
      g.roundRect(-5.8, 3.8, 11.6, 3.8, 1.6)
        .fill({ color: sec })
        .stroke({ color: INK_DARK, width: 1.4 });

      if (v.bootsKind === 'dragon') {
        // Molten-trimmed dragon greaves with gold knee diamond & lava sole crack
        g.poly([0, 1.5, 3.8, 5.2, 0, 8.6, -3.8, 5.2])
          .fill({ color: GOLD_RICH })
          .stroke({ color: INK_WARM, width: 1.3 });
        g.poly([4.5, 6.2, 8.8, 9.5, 4.8, 12.6])
          .fill({ color: GOLD_BRIGHT })
          .stroke({ color: INK_WARM, width: 1.1 });
        g.roundRect(-4.8, 12.4, 10.6, 2.6, 1.2).fill({ color: MAGMA_ORANGE });
        g.roundRect(-3.0, 13.0, 7.0, 1.2, 0.6).fill({ color: MAGMA_CORE });
      } else if (v.bootsKind === 'cyber') {
        // Anti-gravity thruster greaves with cyan knee bar & plasma hover jet
        g.roundRect(-3.8, 4.8, 7.6, 2.0, 1).fill({ color: 0x00f5ff });
        g.roundRect(-4.6, 12.4, 10.2, 2.6, 1).fill({ color: 0x00f5ff });
        g.poly([-2.4, 14.8, 3.4, 14.8, 0.5, 20.5]).fill({ color: 0x00f5ff, alpha: 0.72 });
        g.poly([-1.2, 14.8, 2.2, 14.8, 0.5, 18.6]).fill({ color: 0xffffff, alpha: 0.96 });
      } else if (v.bootsKind === 'cloud') {
        // Auspicious jade-gold cloud puffs at ankle
        g.circle(-5.0, 7.0, 3.2).fill({ color: 0xf0fdfa }).stroke({ color: glow, width: 1.1 });
        g.circle(-2.2, 5.8, 2.5).fill({ color: 0xffffff });
        g.circle(5.5, 7.2, 2.8).fill({ color: GOLD_BRIGHT }).stroke({ color: GOLD_DEEP, width: 1.0 });
      } else if (v.bootsKind === 'ghost_fire') {
        // Pointed bone-spur + rising spectral ghost-fire wisp
        g.poly([-5.2, 7, -9.5, 0.5, -4.2, 3.5, -1.8, -1, -1.5, 5.5])
          .fill({ color: glow, alpha: 0.92 });
        g.poly([-5, 6.2, -7.2, 2.5, -3.4, 4.6]).fill({ color: sec, alpha: 0.9 });
      } else if (v.bootsKind === 'gold' || v.bootsKind === 'iron') {
        g.circle(0.4, 5.6, 2.2).fill({ color: v.bootsKind === 'gold' ? GOLD_BRIGHT : 0xe2e8f0 });
      }
    };

    drawBoot(this.leftLegGfx);
    drawBoot(this.rightLegGfx);
  }

  private rebuildTorso(): void {
    const v = this.visuals;
    const item = v.armor;
    const g = this.torsoGfx;
    const pulse = this.armorPulseGfx;
    g.clear();
    pulse.clear();
    this.armorCoreGlow.visible = false;

    const pri = item?.visual.primaryColor ?? 0x3b82f6;
    const sec = item?.visual.secondaryColor ?? 0x94a3b8;
    const glow = item?.visual.glowColor ?? 0x38bdf8;

    // Base chibi torso chassis with bold dark-ink outline
    g.roundRect(-12.5, -11.5, 25, 22.5, 6)
      .fill({ color: pri })
      .stroke({ color: INK_DARK, width: 2.2 });

    // Subtle upper metallic chest bevel highlight
    g.roundRect(-9.5, -9.5, 19, 6.5, 3)
      .fill({ color: lightenHex(pri, 0.18), alpha: 0.45 });

    // Armored waist belt + ornate buckle + subtle battle tasset tabard
    g.roundRect(-13, 5.2, 26, 4.8, 2)
      .fill({ color: darkenHex(sec, 0.65) })
      .stroke({ color: INK_DARK, width: 1.5 });
    g.poly([-5, 9.2, 5, 9.2, 3.6, 14.8, 0, 16.5, -3.6, 14.8])
      .fill({ color: darkenHex(pri, 0.72) })
      .stroke({ color: GOLD_RICH, width: 1.3 });
    g.roundRect(-3.6, 4.6, 7.2, 5.8, 1.5)
      .fill({ color: GOLD_RICH })
      .stroke({ color: INK_WARM, width: 1.3 });
    g.circle(0, 7.5, 1.4).fill({ color: GOLD_BRIGHT });

    switch (v.armorKind) {
      case 'base':
      case 'cloth': {
        // Tunic V-collar + stitched leather pauldrons
        g.poly([-6.5, -11.5, 0, -3.5, 6.5, -11.5])
          .fill({ color: sec })
          .stroke({ color: INK_DARK, width: 1.3 });
        g.circle(-13, -7, 5.2).fill({ color: sec }).stroke({ color: INK_DARK, width: 1.7 });
        g.circle(13, -7, 5.2).fill({ color: sec }).stroke({ color: INK_DARK, width: 1.7 });
        break;
      }

      case 'plate':
      case 'gold': {
        // Forged knight breastplate bevel + layered rounded pauldrons
        g.poly([-10, -9.5, 10, -9.5, 7, 4.5, -7, 4.5])
          .fill({ color: lightenHex(pri, 0.16) })
          .stroke({ color: sec, width: 1.8 });
        g.moveTo(0, -9).lineTo(0, 4).stroke({ color: darkenHex(pri, 0.55), width: 1.3 });
        g.ellipse(-14.5, -7, 7.4, 5.8).fill({ color: sec }).stroke({ color: INK_DARK, width: 1.8 });
        g.ellipse(14.5, -7, 7.4, 5.8).fill({ color: sec }).stroke({ color: INK_DARK, width: 1.8 });
        g.ellipse(-14.5, -8.5, 4.2, 2.0).fill({ color: 0xffffff, alpha: 0.35 });
        g.ellipse(14.5, -8.5, 4.2, 2.0).fill({ color: 0xffffff, alpha: 0.35 });
        if (v.armorKind === 'gold') {
          g.poly([0, -7, 4.5, -2.5, 0, 2, -4.5, -2.5])
            .fill({ color: 0x34d399 })
            .stroke({ color: GOLD_BRIGHT, width: 1.5 });
        }
        break;
      }

      case 'dragon': {
        // Proposal 1 Flagship: 赤红龙鳞重甲 — Layered obsidian-crimson scale plate + gold filigree + spiked dragon pauldrons!
        // Dark obsidian inner scale vest with gold V-filigree breastplate
        g.poly([-11, -10, 11, -10, 8.8, 4.5, 0, 6.2, -8.8, 4.5])
          .fill({ color: 0x260c0c })
          .stroke({ color: GOLD_RICH, width: 2.0 });
        // Layered dragon-scale V-ribs
        g.moveTo(-8.5, -6).lineTo(0, -1.5).lineTo(8.5, -6)
          .stroke({ color: 0xb91c1c, width: 2.4 });
        g.moveTo(-7.5, -1.5).lineTo(0, 3.0).lineTo(7.5, -1.5)
          .stroke({ color: GOLD_RICH, width: 1.6 });

        // Massive sculpted spiked dragon pauldrons (dark crimson + beveled gold rim + upward horns!)
        for (const dir of [-1, 1] as const) {
          // Upward gold shoulder spike
          g.poly([dir * 14, -12, dir * 24, -20.5, dir * 20, -10])
            .fill({ color: GOLD_RICH })
            .stroke({ color: INK_WARM, width: 1.6 });
          // Layered armored pauldron plate
          g.poly([dir * 9.5, -11.5, dir * 23, -15.5, dir * 22.5, -3.5, dir * 13, 0, dir * 9.5, -2.5])
            .fill({ color: 0x7f1d1d })
            .stroke({ color: INK_WARM, width: 2.2 });
          g.poly([dir * 11, -10, dir * 20.5, -13, dir * 20, -5, dir * 12, -2.5])
            .fill({ color: pri })
            .stroke({ color: GOLD_RICH, width: 1.7 });
          // Specular gold trim gleam
          g.moveTo(dir * 12, -10.5).lineTo(dir * 20, -13.2)
            .stroke({ color: GOLD_BRIGHT, width: 1.2, cap: 'round' });
        }

        // Blazing molten magma chest heart & glowing shoulder magma veins!
        g.poly([0, -8.8, 5.2, -2.5, 0, 3.8, -5.2, -2.5])
          .fill({ color: MAGMA_ORANGE })
          .stroke({ color: GOLD_BRIGHT, width: 1.3 });
        g.poly([0, -5.6, 2.8, -2.5, 0, 0.8, -2.8, -2.5]).fill({ color: MAGMA_CORE });

        // Pulsing additive magma cracks on chest & pauldrons
        pulse.poly([0, -8.8, 5.4, -2.5, 0, 4.0, -5.4, -2.5]).fill({ color: GOLD_BRIGHT, alpha: 0.92 });
        pulse.moveTo(-20, -12.5).lineTo(-13, -5).moveTo(20, -12.5).lineTo(13, -5)
          .stroke({ color: MAGMA_ORANGE, width: 2.5, cap: 'round' });
        pulse.moveTo(-7.5, -6).lineTo(0, -1.5).lineTo(7.5, -6)
          .stroke({ color: glow, width: 1.8, cap: 'round' });
        break;
      }

      case 'cyber': {
        // Astral Saber 6pc: 零式能量脉冲甲 — Dark-titanium mecha plates + cyan/magenta conduits + arc reactor!
        g.poly([-11.5, -10.5, 11.5, -10.5, 9.2, 4.5, -9.2, 4.5])
          .fill({ color: 0x0b1222 })
          .stroke({ color: glow, width: 1.9 });
        // Chamfered chest panel lines
        g.moveTo(-9, -7).lineTo(-4.5, -3).lineTo(-9, 1.5)
          .moveTo(9, -7).lineTo(4.5, -3).lineTo(9, 1.5)
          .stroke({ color: sec, width: 1.5, cap: 'round' });
        // Swept mecha shoulder pauldrons
        for (const dir of [-1, 1] as const) {
          g.poly([dir * 10, -11.5, dir * 23, -15, dir * 19.5, -3, dir * 10, -3.5])
            .fill({ color: 0x111c33 })
            .stroke({ color: INK_DARK, width: 2.0 });
          g.moveTo(dir * 11, -10.5).lineTo(dir * 21.5, -13.6)
            .stroke({ color: glow, width: 2.0, cap: 'round' });
          g.moveTo(dir * 12, -5.5).lineTo(dir * 18.5, -4.5)
            .stroke({ color: sec, width: 1.5, cap: 'round' });
        }
        // Arc reactor core
        g.circle(0, -3, 4.6).fill({ color: glow }).stroke({ color: 0xffffff, width: 1.2 });
        g.circle(0, -3, 2.2).fill({ color: 0xffffff });
        pulse.circle(0, -3, 6.2).stroke({ color: glow, width: 2.2 });
        pulse.moveTo(-18, -11.5).lineTo(-12, -5.5).moveTo(18, -11.5).lineTo(12, -5.5)
          .stroke({ color: glow, width: 1.8, cap: 'round' });
        break;
      }

      case 'lotus': {
        // Celestial Lotus 6pc: 流云太极仙甲 — Layered jade-gold immortal robe + cloud-scroll pauldrons + Taiji medallion!
        g.poly([-12.5, -10.5, 12.5, -10.5, 16, 13, 0, 15.5, -16, 13])
          .fill({ color: pri })
          .stroke({ color: INK_DARK, width: 2.1 });
        // Flowing diagonal gold-trimmed immortal robe lapel
        g.poly([-10, -10.5, 2, -10.5, 10, 6, -4, 6])
          .fill({ color: lightenHex(pri, 0.14) })
          .stroke({ color: GOLD_BRIGHT, width: 1.8 });
        g.moveTo(-7.5, -10).lineTo(6.5, 5.5).stroke({ color: GOLD_BRIGHT, width: 2.2 });
        // Upturned auspicious cloud-scroll golden pauldrons
        for (const dir of [-1, 1] as const) {
          g.poly([dir * 10.5, -10.5, dir * 21.5, -16.5, dir * 18.5, -4.5, dir * 10, -3.5])
            .fill({ color: GOLD_RICH })
            .stroke({ color: INK_DARK, width: 1.7 });
          g.poly([dir * 12, -9.5, dir * 19, -13.5, dir * 17, -6, dir * 11.5, -5.5])
            .fill({ color: glow, alpha: 0.78 });
        }
        // Jade-gold Taiji / Lotus chest medallion
        g.circle(0, -2.5, 4.5).fill({ color: GOLD_BRIGHT }).stroke({ color: GOLD_DEEP, width: 1.2 });
        g.moveTo(0, -6)
          .arc(0, -2.5, 3.5, -Math.PI * 0.5, Math.PI * 0.5)
          .closePath()
          .fill({ color: glow });
        g.circle(0, -4.1, 1.0).fill({ color: 0xffffff });
        g.circle(0, -0.9, 1.0).fill({ color: GOLD_DEEP });
        pulse.circle(0, -2.5, 5.8).stroke({ color: glow, width: 2.0 });
        break;
      }

      case 'thunder': {
        // Asgard Thunder: Royal-indigo Norse cuirass + gold medallions + lightning bolt inlay
        g.poly([-10.5, -9.5, 10.5, -9.5, 8.5, 4.5, -8.5, 4.5])
          .fill({ color: pri })
          .stroke({ color: GOLD_RICH, width: 2.0 });
        for (const dir of [-1, 1] as const) {
          g.poly([dir * 10, -11.5, dir * 22, -16, dir * 19.5, -3.5, dir * 10, -3])
            .fill({ color: GOLD_RICH })
            .stroke({ color: INK_DARK, width: 1.9 });
          g.poly([dir * 11.5, -9.5, dir * 19, -13, dir * 17, -5.5, dir * 11.5, -5])
            .fill({ color: 0x312e81 });
          g.circle(dir * 5.2, -5.5, 2.2).fill({ color: GOLD_BRIGHT }).stroke({ color: GOLD_DEEP, width: 1.0 });
        }
        g.moveTo(-2.5, -8).lineTo(2.5, -2.5).lineTo(-1.8, -1.5).lineTo(3, 4)
          .stroke({ color: GOLD_BRIGHT, width: 2.5, cap: 'round' });
        pulse.circle(0, -2, 6.5).fill({ color: glow, alpha: 0.62 });
        break;
      }

      case 'abyss': {
        // Abyss Reaper: Jagged obsidian-violet shadow plate + cruel spiked pauldrons + crimson soul core
        g.poly([-11, -9.5, 11, -9.5, 9, 5, -9, 5])
          .fill({ color: 0x160a24 })
          .stroke({ color: glow, width: 1.9 });
        for (const dir of [-1, 1] as const) {
          g.poly([dir * 10, -10.5, dir * 23, -17.5, dir * 19, -2.5, dir * 10, -3])
            .fill({ color: pri })
            .stroke({ color: INK_DARK, width: 2.0 });
          g.moveTo(dir * 11, -9.5).lineTo(dir * 21.5, -15.5)
            .stroke({ color: sec, width: 1.6, cap: 'round' });
        }
        g.poly([0, -7.8, 4.4, -2.2, 0, 3.6, -4.4, -2.2])
          .fill({ color: sec })
          .stroke({ color: 0xffffff, width: 1.1 });
        pulse.poly([0, -7.8, 4.8, -2.2, 0, 3.8, -4.8, -2.2]).fill({ color: glow, alpha: 0.82 });
        break;
      }
    }

    if (v.hasArmorPulse) {
      this.armorCoreGlow.visible = true;
      this.armorCoreGlow.tint = glow;
      this.armorCoreGlow.scale.set(0.48);
    }
  }

  private rebuildHelmet(): void {
    const v = this.visuals;
    const item = v.helmet;
    const g = this.helmetGfx;
    const eyes = this.eyeGlowGfx;
    g.clear();
    eyes.clear();
    this.helmetAuraGlow.visible = false;

    if (!item || v.helmetKind === 'none') return;

    const pri = item.visual.primaryColor;
    const sec = item.visual.secondaryColor;
    const glow = item.visual.glowColor;

    switch (v.helmetKind) {
      case 'leather': {
        g.moveTo(-15.4, -2)
          .arc(0, -2, 15.4, Math.PI, 0)
          .closePath()
          .fill({ color: pri })
          .stroke({ color: INK_DARK, width: 2.0 });
        g.roundRect(-15.8, -5.2, 31.6, 4.8, 2)
          .fill({ color: sec })
          .stroke({ color: INK_DARK, width: 1.3 });
        g.roundRect(-3.2, -5.5, 6.4, 5.2, 1.2).fill({ color: GOLD_RICH });
        break;
      }

      case 'iron': {
        g.moveTo(Math.cos(Math.PI * 0.94) * 16.2, -1 + Math.sin(Math.PI * 0.94) * 16.2)
          .arc(0, -1, 16.2, Math.PI * 0.94, Math.PI * 0.06)
          .lineTo(15.2, 5.5)
          .lineTo(7, 8)
          .lineTo(-7, 8)
          .lineTo(-15.2, 5.5)
          .closePath()
          .fill({ color: pri })
          .stroke({ color: INK_DARK, width: 2.1 });
        // Metallic crown highlight + knight visor slit + flowing plume
        g.moveTo(Math.cos(Math.PI * 1.18) * 13.5, -3 + Math.sin(Math.PI * 1.18) * 13.5)
          .arc(0, -3, 13.5, Math.PI * 1.18, Math.PI * 1.82)
          .stroke({ color: 0xffffff, width: 1.6, alpha: 0.55 });
        g.roundRect(-10.5, -2, 22, 5.8, 2.2)
          .fill({ color: 0x0b1020 })
          .stroke({ color: GOLD_RICH, width: 1.2 });
        g.poly([-2, -16.5, 2, -26.5, 9.5, -19.5, 3.5, -15.5])
          .fill({ color: sec })
          .stroke({ color: INK_DARK, width: 1.4 });
        break;
      }

      case 'dragon': {
        // Proposal 1 Flagship: 炎皇龙角冠 — Sculpted sweeping crimson-gold dragon-horned crown helm!
        // Dark-crimson forged dome with gold filigree cheek-guards & shadowed visor brow
        g.moveTo(Math.cos(Math.PI * 0.98) * 16.4, -2 + Math.sin(Math.PI * 0.98) * 16.4)
          .arc(0, -2, 16.4, Math.PI * 0.98, Math.PI * 0.02)
          .lineTo(16, 4.5)
          .lineTo(11, 9.5)
          .lineTo(7, 4.5)
          .lineTo(-7, 4.5)
          .lineTo(-11, 9.5)
          .lineTo(-16, 4.5)
          .closePath()
          .fill({ color: 0x7f1d1d })
          .stroke({ color: INK_WARM, width: 2.4 });

        // Shadowed fierce brow-visor recess
        g.poly([-12.5, -3.5, 0, -1.0, 12.5, -3.5, 11.5, 4.8, 0, 3.2, -11.5, 4.8])
          .fill({ color: 0x110708, alpha: 0.94 });

        // Ornate antique-gold brow-band, cheek plates & nasal bridge!
        g.poly([-15.8, -5.5, 0, -2.2, 15.8, -5.5, 14.5, -1.5, 0, 1.5, -14.5, -1.5])
          .fill({ color: GOLD_RICH })
          .stroke({ color: INK_WARM, width: 1.6 });
        g.poly([-2.4, -3, 2.4, -3, 1.6, 5.2, 0, 7.2, -1.6, 5.2])
          .fill({ color: GOLD_RICH })
          .stroke({ color: INK_WARM, width: 1.2 });

        // Massive sweeping curved gold-crimson dragon horns with segmented ridges!
        for (const dir of [-1, 1] as const) {
          g.moveTo(dir * 9.5, -11.5)
            .quadraticCurveTo(dir * 22, -17, dir * 27, -30)
            .quadraticCurveTo(dir * 23, -12, dir * 13.5, -6.5)
            .closePath()
            .fill({ color: GOLD_RICH })
            .stroke({ color: INK_WARM, width: 2.0 });
          // Glowing fiery horn tip & inner crimson ridge
          g.moveTo(dir * 13, -10.5)
            .quadraticCurveTo(dir * 21.5, -16.5, dir * 26.2, -28.5)
            .stroke({ color: GOLD_BRIGHT, width: 1.8, cap: 'round' });
          g.moveTo(dir * 16, -12).lineTo(dir * 19.5, -10)
            .moveTo(dir * 19.5, -17).lineTo(dir * 22.5, -15)
            .stroke({ color: GOLD_DEEP, width: 1.4 });
        }

        // Towering sculpted golden crown crest + blazing crimson-gold diamond gem
        g.poly([0, -25.5, 6.2, -13, 3.2, -6.5, -3.2, -6.5, -6.2, -13])
          .fill({ color: GOLD_RICH })
          .stroke({ color: INK_WARM, width: 1.7 });
        g.poly([0, -21.5, 3.8, -13, 0, -8.5, -3.8, -13])
          .fill({ color: glow })
          .stroke({ color: GOLD_BRIGHT, width: 1.2 });
        g.circle(0, -13.5, 1.5).fill({ color: MAGMA_CORE });
        break;
      }

      case 'cyber': {
        // Astral Saber 6pc: 赛博光脉战术盔 — Dark-titanium angular helm + electric-cyan wrap visor!
        g.roundRect(-16.4, -17, 32.8, 22.8, 10.5)
          .fill({ color: 0x0f172a })
          .stroke({ color: INK_DARK, width: 2.2 });
        // Metallic titanium crown ridge + forehead telemetry strip
        g.poly([-5, -17, 5, -17, 3.2, -6, -3.2, -6])
          .fill({ color: 0x1e293b })
          .stroke({ color: sec, width: 1.3 });
        g.roundRect(-1.8, -14, 3.6, 5, 1.2).fill({ color: glow });
        // Swept twin cyber antenna ear fins
        for (const dir of [-1, 1] as const) {
          g.poly([dir * 15, -7, dir * 24.5, -17.5, dir * 19.5, -0.5])
            .fill({ color: 0x1e293b })
            .stroke({ color: glow, width: 1.7 });
          g.moveTo(dir * 16.5, -7.5).lineTo(dir * 23, -15.5)
            .stroke({ color: 0xc026d3, width: 1.4, cap: 'round' });
        }
        // Electric-cyan wrap-around holographic lens visor!
        g.roundRect(-12.5, -3.2, 26, 7.6, 3.8)
          .fill({ color: 0x050811 })
          .stroke({ color: glow, width: 2.2 });
        eyes.roundRect(-10.5, -1.6, 22, 4.4, 2.2).fill({ color: glow, alpha: 0.96 });
        eyes.roundRect(-8, -0.5, 17, 2.0, 1.0).fill({ color: 0xffffff, alpha: 0.98 });
        break;
      }

      case 'lotus': {
        // Celestial Lotus 6pc: 玉莲星冠 — Layered blooming celadon-jade lotus crown + ornate gold hairpin!
        // Gold filigree headband
        g.roundRect(-14.8, -14.5, 29.6, 5.4, 2.2)
          .fill({ color: GOLD_RICH })
          .stroke({ color: INK_DARK, width: 1.6 });
        g.moveTo(-12, -12.6).lineTo(12, -12.6)
          .stroke({ color: GOLD_BRIGHT, width: 1.3 });
        // Horizontal golden jade-tipped hairpin bar
        g.moveTo(-22, -15.5).lineTo(22, -15.5)
          .stroke({ color: GOLD_BRIGHT, width: 2.6, cap: 'round' });
        g.circle(-22.5, -15.5, 2.4).fill({ color: glow }).stroke({ color: GOLD_BRIGHT, width: 1.2 });
        g.circle(22.5, -15.5, 2.4).fill({ color: glow }).stroke({ color: GOLD_BRIGHT, width: 1.2 });
        // 5 layered blooming jade-gold lotus petals
        g.poly([-12, -13.5, -14, -22, -6, -15.5]).fill({ color: pri }).stroke({ color: GOLD_BRIGHT, width: 1.3 });
        g.poly([12, -13.5, 14, -22, 6, -15.5]).fill({ color: pri }).stroke({ color: GOLD_BRIGHT, width: 1.3 });
        g.poly([-7.5, -13, -7.5, -25, -1.5, -15]).fill({ color: lightenHex(pri, 0.2) }).stroke({ color: GOLD_BRIGHT, width: 1.3 });
        g.poly([7.5, -13, 7.5, -25, 1.5, -15]).fill({ color: lightenHex(pri, 0.2) }).stroke({ color: GOLD_BRIGHT, width: 1.3 });
        g.poly([0, -29.5, 5.2, -16, 0, -11.5, -5.2, -16])
          .fill({ color: glow })
          .stroke({ color: GOLD_BRIGHT, width: 1.6 });
        g.circle(0, -16.5, 2.0).fill({ color: 0xffffff, alpha: 0.92 });
        break;
      }

      case 'reaper': {
        // Abyss Reaper 4pc: 深渊骷髅兜帽 — Pointed dark-violet shadow cowl + rune border + bone clasp!
        g.poly([-17.5, 6.5, -18.5, -9, -11, -21, 0, -26.5, 11.5, -20.5, 18.5, -8.5, 17.5, 6.5, 12.5, -4, -12.5, -4])
          .fill({ color: 0x160a24 })
          .stroke({ color: INK_DARK, width: 2.3 });
        // Violet-crimson rune embroidery along hood rim
        g.moveTo(-14.5, 3)
          .lineTo(-14, -10)
          .lineTo(0, -22.5)
          .lineTo(14, -10)
          .lineTo(14.5, 3)
          .stroke({ color: glow, width: 1.8, cap: 'round' });
        // Deep abyssal shadow under cowl
        g.roundRect(-11.5, -4.5, 23, 11.8, 4.5).fill({ color: 0x05020a, alpha: 0.96 });
        break;
      }

      case 'thunder': {
        // Asgard Thunder 4pc: 雷角战神头盔 — Forged indigo Norse helm + multi-feathered golden wing-horns!
        g.moveTo(-16.2, -2)
          .arc(0, -2, 16.2, Math.PI, 0)
          .lineTo(16, 2)
          .lineTo(-16, 2)
          .closePath()
          .fill({ color: pri })
          .stroke({ color: INK_DARK, width: 2.2 });
        g.roundRect(-16, -5.5, 32, 4.6, 1.8)
          .fill({ color: GOLD_RICH })
          .stroke({ color: INK_DARK, width: 1.3 });
        g.poly([-2, -3, 2, -3, 1.4, 5, -1.4, 5]).fill({ color: GOLD_BRIGHT });
        // Sweeping feathered Valkyrie golden wing-horns
        for (const dir of [-1, 1] as const) {
          g.poly([dir * 12, -10, dir * 27, -25, dir * 23, -15, dir * 25.5, -11, dir * 19, -8, dir * 14, -3])
            .fill({ color: GOLD_BRIGHT })
            .stroke({ color: INK_DARK, width: 1.7 });
          g.moveTo(dir * 13.5, -9).lineTo(dir * 24.5, -21.5)
            .stroke({ color: 0xffffff, width: 1.2, cap: 'round' });
        }
        break;
      }

      case 'gold_crown': {
        // Greed Dragon 3pc: 黄金龙王冠 — Sculpted 5-spire forged royal gold crown with faceted gems!
        g.poly([
          -15, -8.5,
          -17.5, -22,
          -9.5, -15,
          -5.5, -23.5,
          0, -27.5,
          5.5, -23.5,
          9.5, -15,
          17.5, -22,
          15, -8.5,
        ])
          .fill({ color: GOLD_RICH })
          .stroke({ color: INK_WARM, width: 2.1 });
        // Base filigree rim
        g.roundRect(-15.5, -11.5, 31, 4.2, 1.6)
          .fill({ color: GOLD_BRIGHT })
          .stroke({ color: GOLD_DEEP, width: 1.3 });
        // Faceted treasure gems (center emerald + flanking rubies & sapphires)
        g.poly([0, -20.5, 3.8, -15.5, 0, -11.5, -3.8, -15.5])
          .fill({ color: 0x34d399 })
          .stroke({ color: 0xffffff, width: 1.1 });
        g.circle(-9.5, -14.2, 2.4).fill({ color: 0xf43f5e }).stroke({ color: GOLD_BRIGHT, width: 1.0 });
        g.circle(9.5, -14.2, 2.4).fill({ color: 0x38bdf8 }).stroke({ color: GOLD_BRIGHT, width: 1.0 });
        break;
      }
    }

    // Glowing fierce battle eye slits for high-tier helmets (except cyber which drew its full wrap visor)
    if (v.eyeGlowColor !== null && v.helmetKind !== 'cyber') {
      if (v.helmetKind === 'dragon' || v.helmetKind === 'reaper' || v.helmetKind === 'thunder') {
        // Fierce angled glowing warrior eye slits (matching Proposal 1 hero!)
        eyes.poly([-7.6, 0.2, -1.2, 1.8, -2.6, 3.6, -7.0, 2.2])
          .fill({ color: v.eyeGlowColor, alpha: 0.96 });
        eyes.poly([9.6, 0.2, 3.2, 1.8, 4.6, 3.6, 9.0, 2.2])
          .fill({ color: v.eyeGlowColor, alpha: 0.96 });
        eyes.poly([-6.2, 0.9, -2.4, 1.9, -3.2, 2.8, -5.8, 2.0])
          .fill({ color: 0xffffff, alpha: 0.98 });
        eyes.poly([8.2, 0.9, 4.4, 1.9, 5.2, 2.8, 7.8, 2.0])
          .fill({ color: 0xffffff, alpha: 0.98 });
      } else {
        eyes.ellipse(-3.5, 1.5, 3.0, 2.2).fill({ color: v.eyeGlowColor, alpha: 0.95 });
        eyes.ellipse(5.5, 1.5, 3.0, 2.2).fill({ color: v.eyeGlowColor, alpha: 0.95 });
        eyes.circle(-3.5, 1.5, 1.25).fill({ color: 0xffffff, alpha: 0.98 });
        eyes.circle(5.5, 1.5, 1.25).fill({ color: 0xffffff, alpha: 0.98 });
      }
    }

    if (RARITY_RANK[item.rarity] >= RARITY_RANK.orange) {
      this.helmetAuraGlow.visible = true;
      this.helmetAuraGlow.tint = glow;
      this.helmetAuraGlow.scale.set(0.46);
      this.helmetAuraGlow.alpha = 0.52;
    }
  }

  private rebuildWeapon(): void {
    const v = this.visuals;
    const g = this.weaponGfx;
    g.clear();
    this.weaponGlowA.visible = false;
    this.weaponGlowB.visible = false;

    const pri = v.weaponPrimary;
    const sec = v.weaponSecondary;
    const glow = v.weaponGlowColor;
    const glowStr = v.weaponGlow;

    switch (v.weaponArchetype) {
      case 'saber': {
        // Sculpted hilt & pommel
        g.roundRect(-9.5, -2.6, 12, 5.2, 2)
          .fill({ color: v.isGreedSaber ? GOLD_DEEP : 0x1e293b })
          .stroke({ color: INK_DARK, width: 1.5 });
        g.circle(-10, 0, 2.8)
          .fill({ color: v.isGreedSaber ? 0x34d399 : sec })
          .stroke({ color: GOLD_BRIGHT, width: 1.2 });

        if (v.isGreedSaber) {
          // Royal gold-emerald winged crossguard
          g.poly([1, -9.5, 7, -5.5, 7, 5.5, 1, 9.5, 4, 0])
            .fill({ color: GOLD_RICH })
            .stroke({ color: INK_WARM, width: 1.5 });
          g.circle(4.5, 0, 2.2).fill({ color: 0x34d399 });
        } else {
          g.roundRect(1.8, -7, 4.8, 14, 2)
            .fill({ color: sec })
            .stroke({ color: INK_DARK, width: 1.4 });
        }

        if (v.isPlasmaBlade) {
          // Iconic blazing LIGHTSABER: feathered plasma aura + saturated sheath + razor-white laser core!
          g.roundRect(6, -6.2, 48, 12.4, 6.2).fill({ color: glow, alpha: 0.42 });
          g.roundRect(6, -3.7, 46, 7.4, 3.7).fill({ color: glow, alpha: 0.95 });
          g.roundRect(7, -1.7, 43.5, 3.4, 1.7).fill({ color: 0xffffff, alpha: 1.0 });

          this.weaponGlowA.visible = true;
          this.weaponGlowA.tint = glow;
          this.weaponGlowA.position.set(29, 0);
          this.weaponGlowA.scale.set(0.82, 0.25);
        } else {
          // Crisp forged metallic sword with dark-ink outline & bright fuller
          g.poly([6, -4.5, 43, -3.3, 52, 0, 43, 3.3, 6, 4.5])
            .fill({ color: pri })
            .stroke({ color: INK_DARK, width: 1.8 });
          g.poly([7, -3.6, 42, -2.5, 49, 0, 7, 0])
            .fill({ color: lightenHex(pri, 0.28), alpha: 0.72 });
          g.moveTo(8, 0).lineTo(45, 0).stroke({ color: glowStr >= 0.25 ? glow : 0xffffff, width: 1.6, alpha: 0.9 });
          if (glowStr >= 0.28) {
            this.weaponGlowA.visible = true;
            this.weaponGlowA.tint = glow;
            this.weaponGlowA.position.set(27, 0);
            this.weaponGlowA.scale.set(0.55, 0.17);
          }
        }
        break;
      }

      case 'doublesaber': {
        // Astral Saber 6pc: Machined twin-emitter hilt + ultra-long dual cyan-magenta plasma blades!
        g.roundRect(-12, -3.6, 24, 7.2, 2.5)
          .fill({ color: 0x0f172a })
          .stroke({ color: INK_DARK, width: 1.8 });
        // Emitter shrouds & cyan/magenta grip rings
        g.poly([8, -5.8, 13.5, -4.2, 13.5, 4.2, 8, 5.8]).fill({ color: 0x334155 }).stroke({ color: glow, width: 1.3 });
        g.poly([-8, -5.8, -13.5, -4.2, -13.5, 4.2, -8, 5.8]).fill({ color: 0x334155 }).stroke({ color: sec, width: 1.3 });
        g.circle(0, 0, 3.0).fill({ color: glow }).stroke({ color: 0xffffff, width: 1.0 });

        // Forward blazing plasma blade (+X)
        g.roundRect(12, -6.2, 42, 12.4, 6.2).fill({ color: glow, alpha: 0.42 });
        g.roundRect(12, -3.6, 40, 7.2, 3.6).fill({ color: glow, alpha: 0.96 });
        g.roundRect(12.5, -1.7, 38, 3.4, 1.7).fill({ color: 0xffffff, alpha: 1.0 });

        // Rear blazing plasma blade (-X, vivid dual-color magenta accent!)
        const secondCol = sec !== pri ? sec : glow;
        g.roundRect(-54, -6.2, 42, 12.4, 6.2).fill({ color: secondCol, alpha: 0.42 });
        g.roundRect(-52, -3.6, 40, 7.2, 3.6).fill({ color: secondCol, alpha: 0.96 });
        g.roundRect(-50.5, -1.7, 38, 3.4, 1.7).fill({ color: 0xffffff, alpha: 1.0 });

        this.weaponGlowA.visible = true;
        this.weaponGlowA.tint = glow;
        this.weaponGlowA.position.set(32, 0);
        this.weaponGlowA.scale.set(0.74, 0.24);

        this.weaponGlowB.visible = true;
        this.weaponGlowB.tint = secondCol;
        this.weaponGlowB.position.set(-32, 0);
        this.weaponGlowB.scale.set(0.74, 0.24);
        break;
      }

      case 'greatsword': {
        if (v.isScytheWeapon) {
          // Abyss Reaper 4pc: 虚空死神镰刀 — Wicked curved obsidian-violet & crimson-edged Reaper Scythe!
          // Long dark-obsidian spiked polearm shaft
          g.roundRect(-18, -2.5, 62, 5.0, 2)
            .fill({ color: 0x1a0b2e })
            .stroke({ color: INK_DARK, width: 1.8 });
          // Crimson grip wraps & pommel spike
          g.poly([-18, -2.5, -26, 0, -18, 2.5]).fill({ color: sec }).stroke({ color: INK_DARK, width: 1.2 });
          g.moveTo(-6, -2.5).lineTo(-3, 2.5).moveTo(2, -2.5).lineTo(5, 2.5)
            .stroke({ color: sec, width: 1.6 });
          // Ornate skull-collar socket at scythe head
          g.circle(40, 0, 5.5).fill({ color: 0x3b0764 }).stroke({ color: GOLD_RICH, width: 1.8 });
          g.circle(40, 0, 2.4).fill({ color: sec });

          // Sweeping massive curved crescent scythe blade curving forward & down!
          g.moveTo(41, -4)
            .quadraticCurveTo(56, -6, 61, 8)
            .quadraticCurveTo(56, 25, 36, 33)
            .quadraticCurveTo(47, 19, 46, 9)
            .quadraticCurveTo(45, 3, 37, 2)
            .closePath()
            .fill({ color: 0x2e1065 })
            .stroke({ color: INK_DARK, width: 2.2 });
          // Blazing crimson-violet razor inner edge!
          g.moveTo(46, 5)
            .quadraticCurveTo(52, 16, 37, 32)
            .quadraticCurveTo(55, 22, 58, 8)
            .stroke({ color: sec, width: 3.0, cap: 'round' });
          g.moveTo(48, 7)
            .quadraticCurveTo(52, 17, 39, 30)
            .stroke({ color: 0xffffff, width: 1.3, alpha: 0.92, cap: 'round' });

          this.weaponGlowA.visible = true;
          this.weaponGlowA.tint = glow;
          this.weaponGlowA.position.set(48, 12);
          this.weaponGlowA.scale.set(0.68, 0.62);
          this.weaponGlowB.visible = true;
          this.weaponGlowB.tint = sec;
          this.weaponGlowB.position.set(40, 0);
          this.weaponGlowB.scale.set(0.32);
        } else if (v.isDragonGreatsword) {
          // Proposal 1 Flagship: 真龙烈焰巨刃 — Colossal notched obsidian-magma Dragon Greatsword!
          // Pommel & dark wrapped grip
          g.roundRect(-14, -3.2, 15, 6.4, 2.2)
            .fill({ color: 0x1c1210 })
            .stroke({ color: GOLD_RICH, width: 1.6 });
          g.poly([-14, -4, -20, 0, -14, 4, -12, 0])
            .fill({ color: GOLD_RICH })
            .stroke({ color: INK_WARM, width: 1.4 });
          // Sweeping horned dragon-wing crossguard with burning heart gem
          g.poly([0, -14, 9, -8.5, 11, -5, 11, 5, 9, 8.5, 0, 14, 4.5, 0])
            .fill({ color: GOLD_RICH })
            .stroke({ color: INK_WARM, width: 2.0 });
          g.poly([2.5, -10.5, 7.5, -6.5, 6, 0, 7.5, 6.5, 2.5, 10.5])
            .stroke({ color: GOLD_BRIGHT, width: 1.2 });
          g.circle(5.5, 0, 3.0).fill({ color: MAGMA_ORANGE }).stroke({ color: GOLD_BRIGHT, width: 1.1 });

          // Colossal notched obsidian-crimson broad blade with jagged molten teeth!
          g.poly([
            8, -8.5,
            22, -9.8,
            26, -7.2,
            34, -10.8,
            49, -9.2,
            65, 0,
            49, 9.2,
            34, 10.8,
            26, 7.2,
            22, 9.8,
            8, 8.5,
          ])
            .fill({ color: 0x26100e })
            .stroke({ color: INK_WARM, width: 2.4 });

          // Blazing molten orange-gold heated bevel edges
          g.poly([
            10, -7.2,
            22, -8.2,
            34, -9.0,
            48, -7.5,
            62, 0,
            48, 7.5,
            34, 9.0,
            22, 8.2,
            10, 7.2,
          ])
            .fill({ color: MAGMA_ORANGE, alpha: 0.92 })
            .stroke({ color: GOLD_BRIGHT, width: 1.6 });

          // Dark obsidian dragon-scale central spine islands framing molten veins
          g.poly([11, -4.4, 24, -4.8, 28, -2.5, 11, -2.2]).fill({ color: 0x2c110d, alpha: 0.85 });
          g.poly([11, 4.4, 24, 4.8, 28, 2.5, 11, 2.2]).fill({ color: 0x2c110d, alpha: 0.85 });

          // Incandescent white-gold fiery core running cleanly to the tip!
          g.poly([11, -2.8, 48, -2.4, 58, 0, 48, 2.4, 11, 2.8])
            .fill({ color: GOLD_BRIGHT, alpha: 0.96 });
          g.poly([13, -1.4, 46, -1.1, 53, 0, 46, 1.1, 13, 1.4])
            .fill({ color: MAGMA_CORE, alpha: 1.0 });

          this.weaponGlowA.visible = true;
          this.weaponGlowA.tint = MAGMA_ORANGE;
          this.weaponGlowA.position.set(36, 0);
          this.weaponGlowA.scale.set(1.02, 0.42);
          this.weaponGlowB.visible = true;
          this.weaponGlowB.tint = GOLD_BRIGHT;
          this.weaponGlowB.position.set(52, 0);
          this.weaponGlowB.scale.set(0.45, 0.24);
        } else {
          // Heavy forged Greatsword (Iron / Frost / Generic)
          g.roundRect(-12, -3, 14, 6, 2)
            .fill({ color: 0x1e293b })
            .stroke({ color: INK_DARK, width: 1.5 });
          g.poly([1, -11.5, 8.5, -7, 8.5, 7, 1, 11.5, 4, 0])
            .fill({ color: sec })
            .stroke({ color: INK_DARK, width: 1.6 });
          g.poly([7, -8.2, 46, -9.4, 61, 0, 46, 9.4, 7, 8.2])
            .fill({ color: pri })
            .stroke({ color: INK_DARK, width: 2.2 });
          g.poly([9, -6.8, 45, -7.8, 57, 0, 9, 0])
            .fill({ color: lightenHex(pri, 0.24), alpha: 0.65 });
          g.poly([11, -3.2, 46, -2.5, 54, 0, 46, 2.5, 11, 3.2]).fill({
            color: glowStr >= 0.3 ? glow : lightenHex(pri, 0.35),
            alpha: 0.95,
          });
          g.moveTo(13, 0).lineTo(49, 0).stroke({ color: 0xffffff, width: 1.8, alpha: 0.92 });

          if (glowStr >= 0.3) {
            this.weaponGlowA.visible = true;
            this.weaponGlowA.tint = glow;
            this.weaponGlowA.position.set(35, 0);
            this.weaponGlowA.scale.set(0.9, 0.38);
          }
        }
        break;
      }

      case 'hammer': {
        // Heavy Runic Thunder / Forged Warhammer (with Asgard Mjolnir upgrade!)
        g.roundRect(-12, -2.8, 40, 5.6, 2)
          .fill({ color: v.isAsgardHammer ? 0x3b2618 : 0x334155 })
          .stroke({ color: INK_DARK, width: 1.6 });
        g.circle(-13, 0, 3.0).fill({ color: GOLD_RICH }).stroke({ color: INK_DARK, width: 1.3 });

        // Massive chamfered warhammer head
        g.poly([21, -14.5, 42, -14.5, 46.5, -10, 46.5, 10, 42, 14.5, 21, 14.5, 18, 10, 18, -10])
          .fill({ color: pri })
          .stroke({ color: INK_DARK, width: 2.3 });
        // Thick gilded bevel end-caps & top highlight facet
        g.poly([22, -13, 41, -13, 44.5, -9.5, 44.5, -4, 19.5, -4, 19.5, -9.5])
          .fill({ color: lightenHex(pri, 0.22), alpha: 0.72 });
        g.roundRect(17.5, -15, 5, 30, 1.8).fill({ color: GOLD_RICH }).stroke({ color: INK_DARK, width: 1.3 });
        g.roundRect(41, -15, 5, 30, 1.8).fill({ color: GOLD_RICH }).stroke({ color: INK_DARK, width: 1.3 });

        // Glowing lightning / Nordic rune crest on hammer face
        g.moveTo(27, -7.5).lineTo(35, -1.5).lineTo(29.5, 1).lineTo(37.5, 8)
          .stroke({ color: v.isAsgardHammer ? GOLD_BRIGHT : glow, width: 3.0, cap: 'round' });
        g.moveTo(27, -7.5).lineTo(35, -1.5).lineTo(29.5, 1).lineTo(37.5, 8)
          .stroke({ color: 0xffffff, width: 1.2, cap: 'round' });

        if (glowStr >= 0.25) {
          this.weaponGlowA.visible = true;
          this.weaponGlowA.tint = glow;
          this.weaponGlowA.position.set(32, 0);
          this.weaponGlowA.scale.set(0.62, 0.58);
        }
        break;
      }

      case 'staff': {
        // Tall forged elemental crystal staff with sculpted gold prongs & floating gem
        g.roundRect(-15, -2.6, 50, 5.2, 2.2)
          .fill({ color: pri })
          .stroke({ color: INK_DARK, width: 1.7 });
        g.roundRect(26, -3.6, 6, 7.2, 1.5).fill({ color: GOLD_RICH }).stroke({ color: INK_DARK, width: 1.2 });
        // Ornate curved cradle prongs
        g.poly([31, -2.5, 41.5, -12.5, 48.5, -7.5, 38, -1.5])
          .fill({ color: GOLD_RICH })
          .stroke({ color: INK_DARK, width: 1.5 });
        g.poly([31, 2.5, 41.5, 12.5, 48.5, 7.5, 38, 1.5])
          .fill({ color: GOLD_RICH })
          .stroke({ color: INK_DARK, width: 1.5 });
        // Faceted glowing crystal orb + outer rune halo
        g.circle(45, 0, 11.2).stroke({ color: sec, width: 1.6, alpha: 0.82 });
        g.poly([45, -8.5, 53.5, 0, 45, 8.5, 36.5, 0])
          .fill({ color: glow, alpha: 0.95 })
          .stroke({ color: 0xffffff, width: 1.3 });
        g.circle(45, 0, 3.8).fill({ color: 0xffffff, alpha: 0.98 });

        this.weaponGlowA.visible = true;
        this.weaponGlowA.tint = glow;
        this.weaponGlowA.position.set(45, 0);
        this.weaponGlowA.scale.set(0.64);
        break;
      }

      case 'flyingsword': {
        // Celestial Lotus 6pc: 青莲诛仙剑 — Luminous celadon-gold immortal blade with lotus guard!
        // Silk tassel & ornate gold hilt
        g.moveTo(-11, 0).quadraticCurveTo(-18, 4, -22, 1)
          .stroke({ color: GOLD_BRIGHT, width: 2.0, cap: 'round' });
        g.roundRect(-11, -2.2, 11, 4.4, 1.6)
          .fill({ color: 0x0f2926 })
          .stroke({ color: GOLD_RICH, width: 1.4 });
        // Blooming golden lotus-petal crossguard
        g.poly([-1, -8.8, 5, -5.5, 7, 0, 5, 5.5, -1, 8.8, 2.5, 0])
          .fill({ color: GOLD_RICH })
          .stroke({ color: INK_DARK, width: 1.5 });
        g.circle(2.5, 0, 2.0).fill({ color: glow });

        // Luminous tapering celadon-jade immortal blade + golden spine + razor-white edge!
        g.poly([5, -5.2, 40, -3.8, 53, 0, 40, 3.8, 5, 5.2])
          .fill({ color: glow, alpha: 0.95 })
          .stroke({ color: v.isCelestialBlade ? GOLD_BRIGHT : 0xffffff, width: 1.5 });
        g.poly([7, -2.2, 38, -1.6, 47, 0, 38, 1.6, 7, 2.2])
          .fill({ color: 0xffffff, alpha: 0.98 });

        this.weaponGlowA.visible = true;
        this.weaponGlowA.tint = glow;
        this.weaponGlowA.position.set(28, 0);
        this.weaponGlowA.scale.set(0.84, 0.28);
        break;
      }

      case 'bow': {
        // Sculpted recurve energy longbow + glowing string + materialized light arrow
        g.moveTo(-1, -22.5)
          .quadraticCurveTo(19, 0, -1, 22.5)
          .stroke({ color: INK_DARK, width: 6.4, cap: 'round' });
        g.moveTo(0, -22)
          .quadraticCurveTo(18.5, 0, 0, 22)
          .stroke({ color: pri, width: 4.2, cap: 'round' });
        g.moveTo(2, -19.5)
          .quadraticCurveTo(17.5, 0, 2, 19.5)
          .stroke({ color: GOLD_BRIGHT, width: 1.6, cap: 'round' });
        // Energy string
        g.moveTo(0, -21).lineTo(-7, 0).lineTo(0, 21)
          .stroke({ color: glow, width: 2.0, alpha: 0.94 });
        // Glowing nocked light arrow
        g.moveTo(-7, 0).lineTo(25, 0).stroke({ color: 0xffffff, width: 2.4 });
        g.poly([30, 0, 20, -5, 22.5, 0, 20, 5])
          .fill({ color: glow })
          .stroke({ color: 0xffffff, width: 1.0 });

        this.weaponGlowA.visible = true;
        this.weaponGlowA.tint = glow;
        this.weaponGlowA.position.set(17, 0);
        this.weaponGlowA.scale.set(0.52, 0.6);
        break;
      }
    }
  }

  private rebuildSetAura(): void {
    const v = this.visuals;
    const g = this.setAuraGfx;
    const back = this.setBackSpiritGfx;
    const seal = this.groundRuneSeal;

    g.clear();
    back.clear();
    seal.clear();
    g.visible = false;
    this.setBackSpiritPivot.visible = false;
    this.setBackSpiritGlow.visible = false;
    seal.visible = false;

    // Ground forged-gold / arcane rune seal for high-tier rings or 3pc+ sets
    if (v.ringAuraColor !== null) {
      const col = v.ringAuraColor;
      seal.visible = true;
      seal.circle(0, 0, 27).stroke({ color: col, width: 1.8, alpha: 0.85 });
      seal.circle(0, 0, 21).stroke({ color: GOLD_BRIGHT, width: 1.2, alpha: 0.65 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TWO_PI;
        seal.moveTo(Math.cos(a) * 21, Math.sin(a) * 21)
          .lineTo(Math.cos(a) * 27, Math.sin(a) * 27)
          .stroke({ color: GOLD_BRIGHT, width: 1.5, alpha: 0.8 });
      }
    }

    if (!v.dominantSetId || v.dominantSetCount < 2) {
      return;
    }

    const theme = v.setThemeColor;
    const accent = v.setAccentColor;
    const cnt = v.dominantSetCount;

    switch (v.dominantSetId) {
      case 'dragon_sovereign': {
        // 3pc+: fiery rune corona; 6pc: JAW-DROPPING roaring crimson-gold phantom dragon spirit rising behind hero!
        if (cnt >= 3) {
          g.visible = true;
          g.circle(0, 0, 28).stroke({ color: theme, width: cnt >= 4 ? 2.4 : 1.6, alpha: 0.52 });
          if (cnt >= 4) {
            g.circle(0, 0, 33).stroke({ color: accent, width: 1.4, alpha: 0.44 });
          }
        }
        if (cnt >= 6) {
          this.setBackSpiritPivot.visible = true;
          this.setBackSpiritGlow.visible = true;
          this.setBackSpiritGlow.tint = theme;
          this.setBackSpiritGlow.position.set(2, -26);
          this.setBackSpiritGlow.scale.set(1.18, 0.96);

          // Sinuous scaly spectral dragon neck & roaring fanged head arching forward over hero's shoulders (Proposal 1 mockup!)
          // Outer soft crimson-orange spirit body
          back.moveTo(-12, 16)
            .bezierCurveTo(-30, 2, -32, -24, -14, -40)
            .quadraticCurveTo(-2, -48, 12, -43)
            .lineTo(24, -39)
            .lineTo(28, -33)
            .lineTo(17, -30)
            .lineTo(25, -24)
            .lineTo(20, -19)
            .lineTo(9, -23)
            .quadraticCurveTo(-4, -24, -8, -10)
            .quadraticCurveTo(-11, 2, 2, 16)
            .closePath()
            .fill({ color: theme, alpha: 0.34 })
            .stroke({ color: accent, width: 2.4, alpha: 0.92 });

          // Luminous inner golden-orange neck belly plates & throat flame
          back.moveTo(-6, 13)
            .quadraticCurveTo(-18, -6, -9, -27)
            .quadraticCurveTo(0, -35, 13, -33)
            .quadraticCurveTo(2, -26, -4, -12)
            .quadraticCurveTo(-6, 2, 0, 13)
            .closePath()
            .fill({ color: GOLD_BRIGHT, alpha: 0.38 });

          // Swept twin jagged spectral dragon horns trailing majestically back!
          back.moveTo(-5, -42)
            .quadraticCurveTo(-18, -52, -30, -56)
            .quadraticCurveTo(-17, -45, -11, -37)
            .closePath()
            .fill({ color: accent, alpha: 0.5 })
            .stroke({ color: MAGMA_CORE, width: 2.0, alpha: 0.94 });

          back.moveTo(2, -43)
            .quadraticCurveTo(-6, -54, -16, -59)
            .quadraticCurveTo(-6, -47, -2, -40)
            .closePath()
            .fill({ color: accent, alpha: 0.42 })
            .stroke({ color: GOLD_BRIGHT, width: 1.7, alpha: 0.88 });

          // Cascading flaming mane / dorsal ridge spines down the curving neck!
          const maneSpikes: ReadonlyArray<readonly [number, number, number, number]> = [
            [-14, -37, -27, -44],
            [-21, -28, -35, -33],
            [-25, -17, -38, -20],
            [-24, -6, -36, -6],
            [-20, 4, -31, 6],
          ];
          for (const [x0, y0, tx, ty] of maneSpikes) {
            back.moveTo(x0, y0 - 3)
              .lineTo(tx, ty)
              .lineTo(x0 + 2, y0 + 4)
              .closePath()
              .fill({ color: MAGMA_ORANGE, alpha: 0.45 })
              .stroke({ color: GOLD_BRIGHT, width: 1.6, alpha: 0.88 });
          }

          // Roaring jaws, white-gold fangs & blazing throat flare!
          back.moveTo(15, -34).lineTo(26, -34)
            .moveTo(12, -27).lineTo(22, -24)
            .stroke({ color: MAGMA_CORE, width: 1.6, alpha: 0.94 });
          // Sharp upper & lower fangs
          back.poly([19, -33.5, 20.5, -29.8, 22, -33.5]).fill({ color: 0xffffff, alpha: 0.95 });
          back.poly([23, -33.2, 24.5, -30.2, 25.8, -33.2]).fill({ color: 0xffffff, alpha: 0.92 });
          back.poly([17, -25.5, 18.8, -28.5, 20.2, -24.8]).fill({ color: 0xffffff, alpha: 0.92 });
          // Glowing dragon throat fire
          back.ellipse(15, -29, 5.5, 2.8).fill({ color: MAGMA_CORE, alpha: 0.72 });

          // Fierce blazing spectral dragon eye + brow ridge!
          back.poly([7, -39.5, 14.5, -37.2, 12.2, -35.2, 6.5, -37.2])
            .fill({ color: 0xffffff, alpha: 0.98 });
          back.moveTo(5, -40.5).lineTo(16, -38.5)
            .stroke({ color: GOLD_BRIGHT, width: 1.8, alpha: 0.95 });

          // Subtle scale chevron lines along neck curve
          for (let i = 0; i < 4; i++) {
            const sy = -22 + i * 8;
            const sx = -16 - (i === 1 || i === 2 ? 3 : 0);
            back.moveTo(sx, sy).lineTo(sx + 6, sy + 2.5)
              .stroke({ color: GOLD_BRIGHT, width: 1.3, alpha: 0.72 });
          }
        }
        break;
      }

      case 'astral_saber': {
        // 3pc+: neon orbital ring; 6pc: dual counter-tilted holographic astral star-rings with cardinal ticks!
        if (cnt >= 3) {
          g.visible = true;
          g.ellipse(0, 0, 40, 15.5).stroke({ color: theme, width: 2.4, alpha: 0.85 });
          if (cnt >= 6) {
            g.ellipse(0, 0, 16, 42).stroke({ color: accent, width: 2.2, alpha: 0.82 });
            g.circle(0, 0, 44).stroke({ color: 0xffffff, width: 1.2, alpha: 0.52 });
            // Cardinal constellation diamond ticks on astral ring
            for (let i = 0; i < 8; i++) {
              const a = (i / 8) * TWO_PI;
              const cx = Math.cos(a) * 44;
              const cy = Math.sin(a) * 44;
              g.circle(cx, cy, i % 2 === 0 ? 2.4 : 1.5).fill({
                color: i % 2 === 0 ? 0xffffff : theme,
                alpha: 0.92,
              });
            }
          }
        }
        break;
      }

      case 'celestial_lotus': {
        // 5pc+: grand counter-rotating golden 8-trigram (Bagua) radiant sword wheel behind hero!
        if (cnt >= 5) {
          this.setBackSpiritPivot.visible = true;
          this.setBackSpiritGlow.visible = true;
          this.setBackSpiritGlow.tint = theme;
          this.setBackSpiritGlow.position.set(0, 0);
          this.setBackSpiritGlow.scale.set(1.05);

          back.circle(0, 0, 38).stroke({ color: GOLD_BRIGHT, width: 2.4, alpha: 0.88 });
          back.circle(0, 0, 30).stroke({ color: theme, width: 1.8, alpha: 0.8 });
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TWO_PI;
            const ca = Math.cos(a);
            const sa = Math.sin(a);
            const px = -sa * 3.0;
            const py = ca * 3.0;
            back.moveTo(ca * 47, sa * 47)
              .lineTo(ca * 33 + px, sa * 33 + py)
              .lineTo(ca * 26, sa * 26)
              .lineTo(ca * 33 - px, sa * 33 - py)
              .closePath()
              .fill({ color: i % 2 === 0 ? theme : GOLD_BRIGHT, alpha: 0.9 });
            back.moveTo(ca * 28, sa * 28)
              .lineTo(ca * 44, sa * 44)
              .stroke({ color: 0xffffff, width: 1.2, alpha: 0.92 });
          }
        }
        // 4pc+: blooming jade-gold lotus petals gracefully orbiting hero!
        if (cnt >= 4) {
          g.visible = true;
          const petals = cnt >= 6 ? 8 : 5;
          for (let i = 0; i < petals; i++) {
            const a = (i / petals) * TWO_PI;
            const px = Math.cos(a) * 36;
            const py = Math.sin(a) * 36;
            g.ellipse(px, py, 6.8, 3.2).fill({
              color: i % 2 === 0 ? theme : accent,
              alpha: 0.86,
            });
          }
        }
        break;
      }

      case 'asgard_thunder': {
        // 3pc+: crackling jagged electric lightning arcs around torso & weapon!
        if (cnt >= 3) {
          g.visible = true;
          g.moveTo(-28, -14).lineTo(-17, -2).lineTo(-24, 6).lineTo(-13, 19)
            .stroke({ color: accent, width: 2.8, alpha: 0.94, cap: 'round' });
          g.moveTo(-28, -14).lineTo(-17, -2).lineTo(-24, 6).lineTo(-13, 19)
            .stroke({ color: 0xffffff, width: 1.1, alpha: 0.95, cap: 'round' });
          g.moveTo(28, -15).lineTo(18, -2).lineTo(24, 5).lineTo(14, 18)
            .stroke({ color: theme, width: 2.8, alpha: 0.94, cap: 'round' });
          g.moveTo(28, -15).lineTo(18, -2).lineTo(24, 5).lineTo(14, 18)
            .stroke({ color: 0xffffff, width: 1.1, alpha: 0.95, cap: 'round' });
          if (cnt >= 4) {
            g.circle(0, 0, 35).stroke({ color: theme, width: 2.2, alpha: 0.74 });
            g.moveTo(-15, -27).lineTo(0, -36).lineTo(15, -27)
              .stroke({ color: 0xffffff, width: 2.2, alpha: 0.94 });
          }
        }
        break;
      }

      case 'abyss_reaper': {
        // 3pc+: dark crimson-purple vortex aura; 4/4: jagged scythe-crescent shadow halo!
        if (cnt >= 3) {
          g.visible = true;
          g.circle(0, 0, 32).stroke({ color: theme, width: 2.8, alpha: 0.8 });
          if (cnt >= 4) {
            g.circle(0, 0, 38).stroke({ color: accent, width: 2.0, alpha: 0.75 });
            for (let i = 0; i < 6; i++) {
              const a = (i / 6) * TWO_PI;
              g.moveTo(Math.cos(a) * 29, Math.sin(a) * 29)
                .lineTo(Math.cos(a + 0.16) * 43, Math.sin(a + 0.16) * 43)
                .stroke({ color: accent, width: 2.4, alpha: 0.88, cap: 'round' });
            }
          }
        }
        break;
      }

      case 'greed_dragon': {
        // 2pc+: golden fortune ring; 3/3: glittering crown & royal gold halo!
        if (cnt >= 2) {
          g.visible = true;
          g.circle(0, 0, 33).stroke({ color: theme, width: cnt >= 3 ? 2.6 : 1.8, alpha: 0.76 });
          if (cnt >= 3) {
            g.circle(0, 0, 38).stroke({ color: GOLD_BRIGHT, width: 1.4, alpha: 0.62 });
            g.circle(0, -26, 15).stroke({ color: accent, width: 1.8, alpha: 0.78 });
          }
        }
        break;
      }
    }
  }
}

/* ============================================================================
 * Pure 2D Canvas Live Portrait Renderer (for React Equipment Modal!)
 * ============================================================================ */

function poly2d(ctx: CanvasRenderingContext2D, pts: readonly number[]): void {
  if (pts.length < 4) return;
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) {
    ctx.lineTo(pts[i], pts[i + 1]);
  }
  ctx.closePath();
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
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, y);
  ctx.scale(1, ry / Math.max(1, rx));
  const r = (colorHex >> 16) & 0xff;
  const g = (colorHex >> 8) & 0xff;
  const b = colorHex & 0xff;
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  grad.addColorStop(0, `rgba(${r},${g},${b},${alpha})`);
  grad.addColorStop(0.42, `rgba(${r},${g},${b},${alpha * 0.45})`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

function drawStarSparkle2d(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  colorCss: string,
  alpha: number,
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.fillStyle = colorCss;
  poly2d(ctx, [
    0, -radius,
    radius * 0.22, -radius * 0.22,
    radius, 0,
    radius * 0.22, radius * 0.22,
    0, radius,
    -radius * 0.22, radius * 0.22,
    -radius, 0,
    -radius * 0.22, -radius * 0.22,
  ]);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.22, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

function drawPhantomDragonSpirit2d(
  ctx: CanvasRenderingContext2D,
  themeHex: number,
  accentHex: number,
  elapsedSec: number,
): void {
  const themeCss = hexToCss(themeHex);
  const accentCss = hexToCss(accentHex);

  drawRadialGlow2d(ctx, 2, -26, 48, 38, themeHex, 0.46);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const roarScale = 1 + Math.sin(elapsedSec * 3.2) * 0.045;
  ctx.scale(roarScale, roarScale);
  ctx.rotate(Math.sin(elapsedSec * 2.1) * 0.04);

  // Outer sinuous spectral dragon neck & roaring head arching forward over hero
  ctx.beginPath();
  ctx.moveTo(-12, 16);
  ctx.bezierCurveTo(-30, 2, -32, -24, -14, -40);
  ctx.quadraticCurveTo(-2, -48, 12, -43);
  ctx.lineTo(24, -39);
  ctx.lineTo(28, -33);
  ctx.lineTo(17, -30);
  ctx.lineTo(25, -24);
  ctx.lineTo(20, -19);
  ctx.lineTo(9, -23);
  ctx.quadraticCurveTo(-4, -24, -8, -10);
  ctx.quadraticCurveTo(-11, 2, 2, 16);
  ctx.closePath();
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = themeCss;
  ctx.fill();
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = accentCss;
  ctx.lineWidth = 2.3;
  ctx.stroke();

  // Luminous golden inner neck glow
  ctx.beginPath();
  ctx.moveTo(-6, 13);
  ctx.quadraticCurveTo(-18, -6, -9, -27);
  ctx.quadraticCurveTo(0, -35, 13, -33);
  ctx.quadraticCurveTo(2, -26, -4, -12);
  ctx.quadraticCurveTo(-6, 2, 0, 13);
  ctx.closePath();
  ctx.globalAlpha = 0.38;
  ctx.fillStyle = '#fef08a';
  ctx.fill();

  // Twin sweeping spectral horns
  ctx.beginPath();
  ctx.moveTo(-5, -42);
  ctx.quadraticCurveTo(-18, -52, -30, -56);
  ctx.quadraticCurveTo(-17, -45, -11, -37);
  ctx.closePath();
  ctx.globalAlpha = 0.48;
  ctx.fillStyle = accentCss;
  ctx.fill();
  ctx.globalAlpha = 0.92;
  ctx.strokeStyle = '#fff8dc';
  ctx.lineWidth = 1.9;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(2, -43);
  ctx.quadraticCurveTo(-6, -54, -16, -59);
  ctx.quadraticCurveTo(-6, -47, -2, -40);
  ctx.closePath();
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = accentCss;
  ctx.fill();
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Cascading flaming mane spikes
  const maneSpikes: ReadonlyArray<readonly [number, number, number, number]> = [
    [-14, -37, -27, -44],
    [-21, -28, -35, -33],
    [-25, -17, -38, -20],
    [-24, -6, -36, -6],
    [-20, 4, -31, 6],
  ];
  for (const [x0, y0, tx, ty] of maneSpikes) {
    poly2d(ctx, [x0, y0 - 3, tx, ty, x0 + 2, y0 + 4]);
    ctx.globalAlpha = 0.44;
    ctx.fillStyle = '#ff6b1a';
    ctx.fill();
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // Roaring fangs, throat flare & blazing spectral eye
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = '#ffffff';
  poly2d(ctx, [19, -33.5, 20.5, -29.8, 22, -33.5]);
  ctx.fill();
  poly2d(ctx, [23, -33.2, 24.5, -30.2, 25.8, -33.2]);
  ctx.fill();
  poly2d(ctx, [17, -25.5, 18.8, -28.5, 20.2, -24.8]);
  ctx.fill();

  ctx.globalAlpha = 0.72;
  ctx.fillStyle = '#fff8dc';
  ctx.beginPath();
  ctx.ellipse(15, -29, 5.5, 2.8, 0, 0, TWO_PI);
  ctx.fill();

  ctx.globalAlpha = 0.98;
  ctx.fillStyle = '#ffffff';
  poly2d(ctx, [7, -39.5, 14.5, -37.2, 12.2, -35.2, 6.5, -37.2]);
  ctx.fill();

  ctx.restore();
}

/**
 * Renders a crisp, animated live Q-style Paper Doll hero portrait onto a 2D HTMLCanvasElement
 * using the exact same 8-layer gear resolution as the live PixiJS dungeon hero — zero extra WebGL contexts!
 */
export function renderPaperDollPortrait(
  canvas: HTMLCanvasElement,
  loadout: EquipmentLoadout,
  elapsedSec: number,
  activeSets: readonly ActiveSetBonus[] = [],
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  if (w <= 0 || h <= 0) return;

  const v = resolveDollVisuals(loadout, activeSets);

  ctx.clearRect(0, 0, w, h);

  // Rich dark-gilded altar pedestal backdrop gradient
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.54, 8, w * 0.5, h * 0.54, Math.max(w, h) * 0.62);
  const backdropTint = v.dominantSetId ? v.setThemeColor : v.weaponGlowColor;
  const br = (backdropTint >> 16) & 0xff;
  const bgCol = (backdropTint >> 8) & 0xff;
  const bb = backdropTint & 0xff;
  bg.addColorStop(0, `rgba(${br},${bgCol},${bb},0.28)`);
  bg.addColorStop(0.55, 'rgba(20, 14, 18, 0.36)');
  bg.addColorStop(1, 'rgba(7, 8, 14, 0.0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Frame hero cleanly with headroom for towering 6pc phantom dragon spirit & massive wings
  const scale = Math.min(w / 138, h / 130);
  const breath = Math.sin(elapsedSec * 3.4) * 1.4;
  const flap = Math.sin(elapsedSec * 5.4) * 0.14;

  ctx.save();
  ctx.translate(w * 0.5, h * 0.8);
  ctx.scale(scale, scale);

  // --- LAYER 0: Ground Shadow + Forged Ring Rune Seal ---
  if (v.ringAuraColor !== null) {
    drawRadialGlow2d(ctx, 0, 2, 36, 15, v.ringAuraColor, 0.58);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = hexToCss(v.ringAuraColor);
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.72 + Math.sin(elapsedSec * 4) * 0.2;
    ctx.beginPath();
    ctx.ellipse(0, 2, 29, 11, 0, 0, TWO_PI);
    ctx.stroke();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, 2, 22, 8.2, 0, 0, TWO_PI);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(4, 6, 12, 0.66)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 23, 8.5, 0, 0, TWO_PI);
  ctx.fill();

  // --- LAYER 1A: 6pc Back Spirit Silhouette (Behind wings & hero!) ---
  if (v.dominantSetId === 'dragon_sovereign' && v.dominantSetCount >= 6) {
    ctx.save();
    const spiritBreath = Math.sin(elapsedSec * 2.8) * 2.8;
    ctx.translate(0, -40 + breath * 0.75 + spiritBreath);
    drawPhantomDragonSpirit2d(ctx, v.setThemeColor, v.setAccentColor, elapsedSec);
    ctx.restore();
  } else if (v.dominantSetId === 'celestial_lotus' && v.dominantSetCount >= 5) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(0, -36 + breath);
    ctx.rotate(-elapsedSec * 0.85);
    ctx.globalAlpha = 0.78 + 0.16 * Math.sin(elapsedSec * 4);
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, TWO_PI);
    ctx.stroke();
    ctx.strokeStyle = hexToCss(v.setThemeColor);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, TWO_PI);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TWO_PI;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const px = -sa * 3;
      const py = ca * 3;
      poly2d(ctx, [ca * 47, sa * 47, ca * 33 + px, sa * 33 + py, ca * 26, sa * 26, ca * 33 - px, sa * 33 - py]);
      ctx.fillStyle = i % 2 === 0 ? hexToCss(v.setThemeColor) : '#fef08a';
      ctx.fill();
    }
    ctx.restore();
  }

  // --- LAYER 1B: Wings / Cape ---
  if (v.wings && v.wingsKind !== 'none') {
    const pri = hexToCss(v.wings.visual.primaryColor);
    const sec = hexToCss(v.wings.visual.secondaryColor);
    const glow = v.wings.visual.glowColor;
    const glowCss = hexToCss(glow);
    const glowStr = Math.max(v.wings.visual.glowIntensity, RARITY_CONFIG[v.wings.rarity].paperDollGlow);

    if (glowStr >= 0.35) {
      drawRadialGlow2d(ctx, 0, -32 + breath, 48, 38, glow, 0.42);
    }

    ctx.save();
    ctx.translate(0, -33 + breath);
    if (v.wingsKind === 'lotus') {
      ctx.rotate(elapsedSec * 1.2);
      ctx.strokeStyle = glowCss;
      ctx.lineWidth = 3.5;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.arc(0, 0, 29, 0, TWO_PI);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 27, 0, TWO_PI);
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, TWO_PI);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate((i / 8) * TWO_PI);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(22.5, -4);
        ctx.lineTo(22.5, 4);
        ctx.stroke();
        poly2d(ctx, [39, 0, 26.5, -2.8, 22.5, 0, 26.5, 2.8]);
        ctx.fillStyle = i % 2 === 0 ? glowCss : '#fef08a';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(23.5, 0);
        ctx.lineTo(36.5, 0);
        ctx.stroke();
        ctx.restore();
      }
    } else if (v.wingsKind === 'cloth' || v.wingsKind === 'royal_gold' || v.wingsKind === 'thunder') {
      ctx.rotate(Math.sin(elapsedSec * 4) * 0.05);
      if (v.wingsKind === 'royal_gold') {
        poly2d(ctx, [-15, -4, 15, -4, 24, 29, 12, 33, 0, 35, -12, 33, -24, 29]);
        ctx.fillStyle = hexToCss(darkenHex(v.wings.visual.primaryColor, 0.85));
        ctx.fill();
        ctx.strokeStyle = '#1b0d09';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        poly2d(ctx, [-11, 0, 11, 0, 17, 27, 0, 31, -17, 27]);
        ctx.fillStyle = '#991b1b';
        ctx.fill();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#34d399';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 24.5, 4.2, 0, TWO_PI);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(-11, 21.5, 3.4, 0, TWO_PI);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(11, 21.5, 3.4, 0, TWO_PI);
        ctx.fill();
        ctx.stroke();
      } else if (v.wingsKind === 'thunder') {
        poly2d(ctx, [-14, -4, 14, -4, 25, 22, 13, 30, 5, 22, 0, 32, -5, 22, -14, 30, -24, 22]);
        ctx.fillStyle = pri;
        ctx.fill();
        ctx.strokeStyle = '#0b0811';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.3;
        ctx.beginPath();
        ctx.moveTo(-8, 1);
        ctx.lineTo(-15, 11);
        ctx.lineTo(-8, 13);
        ctx.lineTo(-14, 24);
        ctx.moveTo(8, 1);
        ctx.lineTo(15, 11);
        ctx.lineTo(8, 13);
        ctx.lineTo(14, 24);
        ctx.stroke();
      } else {
        poly2d(ctx, [-12.5, -2, 12.5, -2, 17, 27, 6, 23, -3.5, 28, -16, 24]);
        ctx.fillStyle = pri;
        ctx.fill();
        ctx.strokeStyle = '#0b0811';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    } else {
      // Twin animated wings (dragon / cyber / abyss / angel)
      const wingExpand = v.dominantSetId === 'dragon_sovereign' && v.dominantSetCount >= 4 ? 1.1 : 1.0;
      for (const dir of [-1, 1] as const) {
        ctx.save();
        ctx.translate(dir * 6, 0);
        ctx.scale(wingExpand, wingExpand);
        ctx.rotate(dir === -1 ? -0.08 + flap : 0.08 - flap);
        if (v.wingsKind === 'dragon') {
          // Multi-ribbed fiery dragon wing matching live PixiJS & mockup!
          ctx.beginPath();
          ctx.moveTo(0, 1);
          ctx.lineTo(dir * 19, -22);
          ctx.lineTo(dir * 45, -26);
          ctx.quadraticCurveTo(dir * 38, -11, dir * 43, -2);
          ctx.quadraticCurveTo(dir * 34, 3, dir * 36, 13);
          ctx.quadraticCurveTo(dir * 25, 11, dir * 23, 21);
          ctx.quadraticCurveTo(dir * 12, 12, dir * 8, 17);
          ctx.quadraticCurveTo(dir * 4, 10, 0, 10);
          ctx.closePath();
          ctx.fillStyle = '#991b1b';
          ctx.fill();
          ctx.strokeStyle = '#1b0d09';
          ctx.lineWidth = 2.4;
          ctx.stroke();

          // Glowing orange-gold fiery inner membrane
          ctx.beginPath();
          ctx.moveTo(dir * 3, 2);
          ctx.lineTo(dir * 18, -17);
          ctx.lineTo(dir * 41, -21);
          ctx.quadraticCurveTo(dir * 34, -10, dir * 37, -3);
          ctx.lineTo(dir * 28, 8);
          ctx.lineTo(dir * 19, 14);
          ctx.lineTo(dir * 8, 10);
          ctx.closePath();
          ctx.fillStyle = 'rgba(255, 107, 26, 0.86)';
          ctx.fill();

          poly2d(ctx, [dir * 6, 1, dir * 18, -14, dir * 34, -16, dir * 28, -4, dir * 16, 4]);
          ctx.fillStyle = 'rgba(251, 191, 36, 0.78)';
          ctx.fill();

          // Finger ribs
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(dir * 19, -22);
          ctx.lineTo(dir * 43, -2);
          ctx.moveTo(dir * 19, -22);
          ctx.lineTo(dir * 36, 13);
          ctx.moveTo(dir * 16, -17);
          ctx.lineTo(dir * 23, 21);
          ctx.stroke();

          // Leading wing arm bone + elbow talon
          ctx.strokeStyle = '#1b0d09';
          ctx.lineWidth = 4.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(0, 1);
          ctx.lineTo(dir * 19, -22);
          ctx.lineTo(dir * 45, -26);
          ctx.stroke();
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 2.4;
          ctx.stroke();
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 1.1;
          ctx.stroke();

          poly2d(ctx, [dir * 17, -21, dir * 21, -31, dir * 24, -22]);
          ctx.fillStyle = '#f5deb3';
          ctx.fill();
          ctx.strokeStyle = '#1b0d09';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        } else if (v.wingsKind === 'cyber') {
          poly2d(ctx, [0, -3, dir * 11, -13, dir * 16, -6, dir * 11, 5, dir * 2, 7]);
          ctx.fillStyle = '#0f172a';
          ctx.fill();
          ctx.strokeStyle = glowCss;
          ctx.lineWidth = 1.4;
          ctx.stroke();
          const blades = [
            [9, -14, 48, -26, 39, -13, glowCss],
            [12, -6, 45, -11, 36, -1, sec],
            [11, 2, 39, 4, 30, 12, glowCss],
            [8, 8, 29, 14, 20, 21, sec],
          ] as const;
          for (const [x0, y0, x1, y1, x2, y2, col] of blades) {
            poly2d(ctx, [dir * x0, y0, dir * x1, y1, dir * x2, y2]);
            ctx.fillStyle = col;
            ctx.globalAlpha = 0.8;
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        } else {
          poly2d(ctx, [0, -1, dir * 17, -20, dir * 40, -18, dir * 35, -5, dir * 37, 5, dir * 26, 12, dir * 14, 19, 0, 10]);
          ctx.fillStyle = v.wingsKind === 'abyss' ? '#160b24' : pri;
          ctx.fill();
          ctx.strokeStyle = v.wingsKind === 'abyss' ? glowCss : '#0b0811';
          ctx.lineWidth = 2.0;
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // --- LAYER 2: Offhand ---
  if (v.offhand && v.offhandKind !== 'none') {
    const pri = hexToCss(v.offhand.visual.primaryColor);
    const sec = hexToCss(v.offhand.visual.secondaryColor);
    const glow = v.offhand.visual.glowColor;
    const glowCss = hexToCss(glow);
    const floating =
      v.offhandKind === 'spellbook' || v.offhandKind === 'sword_case' || Boolean(v.offhand.visual.floatingOffhand);
    const ox = floating ? -25 : -18;
    const oy = floating ? -33 + Math.sin(elapsedSec * 4.2) * 3.8 : -23 + breath;

    if (RARITY_RANK[v.offhand.rarity] >= RARITY_RANK.blue) {
      drawRadialGlow2d(ctx, ox, oy, 22, 22, glow, 0.44);
    }

    ctx.save();
    ctx.translate(ox, oy);
    if (v.offhandKind === 'holo_shield') {
      const outer: number[] = [];
      const mid: number[] = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TWO_PI - Math.PI * 0.5;
        outer.push(Math.cos(a) * 15, Math.sin(a) * 17.5);
        mid.push(Math.cos(a) * 10, Math.sin(a) * 11.8);
      }
      poly2d(ctx, outer);
      ctx.fillStyle = glowCss;
      ctx.globalAlpha = 0.34;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      poly2d(ctx, mid);
      ctx.strokeStyle = sec;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 2.8, 0, TWO_PI);
      ctx.fill();
    } else if (v.offhandKind === 'dragon_tower') {
      poly2d(ctx, [-12, -15, -6, -21, 0, -18, 6, -21, 12, -15, 13.5, 4, 7, 14, 0, 21, -7, 14, -13.5, 4]);
      ctx.fillStyle = hexToCss(darkenHex(v.offhand.visual.primaryColor, 0.72));
      ctx.fill();
      ctx.strokeStyle = '#f5deb3';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      for (const dir of [-1, 1] as const) {
        poly2d(ctx, [dir * 12, -13, dir * 15, -19, dir * 7, -18, dir * 8, -9]);
        ctx.fillStyle = '#f59e0b';
        ctx.fill();
        ctx.strokeStyle = '#1b0d09';
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
      ctx.strokeStyle = '#ff6b1a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-7, -10);
      ctx.lineTo(-3, -3);
      ctx.lineTo(-8, 4);
      ctx.moveTo(7, -10);
      ctx.lineTo(3, -3);
      ctx.lineTo(8, 4);
      ctx.stroke();
      poly2d(ctx, [0, -11, 6.5, -2, 4, 8, 0, 12, -4, 8, -6.5, -2]);
      ctx.fillStyle = glowCss;
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      poly2d(ctx, [0, -6.5, 3, -1, 0, 6.5, -3, -1]);
      ctx.fillStyle = '#fff8dc';
      ctx.fill();
    } else if (v.offhandKind === 'spellbook') {
      poly2d(ctx, [-14, -7.5, -1, -5.5, -1, 10, -13, 8]);
      ctx.fillStyle = '#fef3c7';
      ctx.fill();
      ctx.strokeStyle = pri;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      poly2d(ctx, [14, -7.5, 1, -5.5, 1, 10, 13, 8]);
      ctx.fill();
      ctx.stroke();
      poly2d(ctx, [0, -18, 4.2, -12, 0, -6.5, -4.2, -12]);
      ctx.fillStyle = glowCss;
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -12, 1.6, 0, TWO_PI);
      ctx.fill();
    } else if (v.offhandKind === 'sword_case') {
      poly2d(ctx, [-7, -12, -12, -25, 0, -28, 12, -25, 7, -12]);
      ctx.fillStyle = glowCss;
      ctx.globalAlpha = 0.34;
      ctx.fill();
      ctx.globalAlpha = 1;
      poly2d(ctx, [-7, -12, 7, -12, 8.5, 11, 0, 17, -8.5, 11]);
      ctx.fillStyle = pri;
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 1, 3.2, 0, TWO_PI);
      ctx.fill();
      for (const [hx, dx, len] of [
        [-5, -2.8, 9],
        [-2.5, -1.2, 11],
        [0, 0, 13],
        [2.5, 1.2, 11],
        [5, 2.8, 9],
      ] as const) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(hx, -12);
        ctx.lineTo(hx + dx, -12 - len);
        ctx.stroke();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(hx + dx * 0.55 - 2, -12 - len * 0.55);
        ctx.lineTo(hx + dx * 0.55 + 2, -12 - len * 0.55);
        ctx.stroke();
      }
    } else if (v.offhandKind === 'dagger') {
      poly2d(ctx, [0, -17, 4.4, -2, 0, 5, -4.4, -2]);
      ctx.fillStyle = pri;
      ctx.fill();
      ctx.strokeStyle = '#0b0811';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(-6, 3, 12, 3.2, 1.2);
      ctx.fill();
    } else {
      ctx.fillStyle = pri;
      ctx.strokeStyle = '#0b0811';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, TWO_PI);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = sec;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 9.2, 0, TWO_PI);
      ctx.stroke();
      ctx.fillStyle = glowCss;
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();
  }

  // --- LAYER 3: Legs + Boots ---
  {
    const pri = hexToCss(v.boots?.visual.primaryColor ?? 0x475569);
    const sec = hexToCss(v.boots?.visual.secondaryColor ?? 0x94a3b8);
    const glow = v.boots?.visual.glowColor ?? 0x38bdf8;
    const glowCss = hexToCss(glow);
    const showGlow = v.boots !== null && RARITY_RANK[v.boots.rarity] >= RARITY_RANK.purple;
    for (const lx of [-6, 6]) {
      if (showGlow) {
        drawRadialGlow2d(ctx, lx, -2, 12, 7.5, glow, 0.58);
      }
      ctx.fillStyle = '#1a1e2e';
      ctx.strokeStyle = '#0b0811';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(lx - 4.4, -15.5, 8.8, 8.2, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pri;
      ctx.strokeStyle = '#0b0811';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(lx - 5.4, -9.8, 11.8, 9.2, 3.4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = sec;
      ctx.beginPath();
      ctx.roundRect(lx - 5.6, -11, 11.2, 3.6, 1.5);
      ctx.fill();
      ctx.stroke();

      if (v.bootsKind === 'dragon') {
        poly2d(ctx, [lx, -13.2, lx + 3.4, -9.6, lx, -6.5, lx - 3.4, -9.6]);
        ctx.fillStyle = '#f59e0b';
        ctx.fill();
        ctx.strokeStyle = '#1b0d09';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.fillStyle = '#ff6b1a';
        ctx.fillRect(lx - 4.5, -2.5, 10, 2.4);
        ctx.fillStyle = '#fff8dc';
        ctx.fillRect(lx - 2.8, -1.9, 6.5, 1.1);
      } else if (v.bootsKind === 'cyber') {
        ctx.fillStyle = '#00f5ff';
        ctx.fillRect(lx - 4.2, -2.4, 9.4, 2.4);
        poly2d(ctx, [lx - 1.5, 0, lx + 2.5, 0, lx + 0.5, 5]);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      } else if (v.bootsKind === 'cloud') {
        ctx.fillStyle = '#f0fdfa';
        ctx.beginPath();
        ctx.arc(lx - 4.8, -8, 3, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(lx + 5, -7.8, 2.6, 0, TWO_PI);
        ctx.fill();
      } else if (v.bootsKind === 'ghost_fire') {
        poly2d(ctx, [lx - 5, -8, lx - 9, -14, lx - 3, -10]);
        ctx.fillStyle = glowCss;
        ctx.fill();
      }
    }
  }

  // --- LAYER 4: Torso + Chest Armor + Pauldrons ---
  ctx.save();
  ctx.translate(0, -24 + breath);
  {
    const priHex = v.armor?.visual.primaryColor ?? 0x3b82f6;
    const pri = hexToCss(priHex);
    const sec = hexToCss(v.armor?.visual.secondaryColor ?? 0x94a3b8);
    const glow = v.armor?.visual.glowColor ?? 0x38bdf8;
    const glowCss = hexToCss(glow);

    ctx.fillStyle = pri;
    ctx.strokeStyle = '#0b0811';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.roundRect(-12.5, -11.5, 25, 22.5, 6);
    ctx.fill();
    ctx.stroke();

    // Belt + tasset tabard + gold buckle
    ctx.fillStyle = hexToCss(darkenHex(priHex, 0.72));
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.2;
    poly2d(ctx, [-5, 9.2, 5, 9.2, 3.6, 14.8, 0, 16.5, -3.6, 14.8]);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = sec;
    ctx.beginPath();
    ctx.roundRect(-13, 5.2, 26, 4.6, 2);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#1b0d09';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-3.6, 4.6, 7.2, 5.8, 1.5);
    ctx.fill();
    ctx.stroke();

    if (v.armorKind === 'dragon') {
      // Sculpted obsidian-crimson scale breastplate + gold filigree + spiked dragon pauldrons
      poly2d(ctx, [-11, -10, 11, -10, 8.8, 4.5, 0, 6.2, -8.8, 4.5]);
      ctx.fillStyle = '#260c0c';
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.9;
      ctx.stroke();

      ctx.strokeStyle = '#b91c1c';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-8.5, -6);
      ctx.lineTo(0, -1.5);
      ctx.lineTo(8.5, -6);
      ctx.stroke();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-7.5, -1.5);
      ctx.lineTo(0, 3);
      ctx.lineTo(7.5, -1.5);
      ctx.stroke();

      for (const dir of [-1, 1] as const) {
        poly2d(ctx, [dir * 14, -12, dir * 24, -20.5, dir * 20, -10]);
        ctx.fillStyle = '#f59e0b';
        ctx.fill();
        ctx.strokeStyle = '#1b0d09';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        poly2d(ctx, [dir * 9.5, -11.5, dir * 23, -15.5, dir * 22.5, -3.5, dir * 13, 0, dir * 9.5, -2.5]);
        ctx.fillStyle = '#7f1d1d';
        ctx.fill();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      poly2d(ctx, [0, -8.8, 5.2, -2.5, 0, 3.8, -5.2, -2.5]);
      ctx.fillStyle = '#ff6b1a';
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      poly2d(ctx, [0, -5.4, 2.6, -2.5, 0, 0.8, -2.6, -2.5]);
      ctx.fillStyle = '#fff8dc';
      ctx.fill();
    } else if (v.armorKind === 'cyber') {
      poly2d(ctx, [-11.5, -10.5, 11.5, -10.5, 9.2, 4.5, -9.2, 4.5]);
      ctx.fillStyle = '#0b1222';
      ctx.fill();
      ctx.strokeStyle = glowCss;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      for (const dir of [-1, 1] as const) {
        poly2d(ctx, [dir * 10, -11.5, dir * 23, -15, dir * 19.5, -3, dir * 10, -3.5]);
        ctx.fillStyle = '#111c33';
        ctx.fill();
        ctx.strokeStyle = glowCss;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      ctx.fillStyle = glowCss;
      ctx.beginPath();
      ctx.arc(0, -3, 4.6, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -3, 2.2, 0, TWO_PI);
      ctx.fill();
    } else if (v.armorKind === 'lotus') {
      poly2d(ctx, [-12.5, -10.5, 12.5, -10.5, 16, 13, 0, 15.5, -16, 13]);
      ctx.fillStyle = pri;
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      for (const dir of [-1, 1] as const) {
        poly2d(ctx, [dir * 10.5, -10.5, dir * 21.5, -16.5, dir * 18.5, -4.5, dir * 10, -3.5]);
        ctx.fillStyle = '#f59e0b';
        ctx.fill();
        ctx.strokeStyle = '#0b0811';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, -2.5, 4.4, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = glowCss;
      ctx.beginPath();
      ctx.arc(0, -2.5, 3.2, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.fill();
    } else if (v.armorKind === 'thunder' || v.armorKind === 'abyss') {
      for (const dir of [-1, 1] as const) {
        poly2d(ctx, [dir * 10, -11, dir * 22.5, -16.5, dir * 19, -3, dir * 10, -3]);
        ctx.fillStyle = v.armorKind === 'thunder' ? '#f59e0b' : pri;
        ctx.fill();
        ctx.strokeStyle = v.armorKind === 'thunder' ? '#0b0811' : glowCss;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      if (v.armorKind === 'thunder') {
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-2.5, -8);
        ctx.lineTo(2.5, -2.5);
        ctx.lineTo(-1.8, -1.5);
        ctx.lineTo(3, 4);
        ctx.stroke();
      } else {
        poly2d(ctx, [0, -7.8, 4.4, -2.2, 0, 3.6, -4.4, -2.2]);
        ctx.fillStyle = sec;
        ctx.fill();
      }
    } else {
      ctx.fillStyle = sec;
      ctx.strokeStyle = '#0b0811';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(-14, -7, 7, 5.5, 0, 0, TWO_PI);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(14, -7, 7, 5.5, 0, 0, TWO_PI);
      ctx.fill();
      ctx.stroke();
    }

    if (v.hasArmorPulse) {
      const pulseA = 0.36 + 0.36 * (0.5 + 0.5 * Math.sin(elapsedSec * 4.8));
      drawRadialGlow2d(ctx, 0, -2.5, 20, 18, glow, pulseA);
    }
  }
  ctx.restore();

  // --- LAYER 5: Chibi Head + Helmet + Glowing Eyes ---
  ctx.save();
  ctx.translate(0, -47 + breath * 1.08);
  {
    // Base chibi head
    ctx.fillStyle = '#261b2c';
    ctx.strokeStyle = '#0b0811';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(0, -2, 16, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fde2c8';
    ctx.strokeStyle = '#3b211a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 13.8, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();

    poly2d(ctx, [-14.2, -3.5, -12.5, -14, -5.5, -17.2, 1.2, -18.2, 9.4, -15.2, 14.2, -5.5, 10.2, -7.8, 5.4, -3.5, 1, -9.2, -4.2, -3.6, -9.2, -8.2]);
    ctx.fillStyle = '#31233a';
    ctx.fill();

    // Expressive eyes
    ctx.fillStyle = '#161224';
    ctx.beginPath();
    ctx.ellipse(-3.5, 1.5, 2.5, 3.2, 0, 0, TWO_PI);
    ctx.ellipse(5.5, 1.5, 2.5, 3.2, 0, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-2.6, 0.2, 1.05, 0, TWO_PI);
    ctx.arc(6.4, 0.2, 1.05, 0, TWO_PI);
    ctx.fill();

    // Helmet
    if (v.helmet && v.helmetKind !== 'none') {
      const pri = hexToCss(v.helmet.visual.primaryColor);
      const sec = hexToCss(v.helmet.visual.secondaryColor);
      const glow = v.helmet.visual.glowColor;
      const glowCss = hexToCss(glow);

      if (v.helmetKind === 'dragon') {
        // Proposal 1 Dragon Sovereign Crown Helm
        ctx.beginPath();
        ctx.arc(0, -2, 16.4, Math.PI * 0.98, Math.PI * 0.02);
        ctx.lineTo(16, 4.5);
        ctx.lineTo(11, 9.5);
        ctx.lineTo(7, 4.5);
        ctx.lineTo(-7, 4.5);
        ctx.lineTo(-11, 9.5);
        ctx.lineTo(-16, 4.5);
        ctx.closePath();
        ctx.fillStyle = '#7f1d1d';
        ctx.fill();
        ctx.strokeStyle = '#1b0d09';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        poly2d(ctx, [-12.5, -3.5, 0, -1, 12.5, -3.5, 11.5, 4.8, 0, 3.2, -11.5, 4.8]);
        ctx.fillStyle = 'rgba(17, 7, 8, 0.94)';
        ctx.fill();

        poly2d(ctx, [-15.8, -5.5, 0, -2.2, 15.8, -5.5, 14.5, -1.5, 0, 1.5, -14.5, -1.5]);
        ctx.fillStyle = '#f59e0b';
        ctx.fill();
        ctx.strokeStyle = '#1b0d09';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        poly2d(ctx, [-2.4, -3, 2.4, -3, 1.6, 5.2, 0, 7.2, -1.6, 5.2]);
        ctx.fillStyle = '#f59e0b';
        ctx.fill();
        ctx.stroke();

        for (const dir of [-1, 1] as const) {
          ctx.beginPath();
          ctx.moveTo(dir * 9.5, -11.5);
          ctx.quadraticCurveTo(dir * 22, -17, dir * 27, -30);
          ctx.quadraticCurveTo(dir * 23, -12, dir * 13.5, -6.5);
          ctx.closePath();
          ctx.fillStyle = '#f59e0b';
          ctx.fill();
          ctx.strokeStyle = '#1b0d09';
          ctx.lineWidth = 1.8;
          ctx.stroke();

          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(dir * 13, -10.5);
          ctx.quadraticCurveTo(dir * 21.5, -16.5, dir * 26.2, -28.5);
          ctx.stroke();
        }

        poly2d(ctx, [0, -25.5, 6.2, -13, 3.2, -6.5, -3.2, -6.5, -6.2, -13]);
        ctx.fillStyle = '#f59e0b';
        ctx.fill();
        ctx.strokeStyle = '#1b0d09';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        poly2d(ctx, [0, -21.5, 3.8, -13, 0, -8.5, -3.8, -13]);
        ctx.fillStyle = glowCss;
        ctx.fill();
      } else if (v.helmetKind === 'cyber') {
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#0b0811';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-16.4, -17, 32.8, 22.8, 10.5);
        ctx.fill();
        ctx.stroke();
        for (const dir of [-1, 1] as const) {
          poly2d(ctx, [dir * 15, -7, dir * 24.5, -17.5, dir * 19.5, -0.5]);
          ctx.fillStyle = '#1e293b';
          ctx.fill();
          ctx.strokeStyle = glowCss;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        ctx.fillStyle = '#050811';
        ctx.strokeStyle = glowCss;
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.roundRect(-12.5, -3.2, 26, 7.6, 3.8);
        ctx.fill();
        ctx.stroke();
        drawRadialGlow2d(ctx, 0.5, 0.5, 20, 9.5, glow, 0.78);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(-8.5, -0.8, 18, 2.2, 1);
        ctx.fill();
      } else if (v.helmetKind === 'lotus') {
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#0b0811';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-14.8, -14.5, 29.6, 5.4, 2.2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-22, -15.5);
        ctx.lineTo(22, -15.5);
        ctx.stroke();
        poly2d(ctx, [-12, -13.5, -14, -22, -6, -15.5]);
        ctx.fillStyle = pri;
        ctx.fill();
        poly2d(ctx, [12, -13.5, 14, -22, 6, -15.5]);
        ctx.fill();
        poly2d(ctx, [0, -29.5, 5.2, -16, 0, -11.5, -5.2, -16]);
        ctx.fillStyle = glowCss;
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else if (v.helmetKind === 'reaper') {
        poly2d(ctx, [-17.5, 6.5, -18.5, -9, -11, -21, 0, -26.5, 11.5, -20.5, 18.5, -8.5, 17.5, 6.5, 12.5, -4, -12.5, -4]);
        ctx.fillStyle = '#160a24';
        ctx.fill();
        ctx.strokeStyle = glowCss;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#05020a';
        ctx.beginPath();
        ctx.roundRect(-11.5, -4.5, 23, 11.8, 4.5);
        ctx.fill();
      } else if (v.helmetKind === 'gold_crown') {
        poly2d(ctx, [-15, -8.5, -17.5, -22, -9.5, -15, -5.5, -23.5, 0, -27.5, 5.5, -23.5, 9.5, -15, 17.5, -22, 15, -8.5]);
        ctx.fillStyle = '#f59e0b';
        ctx.fill();
        ctx.strokeStyle = '#1b0d09';
        ctx.lineWidth = 1.9;
        ctx.stroke();
        poly2d(ctx, [0, -20.5, 3.8, -15.5, 0, -11.5, -3.8, -15.5]);
        ctx.fillStyle = '#34d399';
        ctx.fill();
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(-9.5, -14.2, 2.3, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(9.5, -14.2, 2.3, 0, TWO_PI);
        ctx.fill();
      } else if (v.helmetKind === 'thunder') {
        ctx.fillStyle = pri;
        ctx.strokeStyle = '#0b0811';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -2, 16.2, Math.PI, 0);
        ctx.fill();
        ctx.stroke();
        for (const dir of [-1, 1] as const) {
          poly2d(ctx, [dir * 12, -10, dir * 27, -25, dir * 23, -15, dir * 25.5, -11, dir * 19, -8, dir * 14, -3]);
          ctx.fillStyle = '#fef08a';
          ctx.fill();
          ctx.strokeStyle = '#0b0811';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = pri;
        ctx.strokeStyle = '#0b0811';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(0, -2, 15.8, Math.PI, 0);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = sec;
        ctx.beginPath();
        ctx.roundRect(-15.8, -5.2, 31.6, 4.6, 2);
        ctx.fill();
      }

      if (v.eyeGlowColor !== null && v.helmetKind !== 'cyber') {
        drawRadialGlow2d(ctx, -4.4, 1.9, 8.5, 5.5, v.eyeGlowColor, 0.88);
        drawRadialGlow2d(ctx, 6.4, 1.9, 8.5, 5.5, v.eyeGlowColor, 0.88);
        if (v.helmetKind === 'dragon' || v.helmetKind === 'reaper' || v.helmetKind === 'thunder') {
          ctx.fillStyle = hexToCss(v.eyeGlowColor);
          poly2d(ctx, [-7.6, 0.2, -1.2, 1.8, -2.6, 3.6, -7.0, 2.2]);
          ctx.fill();
          poly2d(ctx, [9.6, 0.2, 3.2, 1.8, 4.6, 3.6, 9.0, 2.2]);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          poly2d(ctx, [-6.0, 1.0, -2.5, 1.9, -3.2, 2.8, -5.7, 2.0]);
          ctx.fill();
          poly2d(ctx, [8.0, 1.0, 4.5, 1.9, 5.2, 2.8, 7.7, 2.0]);
          ctx.fill();
        } else {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(-3.5, 1.5, 1.35, 0, TWO_PI);
          ctx.arc(5.5, 1.5, 1.35, 0, TWO_PI);
          ctx.fill();
        }
      }
    }
  }
  ctx.restore();

  // --- LAYER 6: Main Weapon with Blazing Molten / Plasma Glow ---
  ctx.save();
  const wepX = v.weaponArchetype === 'flyingsword' ? 23 : 13.5;
  const wepY = v.weaponArchetype === 'flyingsword' ? -34 + Math.sin(elapsedSec * 4.5) * 3.5 : -22 + breath;
  const wepRot =
    v.weaponArchetype === 'staff'
      ? -1.1
      : v.weaponArchetype === 'bow'
        ? -0.1
        : -0.74 + Math.sin(elapsedSec * 3.2) * 0.06;
  ctx.translate(wepX, wepY);
  ctx.rotate(wepRot);
  const portraitBladeBonus =
    v.dominantSetId === 'astral_saber' && v.dominantSetCount >= 6
      ? 1.18
      : v.dominantSetId === 'dragon_sovereign' && v.dominantSetCount >= 6
        ? 1.1
        : 1.0;
  ctx.scale(v.weaponLengthScale * portraitBladeBonus, v.weaponLengthScale * portraitBladeBonus);
  {
    const pri = hexToCss(v.weaponPrimary);
    const sec = hexToCss(v.weaponSecondary);
    const glow = v.weaponGlowColor;
    const glowCss = hexToCss(glow);

    if (v.weaponArchetype === 'doublesaber') {
      const secondHex = v.weaponSecondary !== v.weaponPrimary ? v.weaponSecondary : glow;
      const secondCss = hexToCss(secondHex);
      drawRadialGlow2d(ctx, 32, 0, 36, 14, glow, 0.78);
      drawRadialGlow2d(ctx, -32, 0, 36, 14, secondHex, 0.78);

      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#0b0811';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.roundRect(-12, -3.6, 24, 7.2, 2.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = glowCss;
      ctx.beginPath();
      ctx.roundRect(12, -3.8, 40, 7.6, 3.8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(12.5, -1.7, 38, 3.4, 1.7);
      ctx.fill();

      ctx.fillStyle = secondCss;
      ctx.beginPath();
      ctx.roundRect(-52, -3.8, 40, 7.6, 3.8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(-50.5, -1.7, 38, 3.4, 1.7);
      ctx.fill();
    } else if (v.weaponArchetype === 'saber' && v.isPlasmaBlade) {
      drawRadialGlow2d(ctx, 29, 0, 38, 16, glow, 0.82);
      ctx.fillStyle = v.isGreedSaber ? '#92400e' : '#1e293b';
      ctx.beginPath();
      ctx.roundRect(-9.5, -2.6, 12, 5.2, 2);
      ctx.fill();
      ctx.fillStyle = v.isGreedSaber ? '#f59e0b' : sec;
      ctx.beginPath();
      ctx.roundRect(1.8, -7, 4.8, 14, 2);
      ctx.fill();

      ctx.fillStyle = glowCss;
      ctx.beginPath();
      ctx.roundRect(6, -3.8, 46, 7.6, 3.8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(7, -1.7, 43.5, 3.4, 1.7);
      ctx.fill();
    } else if (v.weaponArchetype === 'greatsword' && v.isScytheWeapon) {
      drawRadialGlow2d(ctx, 48, 12, 34, 30, glow, 0.62);
      ctx.fillStyle = '#1a0b2e';
      ctx.strokeStyle = '#0b0811';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-18, -2.5, 62, 5, 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(41, -4);
      ctx.quadraticCurveTo(56, -6, 61, 8);
      ctx.quadraticCurveTo(56, 25, 36, 33);
      ctx.quadraticCurveTo(47, 19, 46, 9);
      ctx.quadraticCurveTo(45, 3, 37, 2);
      ctx.closePath();
      ctx.fillStyle = '#2e1065';
      ctx.fill();
      ctx.strokeStyle = '#0b0811';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.strokeStyle = sec;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(46, 5);
      ctx.quadraticCurveTo(52, 16, 37, 32);
      ctx.quadraticCurveTo(55, 22, 58, 8);
      ctx.stroke();
    } else if (v.weaponArchetype === 'greatsword' && v.isDragonGreatsword) {
      drawRadialGlow2d(ctx, 36, 0, 48, 22, MAGMA_ORANGE, 0.68);
      drawRadialGlow2d(ctx, 52, 0, 24, 14, GOLD_BRIGHT, 0.54);
      ctx.fillStyle = '#1c1210';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-14, -3.2, 15, 6.4, 2.2);
      ctx.fill();
      ctx.stroke();

      poly2d(ctx, [0, -14, 9, -8.5, 11, -5, 11, 5, 9, 8.5, 0, 14, 4.5, 0]);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.strokeStyle = '#1b0d09';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      poly2d(ctx, [8, -8.5, 22, -9.8, 26, -7.2, 34, -10.8, 49, -9.2, 65, 0, 49, 9.2, 34, 10.8, 26, 7.2, 22, 9.8, 8, 8.5]);
      ctx.fillStyle = '#26100e';
      ctx.fill();
      ctx.strokeStyle = '#1b0d09';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      poly2d(ctx, [10, -7.2, 22, -8.2, 34, -9, 48, -7.5, 62, 0, 48, 7.5, 34, 9, 22, 8.2, 10, 7.2]);
      ctx.fillStyle = '#ff6b1a';
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      poly2d(ctx, [11, -2.8, 48, -2.4, 58, 0, 48, 2.4, 11, 2.8]);
      ctx.fillStyle = '#fef08a';
      ctx.fill();
      poly2d(ctx, [13, -1.4, 46, -1.1, 53, 0, 46, 1.1, 13, 1.4]);
      ctx.fillStyle = '#fff8dc';
      ctx.fill();
    } else if (v.weaponArchetype === 'greatsword') {
      if (v.weaponGlow >= 0.3) drawRadialGlow2d(ctx, 35, 0, 44, 20, glow, 0.58);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(-12, -3, 14, 6, 2);
      ctx.fill();
      poly2d(ctx, [1, -11.5, 8.5, -7, 8.5, 7, 1, 11.5, 4, 0]);
      ctx.fillStyle = sec;
      ctx.fill();
      poly2d(ctx, [7, -8.2, 46, -9.4, 61, 0, 46, 9.4, 7, 8.2]);
      ctx.fillStyle = pri;
      ctx.fill();
      ctx.strokeStyle = '#0b0811';
      ctx.lineWidth = 2;
      ctx.stroke();
      poly2d(ctx, [11, -3, 46, -2.3, 54, 0, 46, 2.3, 11, 3]);
      ctx.fillStyle = v.weaponGlow >= 0.3 ? glowCss : '#ffffff';
      ctx.fill();
    } else if (v.weaponArchetype === 'hammer') {
      if (v.weaponGlow >= 0.25) drawRadialGlow2d(ctx, 32, 0, 28, 28, glow, 0.58);
      ctx.fillStyle = v.isAsgardHammer ? '#3b2618' : '#334155';
      ctx.beginPath();
      ctx.roundRect(-12, -2.8, 40, 5.6, 2);
      ctx.fill();
      poly2d(ctx, [21, -14.5, 42, -14.5, 46.5, -10, 46.5, 10, 42, 14.5, 21, 14.5, 18, 10, 18, -10]);
      ctx.fillStyle = pri;
      ctx.fill();
      ctx.strokeStyle = '#0b0811';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(17.5, -14.5, 4.8, 29);
      ctx.fillRect(41.2, -14.5, 4.8, 29);
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(27, -7.5);
      ctx.lineTo(35, -1.5);
      ctx.lineTo(29.5, 1);
      ctx.lineTo(37.5, 8);
      ctx.stroke();
    } else if (v.weaponArchetype === 'staff') {
      drawRadialGlow2d(ctx, 45, 0, 26, 26, glow, 0.74);
      ctx.fillStyle = pri;
      ctx.beginPath();
      ctx.roundRect(-15, -2.6, 50, 5.2, 2.2);
      ctx.fill();
      poly2d(ctx, [45, -8.5, 53.5, 0, 45, 8.5, 36.5, 0]);
      ctx.fillStyle = glowCss;
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(45, 0, 3.8, 0, TWO_PI);
      ctx.fill();
    } else if (v.weaponArchetype === 'flyingsword') {
      drawRadialGlow2d(ctx, 28, 0, 36, 15, glow, 0.74);
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-11, 0);
      ctx.quadraticCurveTo(-18, 4, -22, 1);
      ctx.stroke();
      poly2d(ctx, [-1, -8.8, 5, -5.5, 7, 0, 5, 5.5, -1, 8.8, 2.5, 0]);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      poly2d(ctx, [5, -5.2, 40, -3.8, 53, 0, 40, 3.8, 5, 5.2]);
      ctx.fillStyle = glowCss;
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      poly2d(ctx, [7, -2.2, 38, -1.6, 47, 0, 38, 1.6, 7, 2.2]);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    } else if (v.weaponArchetype === 'bow') {
      drawRadialGlow2d(ctx, 17, 0, 24, 28, glow, 0.58);
      ctx.strokeStyle = pri;
      ctx.lineWidth = 4.4;
      ctx.beginPath();
      ctx.moveTo(0, -22);
      ctx.quadraticCurveTo(18.5, 0, 0, 22);
      ctx.stroke();
      ctx.strokeStyle = glowCss;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(0, -21);
      ctx.lineTo(-7, 0);
      ctx.lineTo(0, 21);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(25, 0);
      ctx.stroke();
    } else {
      if (v.weaponGlow >= 0.28) drawRadialGlow2d(ctx, 27, 0, 28, 12, glow, 0.44);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(-9.5, -2.6, 12, 5.2, 2);
      ctx.fill();
      ctx.fillStyle = sec;
      ctx.beginPath();
      ctx.roundRect(1.8, -7, 4.8, 14, 2);
      ctx.fill();
      poly2d(ctx, [6, -4.5, 43, -3.3, 52, 0, 43, 3.3, 6, 4.5]);
      ctx.fillStyle = pri;
      ctx.fill();
      ctx.strokeStyle = '#0b0811';
      ctx.lineWidth = 1.7;
      ctx.stroke();
    }
  }
  ctx.restore();

  // --- LAYER 7: Dark Gold Set Foreground Auras, Orbiting Motes & Sparkling Star Flares ---
  if (v.dominantSetId && v.dominantSetCount >= 2) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const themeCss = hexToCss(v.setThemeColor);
    const accentCss = hexToCss(v.setAccentColor);
    const cnt = v.dominantSetCount;

    if (v.dominantSetId === 'dragon_sovereign' && cnt >= 3) {
      ctx.globalAlpha = 0.48 + 0.22 * Math.sin(elapsedSec * 4.4);
      ctx.translate(0, -32 + breath);
      ctx.strokeStyle = themeCss;
      ctx.lineWidth = cnt >= 4 ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 29, 0, TWO_PI);
      ctx.stroke();
    } else if (v.dominantSetId === 'astral_saber' && cnt >= 3) {
      ctx.globalAlpha = 0.78;
      ctx.translate(0, -32 + breath);
      ctx.save();
      ctx.rotate(elapsedSec * 0.9);
      ctx.strokeStyle = themeCss;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 40, 15.5, 0, 0, TWO_PI);
      ctx.stroke();
      if (cnt >= 6) {
        ctx.strokeStyle = accentCss;
        ctx.beginPath();
        ctx.ellipse(0, 0, 16, 42, 0, 0, TWO_PI);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.52)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(0, 0, 44, 0, TWO_PI);
        ctx.stroke();
      }
      ctx.restore();
      if (cnt >= 5) {
        for (let i = 0; i < 4; i++) {
          const a = elapsedSec * 4.2 + (i / 4) * TWO_PI;
          const bx = Math.cos(a) * 35;
          const by = Math.sin(a) * 19;
          ctx.fillStyle = i % 2 === 0 ? '#00f5ff' : '#c026d3';
          ctx.beginPath();
          ctx.arc(bx, by, 3.2, 0, TWO_PI);
          ctx.fill();
        }
      }
    } else if (v.dominantSetId === 'celestial_lotus' && cnt >= 4) {
      ctx.globalAlpha = 0.8;
      ctx.translate(0, -32 + breath);
      ctx.rotate(elapsedSec * 1.0);
      const petals = cnt >= 6 ? 8 : 5;
      for (let i = 0; i < petals; i++) {
        const a = (i / petals) * TWO_PI;
        ctx.fillStyle = i % 2 === 0 ? themeCss : accentCss;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * 36, Math.sin(a) * 36, 6.2, 2.9, a, 0, TWO_PI);
        ctx.fill();
      }
    } else if (v.dominantSetId === 'asgard_thunder' && cnt >= 3) {
      ctx.globalAlpha = 0.55 + 0.42 * Math.abs(Math.sin(elapsedSec * 18));
      ctx.translate(0, -32 + breath);
      ctx.strokeStyle = accentCss;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-28, -14);
      ctx.lineTo(-17, -2);
      ctx.lineTo(-24, 6);
      ctx.lineTo(-13, 19);
      ctx.moveTo(28, -15);
      ctx.lineTo(18, -2);
      ctx.lineTo(24, 5);
      ctx.lineTo(14, 18);
      ctx.stroke();
    } else if (v.dominantSetId === 'abyss_reaper' && cnt >= 3) {
      ctx.globalAlpha = 0.72;
      ctx.translate(0, -32 + breath);
      ctx.strokeStyle = themeCss;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, TWO_PI);
      ctx.stroke();
      if (cnt >= 4) {
        ctx.strokeStyle = accentCss;
        ctx.beginPath();
        ctx.arc(0, 0, 38, 0, TWO_PI);
        ctx.stroke();
      }
    } else if (v.dominantSetId === 'greed_dragon' && cnt >= 2) {
      ctx.globalAlpha = 0.75;
      ctx.translate(0, -32 + breath);
      ctx.strokeStyle = themeCss;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 33, 0, TWO_PI);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (v.necklaceOrbitCount > 0 && v.necklaceOrbitColor !== null) {
    const orbCss = hexToCss(v.necklaceOrbitColor);
    for (let i = 0; i < v.necklaceOrbitCount; i++) {
      const a = elapsedSec * 2.6 + (i / v.necklaceOrbitCount) * TWO_PI;
      const mx = Math.cos(a) * 32;
      const my = -30 + Math.sin(a) * 12;
      drawRadialGlow2d(ctx, mx, my, 8, 8, v.necklaceOrbitColor, 0.78);
      drawStarSparkle2d(ctx, mx, my, 4.2, orbCss, 0.92);
    }
  }

  if (v.ambientParticleKind !== 'none') {
    const moteCss = hexToCss(v.ambientParticleColor);
    const accentCss = hexToCss(v.setAccentColor);
    for (let i = 0; i < 8; i++) {
      const cycle = (elapsedSec * (1.2 + (i % 3) * 0.35) + i * 0.95) % TWO_PI;
      const norm = cycle / TWO_PI;
      const px = Math.cos(cycle * 1.4 + i) * (20 + (i % 3) * 8);
      const py = -10 - norm * 62;
      const alpha = Math.sin(norm * Math.PI) * 0.88;
      if (i % 2 === 0) {
        drawStarSparkle2d(ctx, px, py, 4.8, i % 4 === 0 ? accentCss : moteCss, alpha);
      } else {
        drawRadialGlow2d(ctx, px, py, 6.2, 6.2, v.ambientParticleColor, alpha);
      }
    }
  }

  ctx.restore();
}
