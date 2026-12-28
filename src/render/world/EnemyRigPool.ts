import { CanvasSource, Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { EnemyEntity, EnemyTier, EnemyType } from '../../types';
import { clamp } from '../../utils/math';
import type { GlowTextureAtlas } from '../GlowTextures';

/** Hard cap of <= 16 cached Elite/Boss overhead monster nameplate textures */
const MAX_MONSTER_NAMEPLATE_CACHE = 16;

interface CachedMonsterNameplate {
  texture: Texture;
  width: number;
  height: number;
}

interface EnemyVisualRig {
  id: string;
  type: EnemyType;
  tier: EnemyTier;
  name: string;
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
  nameplateSprite: Sprite | null;
  hpBarWidth: number;
  hpBarHeight: number;
  lastHpRatio: number;
  baseRadius: number;
}

interface TelegraphNode {
  gfx: Graphics;
  ring: Sprite;
}

let sharedEnemyMeasureCtx: CanvasRenderingContext2D | null = null;
function getEnemyMeasureCtx(): CanvasRenderingContext2D {
  if (!sharedEnemyMeasureCtx) {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 4;
    const ctx = c.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to acquire 2D measure context for EnemyRigPool');
    }
    sharedEnemyMeasureCtx = ctx;
  }
  return sharedEnemyMeasureCtx;
}

function usesArticulatedWings(type: EnemyType): boolean {
  return (
    type === 'boss_crimson_dragon' ||
    type === 'boss_astral_mech' ||
    type === 'lava_drake' ||
    type === 'elemental_wyrm'
  );
}

/* ============================================================================
 * Fierce Legend of Mir 2.0 Ciying Monster & Overlord Boss Procedural Silhouettes
 * ============================================================================ */

