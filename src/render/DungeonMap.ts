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
  halo: Sprite;
  flame: Sprite;
  phase: number;
  baseScale: number;
}

interface DoorNode {
  direction: RoomDirection;
  container: Container;
  sealedGfx: Graphics;
  openPortalGlow: Sprite;
  openPortalRing: Sprite;
  openChevronGfx: Graphics;
}

interface TownStationNode {
  id: TownStationId;
  container: Container;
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
}

/* ============================================================================
 * Stylized Q-Art Procedural Enemy Drawing Helpers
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

  const outline = isElite ? 0xc084fc : 0x0b0f1a;
  const outlineW = isElite ? 2.4 : 1.8;

  switch (type) {
    case 'goblin': {
      // Cute fierce green goblin with giant pointy ears & club
      body.poly([-14 * s, -15 * s, -26 * s, -22 * s, -11 * s, -8 * s]).fill({ color: 0x4d7c0f }).stroke({ color: outline, width: 1.5 });
      body.poly([14 * s, -15 * s, 26 * s, -22 * s, 11 * s, -8 * s]).fill({ color: 0x4d7c0f }).stroke({ color: outline, width: 1.5 });
      // Body tunic
      body.roundRect(-10 * s, -7 * s, 20 * s, 16 * s, 5 * s).fill({ color: 0x78350f }).stroke({ color: outline, width: outlineW });
      // Chibi goblin head
      body.circle(0, -16 * s, 12.5 * s).fill({ color: 0x65a30d }).stroke({ color: outline, width: outlineW });
      // Mischievous yellow eyes
      body.ellipse(-4 * s, -16 * s, 2.8 * s, 2.2 * s).fill({ color: 0xfef08a });
      body.ellipse(5 * s, -16 * s, 2.8 * s, 2.2 * s).fill({ color: 0xfef08a });
      body.circle(-3.5 * s, -16 * s, 1.1 * s).fill({ color: 0x991b1b });
      body.circle(5.5 * s, -16 * s, 1.1 * s).fill({ color: 0x991b1b });
      // Spiky wooden club in right hand
      body.poly([11 * s, -2 * s, 22 * s, -15 * s, 26 * s, -11 * s, 15 * s, 2 * s]).fill({ color: 0x92400e }).stroke({ color: 0x451a03, width: 1.5 });

      flash.circle(0, -14 * s, 14 * s).fill({ color: 0xffffff });
      flash.roundRect(-11 * s, -7 * s, 22 * s, 17 * s, 5 * s).fill({ color: 0xffffff });
      break;
    }

    case 'slime': {
      // Bouncy translucent emerald/gold cave slime with glossy highlight
      body.poly([
        -16 * s, 6 * s,
        -15 * s, -7 * s,
        -8 * s, -17 * s,
        0, -19 * s,
        8 * s, -17 * s,
        15 * s, -7 * s,
        16 * s, 6 * s,
      ])
        .fill({ color: isElite ? 0xa855f7 : 0x22c55e, alpha: 0.88 })
        .stroke({ color: isElite ? 0xf5d0fe : 0x86efac, width: 2.2 });
      // Glossy highlight bubble
      body.ellipse(-6 * s, -10 * s, 4.2 * s, 2.5 * s).fill({ color: 0xffffff, alpha: 0.72 });
      // Cute fierce slime eyes
      body.circle(-4.5 * s, -3 * s, 2.4 * s).fill({ color: 0x052e16 });
      body.circle(5 * s, -3 * s, 2.4 * s).fill({ color: 0x052e16 });
      body.circle(-3.8 * s, -3.8 * s, 0.9 * s).fill({ color: 0xffffff });
      body.circle(5.7 * s, -3.8 * s, 0.9 * s).fill({ color: 0xffffff });

      flash.ellipse(0, -5 * s, 16 * s, 14 * s).fill({ color: 0xffffff });
      break;
    }

    case 'skeleton': {
      // Crisp bone-white skeleton warrior with glowing cyan eye pinpricks + sword & shield
      body.roundRect(-9 * s, -6 * s, 18 * s, 15 * s, 4 * s).fill({ color: 0x334155 }).stroke({ color: outline, width: 1.6 });
      // Ribcage stripes
      for (let r = -3; r <= 3; r += 3) {
        body.moveTo(-6 * s, r * s).lineTo(6 * s, r * s).stroke({ color: 0xe2e8f0, width: 1.8 * s });
      }
      // Ivory skull
      body.circle(0, -17 * s, 11.5 * s).fill({ color: 0xf1f5f9 }).stroke({ color: outline, width: outlineW });
      body.roundRect(-5.5 * s, -9 * s, 11 * s, 5 * s, 2 * s).fill({ color: 0xe2e8f0 });
      // Hollow eye sockets + eerie blue soul flame
      body.circle(-4 * s, -17 * s, 3 * s).fill({ color: 0x0f172a });
      body.circle(4.5 * s, -17 * s, 3 * s).fill({ color: 0x0f172a });
      body.circle(-4 * s, -17 * s, 1.3 * s).fill({ color: 0x38bdf8 });
      body.circle(4.5 * s, -17 * s, 1.3 * s).fill({ color: 0x38bdf8 });
      // Rusted blade & buckler
      body.circle(-13 * s, -1 * s, 7.5 * s).fill({ color: 0x64748b }).stroke({ color: 0x94a3b8, width: 1.8 });
      body.poly([12 * s, 0, 24 * s, -16 * s, 26 * s, -12 * s, 15 * s, 3 * s]).fill({ color: 0xcbd5e1 });

      flash.circle(0, -16 * s, 12.5 * s).fill({ color: 0xffffff });
      flash.roundRect(-10 * s, -6 * s, 20 * s, 16 * s, 4 * s).fill({ color: 0xffffff });
      break;
    }

    case 'necromancer': {
      // Hooded dark violet warlock + glowing arcane skull staff
      body.poly([-14 * s, 11 * s, -11 * s, -12 * s, 0, -28 * s, 11 * s, -12 * s, 14 * s, 11 * s])
        .fill({ color: 0x3b0764 })
        .stroke({ color: 0xa855f7, width: 2.2 });
      // Shadowed face under hood + piercing glowing eyes
      body.circle(0, -15 * s, 8.5 * s).fill({ color: 0x07040d });
      body.circle(-3.2 * s, -15 * s, 2.1 * s).fill({ color: 0x2dd4bf });
      body.circle(3.8 * s, -15 * s, 2.1 * s).fill({ color: 0x2dd4bf });
      // Staff with pulsing eldritch orb
      body.moveTo(14 * s, 10 * s).lineTo(16 * s, -22 * s).stroke({ color: 0x78716c, width: 3.2 * s });
      body.circle(16 * s, -24 * s, 5.2 * s).fill({ color: 0x4ade80 });
      body.circle(16 * s, -24 * s, 2.4 * s).fill({ color: 0xffffff });

      flash.poly([-14 * s, 11 * s, -11 * s, -12 * s, 0, -28 * s, 11 * s, -12 * s, 14 * s, 11 * s]).fill({ color: 0xffffff });
      break;
    }

    case 'thunder_golem': {
      // Heavy indigo-gold runic stone colossus with crackling electric shoulders!
      body.roundRect(-15 * s, -12 * s, 30 * s, 24 * s, 6 * s)
        .fill({ color: 0x312e81 })
        .stroke({ color: 0x818cf8, width: 2.4 });
      // Floating rocky thunder shoulder boulders
      body.poly([-14 * s, -14 * s, -25 * s, -19 * s, -23 * s, -4 * s, -13 * s, -3 * s])
        .fill({ color: 0x1e1b4b }).stroke({ color: 0xfacc15, width: 2.0 });
      body.poly([14 * s, -14 * s, 25 * s, -19 * s, 23 * s, -4 * s, 13 * s, -3 * s])
        .fill({ color: 0x1e1b4b }).stroke({ color: 0xfacc15, width: 2.0 });
      // Carved stone head + electric visor
      body.roundRect(-10 * s, -27 * s, 20 * s, 15 * s, 4 * s)
        .fill({ color: 0x4338ca }).stroke({ color: 0xfacc15, width: 1.8 });
      body.roundRect(-7 * s, -22 * s, 14 * s, 4.2 * s, 2 * s).fill({ color: 0xfef08a });
      // Lightning bolt vein down chest
      body.moveTo(-2 * s, -9 * s).lineTo(4 * s, -2 * s).lineTo(-2 * s, 1 * s).lineTo(4 * s, 9 * s)
        .stroke({ color: 0xfacc15, width: 2.8 * s, cap: 'round' });

      flash.roundRect(-16 * s, -28 * s, 32 * s, 40 * s, 6 * s).fill({ color: 0xffffff });
      break;
    }

    case 'lava_drake': {
      // Winged volcanic fire-drake with ember wings & curled magma tail
      body.poly([-8 * s, -10 * s, -27 * s, -24 * s, -24 * s, -6 * s, -10 * s, 0])
        .fill({ color: 0x991b1b }).stroke({ color: 0xff6b2c, width: 2.0 });
      body.poly([8 * s, -10 * s, 27 * s, -24 * s, 24 * s, -6 * s, 10 * s, 0])
        .fill({ color: 0x991b1b }).stroke({ color: 0xff6b2c, width: 2.0 });
      body.moveTo(-6 * s, 7 * s).quadraticCurveTo(-20 * s, 12 * s, -22 * s, -2 * s)
        .stroke({ color: 0xb91c1c, width: 4.2 * s, cap: 'round' });
      body.roundRect(-11 * s, -10 * s, 22 * s, 19 * s, 7 * s)
        .fill({ color: 0xdc2626 }).stroke({ color: 0xf59e0b, width: 2.0 });
      body.circle(0, -1 * s, 4.2 * s).fill({ color: 0xff6b2c });
      body.circle(0, -18 * s, 10.5 * s).fill({ color: 0xb91c1c }).stroke({ color: 0xf59e0b, width: 2.0 });
      body.poly([-6 * s, -25 * s, -13 * s, -34 * s, -3 * s, -26 * s]).fill({ color: 0xfde047 });
      body.poly([6 * s, -25 * s, 13 * s, -34 * s, 3 * s, -26 * s]).fill({ color: 0xfde047 });
      body.ellipse(-3.5 * s, -18 * s, 2.5 * s, 1.8 * s).fill({ color: 0xfef08a });
      body.ellipse(4.5 * s, -18 * s, 2.5 * s, 1.8 * s).fill({ color: 0xfef08a });

      flash.circle(0, -17 * s, 12 * s).fill({ color: 0xffffff });
      flash.roundRect(-12 * s, -10 * s, 24 * s, 20 * s, 7 * s).fill({ color: 0xffffff });
      break;
    }

    case 'energy_construct': {
      // Hovering dark-alloy sci-fi astral guardian with cyan reactor core & plasma blades
      body.poly([-13 * s, -12 * s, 13 * s, -12 * s, 10 * s, 11 * s, -10 * s, 11 * s])
        .fill({ color: 0x0f172a }).stroke({ color: 0x00f5ff, width: 2.2 });
      // Floating plasma arm-blades
      body.poly([-15 * s, -7 * s, -25 * s, -14 * s, -21 * s, 4 * s]).fill({ color: 0x00f5ff, alpha: 0.85 });
      body.poly([15 * s, -7 * s, 25 * s, -14 * s, 21 * s, 4 * s]).fill({ color: 0xc026d3, alpha: 0.85 });
      // Angular cyber head & visor
      body.poly([-10 * s, -15 * s, -7 * s, -28 * s, 7 * s, -28 * s, 10 * s, -15 * s])
        .fill({ color: 0x1e293b }).stroke({ color: 0x00f5ff, width: 2.0 });
      body.roundRect(-7 * s, -23 * s, 14 * s, 4 * s, 2 * s).fill({ color: 0x00f5ff });
      // Reactor core
      body.circle(0, -1 * s, 5 * s).fill({ color: 0x00f5ff });
      body.circle(0, -1 * s, 2.4 * s).fill({ color: 0xffffff });

      flash.roundRect(-14 * s, -28 * s, 28 * s, 39 * s, 6 * s).fill({ color: 0xffffff });
      break;
    }

    case 'laser_sentry': {
      // Hovering cyber security drone sphere with orbiting fins & blazing targeting laser eye!
      body.poly([-15 * s, -12 * s, -24 * s, -18 * s, -21 * s, -2 * s]).fill({ color: 0x334155 }).stroke({ color: 0xc026d3, width: 1.8 });
      body.poly([15 * s, -12 * s, 24 * s, -18 * s, 21 * s, -2 * s]).fill({ color: 0x334155 }).stroke({ color: 0x00f5ff, width: 1.8 });
      body.circle(0, -11 * s, 13.5 * s).fill({ color: 0x0f172a }).stroke({ color: 0x00f5ff, width: 2.4 });
      body.circle(0, -11 * s, 8.5 * s).stroke({ color: 0xc026d3, width: 1.6 });
      // Glowing laser optic lens
      body.circle(3 * s, -11 * s, 5.2 * s).fill({ color: 0xf43f5e });
      body.circle(3 * s, -11 * s, 2.4 * s).fill({ color: 0xffffff });

      flash.circle(0, -11 * s, 14.5 * s).fill({ color: 0xffffff });
      break;
    }

    case 'elemental_wyrm': {
      // Serpentine crystalline sapphire-cyan & gold winged wyrm
      body.poly([-9 * s, -12 * s, -30 * s, -26 * s, -24 * s, -4 * s, -9 * s, 2 * s])
        .fill({ color: 0x0369a1, alpha: 0.92 }).stroke({ color: 0x38bdf8, width: 2.0 });
      body.poly([9 * s, -12 * s, 30 * s, -26 * s, 24 * s, -4 * s, 9 * s, 2 * s])
        .fill({ color: 0x0369a1, alpha: 0.92 }).stroke({ color: 0x38bdf8, width: 2.0 });
      // Serpentine scaled body
      body.moveTo(-4 * s, 11 * s).quadraticCurveTo(-18 * s, 3 * s, 0, -10 * s)
        .stroke({ color: 0x0284c7, width: 11 * s, cap: 'round' });
      body.circle(0, -3 * s, 4.5 * s).fill({ color: 0x7dd3fc });
      body.circle(0, -19 * s, 11 * s).fill({ color: 0x0284c7 }).stroke({ color: 0x7dd3fc, width: 2.2 });
      // Crystalline ice-gold crest horns
      body.poly([-7 * s, -27 * s, -17 * s, -40 * s, -5 * s, -29 * s]).fill({ color: 0x38bdf8 });
      body.poly([7 * s, -27 * s, 17 * s, -40 * s, 5 * s, -29 * s]).fill({ color: 0x38bdf8 });
      body.ellipse(-4 * s, -19 * s, 2.5 * s, 1.8 * s).fill({ color: 0xfef08a });
      body.ellipse(5 * s, -19 * s, 2.5 * s, 1.8 * s).fill({ color: 0xfef08a });

      flash.circle(0, -19 * s, 12.5 * s).fill({ color: 0xffffff });
      flash.roundRect(-12 * s, -11 * s, 24 * s, 21 * s, 8 * s).fill({ color: 0xffffff });
      break;
    }

    case 'dragon_guard': {
      // Armored crimson draconian warrior with sweeping horns & fiery halberd
      body.roundRect(-13 * s, -9 * s, 26 * s, 20 * s, 6 * s).fill({ color: 0x991b1b }).stroke({ color: 0xf59e0b, width: 2.2 });
      body.circle(0, -19 * s, 12 * s).fill({ color: 0xb91c1c }).stroke({ color: 0xf59e0b, width: 2.0 });
      body.poly([-8 * s, -26 * s, -19 * s, -37 * s, -12 * s, -22 * s]).fill({ color: 0xf59e0b });
      body.poly([8 * s, -26 * s, 19 * s, -37 * s, 12 * s, -22 * s]).fill({ color: 0xf59e0b });
      body.ellipse(-4 * s, -19 * s, 2.8 * s, 1.8 * s).fill({ color: 0xfef08a });
      body.ellipse(5 * s, -19 * s, 2.8 * s, 1.8 * s).fill({ color: 0xfef08a });
      body.moveTo(14 * s, 10 * s).lineTo(18 * s, -26 * s).stroke({ color: 0x451a03, width: 3 * s });
      body.poly([18 * s, -31 * s, 27 * s, -20 * s, 18 * s, -14 * s]).fill({ color: 0xf59e0b });

      flash.circle(0, -18 * s, 13 * s).fill({ color: 0xffffff });
      flash.roundRect(-13 * s, -9 * s, 26 * s, 20 * s, 6 * s).fill({ color: 0xffffff });
      break;
    }

    case 'boss_goblin_king': {
      // Imposing Golden Goblin King Boss with royal crimson cape, giant jeweled crown, gold sack & war mace!
      // Overflowing treasure sack slung behind left side
      body.circle(-20 * s, 2 * s, 11 * s).fill({ color: 0xb45309 }).stroke({ color: 0xfbbf24, width: 2.2 });
      body.circle(-21 * s, -7 * s, 4.5 * s).fill({ color: 0xfde047 });
      body.circle(-16 * s, -5 * s, 3.5 * s).fill({ color: 0x34d399 });
      // Royal crimson cape behind
      body.poly([-20 * s, -16 * s, 20 * s, -16 * s, 27 * s, 15 * s, -27 * s, 15 * s])
        .fill({ color: 0x991b1b })
        .stroke({ color: 0xfbbf24, width: 2.6 });
      // Big rotund armored body
      body.roundRect(-16 * s, -12 * s, 32 * s, 25 * s, 9 * s)
        .fill({ color: 0x78350f })
        .stroke({ color: 0xfbbf24, width: 2.8 });
      body.circle(0, -2 * s, 5.5 * s).fill({ color: 0xfbbf24 });
      // Big goblin head + huge pointy ears
      body.poly([-14 * s, -22 * s, -30 * s, -29 * s, -13 * s, -14 * s]).fill({ color: 0x4d7c0f }).stroke({ color: 0xfbbf24, width: 1.8 });
      body.poly([14 * s, -22 * s, 30 * s, -29 * s, 13 * s, -14 * s]).fill({ color: 0x4d7c0f }).stroke({ color: 0xfbbf24, width: 1.8 });
      body.circle(0, -22 * s, 14.5 * s).fill({ color: 0x65a30d }).stroke({ color: 0x1a2e05, width: 2.2 });
      // Glowing greedy golden eyes
      body.ellipse(-5 * s, -22 * s, 3.2 * s, 2.2 * s).fill({ color: 0xfef08a });
      body.ellipse(6 * s, -22 * s, 3.2 * s, 2.2 * s).fill({ color: 0xfef08a });
      // Giant golden emerald crown!
      body.poly([-14 * s, -31 * s, -17 * s, -45 * s, -7 * s, -37 * s, 0, -49 * s, 7 * s, -37 * s, 17 * s, -45 * s, 14 * s, -31 * s])
        .fill({ color: 0xfbbf24 })
        .stroke({ color: 0x92400e, width: 2.2 });
      body.circle(0, -37 * s, 3.6 * s).fill({ color: 0x10b981 });
      // Giant golden spiked war mace
      body.moveTo(16 * s, 2 * s).lineTo(28 * s, -22 * s).stroke({ color: 0x78350f, width: 4.5 * s });
      body.circle(30 * s, -25 * s, 9.5 * s).fill({ color: 0xfbbf24 }).stroke({ color: 0x92400e, width: 2.2 });

      flash.circle(0, -21 * s, 16 * s).fill({ color: 0xffffff });
      flash.roundRect(-18 * s, -13 * s, 36 * s, 27 * s, 9 * s).fill({ color: 0xffffff });
      break;
    }

    case 'boss_death_lord': {
      // Towering Hooded Spectral Undead Reaper Lord with massive glowing purple-crimson Soul Scythe!
      body.poly([-24 * s, 16 * s, -17 * s, -16 * s, 0, -38 * s, 17 * s, -16 * s, 24 * s, 16 * s, 10 * s, 10 * s, 0, 18 * s, -10 * s, 10 * s])
        .fill({ color: 0x160a2e })
        .stroke({ color: 0xa855f7, width: 2.8 });
      // Spectral horned skull under deep hood
      body.circle(0, -22 * s, 11.5 * s).fill({ color: 0x07040d });
      body.circle(0, -21 * s, 8.5 * s).fill({ color: 0xe2e8f0, alpha: 0.92 });
      body.poly([-8 * s, -28 * s, -19 * s, -42 * s, -11 * s, -25 * s]).fill({ color: 0xc084fc });
      body.poly([8 * s, -28 * s, 19 * s, -42 * s, 11 * s, -25 * s]).fill({ color: 0xc084fc });
      // Piercing crimson-violet soul eyes
      body.circle(-3.5 * s, -22 * s, 2.5 * s).fill({ color: 0xf43f5e });
      body.circle(4 * s, -22 * s, 2.5 * s).fill({ color: 0xf43f5e });
      // Massive floating purple-crimson Soul Scythe!
      body.moveTo(18 * s, 16 * s).lineTo(25 * s, -34 * s).stroke({ color: 0x334155, width: 4.5 * s, cap: 'round' });
      body.poly([25 * s, -34 * s, 5 * s, -44 * s, -12 * s, -34 * s, 6 * s, -33 * s, 21 * s, -25 * s])
        .fill({ color: 0xa855f7, alpha: 0.92 })
        .stroke({ color: 0xf43f5e, width: 2.4 });
      body.moveTo(22 * s, -33 * s).quadraticCurveTo(4 * s, -40 * s, -10 * s, -34 * s)
        .stroke({ color: 0xffffff, width: 1.8 });

      flash.poly([-22 * s, 15 * s, -16 * s, -16 * s, 0, -37 * s, 16 * s, -16 * s, 22 * s, 15 * s]).fill({ color: 0xffffff });
      break;
    }

    case 'boss_storm_titan': {
      // Massive Armored Thunder Colossus with crackling lightning shoulders & storm gauntlets!
      body.roundRect(-20 * s, -15 * s, 40 * s, 30 * s, 8 * s)
        .fill({ color: 0x1e1b4b })
        .stroke({ color: 0xfacc15, width: 3.0 });
      // Colossal winged thunder shoulder pauldrons
      body.poly([-18 * s, -18 * s, -36 * s, -28 * s, -32 * s, -4 * s, -18 * s, -2 * s])
        .fill({ color: 0x312e81 }).stroke({ color: 0xfacc15, width: 2.6 });
      body.poly([18 * s, -18 * s, 36 * s, -28 * s, 32 * s, -4 * s, 18 * s, -2 * s])
        .fill({ color: 0x312e81 }).stroke({ color: 0xfacc15, width: 2.6 });
      // Crackling electric arcs on shoulders & chest core
      body.moveTo(-31 * s, -22 * s).lineTo(-22 * s, -13 * s).lineTo(-27 * s, -9 * s).lineTo(-20 * s, -4 * s)
        .stroke({ color: 0xfef08a, width: 2.6 });
      body.moveTo(31 * s, -22 * s).lineTo(22 * s, -13 * s).lineTo(27 * s, -9 * s).lineTo(20 * s, -4 * s)
        .stroke({ color: 0xfef08a, width: 2.6 });
      body.circle(0, -2 * s, 7.5 * s).fill({ color: 0x818cf8 }).stroke({ color: 0xfef08a, width: 2.2 });
      body.circle(0, -2 * s, 3.6 * s).fill({ color: 0xffffff });
      // Horned Storm-God Crown Helm
      body.circle(0, -26 * s, 13.5 * s).fill({ color: 0x312e81 }).stroke({ color: 0xfacc15, width: 2.4 });
      body.poly([-11 * s, -32 * s, -25 * s, -46 * s, -16 * s, -28 * s]).fill({ color: 0xfacc15 });
      body.poly([11 * s, -32 * s, 25 * s, -46 * s, 16 * s, -28 * s]).fill({ color: 0xfacc15 });
      body.roundRect(-8 * s, -28 * s, 16 * s, 4.5 * s, 2 * s).fill({ color: 0xfef08a });

      flash.roundRect(-22 * s, -38 * s, 44 * s, 53 * s, 8 * s).fill({ color: 0xffffff });
      break;
    }

    case 'boss_sword_guardian': {
      // Ethereal Jade-Gold Spectral Swordsman with flowing immortal robes & orbiting spectral swords!
      // Glowing jade Bagua halo behind back
      body.circle(0, -18 * s, 25 * s).stroke({ color: 0x2dd4bf, width: 2.8, alpha: 0.78 });
      body.circle(0, -18 * s, 19 * s).stroke({ color: 0xfde047, width: 1.8, alpha: 0.72 });
      // 4 spectral flying swords hovering at cardinal diagonals!
      for (const [sx, sy] of [[-26, -34], [26, -34], [-28, 2], [28, 2]]) {
        body.poly([sx * s, (sy - 12) * s, (sx + 3.5) * s, sy * s, sx * s, (sy + 10) * s, (sx - 3.5) * s, sy * s])
          .fill({ color: 0x2dd4bf, alpha: 0.92 }).stroke({ color: 0xffffff, width: 1.4 });
      }
      // Flowing white-jade oriental immortal robes
      body.poly([-15 * s, -14 * s, 15 * s, -14 * s, 21 * s, 16 * s, -21 * s, 16 * s])
        .fill({ color: 0x0f766e }).stroke({ color: 0xfde047, width: 2.4 });
      body.moveTo(-10 * s, -14 * s).lineTo(9 * s, 12 * s).stroke({ color: 0xfde047, width: 2.6 });
      // Head + ornate jade-gold celestial crown
      body.circle(0, -24 * s, 11.5 * s).fill({ color: 0xccfbf1 }).stroke({ color: 0x0f766e, width: 2.0 });
      body.poly([0, -45 * s, 6 * s, -33 * s, 0, -30 * s, -6 * s, -33 * s]).fill({ color: 0x2dd4bf }).stroke({ color: 0xfde047, width: 1.8 });
      body.moveTo(-18 * s, -33 * s).lineTo(18 * s, -33 * s).stroke({ color: 0xfde047, width: 2.6 });
      body.ellipse(-4 * s, -24 * s, 2.6 * s, 1.8 * s).fill({ color: 0xfde047 });
      body.ellipse(4.5 * s, -24 * s, 2.6 * s, 1.8 * s).fill({ color: 0xfde047 });

      flash.circle(0, -22 * s, 14 * s).fill({ color: 0xffffff });
      flash.poly([-18 * s, -14 * s, 18 * s, -14 * s, 22 * s, 16 * s, -22 * s, 16 * s]).fill({ color: 0xffffff });
      break;
    }

    case 'boss_astral_mech': {
      // Towering Sci-Fi Cyber Guardian Mech with cyan-magenta holographic thrusters & blazing laser core!
      // Dual holographic cyber wing thrusters!
      body.poly([-17 * s, -14 * s, -44 * s, -30 * s, -36 * s, -8 * s, -18 * s, -2 * s])
        .fill({ color: 0x00f5ff, alpha: 0.72 }).stroke({ color: 0xffffff, width: 2.0 });
      body.poly([17 * s, -14 * s, 44 * s, -30 * s, 36 * s, -8 * s, 18 * s, -2 * s])
        .fill({ color: 0xc026d3, alpha: 0.72 }).stroke({ color: 0xffffff, width: 2.0 });
      // Sleek titanium armored mech chassis
      body.poly([-20 * s, -16 * s, 20 * s, -16 * s, 16 * s, 16 * s, -16 * s, 16 * s])
        .fill({ color: 0x0f172a }).stroke({ color: 0x00f5ff, width: 2.8 });
      // Twin plasma cannon shoulders
      body.roundRect(-29 * s, -12 * s, 11 * s, 22 * s, 4 * s).fill({ color: 0x1e293b }).stroke({ color: 0x00f5ff, width: 2.0 });
      body.roundRect(18 * s, -12 * s, 11 * s, 22 * s, 4 * s).fill({ color: 0x1e293b }).stroke({ color: 0xc026d3, width: 2.0 });
      // Blazing cyber plasma core!
      body.circle(0, -2 * s, 8.5 * s).fill({ color: 0x00f5ff, alpha: 0.9 });
      body.circle(0, -2 * s, 4.5 * s).fill({ color: 0xffffff });
      // Futuristic cyber head & neon wrap-around visor
      body.roundRect(-13 * s, -35 * s, 26 * s, 18 * s, 8 * s).fill({ color: 0x1e293b }).stroke({ color: 0xc026d3, width: 2.2 });
      body.roundRect(-10 * s, -28 * s, 20 * s, 5.5 * s, 2.5 * s).fill({ color: 0x00f5ff });
      body.roundRect(-7 * s, -26.5 * s, 14 * s, 2.2 * s, 1 * s).fill({ color: 0xffffff });

      flash.roundRect(-21 * s, -35 * s, 42 * s, 51 * s, 8 * s).fill({ color: 0xffffff });
      break;
    }

    case 'boss_crimson_dragon': {
      // EPIC HORNED CRIMSON ANCIENT DRAGON BOSS!
      // Sweeping articulated dragon wings (animated in syncEnemies!)
      if (wingLeft && wingRight) {
        const drawBossWing = (g: Graphics, dir: -1 | 1) => {
          g.poly([
            0, -4 * s,
            dir * 22 * s, -28 * s,
            dir * 52 * s, -32 * s,
            dir * 45 * s, -6 * s,
            dir * 54 * s, 10 * s,
            dir * 32 * s, 12 * s,
            dir * 26 * s, 24 * s,
            dir * 12 * s, 12 * s,
            0, 10 * s,
          ])
            .fill({ color: 0x7f1d1d, alpha: 0.96 })
            .stroke({ color: 0xf59e0b, width: 2.8 });
          g.poly([
            dir * 5 * s, -2 * s,
            dir * 23 * s, -20 * s,
            dir * 42 * s, -22 * s,
            dir * 34 * s, 2 * s,
            dir * 18 * s, 8 * s,
          ]).fill({ color: 0xff4d1a, alpha: 0.52 });
          g.moveTo(0, -4 * s)
            .lineTo(dir * 22 * s, -28 * s)
            .lineTo(dir * 52 * s, -32 * s)
            .stroke({ color: 0xfde047, width: 3.2, cap: 'round' });
        };
        drawBossWing(wingLeft, -1);
        drawBossWing(wingRight, 1);
      }

      // Armored dragon tail curling behind
      body.moveTo(-8 * s, 10 * s)
        .quadraticCurveTo(-28 * s, 18 * s, -34 * s, 4 * s)
        .stroke({ color: 0x991b1b, width: 6.5 * s, cap: 'round' });
      body.poly([-34 * s, 4 * s, -41 * s, -2 * s, -31 * s, -2 * s]).fill({ color: 0xf59e0b });

      // Massive armored dragon torso + blazing magma core!
      body.roundRect(-19 * s, -15 * s, 38 * s, 30 * s, 11 * s)
        .fill({ color: 0x991b1b })
        .stroke({ color: 0xf59e0b, width: 2.8 });
      // Golden dragon belly plates
      body.poly([-11 * s, -10 * s, 11 * s, -10 * s, 8 * s, 12 * s, -8 * s, 12 * s])
        .fill({ color: 0xb45309 });
      // Blazing crimson-gold lava chest core
      body.poly([0, -9 * s, 7 * s, 0, 0, 9 * s, -7 * s, 0]).fill({ color: 0xff6b2c });
      body.circle(0, 0, 3.8 * s).fill({ color: 0xfef08a });

      // Ferocious horned crimson dragon head!
      body.poly([
        -15 * s, -24 * s,
        -11 * s, -35 * s,
        0, -38 * s,
        11 * s, -35 * s,
        15 * s, -24 * s,
        11 * s, -12 * s,
        0, -9 * s,
        -11 * s, -12 * s,
      ])
        .fill({ color: 0xb91c1c })
        .stroke({ color: 0xf59e0b, width: 2.4 });
      // Twin massive sweeping obsidian-gold dragon horns!
      body.poly([-10 * s, -33 * s, -29 * s, -52 * s, -21 * s, -33 * s, -14 * s, -26 * s])
        .fill({ color: 0x451a03 })
        .stroke({ color: 0xfde047, width: 2.4 });
      body.poly([10 * s, -33 * s, 29 * s, -52 * s, 21 * s, -33 * s, 14 * s, -26 * s])
        .fill({ color: 0x451a03 })
        .stroke({ color: 0xfde047, width: 2.4 });
      // Glowing magma dragon eyes + white fangs!
      body.poly([-9 * s, -26 * s, -3 * s, -23 * s, -8 * s, -21 * s]).fill({ color: 0xfef08a });
      body.poly([9 * s, -26 * s, 3 * s, -23 * s, 8 * s, -21 * s]).fill({ color: 0xfef08a });
      body.poly([-6 * s, -14 * s, -4 * s, -9 * s, -2 * s, -14 * s]).fill({ color: 0xffffff });
      body.poly([6 * s, -14 * s, 4 * s, -9 * s, 2 * s, -14 * s]).fill({ color: 0xffffff });

      flash.circle(0, -24 * s, 17 * s).fill({ color: 0xffffff });
      flash.roundRect(-20 * s, -16 * s, 40 * s, 32 * s, 11 * s).fill({ color: 0xffffff });
      break;
    }

    case 'training_dummy': {
      // Ornate Dragon-Crested Safe Town Training Dummy (wobbles crisply on hit!)
      // Stone base pedestal & timber crossbeam
      body.ellipse(0, 12 * s, 14 * s, 6 * s).fill({ color: 0x475569 }).stroke({ color: 0x1e293b, width: 1.8 });
      body.moveTo(0, 11 * s).lineTo(0, -26 * s).stroke({ color: 0x78350f, width: 5.5 * s, cap: 'round' });
      body.moveTo(-19 * s, -12 * s).lineTo(19 * s, -12 * s).stroke({ color: 0x78350f, width: 4.5 * s, cap: 'round' });
      // Crimson-gold quilted armor torso with golden bullseye target crest
      body.roundRect(-12 * s, -19 * s, 24 * s, 23 * s, 6 * s)
        .fill({ color: 0x991b1b })
        .stroke({ color: 0xfbbf24, width: 2.2 });
      body.circle(0, -7 * s, 6.5 * s).fill({ color: 0xfef3c7 }).stroke({ color: 0xf59e0b, width: 1.8 });
      body.circle(0, -7 * s, 3.0 * s).fill({ color: 0xef4444 });
      // Straw head wearing horned golden dragon-crest practice helmet!
      body.circle(0, -28 * s, 10 * s).fill({ color: 0xfde68a }).stroke({ color: 0x92400e, width: 1.8 });
      body.arc(0, -29 * s, 10.6 * s, Math.PI, 0).fill({ color: 0xb45309 }).stroke({ color: 0xfbbf24, width: 1.8 });
      body.poly([-7 * s, -35 * s, -15 * s, -45 * s, -10 * s, -34 * s]).fill({ color: 0xfde047 });
      body.poly([7 * s, -35 * s, 15 * s, -45 * s, 10 * s, -34 * s]).fill({ color: 0xfde047 });

      flash.roundRect(-13 * s, -38 * s, 26 * s, 46 * s, 7 * s).fill({ color: 0xffffff });
      break;
    }
  }
}

/* ============================================================================
 * World-Space Mini Loot Icon Builder
 * ============================================================================ */

