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
  if (hasAny(tags, ['sword_case', 'case', 'scabbard', 'sheath', 'celestial_lotus', 'lotus', '剑匣', '九霄'])) return 'sword_case';
  if (hasAny(tags, ['book', 'grimoire', 'tome', 'codex', 'spell', '魔典', '魔法书', '法典'])) return 'spellbook';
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
  if (hasAny(tags, ['abyss', 'reaper', 'ghost', 'shadow', '鬼火', '幽影'])) return 'ghost_fire';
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
  if (hasAny(tags, ['celestial_lotus', 'lotus', 'robe', 'taiji', 'jade', '仙甲', '仙袍', '流云'])) return 'lotus';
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
  if (hasAny(tags, ['celestial_lotus', 'lotus', 'jade', '玉莲', '仙冠', '星冠'])) return 'lotus';
  if (hasAny(tags, ['abyss_reaper', 'abyss', 'reaper', 'hood', 'skull', '死神', '兜帽', '骷髅'])) return 'reaper';
  if (hasAny(tags, ['asgard_thunder', 'thunder', 'storm', '雷角', '雷神'])) return 'thunder';
  if (hasAny(tags, ['greed_dragon', 'gold', 'crown', 'king', '黄金', '王冠'])) return 'gold_crown';
  if (hasAny(tags, ['iron', 'steel', 'plate', 'knight', 'helm', '铁盔', '钢盔']) || RARITY_RANK[item.rarity] >= RARITY_RANK.blue) {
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

  // Ring ground rune aura (Orange/Red/DarkGold ring OR 4+ set pieces)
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

const AMBIENT_MOTE_COUNT = 8;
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
  private readonly groundRuneRing: Sprite;
  private readonly groundRuneGlow: Sprite;

  // Layer 1 nodes (Left & Right animated wing halves + center halo/cape)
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

  // Layer 6 nodes (Main Weapon Pivot + Plasma Additive Aura)
  private readonly weaponPivot = new Container();
  private readonly weaponGfx = new Graphics();
  private readonly weaponGlowA: Sprite;
  private readonly weaponGlowB: Sprite;

  // Layer 7 nodes (Additive VFX: Ambient sparks, Orbiting necklace motes, Set evolution auras, Awakening)
  private readonly setBackSpiritGfx = new Graphics();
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
    this.groundShadow.ellipse(0, 1, 21, 9).fill({ color: 0x05070d, alpha: 0.56 });
    this.groundRuneGlow = new Sprite(atlas.softGlow);
    this.groundRuneGlow.anchor.set(0.5);
    this.groundRuneGlow.blendMode = 'add';
    this.groundRuneGlow.scale.set(0.68, 0.3);
    this.groundRuneGlow.visible = false;

    this.groundRuneRing = new Sprite(atlas.ringGlow);
    this.groundRuneRing.anchor.set(0.5);
    this.groundRuneRing.blendMode = 'add';
    this.groundRuneRing.scale.set(0.62, 0.28);
    this.groundRuneRing.visible = false;

    this.layer0Ground.addChild(this.groundRuneGlow, this.groundRuneRing, this.groundShadow);

    // --- Layer 1 setup (Wings / Cape) ---
    this.wingGlowSprite = new Sprite(atlas.softGlow);
    this.wingGlowSprite.anchor.set(0.5);
    this.wingGlowSprite.blendMode = 'add';
    this.wingGlowSprite.position.set(0, -30);
    this.wingGlowSprite.visible = false;

    this.wingLeftPivot.position.set(-6, -32);
    this.wingRightPivot.position.set(6, -32);
    this.wingCenterPivot.position.set(0, -34);
    this.wingLeftPivot.addChild(this.wingLeftGfx);
    this.wingRightPivot.addChild(this.wingRightGfx);
    this.wingCenterPivot.addChild(this.wingCenterGfx);
    this.setBackSpiritGfx.blendMode = 'add';
    this.setBackSpiritGfx.visible = false;
    this.layer1Wings.addChild(
      this.setBackSpiritGfx,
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
    this.leftBootGlow.position.set(0, 12);
    this.leftBootGlow.visible = false;
    this.rightBootGlow = new Sprite(atlas.softGlow);
    this.rightBootGlow.anchor.set(0.5);
    this.rightBootGlow.blendMode = 'add';
    this.rightBootGlow.position.set(0, 12);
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
    this.armorCoreGlow.position.set(0, -1);
    this.armorCoreGlow.visible = false;
    this.torsoPivot.addChild(this.torsoGfx, this.armorPulseGfx, this.armorCoreGlow);
    this.layer4Torso.addChild(this.torsoPivot);

    // --- Layer 5 setup (Chibi Head + Helmet + Glowing Eyes) ---
    this.headPivot.position.set(0, -47);
    this.helmetAuraGlow = new Sprite(atlas.softGlow);
    this.helmetAuraGlow.anchor.set(0.5);
    this.helmetAuraGlow.blendMode = 'add';
    this.helmetAuraGlow.position.set(0, -4);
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
        speed: 1.4 + (i % 3) * 0.45,
        radius: 16 + (i % 4) * 6,
        baseY: -12 - (i % 5) * 10,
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
      const auraCol = awakeningActive ? v.setThemeColor : (v.ringAuraColor ?? 0xf59e0b);
      this.groundRuneRing.visible = true;
      this.groundRuneGlow.visible = true;
      this.groundRuneRing.tint = auraCol;
      this.groundRuneGlow.tint = auraCol;
      const pulse = 1 + Math.sin(elapsedSec * 4.5) * 0.08 + (awakeningActive ? 0.22 : 0);
      this.groundRuneRing.scale.set(0.66 * pulse, 0.3 * pulse);
      this.groundRuneGlow.scale.set(0.72 * pulse, 0.34 * pulse);
      this.groundRuneRing.alpha = awakeningActive ? 0.88 : 0.56 + Math.sin(elapsedSec * 4) * 0.14;
      this.groundRuneGlow.alpha = awakeningActive ? 0.55 : 0.3;
    } else {
      this.groundRuneRing.visible = false;
      this.groundRuneGlow.visible = false;
    }

    // 3. Wings / cape physics sway & flapping
    const flapSpeed = v.wingsKind === 'dragon' || v.wingsKind === 'angel' ? 6.2 : 4.2;
    const flapAmp = isMoving ? 0.24 : 0.14;
    const flap = Math.sin(elapsedSec * flapSpeed) * flapAmp;
    this.wingLeftPivot.y = -32 + bodyLift;
    this.wingRightPivot.y = -32 + bodyLift;
    this.wingCenterPivot.y = -34 + bodyLift;

    if (v.wingsKind === 'lotus') {
      this.wingCenterPivot.rotation = elapsedSec * 1.35;
    } else if (v.wingsKind === 'cloth' || v.wingsKind === 'royal_gold' || v.wingsKind === 'thunder') {
      this.wingCenterPivot.rotation = Math.sin(elapsedSec * 4.6) * (isMoving ? 0.14 : 0.05) + (isMoving ? 0.16 : 0);
      this.wingCenterPivot.scale.y = 1 + (isMoving ? 0.08 : 0);
    } else {
      const wingExpand =
        v.dominantSetId === 'dragon_sovereign' && v.dominantSetCount >= 4 ? 1.18 : 1.0;
      this.wingCenterPivot.rotation = 0;
      this.wingCenterPivot.scale.set(1);
      this.wingLeftPivot.scale.set(wingExpand);
      this.wingRightPivot.scale.set(wingExpand);
      this.wingLeftPivot.rotation = -0.1 + flap;
      this.wingRightPivot.rotation = 0.1 - flap;
    }

    if (this.wingGlowSprite.visible) {
      this.wingGlowSprite.y = -32 + bodyLift;
      this.wingGlowSprite.alpha = 0.32 + Math.sin(elapsedSec * 5) * 0.12;
    }

    // 4. Offhand (hover bob for spellbooks / sword cases, gentle hold for shields)
    const isFloatingOffhand =
      v.offhandKind === 'spellbook' || v.offhandKind === 'sword_case' || Boolean(v.offhand?.visual.floatingOffhand);
    if (isFloatingOffhand) {
      this.offhandPivot.x = -23;
      this.offhandPivot.y = -32 + Math.sin(elapsedSec * 4.4) * 4.2;
      this.offhandPivot.rotation = Math.sin(elapsedSec * 2.8) * 0.12;
    } else {
      this.offhandPivot.x = -17;
      this.offhandPivot.y = -23 + bodyLift - walkSin * 1.4;
      this.offhandPivot.rotation = walkSin * 0.08;
    }

    // 5. Armor darkgold breathing pulse
    if (v.hasArmorPulse || awakeningActive) {
      const pulse = 0.42 + 0.52 * (0.5 + 0.5 * Math.sin(elapsedSec * 4.8));
      this.armorPulseGfx.alpha = awakeningActive ? 0.95 : pulse * 0.85;
      this.armorCoreGlow.alpha = awakeningActive ? 0.85 : pulse * 0.62;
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
    this.weaponPivot.x = 13;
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
        this.weaponPivot.x = 13 + Math.cos(localAim) * recoil;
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
        this.weaponPivot.x = 22;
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

    // Pulse plasma lightsaber glow softly
    if (this.weaponGlowA.visible) {
      const saberFlicker = 0.78 + 0.22 * Math.sin(elapsedSec * 24);
      this.weaponGlowA.alpha = Math.min(1, (0.48 + v.weaponGlow * 0.35) * saberFlicker);
      if (this.weaponGlowB.visible) {
        this.weaponGlowB.alpha = this.weaponGlowA.alpha;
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
      m.sprite.tint = i % 3 === 0 && awakeningActive ? 0xffffff : activeMoteColor;
      m.sprite.position.set(
        Math.cos(cycle * 1.4 + i) * (m.radius + (awakeningActive ? 8 : 0)),
        m.baseY - norm * (awakeningActive ? 36 : 22) + bodyLift,
      );
      const sc = (0.14 + Math.sin(norm * Math.PI) * 0.22) * (awakeningActive ? 1.35 : 1);
      m.sprite.scale.set(sc);
      m.sprite.alpha = Math.sin(norm * Math.PI) * (awakeningActive ? 0.95 : 0.72);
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
      s.position.set(Math.cos(a) * 28, -28 + Math.sin(a) * 11 + bodyLift);
      const depthScale = 0.2 + 0.14 * (0.5 + 0.5 * Math.sin(a));
      s.scale.set(depthScale);
      s.alpha = 0.5 + 0.45 * (0.5 + 0.5 * Math.sin(a));
      s.rotation = elapsedSec * 4;
    }

    // Back spirit silhouette (Dragon Sovereign 6pc roaring spirit / Celestial Lotus 5pc+ rotating sword wheel)
    if (this.setBackSpiritGfx.visible) {
      this.setBackSpiritGfx.y = -38 + bodyLift;
      if (v.dominantSetId === 'celestial_lotus') {
        this.setBackSpiritGfx.rotation = elapsedSec * 1.15;
        this.setBackSpiritGfx.alpha = 0.72 + 0.2 * Math.sin(elapsedSec * 4);
      } else {
        this.setBackSpiritGfx.rotation = Math.sin(elapsedSec * 2.2) * 0.04;
        const roarScale = 1 + Math.sin(elapsedSec * 3.4) * 0.07;
        this.setBackSpiritGfx.scale.set(roarScale);
        this.setBackSpiritGfx.alpha = 0.56 + 0.24 * Math.sin(elapsedSec * 4.2);
      }
    }

    // Set foreground persistent aura animation (all 6 Dark Gold sets!)
    if (this.setAuraGfx.visible) {
      this.setAuraGfx.y = -32 + bodyLift;
      if (v.dominantSetId === 'astral_saber' || v.dominantSetId === 'celestial_lotus') {
        this.setAuraGfx.rotation = elapsedSec * 0.95;
        this.setAuraGfx.alpha = 0.62 + 0.24 * Math.sin(elapsedSec * 4.8);
      } else if (v.dominantSetId === 'asgard_thunder') {
        // High-frequency electric crackle flicker!
        this.setAuraGfx.rotation = Math.sin(elapsedSec * 17) * 0.14;
        this.setAuraGfx.alpha = 0.45 + 0.52 * Math.abs(Math.sin(elapsedSec * 22));
      } else if (v.dominantSetId === 'abyss_reaper') {
        this.setAuraGfx.rotation = -elapsedSec * 0.7;
        this.setAuraGfx.alpha = 0.55 + 0.3 * Math.sin(elapsedSec * 5.6);
      } else {
        this.setAuraGfx.rotation = 0;
        const sc = 1 + Math.sin(elapsedSec * 3.8) * 0.06;
        this.setAuraGfx.scale.set(sc);
        this.setAuraGfx.alpha = 0.58 + 0.26 * Math.sin(elapsedSec * 4.6);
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
      const rx = showAstralBits ? 34 : 29;
      const ry = showAstralBits ? 20 : 14;
      bit.visible = true;
      bit.tint = showAstralBits ? (i % 2 === 0 ? 0x00f5ff : 0xc026d3) : (i % 2 === 0 ? 0xfbbf24 : 0x34d399);
      bit.position.set(Math.cos(a) * rx, -30 + Math.sin(a) * ry + bodyLift);
      bit.rotation = showAstralBits ? a + Math.PI * 0.5 : elapsedSec * 3;
      bit.scale.set(showAstralBits ? 0.34 : 0.24, showAstralBits ? 0.16 : 0.24);
      bit.alpha = 0.88;
    }

    // Awakening golden/dragon/cyber burst aura!
    if (awakeningActive) {
      const pulse = 1 + Math.sin(elapsedSec * 11) * 0.14;
      this.awakeningHalo.visible = true;
      this.awakeningHalo.tint = v.setThemeColor;
      this.awakeningHalo.scale.set(1.18 * pulse);
      this.awakeningHalo.alpha = 0.58 + 0.18 * Math.sin(elapsedSec * 9);
      this.awakeningHalo.y = -32 + bodyLift;

      this.awakeningStar.visible = true;
      this.awakeningStar.tint = v.setAccentColor;
      this.awakeningStar.scale.set(0.95 * pulse);
      this.awakeningStar.rotation = elapsedSec * 2.6;
      this.awakeningStar.alpha = 0.72;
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

    // Cute chibi hair back silhouette
    g.circle(0, -2, 15.8).fill({ color: 0x2a1f2d });
    // Warm anime face
    g.circle(0, 0, 13.8).fill({ color: 0xfde2c8 }).stroke({ color: 0x3b2621, width: 1.8 });
    // Heroic spiky front hair bangs
    g.poly([
      -14, -4,
      -12, -14,
      -5, -17,
      1, -18,
      9, -15,
      14, -6,
      10, -8,
      5, -4,
      1, -9,
      -4, -4,
      -9, -8,
    ]).fill({ color: 0x312338 });

    // Expressive large chibi eyes (slightly offset forward toward +X facing)
    g.ellipse(-3.5, 1.5, 2.5, 3.2).fill({ color: 0x1e1b2e });
    g.ellipse(5.5, 1.5, 2.5, 3.2).fill({ color: 0x1e1b2e });
    // Eye sparkle highlights
    g.circle(-2.7, 0.3, 1.0).fill({ color: 0xffffff });
    g.circle(6.3, 0.3, 1.0).fill({ color: 0xffffff });
    // Subtle cheek blush + confident smirk
    g.ellipse(-7.5, 5.2, 2.3, 1.2).fill({ color: 0xfb7185, alpha: 0.42 });
    g.ellipse(8.8, 5.2, 2.3, 1.2).fill({ color: 0xfb7185, alpha: 0.42 });
    g.moveTo(-1, 6.8).quadraticCurveTo(1.8, 8.4, 4.4, 6.6).stroke({ color: 0x7c3f32, width: 1.4, cap: 'round' });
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
      this.wingGlowSprite.scale.set(0.85 + glowStrength * 0.25, 0.72 + glowStrength * 0.2);
    }

    switch (v.wingsKind) {
      case 'cloth': {
        this.wingCenterGfx
          .poly([-12, -2, 12, -2, 16, 26, 5, 22, -4, 27, -15, 23])
          .fill({ color: pri })
          .stroke({ color: darkenHex(pri, 0.55), width: 1.6 });
        this.wingCenterGfx.poly([-10, -1, 10, -1, 8, 5, -8, 5]).fill({ color: sec });
        break;
      }
      case 'royal_gold': {
        this.wingCenterGfx
          .poly([-14, -4, 14, -4, 22, 29, 0, 33, -22, 29])
          .fill({ color: pri })
          .stroke({ color: 0xfbbf24, width: 2.4 });
        // Jeweled gold trim medallions
        this.wingCenterGfx.circle(-11, 21, 3.2).fill({ color: 0x34d399 }).stroke({ color: 0xfde047, width: 1.3 });
        this.wingCenterGfx.circle(0, 24, 3.8).fill({ color: glow }).stroke({ color: 0xfde047, width: 1.4 });
        this.wingCenterGfx.circle(11, 21, 3.2).fill({ color: 0x34d399 }).stroke({ color: 0xfde047, width: 1.3 });
        break;
      }
      case 'thunder': {
        this.wingCenterGfx
          .poly([-13, -4, 13, -4, 23, 22, 12, 28, 4, 20, -4, 29, -14, 22, -22, 27])
          .fill({ color: pri })
          .stroke({ color: glow, width: 2.2 });
        // Crackling lightning bolts embroidered across cape
        this.wingCenterGfx
          .moveTo(-8, 2)
          .lineTo(-14, 11)
          .lineTo(-7, 13)
          .lineTo(-12, 23)
          .stroke({ color: 0xfacc15, width: 2.2, cap: 'round' });
        this.wingCenterGfx
          .moveTo(8, 2)
          .lineTo(14, 11)
          .lineTo(7, 13)
          .lineTo(12, 23)
          .stroke({ color: 0xfacc15, width: 2.2, cap: 'round' });
        break;
      }
      case 'dragon': {
        const drawDragonWing = (g: Graphics, dir: -1 | 1) => {
          // Outer fiery membrane
          g.poly([
            0, 0,
            dir * 16, -18,
            dir * 38, -22,
            dir * 34, -4,
            dir * 42, 6,
            dir * 25, 10,
            dir * 26, 20,
            dir * 11, 12,
            0, 10,
          ])
            .fill({ color: pri, alpha: 0.94 })
            .stroke({ color: sec, width: 2.2 });
          // Glowing ember inner membrane
          g.poly([
            dir * 4, 2,
            dir * 17, -12,
            dir * 32, -14,
            dir * 26, 2,
            dir * 16, 8,
          ]).fill({ color: glow, alpha: 0.58 });
          // Bone claws
          g.moveTo(0, 0)
            .lineTo(dir * 16, -18)
            .lineTo(dir * 38, -22)
            .stroke({ color: 0xfde047, width: 2.6, cap: 'round' });
          g.moveTo(dir * 16, -18)
            .lineTo(dir * 34, -4)
            .stroke({ color: sec, width: 2.0 });
        };
        drawDragonWing(this.wingLeftGfx, -1);
        drawDragonWing(this.wingRightGfx, 1);
        break;
      }
      case 'cyber': {
        const drawCyberWing = (g: Graphics, dir: -1 | 1) => {
          // Mechanical wing spine
          g.poly([0, -2, dir * 10, -10, dir * 14, -4, dir * 4, 6]).fill({ color: 0x1e293b }).stroke({ color: sec, width: 1.5 });
          // 3 floating holographic photon wing blades!
          const blades = [
            { x0: 8, y0: -12, x1: 42, y1: -22, x2: 34, y2: -10, col: glow },
            { x0: 10, y0: -2, x1: 40, y1: -5, x2: 31, y2: 5, col: sec },
            { x0: 8, y0: 7, x1: 32, y1: 11, x2: 24, y2: 18, col: glow },
          ];
          for (const b of blades) {
            g.poly([dir * b.x0, b.y0, dir * b.x1, b.y1, dir * b.x2, b.y2])
              .fill({ color: b.col, alpha: 0.78 })
              .stroke({ color: 0xffffff, width: 1.4, alpha: 0.9 });
          }
        };
        drawCyberWing(this.wingLeftGfx, -1);
        drawCyberWing(this.wingRightGfx, 1);
        break;
      }
      case 'lotus': {
        // Rotating glowing Bagua/Lotus Sword Halo with 8 radiant floating mini swords!
        const g = this.wingCenterGfx;
        g.circle(0, 0, 26).stroke({ color: glow, width: 3.2, alpha: 0.85 });
        g.circle(0, 0, 20).stroke({ color: 0xfde047, width: 1.6, alpha: 0.85 });
        const swords = 8;
        for (let i = 0; i < swords; i++) {
          const a = (i / swords) * TWO_PI;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          const px = -sa;
          const py = ca;
          const rIn = 18;
          const rOut = 35;
          g.poly([
            ca * rOut,
            sa * rOut,
            ca * (rIn + 5) + px * 2.8,
            sa * (rIn + 5) + py * 2.8,
            ca * rIn,
            sa * rIn,
            ca * (rIn + 5) - px * 2.8,
            sa * (rIn + 5) - py * 2.8,
          ]).fill({ color: i % 2 === 0 ? glow : 0xfde047, alpha: 0.94 });
          g.moveTo(ca * rIn, sa * rIn)
            .lineTo(ca * (rOut - 2), sa * (rOut - 2))
            .stroke({ color: 0xffffff, width: 1.2, alpha: 0.95 });
        }
        break;
      }
      case 'abyss': {
        const drawAbyssWing = (g: Graphics, dir: -1 | 1) => {
          g.poly([
            0, -2,
            dir * 18, -19,
            dir * 38, -15,
            dir * 29, -2,
            dir * 35, 9,
            dir * 20, 12,
            dir * 12, 22,
            0, 10,
          ])
            .fill({ color: 0x1e1030, alpha: 0.94 })
            .stroke({ color: glow, width: 2.0 });
          g.moveTo(dir * 4, 0)
            .lineTo(dir * 30, -11)
            .stroke({ color: sec, width: 1.8, alpha: 0.85 });
        };
        drawAbyssWing(this.wingLeftGfx, -1);
        drawAbyssWing(this.wingRightGfx, 1);
        break;
      }
      case 'angel': {
        const drawFeatherWing = (g: Graphics, dir: -1 | 1) => {
          g.poly([
            0, -2,
            dir * 16, -18,
            dir * 36, -16,
            dir * 32, -4,
            dir * 35, 4,
            dir * 25, 11,
            dir * 24, 18,
            dir * 10, 13,
            0, 8,
          ])
            .fill({ color: lightenHex(pri, 0.25), alpha: 0.94 })
            .stroke({ color: glow, width: 2.0 });
          g.poly([dir * 5, 0, dir * 24, -10, dir * 20, 5]).fill({ color: 0xffffff, alpha: 0.55 });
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
      this.offhandGlow.scale.set(0.36 + glowStrength * 0.16);
      this.offhandGlow.alpha = 0.45 + glowStrength * 0.2;
    }

    switch (v.offhandKind) {
      case 'round_shield': {
        g.circle(0, 0, 11.5).fill({ color: pri }).stroke({ color: sec, width: 2.5 });
        g.circle(0, 0, 4.2).fill({ color: glowStrength > 0.3 ? glow : sec });
        break;
      }
      case 'dragon_tower': {
        // Large horned spiked dragon-bone tower shield with magma core
        g.poly([
          -10, -16,
          0, -20,
          10, -16,
          12, 4,
          0, 18,
          -12, 4,
        ])
          .fill({ color: pri })
          .stroke({ color: sec, width: 2.6 });
        g.poly([0, -9, 6, 0, 0, 10, -6, 0]).fill({ color: glow, alpha: 0.92 });
        g.circle(0, 0, 3).fill({ color: 0xffffff, alpha: 0.9 });
        break;
      }
      case 'holo_shield': {
        // Hexagonal translucent neon cyber energy barrier
        const pts: number[] = [];
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TWO_PI - Math.PI * 0.5;
          pts.push(Math.cos(a) * 14, Math.sin(a) * 16);
        }
        g.poly(pts).fill({ color: glow, alpha: 0.42 }).stroke({ color: 0xffffff, width: 2.2, alpha: 0.95 });
        const inner: number[] = [];
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TWO_PI - Math.PI * 0.5;
          inner.push(Math.cos(a) * 7.5, Math.sin(a) * 8.5);
        }
        g.poly(inner).stroke({ color: sec, width: 1.6, alpha: 0.9 });
        break;
      }
      case 'spellbook': {
        // Hovering open glowing grimoire
        g.poly([-13, -7, -1, -5, -1, 9, -12, 7]).fill({ color: 0xfef3c7 }).stroke({ color: pri, width: 2.2 });
        g.poly([13, -7, 1, -5, 1, 9, 12, 7]).fill({ color: 0xfef3c7 }).stroke({ color: pri, width: 2.2 });
        // Floating glowing rune orb above pages
        g.circle(0, -11, 3.6).fill({ color: glow });
        g.circle(0, -11, 1.8).fill({ color: 0xffffff });
        break;
      }
      case 'sword_case': {
        // Ornate floating oriental sword box with glowing sword hilts peeking out!
        g.roundRect(-6, -12, 12, 27, 3).fill({ color: pri }).stroke({ color: sec, width: 2.0 });
        g.moveTo(0, -10).lineTo(0, 12).stroke({ color: glow, width: 2.0 });
        // Three mini glowing hilts jutting out the top
        for (const ox of [-4, 0, 4]) {
          g.moveTo(ox, -12).lineTo(ox, -19).stroke({ color: glow, width: 2.4, cap: 'round' });
          g.moveTo(ox - 2.5, -15).lineTo(ox + 2.5, -15).stroke({ color: 0xfde047, width: 1.8 });
        }
        break;
      }
      case 'dagger': {
        g.poly([0, -15, 4, -2, 0, 5, -4, -2]).fill({ color: glowStrength > 0.35 ? 0xffffff : pri }).stroke({ color: glow, width: 1.8 });
        g.roundRect(-5, 3, 10, 3, 1).fill({ color: sec });
        g.roundRect(-2, 6, 4, 6, 1).fill({ color: 0x1e293b });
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
      this.leftBootGlow.scale.set(0.24, 0.16);
      this.rightBootGlow.scale.set(0.24, 0.16);
      this.leftBootGlow.alpha = 0.72;
      this.rightBootGlow.alpha = 0.72;
    }

    const drawBoot = (g: Graphics) => {
      g.clear();
      // Upper leg stub
      g.roundRect(-4.2, 0, 8.4, 8, 3).fill({ color: 0x1e293b });
      // Boot body
      g.roundRect(-5.2, 5.5, 11.4, 8.8, 3.5)
        .fill({ color: pri })
        .stroke({ color: darkenHex(pri, 0.45), width: 1.5 });
      // Cuff trim
      g.roundRect(-5.5, 4.5, 11, 3.2, 1.5).fill({ color: sec });

      if (v.bootsKind === 'dragon') {
        g.poly([4, 6, 8, 9, 4, 12]).fill({ color: 0xfde047 });
        g.roundRect(-4.5, 12.2, 10, 2.4, 1).fill({ color: glow });
      } else if (v.bootsKind === 'cyber') {
        g.roundRect(-4.2, 12.2, 9.5, 2.5, 1).fill({ color: 0x00f5ff });
        g.poly([-2, 14.5, 3, 14.5, 0.5, 19]).fill({ color: 0xffffff, alpha: 0.9 });
      } else if (v.bootsKind === 'cloud') {
        g.circle(-4.5, 6.5, 3).fill({ color: 0xf0fdfa });
        g.circle(5, 7, 2.6).fill({ color: 0xfde047 });
      } else if (v.bootsKind === 'ghost_fire') {
        g.poly([-5, 6, -8, 1, -2, 4]).fill({ color: glow, alpha: 0.9 });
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

    // Base chibi torso silhouette
    g.roundRect(-12, -11, 24, 22, 6)
      .fill({ color: pri })
      .stroke({ color: darkenHex(pri, 0.42), width: 1.8 });

    // Waist belt
    g.roundRect(-12.5, 5, 25, 4.5, 2).fill({ color: darkenHex(sec, 0.72) });
    g.roundRect(-3.2, 4.5, 6.4, 5.5, 1.5).fill({ color: 0xfbbf24 });

    switch (v.armorKind) {
      case 'base':
      case 'cloth': {
        // Simple adventurer tunic collar + subtle leather shoulder pads
        g.poly([-6, -11, 0, -4, 6, -11]).fill({ color: sec });
        g.circle(-12.5, -7, 5).fill({ color: sec }).stroke({ color: darkenHex(sec, 0.5), width: 1.4 });
        g.circle(12.5, -7, 5).fill({ color: sec }).stroke({ color: darkenHex(sec, 0.5), width: 1.4 });
        break;
      }
      case 'plate':
      case 'gold': {
        // Knight breastplate trim + bold rounded pauldrons
        g.poly([-9, -9, 9, -9, 6, 4, -6, 4]).fill({ color: lightenHex(pri, 0.16) }).stroke({ color: sec, width: 1.6 });
        g.ellipse(-14, -7, 7, 5.5).fill({ color: sec }).stroke({ color: darkenHex(pri, 0.45), width: 1.6 });
        g.ellipse(14, -7, 7, 5.5).fill({ color: sec }).stroke({ color: darkenHex(pri, 0.45), width: 1.6 });
        if (v.armorKind === 'gold') {
          g.circle(0, -3, 3.6).fill({ color: glow }).stroke({ color: 0xfde047, width: 1.4 });
        }
        break;
      }
      case 'dragon': {
        // Dragon scale overlapping plates + HUGE horned pauldrons + glowing lava core!
        g.poly([-10, -8, 10, -8, 8, 3, -8, 3]).fill({ color: darkenHex(pri, 0.78) }).stroke({ color: sec, width: 1.8 });
        // Dragon horned shoulder pauldrons
        g.poly([-10, -11, -22, -16, -20, -4, -11, -2]).fill({ color: pri }).stroke({ color: 0xf59e0b, width: 2.0 });
        g.poly([10, -11, 22, -16, 20, -4, 11, -2]).fill({ color: pri }).stroke({ color: 0xf59e0b, width: 2.0 });
        // Glowing magma chest core
        g.poly([0, -8, 5, -2, 0, 4, -5, -2]).fill({ color: glow });
        pulse.poly([0, -8, 5, -2, 0, 4, -5, -2]).fill({ color: 0xfef08a, alpha: 0.9 });
        pulse.moveTo(-19, -13).lineTo(-12, -5).stroke({ color: glow, width: 2.4 });
        pulse.moveTo(19, -13).lineTo(12, -5).stroke({ color: glow, width: 2.4 });
        break;
      }
      case 'cyber': {
        // Angular sci-fi zero-pulse mech chestplate + glowing cyan reactor core
        g.poly([-11, -10, 11, -10, 9, 4, -9, 4]).fill({ color: 0x0f172a }).stroke({ color: glow, width: 1.8 });
        // Winged mech shoulder pads
        g.poly([-10, -11, -21, -13, -18, -3, -10, -4]).fill({ color: pri }).stroke({ color: glow, width: 1.8 });
        g.poly([10, -11, 21, -13, 18, -3, 10, -4]).fill({ color: pri }).stroke({ color: glow, width: 1.8 });
        // Reactor core
        g.circle(0, -3, 4.2).fill({ color: glow });
        g.circle(0, -3, 2.1).fill({ color: 0xffffff });
        pulse.circle(0, -3, 5.5).stroke({ color: glow, width: 2.2 });
        break;
      }
      case 'lotus': {
        // Flowing oriental immortal robe + upturned jade/gold shoulder fins + lotus emblem
        g.poly([-12, -10, 12, -10, 15, 12, -15, 12]).fill({ color: pri }).stroke({ color: sec, width: 1.8 });
        g.moveTo(-7, -10).lineTo(6, 5).stroke({ color: 0xfde047, width: 2.2 });
        g.poly([-11, -10, -20, -15, -17, -4, -10, -4]).fill({ color: sec }).stroke({ color: glow, width: 1.6 });
        g.poly([11, -10, 20, -15, 17, -4, 10, -4]).fill({ color: sec }).stroke({ color: glow, width: 1.6 });
        g.circle(0, -3, 3.8).fill({ color: glow }).stroke({ color: 0xfde047, width: 1.4 });
        pulse.circle(0, -3, 5).fill({ color: glow, alpha: 0.7 });
        break;
      }
      case 'thunder': {
        g.poly([-10, -9, 10, -9, 8, 4, -8, 4]).fill({ color: pri }).stroke({ color: 0xfacc15, width: 1.8 });
        g.poly([-10, -11, -20, -14, -18, -3, -10, -3]).fill({ color: sec }).stroke({ color: 0xfacc15, width: 1.8 });
        g.poly([10, -11, 20, -14, 18, -3, 10, -3]).fill({ color: sec }).stroke({ color: 0xfacc15, width: 1.8 });
        g.moveTo(-3, -7).lineTo(2, -2).lineTo(-2, -1).lineTo(3, 4).stroke({ color: 0xfef08a, width: 2.4 });
        pulse.circle(0, -2, 6).fill({ color: glow, alpha: 0.65 });
        break;
      }
      case 'abyss': {
        g.poly([-11, -9, 11, -9, 9, 5, -9, 5]).fill({ color: 0x1e1030 }).stroke({ color: glow, width: 1.8 });
        g.poly([-10, -10, -21, -15, -17, -2, -10, -3]).fill({ color: pri }).stroke({ color: sec, width: 1.8 });
        g.poly([10, -10, 21, -15, 17, -2, 10, -3]).fill({ color: pri }).stroke({ color: sec, width: 1.8 });
        g.poly([0, -7, 4, -2, 0, 3, -4, -2]).fill({ color: sec });
        pulse.poly([0, -7, 4, -2, 0, 3, -4, -2]).fill({ color: glow, alpha: 0.8 });
        break;
      }
    }

    if (v.hasArmorPulse) {
      this.armorCoreGlow.visible = true;
      this.armorCoreGlow.tint = glow;
      this.armorCoreGlow.scale.set(0.45);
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
        g.arc(0, -2, 15.2, Math.PI, 0).fill({ color: pri }).stroke({ color: darkenHex(pri, 0.5), width: 1.8 });
        g.roundRect(-15.5, -5, 31, 4.5, 2).fill({ color: sec });
        break;
      }
      case 'iron': {
        g.arc(0, -1, 16, Math.PI * 0.92, Math.PI * 0.08)
          .lineTo(15, 5)
          .lineTo(-15, 5)
          .closePath()
          .fill({ color: pri })
          .stroke({ color: darkenHex(pri, 0.45), width: 1.8 });
        // Knight visor slit & top plume
        g.roundRect(-10, -2, 21, 5.5, 2).fill({ color: 0x0f172a });
        g.poly([-2, -16, 2, -25, 8, -19, 3, -15]).fill({ color: sec });
        break;
      }
      case 'dragon': {
        // Fierce Dragon-Horn Sovereign Crown Helm!
        g.arc(0, -2, 16, Math.PI * 0.95, Math.PI * 0.05)
          .fill({ color: pri })
          .stroke({ color: 0xf59e0b, width: 2.0 });
        g.roundRect(-15, -6, 30, 5, 2).fill({ color: 0xf59e0b });
        // Twin sweeping golden-crimson dragon horns!
        g.poly([-10, -12, -25, -27, -18, -11, -13, -8]).fill({ color: sec }).stroke({ color: 0xfde047, width: 1.8 });
        g.poly([10, -12, 25, -27, 18, -11, 13, -8]).fill({ color: sec }).stroke({ color: 0xfde047, width: 1.8 });
        // Center flame gem crest
        g.poly([0, -22, 4.5, -13, 0, -8, -4.5, -13]).fill({ color: glow }).stroke({ color: 0xfef08a, width: 1.4 });
        break;
      }
      case 'cyber': {
        // Futuristic sleek cyber helmet + wrap-around glowing holographic visor!
        g.roundRect(-16, -16.5, 32, 22, 11).fill({ color: pri }).stroke({ color: sec, width: 1.8 });
        // Sleek swept cyber ear fins
        g.poly([-15, -7, -23, -15, -18, -1]).fill({ color: sec }).stroke({ color: glow, width: 1.5 });
        g.poly([15, -7, 23, -15, 18, -1]).fill({ color: sec }).stroke({ color: glow, width: 1.5 });
        // Glowing neon wrap-around visor
        g.roundRect(-12, -3, 25, 7, 3.5).fill({ color: 0x090d16 }).stroke({ color: glow, width: 2.0 });
        eyes.roundRect(-10, -1.5, 21, 4, 2).fill({ color: glow, alpha: 0.95 });
        eyes.roundRect(-7, -0.5, 15, 2, 1).fill({ color: 0xffffff, alpha: 0.96 });
        break;
      }
      case 'lotus': {
        // Oriental Jade-Gold Lotus Crown + floating halo ring
        g.roundRect(-14, -14, 28, 5, 2).fill({ color: 0xfde047 }).stroke({ color: pri, width: 1.4 });
        // Three blooming jade lotus petals on crown
        g.poly([0, -27, 5, -15, 0, -12, -5, -15]).fill({ color: glow }).stroke({ color: 0xfde047, width: 1.5 });
        g.poly([-9, -22, -4, -14, -11, -13]).fill({ color: pri }).stroke({ color: 0xfde047, width: 1.2 });
        g.poly([9, -22, 4, -14, 11, -13]).fill({ color: pri }).stroke({ color: 0xfde047, width: 1.2 });
        // Hairpin bar
        g.moveTo(-20, -15).lineTo(20, -15).stroke({ color: 0xfde047, width: 2.2, cap: 'round' });
        break;
      }
      case 'reaper': {
        // Deep shadowy Abyss Reaper Hood covering upper face + glowing eyes beneath!
        g.poly([-17, 6, -18, -9, -10, -20, 0, -24, 11, -19, 18, -8, 17, 6, 12, -4, -12, -4])
          .fill({ color: 0x160c24 })
          .stroke({ color: glow, width: 2.0 });
        // Shadow under hood
        g.roundRect(-11, -4, 22, 11, 4).fill({ color: 0x07040d, alpha: 0.92 });
        break;
      }
      case 'thunder': {
        g.arc(0, -2, 16, Math.PI, 0).fill({ color: pri }).stroke({ color: 0xfacc15, width: 2.0 });
        // Asgardian winged thunder horns
        g.poly([-12, -10, -25, -22, -20, -10, -14, -4]).fill({ color: 0xfacc15 }).stroke({ color: glow, width: 1.5 });
        g.poly([12, -10, 25, -22, 20, -10, 14, -4]).fill({ color: 0xfacc15 }).stroke({ color: glow, width: 1.5 });
        break;
      }
      case 'gold_crown': {
        // Royal Dragon-King Golden Jeweled Crown!
        g.poly([-14, -9, -16, -21, -7, -15, 0, -25, 7, -15, 16, -21, 14, -9])
          .fill({ color: 0xfbbf24 })
          .stroke({ color: 0x92400e, width: 1.8 });
        g.circle(0, -14, 3.2).fill({ color: 0x34d399 });
        g.circle(-9, -13, 2.2).fill({ color: 0xf43f5e });
        g.circle(9, -13, 2.2).fill({ color: 0x38bdf8 });
        break;
      }
    }

    // Glowing eyes for high-tier helmets (except cyber which already drew its full visor)
    if (v.eyeGlowColor !== null && v.helmetKind !== 'cyber') {
      eyes.ellipse(-3.5, 1.5, 3.0, 2.2).fill({ color: v.eyeGlowColor, alpha: 0.95 });
      eyes.ellipse(5.5, 1.5, 3.0, 2.2).fill({ color: v.eyeGlowColor, alpha: 0.95 });
      eyes.circle(-3.5, 1.5, 1.2).fill({ color: 0xffffff, alpha: 0.98 });
      eyes.circle(5.5, 1.5, 1.2).fill({ color: 0xffffff, alpha: 0.98 });
    }

    if (RARITY_RANK[item.rarity] >= RARITY_RANK.orange) {
      this.helmetAuraGlow.visible = true;
      this.helmetAuraGlow.tint = glow;
      this.helmetAuraGlow.scale.set(0.42);
      this.helmetAuraGlow.alpha = 0.48;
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
        // Hilt & pommel
        g.roundRect(-8, -2.5, 11, 5, 2).fill({ color: 0x1e293b }).stroke({ color: sec, width: 1.4 });
        g.roundRect(2, -6.5, 4.5, 13, 2).fill({ color: sec }).stroke({ color: darkenHex(sec, 0.5), width: 1.2 });

        if (v.isPlasmaBlade) {
          // Iconic blazing LIGHTSABER: wide colored plasma aura + razor-bright pure-white core!
          g.roundRect(6, -5.8, 46, 11.6, 5.8).fill({ color: glow, alpha: 0.42 });
          g.roundRect(6, -3.6, 44, 7.2, 3.6).fill({ color: glow, alpha: 0.92 });
          g.roundRect(7, -1.7, 42, 3.4, 1.7).fill({ color: 0xffffff, alpha: 1.0 });

          this.weaponGlowA.visible = true;
          this.weaponGlowA.tint = glow;
          this.weaponGlowA.position.set(28, 0);
          this.weaponGlowA.scale.set(0.75, 0.24);
        } else {
          // Forged metallic sword (upgrades visually with subtle blue/purple edge glow)
          g.poly([6, -4.2, 42, -3.2, 50, 0, 42, 3.2, 6, 4.2])
            .fill({ color: pri })
            .stroke({ color: glowStr >= 0.25 ? glow : darkenHex(pri, 0.45), width: 1.6 });
          g.moveTo(8, 0).lineTo(44, 0).stroke({ color: 0xffffff, width: 1.5, alpha: 0.8 });
          if (glowStr >= 0.28) {
            this.weaponGlowA.visible = true;
            this.weaponGlowA.tint = glow;
            this.weaponGlowA.position.set(26, 0);
            this.weaponGlowA.scale.set(0.52, 0.16);
          }
        }
        break;
      }

      case 'doublesaber': {
        // Center twin-emitter sci-fi hilt
        g.roundRect(-10, -3.2, 20, 6.4, 2.5).fill({ color: 0x0f172a }).stroke({ color: sec, width: 1.8 });
        g.circle(0, 0, 2.6).fill({ color: glow });

        // Forward blazing plasma blade (+X)
        g.roundRect(10, -5.6, 38, 11.2, 5.6).fill({ color: glow, alpha: 0.44 });
        g.roundRect(10, -3.4, 36, 6.8, 3.4).fill({ color: glow, alpha: 0.94 });
        g.roundRect(10, -1.6, 34, 3.2, 1.6).fill({ color: 0xffffff, alpha: 1.0 });

        // Rear blazing plasma blade (-X, optional dual-color neon accent!)
        const secondCol = sec !== pri ? sec : glow;
        g.roundRect(-48, -5.6, 38, 11.2, 5.6).fill({ color: secondCol, alpha: 0.44 });
        g.roundRect(-46, -3.4, 36, 6.8, 3.4).fill({ color: secondCol, alpha: 0.94 });
        g.roundRect(-44, -1.6, 34, 3.2, 1.6).fill({ color: 0xffffff, alpha: 1.0 });

        this.weaponGlowA.visible = true;
        this.weaponGlowA.tint = glow;
        this.weaponGlowA.position.set(28, 0);
        this.weaponGlowA.scale.set(0.65, 0.22);

        this.weaponGlowB.visible = true;
        this.weaponGlowB.tint = secondCol;
        this.weaponGlowB.position.set(-28, 0);
        this.weaponGlowB.scale.set(0.65, 0.22);
        break;
      }

      case 'greatsword': {
        // Massive oversized Dragon Greatsword!
        g.roundRect(-12, -3, 14, 6, 2).fill({ color: 0x1e293b }).stroke({ color: sec, width: 1.5 });
        // Horned crossguard
        g.poly([1, -11, 8, -7, 8, 7, 1, 11, 4, 0]).fill({ color: sec }).stroke({ color: 0xfde047, width: 1.3 });
        // Huge chonky jagged broad blade
        g.poly([
          7, -7.8,
          45, -9.2,
          60, 0,
          45, 9.2,
          7, 7.8,
        ])
          .fill({ color: pri })
          .stroke({ color: glowStr >= 0.35 ? glow : darkenHex(pri, 0.45), width: 2.2 });
        // Glowing lava/energy fuller down center
        g.poly([11, -3.2, 46, -2.5, 53, 0, 46, 2.5, 11, 3.2]).fill({
          color: glowStr >= 0.3 ? glow : lightenHex(pri, 0.35),
          alpha: 0.95,
        });
        g.moveTo(13, 0).lineTo(48, 0).stroke({ color: 0xffffff, width: 1.8, alpha: 0.9 });

        if (glowStr >= 0.3) {
          this.weaponGlowA.visible = true;
          this.weaponGlowA.tint = glow;
          this.weaponGlowA.position.set(34, 0);
          this.weaponGlowA.scale.set(0.88, 0.36);
        }
        break;
      }

      case 'hammer': {
        // Heavy Runic Thunder Warhammer
        g.roundRect(-10, -2.6, 38, 5.2, 2).fill({ color: 0x334155 }).stroke({ color: sec, width: 1.4 });
        // Massive beveled hammer head
        g.poly([22, -13, 40, -13, 44, -9, 44, 9, 40, 13, 22, 13, 19, 9, 19, -9])
          .fill({ color: pri })
          .stroke({ color: sec, width: 2.2 });
        // Glowing lightning/fire rune on hammer face
        g.moveTo(27, -6).lineTo(34, -1).lineTo(29, 1).lineTo(36, 7).stroke({ color: glow, width: 2.6, cap: 'round' });
        if (glowStr >= 0.25) {
          this.weaponGlowA.visible = true;
          this.weaponGlowA.tint = glow;
          this.weaponGlowA.position.set(32, 0);
          this.weaponGlowA.scale.set(0.55, 0.52);
        }
        break;
      }

      case 'staff': {
        // Tall elemental crystal staff
        g.roundRect(-14, -2.4, 48, 4.8, 2).fill({ color: pri }).stroke({ color: sec, width: 1.4 });
        // Ornate pronged cradle
        g.poly([31, -2, 41, -11, 47, -7, 37, -1]).fill({ color: sec });
        g.poly([31, 2, 41, 11, 47, 7, 37, 1]).fill({ color: sec });
        // Levitating glowing crystal orb
        g.circle(44, 0, 7.5).fill({ color: glow, alpha: 0.9 });
        g.circle(44, 0, 4.0).fill({ color: 0xffffff, alpha: 0.98 });
        g.circle(44, 0, 10.5).stroke({ color: sec, width: 1.5, alpha: 0.8 });

        this.weaponGlowA.visible = true;
        this.weaponGlowA.tint = glow;
        this.weaponGlowA.position.set(44, 0);
        this.weaponGlowA.scale.set(0.58);
        break;
      }

      case 'flyingsword': {
        // Radiant levitating oriental jade/gold immortal sword
        g.roundRect(-10, -2, 10, 4, 1.5).fill({ color: 0x1e293b });
        g.poly([0, -7, 4, -5, 4, 5, 0, 7]).fill({ color: 0xfde047 });
        g.poly([4, -4.4, 38, -3.5, 49, 0, 38, 3.5, 4, 4.4]).fill({ color: glow, alpha: 0.94 });
        g.poly([6, -1.8, 36, -1.3, 44, 0, 36, 1.3, 6, 1.8]).fill({ color: 0xffffff, alpha: 0.98 });

        this.weaponGlowA.visible = true;
        this.weaponGlowA.tint = glow;
        this.weaponGlowA.position.set(25, 0);
        this.weaponGlowA.scale.set(0.76, 0.25);
        break;
      }

      case 'bow': {
        // Curved energy longbow + glowing bowstring + materialized light arrow
        g.moveTo(0, -21).quadraticCurveTo(18, 0, 0, 21).stroke({ color: pri, width: 4.5, cap: 'round' });
        g.moveTo(2, -19).quadraticCurveTo(17, 0, 2, 19).stroke({ color: sec, width: 1.8, cap: 'round' });
        // Energy string
        g.moveTo(0, -20).lineTo(-6, 0).lineTo(0, 20).stroke({ color: glow, width: 1.8, alpha: 0.9 });
        // Glowing light arrow nocked
        g.moveTo(-6, 0).lineTo(24, 0).stroke({ color: 0xffffff, width: 2.2 });
        g.poly([28, 0, 20, -4.5, 22, 0, 20, 4.5]).fill({ color: glow });

        this.weaponGlowA.visible = true;
        this.weaponGlowA.tint = glow;
        this.weaponGlowA.position.set(16, 0);
        this.weaponGlowA.scale.set(0.48, 0.56);
        break;
      }
    }
  }

  private rebuildSetAura(): void {
    const v = this.visuals;
    const g = this.setAuraGfx;
    const back = this.setBackSpiritGfx;
    g.clear();
    back.clear();
    g.visible = false;
    back.visible = false;

    if (!v.dominantSetId || v.dominantSetCount < 2) {
      return;
    }

    const theme = v.setThemeColor;
    const accent = v.setAccentColor;
    const cnt = v.dominantSetCount;

    switch (v.dominantSetId) {
      case 'dragon_sovereign': {
        // 3pc+: lava seam shimmer; 4pc+: fiery ring & flame shoulder corona; 6/6: towering Dragon Sovereign Spirit behind hero!
        if (cnt >= 3) {
          g.visible = true;
          g.circle(0, 0, 26).stroke({ color: theme, width: cnt >= 4 ? 2.6 : 1.6, alpha: 0.55 });
        }
        if (cnt >= 6) {
          back.visible = true;
          // Majestic roaring translucent Golden-Crimson Dragon Sovereign silhouette rising behind hero!
          // Sweeping spectral dragon spirit wings
          back.moveTo(-12, 4).lineTo(-42, -26).lineTo(-56, -12).lineTo(-40, 10).lineTo(-22, 12).closePath()
            .fill({ color: theme, alpha: 0.22 }).stroke({ color: accent, width: 2.2, alpha: 0.78 });
          back.moveTo(12, 4).lineTo(42, -26).lineTo(56, -12).lineTo(40, 10).lineTo(22, 12).closePath()
            .fill({ color: theme, alpha: 0.22 }).stroke({ color: accent, width: 2.2, alpha: 0.78 });
          // Towering horned dragon head & fangs rising above hero's crown!
          back.moveTo(-18, -14).lineTo(-32, -46).lineTo(-14, -28).lineTo(0, -40).lineTo(14, -28).lineTo(32, -46).lineTo(18, -14).lineTo(12, -2).lineTo(-12, -2).closePath()
            .fill({ color: theme, alpha: 0.26 }).stroke({ color: accent, width: 2.6, alpha: 0.9 });
          // Glowing dragon spirit eyes
          back.ellipse(-7, -22, 3.6, 2.0).fill({ color: 0xfef08a, alpha: 0.96 });
          back.ellipse(7, -22, 3.6, 2.0).fill({ color: 0xfef08a, alpha: 0.96 });
        }
        break;
      }

      case 'astral_saber': {
        // 2pc+: neon rim ring; 6/6: dual tilted holographic Astral Orbital Rings!
        if (cnt >= 3) {
          g.visible = true;
          g.ellipse(0, 0, 38, 15).stroke({ color: theme, width: 2.4, alpha: 0.82 });
          if (cnt >= 6) {
            g.ellipse(0, 0, 16, 40).stroke({ color: accent, width: 2.2, alpha: 0.78 });
            g.circle(0, 0, 42).stroke({ color: 0xffffff, width: 1.2, alpha: 0.48 });
          }
        }
        break;
      }

      case 'celestial_lotus': {
        // 5pc+: rotating golden 8-trigram (Bagua) radiant sword wheel behind hero!
        if (cnt >= 5) {
          back.visible = true;
          back.circle(0, 0, 34).stroke({ color: accent, width: 2.4, alpha: 0.82 });
          back.circle(0, 0, 26).stroke({ color: theme, width: 1.8, alpha: 0.75 });
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TWO_PI;
            const ca = Math.cos(a);
            const sa = Math.sin(a);
            const px = -sa * 2.8;
            const py = ca * 2.8;
            back.moveTo(ca * 44, sa * 44)
              .lineTo(ca * 30 + px, sa * 30 + py)
              .lineTo(ca * 24, sa * 24)
              .lineTo(ca * 30 - px, sa * 30 - py)
              .closePath()
              .fill({ color: i % 2 === 0 ? theme : accent, alpha: 0.88 });
          }
        }
        // 4pc+: blooming jade-gold lotus petals orbiting hero!
        if (cnt >= 4) {
          g.visible = true;
          const petals = cnt >= 6 ? 8 : 5;
          for (let i = 0; i < petals; i++) {
            const a = (i / petals) * TWO_PI;
            g.ellipse(Math.cos(a) * 35, Math.sin(a) * 35, 6.5, 3.2).fill({
              color: i % 2 === 0 ? theme : accent,
              alpha: 0.82,
            });
          }
        }
        break;
      }

      case 'asgard_thunder': {
        // 3pc+: crackling jagged electric lightning arcs around torso & weapon!
        if (cnt >= 3) {
          g.visible = true;
          g.moveTo(-26, -12).lineTo(-16, -2).lineTo(-22, 6).lineTo(-12, 18)
            .stroke({ color: accent, width: 2.6, alpha: 0.92, cap: 'round' });
          g.moveTo(26, -14).lineTo(17, -2).lineTo(23, 5).lineTo(14, 17)
            .stroke({ color: theme, width: 2.6, alpha: 0.92, cap: 'round' });
          if (cnt >= 4) {
            g.circle(0, 0, 34).stroke({ color: theme, width: 2.2, alpha: 0.72 });
            g.moveTo(-14, -26).lineTo(0, -34).lineTo(14, -26).stroke({ color: 0xffffff, width: 2.0, alpha: 0.9 });
          }
        }
        break;
      }

      case 'abyss_reaper': {
        // 3pc+: dark crimson-purple shadow aura; 4/4: eerie skull-shadow jagged ring!
        if (cnt >= 3) {
          g.visible = true;
          g.circle(0, 0, 31).stroke({ color: theme, width: 2.8, alpha: 0.78 });
          if (cnt >= 4) {
            g.circle(0, 0, 36).stroke({ color: accent, width: 2.0, alpha: 0.72 });
            for (let i = 0; i < 6; i++) {
              const a = (i / 6) * TWO_PI;
              g.moveTo(Math.cos(a) * 28, Math.sin(a) * 28)
                .lineTo(Math.cos(a + 0.14) * 41, Math.sin(a + 0.14) * 41)
                .stroke({ color: accent, width: 2.2, alpha: 0.82 });
            }
          }
        }
        break;
      }

      case 'greed_dragon': {
        // 2pc+: golden fortune ring; 3/3: glittering crown & royal gold halo!
        if (cnt >= 2) {
          g.visible = true;
          g.circle(0, 0, 32).stroke({ color: theme, width: cnt >= 3 ? 2.6 : 1.8, alpha: 0.72 });
          if (cnt >= 3) {
            g.circle(0, -24, 15).stroke({ color: accent, width: 1.8, alpha: 0.75 });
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
  grad.addColorStop(0.4, `rgba(${r},${g},${b},${alpha * 0.45})`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, TWO_PI);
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

  // Subtle dark-fantasy pedestal backdrop gradient
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.56, 8, w * 0.5, h * 0.56, Math.max(w, h) * 0.6);
  const backdropTint = v.dominantSetId ? v.setThemeColor : v.weaponGlowColor;
  const br = (backdropTint >> 16) & 0xff;
  const bgCol = (backdropTint >> 8) & 0xff;
  const bb = backdropTint & 0xff;
  bg.addColorStop(0, `rgba(${br},${bgCol},${bb},0.22)`);
  bg.addColorStop(0.55, 'rgba(15, 23, 42, 0.35)');
  bg.addColorStop(1, 'rgba(7, 10, 18, 0.0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Scale hero cleanly to fill ~76% of canvas height
  const scale = Math.min(w / 128, h / 118);
  const breath = Math.sin(elapsedSec * 3.4) * 1.4;
  const flap = Math.sin(elapsedSec * 5.4) * 0.14;

  ctx.save();
  ctx.translate(w * 0.5, h * 0.78);
  ctx.scale(scale, scale);

  // --- LAYER 0: Ground Shadow + Ring Rune Aura ---
  if (v.ringAuraColor !== null) {
    drawRadialGlow2d(ctx, 0, 2, 34, 14, v.ringAuraColor, 0.55);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = hexToCss(v.ringAuraColor);
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.7 + Math.sin(elapsedSec * 4) * 0.2;
    ctx.beginPath();
    ctx.ellipse(0, 2, 28, 10, 0, 0, TWO_PI);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(4, 7, 15, 0.62)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 23, 8.5, 0, 0, TWO_PI);
  ctx.fill();

  // --- LAYER 1: Wings / Cape ---
  if (v.wings && v.wingsKind !== 'none') {
    const pri = hexToCss(v.wings.visual.primaryColor);
    const sec = hexToCss(v.wings.visual.secondaryColor);
    const glow = v.wings.visual.glowColor;
    const glowCss = hexToCss(glow);
    const glowStr = Math.max(v.wings.visual.glowIntensity, RARITY_CONFIG[v.wings.rarity].paperDollGlow);

    if (glowStr >= 0.35) {
      drawRadialGlow2d(ctx, 0, -32 + breath, 46, 36, glow, 0.38);
    }

    ctx.save();
    ctx.translate(0, -33 + breath);
    if (v.wingsKind === 'lotus') {
      ctx.rotate(elapsedSec * 1.2);
      ctx.strokeStyle = glowCss;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, TWO_PI);
      ctx.stroke();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, TWO_PI);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate((i / 8) * TWO_PI);
        poly2d(ctx, [35, 0, 23, -2.8, 18, 0, 23, 2.8]);
        ctx.fillStyle = i % 2 === 0 ? glowCss : '#fde047';
        ctx.fill();
        ctx.restore();
      }
    } else if (v.wingsKind === 'cloth' || v.wingsKind === 'royal_gold' || v.wingsKind === 'thunder') {
      ctx.rotate(Math.sin(elapsedSec * 4) * 0.05);
      poly2d(ctx, [-14, -3, 14, -3, 21, 29, 0, 33, -21, 29]);
      ctx.fillStyle = pri;
      ctx.fill();
      ctx.strokeStyle = v.wingsKind === 'royal_gold' ? '#fbbf24' : v.wingsKind === 'thunder' ? glowCss : sec;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    } else {
      // Twin animated wings (dragon / cyber / abyss / angel)
      for (const dir of [-1, 1] as const) {
        ctx.save();
        ctx.translate(dir * 6, 0);
        ctx.rotate(dir === -1 ? -0.08 + flap : 0.08 - flap);
        if (v.wingsKind === 'cyber') {
          const blades = [
            [8, -12, 42, -22, 34, -10, glowCss],
            [10, -2, 40, -5, 31, 5, sec],
            [8, 7, 32, 11, 24, 18, glowCss],
          ] as const;
          for (const [x0, y0, x1, y1, x2, y2, col] of blades) {
            poly2d(ctx, [dir * x0, y0, dir * x1, y1, dir * x2, y2]);
            ctx.fillStyle = col;
            ctx.globalAlpha = 0.84;
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        } else {
          poly2d(ctx, [0, 0, dir * 16, -18, dir * 38, -21, dir * 33, -3, dir * 41, 7, dir * 24, 12, dir * 12, 16, 0, 10]);
          ctx.fillStyle = v.wingsKind === 'abyss' ? '#1e1030' : pri;
          ctx.fill();
          ctx.strokeStyle = v.wingsKind === 'dragon' ? '#fde047' : glowCss;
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
    const oy = floating ? -32 + Math.sin(elapsedSec * 4.2) * 3.8 : -23 + breath;

    if (RARITY_RANK[v.offhand.rarity] >= RARITY_RANK.blue) {
      drawRadialGlow2d(ctx, ox, oy, 20, 20, glow, 0.42);
    }

    ctx.save();
    ctx.translate(ox, oy);
    if (v.offhandKind === 'holo_shield') {
      const pts: number[] = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TWO_PI - Math.PI * 0.5;
        pts.push(Math.cos(a) * 14, Math.sin(a) * 16);
      }
      poly2d(ctx, pts);
      ctx.fillStyle = glowCss;
      ctx.globalAlpha = 0.45;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (v.offhandKind === 'dragon_tower') {
      poly2d(ctx, [-10, -16, 0, -20, 10, -16, 12, 4, 0, 18, -12, 4]);
      ctx.fillStyle = pri;
      ctx.fill();
      ctx.strokeStyle = sec;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      poly2d(ctx, [0, -8, 5.5, 0, 0, 9, -5.5, 0]);
      ctx.fillStyle = glowCss;
      ctx.fill();
    } else if (v.offhandKind === 'spellbook') {
      poly2d(ctx, [-13, -7, -1, -5, -1, 9, -12, 7]);
      ctx.fillStyle = '#fef3c7';
      ctx.fill();
      ctx.strokeStyle = pri;
      ctx.lineWidth = 2;
      ctx.stroke();
      poly2d(ctx, [13, -7, 1, -5, 1, 9, 12, 7]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = glowCss;
      ctx.beginPath();
      ctx.arc(0, -11, 3.6, 0, TWO_PI);
      ctx.fill();
    } else if (v.offhandKind === 'sword_case') {
      ctx.fillStyle = pri;
      ctx.strokeStyle = sec;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-6, -12, 12, 27, 3);
      ctx.fill();
      ctx.stroke();
      for (const hx of [-4, 0, 4]) {
        ctx.strokeStyle = glowCss;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(hx, -12);
        ctx.lineTo(hx, -19);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = pri;
      ctx.strokeStyle = sec;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 11.5, 0, TWO_PI);
      ctx.fill();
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
    const showGlow = v.boots !== null && RARITY_RANK[v.boots.rarity] >= RARITY_RANK.purple;
    for (const lx of [-6, 6]) {
      if (showGlow) {
        drawRadialGlow2d(ctx, lx, -2, 11, 7, glow, 0.55);
      }
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(lx - 4, -15, 8, 8, 3);
      ctx.fill();
      ctx.fillStyle = pri;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(lx - 5, -9.5, 11, 8.8, 3.2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = sec;
      ctx.beginPath();
      ctx.roundRect(lx - 5.3, -10.5, 10.6, 3.2, 1.5);
      ctx.fill();
    }
  }

  // --- LAYER 4: Torso + Chest Armor + Pauldrons ---
  ctx.save();
  ctx.translate(0, -24 + breath);
  {
    const pri = hexToCss(v.armor?.visual.primaryColor ?? 0x3b82f6);
    const sec = hexToCss(v.armor?.visual.secondaryColor ?? 0x94a3b8);
    const glow = v.armor?.visual.glowColor ?? 0x38bdf8;
    const glowCss = hexToCss(glow);

    ctx.fillStyle = pri;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-12, -11, 24, 22, 6);
    ctx.fill();
    ctx.stroke();

    // Belt
    ctx.fillStyle = sec;
    ctx.beginPath();
    ctx.roundRect(-12.5, 5, 25, 4.4, 2);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.roundRect(-3.2, 4.5, 6.4, 5.4, 1.5);
    ctx.fill();

    // Pauldrons by armor silhouette
    if (v.armorKind === 'dragon' || v.armorKind === 'cyber' || v.armorKind === 'lotus' || v.armorKind === 'thunder' || v.armorKind === 'abyss') {
      for (const dir of [-1, 1] as const) {
        poly2d(ctx, [dir * 10, -11, dir * 22, -16, dir * 19, -4, dir * 10, -3]);
        ctx.fillStyle = v.armorKind === 'lotus' ? sec : pri;
        ctx.fill();
        ctx.strokeStyle = v.armorKind === 'dragon' ? '#f59e0b' : glowCss;
        ctx.lineWidth = 1.9;
        ctx.stroke();
      }
      // Glowing chest core
      ctx.fillStyle = glowCss;
      ctx.beginPath();
      ctx.arc(0, -3, 4.2, 0, TWO_PI);
      ctx.fill();
      if (v.hasArmorPulse) {
        const pulseA = 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(elapsedSec * 4.8));
        drawRadialGlow2d(ctx, 0, -3, 18, 16, glow, pulseA);
      }
    } else {
      ctx.fillStyle = sec;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(-13.5, -7, 6.5, 5.2, 0, 0, TWO_PI);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(13.5, -7, 6.5, 5.2, 0, 0, TWO_PI);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();

  // --- LAYER 5: Chibi Head + Helmet + Glowing Eyes ---
  ctx.save();
  ctx.translate(0, -47 + breath * 1.08);
  {
    // Base chibi head
    ctx.fillStyle = '#2a1f2d';
    ctx.beginPath();
    ctx.arc(0, -2, 15.8, 0, TWO_PI);
    ctx.fill();

    ctx.fillStyle = '#fde2c8';
    ctx.strokeStyle = '#3b2621';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 13.8, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();

    poly2d(ctx, [-14, -4, -12, -14, -5, -17, 1, -18, 9, -15, 14, -6, 10, -8, 5, -4, 1, -9, -4, -4, -9, -8]);
    ctx.fillStyle = '#312338';
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#1e1b2e';
    ctx.beginPath();
    ctx.ellipse(-3.5, 1.5, 2.5, 3.2, 0, 0, TWO_PI);
    ctx.ellipse(5.5, 1.5, 2.5, 3.2, 0, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-2.7, 0.3, 1.0, 0, TWO_PI);
    ctx.arc(6.3, 0.3, 1.0, 0, TWO_PI);
    ctx.fill();

    // Helmet
    if (v.helmet && v.helmetKind !== 'none') {
      const pri = hexToCss(v.helmet.visual.primaryColor);
      const sec = hexToCss(v.helmet.visual.secondaryColor);
      const glow = v.helmet.visual.glowColor;
      const glowCss = hexToCss(glow);

      if (v.helmetKind === 'dragon') {
        ctx.fillStyle = pri;
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -2, 16, Math.PI, 0);
        ctx.fill();
        ctx.stroke();
        for (const dir of [-1, 1] as const) {
          poly2d(ctx, [dir * 10, -12, dir * 25, -27, dir * 18, -11, dir * 13, -8]);
          ctx.fillStyle = sec;
          ctx.fill();
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        poly2d(ctx, [0, -22, 4.5, -13, 0, -8, -4.5, -13]);
        ctx.fillStyle = glowCss;
        ctx.fill();
      } else if (v.helmetKind === 'cyber') {
        ctx.fillStyle = pri;
        ctx.strokeStyle = sec;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-16, -16.5, 32, 22, 11);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#090d16';
        ctx.strokeStyle = glowCss;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-12, -3, 25, 7, 3.5);
        ctx.fill();
        ctx.stroke();
        drawRadialGlow2d(ctx, 0.5, 0.5, 18, 9, glow, 0.72);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(-8, -0.8, 17, 2.2, 1);
        ctx.fill();
      } else if (v.helmetKind === 'lotus') {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.roundRect(-14, -14, 28, 5, 2);
        ctx.fill();
        poly2d(ctx, [0, -27, 5, -15, 0, -12, -5, -15]);
        ctx.fillStyle = glowCss;
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-20, -15);
        ctx.lineTo(20, -15);
        ctx.stroke();
      } else if (v.helmetKind === 'reaper') {
        poly2d(ctx, [-17, 6, -18, -9, -10, -20, 0, -24, 11, -19, 18, -8, 17, 6, 12, -4, -12, -4]);
        ctx.fillStyle = '#160c24';
        ctx.fill();
        ctx.strokeStyle = glowCss;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#07040d';
        ctx.beginPath();
        ctx.roundRect(-11, -4, 22, 11, 4);
        ctx.fill();
      } else if (v.helmetKind === 'gold_crown') {
        poly2d(ctx, [-14, -9, -16, -21, -7, -15, 0, -25, 7, -15, 16, -21, 14, -9]);
        ctx.fillStyle = '#fbbf24';
        ctx.fill();
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = '#34d399';
        ctx.beginPath();
        ctx.arc(0, -14, 3.2, 0, TWO_PI);
        ctx.fill();
      } else if (v.helmetKind === 'thunder') {
        ctx.fillStyle = pri;
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -2, 16, Math.PI, 0);
        ctx.fill();
        ctx.stroke();
        for (const dir of [-1, 1] as const) {
          poly2d(ctx, [dir * 12, -10, dir * 25, -22, dir * 20, -10, dir * 14, -4]);
          ctx.fillStyle = '#facc15';
          ctx.fill();
        }
      } else {
        ctx.fillStyle = pri;
        ctx.strokeStyle = sec;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, -2, 15.6, Math.PI, 0);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = sec;
        ctx.beginPath();
        ctx.roundRect(-15.5, -5, 31, 4.5, 2);
        ctx.fill();
      }

      if (v.eyeGlowColor !== null && v.helmetKind !== 'cyber') {
        drawRadialGlow2d(ctx, -3.5, 1.5, 7, 5, v.eyeGlowColor, 0.85);
        drawRadialGlow2d(ctx, 5.5, 1.5, 7, 5, v.eyeGlowColor, 0.85);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-3.5, 1.5, 1.3, 0, TWO_PI);
        ctx.arc(5.5, 1.5, 1.3, 0, TWO_PI);
        ctx.fill();
      }
    }
  }
  ctx.restore();

  // --- LAYER 6: Main Weapon with Blazing Plasma Lightsaber Glow ---
  ctx.save();
  const wepX = v.weaponArchetype === 'flyingsword' ? 22 : 13;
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
      ? 1.24
      : v.dominantSetId === 'dragon_sovereign' && v.dominantSetCount >= 6
        ? 1.14
        : 1.0;
  ctx.scale(v.weaponLengthScale * portraitBladeBonus, v.weaponLengthScale * portraitBladeBonus);
  {
    const pri = hexToCss(v.weaponPrimary);
    const sec = hexToCss(v.weaponSecondary);
    const glow = v.weaponGlowColor;
    const glowCss = hexToCss(glow);

    if (v.weaponArchetype === 'doublesaber') {
      drawRadialGlow2d(ctx, 28, 0, 32, 13, glow, 0.72);
      drawRadialGlow2d(ctx, -28, 0, 32, 13, v.weaponSecondary !== v.weaponPrimary ? v.weaponSecondary : glow, 0.72);
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = sec;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-10, -3.2, 20, 6.4, 2.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = glowCss;
      ctx.beginPath();
      ctx.roundRect(10, -3.6, 36, 7.2, 3.6);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(10, -1.6, 34, 3.2, 1.6);
      ctx.fill();

      ctx.fillStyle = v.weaponSecondary !== v.weaponPrimary ? sec : glowCss;
      ctx.beginPath();
      ctx.roundRect(-46, -3.6, 36, 7.2, 3.6);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(-44, -1.6, 34, 3.2, 1.6);
      ctx.fill();
    } else if (v.weaponArchetype === 'saber' && v.isPlasmaBlade) {
      drawRadialGlow2d(ctx, 28, 0, 36, 15, glow, 0.78);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(-8, -2.5, 11, 5, 2);
      ctx.fill();
      ctx.fillStyle = sec;
      ctx.beginPath();
      ctx.roundRect(2, -6.5, 4.5, 13, 2);
      ctx.fill();

      ctx.fillStyle = glowCss;
      ctx.beginPath();
      ctx.roundRect(6, -3.8, 44, 7.6, 3.8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(7, -1.7, 42, 3.4, 1.7);
      ctx.fill();
    } else if (v.weaponArchetype === 'greatsword') {
      if (v.weaponGlow >= 0.3) drawRadialGlow2d(ctx, 34, 0, 42, 20, glow, 0.56);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(-12, -3, 14, 6, 2);
      ctx.fill();
      poly2d(ctx, [1, -11, 8, -7, 8, 7, 1, 11, 4, 0]);
      ctx.fillStyle = sec;
      ctx.fill();
      poly2d(ctx, [7, -7.8, 45, -9.2, 60, 0, 45, 9.2, 7, 7.8]);
      ctx.fillStyle = pri;
      ctx.fill();
      ctx.strokeStyle = v.weaponGlow >= 0.35 ? glowCss : '#1e293b';
      ctx.lineWidth = 2;
      ctx.stroke();
      poly2d(ctx, [11, -3, 46, -2.3, 53, 0, 46, 2.3, 11, 3]);
      ctx.fillStyle = v.weaponGlow >= 0.3 ? glowCss : '#ffffff';
      ctx.fill();
    } else if (v.weaponArchetype === 'hammer') {
      if (v.weaponGlow >= 0.25) drawRadialGlow2d(ctx, 32, 0, 26, 26, glow, 0.55);
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(-10, -2.6, 38, 5.2, 2);
      ctx.fill();
      poly2d(ctx, [22, -13, 40, -13, 44, -9, 44, 9, 40, 13, 22, 13, 19, 9, 19, -9]);
      ctx.fillStyle = pri;
      ctx.fill();
      ctx.strokeStyle = sec;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = glowCss;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(27, -6);
      ctx.lineTo(34, -1);
      ctx.lineTo(29, 1);
      ctx.lineTo(36, 7);
      ctx.stroke();
    } else if (v.weaponArchetype === 'staff') {
      drawRadialGlow2d(ctx, 44, 0, 24, 24, glow, 0.72);
      ctx.fillStyle = pri;
      ctx.beginPath();
      ctx.roundRect(-14, -2.4, 48, 4.8, 2);
      ctx.fill();
      ctx.fillStyle = glowCss;
      ctx.beginPath();
      ctx.arc(44, 0, 7.5, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(44, 0, 3.8, 0, TWO_PI);
      ctx.fill();
    } else if (v.weaponArchetype === 'flyingsword') {
      drawRadialGlow2d(ctx, 25, 0, 32, 14, glow, 0.7);
      poly2d(ctx, [4, -4.4, 38, -3.5, 49, 0, 38, 3.5, 4, 4.4]);
      ctx.fillStyle = glowCss;
      ctx.fill();
      poly2d(ctx, [6, -1.8, 36, -1.3, 44, 0, 36, 1.3, 6, 1.8]);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    } else if (v.weaponArchetype === 'bow') {
      drawRadialGlow2d(ctx, 16, 0, 22, 26, glow, 0.55);
      ctx.strokeStyle = pri;
      ctx.lineWidth = 4.4;
      ctx.beginPath();
      ctx.moveTo(0, -21);
      ctx.quadraticCurveTo(18, 0, 0, 21);
      ctx.stroke();
      ctx.strokeStyle = glowCss;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -20);
      ctx.lineTo(-6, 0);
      ctx.lineTo(0, 20);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(24, 0);
      ctx.stroke();
    } else {
      // Standard steel saber
      if (v.weaponGlow >= 0.28) drawRadialGlow2d(ctx, 26, 0, 26, 11, glow, 0.42);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(-8, -2.5, 11, 5, 2);
      ctx.fill();
      ctx.fillStyle = sec;
      ctx.beginPath();
      ctx.roundRect(2, -6.5, 4.5, 13, 2);
      ctx.fill();
      poly2d(ctx, [6, -4.2, 42, -3.2, 50, 0, 42, 3.2, 6, 4.2]);
      ctx.fillStyle = pri;
      ctx.fill();
      ctx.strokeStyle = v.weaponGlow >= 0.25 ? glowCss : '#334155';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }
  ctx.restore();

  // --- LAYER 7: All 6 Dark Gold Set Evolution Auras, Orbiting Necklace Motes & Ambient Sparkles ---
  if (v.dominantSetId && v.dominantSetCount >= 2) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const themeCss = hexToCss(v.setThemeColor);
    const accentCss = hexToCss(v.setAccentColor);
    const cnt = v.dominantSetCount;

    if (v.dominantSetId === 'dragon_sovereign' && cnt >= 6) {
      ctx.globalAlpha = 0.62 + 0.22 * Math.sin(elapsedSec * 4.2);
      ctx.translate(0, -40 + breath);
      poly2d(ctx, [-12, 4, -42, -26, -54, -12, -38, 10, -20, 12]);
      ctx.strokeStyle = accentCss;
      ctx.lineWidth = 2;
      ctx.stroke();
      poly2d(ctx, [12, 4, 42, -26, 54, -12, 38, 10, 20, 12]);
      ctx.stroke();
      poly2d(ctx, [-18, -14, -32, -46, -14, -28, 0, -40, 14, -28, 32, -46, 18, -14, 12, -2, -12, -2]);
      ctx.fillStyle = themeCss;
      ctx.globalAlpha = 0.25;
      ctx.fill();
      ctx.globalAlpha = 0.88;
      ctx.strokeStyle = accentCss;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.ellipse(-7, -22, 3.5, 2, 0, 0, TWO_PI);
      ctx.ellipse(7, -22, 3.5, 2, 0, 0, TWO_PI);
      ctx.fill();
    } else if (v.dominantSetId === 'astral_saber' && cnt >= 3) {
      ctx.globalAlpha = 0.72;
      ctx.translate(0, -32 + breath);
      ctx.save();
      ctx.rotate(elapsedSec * 0.9);
      ctx.strokeStyle = themeCss;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 38, 15, 0, 0, TWO_PI);
      ctx.stroke();
      if (cnt >= 6) {
        ctx.strokeStyle = accentCss;
        ctx.beginPath();
        ctx.ellipse(0, 0, 15, 38, 0, 0, TWO_PI);
        ctx.stroke();
      }
      ctx.restore();
      if (cnt >= 5) {
        for (let i = 0; i < 4; i++) {
          const a = elapsedSec * 4.2 + (i / 4) * TWO_PI;
          const bx = Math.cos(a) * 34;
          const by = Math.sin(a) * 18;
          ctx.fillStyle = i % 2 === 0 ? '#00f5ff' : '#c026d3';
          ctx.beginPath();
          ctx.arc(bx, by, 3.2, 0, TWO_PI);
          ctx.fill();
        }
      }
    } else if (v.dominantSetId === 'celestial_lotus' && cnt >= 4) {
      ctx.globalAlpha = 0.75;
      ctx.translate(0, -32 + breath);
      ctx.rotate(elapsedSec * 1.0);
      if (cnt >= 5) {
        ctx.strokeStyle = accentCss;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 32, 0, TWO_PI);
        ctx.stroke();
      }
      const petals = cnt >= 6 ? 8 : 5;
      for (let i = 0; i < petals; i++) {
        const a = (i / petals) * TWO_PI;
        ctx.fillStyle = i % 2 === 0 ? themeCss : accentCss;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * 35, Math.sin(a) * 35, 5.8, 2.8, a, 0, TWO_PI);
        ctx.fill();
      }
    } else if (v.dominantSetId === 'asgard_thunder' && cnt >= 3) {
      ctx.globalAlpha = 0.55 + 0.4 * Math.abs(Math.sin(elapsedSec * 18));
      ctx.translate(0, -32 + breath);
      ctx.strokeStyle = accentCss;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-26, -12);
      ctx.lineTo(-16, -2);
      ctx.lineTo(-22, 6);
      ctx.lineTo(-12, 18);
      ctx.moveTo(26, -14);
      ctx.lineTo(17, -2);
      ctx.lineTo(23, 5);
      ctx.lineTo(14, 17);
      ctx.stroke();
    } else if (v.dominantSetId === 'abyss_reaper' && cnt >= 3) {
      ctx.globalAlpha = 0.7;
      ctx.translate(0, -32 + breath);
      ctx.strokeStyle = themeCss;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, TWO_PI);
      ctx.stroke();
      if (cnt >= 4) {
        ctx.strokeStyle = accentCss;
        ctx.beginPath();
        ctx.arc(0, 0, 37, 0, TWO_PI);
        ctx.stroke();
      }
    } else if (v.dominantSetId === 'greed_dragon' && cnt >= 2) {
      ctx.globalAlpha = 0.72;
      ctx.translate(0, -32 + breath);
      ctx.strokeStyle = themeCss;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 31, 0, TWO_PI);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (v.necklaceOrbitCount > 0 && v.necklaceOrbitColor !== null) {
    for (let i = 0; i < v.necklaceOrbitCount; i++) {
      const a = elapsedSec * 2.6 + (i / v.necklaceOrbitCount) * TWO_PI;
      const mx = Math.cos(a) * 32;
      const my = -30 + Math.sin(a) * 12;
      drawRadialGlow2d(ctx, mx, my, 8, 8, v.necklaceOrbitColor, 0.8);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(mx, my, 1.8, 0, TWO_PI);
      ctx.fill();
    }
  }

  if (v.ambientParticleKind !== 'none') {
    for (let i = 0; i < 6; i++) {
      const cycle = (elapsedSec * (1.2 + (i % 3) * 0.35) + i * 1.1) % TWO_PI;
      const norm = cycle / TWO_PI;
      const px = Math.cos(cycle * 1.4 + i) * (20 + (i % 3) * 7);
      const py = -12 - norm * 48;
      const alpha = Math.sin(norm * Math.PI) * 0.85;
      drawRadialGlow2d(ctx, px, py, 6.5, 6.5, v.ambientParticleColor, alpha);
    }
  }

  ctx.restore();
}