function drawMirEnemyBody(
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

  const s = clamp(radius / 22, 0.76, 2.85);
  const ink = 0x07050b;
  const outline = isElite ? 0xd946ef : ink;
  const outlineW = isElite ? 2.6 : 2.3;

  switch (type) {
    case 'goblin': {
      // Ch1 `冥王战尸` (Undead Mingwang Armored Corpse Warrior with spiked iron pauldrons & blood-cleaver!)
      body.roundRect(-11.5 * s, -8 * s, 23 * s, 19 * s, 5 * s)
        .fill({ color: 0x272336 })
        .stroke({ color: outline, width: outlineW });
      // Tattered crimson rib-armor & iron chain belt
      body.poly([-9 * s, -6 * s, 9 * s, -6 * s, 7 * s, 7 * s, -7 * s, 7 * s])
        .fill({ color: 0x4c1d24 })
        .stroke({ color: 0x94a3b8, width: 1.4 });
      body.poly([-11 * s, -9 * s, -20 * s, -13 * s, -17 * s, -2 * s])
        .fill({ color: 0x475569 })
        .stroke({ color: ink, width: 1.9 });
      body.poly([11 * s, -9 * s, 20 * s, -13 * s, 17 * s, -2 * s])
        .fill({ color: 0x475569 })
        .stroke({ color: ink, width: 1.9 });
      // Ashen corpse-warrior head + iron headband + glowing blood-crimson eyes
      body.circle(0, -18 * s, 11.2 * s)
        .fill({ color: 0x64748b })
        .stroke({ color: outline, width: outlineW });
      body.rect(-10.5 * s, -22.5 * s, 21 * s, 3.6 * s).fill({ color: 0x1e293b });
      body.poly([0, -28 * s, 3 * s, -21 * s, -3 * s, -21 * s]).fill({ color: 0xff2e63 });
      body.ellipse(-3.8 * s, -17.5 * s, 2.8 * s, 1.9 * s).fill({ color: 0xff2e63 });
      body.ellipse(4.4 * s, -17.5 * s, 2.8 * s, 1.9 * s).fill({ color: 0xff2e63 });
      // Serrated blood-iron cleaver
      body.poly([12 * s, 2 * s, 26 * s, -18 * s, 30 * s, -11 * s, 17 * s, 5 * s])
        .fill({ color: 0x94a3b8 })
        .stroke({ color: ink, width: 2.0 });
      body.moveTo(15 * s, 1 * s).lineTo(27 * s, -14 * s).stroke({ color: 0xff2e63, width: 1.6 });

      flash.circle(0, -17 * s, 12 * s).fill({ color: 0xffffff });
      flash.roundRect(-12 * s, -8 * s, 24 * s, 19 * s, 5 * s).fill({ color: 0xffffff });
      break;
    }

    case 'slime': {
      // Ch1/Ch2 `妖月毒煞蛛/毒魔` (Spined Venomous Fiend Carapace with toxic neon core)
      body.poly([
        -17 * s,
        6 * s,
        -21 * s,
        -4 * s,
        -14 * s,
        -16 * s,
        0,
        -21 * s,
        14 * s,
        -16 * s,
        21 * s,
        -4 * s,
        17 * s,
        6 * s,
      ])
        .fill({ color: isElite ? 0x581c87 : 0x064e3b })
        .stroke({ color: outline, width: 2.5 });
      // Dorsal bone spikes
      body.poly([-9 * s, -17 * s, -14 * s, -27 * s, -4 * s, -19 * s]).fill({ color: 0x22c55e }).stroke({ color: ink, width: 1.4 });
      body.poly([9 * s, -17 * s, 14 * s, -27 * s, 4 * s, -19 * s]).fill({ color: 0x22c55e }).stroke({ color: ink, width: 1.4 });
      body.ellipse(0, -5 * s, 11.5 * s, 8.5 * s).fill({
        color: isElite ? 0xe879f9 : 0x22c55e,
        alpha: 0.68,
      });
      body.ellipse(-4.5 * s, -5 * s, 2.8 * s, 2.0 * s).fill({ color: 0xfef08a });
      body.ellipse(4.8 * s, -5 * s, 2.8 * s, 2.0 * s).fill({ color: 0xfef08a });

      flash.ellipse(0, -6 * s, 17 * s, 14 * s).fill({ color: 0xffffff });
      break;
    }

    case 'skeleton': {
      // Ch2 `绿毒红野猪` (Classic Legend of Mir Shimu Red Boar Warrior with tusks & spiked iron mace!)
      body.roundRect(-13 * s, -9 * s, 26 * s, 20 * s, 6 * s)
        .fill({ color: 0x991b1b })
        .stroke({ color: outline, width: outlineW });
      // Spiked black-iron shoulder harnesses
      body.poly([-12 * s, -10 * s, -22 * s, -15 * s, -19 * s, -2 * s])
        .fill({ color: 0x1e293b })
        .stroke({ color: 0x22c55e, width: 1.5 });
      body.poly([12 * s, -10 * s, 22 * s, -15 * s, 19 * s, -2 * s])
        .fill({ color: 0x1e293b })
        .stroke({ color: 0x22c55e, width: 1.5 });
      // Fierce Red Boar head + snout + curved ivory tusks
      body.circle(0, -18 * s, 12.2 * s)
        .fill({ color: 0xb91c1c })
        .stroke({ color: outline, width: outlineW });
      body.ellipse(0, -14.5 * s, 6.2 * s, 4.2 * s).fill({ color: 0x7f1d1d }).stroke({ color: ink, width: 1.4 });
      body.poly([-5.5 * s, -13 * s, -12 * s, -19 * s, -7.5 * s, -11 * s]).fill({ color: 0xfef3c7 }).stroke({ color: ink, width: 1.3 });
      body.poly([5.5 * s, -13 * s, 12 * s, -19 * s, 7.5 * s, -11 * s]).fill({ color: 0xfef3c7 }).stroke({ color: ink, width: 1.3 });
      body.ellipse(-4.2 * s, -19.5 * s, 2.6 * s, 1.8 * s).fill({ color: 0x4ade80 });
      body.ellipse(4.5 * s, -19.5 * s, 2.6 * s, 1.8 * s).fill({ color: 0x4ade80 });
      // Heavy venomous green-spiked war club
      body.moveTo(14 * s, 6 * s).lineTo(25 * s, -18 * s).stroke({ color: 0x1e293b, width: 4.0 * s });
      body.circle(25.5 * s, -19.5 * s, 6.8 * s).fill({ color: 0x334155 }).stroke({ color: ink, width: 2.0 });
      body.circle(25.5 * s, -19.5 * s, 3.0 * s).fill({ color: 0x22c55e });

      flash.circle(0, -18 * s, 13 * s).fill({ color: 0xffffff });
      flash.roundRect(-13 * s, -9 * s, 26 * s, 20 * s, 6 * s).fill({ color: 0xffffff });
      break;
    }

    case 'necromancer': {
      // Ch2 `绿毒邪恶巫祭` (Horned Serpent Cult High Priest with emerald skull staff)
      body.poly([-15 * s, 12 * s, -12 * s, -12 * s, 0, -30 * s, 12 * s, -12 * s, 15 * s, 12 * s])
        .fill({ color: 0x052e16 })
        .stroke({ color: outline, width: 2.6 });
      body.poly([-11 * s, 9 * s, -8.5 * s, -11 * s, 0, -25 * s, 8.5 * s, -11 * s, 11 * s, 9 * s])
        .stroke({ color: 0x22c55e, width: 1.8 });
      body.circle(0, -16 * s, 8.6 * s).fill({ color: 0x040705 });
      body.poly([-6 * s, -24 * s, -14 * s, -34 * s, -3 * s, -25 * s]).fill({ color: 0x4ade80 }).stroke({ color: ink, width: 1.4 });
      body.poly([6 * s, -24 * s, 14 * s, -34 * s, 3 * s, -25 * s]).fill({ color: 0x4ade80 }).stroke({ color: ink, width: 1.4 });
      body.circle(-3.2 * s, -16 * s, 2.2 * s).fill({ color: 0x10f59a });
      body.circle(3.8 * s, -16 * s, 2.2 * s).fill({ color: 0x10f59a });
      body.moveTo(14 * s, 10 * s).lineTo(17 * s, -23 * s).stroke({ color: 0x3f2305, width: 3.6 * s });
      body.circle(17 * s, -25.5 * s, 6.0 * s).fill({ color: 0x10f59a }).stroke({ color: ink, width: 1.6 });
      body.circle(17 * s, -25.5 * s, 2.8 * s).fill({ color: 0xffffff });

      flash.poly([-14 * s, 11 * s, -11 * s, -12 * s, 0, -29 * s, 11 * s, -12 * s, 14 * s, 11 * s]).fill({ color: 0xffffff });
      break;
    }

    case 'thunder_golem': {
      // Ch3 `寒冰祖玛卫` (Classic Zuma Temple Stone Guardian with frost-amethyst runes & giant Zuma sledgehammer!)
      body.roundRect(-16 * s, -13 * s, 32 * s, 25.5 * s, 6 * s)
        .fill({ color: 0x1e1b38 })
        .stroke({ color: outline, width: 2.8 });
      body.roundRect(-13 * s, -10.5 * s, 26 * s, 20.5 * s, 4 * s).stroke({ color: 0x00e5ff, width: 1.8 });
      // Zuma carved horned shoulder monoliths
      body.poly([-14 * s, -14 * s, -27 * s, -22 * s, -24 * s, -4 * s, -13 * s, -3 * s])
        .fill({ color: 0x312e81 })
        .stroke({ color: ink, width: 2.4 });
      body.poly([14 * s, -14 * s, 27 * s, -22 * s, 24 * s, -4 * s, 13 * s, -3 * s])
        .fill({ color: 0x312e81 })
        .stroke({ color: ink, width: 2.4 });
      // Horned Zuma stone mask + ice-cyan visor
      body.roundRect(-11 * s, -28 * s, 22 * s, 16 * s, 4 * s)
        .fill({ color: 0x2e295e })
        .stroke({ color: ink, width: 2.4 });
      body.poly([-8 * s, -27 * s, -17 * s, -38 * s, -4 * s, -28 * s]).fill({ color: 0xc084fc }).stroke({ color: ink, width: 1.6 });
      body.poly([8 * s, -27 * s, 17 * s, -38 * s, 4 * s, -28 * s]).fill({ color: 0xc084fc }).stroke({ color: ink, width: 1.6 });
      body.roundRect(-7.5 * s, -22 * s, 15 * s, 4.2 * s, 2 * s).fill({ color: 0x00f0ff });
      // Giant Zuma War-Hammer
      body.moveTo(16 * s, 10 * s).lineTo(22 * s, -24 * s).stroke({ color: 0x1e293b, width: 3.8 * s });
      body.roundRect(14 * s, -32 * s, 17 * s, 11 * s, 2.5 * s)
        .fill({ color: 0x475569 })
        .stroke({ color: 0x00e5ff, width: 1.8 });

      flash.roundRect(-16 * s, -28 * s, 32 * s, 40 * s, 6 * s).fill({ color: 0xffffff });
      break;
    }

    case 'lava_drake': {
      // Ch3 `紫霞雷炎翼魔` (Articulated Winged Amethyst-Flame Gargoyle Drake)
      if (wingLeft && wingRight) {
        for (const [g, dir] of [
          [wingLeft, -1],
          [wingRight, 1],
        ] as const) {
          g.poly([0, -2 * s, dir * 16 * s, -20 * s, dir * 32 * s, -16 * s, dir * 24 * s, 3 * s, 0, 5 * s])
            .fill({ color: 0x581c87 })
            .stroke({ color: ink, width: 2.2 });
          g.moveTo(0, -2 * s).lineTo(dir * 29 * s, -15 * s).stroke({ color: 0xe879f9, width: 1.8 });
        }
      }
      body.roundRect(-11.5 * s, -10 * s, 23 * s, 19.5 * s, 7 * s)
        .fill({ color: 0x6b21a8 })
        .stroke({ color: outline, width: 2.4 });
      body.circle(0, -1 * s, 4.5 * s).fill({ color: 0x00f0ff });
      body.circle(0, -18 * s, 10.8 * s)
        .fill({ color: 0x4c1d95 })
        .stroke({ color: outline, width: 2.4 });
      body.poly([-6 * s, -25 * s, -15 * s, -36 * s, -3 * s, -26 * s]).fill({ color: 0xfbbf24 }).stroke({ color: ink, width: 1.5 });
      body.poly([6 * s, -25 * s, 15 * s, -36 * s, 3 * s, -26 * s]).fill({ color: 0xfbbf24 }).stroke({ color: ink, width: 1.5 });
      body.ellipse(-3.5 * s, -18 * s, 2.6 * s, 1.9 * s).fill({ color: 0xfef08a });
      body.ellipse(4.5 * s, -18 * s, 2.6 * s, 1.9 * s).fill({ color: 0xfef08a });

      flash.circle(0, -17 * s, 12 * s).fill({ color: 0xffffff });
      flash.roundRect(-12 * s, -10 * s, 24 * s, 20 * s, 7 * s).fill({ color: 0xffffff });
      break;
    }

    case 'energy_construct': {
      // Ch4 `紫霞牛魔将` (Horned Minotaur General in Gilded Obsidian Plate wielding Twin Crescent Halberd!)
      body.poly([-14 * s, -12 * s, 14 * s, -12 * s, 11 * s, 12 * s, -11 * s, 12 * s])
        .fill({ color: 0x1c1917 })
        .stroke({ color: outline, width: 2.6 });
      body.poly([-11 * s, -9.5 * s, 11 * s, -9.5 * s, 8.5 * s, 9.5 * s, -8.5 * s, 9.5 * s])
        .stroke({ color: 0xfbbf24, width: 1.8 });
      // Spiked golden-violet pauldrons
      body.poly([-13 * s, -11 * s, -25 * s, -18 * s, -21 * s, -2 * s]).fill({ color: 0x581c87 }).stroke({ color: 0xfbbf24, width: 1.8 });
      body.poly([13 * s, -11 * s, 25 * s, -18 * s, 21 * s, -2 * s]).fill({ color: 0x581c87 }).stroke({ color: 0xfbbf24, width: 1.8 });
      // Bull-horned Niumo Warlord head + brass nose ring
      body.roundRect(-10 * s, -27 * s, 20 * s, 15 * s, 5 * s).fill({ color: 0x292524 }).stroke({ color: ink, width: 2.4 });
      body.poly([-9 * s, -23 * s, -23 * s, -34 * s, -14 * s, -19 * s]).fill({ color: 0xfbbf24 }).stroke({ color: ink, width: 1.8 });
      body.poly([9 * s, -23 * s, 23 * s, -34 * s, 14 * s, -19 * s]).fill({ color: 0xfbbf24 }).stroke({ color: ink, width: 1.8 });
      body.circle(0, -14 * s, 3.2 * s).stroke({ color: 0xfde047, width: 1.6 });
      body.ellipse(-4 * s, -21 * s, 2.6 * s, 1.7 * s).fill({ color: 0xff2e63 });
      body.ellipse(4 * s, -21 * s, 2.6 * s, 1.7 * s).fill({ color: 0xff2e63 });
      // Crescent Niumo Halberd
      body.moveTo(16 * s, 12 * s).lineTo(20 * s, -30 * s).stroke({ color: 0x451a03, width: 3.4 * s });
      body.arc(20 * s, -22 * s, 10 * s, -Math.PI * 0.48, Math.PI * 0.48)
        .stroke({ color: 0xfde047, width: 3.4 * s });

      flash.roundRect(-14 * s, -27 * s, 28 * s, 39 * s, 6 * s).fill({ color: 0xffffff });
      break;
    }

    case 'laser_sentry': {
      // Ch4 `残月破魂魔像` (Hovering Gilded Sun-Moon Sentinel Totem with blazing crimson demon eye)
      body.poly([-16 * s, -12 * s, -26 * s, -20 * s, -21 * s, -1 * s])
        .fill({ color: 0xb45309 })
        .stroke({ color: ink, width: 2.2 });
      body.poly([16 * s, -12 * s, 26 * s, -20 * s, 21 * s, -1 * s])
        .fill({ color: 0xb45309 })
        .stroke({ color: ink, width: 2.2 });
      body.circle(0, -11 * s, 14 * s)
        .fill({ color: 0x1c1917 })
        .stroke({ color: outline, width: 2.6 });
      body.circle(0, -11 * s, 12 * s).stroke({ color: 0xfbbf24, width: 2.0 });
      body.circle(0, -11 * s, 8 * s).stroke({ color: 0xff2e63, width: 1.5 });
      body.circle(2.5 * s, -11 * s, 5.2 * s).fill({ color: 0xff2e63 });
      body.circle(2.5 * s, -11 * s, 2.3 * s).fill({ color: 0xffffff });

      flash.circle(0, -11 * s, 14.5 * s).fill({ color: 0xffffff });
      break;
    }

    case 'elemental_wyrm': {
      // Ch5 `开天魔龙飞卫` (Winged Obsidian-Gold Molten Dragon Wyrm)
      if (wingLeft && wingRight) {
        for (const [g, dir] of [
          [wingLeft, -1],
          [wingRight, 1],
        ] as const) {
          g.poly([0, -3 * s, dir * 18 * s, -23 * s, dir * 35 * s, -18 * s, dir * 26 * s, 4 * s, 0, 6 * s])
            .fill({ color: 0x7f1d1d })
            .stroke({ color: ink, width: 2.2 });
          g.moveTo(0, -3 * s).lineTo(dir * 32 * s, -17 * s).stroke({ color: 0xfbbf24, width: 1.8 });
        }
      }
      body.moveTo(-4 * s, 11 * s)
        .quadraticCurveTo(-18 * s, 3 * s, 0, -10 * s)
        .stroke({ color: 0x27272a, width: 11 * s, cap: 'round' });
      body.circle(0, -3 * s, 4.8 * s).fill({ color: 0xff4d1a });
      body.circle(0, -19 * s, 11.4 * s)
        .fill({ color: 0x18181b })
        .stroke({ color: outline, width: 2.4 });
      body.poly([-7 * s, -26 * s, -19 * s, -41 * s, -5 * s, -28 * s]).fill({ color: 0xfbbf24 }).stroke({ color: ink, width: 1.6 });
      body.poly([7 * s, -26 * s, 19 * s, -41 * s, 5 * s, -28 * s]).fill({ color: 0xfbbf24 }).stroke({ color: ink, width: 1.6 });
      body.ellipse(-4 * s, -19 * s, 2.6 * s, 1.9 * s).fill({ color: 0xff5a1f });
      body.ellipse(5 * s, -19 * s, 2.6 * s, 1.9 * s).fill({ color: 0xff5a1f });

      flash.circle(0, -19 * s, 12.5 * s).fill({ color: 0xffffff });
      flash.roundRect(-12 * s, -11 * s, 24 * s, 21 * s, 8 * s).fill({ color: 0xffffff });
      break;
    }

    case 'dragon_guard': {
      // Ch5 `耀阳魔龙力士` (Matching the horned dark-obsidian & molten-sword Demon Knights in Scheme M3 screenshot!)
      body.roundRect(-14 * s, -10 * s, 28 * s, 22 * s, 6 * s)
        .fill({ color: 0x1c1922 })
        .stroke({ color: outline, width: 2.6 });
      body.poly([-10 * s, -8 * s, 10 * s, -8 * s, 7 * s, 8.5 * s, -7 * s, 8.5 * s])
        .fill({ color: 0x450a0a })
        .stroke({ color: 0xf97316, width: 1.6 });
      // Jagged Ciying dark-iron shoulder spikes with magma trim
      body.poly([-11 * s, -11 * s, -24 * s, -17 * s, -19 * s, 2 * s, -10 * s, 1 * s])
        .fill({ color: 0x27272a })
        .stroke({ color: ink, width: 2.2 });
      body.poly([11 * s, -11 * s, 24 * s, -17 * s, 19 * s, 2 * s, 10 * s, 1 * s])
        .fill({ color: 0x27272a })
        .stroke({ color: ink, width: 2.2 });
      body.moveTo(-21 * s, -14 * s).lineTo(-12 * s, -9 * s).stroke({ color: 0xff5a1f, width: 1.8 });
      body.moveTo(21 * s, -14 * s).lineTo(12 * s, -9 * s).stroke({ color: 0xff5a1f, width: 1.8 });
      // Swept bull-demon knight helmet + blazing molten eyes
      body.poly([-11 * s, -14 * s, -12 * s, -25 * s, 0, -31 * s, 12 * s, -25 * s, 11 * s, -14 * s, 0, -10 * s])
        .fill({ color: 0x27272a })
        .stroke({ color: ink, width: 2.4 });
      body.poly([-8 * s, -26 * s, -22 * s, -40 * s, -12 * s, -22 * s])
        .fill({ color: 0x3f3f46 })
        .stroke({ color: ink, width: 1.9 });
      body.poly([8 * s, -26 * s, 22 * s, -40 * s, 12 * s, -22 * s])
        .fill({ color: 0x3f3f46 })
        .stroke({ color: ink, width: 1.9 });
      body.ellipse(-4 * s, -19.5 * s, 2.9 * s, 1.8 * s).fill({ color: 0xff5a1f });
      body.ellipse(4.8 * s, -19.5 * s, 2.9 * s, 1.8 * s).fill({ color: 0xff5a1f });
      // Jagged molten-veined Ciying Dragon-Slayer Greatsword (`刺影斩龙刀`)
      body.poly([14 * s, 8 * s, 21 * s, -32 * s, 29 * s, -22 * s, 21 * s, 4 * s])
        .fill({ color: 0x18181b })
        .stroke({ color: 0xff5a1f, width: 2.0 });
      body.moveTo(18 * s, -2 * s).lineTo(23 * s, -27 * s).stroke({ color: 0xfde047, width: 1.8 });

      flash.circle(0, -19 * s, 13 * s).fill({ color: 0xffffff });
      flash.roundRect(-14 * s, -10 * s, 28 * s, 22 * s, 6 * s).fill({ color: 0xffffff });
      break;
    }

    case 'boss_goblin_king': {
      // Ch1 Boss: `冥王刺影教主` (Towering Horned Blood-Moon Undead Overlord with Crown & Giant `冥王刺影斩`!)
      body.poly([-22 * s, -16 * s, 22 * s, -16 * s, 30 * s, 17 * s, -30 * s, 17 * s])
        .fill({ color: 0x4c0519 })
        .stroke({ color: ink, width: 2.8 });
      body.poly([-19 * s, -14 * s, 19 * s, -14 * s, 26 * s, 14 * s, -26 * s, 14 * s])
        .stroke({ color: 0xfbbf24, width: 2.0 });
      body.roundRect(-18 * s, -13 * s, 36 * s, 27 * s, 8 * s)
        .fill({ color: 0x1e1b2e })
        .stroke({ color: ink, width: 2.8 });
      // Spiked Ciying demon pauldrons
      body.poly([-16 * s, -14 * s, -34 * s, -26 * s, -28 * s, -4 * s]).fill({ color: 0x334155 }).stroke({ color: 0xff2e63, width: 2.0 });
      body.poly([16 * s, -14 * s, 34 * s, -26 * s, 28 * s, -4 * s]).fill({ color: 0x334155 }).stroke({ color: 0xff2e63, width: 2.0 });
      body.circle(0, -1 * s, 6.2 * s).fill({ color: 0xff2e63 }).stroke({ color: 0xfde047, width: 1.8 });
      // Horned Skull-Crown Overlord Helm
      body.circle(0, -23 * s, 14.5 * s).fill({ color: 0x1f2937 }).stroke({ color: ink, width: 2.8 });
      body.poly([-14 * s, -32 * s, -19 * s, -48 * s, -7 * s, -37 * s, 0, -52 * s, 7 * s, -37 * s, 19 * s, -48 * s, 14 * s, -32 * s])
        .fill({ color: 0xfbbf24 })
        .stroke({ color: ink, width: 2.4 });
      body.circle(0, -38 * s, 4.0 * s).fill({ color: 0xff2e63 });
      body.ellipse(-5 * s, -23 * s, 3.4 * s, 2.2 * s).fill({ color: 0xff2e63 });
      body.ellipse(5.5 * s, -23 * s, 3.4 * s, 2.2 * s).fill({ color: 0xff2e63 });
      // Colossal Blood-Moon Serrated Greatsword
      body.poly([18 * s, 12 * s, 28 * s, -38 * s, 38 * s, -24 * s, 26 * s, 10 * s])
        .fill({ color: 0x0f172a })
        .stroke({ color: 0xff2e63, width: 2.4 });
      body.moveTo(22 * s, 4 * s).lineTo(30 * s, -32 * s).stroke({ color: 0xfef08a, width: 2.0 });

      flash.circle(0, -22 * s, 16 * s).fill({ color: 0xffffff });
      flash.roundRect(-19 * s, -13 * s, 38 * s, 27 * s, 8 * s).fill({ color: 0xffffff });
      break;
    }

    case 'boss_death_lord': {
      // Ch2 Boss: `绿毒浴血妖皇` (4-Horned Venomous Blood Reaper Emperor with Giant Emerald-Blood Scythe!)
      body.poly([-25 * s, 16 * s, -18 * s, -16 * s, 0, -40 * s, 18 * s, -16 * s, 25 * s, 16 * s, 10 * s, 10 * s, 0, 18 * s, -10 * s, 10 * s])
        .fill({ color: 0x052e16 })
        .stroke({ color: ink, width: 3.0 });
      body.poly([-21 * s, 13 * s, -15 * s, -15 * s, 0, -36 * s, 15 * s, -15 * s, 21 * s, 13 * s])
        .stroke({ color: 0x10f59a, width: 2.2 });
      body.circle(0, -22 * s, 11.8 * s).fill({ color: 0x040705 });
      body.circle(0, -21 * s, 8.6 * s).fill({ color: 0xd1fae5 }).stroke({ color: ink, width: 1.8 });
      body.poly([-8 * s, -28 * s, -24 * s, -45 * s, -11 * s, -25 * s]).fill({ color: 0x10f59a }).stroke({ color: ink, width: 2.0 });
      body.poly([8 * s, -28 * s, 24 * s, -45 * s, 11 * s, -25 * s]).fill({ color: 0x10f59a }).stroke({ color: ink, width: 2.0 });
      body.circle(-3.5 * s, -22 * s, 2.6 * s).fill({ color: 0xff2e63 });
      body.circle(4 * s, -22 * s, 2.6 * s).fill({ color: 0xff2e63 });
      // Giant Venomous Blood Scythe
      body.moveTo(18 * s, 16 * s).lineTo(26 * s, -36 * s).stroke({ color: 0x1e293b, width: 4.8 * s, cap: 'round' });
      body.poly([26 * s, -36 * s, 4 * s, -47 * s, -16 * s, -35 * s, 5 * s, -34 * s, 22 * s, -25 * s])
        .fill({ color: 0x10f59a })
        .stroke({ color: 0xff2e63, width: 2.2 });

      flash.poly([-22 * s, 15 * s, -16 * s, -16 * s, 0, -37 * s, 16 * s, -16 * s, 22 * s, 15 * s]).fill({ color: 0xffffff });
      break;
    }

    case 'boss_storm_titan': {
      // Ch3 Boss: `紫霞刺影魔神` (Colossal Zuma/Niumo Amethyst-Thunder Demon God with sweeping golden horns!)
      body.roundRect(-21 * s, -15 * s, 42 * s, 31 * s, 8 * s)
        .fill({ color: 0x2e1065 })
        .stroke({ color: ink, width: 3.0 });
      body.roundRect(-18 * s, -13 * s, 36 * s, 26 * s, 6 * s).stroke({ color: 0xfacc15, width: 2.2 });
      body.poly([-18 * s, -18 * s, -38 * s, -30 * s, -33 * s, -4 * s, -18 * s, -2 * s])
        .fill({ color: 0x4c1d95 })
        .stroke({ color: 0xc084fc, width: 2.2 });
      body.poly([18 * s, -18 * s, 38 * s, -30 * s, 33 * s, -4 * s, 18 * s, -2 * s])
        .fill({ color: 0x4c1d95 })
        .stroke({ color: 0xc084fc, width: 2.2 });
      body.circle(0, -2 * s, 8 * s).fill({ color: 0xc084fc }).stroke({ color: 0xfef08a, width: 2.4 });
      body.circle(0, -2 * s, 3.8 * s).fill({ color: 0xffffff });
      body.circle(0, -26 * s, 14 * s).fill({ color: 0x3b0764 }).stroke({ color: ink, width: 2.6 });
      body.poly([-11 * s, -32 * s, -29 * s, -49 * s, -16 * s, -28 * s]).fill({ color: 0xfacc15 }).stroke({ color: ink, width: 2.0 });
      body.poly([11 * s, -32 * s, 29 * s, -49 * s, 16 * s, -28 * s]).fill({ color: 0xfacc15 }).stroke({ color: ink, width: 2.0 });
      body.roundRect(-8 * s, -28 * s, 16 * s, 4.6 * s, 2 * s).fill({ color: 0x00f0ff });

      flash.roundRect(-22 * s, -38 * s, 44 * s, 53 * s, 8 * s).fill({ color: 0xffffff });
      break;
    }

    case 'boss_sword_guardian': {
      // Elite/Boss: `寒冰残月剑尊` (Mir Taoist Immortal Overlord with Bagua Frost-Gold Sword Wheel!)
      body.circle(0, -18 * s, 26 * s).stroke({ color: 0x00f0ff, width: 3.0, alpha: 0.84 });
      body.circle(0, -18 * s, 19.5 * s).stroke({ color: 0xfde047, width: 2.0, alpha: 0.8 });
      for (const [sx, sy] of [
        [-26, -34],
        [26, -34],
        [-28, 2],
        [28, 2],
      ]) {
        body.poly([sx * s, (sy - 13) * s, (sx + 3.8) * s, sy * s, sx * s, (sy + 10) * s, (sx - 3.8) * s, sy * s])
          .fill({ color: 0x00f0ff, alpha: 0.95 })
          .stroke({ color: 0xffffff, width: 1.5 });
      }
      body.poly([-15.5 * s, -14 * s, 15.5 * s, -14 * s, 21.5 * s, 16.5 * s, -21.5 * s, 16.5 * s])
        .fill({ color: 0x0f172a })
        .stroke({ color: 0xfde047, width: 2.4 });
      body.circle(0, -24 * s, 11.8 * s).fill({ color: 0xe0f2fe }).stroke({ color: ink, width: 2.2 });
      body.poly([0, -47 * s, 7 * s, -33 * s, 0, -30 * s, -7 * s, -33 * s])
        .fill({ color: 0xfbbf24 })
        .stroke({ color: 0x00f0ff, width: 1.8 });

      flash.circle(0, -22 * s, 14 * s).fill({ color: 0xffffff });
      flash.poly([-18 * s, -14 * s, 18 * s, -14 * s, 22 * s, 16 * s, -22 * s, 16 * s]).fill({ color: 0xffffff });
      break;
    }

    case 'boss_astral_mech': {
      // Ch4 Boss: `黄金耀阳圣主` (Imperial Golden-Sun Winged Sovereign Warlord with 6 Radiant Blade-Wings!)
      if (wingLeft && wingRight) {
        for (const [g, dir] of [
          [wingLeft, -1],
          [wingRight, 1],
        ] as const) {
          g.poly([0, -4 * s, dir * 24 * s, -30 * s, dir * 48 * s, -26 * s, dir * 34 * s, -6 * s, dir * 44 * s, 8 * s, dir * 18 * s, 8 * s])
            .fill({ color: 0xf59e0b })
            .stroke({ color: 0xfffbeb, width: 2.0 });
          g.poly([dir * 6 * s, -3 * s, dir * 38 * s, -22 * s, dir * 26 * s, -2 * s]).fill({ color: 0xff2e63, alpha: 0.78 });
        }
      }
      body.poly([-21 * s, -16 * s, 21 * s, -16 * s, 17 * s, 17 * s, -17 * s, 17 * s])
        .fill({ color: 0x451a03 })
        .stroke({ color: ink, width: 3.0 });
      body.poly([-18 * s, -14 * s, 18 * s, -14 * s, 14.5 * s, 14 * s, -14.5 * s, 14 * s])
        .stroke({ color: 0xfde047, width: 2.2 });
      body.circle(0, -2 * s, 8.8 * s).fill({ color: 0xff2e63 });
      body.circle(0, -2 * s, 4.6 * s).fill({ color: 0xffe600 });
      // Imperial Golden Crown War-Helm
      body.roundRect(-13.5 * s, -35 * s, 27 * s, 18.5 * s, 6 * s)
        .fill({ color: 0xb45309 })
        .stroke({ color: ink, width: 2.6 });
      body.poly([-13 * s, -34 * s, -18 * s, -49 * s, -6 * s, -38 * s, 0, -53 * s, 6 * s, -38 * s, 18 * s, -49 * s, 13 * s, -34 * s])
        .fill({ color: 0xffe600 })
        .stroke({ color: ink, width: 2.2 });
      body.roundRect(-9 * s, -27 * s, 18 * s, 4.8 * s, 2 * s).fill({ color: 0xffffff });

      flash.roundRect(-21 * s, -35 * s, 42 * s, 52 * s, 8 * s).fill({ color: 0xffffff });
      break;
    }

    case 'boss_crimson_dragon': {
      // Ch5 FLAGSHIP OVERLORD BOSS: `开天辟地·十彩神龙皇` / `刺影魔龙教主`!
      // Articulated dark-obsidian & molten-prismatic ribbed Dragon Wings + towering Demon-Dragon Horns!
      if (wingLeft && wingRight) {
        const drawDragonKingWing = (g: Graphics, dir: -1 | 1) => {
          g.poly([
            0,
            -5 * s,
            dir * 20 * s,
            -32 * s,
            dir * 60 * s,
            -37 * s,
            dir * 50 * s,
            -10 * s,
            dir * 61 * s,
            9 * s,
            dir * 38 * s,
            12 * s,
            dir * 30 * s,
            28 * s,
            dir * 16 * s,
            15 * s,
            dir * 6 * s,
            21 * s,
            0,
            10 * s,
          ])
            .fill({ color: 0x1c141d, alpha: 0.98 })
            .stroke({ color: ink, width: 3.2 });

          g.poly([
            dir * 6 * s,
            -2 * s,
            dir * 22 * s,
            -24 * s,
            dir * 50 * s,
            -28 * s,
            dir * 41 * s,
            -7 * s,
            dir * 49 * s,
            6 * s,
            dir * 30 * s,
            8 * s,
            dir * 24 * s,
            19 * s,
            dir * 12 * s,
            9 * s,
          ]).fill({ color: 0xb91c1c, alpha: 0.82 });

          g.poly([
            dir * 8 * s,
            -1 * s,
            dir * 22 * s,
            -16 * s,
            dir * 37 * s,
            -16 * s,
            dir * 28 * s,
            4 * s,
            dir * 14 * s,
            7 * s,
          ]).fill({ color: dir === -1 ? 0xff2e93 : 0x00f0ff, alpha: 0.36 });

          g.moveTo(0, -5 * s)
            .lineTo(dir * 20 * s, -32 * s)
            .lineTo(dir * 60 * s, -37 * s)
            .stroke({ color: 0xfbbf24, width: 3.2, cap: 'round', join: 'round' });
          g.poly([dir * 18 * s, -31 * s, dir * 24 * s, -44 * s, dir * 26 * s, -32 * s])
            .fill({ color: 0xfde047 })
            .stroke({ color: ink, width: 1.8 });
        };
        drawDragonKingWing(wingLeft, -1);
        drawDragonKingWing(wingRight, 1);
      }

      // Armored spined dragon tail
      body.moveTo(-10 * s, 10 * s)
        .quadraticCurveTo(-32 * s, 20 * s, -40 * s, 3 * s)
        .stroke({ color: ink, width: 9.5 * s, cap: 'round' });
      body.moveTo(-10 * s, 10 * s)
        .quadraticCurveTo(-32 * s, 20 * s, -40 * s, 3 * s)
        .stroke({ color: 0x7f1d1d, width: 6.5 * s, cap: 'round' });
      body.poly([-39 * s, 4 * s, -49 * s, -4 * s, -35 * s, -3 * s])
        .fill({ color: 0xfbbf24 })
        .stroke({ color: ink, width: 1.8 });

      // Towering obsidian-crimson Ciying spiked warlord torso
      body.roundRect(-21 * s, -16 * s, 42 * s, 32 * s, 10 * s)
        .fill({ color: 0x18131e })
        .stroke({ color: ink, width: 3.4 });
      body.poly([-18 * s, -14 * s, -31 * s, -24 * s, -25 * s, -4 * s, -16 * s, -4 * s])
        .fill({ color: 0x27272a })
        .stroke({ color: 0xfbbf24, width: 2.0 });
      body.poly([18 * s, -14 * s, 31 * s, -24 * s, 25 * s, -4 * s, 16 * s, -4 * s])
        .fill({ color: 0x27272a })
        .stroke({ color: 0xfbbf24, width: 2.0 });
      body.poly([-12 * s, -11 * s, 12 * s, -11 * s, 9 * s, 13 * s, -9 * s, 13 * s])
        .fill({ color: 0x7f1d1d })
        .stroke({ color: 0xf59e0b, width: 2.0 });
      // Ten-Color blazing furnace core!
      body.poly([0, -10.5 * s, 8.5 * s, 0, 0, 10.5 * s, -8.5 * s, 0])
        .fill({ color: 0xff2e93 })
        .stroke({ color: 0x00f0ff, width: 2.0 });
      body.circle(0, 0, 4.4 * s).fill({ color: 0xffe600 });
      body.circle(0, 0, 2.2 * s).fill({ color: 0xffffff });

      // Ferocious horned Demon-Dragon Overlord Head!
      body.poly([
        -16.5 * s,
        -24 * s,
        -12 * s,
        -38 * s,
        0,
        -42 * s,
        12 * s,
        -38 * s,
        16.5 * s,
        -24 * s,
        12 * s,
        -11 * s,
        0,
        -7.5 * s,
        -12 * s,
        -11 * s,
      ])
        .fill({ color: 0x271c26 })
        .stroke({ color: ink, width: 3.2 });
      body.poly([-10 * s, -34 * s, -35 * s, -58 * s, -23 * s, -34 * s, -15 * s, -26 * s])
        .fill({ color: 0x18181b })
        .stroke({ color: 0xfbbf24, width: 2.2 });
      body.poly([10 * s, -34 * s, 35 * s, -58 * s, 23 * s, -34 * s, 15 * s, -26 * s])
        .fill({ color: 0x18181b })
        .stroke({ color: 0xfbbf24, width: 2.2 });
      // Central Sovereign Crown Spike
      body.poly([0, -56 * s, 6 * s, -39 * s, -6 * s, -39 * s])
        .fill({ color: 0xffe600 })
        .stroke({ color: ink, width: 1.8 });
      body.poly([-10.5 * s, -27 * s, -3 * s, -23.5 * s, -8.5 * s, -21 * s]).fill({ color: 0xff5a1f });
      body.poly([10.5 * s, -27 * s, 3 * s, -23.5 * s, 8.5 * s, -21 * s]).fill({ color: 0xff5a1f });

      flash.poly([
        -15 * s,
        -24 * s,
        -11 * s,
        -36 * s,
        0,
        -40 * s,
        11 * s,
        -36 * s,
        15 * s,
        -24 * s,
        11 * s,
        -12 * s,
        0,
        -9 * s,
        -11 * s,
        -12 * s,
      ]).fill({ color: 0xfff3d6 });
      flash.poly([
        -18 * s,
        -13 * s,
        -25 * s,
        -18 * s,
        -21 * s,
        -4 * s,
        -16 * s,
        9 * s,
        0,
        14 * s,
        16 * s,
        9 * s,
        21 * s,
        -4 * s,
        25 * s,
        -18 * s,
        18 * s,
        -13 * s,
      ]).fill({ color: 0xffe4b5, alpha: 0.82 });
      break;
    }

    case 'training_dummy': {
      // Mengzhong Safe Town `土城大刀练功桩` (Iron-bound wooden post with Sabuk broadswords & dragon target!)
      body.ellipse(0, 12 * s, 15 * s, 6.4 * s)
        .fill({ color: 0x334155 })
        .stroke({ color: ink, width: 2.2 });
      body.moveTo(0, 11 * s).lineTo(0, -28 * s).stroke({ color: 0x5c2b1c, width: 6.0 * s, cap: 'round' });
      body.moveTo(-20 * s, -12 * s).lineTo(20 * s, -12 * s).stroke({ color: 0x78350f, width: 5.0 * s, cap: 'round' });
      body.roundRect(-13 * s, -20 * s, 26 * s, 24 * s, 6 * s)
        .fill({ color: 0x991b1b })
        .stroke({ color: ink, width: 2.4 });
      body.roundRect(-11 * s, -18 * s, 22 * s, 20 * s, 4 * s).stroke({ color: 0xfbbf24, width: 1.8 });
      body.circle(0, -8 * s, 6.8 * s).fill({ color: 0xfef3c7 }).stroke({ color: 0xf59e0b, width: 1.8 });
      body.circle(0, -8 * s, 3.0 * s).fill({ color: 0xff1e1e });
      body.circle(0, -29 * s, 10.4 * s).fill({ color: 0xfde68a }).stroke({ color: ink, width: 2.0 });
      body.arc(0, -30 * s, 11 * s, Math.PI, 0).fill({ color: 0xb45309 }).stroke({ color: ink, width: 2.0 });
      body.poly([-7 * s, -36 * s, -15 * s, -46 * s, -10 * s, -35 * s]).fill({ color: 0xfde047 }).stroke({ color: ink, width: 1.4 });
      body.poly([7 * s, -36 * s, 15 * s, -46 * s, 10 * s, -35 * s]).fill({ color: 0xfde047 }).stroke({ color: ink, width: 1.4 });

      flash.roundRect(-13 * s, -39 * s, 26 * s, 47 * s, 7 * s).fill({ color: 0xffffff });
      break;
    }
  }
}