function drawLootIcon(g: Graphics, drop: LootDropEntity): void {
  g.clear();
  const cfg = RARITY_CONFIG[drop.rarity];
  const col = drop.item?.visual.glowColor ?? cfg.colorInt;
  const pri = drop.item?.visual.primaryColor ?? cfg.colorInt;

  switch (drop.kind) {
    case 'gold': {
      // Gleaming coin stack
      g.ellipse(0, 3, 7, 3.5).fill({ color: 0xd97706 }).stroke({ color: 0xfef08a, width: 1.2 });
      g.ellipse(0, 0, 7, 3.5).fill({ color: 0xfbbf24 }).stroke({ color: 0xfef08a, width: 1.2 });
      g.ellipse(0, -3, 6.5, 3.2).fill({ color: 0xfde047 });
      return;
    }
    case 'health_orb': {
      // Glossy ruby healing orb
      g.circle(0, 0, 8.5).fill({ color: 0xe11d48 }).stroke({ color: 0xfda4af, width: 1.6 });
      g.circle(-2.5, -2.5, 3).fill({ color: 0xffffff, alpha: 0.85 });
      return;
    }
    case 'darkgold_shard': {
      // Radiant darkgold shard crystal
      g.poly([0, -12, 8, -2, 4, 10, -4, 10, -8, -2])
        .fill({ color: 0xf59e0b })
        .stroke({ color: 0x7c2d12, width: 2.0 });
      g.poly([0, -8, 4, -1, 0, 6, -4, -1]).fill({ color: 0xfef08a });
      return;
    }
    case 'chapter_sigil': {
      g.circle(0, 0, 9.5).fill({ color: 0x1e1b4b }).stroke({ color: col, width: 2.2 });
      g.poly([0, -6, 5, 0, 0, 6, -5, 0]).fill({ color: 0xfde047 });
      return;
    }
    case 'dragon_chest': {
      // Glittering Golden Dragon Treasure Chest with horned corner clasps & ruby core!
      g.roundRect(-14, -10, 28, 20, 4).fill({ color: 0x78350f }).stroke({ color: 0xfbbf24, width: 2.6 });
      g.roundRect(-14, -10, 28, 8, 3).fill({ color: 0xb45309 }).stroke({ color: 0xfde047, width: 1.6 });
      g.roundRect(-14, -3, 28, 4.5, 1.5).fill({ color: 0xfbbf24 });
      // Dragon horn clasps on lid corners
      g.poly([-12, -9, -18, -16, -9, -11]).fill({ color: 0xfde047 });
      g.poly([12, -9, 18, -16, 9, -11]).fill({ color: 0xfde047 });
      // Blazing ruby center lock gem
      g.poly([0, -5, 4.5, 0, 0, 5, -4.5, 0]).fill({ color: 0xf43f5e }).stroke({ color: 0xffffff, width: 1.3 });
      return;
    }
    case 'item': {
      const slot: EquipSlot = drop.item?.slot ?? 'weapon';
      // Crisp dark outline plate behind item silhouette so it pops on any stone floor
      g.circle(0, 0, 11).fill({ color: 0x090d16, alpha: 0.72 }).stroke({ color: cfg.colorInt, width: 1.8 });

      switch (slot) {
        case 'weapon': {
          // Mini glowing diagonal blade / lightsaber
          g.moveTo(-7, 7).lineTo(7, -7).stroke({ color: col, width: 4.5, cap: 'round' });
          g.moveTo(-5, 5).lineTo(6, -6).stroke({ color: 0xffffff, width: 1.8, cap: 'round' });
          g.moveTo(-7, 2).lineTo(-2, 7).stroke({ color: 0xfbbf24, width: 2.2 });
          break;
        }
        case 'offhand': {
          g.poly([0, -8, 7, -4, 6, 4, 0, 8, -6, 4, -7, -4])
            .fill({ color: pri })
            .stroke({ color: col, width: 1.6 });
          break;
        }
        case 'helmet': {
          g.arc(0, 1, 7, Math.PI, 0).fill({ color: pri }).stroke({ color: col, width: 1.6 });
          g.poly([-6, -3, -10, -9, -3, -5]).fill({ color: 0xfde047 });
          g.poly([6, -3, 10, -9, 3, -5]).fill({ color: 0xfde047 });
          break;
        }
        case 'armor': {
          g.poly([-8, -6, 8, -6, 6, 7, -6, 7]).fill({ color: pri }).stroke({ color: col, width: 1.6 });
          g.circle(0, -1, 2.5).fill({ color: col });
          break;
        }
        case 'boots': {
          g.roundRect(-6, -6, 6, 11, 2).fill({ color: pri }).stroke({ color: col, width: 1.4 });
          g.roundRect(-6, 1, 12, 5, 2).fill({ color: col });
          break;
        }
        case 'wings': {
          g.poly([0, 0, -9, -8, -8, 3, -2, 5]).fill({ color: col });
          g.poly([0, 0, 9, -8, 8, 3, 2, 5]).fill({ color: col });
          break;
        }
        case 'ring': {
          g.circle(0, 1, 6).stroke({ color: 0xfbbf24, width: 2.4 });
          g.circle(0, -5, 2.6).fill({ color: col });
          break;
        }
        case 'necklace': {
          g.arc(0, -3, 6.5, 0.2, Math.PI - 0.2).stroke({ color: 0xfde047, width: 1.6 });
          g.poly([0, 1, 4, 5, 0, 9, -4, 5]).fill({ color: col });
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

    this.arenaRuneRing = new Sprite(atlas.ringGlow);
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
    const floorBase = isTown ? 0x2a241f : isEndless ? 0x131026 : chapter.floorColor;
    const wallBase = isTown ? 0x4b3f34 : isEndless ? 0x261d4a : chapter.wallColor;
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
    g.rect(-180, -180, w + 360, h + 360).fill({ color: darkenHex(floorBase, 0.35) });

    // 2. Tiled 2.5D stone floor with deterministic slab variation, grout & subtle cracks
    g.rect(0, 0, w, h).fill({ color: darkenHex(floorBase, 0.72) });
    const cols = Math.ceil(w / TILE_SIZE);
    const rows = Math.ceil(h / TILE_SIZE);

    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        const px = tx * TILE_SIZE;
        const py = ty * TILE_SIZE;
        const tw = Math.min(TILE_SIZE - 2, w - px - 2);
        const th = Math.min(TILE_SIZE - 2, h - py - 2);
        if (tw <= 4 || th <= 4) continue;

        const rnd = hash2D(tx + room.index * 31, ty + chapter.index * 17);
        const shade = 0.88 + rnd * 0.24;
        const tileCol = shade >= 1 ? lightenHex(floorBase, (shade - 1) * 0.45) : darkenHex(floorBase, shade);

        g.roundRect(px + 1, py + 1, tw, th, 4).fill({ color: tileCol });
        // Crisp top-left stone bevel highlight
        g.moveTo(px + 4, py + 2.5)
          .lineTo(px + tw - 2, py + 2.5)
          .stroke({ color: lightenHex(floorBase, 0.14), width: 1.2, alpha: 0.45 });

        // Chapter-specific carved floor motifs (drawn once on loadRoom, zero per-frame cost!)
        if (!isTown && !isEndless) {
          if (chapterId === 'ch1_goblin_mine' && rnd > 0.86) {
            // Sparkling gold ore glints in mine stone
            g.poly([px + 26, py + 22, px + 34, py + 26, px + 28, py + 34, px + 22, py + 28]).fill({
              color: 0xfbbf24,
              alpha: 0.42,
            });
          } else if (chapterId === 'ch2_undead_crypt' && rnd > 0.8) {
            // Deep crypt flagstone fractures
            g.moveTo(px + 12, py + 14)
              .lineTo(px + 30, py + 32)
              .lineTo(px + 48, py + 24)
              .stroke({ color: 0x090d1a, width: 1.8, alpha: 0.78 });
          } else if (chapterId === 'ch3_thunder_volcano' && rnd > 0.84) {
            // Glowing magma fissures splitting dark volcanic basalt!
            g.moveTo(px + 10, py + 18)
              .lineTo(px + 28, py + 30)
              .lineTo(px + 50, py + 22)
              .stroke({ color: 0xff5a1f, width: 2.8, alpha: 0.56 });
            g.moveTo(px + 14, py + 20)
              .lineTo(px + 28, py + 30)
              .lineTo(px + 46, py + 24)
              .stroke({ color: 0xfde047, width: 1.1, alpha: 0.72 });
          } else if (chapterId === 'ch4_astral_ruins' && (rnd < 0.16 || (tx + ty) % 5 === 0)) {
            // Luminous cyan & magenta sci-fi circuit pathways inlaid into ancient stone!
            const circuitCol = (tx + ty) % 2 === 0 ? 0x00f5ff : 0xc026d3;
            g.moveTo(px + 8, py + 32)
              .lineTo(px + 26, py + 32)
              .lineTo(px + 36, py + 20)
              .lineTo(px + 56, py + 20)
              .stroke({ color: circuitCol, width: 1.8, alpha: 0.44 });
            g.circle(px + 36, py + 20, 3.2).fill({ color: circuitCol, alpha: 0.65 });
          } else if (chapterId === 'ch5_dragon_sanctum' && (rnd < 0.12 || (tx % 4 === 0 && ty % 4 === 0))) {
            // Gilded obsidian dragon-sanctum floor trim
            g.roundRect(px + 12, py + 12, 38, 38, 5).stroke({ color: 0xf59e0b, width: 1.3, alpha: 0.3 });
            g.circle(px + 31, py + 31, 4).fill({ color: 0xff4d1a, alpha: 0.35 });
          } else if (rnd > 0.84) {
            g.moveTo(px + 14, py + 16)
              .lineTo(px + 28, py + 28)
              .lineTo(px + 38, py + 24)
              .stroke({ color: darkenHex(floorBase, 0.42), width: 1.5, alpha: 0.7 });
          }
        } else if (isEndless && (tx + ty) % 4 === 0) {
          g.roundRect(px + 16, py + 16, 30, 30, 6).stroke({ color: 0x818cf8, width: 1.1, alpha: 0.22 });
        }
      }
    }

    // 3. Soft wall-cast floor shadow around perimeter for true 2.5D depth
    g.rect(WALL_SIDE_THICK, WALL_TOP_THICK, w - WALL_SIDE_THICK * 2, 22).fill({ color: 0x05070e, alpha: 0.36 });
    g.rect(WALL_SIDE_THICK, WALL_TOP_THICK, 14, h - WALL_TOP_THICK - WALL_BOTTOM_THICK).fill({ color: 0x05070e, alpha: 0.22 });
    g.rect(w - WALL_SIDE_THICK - 14, WALL_TOP_THICK, 14, h - WALL_TOP_THICK - WALL_BOTTOM_THICK).fill({ color: 0x05070e, alpha: 0.22 });

    // 4. 2.5D Thick Dungeon Walls (front masonry face + dark top parapet)
    const wallTopCap = darkenHex(wallBase, 0.56);
    const wallLip = lightenHex(wallBase, 0.18);

    // North wall (tallest 2.5D front face!)
    g.rect(0, 0, w, 18).fill({ color: wallTopCap });
    g.rect(0, 18, w, WALL_TOP_THICK - 18).fill({ color: wallBase });
    g.moveTo(0, 18).lineTo(w, 18).stroke({ color: wallLip, width: 2.2 });
    g.moveTo(0, WALL_TOP_THICK).lineTo(w, WALL_TOP_THICK).stroke({ color: 0x070a12, width: 3 });

    // North wall masonry brick lines
    for (let bx = 0; bx < w; bx += 58) {
      g.moveTo(bx, 18).lineTo(bx, WALL_TOP_THICK).stroke({ color: darkenHex(wallBase, 0.55), width: 1.6 });
    }
    g.moveTo(0, 35).lineTo(w, 35).stroke({ color: darkenHex(wallBase, 0.55), width: 1.4 });

    // South wall
    g.rect(0, h - WALL_BOTTOM_THICK, w, WALL_BOTTOM_THICK).fill({ color: wallTopCap });
    g.rect(0, h - WALL_BOTTOM_THICK, w, 10).fill({ color: wallBase });
    g.moveTo(0, h - WALL_BOTTOM_THICK).lineTo(w, h - WALL_BOTTOM_THICK).stroke({ color: wallLip, width: 2 });

    // West & East walls
    g.rect(0, 0, WALL_SIDE_THICK, h).fill({ color: wallTopCap });
    g.rect(WALL_SIDE_THICK - 10, WALL_TOP_THICK, 10, h - WALL_TOP_THICK - WALL_BOTTOM_THICK).fill({ color: wallBase });
    g.moveTo(WALL_SIDE_THICK, WALL_TOP_THICK)
      .lineTo(WALL_SIDE_THICK, h - WALL_BOTTOM_THICK)
      .stroke({ color: wallLip, width: 1.8 });

    g.rect(w - WALL_SIDE_THICK, 0, WALL_SIDE_THICK, h).fill({ color: wallTopCap });
    g.rect(w - WALL_SIDE_THICK, WALL_TOP_THICK, 10, h - WALL_TOP_THICK - WALL_BOTTOM_THICK).fill({ color: wallBase });
    g.moveTo(w - WALL_SIDE_THICK, WALL_TOP_THICK)
      .lineTo(w - WALL_SIDE_THICK, h - WALL_BOTTOM_THICK)
      .stroke({ color: wallLip, width: 1.8 });

    // 5. Chapter Ambient Wall/Corner Motifs + Special Room Center Landmarks
    const cx = w * 0.5;
    const cy = h * 0.52;
    const d = this.roomDecorGfx;

    if (!isTown && !isEndless) {
      if (chapterId === 'ch1_goblin_mine') {
        // Warm timber mine support beams framing the corners
        for (const bx of [WALL_SIDE_THICK + 18, w - WALL_SIDE_THICK - 34]) {
          d.roundRect(bx, WALL_TOP_THICK - 6, 16, 42, 3).fill({ color: 0x5c3a21 }).stroke({ color: 0x92400e, width: 1.8 });
          d.roundRect(bx, h - WALL_BOTTOM_THICK - 36, 16, 38, 3).fill({ color: 0x5c3a21 }).stroke({ color: 0x92400e, width: 1.8 });
        }
      } else if (chapterId === 'ch4_astral_ruins') {
        // Glowing cyber energy conduits framing the room perimeter
        d.roundRect(WALL_SIDE_THICK + 16, WALL_TOP_THICK + 16, w - WALL_SIDE_THICK * 2 - 32, h - WALL_TOP_THICK - WALL_BOTTOM_THICK - 32, 14)
          .stroke({ color: 0x00f5ff, width: 2.0, alpha: 0.28 });
        for (const [ox, oy] of [
          [WALL_SIDE_THICK + 56, WALL_TOP_THICK + 56],
          [w - WALL_SIDE_THICK - 56, WALL_TOP_THICK + 56],
          [WALL_SIDE_THICK + 56, h - WALL_BOTTOM_THICK - 56],
          [w - WALL_SIDE_THICK - 56, h - WALL_BOTTOM_THICK - 56],
        ]) {
          d.poly([ox, oy - 18, ox + 14, oy, ox, oy + 18, ox - 14, oy])
            .fill({ color: 0x0f172a }).stroke({ color: 0x00f5ff, width: 2.2, alpha: 0.85 });
          d.circle(ox, oy, 4.5).fill({ color: 0xc026d3, alpha: 0.9 });
        }
      } else if (chapterId === 'ch5_dragon_sanctum') {
        // Crimson-and-gold Dragon Sanctum grand aisle mosaic
        d.roundRect(cx - 190, cy - 125, 380, 250, 20)
          .stroke({ color: 0xf59e0b, width: 2.2, alpha: 0.32 });
        // Stylized crimson dragon-wing floor emblem
        d.poly([cx, cy - 72, cx + 68, cy - 22, cx + 115, cy - 58, cx + 82, cy + 28, cx, cy + 68, cx - 82, cy + 28, cx - 115, cy - 58, cx - 68, cy - 22])
          .fill({ color: 0x7f1d1d, alpha: 0.24 })
          .stroke({ color: 0xff4d1a, width: 2.0, alpha: 0.36 });
      }
    }

    if (room.type === 'endless_arena') {
      // Dramatic Void-Indigo & Royal Gold Circular Abyssal Colosseum!
      const arenaR = Math.min(w, h) * 0.37;
      d.circle(cx, cy, arenaR).fill({ color: 0x1a1438, alpha: 0.65 }).stroke({ color: 0xf59e0b, width: 4, alpha: 0.65 });
      d.circle(cx, cy, arenaR * 0.78).stroke({ color: 0xc084fc, width: 2.4, alpha: 0.55 });
      d.circle(cx, cy, arenaR * 0.44).stroke({ color: 0xfbbf24, width: 2.2, alpha: 0.5 });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TWO_PI;
        d.moveTo(cx + Math.cos(a) * arenaR * 0.44, cy + Math.sin(a) * arenaR * 0.44)
          .lineTo(cx + Math.cos(a) * arenaR, cy + Math.sin(a) * arenaR)
          .stroke({ color: i % 2 === 0 ? 0xf59e0b : 0xa855f7, width: 1.8, alpha: 0.35 });
      }
      this.arenaRuneRing.visible = true;
      this.arenaRuneRing.position.set(cx, cy);
      this.arenaRuneRing.tint = 0xc084fc;
      this.arenaRuneRing.scale.set((arenaR * 2) / 108);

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
      d.circle(cx, cy, 165).stroke({ color: runeCol, width: 3.5, alpha: 0.42 });
      d.circle(cx, cy, 132).stroke({ color: 0xfbbf24, width: 2.0, alpha: 0.36 });
      d.circle(cx, cy, 76).stroke({ color: runeCol, width: 2.5, alpha: 0.46 });
      // Octagram boss arena geometry
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TWO_PI;
        d.moveTo(cx + Math.cos(a) * 76, cy + Math.sin(a) * 76)
          .lineTo(cx + Math.cos(a) * 165, cy + Math.sin(a) * 165)
          .stroke({ color: runeCol, width: 2, alpha: 0.35 });
      }
      this.arenaRuneRing.visible = true;
      this.arenaRuneRing.position.set(cx, cy);
      this.arenaRuneRing.tint = runeCol;
      this.arenaRuneRing.scale.set(2.9);

      this.arenaRuneGlow.visible = true;
      this.arenaRuneGlow.position.set(cx, cy);
      this.arenaRuneGlow.tint = runeCol;
      this.arenaRuneGlow.scale.set(2.6);
    } else if (room.type === 'treasure') {
      // Royal crimson-gold carpet & glittering interactive Treasure Chest dais!
      d.roundRect(cx - 135, cy - 88, 270, 176, 16)
        .fill({ color: 0x450a0a, alpha: 0.68 })
        .stroke({ color: 0xfbbf24, width: 3, alpha: 0.78 });
      d.circle(cx, cy, 68).fill({ color: 0x78350f, alpha: 0.5 }).stroke({ color: 0xfde047, width: 2.6, alpha: 0.85 });
      this.treasureGlow.visible = true;
      this.treasureGlow.position.set(cx, cy);
      this.treasureGlow.tint = 0xfbbf24;
      this.treasureGlow.scale.set(1.75);
      this.treasureStar.visible = !room.chestOpened;
      this.treasureStar.position.set(cx, cy - 12);
      this.treasureStar.scale.set(0.62);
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
      chestLabel.position.set(cx, cy - 52);
      this.roomLabelLayer.addChild(chestLabel);
    } else if (room.type === 'elite') {
      d.circle(cx, cy, 118).stroke({ color: 0xc084fc, width: 2.5, alpha: 0.32 });
      d.circle(cx, cy, 88).stroke({ color: 0xfbbf24, width: 1.6, alpha: 0.26 });
      this.arenaRuneRing.visible = true;
      this.arenaRuneRing.position.set(cx, cy);
      this.arenaRuneRing.tint = 0xc084fc;
      this.arenaRuneRing.scale.set(2.1);
    } else if (room.type === 'town') {
      this.buildTownSquareDecor(w, h, townStationOverrides);
    } else if (room.type === 'start') {
      d.circle(cx, cy, 74).stroke({ color: 0x38bdf8, width: 2.2, alpha: 0.3 });
      this.arenaRuneGlow.visible = true;
      this.arenaRuneGlow.position.set(cx, cy);
      this.arenaRuneGlow.tint = 0x38bdf8;
      this.arenaRuneGlow.scale.set(1.3);
    }

    // 6. Wall Torches / Chapter Braziers / Cyber Obelisks with animated flickering additive halos
    const torchPositions: Array<[number, number]> = [
      [w * 0.22, WALL_TOP_THICK - 10],
      [w * 0.38, WALL_TOP_THICK - 10],
      [w * 0.62, WALL_TOP_THICK - 10],
      [w * 0.78, WALL_TOP_THICK - 10],
      [WALL_SIDE_THICK - 4, h * 0.26],
      [WALL_SIDE_THICK - 4, h * 0.74],
      [w - WALL_SIDE_THICK + 4, h * 0.26],
      [w - WALL_SIDE_THICK + 4, h * 0.74],
    ];
    const torchColor = isTown
      ? 0xffb347
      : isEndless
        ? 0xc084fc
        : chapterId === 'ch2_undead_crypt'
          ? 0x38bdf8
          : chapterId === 'ch3_thunder_volcano'
            ? 0x818cf8
            : chapterId === 'ch4_astral_ruins'
              ? 0x00f5ff
              : chapterId === 'ch5_dragon_sanctum'
                ? 0xff4d1a
                : 0xff922b;

    for (let i = 0; i < torchPositions.length; i++) {
      const [tx, ty] = torchPositions[i];
      // Iron wall sconce
      d.roundRect(tx - 4, ty - 4, 8, 12, 2).fill({ color: 0x1e293b }).stroke({ color: 0x64748b, width: 1.2 });

      const halo = new Sprite(this.atlas.softGlow);
      halo.anchor.set(0.5);
      halo.blendMode = 'add';
      halo.tint = torchColor;
      halo.position.set(tx, ty - 4);
      halo.scale.set(1.75);
      halo.alpha = 0.42;

      const flame = new Sprite(this.atlas.star);
      flame.anchor.set(0.5);
      flame.blendMode = 'add';
      flame.tint = torchColor === 0xff922b ? 0xfef08a : 0xe0f2fe;
      flame.position.set(tx, ty - 6);
      flame.scale.set(0.32);

      this.torchLayer.addChild(halo, flame);
      this.torches.push({
        halo,
        flame,
        phase: i * 1.37,
        baseScale: 1.75,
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

    // Warm royal sandstone plaza walkways & central gilded compass medallion
    d.roundRect(cx - 56, WALL_TOP_THICK + 20, 112, h - WALL_TOP_THICK - WALL_BOTTOM_THICK - 40, 10)
      .fill({ color: 0x3b2d22, alpha: 0.78 })
      .stroke({ color: 0xb45309, width: 2, alpha: 0.55 });
    d.roundRect(WALL_SIDE_THICK + 30, cy - 48, w - WALL_SIDE_THICK * 2 - 60, 96, 10)
      .fill({ color: 0x3b2d22, alpha: 0.78 })
      .stroke({ color: 0xb45309, width: 2, alpha: 0.55 });

    // Central golden sun-compass courtyard mosaic
    d.circle(cx, cy, 108).fill({ color: 0x362b22 }).stroke({ color: 0xf59e0b, width: 3, alpha: 0.55 });
    d.circle(cx, cy, 78).stroke({ color: 0xfde047, width: 1.8, alpha: 0.42 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TWO_PI;
      d.moveTo(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30)
        .lineTo(cx + Math.cos(a) * 102, cy + Math.sin(a) * 102)
        .stroke({ color: 0xf59e0b, width: 1.8, alpha: 0.35 });
    }
    this.arenaRuneGlow.visible = true;
    this.arenaRuneGlow.position.set(cx, cy);
    this.arenaRuneGlow.tint = 0xfbbf24;
    this.arenaRuneGlow.scale.set(1.65);

    const defaults: TownStationPoint[] = [
      { id: 'portal', x: Math.round(w * 0.5), y: 215, label: '⚔️ 地下城传送门 [F]' },
      { id: 'blacksmith', x: Math.round(w * 0.2), y: Math.round(h * 0.48), label: '🔨 无损强化铁匠 [F]' },
      { id: 'blindbox', x: Math.round(w * 0.8), y: Math.round(h * 0.48), label: '🎁 神秘十连盲盒 [F]' },
      { id: 'altar', x: Math.round(w * 0.24), y: Math.round(h * 0.78), label: '✦ 暗金碎片祭坛 [F]' },
    ];

    const stationList: TownStationPoint[] = overrides && overrides.length > 0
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

      const floorRing = new Sprite(this.atlas.ringGlow);
      floorRing.anchor.set(0.5);
      floorRing.blendMode = 'add';
      floorRing.tint = themeColor;
      floorRing.position.set(0, 14);
      floorRing.scale.set(1.12, 0.58);

      const glow = new Sprite(this.atlas.softGlow);
      glow.anchor.set(0.5);
      glow.blendMode = 'add';
      glow.tint = themeColor;
      glow.position.set(0, -10);
      const baseGlowScale = st.id === 'portal' ? 1.6 : 1.15;
      glow.scale.set(baseGlowScale);

      let spinSprite: Sprite | null = null;
      const prop = new Graphics();

      if (st.id === 'portal') {
        // Towering ancient Dungeon Portal Gate arch + swirling vortex!
        prop.roundRect(-52, -52, 16, 66, 4).fill({ color: 0x475569 }).stroke({ color: 0x94a3b8, width: 2 });
        prop.roundRect(36, -52, 16, 66, 4).fill({ color: 0x475569 }).stroke({ color: 0x94a3b8, width: 2 });
        prop.roundRect(-58, -64, 116, 18, 6).fill({ color: 0x334155 }).stroke({ color: 0x38bdf8, width: 2.2 });
        prop.ellipse(0, -16, 36, 34).fill({ color: 0x0c4a6e, alpha: 0.82 }).stroke({ color: 0x38bdf8, width: 3 });

        spinSprite = new Sprite(this.atlas.ringGlow);
        spinSprite.anchor.set(0.5);
        spinSprite.blendMode = 'add';
        spinSprite.tint = 0x00f5ff;
        spinSprite.position.set(0, -16);
        spinSprite.scale.set(0.7);
      } else if (st.id === 'blacksmith') {
        // Molten stone forge hearth + dark-iron anvil!
        prop.roundRect(-42, -40, 84, 34, 6).fill({ color: 0x334155 }).stroke({ color: 0x64748b, width: 2 });
        prop.ellipse(0, -24, 24, 11).fill({ color: 0xff5a1f }).stroke({ color: 0xfde047, width: 2 });
        // Iron anvil in foreground
        prop.poly([-24, 2, 24, 2, 18, 12, -18, 12]).fill({ color: 0x1e293b }).stroke({ color: 0x94a3b8, width: 1.8 });
        prop.poly([-30, -8, 28, -8, 36, -14, -22, -14]).fill({ color: 0x475569 }).stroke({ color: 0xcbd5e1, width: 1.8 });
        prop.roundRect(-14, -8, 28, 11, 2).fill({ color: 0x334155 });
      } else if (st.id === 'blindbox') {
        // Ornate Mystery Blacksmith Blind-Box Merchant Stall + glittering golden chests!
        prop.roundRect(-46, -12, 92, 28, 6).fill({ color: 0x5c2b1c }).stroke({ color: 0xfbbf24, width: 2.4 });
        // Crimson & gold striped canopy
        prop.poly([-52, -32, 52, -32, 46, -54, -46, -54]).fill({ color: 0x991b1b }).stroke({ color: 0xfbbf24, width: 2.4 });
        for (let sx = -32; sx <= 32; sx += 16) {
          prop.rect(sx - 4, -52, 8, 20).fill({ color: 0xfbbf24, alpha: 0.72 });
        }
        // Glittering mini blind-box treasure chest on counter
        prop.roundRect(-14, -22, 28, 18, 3).fill({ color: 0x92400e }).stroke({ color: 0xfde047, width: 2.2 });
        prop.circle(0, -13, 3.8).fill({ color: 0xc084fc });
      } else {
        // Dark Gold Shard Altar with levitating radiant darkgold crystal!
        prop.circle(0, 0, 34).fill({ color: 0x291811 }).stroke({ color: 0xf59e0b, width: 2.6 });
        prop.circle(0, 0, 22).fill({ color: 0x451a03 }).stroke({ color: 0xfde047, width: 1.8 });
        prop.poly([0, -40, 12, -20, 6, -4, -6, -4, -12, -20])
          .fill({ color: 0xf59e0b })
          .stroke({ color: 0xfef08a, width: 2 });
        prop.poly([0, -34, 6, -20, 0, -9, -6, -20]).fill({ color: 0xfef3c7 });

        spinSprite = new Sprite(this.atlas.star);
        spinSprite.anchor.set(0.5);
        spinSprite.blendMode = 'add';
        spinSprite.tint = 0xfde047;
        spinSprite.position.set(0, -22);
        spinSprite.scale.set(0.45);
      }

      // Single static PixiJS Text label built once on room load (clamped safely below north wall/HUD!)
      const labelNode = new Text({
        text: st.label ?? st.id,
        style: {
          fontFamily: 'system-ui, "Microsoft YaHei", "PingFang SC", sans-serif',
          fontSize: 14,
          fontWeight: '800',
          fill: st.id === 'portal' ? 0x7dd3fc : 0xfde68a,
          stroke: { color: 0x090b12, width: 4, join: 'round' },
        },
      });
      labelNode.anchor.set(0.5);
      // Place Portal label below the gate pedestal if station sits high, or cleanly above if y >= 195
      const rawLabelY = st.id === 'portal' ? (st.y < 190 ? 48 : -76) : -68;
      labelNode.position.set(0, rawLabelY);

      container.addChild(floorRing, glow, prop);
      if (spinSprite) container.addChild(spinSprite);
      container.addChild(labelNode);
      this.townStationLayer.addChild(container);

      this.townStations.push({
        id: st.id,
        container,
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
    this.treasureStar.visible = !opened;
    if (this.currentRoom?.type === 'treasure') {
      this.roomLabelLayer.visible = !opened;
    }
    if (!opened) {
      // Closed glittering golden dragon treasure chest
      g.roundRect(cx - 28, cy - 18, 56, 34, 6)
        .fill({ color: 0x78350f })
        .stroke({ color: 0xfbbf24, width: 3.2 });
      g.roundRect(cx - 28, cy - 18, 56, 13, 5)
        .fill({ color: 0xb45309 })
        .stroke({ color: 0xfde047, width: 1.8 });
      g.roundRect(cx - 28, cy - 4, 56, 6, 2).fill({ color: 0xfbbf24 });
      g.poly([cx - 24, cy - 17, cx - 34, cy - 28, cx - 18, cy - 19]).fill({ color: 0xfde047 });
      g.poly([cx + 24, cy - 17, cx + 34, cy - 28, cx + 18, cy - 19]).fill({ color: 0xfde047 });
      g.poly([cx, cy - 7, cx + 6, cy - 1, cx, cy + 5, cx - 6, cy - 1]).fill({ color: 0xf43f5e }).stroke({ color: 0xffffff, width: 1.5 });
    } else {
      // Popped open chest lid with golden interior treasure glow!
      g.roundRect(cx - 28, cy - 12, 56, 26, 5)
        .fill({ color: 0x451a03 })
        .stroke({ color: 0xfbbf24, width: 2.6 });
      g.roundRect(cx - 22, cy - 9, 44, 12, 3).fill({ color: 0xfbbf24, alpha: 0.72 });
      g.roundRect(cx - 26, cy - 27, 52, 13, 4)
        .fill({ color: 0x78350f })
        .stroke({ color: 0xfde047, width: 2.2 });
    }
  }

  private createDoorNode(dir: RoomDirection, w: number, h: number): void {
    const container = new Container();
    const isHorizontal = dir === 'north' || dir === 'south';
    const x = dir === 'west' ? WALL_SIDE_THICK * 0.5 + 2 : dir === 'east' ? w - WALL_SIDE_THICK * 0.5 - 2 : w * 0.5;
    const y = dir === 'north' ? WALL_TOP_THICK - 10 : dir === 'south' ? h - WALL_BOTTOM_THICK * 0.5 - 2 : h * 0.5;
    container.position.set(x, y);

    // Stone doorway archway frame
    const frame = new Graphics();
    if (isHorizontal) {
      frame.roundRect(-54, -18, 108, 36, 8).fill({ color: 0x0b0f1a }).stroke({ color: 0x64748b, width: 3.5 });
      frame.roundRect(-62, -20, 14, 40, 3).fill({ color: 0x475569 }).stroke({ color: 0x94a3b8, width: 1.5 });
      frame.roundRect(48, -20, 14, 40, 3).fill({ color: 0x475569 }).stroke({ color: 0x94a3b8, width: 1.5 });
    } else {
      frame.roundRect(-18, -54, 36, 108, 8).fill({ color: 0x0b0f1a }).stroke({ color: 0x64748b, width: 3.5 });
      frame.roundRect(-20, -62, 40, 14, 3).fill({ color: 0x475569 }).stroke({ color: 0x94a3b8, width: 1.5 });
      frame.roundRect(-20, 48, 40, 14, 3).fill({ color: 0x475569 }).stroke({ color: 0x94a3b8, width: 1.5 });
    }

    // Sealed red laser bars
    const sealedGfx = new Graphics();
    sealedGfx.blendMode = 'add';
    if (isHorizontal) {
      sealedGfx.roundRect(-48, -12, 96, 24, 5).fill({ color: 0xf43f5e, alpha: 0.25 });
      for (let bx = -36; bx <= 36; bx += 18) {
        sealedGfx.moveTo(bx, -14).lineTo(bx, 14).stroke({ color: 0xf43f5e, width: 3.2, alpha: 0.9 });
      }
    } else {
      sealedGfx.roundRect(-12, -48, 24, 96, 5).fill({ color: 0xf43f5e, alpha: 0.25 });
      for (let by = -36; by <= 36; by += 18) {
        sealedGfx.moveTo(-14, by).lineTo(14, by).stroke({ color: 0xf43f5e, width: 3.2, alpha: 0.9 });
      }
    }

    // Open cyan/gold portal glow + ring + directional chevron
    const openPortalGlow = new Sprite(this.atlas.softGlow);
    openPortalGlow.anchor.set(0.5);
    openPortalGlow.blendMode = 'add';
    openPortalGlow.tint = 0x38bdf8;
    openPortalGlow.scale.set(isHorizontal ? 1.45 : 0.72, isHorizontal ? 0.72 : 1.45);

    const openPortalRing = new Sprite(this.atlas.ringGlow);
    openPortalRing.anchor.set(0.5);
    openPortalRing.blendMode = 'add';
    openPortalRing.tint = 0xfbbf24;
    openPortalRing.scale.set(isHorizontal ? 0.95 : 0.45, isHorizontal ? 0.45 : 0.95);

    const openChevronGfx = new Graphics();
    openChevronGfx.blendMode = 'add';
    if (dir === 'north') {
      openChevronGfx.moveTo(-14, 24).lineTo(0, 12).lineTo(14, 24).stroke({ color: 0xfef08a, width: 3.5, cap: 'round', join: 'round' });
    } else if (dir === 'south') {
      openChevronGfx.moveTo(-14, -24).lineTo(0, -12).lineTo(14, -24).stroke({ color: 0xfef08a, width: 3.5, cap: 'round', join: 'round' });
    } else if (dir === 'west') {
      openChevronGfx.moveTo(24, -14).lineTo(12, 0).lineTo(24, 14).stroke({ color: 0xfef08a, width: 3.5, cap: 'round', join: 'round' });
    } else {
      openChevronGfx.moveTo(-24, -14).lineTo(-12, 0).lineTo(-24, 14).stroke({ color: 0xfef08a, width: 3.5, cap: 'round', join: 'round' });
    }

    container.addChild(frame, sealedGfx, openPortalGlow, openPortalRing, openChevronGfx);
    this.doorLayer.addChild(container);
    this.doors.push({
      direction: dir,
      container,
      sealedGfx,
      openPortalGlow,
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
          // Springy damped wobble oscillation when struck!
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
          const bob = isMoving ? Math.abs(Math.sin(elapsedSec * 10 + phaseOffset)) * 4.5 : Math.sin(elapsedSec * 3.5 + phaseOffset) * 1.4;
          rig.bodyRoot.y = -bob;
          rig.bodyRoot.scale.y = 1;
        }
      }

      // Flapping boss crimson dragon wings!
      if (rig.wingLeft && rig.wingRight) {
        const flap = Math.sin(elapsedSec * 6.5 + phaseOffset) * 0.24;
        rig.wingLeft.rotation = -0.1 + flap;
        rig.wingRight.rotation = 0.1 - flap;
      }

      // White hit-flash (zero BlurFilter/ColorMatrixFilter!)
      if (e.hitFlashTimer > 0) {
        rig.flashGfx.visible = true;
        rig.flashGfx.alpha = clamp(e.hitFlashTimer * 8.5, 0.35, 0.92);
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

      // Elite / Boss pulsing aura
      if (rig.eliteGlow.visible) {
        const pulse = 1 + Math.sin(elapsedSec * 5 + phaseOffset) * 0.1;
        rig.eliteGlow.scale.set((rig.baseRadius / 28) * pulse);
        rig.eliteRing.scale.set((rig.baseRadius / 26) * pulse, (rig.baseRadius / 50) * pulse);
        rig.eliteRing.alpha = 0.62 + Math.sin(elapsedSec * 6 + phaseOffset) * 0.18;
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
          e.tier === 'boss' ? 0xf43f5e : e.tier === 'elite' ? 0xc084fc : e.tier === 'dummy' ? 0xfbbf24 : 0xef4444;
        rig.hpBarFill.roundRect(-rig.hpBarWidth * 0.5, -3, fillW, 6, 2).fill({ color: fillColor });
      }

      // Boss / Elite Red-Circle Attack Telegraph on floor!
      if (e.telegraphTimer > 0) {
        this.activeTelegraphIdsScratch.add(e.id);
        let tele = this.telegraphsById.get(e.id);
        if (!tele) {
          const gfx = new Graphics();
          const ring = new Sprite(this.atlas.ringGlow);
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
        // Danger zone outer fill + crisp border
        tele.gfx.circle(tx, ty, tr).fill({ color: 0xf43f5e, alpha: 0.16 }).stroke({ color: 0xf43f5e, width: 3, alpha: 0.92 });
        // Expanding inner danger countdown circle!
        tele.gfx.circle(tx, ty, Math.max(4, tr * progress)).fill({ color: 0xff2a55, alpha: 0.34 });

        tele.ring.position.set(tx, ty);
        tele.ring.scale.set((tr * 2.08) / 110);
        tele.ring.alpha = 0.55 + 0.35 * Math.sin(elapsedSec * 22);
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
    shadow.ellipse(0, 6, e.radius * 0.95, e.radius * 0.42).fill({ color: 0x05070e, alpha: 0.54 });

    const eliteGlow = new Sprite(this.atlas.softGlow);
    eliteGlow.anchor.set(0.5);
    eliteGlow.blendMode = 'add';
    eliteGlow.position.set(0, -e.radius * 0.65);
    eliteGlow.visible = isElite || isBoss;
    eliteGlow.tint = isBoss ? 0xff4d1a : 0xc084fc;
    eliteGlow.alpha = isBoss ? 0.5 : 0.45;

    const eliteRing = new Sprite(this.atlas.ringGlow);
    eliteRing.anchor.set(0.5);
    eliteRing.blendMode = 'add';
    eliteRing.position.set(0, 4);
    eliteRing.visible = isElite || isBoss;
    eliteRing.tint = isBoss ? 0xf59e0b : 0xc084fc;

    const bodyRoot = new Container();
    let wingLeft: Graphics | null = null;
    let wingRight: Graphics | null = null;
    if (e.type === 'boss_crimson_dragon') {
      wingLeft = new Graphics();
      wingRight = new Graphics();
      wingLeft.position.set(-10, -14);
      wingRight.position.set(10, -14);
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

    // Crisp floating HP bar
    const hpBarWidth = isBoss ? 92 : isElite ? 56 : 38;
    const hpBarContainer = new Container();
    hpBarContainer.position.set(0, -e.radius * 1.95 - (isBoss ? 22 : 12));

    const hpBarBg = new Graphics();
    hpBarBg.roundRect(-hpBarWidth * 0.5 - 1.5, -4.5, hpBarWidth + 3, 9, 3)
      .fill({ color: 0x090d16, alpha: 0.86 })
      .stroke({ color: isBoss ? 0xf59e0b : isElite ? 0xc084fc : 0x334155, width: 1.4 });
    const hpBarFill = new Graphics();

    hpBarContainer.addChild(hpBarBg, hpBarFill);

    container.addChild(eliteRing, shadow, eliteGlow, bodyRoot, hpBarContainer);

    return {
      id: e.id,
      type: e.type,
      tier: e.tier,
      container,
      shadow,
      eliteGlow,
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

  /** Synchronizes world-space loot drops, parabolic arc bounce & 7-tier vertical light pillars! */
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
      node.shadow.alpha = 0.55 * shadowScale;

      // Animate 7-tier vertical light pillar!
      if (node.hasBeam) {
        beamCount++;
        const growProgress = drop.landed ? 1 : clamp(drop.age * 3.2, 0.25, 0.85);
        const pulse = 0.9 + 0.1 * Math.sin(elapsedSec * 5.2 + drop.x * 0.07);
        const height = node.beamTargetHeight * growProgress * (0.96 + 0.04 * pulse);
        const width = node.beamTargetWidth * (0.94 + 0.08 * pulse);

        node.beamMain.width = width;
        node.beamMain.height = height;
        node.beamMain.alpha = node.beamBaseAlpha * (0.85 + 0.15 * pulse);

        if (node.beamCore.visible) {
          node.beamCore.width = width * 0.38;
          node.beamCore.height = height * 0.94;
          node.beamCore.alpha = Math.min(1, node.beamBaseAlpha * 0.95);
        }

        if (node.beamOuter.visible) {
          // Dual-color T6/T7 dramatic outer crimson/darkgold flare column!
          node.beamOuter.width = width * 1.65;
          node.beamOuter.height = height * 1.06;
          node.beamOuter.alpha = (node.isDualColor ? 0.72 : 0.45) * pulse;
        }

        if (node.groundRing.visible) {
          node.groundRing.scale.set(0.55 * pulse, 0.25 * pulse);
          node.groundRing.alpha = 0.65 * pulse;
        }

        if (node.starFlare.visible) {
          node.starFlare.y = node.iconContainer.y;
          node.starFlare.rotation = elapsedSec * 2.2;
          node.starFlare.scale.set(0.36 + 0.12 * pulse);
          node.starFlare.alpha = 0.85;
        }
      }

      if (node.groundHalo.visible) {
        node.groundHalo.alpha = 0.42 + 0.16 * Math.sin(elapsedSec * 4 + drop.y * 0.05);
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

    // Special shard/chest drops always deserve a dramatic beam too!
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
        ? 40
        : Math.max(16, cfg.beamWidth);
    const hasBeam = targetHeight > 0;
    const isSpecialGolden = drop.kind === 'darkgold_shard' || drop.kind === 'dragon_chest';
    const isDualColor = drop.rarity === 'darkgold' || drop.rarity === 'red' || isSpecialGolden;

    const shadow = new Graphics();
    shadow.ellipse(0, 2, 11, 5).fill({ color: 0x05070e, alpha: 0.55 });

    const groundHalo = new Sprite(this.atlas.softGlow);
    groundHalo.anchor.set(0.5);
    groundHalo.blendMode = 'add';
    groundHalo.tint = drop.kind === 'health_orb' ? 0xf43f5e : drop.kind === 'gold' || isSpecialGolden ? 0xfbbf24 : cfg.colorInt;
    groundHalo.scale.set(hasBeam ? 0.52 : 0.26, hasBeam ? 0.24 : 0.14);
    groundHalo.visible = hasBeam || drop.kind === 'health_orb' || drop.kind === 'gold';

    const groundRing = new Sprite(this.atlas.ringGlow);
    groundRing.anchor.set(0.5);
    groundRing.blendMode = 'add';
    groundRing.tint = isSpecialGolden ? 0xfbbf24 : cfg.colorInt;
    groundRing.visible = hasBeam && (rank >= RARITY_RANK.orange || isSpecialGolden);

    // 3-layer vertical additive light pillar (`beamGrad` bottom-anchored)
    const beamOuter = new Sprite(this.atlas.beamGrad);
    beamOuter.anchor.set(0.5, 1.0);
    beamOuter.blendMode = 'add';
    beamOuter.tint =
      drop.rarity === 'darkgold' || isSpecialGolden
        ? 0xff4500
        : drop.rarity === 'red'
          ? 0xbe123c
          : cfg.colorInt;
    beamOuter.visible = hasBeam && (rank >= RARITY_RANK.orange || isSpecialGolden);

    const beamMain = new Sprite(this.atlas.beamGrad);
    beamMain.anchor.set(0.5, 1.0);
    beamMain.blendMode = 'add';
    beamMain.tint = isSpecialGolden ? 0xf59e0b : cfg.colorInt;
    beamMain.visible = hasBeam;

    const beamCore = new Sprite(this.atlas.beamGrad);
    beamCore.anchor.set(0.5, 1.0);
    beamCore.blendMode = 'add';
    beamCore.tint = drop.rarity === 'darkgold' || isSpecialGolden ? 0xfef3c7 : 0xffffff;
    beamCore.visible = hasBeam && (rank >= RARITY_RANK.purple || isSpecialGolden);

    const starFlare = new Sprite(this.atlas.star);
    starFlare.anchor.set(0.5);
    starFlare.blendMode = 'add';
    starFlare.tint = drop.rarity === 'darkgold' || isSpecialGolden ? 0xfde047 : 0xffffff;
    starFlare.visible = hasBeam && (rank >= RARITY_RANK.red || isSpecialGolden);

    const iconContainer = new Container();
    const iconGfx = new Graphics();
    drawLootIcon(iconGfx, drop);
    iconContainer.addChild(iconGfx);

    container.addChild(
      groundHalo,
      groundRing,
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
      beamBaseAlpha: cfg.beamAlpha > 0 ? cfg.beamAlpha : 0.85,
      isDualColor,
    };
  }

  /** Animates flickering wall torches, pulsing arena runes, treasure chest state & door portals */
  update(_dt: number, elapsedSec: number, roomCleared: boolean): void {
    // Flickering wall torches
    for (let i = 0; i < this.torches.length; i++) {
      const t = this.torches[i];
      const flicker = 0.88 + 0.12 * Math.sin(elapsedSec * 11 + t.phase) + 0.06 * Math.sin(elapsedSec * 23 + t.phase * 2);
      t.halo.scale.set(t.baseScale * flicker);
      t.halo.alpha = 0.36 * flicker;
      t.flame.scale.set(0.32 * (0.85 + 0.25 * flicker));
      t.flame.rotation = elapsedSec * 1.4 + t.phase;
    }

    // Center arena rune breathing glow
    if (this.arenaRuneRing.visible) {
      this.arenaRuneRing.alpha = 0.34 + 0.14 * Math.sin(elapsedSec * 2.6);
      this.arenaRuneRing.rotation = elapsedSec * 0.25;
    }
    if (this.arenaRuneGlow.visible) {
      this.arenaRuneGlow.alpha = 0.24 + 0.1 * Math.sin(elapsedSec * 2.2);
    }

    // Update treasure room chest visual if chestOpened flipped
    if (this.currentRoom && this.currentRoom.type === 'treasure') {
      const opened = Boolean(this.currentRoom.chestOpened);
      if (opened !== this.lastChestOpened) {
        this.lastChestOpened = opened;
        this.redrawTreasureChest(this.currentRoom.width * 0.5, this.currentRoom.height * 0.52, opened);
      }
      this.treasureGlow.alpha = opened ? 0.2 : 0.48 + 0.18 * Math.sin(elapsedSec * 4.2);
      if (this.treasureStar.visible) {
        this.treasureStar.rotation = elapsedSec * 1.9;
        this.treasureStar.scale.set(0.56 + 0.14 * Math.sin(elapsedSec * 5));
        this.treasureStar.alpha = 0.72 + 0.24 * Math.sin(elapsedSec * 6);
      }
    }

    // Animate Safe Town Square interactive station rings & glowing portals/forges
    for (let i = 0; i < this.townStations.length; i++) {
      const st = this.townStations[i];
      const highlighted = this.highlightedTownStationId === st.id;
      const pulse = 0.92 + 0.12 * Math.sin(elapsedSec * 4.2 + st.phase);
      const boost = highlighted ? 1.26 : 1.0;

      st.floorRing.scale.set(1.12 * pulse * boost, 0.58 * pulse * boost);
      st.floorRing.alpha = (highlighted ? 0.96 : 0.62) * pulse;
      st.glow.scale.set(st.baseGlowScale * pulse * (highlighted ? 1.15 : 1));
      st.glow.alpha = (highlighted ? 0.68 : 0.44) * pulse;

      if (st.spinSprite) {
        st.spinSprite.rotation = elapsedSec * (st.id === 'portal' ? 1.6 : 2.1);
        st.spinSprite.alpha = 0.72 + 0.22 * Math.sin(elapsedSec * 5 + st.phase);
      }
    }

    // Animate room doors: red sealed bars vs radiant cyan/gold open portals
    for (let i = 0; i < this.doors.length; i++) {
      const door = this.doors[i];
      door.sealedGfx.visible = !roomCleared;
      door.openPortalGlow.visible = roomCleared;
      door.openPortalRing.visible = roomCleared;
      door.openChevronGfx.visible = roomCleared;

      if (!roomCleared) {
        door.sealedGfx.alpha = 0.72 + 0.22 * Math.sin(elapsedSec * 6);
      } else {
        const pulse = 0.86 + 0.18 * Math.sin(elapsedSec * 5 + i);
        door.openPortalGlow.alpha = 0.74 * pulse;
        door.openPortalRing.alpha = 0.82 * pulse;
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
