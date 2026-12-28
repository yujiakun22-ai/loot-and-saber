import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { CHAPTER_CONFIG, RARITY_CONFIG, RARITY_RANK } from '../config/constants';
import type {
  DungeonChapterId,
  DungeonRoom,
  EnemyEntity,
  EnemyType,
  EquipSlot,
  LootDropEntity,
  RoomDirection,
} from '../types';
import { clamp, TWO_PI } from '../utils/math';
import type { GlowTextureAtlas } from './GlowTextures';

export type TownStationId = 'portal' | 'blacksmith' | 'blindbox' | 'altar';

export interface TownStationPoint {
  id: TownStationId;
  x: number;
  y: number;
  label?: string;
}

const WALL_TOP_THICK = 52;
const WALL_SIDE_THICK = 34;
const WALL_BOTTOM_THICK = 34;
const TILE_SIZE = 64;

function hash2D(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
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

interface TorchNode {
  floorPool: Sprite;
  halo: Sprite;
  flameOuter: Sprite;
  flame: Sprite;
  phase: number;
  baseScale: number;
}

interface DoorNode {
  direction: RoomDirection;
  container: Container;
  sealedGfx: Graphics;
  openPortalGlow: Sprite;
  openPortalRingPivot: Container;
  openPortalRing: Sprite;
  openChevronGfx: Graphics;
}

interface TownStationNode {
  id: TownStationId;
  container: Container;
  floorRingPivot: Container;
  floorRing: Sprite;
  glow: Sprite;
  spinSprite: Sprite | null;
  phase: number;
  baseGlowScale: number;
}

interface EnemyVisualRig {
  id: string;
  type: EnemyType;
  tier: EnemyEntity['tier'];
  container: Container;
  shadow: Graphics;
  eliteGlow: Sprite;
  eliteRingPivot: Container;
  eliteRing: Sprite;
  bodyRoot: Container;
  wingLeft: Graphics | null;
  wingRight: Graphics | null;
  bodyGfx: Graphics;
  flashGfx: Graphics;
  statusGlow: Sprite;
  hpBarContainer: Container;
  hpBarBg: Graphics;
  hpBarFill: Graphics;
  hpBarWidth: number;
  lastHpRatio: number;
  baseRadius: number;
}

interface TelegraphNode {
  gfx: Graphics;
  ring: Sprite;
}

interface LootVisualNode {
  id: string;
  container: Container;
  shadow: Graphics;
  groundHalo: Sprite;
  groundRingPivot: Container;
  groundRing: Sprite;
  beamOuter: Sprite;
  beamMain: Sprite;
  beamCore: Sprite;
  starFlare: Sprite;
  iconContainer: Container;
  iconGfx: Graphics;
  rarity: LootDropEntity['rarity'];
  kind: LootDropEntity['kind'];
  hasBeam: boolean;
  beamTargetHeight: number;
  beamTargetWidth: number;
  beamBaseAlpha: number;
  isDualColor: boolean;
  isHighTier: boolean;
}

/* ============================================================================
 * Stylized Q-Art Procedural Enemy Drawing Helpers (Dark-Ink Outlined + Metallic)
 * ============================================================================ */

function drawEnemyBody(
  body: Graphics,
  flash: Graphics,
  wingLeft: Graphics | null,
  wingRight: Graphics | null,
  type: EnemyType,
  radius: number,
  isElite: boolean,
): void {
  body.clear();
  flash.clear();
  if (wingLeft) wingLeft.clear();
  if (wingRight) wingRight.clear();

  const s = clamp(radius / 22, 0.72, 2.8);
  const ink = 0x09070c;
  const outline = isElite ? 0xc084fc : ink;
  const outlineW = isElite ? 2.6 : 2.3;

  switch (type) {
    case 'goblin': {
      // Fierce green goblin with bold ink outlines, leather armor highlight & spiked club
      body.poly([-14 * s, -15 * s, -27 * s, -23 * s, -11 * s, -8 * s])
        .fill({ color: 0x4d7c0f })
        .stroke({ color: outline, width: 2.0 });
      body.poly([14 * s, -15 * s, 27 * s, -23 * s, 11 * s, -8 * s])
        .fill({ color: 0x4d7c0f })
        .stroke({ color: outline, width: 2.0 });
      // Body tunic + brass belt buckle
      body.roundRect(-10.5 * s, -7 * s, 21 * s, 16.5 * s, 5 * s)
        .fill({ color: 0x78350f })
        .stroke({ color: outline, width: outlineW });
      body.rect(-10 * s, 2 * s, 20 * s, 3.2 * s).fill({ color: 0x451a03 });
      body.roundRect(-3 * s, 1.5 * s, 6 * s, 4.2 * s, 1 * s).fill({ color: 0xfbbf24 });
      // Chibi goblin head + brow highlight
      body.circle(0, -16 * s, 12.8 * s)
        .fill({ color: 0x65a30d })
        .stroke({ color: outline, width: outlineW });
      body.arc(0, -17 * s, 10 * s, Math.PI * 1.15, Math.PI * 1.85)
        .stroke({ color: 0xa3e635, width: 1.6, alpha: 0.7 });
      // Menacing glowing amber eyes + angry brow
      body.ellipse(-4 * s, -16 * s, 3 * s, 2.2 * s).fill({ color: 0xfef08a });
      body.ellipse(5 * s, -16 * s, 3 * s, 2.2 * s).fill({ color: 0xfef08a });
      body.circle(-3.5 * s, -16 * s, 1.2 * s).fill({ color: 0x991b1b });
      body.circle(5.5 * s, -16 * s, 1.2 * s).fill({ color: 0x991b1b });
      body.moveTo(-7.5 * s, -19.5 * s).lineTo(-1.5 * s, -17.5 * s).stroke({ color: ink, width: 1.8 });
      body.moveTo(8.5 * s, -19.5 * s).lineTo(2.5 * s, -17.5 * s).stroke({ color: ink, width: 1.8 });
      // Iron-banded spiked wooden club
      body.poly([11 * s, -2 * s, 23 * s, -16 * s, 27 * s, -11 * s, 15 * s, 3 * s])
        .fill({ color: 0x92400e })
        .stroke({ color: ink, width: 2.0 });
      body.moveTo(19 * s, -12 * s).lineTo(24 * s, -7 * s).stroke({ color: 0x94a3b8, width: 2.4 });

      flash.circle(0, -14 * s, 14 * s).fill({ color: 0xffffff });
      flash.roundRect(-11 * s, -7 * s, 22 * s, 17 * s, 5 * s).fill({ color: 0xffffff });
      break;
    }

    case 'slime': {
      // Glossy dark-outlined emerald/amethyst slime with luminous core
      body.poly([
        -16.5 * s, 6.5 * s,
        -15.5 * s, -7 * s,
        -8 * s, -17.5 * s,
        0, -19.5 * s,
        8 * s, -17.5 * s,
        15.5 * s, -7 * s,
        16.5 * s, 6.5 * s,
      ])
        .fill({ color: isElite ? 0x9333ea : 0x16a34a, alpha: 0.92 })
        .stroke({ color: ink, width: 2.6 });
      body.ellipse(0, -4 * s, 12.5 * s, 10 * s).fill({ color: isElite ? 0xc084fc : 0x4ade80, alpha: 0.55 });
      body.ellipse(-6 * s, -10.5 * s, 4.5 * s, 2.6 * s).fill({ color: 0xffffff, alpha: 0.85 });
      body.circle(-4.5 * s, -3 * s, 2.6 * s).fill({ color: 0x052e16 });
      body.circle(5 * s, -3 * s, 2.6 * s).fill({ color: 0x052e16 });
      body.circle(-3.8 * s, -3.8 * s, 1.0 * s).fill({ color: 0xfef08a });
      body.circle(5.7 * s, -3.8 * s, 1.0 * s).fill({ color: 0xfef08a });

      flash.ellipse(0, -5 * s, 16 * s, 14 * s).fill({ color: 0xffffff });
      break;
    }

    case 'skeleton': {
      // Dark-inked bone-white skeleton warrior with steel shield highlight & glowing cyan eyes
      body.roundRect(-9.5 * s, -6 * s, 19 * s, 15.5 * s, 4 * s)
        .fill({ color: 0x1e293b })
        .stroke({ color: outline, width: 2.2 });
      for (let r = -3; r <= 3; r += 3) {
        body.moveTo(-6 * s, r * s).lineTo(6 * s, r * s).stroke({ color: 0xe2e8f0, width: 1.9 * s });
      }
      body.circle(0, -17 * s, 11.8 * s)
        .fill({ color: 0xf1f5f9 })
        .stroke({ color: outline, width: outlineW });
      body.roundRect(-5.5 * s, -9 * s, 11 * s, 5 * s, 2 * s)
        .fill({ color: 0xe2e8f0 })
        .stroke({ color: ink, width: 1.4 });
      body.circle(-4 * s, -17 * s, 3.2 * s).fill({ color: 0x090d16 });
      body.circle(4.5 * s, -17 * s, 3.2 * s).fill({ color: 0x090d16 });
      body.circle(-4 * s, -17 * s, 1.5 * s).fill({ color: 0x38bdf8 });
      body.circle(4.5 * s, -17 * s, 1.5 * s).fill({ color: 0x38bdf8 });
      // Metallic riveted buckler & beveled blade
      body.circle(-13.5 * s, -1 * s, 8 * s)
        .fill({ color: 0x475569 })
        .stroke({ color: ink, width: 2.0 });
      body.circle(-13.5 * s, -1 * s, 5.2 * s).stroke({ color: 0x94a3b8, width: 1.6 });
      body.circle(-13.5 * s, -1 * s, 2.2 * s).fill({ color: 0xfbbf24 });
      body.poly([12 * s, 0, 25 * s, -17 * s, 27 * s, -12 * s, 15 * s, 3 * s])
        .fill({ color: 0xcbd5e1 })
        .stroke({ color: ink, width: 1.8 });
      body.moveTo(14 * s, -1 * s).lineTo(24.5 * s, -14.5 * s).stroke({ color: 0xffffff, width: 1.3 });

      flash.circle(0, -16 * s, 12.5 * s).fill({ color: 0xffffff });
      flash.roundRect(-10 * s, -6 * s, 20 * s, 16 * s, 4 * s).fill({ color: 0xffffff });
      break;
    }

    case 'necromancer': {
      // Hooded violet warlock with gold-trimmed mantle & blazing soul orb staff
      body.poly([-14.5 * s, 11.5 * s, -11.5 * s, -12 * s, 0, -29 * s, 11.5 * s, -12 * s, 14.5 * s, 11.5 * s])
        .fill({ color: 0x3b0764 })
        .stroke({ color: ink, width: 2.6 });
      body.poly([-11 * s, 9 * s, -8.5 * s, -11 * s, 0, -25 * s, 8.5 * s, -11 * s, 11 * s, 9 * s])
        .stroke({ color: 0xa855f7, width: 1.8 });
      body.moveTo(0, -9 * s).lineTo(0, 10 * s).stroke({ color: 0xfbbf24, width: 2.2, alpha: 0.78 });
      body.circle(0, -15 * s, 8.6 * s).fill({ color: 0x05020a });
      body.circle(-3.2 * s, -15 * s, 2.2 * s).fill({ color: 0x2dd4bf });
      body.circle(3.8 * s, -15 * s, 2.2 * s).fill({ color: 0x2dd4bf });
      body.circle(-3.2 * s, -15 * s, 0.9 * s).fill({ color: 0xffffff });
      body.circle(3.8 * s, -15 * s, 0.9 * s).fill({ color: 0xffffff });
      // Gilded skull staff
      body.moveTo(14 * s, 10 * s).lineTo(16 * s, -22 * s).stroke({ color: 0x451a03, width: 3.6 * s });
      body.circle(16 * s, -24.5 * s, 5.8 * s)
        .fill({ color: 0x22c55e })
        .stroke({ color: ink, width: 1.6 });
      body.circle(16 * s, -24.5 * s, 2.8 * s).fill({ color: 0xffffff });

      flash.poly([-14 * s, 11 * s, -11 * s, -12 * s, 0, -28 * s, 11 * s, -12 * s, 14 * s, 11 * s]).fill({ color: 0xffffff });
      break;
    }

    case 'thunder_golem': {
      // Heavy obsidian-indigo runic colossus with gilded armor bevels & blazing electric core
      body.roundRect(-15.5 * s, -12 * s, 31 * s, 24.5 * s, 6 * s)
        .fill({ color: 0x1e1b4b })
        .stroke({ color: ink, width: 2.8 });
      body.roundRect(-13 * s, -10 * s, 26 * s, 20 * s, 4 * s)
        .stroke({ color: 0x818cf8, width: 1.8 });
      // Runic shoulder boulders with gold trim
      body.poly([-14 * s, -14 * s, -26 * s, -20 * s, -24 * s, -4 * s, -13 * s, -3 * s])
        .fill({ color: 0x312e81 })
        .stroke({ color: ink, width: 2.4 });
      body.poly([14 * s, -14 * s, 26 * s, -20 * s, 24 * s, -4 * s, 13 * s, -3 * s])
        .fill({ color: 0x312e81 })
        .stroke({ color: ink, width: 2.4 });
      body.moveTo(-24 * s, -18 * s).lineTo(-15 * s, -13 * s).stroke({ color: 0xfacc15, width: 2.0 });
      body.moveTo(24 * s, -18 * s).lineTo(15 * s, -13 * s).stroke({ color: 0xfacc15, width: 2.0 });
      // Stone head + glowing visor
      body.roundRect(-10.5 * s, -27.5 * s, 21 * s, 15.5 * s, 4 * s)
        .fill({ color: 0x3730a3 })
        .stroke({ color: ink, width: 2.4 });
      body.roundRect(-7.5 * s, -22 * s, 15 * s, 4.4 * s, 2 * s).fill({ color: 0xfef08a });
      body.moveTo(-2 * s, -9 * s).lineTo(4 * s, -2 * s).lineTo(-2 * s, 1 * s).lineTo(4 * s, 9 * s)
        .stroke({ color: 0xfacc15, width: 2.8 * s, cap: 'round' });

      flash.roundRect(-16 * s, -28 * s, 32 * s, 40 * s, 6 * s).fill({ color: 0xffffff });
      break;
    }

    case 'lava_drake': {
      // Winged volcanic drake with dark-ink ribbed wings & molten belly core
      body.poly([-8 * s, -10 * s, -28 * s, -25 * s, -24 * s, -5 * s, -10 * s, 0])
        .fill({ color: 0x7f1d1d })
        .stroke({ color: ink, width: 2.4 });
      body.poly([8 * s, -10 * s, 28 * s, -25 * s, 24 * s, -5 * s, 10 * s, 0])
        .fill({ color: 0x7f1d1d })
        .stroke({ color: ink, width: 2.4 });
      body.moveTo(-8 * s, -10 * s).lineTo(-26 * s, -23 * s).stroke({ color: 0xf97316, width: 2.0 });
      body.moveTo(8 * s, -10 * s).lineTo(26 * s, -23 * s).stroke({ color: 0xf97316, width: 2.0 });
      body.moveTo(-6 * s, 7 * s).quadraticCurveTo(-20 * s, 12 * s, -22 * s, -2 * s)
        .stroke({ color: 0x991b1b, width: 4.5 * s, cap: 'round' });
      body.roundRect(-11.5 * s, -10 * s, 23 * s, 19.5 * s, 7 * s)
        .fill({ color: 0xb91c1c })
        .stroke({ color: ink, width: 2.4 });
      body.circle(0, -1 * s, 4.5 * s).fill({ color: 0xff6b2c });
      body.circle(0, -1 * s, 2.2 * s).fill({ color: 0xfef08a });
      body.circle(0, -18 * s, 10.8 * s)
        .fill({ color: 0x991b1b })
        .stroke({ color: ink, width: 2.4 });
      body.poly([-6 * s, -25 * s, -14 * s, -35 * s, -3 * s, -26 * s])
        .fill({ color: 0xfbbf24 })
        .stroke({ color: ink, width: 1.5 });
      body.poly([6 * s, -25 * s, 14 * s, -35 * s, 3 * s, -26 * s])
        .fill({ color: 0xfbbf24 })
        .stroke({ color: ink, width: 1.5 });
      body.ellipse(-3.5 * s, -18 * s, 2.6 * s, 1.9 * s).fill({ color: 0xfef08a });
      body.ellipse(4.5 * s, -18 * s, 2.6 * s, 1.9 * s).fill({ color: 0xfef08a });

      flash.circle(0, -17 * s, 12 * s).fill({ color: 0xffffff });
      flash.roundRect(-12 * s, -10 * s, 24 * s, 20 * s, 7 * s).fill({ color: 0xffffff });
      break;
    }

    case 'energy_construct': {
      // Dark-titanium astral guardian with crisp metallic bevels & cyan-magenta plasma blades
      body.poly([-13.5 * s, -12 * s, 13.5 * s, -12 * s, 10.5 * s, 11.5 * s, -10.5 * s, 11.5 * s])
        .fill({ color: 0x0f172a })
        .stroke({ color: ink, width: 2.6 });
      body.poly([-11 * s, -10 * s, 11 * s, -10 * s, 8.5 * s, 9 * s, -8.5 * s, 9 * s])
        .stroke({ color: 0x00f5ff, width: 1.8 });
      body.poly([-15 * s, -7 * s, -26 * s, -15 * s, -21 * s, 4 * s])
        .fill({ color: 0x00f5ff, alpha: 0.9 })
        .stroke({ color: 0xffffff, width: 1.2 });
      body.poly([15 * s, -7 * s, 26 * s, -15 * s, 21 * s, 4 * s])
        .fill({ color: 0xc026d3, alpha: 0.9 })
        .stroke({ color: 0xffffff, width: 1.2 });
      body.poly([-10 * s, -15 * s, -7 * s, -28.5 * s, 7 * s, -28.5 * s, 10 * s, -15 * s])
        .fill({ color: 0x1e293b })
        .stroke({ color: ink, width: 2.4 });
      body.roundRect(-7 * s, -23 * s, 14 * s, 4.2 * s, 2 * s).fill({ color: 0x00f5ff });
      body.circle(0, -1 * s, 5.2 * s).fill({ color: 0x00f5ff });
      body.circle(0, -1 * s, 2.5 * s).fill({ color: 0xffffff });

      flash.roundRect(-14 * s, -28 * s, 28 * s, 39 * s, 6 * s).fill({ color: 0xffffff });
      break;
    }

    case 'laser_sentry': {
      // Hovering armored cyber drone with metallic fins & blazing ruby optic lens
      body.poly([-15 * s, -12 * s, -25 * s, -19 * s, -21 * s, -2 * s])
        .fill({ color: 0x334155 })
        .stroke({ color: ink, width: 2.2 });
      body.poly([15 * s, -12 * s, 25 * s, -19 * s, 21 * s, -2 * s])
        .fill({ color: 0x334155 })
        .stroke({ color: ink, width: 2.2 });
      body.circle(0, -11 * s, 14 * s)
        .fill({ color: 0x0f172a })
        .stroke({ color: ink, width: 2.6 });
      body.circle(0, -11 * s, 12.2 * s).stroke({ color: 0x00f5ff, width: 1.8 });
      body.circle(0, -11 * s, 8.2 * s).stroke({ color: 0xc026d3, width: 1.5 });
      body.circle(3 * s, -11 * s, 5.4 * s).fill({ color: 0xf43f5e });
      body.circle(3 * s, -11 * s, 2.5 * s).fill({ color: 0xffffff });

      flash.circle(0, -11 * s, 14.5 * s).fill({ color: 0xffffff });
      break;
    }

    case 'elemental_wyrm': {
      // Crystalline sapphire-gold winged wyrm with bold outlines
      body.poly([-9 * s, -12 * s, -31 * s, -27 * s, -24 * s, -4 * s, -9 * s, 2 * s])
        .fill({ color: 0x0369a1, alpha: 0.94 })
        .stroke({ color: ink, width: 2.4 });
      body.poly([9 * s, -12 * s, 31 * s, -27 * s, 24 * s, -4 * s, 9 * s, 2 * s])
        .fill({ color: 0x0369a1, alpha: 0.94 })
        .stroke({ color: ink, width: 2.4 });
      body.moveTo(-4 * s, 11 * s).quadraticCurveTo(-18 * s, 3 * s, 0, -10 * s)
        .stroke({ color: 0x0284c7, width: 11 * s, cap: 'round' });
      body.circle(0, -3 * s, 4.6 * s).fill({ color: 0x7dd3fc });
      body.circle(0, -19 * s, 11.2 * s)
        .fill({ color: 0x0284c7 })
        .stroke({ color: ink, width: 2.4 });
      body.poly([-7 * s, -27 * s, -18 * s, -41 * s, -5 * s, -29 * s])
        .fill({ color: 0x7dd3fc })
        .stroke({ color: ink, width: 1.6 });
      body.poly([7 * s, -27 * s, 18 * s, -41 * s, 5 * s, -29 * s])
        .fill({ color: 0x7dd3fc })
        .stroke({ color: ink, width: 1.6 });
      body.ellipse(-4 * s, -19 * s, 2.6 * s, 1.9 * s).fill({ color: 0xfef08a });
      body.ellipse(5 * s, -19 * s, 2.6 * s, 1.9 * s).fill({ color: 0xfef08a });

      flash.circle(0, -19 * s, 12.5 * s).fill({ color: 0xffffff });
      flash.roundRect(-12 * s, -11 * s, 24 * s, 21 * s, 8 * s).fill({ color: 0xffffff });
      break;
    }

    case 'dragon_guard': {
      // Proposal 1 Draconian Plate Guard! Bold ink outlines, metallic steel-crimson pauldrons & fiery blade!
      // Armored dragon tail sweeping behind
      body.moveTo(-6 * s, 8 * s)
        .quadraticCurveTo(-20 * s, 13 * s, -23 * s, 2 * s)
        .stroke({ color: 0x475569, width: 4.5 * s, cap: 'round' });
      // Armored breastplate + forged steel skirt plates
      body.roundRect(-13.5 * s, -9.5 * s, 27 * s, 21 * s, 6 * s)
        .fill({ color: 0x334155 })
        .stroke({ color: ink, width: 2.6 });
      body.poly([-10 * s, -8 * s, 10 * s, -8 * s, 7 * s, 8 * s, -7 * s, 8 * s])
        .fill({ color: 0x991b1b })
        .stroke({ color: 0xf59e0b, width: 1.6 });
      // Metallic shoulder pauldrons with crisp specular highlight
      body.poly([-11 * s, -11 * s, -21 * s, -7 * s, -18 * s, 3 * s, -10 * s, 1 * s])
        .fill({ color: 0x475569 })
        .stroke({ color: ink, width: 2.2 });
      body.poly([11 * s, -11 * s, 21 * s, -7 * s, 18 * s, 3 * s, 10 * s, 1 * s])
        .fill({ color: 0x475569 })
        .stroke({ color: ink, width: 2.2 });
      body.moveTo(-18 * s, -6 * s).lineTo(-12 * s, -9 * s).stroke({ color: 0xcbd5e1, width: 1.8 });
      body.moveTo(18 * s, -6 * s).lineTo(12 * s, -9 * s).stroke({ color: 0xcbd5e1, width: 1.8 });
      // Horned draconic knight helm + glowing amber slit eyes
      body.poly([-11 * s, -14 * s, -12 * s, -24 * s, 0, -31 * s, 12 * s, -24 * s, 11 * s, -14 * s, 0, -10 * s])
        .fill({ color: 0x64748b })
        .stroke({ color: ink, width: 2.4 });
      body.poly([-7 * s, -23 * s, 7 * s, -23 * s, 5 * s, -14 * s, -5 * s, -14 * s])
        .fill({ color: 0x7f1d1d });
      body.poly([-8 * s, -27 * s, -20 * s, -39 * s, -12 * s, -23 * s])
        .fill({ color: 0xd97706 })
        .stroke({ color: ink, width: 1.8 });
      body.poly([8 * s, -27 * s, 20 * s, -39 * s, 12 * s, -23 * s])
        .fill({ color: 0xd97706 })
        .stroke({ color: ink, width: 1.8 });
      body.ellipse(-4 * s, -19 * s, 2.8 * s, 1.8 * s).fill({ color: 0xfef08a });
      body.ellipse(5 * s, -19 * s, 2.8 * s, 1.8 * s).fill({ color: 0xfef08a });
      // Molten-edged draconian greatsword / halberd
      body.moveTo(15 * s, 11 * s).lineTo(19 * s, -28 * s).stroke({ color: 0x1e293b, width: 3.4 * s });
      body.poly([19 * s, -33 * s, 29 * s, -21 * s, 20 * s, -13 * s])
        .fill({ color: 0xff6b2c })
        .stroke({ color: ink, width: 2.0 });
      body.moveTo(20 * s, -30 * s).lineTo(26.5 * s, -21 * s).stroke({ color: 0xfef08a, width: 1.8 });

      flash.circle(0, -19 * s, 13 * s).fill({ color: 0xffffff });
      flash.roundRect(-14 * s, -9.5 * s, 28 * s, 21 * s, 6 * s).fill({ color: 0xffffff });
      break;
    }

    case 'boss_goblin_king': {
      // Imposing Golden Goblin King Boss with bold ink outlines, jeweled crown & gilded war mace
      body.circle(-20 * s, 2 * s, 11.5 * s)
        .fill({ color: 0xb45309 })
        .stroke({ color: ink, width: 2.6 });
      body.circle(-21 * s, -7 * s, 4.6 * s).fill({ color: 0xfde047 }).stroke({ color: ink, width: 1.2 });
      body.circle(-16 * s, -5 * s, 3.6 * s).fill({ color: 0x34d399 });
      body.poly([-20 * s, -16 * s, 20 * s, -16 * s, 28 * s, 16 * s, -28 * s, 16 * s])
        .fill({ color: 0x991b1b })
        .stroke({ color: ink, width: 2.8 });
      body.poly([-18 * s, -14 * s, 18 * s, -14 * s, 25 * s, 13.5 * s, -25 * s, 13.5 * s])
        .stroke({ color: 0xfbbf24, width: 2.0 });
      body.roundRect(-16.5 * s, -12 * s, 33 * s, 25.5 * s, 9 * s)
        .fill({ color: 0x78350f })
        .stroke({ color: ink, width: 2.8 });
      body.circle(0, -2 * s, 5.8 * s).fill({ color: 0xfbbf24 }).stroke({ color: ink, width: 1.6 });
      body.poly([-14 * s, -22 * s, -31 * s, -29 * s, -13 * s, -14 * s])
        .fill({ color: 0x4d7c0f })
        .stroke({ color: ink, width: 2.2 });
      body.poly([14 * s, -22 * s, 31 * s, -29 * s, 13 * s, -14 * s])
        .fill({ color: 0x4d7c0f })
        .stroke({ color: ink, width: 2.2 });
      body.circle(0, -22 * s, 14.8 * s)
        .fill({ color: 0x65a30d })
        .stroke({ color: ink, width: 2.8 });
      body.ellipse(-5 * s, -22 * s, 3.4 * s, 2.3 * s).fill({ color: 0xfef08a });
      body.ellipse(6 * s, -22 * s, 3.4 * s, 2.3 * s).fill({ color: 0xfef08a });
      body.poly([-14 * s, -31 * s, -17 * s, -46 * s, -7 * s, -37 * s, 0, -50 * s, 7 * s, -37 * s, 17 * s, -46 * s, 14 * s, -31 * s])
        .fill({ color: 0xfbbf24 })
        .stroke({ color: ink, width: 2.4 });
      body.circle(0, -37 * s, 3.8 * s).fill({ color: 0x10b981 }).stroke({ color: 0xffffff, width: 1.2 });
      body.moveTo(16 * s, 2 * s).lineTo(29 * s, -23 * s).stroke({ color: 0x451a03, width: 4.8 * s });
      body.circle(30.5 * s, -25.5 * s, 10 * s)
        .fill({ color: 0xfbbf24 })
        .stroke({ color: ink, width: 2.4 });

      flash.circle(0, -21 * s, 16 * s).fill({ color: 0xffffff });
      flash.roundRect(-18 * s, -13 * s, 36 * s, 27 * s, 9 * s).fill({ color: 0xffffff });
      break;
    }

    case 'boss_death_lord': {
      // Towering Hooded Spectral Reaper Lord with obsidian-gold trim & blazing Soul Scythe
      body.poly([-24 * s, 16 * s, -17 * s, -16 * s, 0, -39 * s, 17 * s, -16 * s, 24 * s, 16 * s, 10 * s, 10 * s, 0, 18 * s, -10 * s, 10 * s])
        .fill({ color: 0x160a2e })
        .stroke({ color: ink, width: 3.0 });
      body.poly([-21 * s, 13 * s, -15 * s, -15 * s, 0, -36 * s, 15 * s, -15 * s, 21 * s, 13 * s])
        .stroke({ color: 0xa855f7, width: 2.2 });
      body.circle(0, -22 * s, 11.8 * s).fill({ color: 0x05020a });
      body.circle(0, -21 * s, 8.6 * s)
        .fill({ color: 0xe2e8f0, alpha: 0.94 })
        .stroke({ color: ink, width: 1.8 });
      body.poly([-8 * s, -28 * s, -20 * s, -43 * s, -11 * s, -25 * s])
        .fill({ color: 0xc084fc })
        .stroke({ color: ink, width: 2.0 });
      body.poly([8 * s, -28 * s, 20 * s, -43 * s, 11 * s, -25 * s])
        .fill({ color: 0xc084fc })
        .stroke({ color: ink, width: 2.0 });
      body.circle(-3.5 * s, -22 * s, 2.6 * s).fill({ color: 0xf43f5e });
      body.circle(4 * s, -22 * s, 2.6 * s).fill({ color: 0xf43f5e });
      body.moveTo(18 * s, 16 * s).lineTo(25 * s, -35 * s).stroke({ color: 0x1e293b, width: 4.8 * s, cap: 'round' });
      body.poly([25 * s, -35 * s, 5 * s, -45 * s, -13 * s, -34 * s, 6 * s, -33 * s, 21 * s, -25 * s])
        .fill({ color: 0xa855f7, alpha: 0.95 })
        .stroke({ color: ink, width: 2.2 });
      body.moveTo(22 * s, -34 * s).quadraticCurveTo(4 * s, -41 * s, -11 * s, -34 * s)
        .stroke({ color: 0xfff1f2, width: 2.2 });

      flash.poly([-22 * s, 15 * s, -16 * s, -16 * s, 0, -37 * s, 16 * s, -16 * s, 22 * s, 15 * s]).fill({ color: 0xffffff });
      break;
    }

    case 'boss_storm_titan': {
      // Colossal Armored Storm Titan with metallic bevels & crackling golden thunder arcs
      body.roundRect(-20.5 * s, -15 * s, 41 * s, 30.5 * s, 8 * s)
        .fill({ color: 0x1e1b4b })
        .stroke({ color: ink, width: 3.0 });
      body.roundRect(-18 * s, -13 * s, 36 * s, 26 * s, 6 * s).stroke({ color: 0xfacc15, width: 2.2 });
      body.poly([-18 * s, -18 * s, -37 * s, -29 * s, -33 * s, -4 * s, -18 * s, -2 * s])
        .fill({ color: 0x312e81 })
        .stroke({ color: ink, width: 2.6 });
      body.poly([18 * s, -18 * s, 37 * s, -29 * s, 33 * s, -4 * s, 18 * s, -2 * s])
        .fill({ color: 0x312e81 })
        .stroke({ color: ink, width: 2.6 });
      body.moveTo(-32 * s, -23 * s).lineTo(-22 * s, -13 * s).lineTo(-27 * s, -9 * s).lineTo(-20 * s, -4 * s)
        .stroke({ color: 0xfef08a, width: 2.8 });
      body.moveTo(32 * s, -23 * s).lineTo(22 * s, -13 * s).lineTo(27 * s, -9 * s).lineTo(20 * s, -4 * s)
        .stroke({ color: 0xfef08a, width: 2.8 });
      body.circle(0, -2 * s, 7.8 * s).fill({ color: 0x818cf8 }).stroke({ color: 0xfef08a, width: 2.4 });
      body.circle(0, -2 * s, 3.8 * s).fill({ color: 0xffffff });
      body.circle(0, -26 * s, 13.8 * s)
        .fill({ color: 0x312e81 })
        .stroke({ color: ink, width: 2.6 });
      body.poly([-11 * s, -32 * s, -26 * s, -47 * s, -16 * s, -28 * s])
        .fill({ color: 0xfacc15 })
        .stroke({ color: ink, width: 2.0 });
      body.poly([11 * s, -32 * s, 26 * s, -47 * s, 16 * s, -28 * s])
        .fill({ color: 0xfacc15 })
        .stroke({ color: ink, width: 2.0 });
      body.roundRect(-8 * s, -28 * s, 16 * s, 4.6 * s, 2 * s).fill({ color: 0xfef08a });

      flash.roundRect(-22 * s, -38 * s, 44 * s, 53 * s, 8 * s).fill({ color: 0xffffff });
      break;
    }

    case 'boss_sword_guardian': {
      // Ethereal Jade-Gold Celestial Sword Guardian with Bagua halo & orbiting immortal blades
      body.circle(0, -18 * s, 25.5 * s).stroke({ color: 0x2dd4bf, width: 3.0, alpha: 0.82 });
      body.circle(0, -18 * s, 19.5 * s).stroke({ color: 0xfde047, width: 2.0, alpha: 0.78 });
      for (const [sx, sy] of [[-26, -34], [26, -34], [-28, 2], [28, 2]]) {
        body.poly([sx * s, (sy - 13) * s, (sx + 3.8) * s, sy * s, sx * s, (sy + 10) * s, (sx - 3.8) * s, sy * s])
          .fill({ color: 0x2dd4bf, alpha: 0.95 })
          .stroke({ color: 0xffffff, width: 1.5 });
      }
      body.poly([-15.5 * s, -14 * s, 15.5 * s, -14 * s, 21.5 * s, 16.5 * s, -21.5 * s, 16.5 * s])
        .fill({ color: 0x0f766e })
        .stroke({ color: ink, width: 2.6 });
      body.poly([-13 * s, -12 * s, 13 * s, -12 * s, 18.5 * s, 14 * s, -18.5 * s, 14 * s])
        .stroke({ color: 0xfde047, width: 1.8 });
      body.moveTo(-10 * s, -14 * s).lineTo(9 * s, 12 * s).stroke({ color: 0xfde047, width: 2.6 });
      body.circle(0, -24 * s, 11.8 * s)
        .fill({ color: 0xccfbf1 })
        .stroke({ color: ink, width: 2.2 });
      body.poly([0, -46 * s, 6 * s, -33 * s, 0, -30 * s, -6 * s, -33 * s])
        .fill({ color: 0x2dd4bf })
        .stroke({ color: 0xfde047, width: 1.8 });
      body.moveTo(-18 * s, -33 * s).lineTo(18 * s, -33 * s).stroke({ color: 0xfde047, width: 2.6 });
      body.ellipse(-4 * s, -24 * s, 2.7 * s, 1.9 * s).fill({ color: 0xfde047 });
      body.ellipse(4.5 * s, -24 * s, 2.7 * s, 1.9 * s).fill({ color: 0xfde047 });

      flash.circle(0, -22 * s, 14 * s).fill({ color: 0xffffff });
      flash.poly([-18 * s, -14 * s, 18 * s, -14 * s, 22 * s, 16 * s, -22 * s, 16 * s]).fill({ color: 0xffffff });
      break;
    }

    case 'boss_astral_mech': {
      // Towering Cyber Guardian Mech with bold titanium ink outlines & cyan/magenta plasma wings
      body.poly([-17 * s, -14 * s, -45 * s, -31 * s, -37 * s, -8 * s, -18 * s, -2 * s])
        .fill({ color: 0x00f5ff, alpha: 0.78 })
        .stroke({ color: 0xffffff, width: 2.2 });
      body.poly([17 * s, -14 * s, 45 * s, -31 * s, 37 * s, -8 * s, 18 * s, -2 * s])
        .fill({ color: 0xc026d3, alpha: 0.78 })
        .stroke({ color: 0xffffff, width: 2.2 });
      body.poly([-20.5 * s, -16 * s, 20.5 * s, -16 * s, 16.5 * s, 16.5 * s, -16.5 * s, 16.5 * s])
        .fill({ color: 0x0f172a })
        .stroke({ color: ink, width: 3.0 });
      body.poly([-18 * s, -14 * s, 18 * s, -14 * s, 14.5 * s, 14 * s, -14.5 * s, 14 * s])
        .stroke({ color: 0x00f5ff, width: 2.0 });
      body.roundRect(-29.5 * s, -12 * s, 11.5 * s, 22.5 * s, 4 * s)
        .fill({ color: 0x1e293b })
        .stroke({ color: ink, width: 2.4 });
      body.roundRect(18 * s, -12 * s, 11.5 * s, 22.5 * s, 4 * s)
        .fill({ color: 0x1e293b })
        .stroke({ color: ink, width: 2.4 });
      body.circle(0, -2 * s, 8.8 * s).fill({ color: 0x00f5ff, alpha: 0.94 });
      body.circle(0, -2 * s, 4.6 * s).fill({ color: 0xffffff });
      body.roundRect(-13.5 * s, -35.5 * s, 27 * s, 18.5 * s, 8 * s)
        .fill({ color: 0x1e293b })
        .stroke({ color: ink, width: 2.6 });
      body.roundRect(-10 * s, -28 * s, 20 * s, 5.6 * s, 2.5 * s).fill({ color: 0x00f5ff });
      body.roundRect(-7 * s, -26.5 * s, 14 * s, 2.2 * s, 1 * s).fill({ color: 0xffffff });

      flash.roundRect(-21 * s, -35 * s, 42 * s, 51 * s, 8 * s).fill({ color: 0xffffff });
      break;
    }

    case 'boss_crimson_dragon': {
      // FLAGSHIP PROPOSAL 1 BOSS: 灭世红莲古龙 (Red Lotus Ancient Dragon)!
      // Huge articulated ribbed crimson wings with bold ink outlines, wing claws & magma membrane veins
      if (wingLeft && wingRight) {
        const drawBossWing = (g: Graphics, dir: -1 | 1) => {
          // Outer scalloped crimson leather wing membrane with heavy dark-ink silhouette
          g.poly([
            0, -5 * s,
            dir * 20 * s, -31 * s,
            dir * 58 * s, -36 * s,
            dir * 49 * s, -10 * s,
            dir * 60 * s, 8 * s,
            dir * 38 * s, 11 * s,
            dir * 30 * s, 27 * s,
            dir * 16 * s, 15 * s,
            dir * 6 * s, 21 * s,
            0, 10 * s,
          ])
            .fill({ color: 0x7f1d1d, alpha: 0.98 })
            .stroke({ color: ink, width: 3.2 });

          // Glowing fiery red-orange translucent inner wing webbing
          g.poly([
            dir * 6 * s, -2 * s,
            dir * 22 * s, -23 * s,
            dir * 49 * s, -27 * s,
            dir * 41 * s, -7 * s,
            dir * 48 * s, 5 * s,
            dir * 30 * s, 8 * s,
            dir * 24 * s, 19 * s,
            dir * 12 * s, 9 * s,
          ]).fill({ color: 0xdc2626, alpha: 0.72 });

          // Molten orange-gold heat veins near inner wing root
          g.poly([
            dir * 8 * s, -1 * s,
            dir * 22 * s, -16 * s,
            dir * 36 * s, -16 * s,
            dir * 28 * s, 4 * s,
            dir * 14 * s, 7 * s,
          ]).fill({ color: 0xff5a1f, alpha: 0.45 });

          // 4 radiating armored dragon wing finger ribs
          g.moveTo(dir * 20 * s, -31 * s).lineTo(dir * 56 * s, -35 * s).stroke({ color: 0x450a0a, width: 3.4 * s, cap: 'round' });
          g.moveTo(dir * 20 * s, -31 * s).lineTo(dir * 56 * s, 7 * s).stroke({ color: 0x450a0a, width: 2.5 * s, cap: 'round' });
          g.moveTo(dir * 20 * s, -31 * s).lineTo(dir * 30 * s, 24 * s).stroke({ color: 0x450a0a, width: 2.2 * s, cap: 'round' });
          g.moveTo(dir * 20 * s, -31 * s).lineTo(dir * 16 * s, 14 * s).stroke({ color: 0x450a0a, width: 2.0 * s, cap: 'round' });

          // Armored leading wing bone + metallic gold highlight + sharp thumb claw!
          g.moveTo(0, -5 * s)
            .lineTo(dir * 20 * s, -31 * s)
            .lineTo(dir * 58 * s, -36 * s)
            .stroke({ color: 0xf59e0b, width: 3.2, cap: 'round', join: 'round' });
          g.moveTo(dir * 2 * s, -6 * s)
            .lineTo(dir * 20 * s, -31 * s)
            .lineTo(dir * 54 * s, -35 * s)
            .stroke({ color: 0xfef08a, width: 1.4, cap: 'round' });
          // Wing-joint thumb claw
          g.poly([
            dir * 18 * s, -30 * s,
            dir * 24 * s, -42 * s,
            dir * 26 * s, -31 * s,
          ])
            .fill({ color: 0xfde047 })
            .stroke({ color: ink, width: 1.8 });
        };
        drawBossWing(wingLeft, -1);
        drawBossWing(wingRight, 1);
      }

      // Muscular spined dragon tail curling behind with forged-gold blade tip
      body.moveTo(-10 * s, 10 * s)
        .quadraticCurveTo(-32 * s, 20 * s, -40 * s, 3 * s)
        .stroke({ color: ink, width: 9.5 * s, cap: 'round' });
      body.moveTo(-10 * s, 10 * s)
        .quadraticCurveTo(-32 * s, 20 * s, -40 * s, 3 * s)
        .stroke({ color: 0x991b1b, width: 6.5 * s, cap: 'round' });
      // Dorsal tail spikes + spearhead
      body.poly([-24 * s, 13 * s, -27 * s, 6 * s, -21 * s, 11 * s]).fill({ color: 0xf59e0b });
      body.poly([-34 * s, 9 * s, -38 * s, 2 * s, -31 * s, 6 * s]).fill({ color: 0xf59e0b });
      body.poly([-39 * s, 4 * s, -48 * s, -4 * s, -35 * s, -3 * s])
        .fill({ color: 0xfbbf24 })
        .stroke({ color: ink, width: 1.8 });

      // Massive armored crimson dragon torso + spiky shoulder plates
      body.roundRect(-21 * s, -16 * s, 42 * s, 32 * s, 11 * s)
        .fill({ color: 0x991b1b })
        .stroke({ color: ink, width: 3.4 });
      // Crimson-gold shoulder scales
      body.poly([-18 * s, -14 * s, -27 * s, -21 * s, -24 * s, -5 * s, -16 * s, -4 * s])
        .fill({ color: 0x7f1d1d })
        .stroke({ color: ink, width: 2.4 });
      body.poly([18 * s, -14 * s, 27 * s, -21 * s, 24 * s, -5 * s, 16 * s, -4 * s])
        .fill({ color: 0x7f1d1d })
        .stroke({ color: ink, width: 2.4 });
      // Segmented golden-bronze armored dragon belly plates
      body.poly([-12 * s, -11 * s, 12 * s, -11 * s, 9 * s, 13 * s, -9 * s, 13 * s])
        .fill({ color: 0xb45309 })
        .stroke({ color: ink, width: 2.0 });
      for (let py = -6; py <= 8; py += 5) {
        body.moveTo(-9.5 * s, py * s).lineTo(9.5 * s, py * s).stroke({ color: 0x451a03, width: 1.6 });
        body.moveTo(-8 * s, (py - 1.3) * s).lineTo(8 * s, (py - 1.3) * s).stroke({ color: 0xfbbf24, width: 1.1, alpha: 0.7 });
      }
      // Blazing Red Lotus molten chest furnace core!
      body.poly([0, -10.5 * s, 8 * s, 0, 0, 10.5 * s, -8 * s, 0])
        .fill({ color: 0xff4d1a })
        .stroke({ color: 0xfde047, width: 1.8 });
      body.circle(0, 0, 4.4 * s).fill({ color: 0xfef08a });
      body.circle(0, 0, 2.2 * s).fill({ color: 0xffffff });

      // Ferocious chiseled horned Ancient Crimson Dragon head!
      body.poly([
        -16.5 * s, -24 * s,
        -12 * s, -37 * s,
        0, -40.5 * s,
        12 * s, -37 * s,
        16.5 * s, -24 * s,
        12 * s, -11 * s,
        0, -7.5 * s,
        -12 * s, -11 * s,
      ])
        .fill({ color: 0xb91c1c })
        .stroke({ color: ink, width: 3.2 });
      // Snout crest ridge & fiery jaw glow
      body.poly([-5 * s, -37 * s, 0, -43 * s, 5 * s, -37 * s, 3 * s, -26 * s, -3 * s, -26 * s])
        .fill({ color: 0xdc2626 })
        .stroke({ color: 0xf59e0b, width: 1.5 });
      // Secondary cheek spikes
      body.poly([-15 * s, -22 * s, -25 * s, -26 * s, -16 * s, -16 * s]).fill({ color: 0x7f1d1d }).stroke({ color: ink, width: 1.8 });
      body.poly([15 * s, -22 * s, 25 * s, -26 * s, 16 * s, -16 * s]).fill({ color: 0x7f1d1d }).stroke({ color: ink, width: 1.8 });
      // Twin massive sweeping curved obsidian-and-gold dragon horns!
      body.poly([-10 * s, -34 * s, -33 * s, -56 * s, -23 * s, -34 * s, -15 * s, -26 * s])
        .fill({ color: 0x29110d })
        .stroke({ color: ink, width: 2.6 });
      body.poly([10 * s, -34 * s, 33 * s, -56 * s, 23 * s, -34 * s, 15 * s, -26 * s])
        .fill({ color: 0x29110d })
        .stroke({ color: ink, width: 2.6 });
      body.moveTo(-12 * s, -34 * s).lineTo(-30 * s, -53 * s).stroke({ color: 0xfbbf24, width: 2.2, cap: 'round' });
      body.moveTo(12 * s, -34 * s).lineTo(30 * s, -53 * s).stroke({ color: 0xfbbf24, width: 2.2, cap: 'round' });
      // Blazing magma dragon maw + fierce amber slit eyes + crisp white fangs!
      body.ellipse(0, -13 * s, 7.2 * s, 3.2 * s).fill({ color: 0xff5a1f });
      body.ellipse(0, -13 * s, 4.2 * s, 1.8 * s).fill({ color: 0xfef08a });
      body.poly([-10.5 * s, -27 * s, -3 * s, -23.5 * s, -8.5 * s, -21 * s]).fill({ color: 0xfef08a }).stroke({ color: ink, width: 1.3 });
      body.poly([10.5 * s, -27 * s, 3 * s, -23.5 * s, 8.5 * s, -21 * s]).fill({ color: 0xfef08a }).stroke({ color: ink, width: 1.3 });
      body.poly([-6.5 * s, -15 * s, -4.5 * s, -9 * s, -2.5 * s, -15 * s]).fill({ color: 0xffffff });
      body.poly([6.5 * s, -15 * s, 4.5 * s, -9 * s, 2.5 * s, -15 * s]).fill({ color: 0xffffff });

      // Contoured dragon head + tapered chest/shoulder hit-flash silhouette (no boxy solid white block!)
      flash.poly([
        -15 * s, -24 * s,
        -11 * s, -36 * s,
        0, -39.5 * s,
        11 * s, -36 * s,
        15 * s, -24 * s,
        11 * s, -12 * s,
        0, -9 * s,
        -11 * s, -12 * s,
      ]).fill({ color: 0xfff3d6 });
      flash.poly([
        -18 * s, -13 * s,
        -25 * s, -18 * s,
        -21 * s, -4 * s,
        -16 * s, 9 * s,
        0, 14 * s,
        16 * s, 9 * s,
        21 * s, -4 * s,
        25 * s, -18 * s,
        18 * s, -13 * s,
      ]).fill({ color: 0xffe4b5, alpha: 0.82 });
      break;
    }

    case 'training_dummy': {
      // Forged-Gold Dragon-Crested Town Training Dummy with crisp dark-ink outline
      body.ellipse(0, 12 * s, 14.5 * s, 6.2 * s)
        .fill({ color: 0x475569 })
        .stroke({ color: ink, width: 2.2 });
      body.moveTo(0, 11 * s).lineTo(0, -26 * s).stroke({ color: 0x5c2b1c, width: 5.8 * s, cap: 'round' });
      body.moveTo(-19 * s, -12 * s).lineTo(19 * s, -12 * s).stroke({ color: 0x5c2b1c, width: 4.8 * s, cap: 'round' });
      body.roundRect(-12.5 * s, -19.5 * s, 25 * s, 23.5 * s, 6 * s)
        .fill({ color: 0x991b1b })
        .stroke({ color: ink, width: 2.4 });
      body.roundRect(-10.5 * s, -17.5 * s, 21 * s, 19.5 * s, 4 * s)
        .stroke({ color: 0xfbbf24, width: 1.6 });
      body.circle(0, -7 * s, 6.6 * s).fill({ color: 0xfef3c7 }).stroke({ color: 0xf59e0b, width: 1.8 });
      body.circle(0, -7 * s, 3.0 * s).fill({ color: 0xef4444 });
      body.circle(0, -28 * s, 10.2 * s)
        .fill({ color: 0xfde68a })
        .stroke({ color: ink, width: 2.0 });
      body.arc(0, -29 * s, 10.8 * s, Math.PI, 0)
        .fill({ color: 0xb45309 })
        .stroke({ color: ink, width: 2.0 });
      body.poly([-7 * s, -35 * s, -15 * s, -45 * s, -10 * s, -34 * s])
        .fill({ color: 0xfde047 })
        .stroke({ color: ink, width: 1.4 });
      body.poly([7 * s, -35 * s, 15 * s, -45 * s, 10 * s, -34 * s])
        .fill({ color: 0xfde047 })
        .stroke({ color: ink, width: 1.4 });

      flash.roundRect(-13 * s, -38 * s, 26 * s, 46 * s, 7 * s).fill({ color: 0xffffff });
      break;
    }
  }
}

/* ============================================================================
 * World-Space Mini Loot Icon Builder (Dark-Ink Outlined + Forged Metallic Shine)
 * ============================================================================ */

function drawLootIcon(g: Graphics, drop: LootDropEntity): void {
  g.clear();
  const cfg = RARITY_CONFIG[drop.rarity];
  const col = drop.item?.visual.glowColor ?? cfg.colorInt;
  const pri = drop.item?.visual.primaryColor ?? cfg.colorInt;
  const ink = 0x09070c;

  switch (drop.kind) {
    case 'gold': {
      // Gleaming beveled coin stack
      g.ellipse(0, 3.5, 7.5, 3.8).fill({ color: 0xb45309 }).stroke({ color: ink, width: 1.6 });
      g.ellipse(0, 0.5, 7.5, 3.8).fill({ color: 0xf59e0b }).stroke({ color: ink, width: 1.4 });
      g.ellipse(0, -2.8, 7, 3.4).fill({ color: 0xfde047 }).stroke({ color: 0xfffbeb, width: 1.0 });
      return;
    }
    case 'health_orb': {
      // Glossy ruby healing orb
      g.circle(0, 0, 8.8).fill({ color: 0xe11d48 }).stroke({ color: ink, width: 2.0 });
      g.circle(0, 0, 7.4).stroke({ color: 0xfda4af, width: 1.2 });
      g.circle(-2.6, -2.6, 3.0).fill({ color: 0xffffff, alpha: 0.88 });
      return;
    }
    case 'darkgold_shard': {
      // Radiant darkgold shard crystal
      g.poly([0, -13, 8.5, -2, 4.5, 11, -4.5, 11, -8.5, -2])
        .fill({ color: 0xf59e0b })
        .stroke({ color: ink, width: 2.2 });
      g.poly([0, -9, 4.5, -1, 0, 7, -4.5, -1]).fill({ color: 0xfef08a });
      g.poly([0, -6, 2, -1, 0, 3, -2, -1]).fill({ color: 0xffffff });
      return;
    }
    case 'chapter_sigil': {
      g.circle(0, 0, 10).fill({ color: 0x1e1b4b }).stroke({ color: ink, width: 2.2 });
      g.circle(0, 0, 8.4).stroke({ color: col, width: 2.0 });
      g.poly([0, -6, 5, 0, 0, 6, -5, 0]).fill({ color: 0xfde047 });
      return;
    }
    case 'dragon_chest': {
      // Glittering Golden Dragon Treasure Chest with horned corner clasps & ruby core!
      g.roundRect(-14.5, -10.5, 29, 21, 4).fill({ color: 0x78350f }).stroke({ color: ink, width: 2.6 });
      g.roundRect(-13, -9.5, 26, 8, 3).fill({ color: 0xb45309 }).stroke({ color: 0xfde047, width: 1.6 });
      g.roundRect(-13.5, -3, 27, 4.6, 1.5).fill({ color: 0xfbbf24 });
      g.poly([-12, -9, -18, -16, -9, -11]).fill({ color: 0xfde047 }).stroke({ color: ink, width: 1.2 });
      g.poly([12, -9, 18, -16, 9, -11]).fill({ color: 0xfde047 }).stroke({ color: ink, width: 1.2 });
      g.poly([0, -5, 4.6, 0, 0, 5, -4.6, 0]).fill({ color: 0xf43f5e }).stroke({ color: 0xffffff, width: 1.4 });
      return;
    }
    case 'item': {
      const slot: EquipSlot = drop.item?.slot ?? 'weapon';
      const isDarkGold = drop.rarity === 'darkgold';
      // Crisp forged-iron medallion plate behind item silhouette so it pops cleanly on stone floor
      g.circle(0, 0, 12.2)
        .fill({ color: 0x090a10, alpha: 0.84 })
        .stroke({ color: isDarkGold ? 0x7c2d12 : ink, width: 2.6 });
      g.circle(0, 0, 10.6).stroke({ color: cfg.colorInt, width: isDarkGold ? 2.2 : 1.7 });

      switch (slot) {
        case 'weapon': {
          // Gleaming diagonal blade / dragon greatsword
          g.moveTo(-7.5, 7.5).lineTo(7.5, -7.5).stroke({ color: col, width: 5.0, cap: 'round' });
          g.moveTo(-5.5, 5.5).lineTo(6.8, -6.8).stroke({ color: 0xfffbeb, width: 2.0, cap: 'round' });
          g.moveTo(-7.5, 2.2).lineTo(-2.2, 7.5).stroke({ color: 0xfbbf24, width: 2.6, cap: 'round' });
          break;
        }
        case 'offhand': {
          g.poly([0, -8.5, 7.5, -4, 6.2, 4.5, 0, 8.5, -6.2, 4.5, -7.5, -4])
            .fill({ color: pri })
            .stroke({ color: col, width: 1.8 });
          g.circle(0, -1, 2.4).fill({ color: 0xfde047 });
          break;
        }
        case 'helmet': {
          g.arc(0, 1, 7.2, Math.PI, 0).fill({ color: pri }).stroke({ color: col, width: 1.8 });
          g.poly([-6, -3, -10.5, -9.5, -3, -5]).fill({ color: 0xfde047 });
          g.poly([6, -3, 10.5, -9.5, 3, -5]).fill({ color: 0xfde047 });
          break;
        }
        case 'armor': {
          g.poly([-8, -6.5, 8, -6.5, 6.2, 7.5, -6.2, 7.5]).fill({ color: pri }).stroke({ color: col, width: 1.8 });
          g.circle(0, -1, 2.8).fill({ color: col });
          break;
        }
        case 'boots': {
          g.roundRect(-6, -6, 6, 11, 2).fill({ color: pri }).stroke({ color: col, width: 1.6 });
          g.roundRect(-6, 1, 12, 5, 2).fill({ color: col });
          break;
        }
        case 'wings': {
          g.poly([0, 0, -9.5, -8.5, -8, 3.5, -2, 5.5]).fill({ color: col });
          g.poly([0, 0, 9.5, -8.5, 8, 3.5, 2, 5.5]).fill({ color: col });
          break;
        }
        case 'ring': {
          g.circle(0, 1, 6.2).stroke({ color: 0xfbbf24, width: 2.6 });
          g.circle(0, -5.2, 2.8).fill({ color: col });
          break;
        }
        case 'necklace': {
          g.arc(0, -3, 6.5, 0.2, Math.PI - 0.2).stroke({ color: 0xfde047, width: 1.8 });
          g.poly([0, 1, 4.2, 5.2, 0, 9.4, -4.2, 5.2]).fill({ color: col });
          break;
        }
      }
      return;
    }
  }
}

/* ============================================================================
 * Main 2.5D Stone Dungeon Map, Enemy & 7-Tier Loot Beam Renderer
 * ============================================================================ */

export class DungeonMapRenderer {
  readonly floorLayer = new Container();
  readonly entityLayer = new Container();
  readonly lootLayer = new Container();

  private readonly atlas: GlowTextureAtlas;

  // Sub-layers inside floorLayer (strict Z ordering)
  private readonly roomStaticGfx = new Graphics();
  private readonly roomDecorGfx = new Graphics();
  private readonly arenaRuneGlow: Sprite;
  private readonly arenaRuneRing: Sprite;
  private readonly treasureChestGfx = new Graphics();
  private readonly treasureGlow: Sprite;
  private readonly treasureStar: Sprite;
  private readonly torchLayer = new Container();
  private readonly doorLayer = new Container();
  private readonly townStationLayer = new Container();
  private readonly roomLabelLayer = new Container();
  private readonly telegraphLayer = new Container();

  private readonly torches: TorchNode[] = [];
  private readonly doors: DoorNode[] = [];
  private readonly townStations: TownStationNode[] = [];
  private highlightedTownStationId: TownStationId | null = null;
  private readonly enemiesById = new Map<string, EnemyVisualRig>();
  private readonly activeEnemyIdsScratch = new Set<string>();
  private readonly telegraphsById = new Map<string, TelegraphNode>();
  private readonly activeTelegraphIdsScratch = new Set<string>();
  private readonly lootById = new Map<string, LootVisualNode>();
  private readonly activeLootIdsScratch = new Set<string>();

  private currentRoom: DungeonRoom | null = null;
  private lastChestOpened = false;
  private activeLootBeamCount = 0;

  constructor(atlas: GlowTextureAtlas) {
    this.atlas = atlas;

    this.floorLayer.label = 'dungeon-floor';
    this.entityLayer.label = 'dungeon-entities';
    this.lootLayer.label = 'dungeon-loot';
    this.entityLayer.sortableChildren = true;
    this.lootLayer.sortableChildren = true;

    this.arenaRuneGlow = new Sprite(atlas.softGlow);
    this.arenaRuneGlow.anchor.set(0.5);
    this.arenaRuneGlow.blendMode = 'add';
    this.arenaRuneGlow.visible = false;

    this.arenaRuneRing = new Sprite(atlas.runeRing);
    this.arenaRuneRing.anchor.set(0.5);
    this.arenaRuneRing.blendMode = 'add';
    this.arenaRuneRing.visible = false;

    this.treasureGlow = new Sprite(atlas.softGlow);
    this.treasureGlow.anchor.set(0.5);
    this.treasureGlow.blendMode = 'add';
    this.treasureGlow.visible = false;

    this.treasureStar = new Sprite(atlas.star);
    this.treasureStar.anchor.set(0.5);
    this.treasureStar.blendMode = 'add';
    this.treasureStar.tint = 0xfde047;
    this.treasureStar.visible = false;

    this.floorLayer.addChild(
      this.roomStaticGfx,
      this.roomDecorGfx,
      this.arenaRuneGlow,
      this.arenaRuneRing,
      this.roomLabelLayer,
      this.treasureGlow,
      this.treasureChestGfx,
      this.treasureStar,
      this.townStationLayer,
      this.doorLayer,
      this.torchLayer,
      this.telegraphLayer,
    );
  }

  /** Highlights the closest interactive Safe Town Square station ring when the hero walks nearby */
  setHighlightedTownStation(id: TownStationId | null): void {
    this.highlightedTownStationId = id;
  }

  /** Explicitly updates the interactive Treasure Room chest opened state (pops lid open with gold flare) */
  setTreasureChestOpened(opened: boolean): void {
    if (!this.currentRoom || this.currentRoom.type !== 'treasure') return;
    if (opened !== this.lastChestOpened) {
      this.lastChestOpened = opened;
      this.redrawTreasureChest(this.currentRoom.width * 0.5, this.currentRoom.height * 0.52, opened);
    }
  }

  /** Builds the complete 2.5D themed room floor (5 Chapters, Endless Abyss, or Safe Town Square) */
  loadRoom(
    room: DungeonRoom,
    chapterId: DungeonChapterId,
    townStationOverrides?: readonly TownStationPoint[],
    endlessFloorNumber?: number,
  ): void {
    this.currentRoom = room;
    this.lastChestOpened = Boolean(room.chestOpened);

    const isTown = room.type === 'town';
    const isEndless = room.type === 'endless_arena';
    const chapter = CHAPTER_CONFIG[chapterId];
    const w = room.width;
    const h = room.height;
    const floorBase = isTown ? 0x26201b : isEndless ? 0x131026 : chapter.floorColor;
    const wallBase = isTown ? 0x45382c : isEndless ? 0x261d4a : chapter.wallColor;
    const accent = isTown ? 0xfbbf24 : isEndless ? 0xc084fc : chapter.ambientGlowColor;

    // Reset dynamic children & clear any leftover floor telegraphs from previous room
    this.clearTorchesAndDoors();
    this.clearTelegraphs();
    this.roomStaticGfx.clear();
    this.roomDecorGfx.clear();
    this.treasureChestGfx.clear();
    this.arenaRuneGlow.visible = false;
    this.arenaRuneRing.visible = false;
    this.treasureGlow.visible = false;
    this.treasureStar.visible = false;
    this.roomLabelLayer.visible = true;

    const g = this.roomStaticGfx;

    // 1. Dark outer void stone apron so heavy screen shake never shows harsh canvas edges
    g.rect(-180, -180, w + 360, h + 360).fill({ color: darkenHex(floorBase, 0.3) });

    // 2. Deep recessed mortar bed + Beveled 2.5D stone-brick floor slabs
    g.rect(0, 0, w, h).fill({ color: darkenHex(floorBase, 0.46) });
    const cols = Math.ceil(w / TILE_SIZE);
    const rows = Math.ceil(h / TILE_SIZE);
    const topBevelCol = lightenHex(floorBase, 0.16);
    const bottomShadowCol = darkenHex(floorBase, 0.56);

    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        const px = tx * TILE_SIZE;
        const py = ty * TILE_SIZE;
        const tw = Math.min(TILE_SIZE - 3, w - px - 3);
        const th = Math.min(TILE_SIZE - 3, h - py - 3);
        if (tw <= 4 || th <= 4) continue;

        const rnd = hash2D(tx + room.index * 31, ty + chapter.index * 17);
        const rnd2 = hash2D(tx * 13 + 7, ty * 29 + room.index * 5);
        const shade = 0.85 + rnd * 0.28;
        const tileCol =
          shade >= 1 ? lightenHex(floorBase, (shade - 1) * 0.42) : darkenHex(floorBase, shade);

        // Chiseled flagstone body
        g.roundRect(px + 1.5, py + 1.5, tw, th, 4).fill({ color: tileCol });

        // Top & left chiseled stone bevel highlight (2.5D top-left rim light)
        g.moveTo(px + 4, py + 2.8)
          .lineTo(px + tw - 2, py + 2.8)
          .stroke({ color: topBevelCol, width: 1.4, alpha: 0.48 });
        g.moveTo(px + 2.8, py + 4)
          .lineTo(px + 2.8, py + th - 2)
          .stroke({ color: topBevelCol, width: 1.1, alpha: 0.3 });

        // Bottom & right mortar bevel shadow for stone depth
        g.moveTo(px + 4, py + th + 0.5)
          .lineTo(px + tw + 0.5, py + th + 0.5)
          .stroke({ color: bottomShadowCol, width: 1.6, alpha: 0.72 });
        g.moveTo(px + tw + 0.5, py + 4)
          .lineTo(px + tw + 0.5, py + th + 0.5)
          .stroke({ color: bottomShadowCol, width: 1.4, alpha: 0.6 });

        // Subtle inner stone masonry variation / surface chip
        if (rnd2 > 0.68) {
          g.roundRect(px + 10 + rnd * 12, py + 12 + rnd2 * 10, 14, 9, 2).fill({
            color: darkenHex(tileCol, 0.86),
            alpha: 0.45,
          });
        }

        // Chapter-specific carved floor motifs (baked once on loadRoom, zero per-frame cost!)
        if (!isTown && !isEndless) {
          if (chapterId === 'ch1_goblin_mine' && rnd > 0.82) {
            // Faceted gold ore seams glinting inside mine stones
            g.poly([px + 24, py + 22, px + 36, py + 25, px + 30, py + 36, px + 20, py + 30])
              .fill({ color: 0xf59e0b, alpha: 0.48 })
              .stroke({ color: 0xfef08a, width: 1.0, alpha: 0.65 });
          } else if (chapterId === 'ch2_undead_crypt' && rnd > 0.76) {
            // Deep weathered crypt fractures + subtle eerie cyan mortar mist
            g.moveTo(px + 10, py + 16)
              .lineTo(px + 29, py + 32)
              .lineTo(px + 49, py + 22)
              .stroke({ color: 0x060912, width: 2.0, alpha: 0.85 });
            if (rnd > 0.9) {
              g.moveTo(px + 12, py + 17)
                .lineTo(px + 29, py + 32)
                .stroke({ color: 0x38bdf8, width: 1.1, alpha: 0.34 });
            }
          } else if (chapterId === 'ch3_thunder_volcano' && rnd > 0.8) {
            // Glowing magma fissures splitting dark volcanic basalt!
            g.moveTo(px + 8, py + 18)
              .lineTo(px + 28, py + 31)
              .lineTo(px + 52, py + 21)
              .stroke({ color: 0xdc2626, width: 5.0, alpha: 0.34 });
            g.moveTo(px + 10, py + 18)
              .lineTo(px + 28, py + 31)
              .lineTo(px + 50, py + 22)
              .stroke({ color: 0xff5a1f, width: 2.8, alpha: 0.72 });
            g.moveTo(px + 15, py + 20)
              .lineTo(px + 28, py + 31)
              .lineTo(px + 44, py + 24)
              .stroke({ color: 0xfde047, width: 1.2, alpha: 0.88 });
          } else if (chapterId === 'ch4_astral_ruins' && (rnd < 0.18 || (tx + ty) % 5 === 0)) {
            // Luminous cyan & magenta sci-fi circuit pathways inlaid into dark titanium flagstones!
            const circuitCol = (tx + ty) % 2 === 0 ? 0x00f5ff : 0xc026d3;
            g.moveTo(px + 6, py + 32)
              .lineTo(px + 26, py + 32)
              .lineTo(px + 36, py + 20)
              .lineTo(px + 58, py + 20)
              .stroke({ color: circuitCol, width: 2.0, alpha: 0.5 });
            g.circle(px + 36, py + 20, 3.6).fill({ color: circuitCol, alpha: 0.75 });
            g.circle(px + 36, py + 20, 1.5).fill({ color: 0xffffff, alpha: 0.8 });
          } else if (chapterId === 'ch5_dragon_sanctum') {
            // PROPOSAL 1 ANCIENT DRAGON SANCTUM: calm dark obsidian stonework with sparse organic molten seam fissures!
            const edgeDistX = Math.min(tx, cols - 1 - tx);
            const edgeDistY = Math.min(ty, rows - 1 - ty);
            const nearPerimeter = edgeDistX <= 3 || edgeDistY <= 2;
            const crackThreshold = nearPerimeter ? 0.87 : 0.945;

            if (rnd > crackThreshold) {
              // Vary organically across 4 distinct stone-seam fissure styles with deeper crimson-amber contrast
              const style = Math.floor(rnd2 * 4);
              const off = 10 + (rnd2 * 37 % 30);
              if (style === 0) {
                // Horizontal mortar seam bleed along bottom edge of slab
                const yEdge = py + th;
                const xStart = px + 6 + rnd2 * 10;
                const xEnd = px + tw - 4 - rnd2 * 8;
                const xMid = (xStart + xEnd) * 0.5;
                g.moveTo(xStart, yEdge).lineTo(xMid, yEdge - 3).lineTo(xEnd, yEdge + 1)
                  .stroke({ color: 0x7f1d1d, width: 5.5, alpha: 0.34, cap: 'round' });
                g.moveTo(xStart + 3, yEdge).lineTo(xMid, yEdge - 3).lineTo(xEnd - 3, yEdge + 1)
                  .stroke({ color: 0xea580c, width: 2.2, alpha: 0.68, cap: 'round' });
                g.moveTo(xMid - 7, yEdge - 1.5).lineTo(xMid + 6, yEdge - 1.5)
                  .stroke({ color: 0xfde047, width: 1.0, alpha: 0.72, cap: 'round' });
              } else if (style === 1) {
                // Vertical mortar seam fissure along right edge of slab
                const xEdge = px + tw;
                const yStart = py + 8;
                const yEnd = py + th - 6;
                const yMid = (yStart + yEnd) * 0.5;
                g.moveTo(xEdge, yStart).lineTo(xEdge - 3, yMid).lineTo(xEdge + 1, yEnd)
                  .stroke({ color: 0x7f1d1d, width: 5.0, alpha: 0.32, cap: 'round' });
                g.moveTo(xEdge, yStart + 3).lineTo(xEdge - 3, yMid).lineTo(xEdge + 1, yEnd - 3)
                  .stroke({ color: 0xea580c, width: 2.0, alpha: 0.64, cap: 'round' });
              } else if (style === 2) {
                // Subtle diagonal corner fracture tapering into dark basalt
                g.moveTo(px + 3, py + off).lineTo(px + 22, py + off + 8).lineTo(px + 36, py + off + 3)
                  .stroke({ color: 0x7f1d1d, width: 4.8, alpha: 0.3, cap: 'round' });
                g.moveTo(px + 5, py + off).lineTo(px + 22, py + off + 8).lineTo(px + 32, py + off + 5)
                  .stroke({ color: 0xd9480f, width: 2.0, alpha: 0.62, cap: 'round' });
                g.circle(px + 22, py + off + 8, 1.5).fill({ color: 0xfbbf24, alpha: 0.72 });
              } else {
                // Opposite-slant hairline lava crack with faint ember pinch
                g.moveTo(px + tw - 4, py + off).lineTo(px + tw - 24, py + off - 9).lineTo(px + tw - 38, py + off - 4)
                  .stroke({ color: 0x7f1d1d, width: 4.6, alpha: 0.28, cap: 'round' });
                g.moveTo(px + tw - 6, py + off).lineTo(px + tw - 24, py + off - 9)
                  .stroke({ color: 0xea580c, width: 1.9, alpha: 0.6, cap: 'round' });
              }
            } else if (rnd < 0.09 || (tx % 5 === 0 && ty % 5 === 0)) {
              // Discreet antique-gold carved stone inlay accent
              g.roundRect(px + 12, py + 12, 38, 38, 5).stroke({ color: 0xb45309, width: 1.2, alpha: 0.22 });
            }
          } else if (rnd > 0.84) {
            g.moveTo(px + 14, py + 16)
              .lineTo(px + 28, py + 28)
              .lineTo(px + 38, py + 24)
              .stroke({ color: darkenHex(floorBase, 0.4), width: 1.6, alpha: 0.75 });
          }
        } else if (isTown && (tx + ty) % 4 === 0) {
          // Subtle forged-gold corner inlay dots on town plaza stones
          g.circle(px + 31, py + 31, 2.2).fill({ color: 0xf59e0b, alpha: 0.22 });
        } else if (isEndless && (tx + ty) % 4 === 0) {
          g.roundRect(px + 16, py + 16, 30, 30, 6).stroke({ color: 0x818cf8, width: 1.2, alpha: 0.25 });
        }
      }
    }

    // 3. Soft wall-cast floor shadow + warm Dragon Sanctum perimeter lava-glow rim
    g.rect(WALL_SIDE_THICK, WALL_TOP_THICK, w - WALL_SIDE_THICK * 2, 26).fill({ color: 0x04060b, alpha: 0.44 });
    g.rect(WALL_SIDE_THICK, WALL_TOP_THICK, 18, h - WALL_TOP_THICK - WALL_BOTTOM_THICK).fill({ color: 0x04060b, alpha: 0.28 });
    g.rect(w - WALL_SIDE_THICK - 18, WALL_TOP_THICK, 18, h - WALL_TOP_THICK - WALL_BOTTOM_THICK).fill({ color: 0x04060b, alpha: 0.28 });

    // 4. 2.5D Stepped Heavy Stone Masonry Walls (staggered bricks, beveled cornice & mortar)
    const wallTopCap = darkenHex(wallBase, 0.5);
    const wallBrickDark = darkenHex(wallBase, 0.78);
    const wallLip = lightenHex(wallBase, 0.22);
    const mortarCol = darkenHex(wallBase, 0.36);

    // North wall (tallest 2.5D front masonry face!)
    g.rect(0, 0, w, 17).fill({ color: wallTopCap });
    g.rect(0, 17, w, WALL_TOP_THICK - 17).fill({ color: wallBase });

    // Staggered running-bond stone masonry blocks on north wall
    const brickW = 56;
    const rowMidY = 34;
    for (let bx = 0; bx < w; bx += brickW) {
      const shadeA = hash2D(bx, chapter.index * 7) > 0.5 ? wallBase : wallBrickDark;
      g.rect(bx + 1, 18, brickW - 2, rowMidY - 19).fill({ color: shadeA });
      g.moveTo(bx + 3, 19.5).lineTo(bx + brickW - 4, 19.5).stroke({ color: wallLip, width: 1.2, alpha: 0.45 });
      g.moveTo(bx, 17).lineTo(bx, rowMidY).stroke({ color: mortarCol, width: 1.8 });

      const ox = bx + brickW * 0.5;
      if (ox < w) {
        const shadeB = hash2D(ox, chapter.index * 13) > 0.5 ? wallBrickDark : wallBase;
        g.rect(ox + 1, rowMidY + 1, brickW - 2, WALL_TOP_THICK - rowMidY - 2).fill({ color: shadeB });
        g.moveTo(ox + 3, rowMidY + 2.5).lineTo(Math.min(w, ox + brickW - 4), rowMidY + 2.5).stroke({ color: wallLip, width: 1.0, alpha: 0.32 });
        g.moveTo(ox, rowMidY).lineTo(ox, WALL_TOP_THICK).stroke({ color: mortarCol, width: 1.8 });
      }
    }
    g.moveTo(0, rowMidY).lineTo(w, rowMidY).stroke({ color: mortarCol, width: 1.8 });
    g.moveTo(0, 17).lineTo(w, 17).stroke({ color: wallLip, width: 2.4 });
    // Forged gold / warm rim strip along top cornice in Ch5 & Town
    if (isTown || chapterId === 'ch5_dragon_sanctum') {
      g.moveTo(WALL_SIDE_THICK, 17)
        .lineTo(w - WALL_SIDE_THICK, 17)
        .stroke({ color: isTown ? 0xf59e0b : 0xff6b2c, width: 1.4, alpha: 0.42 });
    }
    g.moveTo(0, WALL_TOP_THICK).lineTo(w, WALL_TOP_THICK).stroke({ color: 0x05070c, width: 3.4 });

    // South wall
    g.rect(0, h - WALL_BOTTOM_THICK, w, WALL_BOTTOM_THICK).fill({ color: wallTopCap });
    g.rect(0, h - WALL_BOTTOM_THICK, w, 12).fill({ color: wallBase });
    for (let bx = 0; bx < w; bx += brickW) {
      g.moveTo(bx, h - WALL_BOTTOM_THICK).lineTo(bx, h - WALL_BOTTOM_THICK + 12).stroke({ color: mortarCol, width: 1.6 });
    }
    g.moveTo(0, h - WALL_BOTTOM_THICK).lineTo(w, h - WALL_BOTTOM_THICK).stroke({ color: wallLip, width: 2.2 });

    // West & East walls with carved masonry seams
    g.rect(0, 0, WALL_SIDE_THICK, h).fill({ color: wallTopCap });
    g.rect(WALL_SIDE_THICK - 11, WALL_TOP_THICK, 11, h - WALL_TOP_THICK - WALL_BOTTOM_THICK).fill({ color: wallBase });
    g.rect(w - WALL_SIDE_THICK, 0, WALL_SIDE_THICK, h).fill({ color: wallTopCap });
    g.rect(w - WALL_SIDE_THICK, WALL_TOP_THICK, 11, h - WALL_TOP_THICK - WALL_BOTTOM_THICK).fill({ color: wallBase });
    for (let by = WALL_TOP_THICK; by < h - WALL_BOTTOM_THICK; by += 52) {
      g.moveTo(WALL_SIDE_THICK - 11, by).lineTo(WALL_SIDE_THICK, by).stroke({ color: mortarCol, width: 1.6 });
      g.moveTo(w - WALL_SIDE_THICK, by).lineTo(w - WALL_SIDE_THICK + 11, by).stroke({ color: mortarCol, width: 1.6 });
    }
    g.moveTo(WALL_SIDE_THICK, WALL_TOP_THICK).lineTo(WALL_SIDE_THICK, h - WALL_BOTTOM_THICK).stroke({ color: wallLip, width: 2.0 });
    g.moveTo(w - WALL_SIDE_THICK, WALL_TOP_THICK).lineTo(w - WALL_SIDE_THICK, h - WALL_BOTTOM_THICK).stroke({ color: wallLip, width: 2.0 });

    // 5. Chapter Ambient Architectural Landmarks & Special Room Centerpieces
    const cx = w * 0.5;
    const cy = h * 0.52;
    const d = this.roomDecorGfx;

    if (!isTown && !isEndless) {
      if (chapterId === 'ch1_goblin_mine') {
        // Iron-bracketed warm timber mine support beams framing the corners
        for (const bx of [WALL_SIDE_THICK + 18, w - WALL_SIDE_THICK - 34]) {
          d.roundRect(bx, WALL_TOP_THICK - 6, 16, 44, 3).fill({ color: 0x5c3a21 }).stroke({ color: 0x1c1008, width: 2.0 });
          d.rect(bx + 1, WALL_TOP_THICK + 10, 14, 5).fill({ color: 0x475569 });
          d.roundRect(bx, h - WALL_BOTTOM_THICK - 38, 16, 40, 3).fill({ color: 0x5c3a21 }).stroke({ color: 0x1c1008, width: 2.0 });
          d.rect(bx + 1, h - WALL_BOTTOM_THICK - 22, 14, 5).fill({ color: 0x475569 });
        }
      } else if (chapterId === 'ch2_undead_crypt') {
        // Gothic crypt stone buttresses along north wall
        for (const px of [w * 0.14, w * 0.5, w * 0.86]) {
          d.roundRect(px - 14, WALL_TOP_THICK - 18, 28, 30, 4)
            .fill({ color: 0x1e2538 })
            .stroke({ color: 0x475569, width: 2.0 });
          d.circle(px, WALL_TOP_THICK - 4, 4).fill({ color: 0x38bdf8, alpha: 0.45 });
        }
      } else if (chapterId === 'ch3_thunder_volcano') {
        // Glowing corner lava pools framed by dark basalt rock rims
        for (const [lx, ly] of [
          [WALL_SIDE_THICK + 44, WALL_TOP_THICK + 44],
          [w - WALL_SIDE_THICK - 44, WALL_TOP_THICK + 44],
          [WALL_SIDE_THICK + 44, h - WALL_BOTTOM_THICK - 44],
          [w - WALL_SIDE_THICK - 44, h - WALL_BOTTOM_THICK - 44],
        ]) {
          d.ellipse(lx, ly, 30, 18).fill({ color: 0x991b1b, alpha: 0.72 }).stroke({ color: 0x1c1008, width: 2.6 });
          d.ellipse(lx, ly, 20, 11).fill({ color: 0xff5a1f, alpha: 0.78 });
          d.ellipse(lx, ly, 9, 4.5).fill({ color: 0xfde047, alpha: 0.85 });
        }
      } else if (chapterId === 'ch4_astral_ruins') {
        // Glowing cyber energy conduits & corner pylons framing the room perimeter
        d.roundRect(WALL_SIDE_THICK + 16, WALL_TOP_THICK + 16, w - WALL_SIDE_THICK * 2 - 32, h - WALL_TOP_THICK - WALL_BOTTOM_THICK - 32, 14)
          .stroke({ color: 0x00f5ff, width: 2.2, alpha: 0.32 });
        for (const [ox, oy] of [
          [WALL_SIDE_THICK + 56, WALL_TOP_THICK + 56],
          [w - WALL_SIDE_THICK - 56, WALL_TOP_THICK + 56],
          [WALL_SIDE_THICK + 56, h - WALL_BOTTOM_THICK - 56],
          [w - WALL_SIDE_THICK - 56, h - WALL_BOTTOM_THICK - 56],
        ]) {
          d.poly([ox, oy - 19, ox + 15, oy, ox, oy + 19, ox - 15, oy])
            .fill({ color: 0x0f172a })
            .stroke({ color: 0x00f5ff, width: 2.2, alpha: 0.88 });
          d.circle(ox, oy, 5).fill({ color: 0xc026d3, alpha: 0.92 });
          d.circle(ox, oy, 2.2).fill({ color: 0xffffff, alpha: 0.95 });
        }
      } else if (chapterId === 'ch5_dragon_sanctum') {
        // PROPOSAL 1: Grand Ancient Dragon Sanctum molten corner lava channels + forged-gold sanctuary floor relief!
        // Molten lava corner cracks spilling warm light into the sanctum floor
        const lavaVeins: Array<[number, number, number, number, number, number]> = [
          [WALL_SIDE_THICK + 10, WALL_TOP_THICK + 52, WALL_SIDE_THICK + 78, WALL_TOP_THICK + 88, WALL_SIDE_THICK + 132, WALL_TOP_THICK + 148],
          [w - WALL_SIDE_THICK - 10, WALL_TOP_THICK + 56, w - WALL_SIDE_THICK - 82, WALL_TOP_THICK + 98, w - WALL_SIDE_THICK - 140, WALL_TOP_THICK + 142],
          [WALL_SIDE_THICK + 12, h - WALL_BOTTOM_THICK - 48, WALL_SIDE_THICK + 86, h - WALL_BOTTOM_THICK - 92, WALL_SIDE_THICK + 155, h - WALL_BOTTOM_THICK - 122],
          [w - WALL_SIDE_THICK - 12, h - WALL_BOTTOM_THICK - 52, w - WALL_SIDE_THICK - 92, h - WALL_BOTTOM_THICK - 88, w - WALL_SIDE_THICK - 148, h - WALL_BOTTOM_THICK - 134],
        ];
        for (const [x1, y1, x2, y2, x3, y3] of lavaVeins) {
          d.moveTo(x1, y1).lineTo(x2, y2).lineTo(x3, y3).stroke({ color: 0x991b1b, width: 12, alpha: 0.36, cap: 'round', join: 'round' });
          d.moveTo(x1, y1).lineTo(x2, y2).lineTo(x3, y3).stroke({ color: 0xff5a1f, width: 5.0, alpha: 0.82, cap: 'round', join: 'round' });
          d.moveTo(x1, y1).lineTo(x2, y2).lineTo(x3, y3).stroke({ color: 0xfef08a, width: 1.8, alpha: 0.94, cap: 'round', join: 'round' });
        }

        // Gilded obsidian Dragon Sanctum central aisle mosaic & dragon-wing emblem
        d.roundRect(cx - 210, cy - 135, 420, 270, 22)
          .stroke({ color: 0xd97706, width: 2.6, alpha: 0.36 });
        d.roundRect(cx - 196, cy - 122, 392, 244, 18)
          .stroke({ color: 0xff5a1f, width: 1.4, alpha: 0.28 });
        d.poly([cx, cy - 76, cx + 72, cy - 24, cx + 122, cy - 60, cx + 86, cy + 30, cx, cy + 72, cx - 86, cy + 30, cx - 122, cy - 60, cx - 72, cy - 24])
          .fill({ color: 0x7f1d1d, alpha: 0.28 })
          .stroke({ color: 0xf59e0b, width: 2.2, alpha: 0.44 });
      }
    }

    if (room.type === 'endless_arena') {
      // Dramatic Void-Indigo & Royal Gold Circular Abyssal Colosseum!
      const arenaR = Math.min(w, h) * 0.37;
      d.circle(cx, cy, arenaR).fill({ color: 0x1a1438, alpha: 0.65 }).stroke({ color: 0xf59e0b, width: 4, alpha: 0.68 });
      d.circle(cx, cy, arenaR * 0.78).stroke({ color: 0xc084fc, width: 2.4, alpha: 0.58 });
      d.circle(cx, cy, arenaR * 0.44).stroke({ color: 0xfbbf24, width: 2.2, alpha: 0.52 });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TWO_PI;
        d.moveTo(cx + Math.cos(a) * arenaR * 0.44, cy + Math.sin(a) * arenaR * 0.44)
          .lineTo(cx + Math.cos(a) * arenaR, cy + Math.sin(a) * arenaR)
          .stroke({ color: i % 2 === 0 ? 0xf59e0b : 0xa855f7, width: 1.8, alpha: 0.38 });
      }
      this.arenaRuneRing.visible = true;
      this.arenaRuneRing.position.set(cx, cy);
      this.arenaRuneRing.tint = 0xc084fc;
      this.arenaRuneRing.scale.set((arenaR * 2) / 138);

      this.arenaRuneGlow.visible = true;
      this.arenaRuneGlow.position.set(cx, cy);
      this.arenaRuneGlow.tint = 0x818cf8;
      this.arenaRuneGlow.scale.set(2.8);

      const floorNum = endlessFloorNumber ?? Math.max(1, room.index + 1);
      const isBossFloor = floorNum % 5 === 0;
      const emblem = new Text({
        text: isBossFloor ? `无尽深渊 · B${floorNum}F 领主层` : `无尽深渊 · B${floorNum}F`,
        style: {
          fontFamily: 'system-ui, "Microsoft YaHei", "PingFang SC", sans-serif',
          fontSize: 22,
          fontWeight: '900',
          fill: isBossFloor ? 0xfbbf24 : 0xc4b5fd,
          stroke: { color: 0x090b12, width: 5, join: 'round' },
          letterSpacing: 2,
        },
      });
      emblem.anchor.set(0.5);
      emblem.position.set(cx, cy);
      emblem.alpha = 0.52;
      this.roomLabelLayer.addChild(emblem);
    } else if (room.type === 'boss') {
      const runeCol = chapterId === 'ch5_dragon_sanctum' ? 0xff4d1a : accent;
      d.circle(cx, cy, 168).stroke({ color: runeCol, width: 3.6, alpha: 0.46 });
      d.circle(cx, cy, 134).stroke({ color: 0xfbbf24, width: 2.2, alpha: 0.44 });
      d.circle(cx, cy, 78).stroke({ color: runeCol, width: 2.6, alpha: 0.5 });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TWO_PI;
        d.moveTo(cx + Math.cos(a) * 78, cy + Math.sin(a) * 78)
          .lineTo(cx + Math.cos(a) * 168, cy + Math.sin(a) * 168)
          .stroke({ color: runeCol, width: 2.2, alpha: 0.38 });
      }
      this.arenaRuneRing.visible = true;
      this.arenaRuneRing.position.set(cx, cy);
      this.arenaRuneRing.tint = runeCol;
      this.arenaRuneRing.scale.set(2.55);

      this.arenaRuneGlow.visible = true;
      this.arenaRuneGlow.position.set(cx, cy);
      this.arenaRuneGlow.tint = runeCol;
      this.arenaRuneGlow.scale.set(2.7);
    } else if (room.type === 'treasure') {
      // Royal crimson-gold carpet & glittering interactive Treasure Chest dais!
      d.roundRect(cx - 140, cy - 92, 280, 184, 16)
        .fill({ color: 0x450a0a, alpha: 0.72 })
        .stroke({ color: 0xfbbf24, width: 3.2, alpha: 0.82 });
      d.roundRect(cx - 128, cy - 80, 256, 160, 12)
        .stroke({ color: 0xfde047, width: 1.4, alpha: 0.48 });
      d.circle(cx, cy, 70).fill({ color: 0x78350f, alpha: 0.55 }).stroke({ color: 0xfde047, width: 2.6, alpha: 0.88 });
      this.treasureGlow.visible = true;
      this.treasureGlow.position.set(cx, cy);
      this.treasureGlow.tint = 0xfbbf24;
      this.treasureGlow.scale.set(1.85);
      this.treasureStar.visible = !room.chestOpened;
      this.treasureStar.position.set(cx, cy - 12);
      this.treasureStar.scale.set(0.66);
      this.redrawTreasureChest(cx, cy, Boolean(room.chestOpened));

      const chestLabel = new Text({
        text: '✦ 远古秘宝宝箱 · 靠近开启',
        style: {
          fontFamily: 'system-ui, "Microsoft YaHei", "PingFang SC", sans-serif',
          fontSize: 14,
          fontWeight: '800',
          fill: 0xfde047,
          stroke: { color: 0x090b12, width: 4, join: 'round' },
        },
      });
      chestLabel.anchor.set(0.5);
      chestLabel.position.set(cx, cy - 54);
      this.roomLabelLayer.addChild(chestLabel);
    } else if (room.type === 'elite') {
      d.circle(cx, cy, 120).stroke({ color: 0xc084fc, width: 2.6, alpha: 0.36 });
      d.circle(cx, cy, 88).stroke({ color: 0xfbbf24, width: 1.8, alpha: 0.3 });
      this.arenaRuneRing.visible = true;
      this.arenaRuneRing.position.set(cx, cy);
      this.arenaRuneRing.tint = 0xc084fc;
      this.arenaRuneRing.scale.set(1.85);
    } else if (room.type === 'town') {
      this.buildTownSquareDecor(w, h, townStationOverrides);
    } else if (room.type === 'start') {
      d.circle(cx, cy, 76).stroke({ color: 0x38bdf8, width: 2.4, alpha: 0.34 });
      this.arenaRuneGlow.visible = true;
      this.arenaRuneGlow.position.set(cx, cy);
      this.arenaRuneGlow.tint = 0x38bdf8;
      this.arenaRuneGlow.scale.set(1.35);
    }

    // 6. Sculpted Forged-Iron Braziers on Stone Pedestals with Multi-Layered Warm Flickering Fire!
    const torchPositions: Array<[number, number, number, number]> = [
      // [x, y, floorPoolOffsetX, floorPoolOffsetY]
      [w * 0.22, WALL_TOP_THICK - 6, 0, 26],
      [w * 0.38, WALL_TOP_THICK - 6, 0, 26],
      [w * 0.62, WALL_TOP_THICK - 6, 0, 26],
      [w * 0.78, WALL_TOP_THICK - 6, 0, 26],
      [WALL_SIDE_THICK + 2, h * 0.26, 22, 10],
      [WALL_SIDE_THICK + 2, h * 0.74, 22, 10],
      [w - WALL_SIDE_THICK - 2, h * 0.26, -22, 10],
      [w - WALL_SIDE_THICK - 2, h * 0.74, -22, 10],
    ];
    const torchColor = isTown
      ? 0xffa733
      : isEndless
        ? 0xc084fc
        : chapterId === 'ch2_undead_crypt'
          ? 0x38bdf8
          : chapterId === 'ch3_thunder_volcano'
            ? 0xff6b2c
            : chapterId === 'ch4_astral_ruins'
              ? 0x00f5ff
              : chapterId === 'ch5_dragon_sanctum'
                ? 0xff5a1f
                : 0xff922b;
    const isWarmFire =
      isTown ||
      chapterId === 'ch1_goblin_mine' ||
      chapterId === 'ch3_thunder_volcano' ||
      chapterId === 'ch5_dragon_sanctum';

    for (let i = 0; i < torchPositions.length; i++) {
      const [tx, ty, poolDx, poolDy] = torchPositions[i];

      // Sculpted stone pedestal + forged-iron brazier bowl & cage bars (Proposal 1 look!)
      d.roundRect(tx - 11, ty - 2, 22, 14, 3)
        .fill({ color: 0x262026 })
        .stroke({ color: 0x09070c, width: 2.0 });
      d.moveTo(tx - 9, ty - 0.5).lineTo(tx + 9, ty - 0.5).stroke({ color: 0x64748b, width: 1.4 });
      // Forged iron fire-basket basin
      d.poly([tx - 10, ty - 11, tx + 10, ty - 11, tx + 7, ty - 1, tx - 7, ty - 1])
        .fill({ color: 0x18141c })
        .stroke({ color: isWarmFire ? 0xb45309 : 0x64748b, width: 1.6 });
      // Glowing bed of hot coals / energy inside cage
      d.ellipse(tx, ty - 10, 7.2, 3.2).fill({ color: torchColor, alpha: 0.9 });
      // Iron cage ribs
      d.moveTo(tx - 5, ty - 11).lineTo(tx - 4, ty - 2).stroke({ color: 0x475569, width: 1.3 });
      d.moveTo(tx, ty - 11).lineTo(tx, ty - 2).stroke({ color: 0x475569, width: 1.3 });
      d.moveTo(tx + 5, ty - 11).lineTo(tx + 4, ty - 2).stroke({ color: 0x475569, width: 1.3 });

      // Warm soft floor light pool spilling onto nearby flagstones
      const floorPool = new Sprite(this.atlas.softGlow);
      floorPool.anchor.set(0.5);
      floorPool.blendMode = 'add';
      floorPool.tint = isWarmFire ? 0xff7a1a : torchColor;
      floorPool.position.set(tx + poolDx, ty + poolDy);
      floorPool.scale.set(2.15, 1.35);
      floorPool.alpha = 0.24;

      const halo = new Sprite(this.atlas.softGlow);
      halo.anchor.set(0.5);
      halo.blendMode = 'add';
      halo.tint = torchColor;
      halo.position.set(tx, ty - 13);
      halo.scale.set(1.85);
      halo.alpha = 0.46;

      const flameOuter = new Sprite(this.atlas.ember);
      flameOuter.anchor.set(0.5);
      flameOuter.blendMode = 'add';
      flameOuter.tint = isWarmFire ? 0xffb347 : torchColor;
      flameOuter.position.set(tx, ty - 15);
      flameOuter.rotation = -Math.PI * 0.5;
      flameOuter.scale.set(0.68, 0.52);

      const flame = new Sprite(this.atlas.star);
      flame.anchor.set(0.5);
      flame.blendMode = 'add';
      flame.tint = isWarmFire ? 0xfff3b0 : 0xe0f2fe;
      flame.position.set(tx, ty - 14);
      flame.scale.set(0.36);

      this.torchLayer.addChild(floorPool, halo, flameOuter, flame);
      this.torches.push({
        floorPool,
        halo,
        flameOuter,
        flame,
        phase: i * 1.37,
        baseScale: 1.85,
      });
    }

    // 7. Glowing Room Doors (sealed crimson barrier vs open cyan-gold portal!)
    const directions: RoomDirection[] = ['north', 'south', 'west', 'east'];
    for (const dir of directions) {
      if (!room.doors[dir]) continue;
      this.createDoorNode(dir, w, h);
    }

    this.update(0, 0, room.cleared);
  }

  private buildTownSquareDecor(
    w: number,
    h: number,
    overrides?: readonly TownStationPoint[],
  ): void {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const d = this.roomDecorGfx;

    // Forged-gold & dark-obsidian royal processional courtyard walkways
    d.roundRect(cx - 58, WALL_TOP_THICK + 18, 116, h - WALL_TOP_THICK - WALL_BOTTOM_THICK - 36, 10)
      .fill({ color: 0x33271e, alpha: 0.84 })
      .stroke({ color: 0xb45309, width: 2.6, alpha: 0.68 });
    d.roundRect(cx - 50, WALL_TOP_THICK + 26, 100, h - WALL_TOP_THICK - WALL_BOTTOM_THICK - 52, 8)
      .stroke({ color: 0xfbbf24, width: 1.2, alpha: 0.34 });

    d.roundRect(WALL_SIDE_THICK + 28, cy - 50, w - WALL_SIDE_THICK * 2 - 56, 100, 10)
      .fill({ color: 0x33271e, alpha: 0.84 })
      .stroke({ color: 0xb45309, width: 2.6, alpha: 0.68 });
    d.roundRect(WALL_SIDE_THICK + 36, cy - 42, w - WALL_SIDE_THICK * 2 - 72, 84, 8)
      .stroke({ color: 0xfbbf24, width: 1.2, alpha: 0.34 });

    // Grand Forged-Gold Safe Town Hub Central Sun-Dragon Floor Medallion!
    d.circle(cx, cy, 114).fill({ color: 0x261d17 }).stroke({ color: 0x09070c, width: 3.6 });
    d.circle(cx, cy, 110).stroke({ color: 0xd97706, width: 3.4, alpha: 0.78 });
    d.circle(cx, cy, 94).stroke({ color: 0xfde047, width: 1.6, alpha: 0.45 });
    d.circle(cx, cy, 62).fill({ color: 0x3b2618, alpha: 0.75 }).stroke({ color: 0xf59e0b, width: 2.2, alpha: 0.68 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TWO_PI;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      d.moveTo(cx + ca * 28, cy + sa * 28)
        .lineTo(cx + ca * 106, cy + sa * 106)
        .stroke({ color: i % 2 === 0 ? 0xfbbf24 : 0xb45309, width: i % 2 === 0 ? 2.4 : 1.5, alpha: 0.55 });
      // Rivet nodes around perimeter
      d.circle(cx + ca * 102, cy + sa * 102, 3.2).fill({ color: 0xfde047, alpha: 0.72 });
    }
    // Central gilded diamond star emblem
    d.poly([cx, cy - 26, cx + 16, cy, cx, cy + 26, cx - 16, cy])
      .fill({ color: 0x92400e, alpha: 0.8 })
      .stroke({ color: 0xfde047, width: 2.0 });

    this.arenaRuneRing.visible = true;
    this.arenaRuneRing.position.set(cx, cy);
    this.arenaRuneRing.tint = 0xfbbf24;
    this.arenaRuneRing.scale.set(1.58);

    this.arenaRuneGlow.visible = true;
    this.arenaRuneGlow.position.set(cx, cy);
    this.arenaRuneGlow.tint = 0xffa733;
    this.arenaRuneGlow.scale.set(1.85);

    const defaults: TownStationPoint[] = [
      { id: 'portal', x: Math.round(w * 0.5), y: 215, label: '✦ 地下城传送门 [F]' },
      { id: 'blacksmith', x: Math.round(w * 0.2), y: Math.round(h * 0.48), label: '✦ 无损强化铁匠 [F]' },
      { id: 'blindbox', x: Math.round(w * 0.8), y: Math.round(h * 0.48), label: '✦ 神秘十连盲盒 [F]' },
      { id: 'altar', x: Math.round(w * 0.24), y: Math.round(h * 0.78), label: '✦ 暗金碎片祭坛 [F]' },
    ];

    const stationList: TownStationPoint[] =
      overrides && overrides.length > 0
        ? overrides.map((st) => {
            const fallback = defaults.find((x) => x.id === st.id);
            return {
              id: st.id,
              x: st.x,
              y: st.y,
              label: st.label ?? fallback?.label ?? st.id,
            };
          })
        : defaults;

    for (let i = 0; i < stationList.length; i++) {
      const st = stationList[i];
      const container = new Container();
      container.position.set(st.x, st.y);

      const themeColor =
        st.id === 'portal'
          ? 0x38bdf8
          : st.id === 'blacksmith'
            ? 0xff7a1a
            : st.id === 'blindbox'
              ? 0xfbbf24
              : 0xf59e0b;

      // Sculpted rotating runeRing floor pad inside isometric pivot (spins flat on floor, zero tumbling!)
      const floorRingPivot = new Container();
      floorRingPivot.position.set(0, 14);
      floorRingPivot.scale.set(1.0, 0.54);

      const floorRing = new Sprite(this.atlas.runeRing);
      floorRing.anchor.set(0.5);
      floorRing.blendMode = 'add';
      floorRing.tint = themeColor;
      floorRing.scale.set(1.02);
      floorRingPivot.addChild(floorRing);

      const glow = new Sprite(this.atlas.softGlow);
      glow.anchor.set(0.5);
      glow.blendMode = 'add';
      glow.tint = themeColor;
      glow.position.set(0, -10);
      const baseGlowScale = st.id === 'portal' ? 1.7 : 1.25;
      glow.scale.set(baseGlowScale);

      let spinSprite: Sprite | null = null;
      const prop = new Graphics();
      const ink = 0x09070c;

      if (st.id === 'portal') {
        // Towering Forged-Gold & Obsidian Dungeon Portal Gate Arch + Swirling Vortex!
        prop.roundRect(-56, -54, 18, 70, 4).fill({ color: 0x334155 }).stroke({ color: ink, width: 2.6 });
        prop.roundRect(38, -54, 18, 70, 4).fill({ color: 0x334155 }).stroke({ color: ink, width: 2.6 });
        prop.roundRect(-52, -50, 10, 62, 2).stroke({ color: 0xd97706, width: 1.4 });
        prop.roundRect(42, -50, 10, 62, 2).stroke({ color: 0xd97706, width: 1.4 });
        prop.roundRect(-62, -68, 124, 20, 6).fill({ color: 0x1e293b }).stroke({ color: ink, width: 2.6 });
        prop.roundRect(-58, -64, 116, 12, 4).stroke({ color: 0xfbbf24, width: 1.8 });
        // Dragon-crest gilded keystone
        prop.poly([0, -78, 12, -64, 0, -52, -12, -64]).fill({ color: 0xf59e0b }).stroke({ color: ink, width: 2.0 });
        prop.circle(0, -64, 3.8).fill({ color: 0x00f5ff });
        prop.ellipse(0, -16, 36, 35).fill({ color: 0x0c4a6e, alpha: 0.86 }).stroke({ color: 0x38bdf8, width: 3.2 });
        prop.ellipse(0, -16, 22, 22).fill({ color: 0x0284c7, alpha: 0.55 });

        spinSprite = new Sprite(this.atlas.runeRing);
        spinSprite.anchor.set(0.5);
        spinSprite.blendMode = 'add';
        spinSprite.tint = 0x00f5ff;
        spinSprite.position.set(0, -16);
        spinSprite.scale.set(0.54);
      } else if (st.id === 'blacksmith') {
        // Glowing Forged-Gold Blacksmith Hearth + Steel Anvil with Molten Coal Bed!
        prop.roundRect(-46, -44, 92, 38, 6).fill({ color: 0x262026 }).stroke({ color: ink, width: 2.6 });
        prop.roundRect(-42, -40, 84, 30, 4).stroke({ color: 0xb45309, width: 1.6 });
        // Blazing molten coal forge pit
        prop.ellipse(0, -25, 27, 12).fill({ color: 0xdc2626 }).stroke({ color: 0xf59e0b, width: 2.2 });
        prop.ellipse(0, -25, 19, 7.5).fill({ color: 0xff6b2c });
        prop.ellipse(0, -25, 10, 4).fill({ color: 0xfef08a });
        // Sculpted dark-iron anvil with bright steel horn bevel
        prop.poly([-25, 3, 25, 3, 19, 14, -19, 14]).fill({ color: 0x18141c }).stroke({ color: ink, width: 2.2 });
        prop.roundRect(-15, -7, 30, 11, 2).fill({ color: 0x334155 }).stroke({ color: ink, width: 1.8 });
        prop.poly([-32, -8, 28, -8, 39, -15, -24, -15]).fill({ color: 0x475569 }).stroke({ color: ink, width: 2.2 });
        prop.moveTo(-22, -13.5).lineTo(34, -13.5).stroke({ color: 0xe2e8f0, width: 2.0 });

        spinSprite = new Sprite(this.atlas.ember);
        spinSprite.anchor.set(0.5);
        spinSprite.blendMode = 'add';
        spinSprite.tint = 0xfde047;
        spinSprite.position.set(0, -27);
        spinSprite.scale.set(0.55);
      } else if (st.id === 'blindbox') {
        // Royal Forged-Gold Mystery Blind-Box Pavilion + Jeweled Treasure Chest!
        prop.roundRect(-48, -12, 96, 30, 6).fill({ color: 0x4a2216 }).stroke({ color: ink, width: 2.6 });
        prop.roundRect(-44, -9, 88, 24, 4).stroke({ color: 0xfbbf24, width: 1.6 });
        // Crimson & antique-gold canopy with scalloped trim
        prop.poly([-54, -32, 54, -32, 48, -56, -48, -56]).fill({ color: 0x991b1b }).stroke({ color: ink, width: 2.6 });
        for (let sx = -32; sx <= 32; sx += 16) {
          prop.rect(sx - 4, -54, 8, 21).fill({ color: 0xfbbf24, alpha: 0.78 });
        }
        prop.moveTo(-54, -32).lineTo(54, -32).stroke({ color: 0xfde047, width: 2.4 });
        // Glittering mini blind-box treasure chest on counter
        prop.roundRect(-15, -23, 30, 19, 3).fill({ color: 0x92400e }).stroke({ color: ink, width: 2.2 });
        prop.roundRect(-14, -15, 28, 3.8, 1).fill({ color: 0xfbbf24 });
        prop.circle(0, -13, 4.2).fill({ color: 0xc084fc }).stroke({ color: 0xffffff, width: 1.3 });
      } else {
        // Solemn Forged-Gold Dark Gold Relic Altar with Levitating Crystal!
        prop.circle(0, 0, 38).fill({ color: 0x241510 }).stroke({ color: ink, width: 2.8 });
        prop.circle(0, 0, 34).stroke({ color: 0xf59e0b, width: 2.4 });
        prop.circle(0, 0, 23).fill({ color: 0x451a03 }).stroke({ color: 0xfde047, width: 1.8 });
        prop.poly([0, -44, 14, -22, 7, -4, -7, -4, -14, -22])
          .fill({ color: 0xf59e0b })
          .stroke({ color: ink, width: 2.4 });
        prop.poly([0, -38, 8, -22, 0, -8, -8, -22]).fill({ color: 0xfef08a });
        prop.poly([0, -32, 4, -22, 0, -14, -4, -22]).fill({ color: 0xffffff });

        spinSprite = new Sprite(this.atlas.star);
        spinSprite.anchor.set(0.5);
        spinSprite.blendMode = 'add';
        spinSprite.tint = 0xfde047;
        spinSprite.position.set(0, -23);
        spinSprite.scale.set(0.54);
      }

      // Single static PixiJS Text label built once on room load
      const labelNode = new Text({
        text: st.label ?? st.id,
        style: {
          fontFamily: 'system-ui, "Microsoft YaHei", "PingFang SC", sans-serif',
          fontSize: 14,
          fontWeight: '800',
          fill: st.id === 'portal' ? 0x7dd3fc : 0xfde68a,
          stroke: { color: 0x090b12, width: 4.5, join: 'round' },
        },
      });
      labelNode.anchor.set(0.5);
      const rawLabelY = st.id === 'portal' ? (st.y < 190 ? 48 : -80) : -70;
      labelNode.position.set(0, rawLabelY);

      container.addChild(floorRingPivot, glow, prop);
      if (spinSprite) container.addChild(spinSprite);
      container.addChild(labelNode);
      this.townStationLayer.addChild(container);

      this.townStations.push({
        id: st.id,
        container,
        floorRingPivot,
        floorRing,
        glow,
        spinSprite,
        phase: i * 1.4,
        baseGlowScale,
      });
    }
  }

  private redrawTreasureChest(cx: number, cy: number, opened: boolean): void {
    const g = this.treasureChestGfx;
    g.clear();
    const ink = 0x09070c;
    this.treasureStar.visible = !opened;
    if (this.currentRoom?.type === 'treasure') {
      this.roomLabelLayer.visible = !opened;
    }
    if (!opened) {
      // Closed glittering golden dragon treasure chest
      g.roundRect(cx - 29, cy - 19, 58, 36, 6)
        .fill({ color: 0x78350f })
        .stroke({ color: ink, width: 3.4 });
      g.roundRect(cx - 27, cy - 17, 54, 32, 5)
        .stroke({ color: 0xfbbf24, width: 2.2 });
      g.roundRect(cx - 27, cy - 17, 54, 13, 4)
        .fill({ color: 0xb45309 })
        .stroke({ color: 0xfde047, width: 1.6 });
      g.roundRect(cx - 28, cy - 4, 56, 6, 2).fill({ color: 0xfbbf24 });
      g.poly([cx - 24, cy - 17, cx - 35, cy - 29, cx - 18, cy - 19])
        .fill({ color: 0xfde047 })
        .stroke({ color: ink, width: 1.6 });
      g.poly([cx + 24, cy - 17, cx + 35, cy - 29, cx + 18, cy - 19])
        .fill({ color: 0xfde047 })
        .stroke({ color: ink, width: 1.6 });
      g.poly([cx, cy - 7, cx + 6.5, cy - 1, cx, cy + 5.5, cx - 6.5, cy - 1])
        .fill({ color: 0xf43f5e })
        .stroke({ color: 0xffffff, width: 1.6 });
    } else {
      // Popped open chest lid with golden interior treasure glow!
      g.roundRect(cx - 29, cy - 12, 58, 27, 5)
        .fill({ color: 0x451a03 })
        .stroke({ color: ink, width: 2.8 });
      g.roundRect(cx - 23, cy - 9, 46, 13, 3).fill({ color: 0xfbbf24, alpha: 0.78 });
      g.roundRect(cx - 27, cy - 28, 54, 14, 4)
        .fill({ color: 0x78350f })
        .stroke({ color: 0xfde047, width: 2.2 });
    }
  }

  private createDoorNode(dir: RoomDirection, w: number, h: number): void {
    const container = new Container();
    const isHorizontal = dir === 'north' || dir === 'south';
    const x =
      dir === 'west'
        ? WALL_SIDE_THICK * 0.5 + 2
        : dir === 'east'
          ? w - WALL_SIDE_THICK * 0.5 - 2
          : w * 0.5;
    const y =
      dir === 'north'
        ? WALL_TOP_THICK - 10
        : dir === 'south'
          ? h - WALL_BOTTOM_THICK * 0.5 - 2
          : h * 0.5;
    container.position.set(x, y);

    // Forged-iron & beveled stone doorway archway frame
    const frame = new Graphics();
    const ink = 0x09070c;
    if (isHorizontal) {
      frame.roundRect(-55, -18, 110, 36, 8).fill({ color: 0x0b0d14 }).stroke({ color: ink, width: 4.0 });
      frame.roundRect(-53, -16, 106, 32, 6).stroke({ color: 0xb45309, width: 2.0 });
      frame.roundRect(-64, -21, 16, 42, 3).fill({ color: 0x3b333a }).stroke({ color: ink, width: 2.0 });
      frame.roundRect(48, -21, 16, 42, 3).fill({ color: 0x3b333a }).stroke({ color: ink, width: 2.0 });
      frame.circle(-56, 0, 3.2).fill({ color: 0xfbbf24 });
      frame.circle(56, 0, 3.2).fill({ color: 0xfbbf24 });
    } else {
      frame.roundRect(-18, -55, 36, 110, 8).fill({ color: 0x0b0d14 }).stroke({ color: ink, width: 4.0 });
      frame.roundRect(-16, -53, 32, 106, 6).stroke({ color: 0xb45309, width: 2.0 });
      frame.roundRect(-21, -64, 42, 16, 3).fill({ color: 0x3b333a }).stroke({ color: ink, width: 2.0 });
      frame.roundRect(-21, 48, 42, 16, 3).fill({ color: 0x3b333a }).stroke({ color: ink, width: 2.0 });
      frame.circle(0, -56, 3.2).fill({ color: 0xfbbf24 });
      frame.circle(0, 56, 3.2).fill({ color: 0xfbbf24 });
    }

    // Sealed red energy bars
    const sealedGfx = new Graphics();
    sealedGfx.blendMode = 'add';
    if (isHorizontal) {
      sealedGfx.roundRect(-48, -12, 96, 24, 5).fill({ color: 0xf43f5e, alpha: 0.28 });
      for (let bx = -36; bx <= 36; bx += 18) {
        sealedGfx.moveTo(bx, -14).lineTo(bx, 14).stroke({ color: 0xf43f5e, width: 3.4, alpha: 0.92 });
      }
    } else {
      sealedGfx.roundRect(-12, -48, 24, 96, 5).fill({ color: 0xf43f5e, alpha: 0.28 });
      for (let by = -36; by <= 36; by += 18) {
        sealedGfx.moveTo(-14, by).lineTo(14, by).stroke({ color: 0xf43f5e, width: 3.4, alpha: 0.92 });
      }
    }

    // Open cyan/gold portal glow + runic ring + directional chevron
    const openPortalGlow = new Sprite(this.atlas.softGlow);
    openPortalGlow.anchor.set(0.5);
    openPortalGlow.blendMode = 'add';
    openPortalGlow.tint = 0x38bdf8;
    openPortalGlow.scale.set(isHorizontal ? 1.5 : 0.75, isHorizontal ? 0.75 : 1.5);

    const openPortalRingPivot = new Container();
    openPortalRingPivot.scale.set(isHorizontal ? 1.0 : 0.5, isHorizontal ? 0.5 : 1.0);

    const openPortalRing = new Sprite(this.atlas.runeRing);
    openPortalRing.anchor.set(0.5);
    openPortalRing.blendMode = 'add';
    openPortalRing.tint = 0xfbbf24;
    openPortalRing.scale.set(0.85);
    openPortalRingPivot.addChild(openPortalRing);

    const openChevronGfx = new Graphics();
    openChevronGfx.blendMode = 'add';
    if (dir === 'north') {
      openChevronGfx.moveTo(-14, 24).lineTo(0, 12).lineTo(14, 24).stroke({ color: 0xfef08a, width: 3.6, cap: 'round', join: 'round' });
    } else if (dir === 'south') {
      openChevronGfx.moveTo(-14, -24).lineTo(0, -12).lineTo(14, -24).stroke({ color: 0xfef08a, width: 3.6, cap: 'round', join: 'round' });
    } else if (dir === 'west') {
      openChevronGfx.moveTo(24, -14).lineTo(12, 0).lineTo(24, 14).stroke({ color: 0xfef08a, width: 3.6, cap: 'round', join: 'round' });
    } else {
      openChevronGfx.moveTo(-24, -14).lineTo(-12, 0).lineTo(-24, 14).stroke({ color: 0xfef08a, width: 3.6, cap: 'round', join: 'round' });
    }

    container.addChild(frame, sealedGfx, openPortalGlow, openPortalRingPivot, openChevronGfx);
    this.doorLayer.addChild(container);
    this.doors.push({
      direction: dir,
      container,
      sealedGfx,
      openPortalGlow,
      openPortalRingPivot,
      openPortalRing,
      openChevronGfx,
    });
  }

  /** Synchronizes all Q-art enemy rigs, HP bars, hit flashes, elite outlines & boss red-circle telegraphs */
  syncEnemies(enemies: readonly EnemyEntity[], _dt: number, elapsedSec: number): void {
    this.activeEnemyIdsScratch.clear();
    this.activeTelegraphIdsScratch.clear();

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.alive) continue;
      this.activeEnemyIdsScratch.add(e.id);

      let rig = this.enemiesById.get(e.id);
      if (!rig || rig.type !== e.type || rig.tier !== e.tier) {
        if (rig) {
          this.entityLayer.removeChild(rig.container);
          rig.container.destroy({ children: true });
        }
        rig = this.createEnemyRig(e);
        this.enemiesById.set(e.id, rig);
        this.entityLayer.addChild(rig.container);
      }

      // Position & 2.5D Y-sort
      rig.container.position.set(e.x, e.y);
      rig.container.zIndex = e.y;

      const speed = Math.hypot(e.vx, e.vy);
      const isMoving = speed > 10;
      const phaseOffset = (e.id.charCodeAt(e.id.length - 1) || 0) * 0.7;

      // Facing + walk hop / slime squash-and-stretch / training dummy impact wobble!
      if (e.type === 'training_dummy') {
        rig.bodyRoot.scale.x = 1;
        rig.bodyRoot.scale.y = 1;
        rig.bodyRoot.y = 0;
        if (e.hitFlashTimer > 0) {
          const wobble = Math.sin(elapsedSec * 52) * clamp(e.hitFlashTimer * 2.2, 0.05, 0.28);
          rig.bodyRoot.rotation = wobble;
        } else {
          rig.bodyRoot.rotation = 0;
        }
      } else {
        rig.bodyRoot.rotation = 0;
        rig.bodyRoot.scale.x = e.facing;
        if (e.type === 'slime') {
          const hop = Math.abs(Math.sin(elapsedSec * 7.5 + phaseOffset));
          rig.bodyRoot.y = -hop * (isMoving ? 9 : 4);
          rig.bodyRoot.scale.y = 0.88 + hop * 0.24;
          rig.bodyRoot.scale.x = e.facing * (1.12 - hop * 0.16);
        } else {
          const bob = isMoving
            ? Math.abs(Math.sin(elapsedSec * 10 + phaseOffset)) * 4.5
            : Math.sin(elapsedSec * 3.5 + phaseOffset) * 1.4;
          rig.bodyRoot.y = -bob;
          rig.bodyRoot.scale.y = 1;
        }
      }

      // Sweeping articulated boss crimson dragon wings!
      if (rig.wingLeft && rig.wingRight) {
        const flap = Math.sin(elapsedSec * 6.2 + phaseOffset) * 0.26;
        rig.wingLeft.rotation = -0.08 + flap;
        rig.wingRight.rotation = 0.08 - flap;
      }

      // Soft additive hit-flash (zero BlurFilter/ColorMatrixFilter; capped softly on bosses to preserve detail!)
      if (e.hitFlashTimer > 0) {
        rig.flashGfx.visible = true;
        rig.flashGfx.alpha =
          e.tier === 'boss'
            ? clamp(e.hitFlashTimer * 4.2, 0.16, 0.46)
            : clamp(e.hitFlashTimer * 6.0, 0.22, 0.62);
      } else {
        rig.flashGfx.visible = false;
      }

      // Status effect glow (freeze / burn / stun)
      if (e.freezeTimer > 0) {
        rig.statusGlow.visible = true;
        rig.statusGlow.tint = 0x38bdf8;
        rig.statusGlow.alpha = 0.65;
      } else if (e.burnTimer > 0) {
        rig.statusGlow.visible = true;
        rig.statusGlow.tint = 0xff5a1f;
        rig.statusGlow.alpha = 0.55 + Math.sin(elapsedSec * 16) * 0.15;
      } else if (e.stunTimer > 0) {
        rig.statusGlow.visible = true;
        rig.statusGlow.tint = 0xfacc15;
        rig.statusGlow.alpha = 0.6;
      } else {
        rig.statusGlow.visible = false;
      }

      // Elite / Boss pulsing aura + flat-spinning isometric runic floor halo
      if (rig.eliteGlow.visible) {
        const pulse = 1 + Math.sin(elapsedSec * 5 + phaseOffset) * 0.1;
        rig.eliteGlow.scale.set((rig.baseRadius / 26) * pulse);
        rig.eliteRing.scale.set((rig.baseRadius / 30) * pulse);
        rig.eliteRing.rotation = elapsedSec * (e.tier === 'boss' ? 0.55 : 0.85);
        rig.eliteRing.alpha = 0.66 + Math.sin(elapsedSec * 6 + phaseOffset) * 0.18;
      }

      // Crisp HP Bar update (only redraw fill when ratio changes!)
      const hpRatio = clamp(e.hp / Math.max(1, e.maxHp), 0, 1);
      const showHp = e.tier !== 'normal' || hpRatio < 0.999;
      rig.hpBarContainer.visible = showHp;
      if (showHp && Math.abs(hpRatio - rig.lastHpRatio) > 0.004) {
        rig.lastHpRatio = hpRatio;
        rig.hpBarFill.clear();
        const fillW = Math.max(2, rig.hpBarWidth * hpRatio);
        const fillColor =
          e.tier === 'boss'
            ? 0xf43f5e
            : e.tier === 'elite'
              ? 0xc084fc
              : e.tier === 'dummy'
                ? 0xfbbf24
                : 0xef4444;
        rig.hpBarFill.roundRect(-rig.hpBarWidth * 0.5, -3, fillW, 6, 2).fill({ color: fillColor });
      }

      // Boss / Elite Red-Circle Attack Telegraph on floor (with rotating runic danger border!)
      if (e.telegraphTimer > 0) {
        this.activeTelegraphIdsScratch.add(e.id);
        let tele = this.telegraphsById.get(e.id);
        if (!tele) {
          const gfx = new Graphics();
          const ring = new Sprite(this.atlas.runeRing);
          ring.anchor.set(0.5);
          ring.blendMode = 'add';
          ring.tint = 0xf43f5e;
          this.telegraphLayer.addChild(gfx, ring);
          tele = { gfx, ring };
          this.telegraphsById.set(e.id, tele);
        }

        const tx = e.telegraphX ?? e.x;
        const ty = e.telegraphY ?? e.y;
        const tr = Math.max(46, e.telegraphRadius ?? e.attackRange);
        const maxT = Math.max(0.25, e.telegraphMaxTimer ?? 1.15);
        const progress = clamp(1 - e.telegraphTimer / maxT, 0, 1);

        tele.gfx.clear();
        tele.gfx
          .circle(tx, ty, tr)
          .fill({ color: 0xf43f5e, alpha: 0.16 })
          .stroke({ color: 0xf43f5e, width: 3.2, alpha: 0.94 });
        tele.gfx
          .circle(tx, ty, Math.max(4, tr * progress))
          .fill({ color: 0xff2a55, alpha: 0.36 });

        tele.ring.position.set(tx, ty);
        tele.ring.scale.set((tr * 2.08) / 136);
        tele.ring.rotation = elapsedSec * 1.6;
        tele.ring.alpha = 0.62 + 0.32 * Math.sin(elapsedSec * 22);
      }
    }

    // Remove dead enemy rigs cleanly
    for (const [id, rig] of this.enemiesById) {
      if (!this.activeEnemyIdsScratch.has(id)) {
        this.entityLayer.removeChild(rig.container);
        rig.container.destroy({ children: true });
        this.enemiesById.delete(id);
      }
    }

    // Remove expired attack telegraphs cleanly
    for (const [id, tele] of this.telegraphsById) {
      if (!this.activeTelegraphIdsScratch.has(id)) {
        this.telegraphLayer.removeChild(tele.gfx);
        this.telegraphLayer.removeChild(tele.ring);
        tele.gfx.destroy();
        tele.ring.destroy();
        this.telegraphsById.delete(id);
      }
    }
  }

  private createEnemyRig(e: EnemyEntity): EnemyVisualRig {
    const container = new Container();
    const isBoss = e.tier === 'boss';
    const isElite = e.tier === 'elite';

    const shadow = new Graphics();
    shadow.ellipse(0, 6, e.radius * 0.98, e.radius * 0.44).fill({ color: 0x05060b, alpha: 0.62 });

    const eliteGlow = new Sprite(this.atlas.softGlow);
    eliteGlow.anchor.set(0.5);
    eliteGlow.blendMode = 'add';
    eliteGlow.position.set(0, -e.radius * 0.65);
    eliteGlow.visible = isElite || isBoss;
    eliteGlow.tint = isBoss ? 0xff4d1a : 0xc084fc;
    eliteGlow.alpha = isBoss ? 0.56 : 0.48;

    const eliteRingPivot = new Container();
    eliteRingPivot.position.set(0, 4);
    eliteRingPivot.scale.set(1.0, 0.52);
    eliteRingPivot.visible = isElite || isBoss;

    const eliteRing = new Sprite(this.atlas.runeRing);
    eliteRing.anchor.set(0.5);
    eliteRing.blendMode = 'add';
    eliteRing.tint = isBoss ? 0xf59e0b : 0xc084fc;
    eliteRingPivot.addChild(eliteRing);

    const bodyRoot = new Container();
    let wingLeft: Graphics | null = null;
    let wingRight: Graphics | null = null;
    if (e.type === 'boss_crimson_dragon') {
      wingLeft = new Graphics();
      wingRight = new Graphics();
      wingLeft.position.set(-12, -16);
      wingRight.position.set(12, -16);
      bodyRoot.addChild(wingLeft, wingRight);
    }

    const bodyGfx = new Graphics();
    const flashGfx = new Graphics();
    flashGfx.blendMode = 'add';
    flashGfx.visible = false;

    const statusGlow = new Sprite(this.atlas.softGlow);
    statusGlow.anchor.set(0.5);
    statusGlow.blendMode = 'add';
    statusGlow.position.set(0, -e.radius * 0.5);
    statusGlow.scale.set(e.radius / 32);
    statusGlow.visible = false;

    drawEnemyBody(bodyGfx, flashGfx, wingLeft, wingRight, e.type, e.radius, isElite);
    bodyRoot.addChild(bodyGfx, flashGfx, statusGlow);

    // Crisp floating forged-rim HP bar
    const hpBarWidth = isBoss ? 96 : isElite ? 58 : 38;
    const hpBarContainer = new Container();
    hpBarContainer.position.set(0, -e.radius * 1.95 - (isBoss ? 24 : 12));

    const hpBarBg = new Graphics();
    hpBarBg
      .roundRect(-hpBarWidth * 0.5 - 1.8, -4.8, hpBarWidth + 3.6, 9.6, 3)
      .fill({ color: 0x090b12, alpha: 0.9 })
      .stroke({ color: isBoss ? 0xf59e0b : isElite ? 0xc084fc : 0x475569, width: 1.6 });
    const hpBarFill = new Graphics();

    hpBarContainer.addChild(hpBarBg, hpBarFill);

    container.addChild(eliteRingPivot, shadow, eliteGlow, bodyRoot, hpBarContainer);

    return {
      id: e.id,
      type: e.type,
      tier: e.tier,
      container,
      shadow,
      eliteGlow,
      eliteRingPivot,
      eliteRing,
      bodyRoot,
      wingLeft,
      wingRight,
      bodyGfx,
      flashGfx,
      statusGlow,
      hpBarContainer,
      hpBarBg,
      hpBarFill,
      hpBarWidth,
      lastHpRatio: -1,
      baseRadius: e.radius,
    };
  }

  /** Synchronizes world-space loot drops, parabolic arc bounce & epic 7-tier vertical light pillars! */
  syncLootDrops(drops: readonly LootDropEntity[], elapsedSec: number): void {
    this.activeLootIdsScratch.clear();
    let beamCount = 0;

    for (let i = 0; i < drops.length; i++) {
      const drop = drops[i];
      if (drop.collected) continue;
      this.activeLootIdsScratch.add(drop.id);

      let node = this.lootById.get(drop.id);
      if (!node) {
        node = this.createLootNode(drop);
        this.lootById.set(drop.id, node);
        this.lootLayer.addChild(node.container);
      }

      node.container.position.set(drop.x, drop.y);
      node.container.zIndex = drop.y;

      // Parabolic drop arc + gentle landed hover bob
      const z = Math.max(0, drop.z);
      const hover = drop.landed ? Math.sin(elapsedSec * 4.5 + drop.x * 0.05) * 3.2 : 0;
      node.iconContainer.y = -z - 8 - hover;

      // Ground shadow shrinks as drop arcs higher
      const shadowScale = clamp(1 - z / 150, 0.35, 1);
      node.shadow.scale.set(shadowScale);
      node.shadow.alpha = 0.6 * shadowScale;

      // Animate razor-crisp 7-tier vertical light pillar!
      if (node.hasBeam) {
        beamCount++;
        const growProgress = drop.landed ? 1 : clamp(drop.age * 3.4, 0.28, 0.88);
        const pulse = 0.91 + 0.09 * Math.sin(elapsedSec * 5.4 + drop.x * 0.07);
        const shimmer = 0.88 + 0.12 * Math.sin(elapsedSec * 9.5 + drop.y * 0.09);
        const height = node.beamTargetHeight * growProgress * (0.96 + 0.04 * pulse);
        const width = node.beamTargetWidth * (0.94 + 0.08 * pulse);

        node.beamMain.width = width;
        node.beamMain.height = height;
        node.beamMain.alpha = node.beamBaseAlpha * (0.86 + 0.14 * pulse);

        if (node.beamCore.visible) {
          // Razor-sharp incandescent white-gold inner light lance (matches Proposal 1!)
          node.beamCore.width = width * (node.isDualColor ? 0.36 : 0.32);
          node.beamCore.height = height * 0.96;
          node.beamCore.alpha = Math.min(1, node.beamBaseAlpha * (0.92 + 0.08 * shimmer));
        }

        if (node.beamOuter.visible) {
          // Dual-tone molten darkgold/crimson/amber outer aura column
          node.beamOuter.width = width * (node.isDualColor ? 1.85 : 1.55);
          node.beamOuter.height = height * 1.07;
          node.beamOuter.alpha = (node.isDualColor ? 0.78 : 0.5) * pulse;
        }

        if (node.groundRingPivot.visible) {
          const ringScale = (node.isDualColor ? 0.64 : 0.5) * pulse;
          node.groundRing.scale.set(ringScale);
          node.groundRing.rotation = elapsedSec * (node.isDualColor ? 0.75 : 0.45);
          node.groundRing.alpha = (node.isDualColor ? 0.85 : 0.66) * pulse;
        }

        if (node.starFlare.visible) {
          node.starFlare.y = node.iconContainer.y;
          node.starFlare.rotation = elapsedSec * (node.isDualColor ? 2.6 : 1.8);
          node.starFlare.scale.set((node.isDualColor ? 0.48 : 0.34) + 0.14 * shimmer);
          node.starFlare.alpha = 0.85 + 0.15 * shimmer;
        }
      }

      if (node.groundHalo.visible) {
        const haloPulse = 0.9 + 0.14 * Math.sin(elapsedSec * 4.4 + drop.y * 0.05);
        node.groundHalo.alpha = (node.isHighTier ? 0.74 : 0.48) * haloPulse;
      }
    }

    this.activeLootBeamCount = beamCount;

    // Remove collected/despawned loot visuals cleanly
    for (const [id, node] of this.lootById) {
      if (!this.activeLootIdsScratch.has(id)) {
        this.lootLayer.removeChild(node.container);
        node.container.destroy({ children: true });
        this.lootById.delete(id);
      }
    }
  }

  private createLootNode(drop: LootDropEntity): LootVisualNode {
    const container = new Container();
    const cfg = RARITY_CONFIG[drop.rarity];
    const rank = RARITY_RANK[drop.rarity];

    const targetHeight =
      drop.beamHeight > 0
        ? drop.beamHeight
        : drop.kind === 'darkgold_shard' || drop.kind === 'dragon_chest'
          ? RARITY_CONFIG.darkgold.beamHeight * 0.85
          : drop.kind === 'item'
            ? cfg.beamHeight
            : 0;
    const targetWidth =
      drop.kind === 'darkgold_shard' || drop.kind === 'dragon_chest'
        ? 44
        : Math.max(16, cfg.beamWidth);
    const hasBeam = targetHeight > 0;
    const isSpecialGolden = drop.kind === 'darkgold_shard' || drop.kind === 'dragon_chest';
    const isHighTier = rank >= RARITY_RANK.orange || isSpecialGolden;
    const isDualColor = drop.rarity === 'darkgold' || drop.rarity === 'red' || isSpecialGolden;

    const shadow = new Graphics();
    shadow.ellipse(0, 2, 12, 5.2).fill({ color: 0x05060b, alpha: 0.62 });

    const groundHalo = new Sprite(this.atlas.softGlow);
    groundHalo.anchor.set(0.5);
    groundHalo.blendMode = 'add';
    groundHalo.tint =
      drop.kind === 'health_orb'
        ? 0xf43f5e
        : drop.kind === 'gold' || drop.rarity === 'darkgold' || isSpecialGolden
          ? 0xfbbf24
          : cfg.colorInt;
    groundHalo.scale.set(
      isDualColor ? 0.82 : hasBeam ? 0.58 : 0.28,
      isDualColor ? 0.38 : hasBeam ? 0.26 : 0.15,
    );
    groundHalo.visible = hasBeam || drop.kind === 'health_orb' || drop.kind === 'gold';

    // Sculpted ground runeRing halo inside isometric pivot (spins flat on floor, zero tumbling!)
    const groundRingPivot = new Container();
    groundRingPivot.scale.set(1.0, 0.48);
    groundRingPivot.visible = hasBeam && isHighTier;

    const groundRing = new Sprite(isHighTier ? this.atlas.runeRing : this.atlas.ringGlow);
    groundRing.anchor.set(0.5);
    groundRing.blendMode = 'add';
    groundRing.tint =
      drop.rarity === 'darkgold' || isSpecialGolden
        ? 0xfde047
        : drop.rarity === 'red'
          ? 0xf43f5e
          : cfg.colorInt;
    groundRingPivot.addChild(groundRing);

    // 3-layer vertical additive light pillar (`beamGrad` bottom-anchored)
    const beamOuter = new Sprite(this.atlas.beamGrad);
    beamOuter.anchor.set(0.5, 1.0);
    beamOuter.blendMode = 'add';
    beamOuter.tint =
      drop.rarity === 'darkgold' || isSpecialGolden
        ? 0xea3c12
        : drop.rarity === 'red'
          ? 0xbe123c
          : drop.rarity === 'orange'
            ? 0xea580c
            : cfg.colorInt;
    beamOuter.visible = hasBeam && isHighTier;

    const beamMain = new Sprite(this.atlas.beamGrad);
    beamMain.anchor.set(0.5, 1.0);
    beamMain.blendMode = 'add';
    beamMain.tint =
      drop.rarity === 'darkgold' || isSpecialGolden ? 0xfbbf24 : cfg.colorInt;
    beamMain.visible = hasBeam;

    const beamCore = new Sprite(this.atlas.beamGrad);
    beamCore.anchor.set(0.5, 1.0);
    beamCore.blendMode = 'add';
    beamCore.tint =
      drop.rarity === 'darkgold' || isSpecialGolden
        ? 0xfff8d6
        : drop.rarity === 'red'
          ? 0xffe4e6
          : 0xffffff;
    beamCore.visible = hasBeam && (rank >= RARITY_RANK.purple || isSpecialGolden);

    const starFlare = new Sprite(this.atlas.star);
    starFlare.anchor.set(0.5);
    starFlare.blendMode = 'add';
    starFlare.tint =
      drop.rarity === 'darkgold' || isSpecialGolden
        ? 0xfff3b0
        : drop.rarity === 'orange'
          ? 0xfde68a
          : 0xffffff;
    starFlare.visible = hasBeam && isHighTier;

    const iconContainer = new Container();
    const iconGfx = new Graphics();
    drawLootIcon(iconGfx, drop);
    iconContainer.addChild(iconGfx);

    container.addChild(
      groundHalo,
      groundRingPivot,
      shadow,
      beamOuter,
      beamMain,
      beamCore,
      iconContainer,
      starFlare,
    );

    return {
      id: drop.id,
      container,
      shadow,
      groundHalo,
      groundRingPivot,
      groundRing,
      beamOuter,
      beamMain,
      beamCore,
      starFlare,
      iconContainer,
      iconGfx,
      rarity: drop.rarity,
      kind: drop.kind,
      hasBeam,
      beamTargetHeight: targetHeight,
      beamTargetWidth: targetWidth,
      beamBaseAlpha: cfg.beamAlpha > 0 ? cfg.beamAlpha : 0.88,
      isDualColor,
      isHighTier,
    };
  }

  /** Animates flickering forged-iron braziers, pulsing arena runes, treasure chest state & door portals */
  update(_dt: number, elapsedSec: number, roomCleared: boolean): void {
    // Multi-layered flickering brazier flames + warm floor light pools
    for (let i = 0; i < this.torches.length; i++) {
      const t = this.torches[i];
      const waveA = Math.sin(elapsedSec * 11.5 + t.phase);
      const waveB = Math.sin(elapsedSec * 23.5 + t.phase * 2.1);
      const flicker = 0.88 + 0.1 * waveA + 0.05 * waveB;

      t.floorPool.scale.set(2.15 * (0.94 + 0.08 * flicker), 1.35 * (0.94 + 0.08 * flicker));
      t.floorPool.alpha = 0.24 * flicker;

      t.halo.scale.set(t.baseScale * flicker);
      t.halo.alpha = 0.42 * flicker;

      t.flameOuter.scale.set(0.68 * (0.88 + 0.2 * flicker), 0.52 * (0.92 + 0.14 * waveA));
      t.flameOuter.alpha = 0.82 + 0.16 * flicker;

      t.flame.scale.set(0.36 * (0.86 + 0.24 * flicker));
      t.flame.rotation = elapsedSec * 1.5 + t.phase;
    }

    // Center arena rune breathing glow
    if (this.arenaRuneRing.visible) {
      this.arenaRuneRing.alpha = 0.38 + 0.14 * Math.sin(elapsedSec * 2.6);
      this.arenaRuneRing.rotation = elapsedSec * 0.24;
    }
    if (this.arenaRuneGlow.visible) {
      this.arenaRuneGlow.alpha = 0.26 + 0.1 * Math.sin(elapsedSec * 2.2);
    }

    // Update treasure room chest visual if chestOpened flipped
    if (this.currentRoom && this.currentRoom.type === 'treasure') {
      const opened = Boolean(this.currentRoom.chestOpened);
      if (opened !== this.lastChestOpened) {
        this.lastChestOpened = opened;
        this.redrawTreasureChest(this.currentRoom.width * 0.5, this.currentRoom.height * 0.52, opened);
      }
      this.treasureGlow.alpha = opened ? 0.2 : 0.52 + 0.18 * Math.sin(elapsedSec * 4.2);
      if (this.treasureStar.visible) {
        this.treasureStar.rotation = elapsedSec * 1.9;
        this.treasureStar.scale.set(0.6 + 0.14 * Math.sin(elapsedSec * 5));
        this.treasureStar.alpha = 0.76 + 0.22 * Math.sin(elapsedSec * 6);
      }
    }

    // Animate Safe Town Square interactive station runic rings & glowing portals/forges
    for (let i = 0; i < this.townStations.length; i++) {
      const st = this.townStations[i];
      const highlighted = this.highlightedTownStationId === st.id;
      const pulse = 0.92 + 0.11 * Math.sin(elapsedSec * 4.2 + st.phase);
      const boost = highlighted ? 1.24 : 1.0;

      st.floorRing.scale.set(1.02 * pulse * boost);
      st.floorRing.rotation = elapsedSec * (highlighted ? 0.9 : 0.4);
      st.floorRing.alpha = (highlighted ? 0.98 : 0.68) * pulse;
      st.glow.scale.set(st.baseGlowScale * pulse * (highlighted ? 1.15 : 1));
      st.glow.alpha = (highlighted ? 0.72 : 0.46) * pulse;

      if (st.spinSprite) {
        if (st.id === 'blacksmith') {
          st.spinSprite.scale.set(0.52 * (0.9 + 0.18 * Math.sin(elapsedSec * 14 + st.phase)));
          st.spinSprite.alpha = 0.78 + 0.2 * Math.sin(elapsedSec * 11 + st.phase);
        } else {
          st.spinSprite.rotation = elapsedSec * (st.id === 'portal' ? 1.5 : 2.1);
          st.spinSprite.alpha = 0.75 + 0.22 * Math.sin(elapsedSec * 5 + st.phase);
        }
      }
    }

    // Animate room doors: red sealed bars vs radiant cyan/gold open portals
    for (let i = 0; i < this.doors.length; i++) {
      const door = this.doors[i];
      door.sealedGfx.visible = !roomCleared;
      door.openPortalGlow.visible = roomCleared;
      door.openPortalRingPivot.visible = roomCleared;
      door.openChevronGfx.visible = roomCleared;

      if (!roomCleared) {
        door.sealedGfx.alpha = 0.72 + 0.22 * Math.sin(elapsedSec * 6);
      } else {
        const pulse = 0.86 + 0.18 * Math.sin(elapsedSec * 5 + i);
        door.openPortalGlow.alpha = 0.76 * pulse;
        door.openPortalRing.alpha = 0.86 * pulse;
        door.openPortalRing.rotation = elapsedSec * 1.1;
        door.openChevronGfx.alpha = 0.5 + 0.48 * Math.sin(elapsedSec * 7);
      }
    }
  }

  getActiveLootBeamCount(): number {
    return this.activeLootBeamCount;
  }

  private clearTelegraphs(): void {
    for (const [, tele] of this.telegraphsById) {
      this.telegraphLayer.removeChild(tele.gfx);
      this.telegraphLayer.removeChild(tele.ring);
      tele.gfx.destroy();
      tele.ring.destroy();
    }
    this.telegraphsById.clear();
  }

  private clearTorchesAndDoors(): void {
    this.torchLayer.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.doorLayer.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.townStationLayer.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.roomLabelLayer.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.torches.length = 0;
    this.doors.length = 0;
    this.townStations.length = 0;
  }

  destroy(): void {
    this.clearTorchesAndDoors();
    this.clearTelegraphs();
    this.enemiesById.clear();
    this.lootById.clear();
    this.floorLayer.destroy({ children: true });
    this.entityLayer.destroy({ children: true });
    this.lootLayer.destroy({ children: true });
  }
}