/* ============================================================================
 * Modular Enemy Rig, Classic Mir Red HP Bar & 16-Cap Elite/Boss Nameplate Pool
 * ============================================================================ */

export class EnemyRigPool {
  readonly entityLayer = new Container();

  private readonly atlas: GlowTextureAtlas;
  private readonly telegraphLayer: Container;

  private readonly enemiesById = new Map<string, EnemyVisualRig>();
  private readonly activeEnemyIdsScratch = new Set<string>();
  private readonly telegraphsById = new Map<string, TelegraphNode>();
  private readonly activeTelegraphIdsScratch = new Set<string>();

  /** Hard-capped LRU cache (<= 16 textures) for Elite/Boss/Dummy overhead monster nameplates */
  private readonly nameplateCache = new Map<string, CachedMonsterNameplate>();

  constructor(atlas: GlowTextureAtlas, telegraphLayer: Container) {
    this.atlas = atlas;
    this.telegraphLayer = telegraphLayer;
    this.entityLayer.label = 'dungeon-entities';
    this.entityLayer.sortableChildren = true;
  }

  syncEnemies(enemies: readonly EnemyEntity[], _dt: number, elapsedSec: number): void {
    this.activeEnemyIdsScratch.clear();
    this.activeTelegraphIdsScratch.clear();

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.alive) continue;
      this.activeEnemyIdsScratch.add(e.id);

      let rig = this.enemiesById.get(e.id);
      if (!rig || rig.type !== e.type || rig.tier !== e.tier || rig.name !== e.name) {
        if (rig) {
          this.destroyRig(rig);
        }
        rig = this.createEnemyRig(e);
        this.enemiesById.set(e.id, rig);
        this.entityLayer.addChild(rig.container);
      }

      rig.container.position.set(e.x, e.y);
      rig.container.zIndex = e.y;

      const speed = Math.hypot(e.vx, e.vy);
      const isMoving = speed > 10;
      const phaseOffset = (e.id.charCodeAt(e.id.length - 1) || 0) * 0.7;

      if (e.type === 'training_dummy') {
        rig.bodyRoot.scale.x = 1;
        rig.bodyRoot.scale.y = 1;
        rig.bodyRoot.y = 0;
        if (e.hitFlashTimer > 0) {
          rig.bodyRoot.rotation =
            Math.sin(elapsedSec * 52) * clamp(e.hitFlashTimer * 2.2, 0.05, 0.28);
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

      if (rig.wingLeft && rig.wingRight) {
        const flap = Math.sin(elapsedSec * 6.2 + phaseOffset) * 0.25;
        rig.wingLeft.rotation = -0.08 + flap;
        rig.wingRight.rotation = 0.08 - flap;
      }

      if (e.hitFlashTimer > 0) {
        rig.flashGfx.visible = true;
        rig.flashGfx.alpha =
          e.tier === 'boss'
            ? clamp(e.hitFlashTimer * 4.2, 0.16, 0.45)
            : clamp(e.hitFlashTimer * 6.0, 0.22, 0.6);
      } else {
        rig.flashGfx.visible = false;
      }

      if (e.freezeTimer > 0) {
        rig.statusGlow.visible = true;
        rig.statusGlow.tint = 0x00e5ff;
        rig.statusGlow.alpha = 0.65;
      } else if (e.burnTimer > 0) {
        rig.statusGlow.visible = true;
        rig.statusGlow.tint = 0xff5a1f;
        rig.statusGlow.alpha = 0.55 + Math.sin(elapsedSec * 16) * 0.15;
      } else if (e.stunTimer > 0) {
        rig.statusGlow.visible = true;
        rig.statusGlow.tint = 0xfacc15;
        rig.statusGlow.alpha = 0.62;
      } else {
        rig.statusGlow.visible = false;
      }

      if (rig.eliteGlow.visible) {
        const pulse = 1 + Math.sin(elapsedSec * 5 + phaseOffset) * 0.1;
        rig.eliteGlow.scale.set((rig.baseRadius / 26) * pulse);
        rig.eliteRing.scale.set((rig.baseRadius / 30) * pulse);
        rig.eliteRing.rotation = elapsedSec * (e.tier === 'boss' ? 0.58 : 0.88);
        rig.eliteRing.alpha = 0.68 + Math.sin(elapsedSec * 6 + phaseOffset) * 0.18;
      }

      // Classic High-Saturation Legend of Mir Crimson-Red Monster HP Bars!
      const hpRatio = clamp(e.hp / Math.max(1, e.maxHp), 0, 1);
      const showHp = e.tier !== 'normal' || hpRatio < 0.999;
      rig.hpBarContainer.visible = showHp;
      if (showHp && Math.abs(hpRatio - rig.lastHpRatio) > 0.004) {
        rig.lastHpRatio = hpRatio;
        rig.hpBarFill.clear();
        const fillW = Math.max(2, rig.hpBarWidth * hpRatio);
        const h = rig.hpBarHeight;
        const leftX = -rig.hpBarWidth * 0.5;
        // Classic vivid Legend of Mir crimson red (`0xff1e1e`) + top ruby sheen
        const mainRed = e.tier === 'boss' ? 0xff1738 : 0xff1e1e;
        rig.hpBarFill.rect(leftX, -h * 0.5, fillW, h).fill({ color: mainRed });
        rig.hpBarFill
          .rect(leftX, -h * 0.5, fillW, Math.max(1.2, h * 0.34))
          .fill({ color: 0xff8a8a, alpha: 0.55 });
      }

      // Boss / Elite Red-Circle Attack Telegraph on floor
      if (e.telegraphTimer > 0) {
        this.activeTelegraphIdsScratch.add(e.id);
        let tele = this.telegraphsById.get(e.id);
        if (!tele) {
          const gfx = new Graphics();
          const ring = new Sprite(this.atlas.runeRing);
          ring.anchor.set(0.5);
          ring.blendMode = 'add';
          ring.tint = 0xff2e63;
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
          .fill({ color: 0xff2e63, alpha: 0.16 })
          .stroke({ color: 0xff2e63, width: 3.2, alpha: 0.94 });
        tele.gfx.circle(tx, ty, Math.max(4, tr * progress)).fill({ color: 0xff1744, alpha: 0.36 });

        tele.ring.position.set(tx, ty);
        tele.ring.scale.set((tr * 2.08) / 136);
        tele.ring.rotation = elapsedSec * 1.6;
        tele.ring.alpha = 0.62 + 0.32 * Math.sin(elapsedSec * 22);
      }
    }

    for (const [id, rig] of this.enemiesById) {
      if (!this.activeEnemyIdsScratch.has(id)) {
        this.destroyRig(rig);
        this.enemiesById.delete(id);
      }
    }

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
    const isDummy = e.tier === 'dummy';

    const shadow = new Graphics();
    shadow.ellipse(0, 6, e.radius * 0.98, e.radius * 0.44).fill({ color: 0x04050a, alpha: 0.66 });

    const eliteGlow = new Sprite(this.atlas.softGlow);
    eliteGlow.anchor.set(0.5);
    eliteGlow.blendMode = 'add';
    eliteGlow.position.set(0, -e.radius * 0.65);
    eliteGlow.visible = isElite || isBoss;
    eliteGlow.tint = isBoss ? 0xff2e63 : 0xc084fc;
    eliteGlow.alpha = isBoss ? 0.58 : 0.48;

    const eliteRingPivot = new Container();
    eliteRingPivot.position.set(0, 4);
    eliteRingPivot.scale.set(1.0, 0.52);
    eliteRingPivot.visible = isElite || isBoss;

    const eliteRing = new Sprite(this.atlas.runeRing);
    eliteRing.anchor.set(0.5);
    eliteRing.blendMode = 'add';
    eliteRing.tint = isBoss ? 0xffd700 : 0xd946ef;
    eliteRingPivot.addChild(eliteRing);

    const bodyRoot = new Container();
    let wingLeft: Graphics | null = null;
    let wingRight: Graphics | null = null;
    if (usesArticulatedWings(e.type)) {
      wingLeft = new Graphics();
      wingRight = new Graphics();
      const wy = e.tier === 'boss' ? -16 : -10;
      const wx = e.tier === 'boss' ? 12 : 8;
      wingLeft.position.set(-wx, wy);
      wingRight.position.set(wx, wy);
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

    drawMirEnemyBody(bodyGfx, flashGfx, wingLeft, wingRight, e.type, e.radius, isElite);
    bodyRoot.addChild(bodyGfx, flashGfx, statusGlow);

    // Classic Legend of Mir Red HP Bar (`sf05` sharp black border + bright crimson fill)
    const hpBarWidth = isBoss ? 96 : isElite ? 58 : isDummy ? 52 : 38;
    const hpBarHeight = isBoss ? 7.2 : isElite ? 5.8 : 4.8;
    const hpBarY = -e.radius * 1.98 - (isBoss ? 24 : isElite ? 14 : 11);

    const hpBarContainer = new Container();
    hpBarContainer.position.set(0, hpBarY);

    const hpBarBg = new Graphics();
    hpBarBg
      .rect(-hpBarWidth * 0.5 - 1.5, -hpBarHeight * 0.5 - 1.5, hpBarWidth + 3, hpBarHeight + 3)
      .fill({ color: 0x050508, alpha: 0.94 })
      .stroke({
        color: isBoss ? 0xfbbf24 : isElite ? 0xe879f9 : isDummy ? 0xd97706 : 0x1e293b,
        width: isBoss ? 1.6 : 1.1,
      });
    const hpBarFill = new Graphics();
    hpBarContainer.addChild(hpBarBg, hpBarFill);

    // Cached Overhead Monster Nameplate ONLY for Elites, Bosses & Town Dummy (<= 16 cached textures!)
    let nameplateSprite: Sprite | null = null;
    if (isBoss || isElite || isDummy) {
      const cached = this.getOrBakeMonsterNameplate(e.name, e.tier);
      nameplateSprite = new Sprite(cached.texture);
      nameplateSprite.anchor.set(0.5, 1.0);
      nameplateSprite.width = cached.width;
      nameplateSprite.height = cached.height;
      nameplateSprite.position.set(0, -hpBarHeight * 0.5 - 4);
      hpBarContainer.addChild(nameplateSprite);
    }

    container.addChild(eliteRingPivot, shadow, eliteGlow, bodyRoot, hpBarContainer);

    return {
      id: e.id,
      type: e.type,
      tier: e.tier,
      name: e.name,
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
      nameplateSprite,
      hpBarWidth,
      hpBarHeight,
      lastHpRatio: -1,
      baseRadius: e.radius,
    };
  }

  private getOrBakeMonsterNameplate(name: string, tier: EnemyTier): CachedMonsterNameplate {
    const key = `${tier}|${name}`;
    const existing = this.nameplateCache.get(key);
    if (existing) {
      this.nameplateCache.delete(key);
      this.nameplateCache.set(key, existing);
      return existing;
    }

    const baked = this.bakeMonsterNameplate(name, tier);
    this.nameplateCache.set(key, baked);

    while (this.nameplateCache.size > MAX_MONSTER_NAMEPLATE_CACHE) {
      const oldestKey = this.nameplateCache.keys().next().value;
      if (oldestKey === undefined) break;
      const evicted = this.nameplateCache.get(oldestKey);
      this.nameplateCache.delete(oldestKey);
      if (evicted && !evicted.texture.destroyed) {
        evicted.texture.destroy(true);
      }
    }

    return baked;
  }

  private bakeMonsterNameplate(name: string, tier: EnemyTier): CachedMonsterNameplate {
    const dpr = 2;
    const isBoss = tier === 'boss';
    const isElite = tier === 'elite';
    const display = isBoss ? `♛ ${name}` : isElite ? `★ ${name}` : `⚔ ${name}`;
    const font = isBoss
      ? '900 13px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif'
      : '800 11.5px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';

    const mCtx = getEnemyMeasureCtx();
    mCtx.font = font;
    const textW = mCtx.measureText(display).width;

    const padX = isBoss ? 11 : 8;
    const logicalW = Math.max(44, Math.ceil(textW + padX * 2));
    const logicalH = isBoss ? 23 : 19;

    const canvas = document.createElement('canvas');
    canvas.width = logicalW * dpr;
    canvas.height = logicalH * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to create 2D context for monster nameplate');
    }

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, logicalW, logicalH);

    // Dark translucent crimson/obsidian badge
    ctx.fillStyle = isBoss ? 'rgba(24, 5, 12, 0.88)' : 'rgba(10, 7, 16, 0.84)';
    ctx.beginPath();
    ctx.roundRect(0.8, 0.8, logicalW - 1.6, logicalH - 1.6, 4);
    ctx.fill();

    if (isBoss) {
      const grad = ctx.createLinearGradient(0, 0, logicalW, 0);
      grad.addColorStop(0, '#FF2E63');
      grad.addColorStop(0.5, '#FFD700');
      grad.addColorStop(1, '#FF2E63');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.45;
    } else if (isElite) {
      const grad = ctx.createLinearGradient(0, 0, logicalW, 0);
      grad.addColorStop(0, '#C084FC');
      grad.addColorStop(0.5, '#FDE047');
      grad.addColorStop(1, '#C084FC');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.2;
    } else {
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.1;
    }
    ctx.beginPath();
    ctx.roundRect(0.8, 0.8, logicalW - 1.6, logicalH - 1.6, 4);
    ctx.stroke();

    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#040207';
    ctx.lineWidth = 3.0;
    ctx.strokeText(display, logicalW * 0.5, logicalH * 0.5 + 0.5);

    ctx.fillStyle = isBoss ? '#FFE066' : isElite ? '#F5D0FE' : '#FDE68A';
    ctx.fillText(display, logicalW * 0.5, logicalH * 0.5 + 0.5);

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

  private destroyRig(rig: EnemyVisualRig): void {
    this.entityLayer.removeChild(rig.container);
    // Preserve shared cached nameplate texture while destroying rig display nodes!
    if (rig.nameplateSprite) {
      rig.nameplateSprite.removeFromParent();
      rig.nameplateSprite.destroy({ children: false, texture: false });
      rig.nameplateSprite = null;
    }
    rig.container.destroy({ children: true });
  }

  clearTelegraphs(): void {
    for (const [, tele] of this.telegraphsById) {
      this.telegraphLayer.removeChild(tele.gfx);
      this.telegraphLayer.removeChild(tele.ring);
      tele.gfx.destroy();
      tele.ring.destroy();
    }
    this.telegraphsById.clear();
  }

  destroy(): void {
    this.clearTelegraphs();
    for (const [, rig] of this.enemiesById) {
      this.destroyRig(rig);
    }
    this.enemiesById.clear();

    for (const entry of this.nameplateCache.values()) {
      if (!entry.texture.destroyed) {
        entry.texture.destroy(true);
      }
    }
    this.nameplateCache.clear();
    this.entityLayer.destroy({ children: true });
  }
}
