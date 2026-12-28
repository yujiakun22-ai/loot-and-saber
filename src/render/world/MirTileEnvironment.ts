import { CanvasSource, Container, Graphics, Sprite, Texture } from 'pixi.js';
import { CHAPTER_CONFIG } from '../../config/constants';
import type { DungeonChapterId, DungeonRoom, RoomDirection } from '../../types';
import { TWO_PI } from '../../utils/math';
import type { GlowTextureAtlas } from '../GlowTextures';

export type TownStationId = 'portal' | 'blacksmith' | 'blindbox' | 'altar' | 'dragon';

export interface TownStationPoint {
  id: TownStationId;
  x: number;
  y: number;
  label?: string;
  interactRadius?: number;
  color?: number;
}

const WALL_TOP_THICK = 52;
const WALL_SIDE_THICK = 34;
const WALL_BOTTOM_THICK = 34;
const TILE_SIZE = 64;
const MAX_CACHED_ENV_PLAQUES = 32;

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
  plaqueSprite: Sprite;
  phase: number;
  baseGlowScale: number;
  basePlaqueY: number;
}

interface CachedPlaqueTexture {
  texture: Texture;
  width: number;
  height: number;
}

interface StationVisualTheme {
  canonicalTitle: string;
  subBadge: string;
  themeColor: number;
  borderHex: string;
  textHex: string;
  subHex: string;
}

const STATION_THEMES: Readonly<Record<TownStationId, StationVisualTheme>> = {
  portal: {
    canonicalTitle: '盟重老兵·激情打宝',
    subBadge: '五大圣地 / 通天幻境 [F]',
    themeColor: 0x00e5ff,
    borderHex: '#38BDF8',
    textHex: '#7DD3FC',
    subHex: '#FDE047',
  },
  blacksmith: {
    canonicalTitle: '皇冠锻造炉',
    subBadge: '槽位100%无损强化 [F]',
    themeColor: 0xff7a1a,
    borderHex: '#FB923C',
    textHex: '#FED7AA',
    subHex: '#FBBF24',
  },
  blindbox: {
    canonicalTitle: '天关元宝寻宝',
    subBadge: '十连必爆十彩光柱 [F]',
    themeColor: 0xff2e93,
    borderHex: '#F472B6',
    textHex: '#FDE047',
    subHex: '#F9A8D4',
  },
  altar: {
    canonicalTitle: '特戒神装合成师',
    subBadge: '免费在线合成十彩套 [F]',
    themeColor: 0xfbbf24,
    borderHex: '#FACC15',
    textHex: '#FEF08A',
    subHex: '#34D399',
  },
  dragon: {
    canonicalTitle: '圣龙神兽使者',
    subBadge: '回收装备进化黄金圣龙 [F]',
    themeColor: 0x10f59a,
    borderHex: '#34D399',
    textHex: '#A7F3D0',
    subHex: '#FDE047',
  },
};

/** High-contrast dark Mir dungeon color palettes so Ten-Color Ciying beams & slashes pop vividly */
interface MirChapterPalette {
  floorBase: number;
  wallBase: number;
  accent: number;
  torchColor: number;
  warmFire: boolean;
}

const MIR_CHAPTER_PALETTES: Readonly<Record<DungeonChapterId, MirChapterPalette>> = {
  // Ch1: 妖月冥王窟
  ch1_goblin_mine: {
    floorBase: 0x17131c,
    wallBase: 0x2c2233,
    accent: 0xff2e63,
    torchColor: 0xff5a36,
    warmFire: true,
  },
  // Ch2: 绿毒浴血宫
  ch2_undead_crypt: {
    floorBase: 0x111916,
    wallBase: 0x1f3028,
    accent: 0x22c55e,
    torchColor: 0x22c55e,
    warmFire: false,
  },
  // Ch3: 寒冰紫霞境
  ch3_thunder_volcano: {
    floorBase: 0x131424,
    wallBase: 0x262445,
    accent: 0xc084fc,
    torchColor: 0x38bdf8,
    warmFire: false,
  },
  // Ch4: 残月耀阳殿
  ch4_astral_ruins: {
    floorBase: 0x17151f,
    wallBase: 0x302938,
    accent: 0xfbbf24,
    torchColor: 0xffa733,
    warmFire: true,
  },
  // Ch5: 开天辟地巅峰殿
  ch5_dragon_sanctum: {
    floorBase: 0x141016,
    wallBase: 0x2d1820,
    accent: 0xff4d1a,
    torchColor: 0xff5a1f,
    warmFire: true,
  },
};

let measureCtx: CanvasRenderingContext2D | null = null;
function getMeasureCtx(): CanvasRenderingContext2D {
  if (!measureCtx) {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 4;
    const ctx = c.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to create measure canvas context');
    }
    measureCtx = ctx;
  }
  return measureCtx;
}

/**
 * Modular Legend of Mir 2.5D Environment Renderer:
 * - Mengzhong Safe Town (`盟重省·土城安全区`) with golden `安全区` rune perimeter, Sabuk war-banners,
 *   roaring iron braziers, and 5 distinct NPC altars with pre-baked cached title plaques.
 * - 5 High-Contrast Dark Obsidian/Temple Mir Dungeons + `疯狂打宝·通天幻境` Colosseum.
 */
export class MirTileEnvironment {
  readonly floorLayer = new Container();
  readonly telegraphLayer = new Container();

  private readonly atlas: GlowTextureAtlas;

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

  private readonly torches: TorchNode[] = [];
  private readonly doors: DoorNode[] = [];
  private readonly townStations: TownStationNode[] = [];
  private readonly plaqueCache = new Map<string, CachedPlaqueTexture>();

  private highlightedTownStationId: TownStationId | null = null;
  private currentRoom: DungeonRoom | null = null;
  private lastChestOpened = false;

  constructor(atlas: GlowTextureAtlas) {
    this.atlas = atlas;
    this.floorLayer.label = 'dungeon-floor';
    this.telegraphLayer.label = 'dungeon-telegraphs';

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

  setHighlightedTownStation(id: TownStationId | null): void {
    this.highlightedTownStationId = id;
  }

  setTreasureChestOpened(opened: boolean): void {
    if (!this.currentRoom || this.currentRoom.type !== 'treasure') return;
    if (opened !== this.lastChestOpened) {
      this.lastChestOpened = opened;
      this.redrawTreasureChest(
        this.currentRoom.width * 0.5,
        this.currentRoom.height * 0.52,
        opened,
      );
    }
  }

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
    const mirPal = MIR_CHAPTER_PALETTES[chapterId];
    const w = room.width;
    const h = room.height;

    // Dark-ochre sandstone & obsidian for Mengzhong Town; deep high-contrast obsidian for Mir dungeons
    const floorBase = isTown ? 0x251d16 : isEndless ? 0x110e1f : mirPal.floorBase;
    const wallBase = isTown ? 0x453527 : isEndless ? 0x241c42 : mirPal.wallBase;
    const accent = isTown ? 0xfbbf24 : isEndless ? 0xffd700 : mirPal.accent;

    this.clearTorchesAndDoors();
    this.roomStaticGfx.clear();
    this.roomDecorGfx.clear();
    this.treasureChestGfx.clear();
    this.arenaRuneGlow.visible = false;
    this.arenaRuneRing.visible = false;
    this.treasureGlow.visible = false;
    this.treasureStar.visible = false;
    this.roomLabelLayer.visible = true;

    const g = this.roomStaticGfx;

    // 1. Deep void stone apron for screen-shake safety
    g.rect(-180, -180, w + 360, h + 360).fill({ color: darkenHex(floorBase, 0.28) });

    // 2. Recessed mortar bed + chiseled 2.5D Mir temple flagstones
    g.rect(0, 0, w, h).fill({ color: darkenHex(floorBase, 0.42) });
    const cols = Math.ceil(w / TILE_SIZE);
    const rows = Math.ceil(h / TILE_SIZE);
    const topBevelCol = lightenHex(floorBase, isTown ? 0.18 : 0.13);
    const bottomShadowCol = darkenHex(floorBase, 0.5);

    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        const px = tx * TILE_SIZE;
        const py = ty * TILE_SIZE;
        const tw = Math.min(TILE_SIZE - 3, w - px - 3);
        const th = Math.min(TILE_SIZE - 3, h - py - 3);
        if (tw <= 4 || th <= 4) continue;

        const rnd = hash2D(tx + room.index * 31, ty + chapter.index * 17);
        const rnd2 = hash2D(tx * 13 + 7, ty * 29 + room.index * 5);
        const shade = 0.86 + rnd * 0.26;
        const tileCol =
          shade >= 1
            ? lightenHex(floorBase, (shade - 1) * (isTown ? 0.36 : 0.26))
            : darkenHex(floorBase, shade);

        g.roundRect(px + 1.5, py + 1.5, tw, th, 4).fill({ color: tileCol });

        // Top-left 2.5D chiseled rim highlight
        g.moveTo(px + 4, py + 2.8)
          .lineTo(px + tw - 2, py + 2.8)
          .stroke({ color: topBevelCol, width: 1.3, alpha: isTown ? 0.48 : 0.36 });
        g.moveTo(px + 2.8, py + 4)
          .lineTo(px + 2.8, py + th - 2)
          .stroke({ color: topBevelCol, width: 1.0, alpha: 0.26 });

        // Bottom-right mortar shadow
        g.moveTo(px + 4, py + th + 0.5)
          .lineTo(px + tw + 0.5, py + th + 0.5)
          .stroke({ color: bottomShadowCol, width: 1.6, alpha: 0.76 });
        g.moveTo(px + tw + 0.5, py + 4)
          .lineTo(px + tw + 0.5, py + th + 0.5)
          .stroke({ color: bottomShadowCol, width: 1.4, alpha: 0.64 });

        if (rnd2 > 0.7) {
          g.roundRect(px + 10 + rnd * 12, py + 12 + rnd2 * 10, 14, 9, 2).fill({
            color: darkenHex(tileCol, 0.82),
            alpha: 0.44,
          });
        }

        // Mir Chapter-specific ancient rune inlays & fissures (subtle dark ground so neon pillars shine!)
        if (!isTown && !isEndless) {
          this.drawMirDungeonTileMotif(g, chapterId, tx, ty, cols, rows, px, py, tw, th, rnd, rnd2);
        } else if (isTown) {
          // Mengzhong desert sandstone grain + weathered obsidian border stones
          if (rnd > 0.78) {
            g.moveTo(px + 9, py + 18 + rnd2 * 16)
              .lineTo(px + 26, py + 24 + rnd * 12)
              .lineTo(px + 44, py + 20 + rnd2 * 10)
              .stroke({ color: 0x16100b, width: 1.3, alpha: 0.48 });
          } else if ((tx + ty) % 4 === 0) {
            g.poly([px + 31, py + 26, px + 36, py + 31, px + 31, py + 36, px + 26, py + 31])
              .fill({ color: 0xd97706, alpha: 0.2 });
          }
        } else if (isEndless && (tx + ty) % 3 === 0) {
          // Endless Tongtian Illusion Tower ancient gold-violet rune inlays
          g.roundRect(px + 15, py + 15, 31, 31, 5).stroke({
            color: (tx + ty) % 6 === 0 ? 0xf59e0b : 0xa855f7,
            width: 1.2,
            alpha: 0.24,
          });
        }
      }
    }

    // 3. Wall-cast ambient shadow rim
    g.rect(WALL_SIDE_THICK, WALL_TOP_THICK, w - WALL_SIDE_THICK * 2, 28).fill({
      color: 0x030408,
      alpha: 0.52,
    });
    g.rect(WALL_SIDE_THICK, WALL_TOP_THICK, 20, h - WALL_TOP_THICK - WALL_BOTTOM_THICK).fill({
      color: 0x030408,
      alpha: 0.34,
    });
    g.rect(w - WALL_SIDE_THICK - 20, WALL_TOP_THICK, 20, h - WALL_TOP_THICK - WALL_BOTTOM_THICK).fill({
      color: 0x030408,
      alpha: 0.34,
    });

    // 4. Heavy 2.5D Mir Fortress & Temple Masonry Walls
    this.drawPerimeterMasonry(g, w, h, wallBase, chapter.index, isTown, chapterId);

    // 5. Landmarks, Mengzhong Safe Zone or Mir Dungeon Reliefs
    const cx = w * 0.5;
    const cy = h * 0.52;
    const d = this.roomDecorGfx;

    if (!isTown && !isEndless) {
      this.drawMirDungeonLandmarks(d, chapterId, w, h, cx, cy);
    }

    if (room.type === 'endless_arena') {
      this.buildEndlessIllusionArena(d, w, h, cx, cy, endlessFloorNumber ?? Math.max(1, room.index + 1));
    } else if (room.type === 'boss') {
      const runeCol = chapterId === 'ch5_dragon_sanctum' ? 0xff4d1a : accent;
      d.circle(cx, cy, 174).stroke({ color: runeCol, width: 3.6, alpha: 0.48 });
      d.circle(cx, cy, 138).stroke({ color: 0xfbbf24, width: 2.2, alpha: 0.46 });
      d.circle(cx, cy, 80).stroke({ color: runeCol, width: 2.6, alpha: 0.52 });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TWO_PI;
        d.moveTo(cx + Math.cos(a) * 80, cy + Math.sin(a) * 80)
          .lineTo(cx + Math.cos(a) * 174, cy + Math.sin(a) * 174)
          .stroke({ color: i % 2 === 0 ? runeCol : 0xfbbf24, width: 2.2, alpha: 0.4 });
      }
      this.arenaRuneRing.visible = true;
      this.arenaRuneRing.position.set(cx, cy);
      this.arenaRuneRing.tint = runeCol;
      this.arenaRuneRing.scale.set(2.6);

      this.arenaRuneGlow.visible = true;
      this.arenaRuneGlow.position.set(cx, cy);
      this.arenaRuneGlow.tint = runeCol;
      this.arenaRuneGlow.scale.set(2.75);
    } else if (room.type === 'treasure') {
      d.roundRect(cx - 142, cy - 94, 284, 188, 16)
        .fill({ color: 0x3b0909, alpha: 0.76 })
        .stroke({ color: 0xfbbf24, width: 3.2, alpha: 0.85 });
      d.roundRect(cx - 130, cy - 82, 260, 164, 12).stroke({
        color: 0xfde047,
        width: 1.4,
        alpha: 0.5,
      });
      d.circle(cx, cy, 72)
        .fill({ color: 0x6b2c0c, alpha: 0.56 })
        .stroke({ color: 0xfde047, width: 2.6, alpha: 0.88 });
      this.treasureGlow.visible = true;
      this.treasureGlow.position.set(cx, cy);
      this.treasureGlow.tint = 0xfbbf24;
      this.treasureGlow.scale.set(1.88);
      this.treasureStar.visible = !room.chestOpened;
      this.treasureStar.position.set(cx, cy - 12);
      this.treasureStar.scale.set(0.68);
      this.redrawTreasureChest(cx, cy, Boolean(room.chestOpened));

      const chestPlaque = this.createPlaqueSprite(
        'treasure_chest_hint',
        '★ 天关秘宝宝箱',
        '靠近自动开启爆光柱',
        '#FACC15',
        '#FEF08A',
        '#F9A8D4',
      );
      chestPlaque.position.set(cx, cy - 58);
      this.roomLabelLayer.addChild(chestPlaque);
    } else if (room.type === 'elite') {
      d.circle(cx, cy, 122).stroke({ color: 0xc084fc, width: 2.6, alpha: 0.4 });
      d.circle(cx, cy, 88).stroke({ color: 0xfbbf24, width: 1.8, alpha: 0.34 });
      this.arenaRuneRing.visible = true;
      this.arenaRuneRing.position.set(cx, cy);
      this.arenaRuneRing.tint = 0xc084fc;
      this.arenaRuneRing.scale.set(1.88);
    } else if (room.type === 'town') {
      this.buildMengzhongTownSafeZone(w, h, townStationOverrides);
    } else if (room.type === 'start') {
      d.circle(cx, cy, 76).stroke({ color: 0x00e5ff, width: 2.4, alpha: 0.36 });
      this.arenaRuneGlow.visible = true;
      this.arenaRuneGlow.position.set(cx, cy);
      this.arenaRuneGlow.tint = 0x00e5ff;
      this.arenaRuneGlow.scale.set(1.35);
    }

    // 6. Roaring Forged-Iron Fire Braziers on Stone Pillars
    this.buildPerimeterBraziers(d, w, h, isTown, isEndless, mirPal);

    // 7. Room Doors (crimson sealed barrier vs glowing dimensional Mir portal)
    const directions: RoomDirection[] = ['north', 'south', 'west', 'east'];
    for (const dir of directions) {
      if (!room.doors[dir]) continue;
      this.createDoorNode(dir, w, h);
    }

    this.update(0, 0, room.cleared);
  }

  private drawMirDungeonTileMotif(
    g: Graphics,
    chapterId: DungeonChapterId,
    tx: number,
    ty: number,
    cols: number,
    rows: number,
    px: number,
    py: number,
    tw: number,
    _th: number,
    rnd: number,
    rnd2: number,
  ): void {
    if (chapterId === 'ch1_goblin_mine') {
      // 妖月冥王窟: eerie blood-moon crimson rune sigils & dark crypt fractures
      if (rnd > 0.87) {
        g.arc(px + 30, py + 30, 11, 0.35, Math.PI * 1.45).stroke({
          color: 0xff2e63,
          width: 1.6,
          alpha: 0.38,
        });
        g.circle(px + 34, py + 26, 2.2).fill({ color: 0xfde047, alpha: 0.48 });
      } else if (rnd < 0.14) {
        g.moveTo(px + 10, py + 18)
          .lineTo(px + 28, py + 33)
          .lineTo(px + 48, py + 24)
          .stroke({ color: 0x07050a, width: 2.0, alpha: 0.8 });
      }
    } else if (chapterId === 'ch2_undead_crypt') {
      // 绿毒浴血宫: venomous emerald & blood-crimson carved palace mortar seams
      if (rnd > 0.84) {
        g.moveTo(px + 10, py + 16)
          .lineTo(px + 29, py + 32)
          .lineTo(px + 49, py + 22)
          .stroke({ color: 0x050c08, width: 2.4, alpha: 0.88 });
        g.moveTo(px + 12, py + 17)
          .lineTo(px + 29, py + 32)
          .stroke({ color: rnd2 > 0.45 ? 0x22c55e : 0xe11d48, width: 1.3, alpha: 0.46 });
      } else if ((tx + ty) % 6 === 0) {
        g.poly([px + 30, py + 18, px + 40, py + 30, px + 30, py + 42, px + 20, py + 30]).stroke({
          color: 0x16a34a,
          width: 1.1,
          alpha: 0.24,
        });
      }
    } else if (chapterId === 'ch3_thunder_volcano') {
      // 寒冰紫霞境: ice-cyan frost fissures & Zuma/Zixia amethyst arcane glyphs
      if (rnd > 0.84) {
        const col = rnd2 > 0.5 ? 0x00e5ff : 0xc084fc;
        g.moveTo(px + 9, py + 20)
          .lineTo(px + 28, py + 31)
          .lineTo(px + 50, py + 21)
          .stroke({ color: col, width: 3.4, alpha: 0.22 });
        g.moveTo(px + 12, py + 21)
          .lineTo(px + 28, py + 31)
          .lineTo(px + 46, py + 23)
          .stroke({ color: 0xe0f2fe, width: 1.1, alpha: 0.58 });
      } else if ((tx % 4 === 0 && ty % 3 === 0) || rnd < 0.08) {
        g.roundRect(px + 16, py + 16, 30, 30, 4).stroke({
          color: 0xa855f7,
          width: 1.2,
          alpha: 0.26,
        });
      }
    } else if (chapterId === 'ch4_astral_ruins') {
      // 残月耀阳殿: imperial gold & crescent-cyan temple floor inlays
      if ((tx + ty) % 5 === 0 || rnd < 0.12) {
        const col = (tx + ty) % 2 === 0 ? 0xfbbf24 : 0x38bdf8;
        g.roundRect(px + 14, py + 14, 34, 34, 5).stroke({ color: col, width: 1.3, alpha: 0.28 });
        g.circle(px + 31, py + 31, 2.6).fill({ color: col, alpha: 0.42 });
      }
    } else if (chapterId === 'ch5_dragon_sanctum') {
      // 开天辟地巅峰殿: matching Scheme M3 screenshot! Dark volcanic obsidian + carved glowing ancient Mir runes!
      const edgeDistX = Math.min(tx, cols - 1 - tx);
      const edgeDistY = Math.min(ty, rows - 1 - ty);
      const nearPerimeter = edgeDistX <= 3 || edgeDistY <= 2;
      const crackThreshold = nearPerimeter ? 0.86 : 0.94;

      if (rnd > crackThreshold) {
        const off = 12 + ((rnd2 * 33) % 26);
        g.moveTo(px + 6, py + off)
          .lineTo(px + 26, py + off + 8)
          .lineTo(px + tw - 8, py + off + 2)
          .stroke({ color: 0x7f1d1d, width: 4.8, alpha: 0.34, cap: 'round' });
        g.moveTo(px + 9, py + off)
          .lineTo(px + 26, py + off + 8)
          .lineTo(px + tw - 12, py + off + 3)
          .stroke({ color: 0xff5a1f, width: 2.0, alpha: 0.68, cap: 'round' });
        g.circle(px + 26, py + off + 8, 1.4).fill({ color: 0xfde047, alpha: 0.78 });
      } else if ((tx % 3 === 1 && ty % 3 === 1) || rnd < 0.085) {
        // Carved glowing fiery-orange ancient Mir seal glyph (`古篆红印`) in stone tile!
        const gx = px + 31;
        const gy = py + 31;
        g.roundRect(gx - 12, gy - 12, 24, 24, 3).stroke({
          color: 0xea580c,
          width: 1.2,
          alpha: 0.34,
        });
        g.moveTo(gx - 6, gy - 5)
          .lineTo(gx + 6, gy - 5)
          .moveTo(gx, gy - 7)
          .lineTo(gx, gy + 7)
          .moveTo(gx - 5, gy + 3)
          .lineTo(gx + 5, gy + 6)
          .stroke({ color: 0xff6b2c, width: 1.5, alpha: 0.45, cap: 'round' });
      }
    }
  }

  private drawPerimeterMasonry(
    g: Graphics,
    w: number,
    h: number,
    wallBase: number,
    chapterIndex: number,
    isTown: boolean,
    chapterId: DungeonChapterId,
  ): void {
    const wallTopCap = darkenHex(wallBase, 0.48);
    const wallBrickDark = darkenHex(wallBase, 0.76);
    const wallLip = lightenHex(wallBase, 0.22);
    const mortarCol = darkenHex(wallBase, 0.34);

    g.rect(0, 0, w, 17).fill({ color: wallTopCap });
    g.rect(0, 17, w, WALL_TOP_THICK - 17).fill({ color: wallBase });

    const brickW = 56;
    const rowMidY = 34;
    for (let bx = 0; bx < w; bx += brickW) {
      const shadeA = hash2D(bx, chapterIndex * 7) > 0.5 ? wallBase : wallBrickDark;
      g.rect(bx + 1, 18, brickW - 2, rowMidY - 19).fill({ color: shadeA });
      g.moveTo(bx + 3, 19.5)
        .lineTo(bx + brickW - 4, 19.5)
        .stroke({ color: wallLip, width: 1.2, alpha: 0.44 });
      g.moveTo(bx, 17).lineTo(bx, rowMidY).stroke({ color: mortarCol, width: 1.8 });

      const ox = bx + brickW * 0.5;
      if (ox < w) {
        const shadeB = hash2D(ox, chapterIndex * 13) > 0.5 ? wallBrickDark : wallBase;
        g.rect(ox + 1, rowMidY + 1, brickW - 2, WALL_TOP_THICK - rowMidY - 2).fill({
          color: shadeB,
        });
        g.moveTo(ox + 3, rowMidY + 2.5)
          .lineTo(Math.min(w, ox + brickW - 4), rowMidY + 2.5)
          .stroke({ color: wallLip, width: 1.0, alpha: 0.32 });
        g.moveTo(ox, rowMidY).lineTo(ox, WALL_TOP_THICK).stroke({ color: mortarCol, width: 1.8 });
      }
    }
    g.moveTo(0, rowMidY).lineTo(w, rowMidY).stroke({ color: mortarCol, width: 1.8 });
    g.moveTo(0, 17).lineTo(w, 17).stroke({ color: wallLip, width: 2.4 });
    if (isTown || chapterId === 'ch5_dragon_sanctum' || chapterId === 'ch4_astral_ruins') {
      g.moveTo(WALL_SIDE_THICK, 17)
        .lineTo(w - WALL_SIDE_THICK, 17)
        .stroke({
          color: isTown ? 0xfbbf24 : chapterId === 'ch4_astral_ruins' ? 0xf59e0b : 0xff5a1f,
          width: 1.5,
          alpha: 0.48,
        });
    }
    g.moveTo(0, WALL_TOP_THICK).lineTo(w, WALL_TOP_THICK).stroke({ color: 0x04050a, width: 3.4 });

    // South wall
    g.rect(0, h - WALL_BOTTOM_THICK, w, WALL_BOTTOM_THICK).fill({ color: wallTopCap });
    g.rect(0, h - WALL_BOTTOM_THICK, w, 12).fill({ color: wallBase });
    for (let bx = 0; bx < w; bx += brickW) {
      g.moveTo(bx, h - WALL_BOTTOM_THICK)
        .lineTo(bx, h - WALL_BOTTOM_THICK + 12)
        .stroke({ color: mortarCol, width: 1.6 });
    }
    g.moveTo(0, h - WALL_BOTTOM_THICK)
      .lineTo(w, h - WALL_BOTTOM_THICK)
      .stroke({ color: wallLip, width: 2.2 });

    // West & East walls
    g.rect(0, 0, WALL_SIDE_THICK, h).fill({ color: wallTopCap });
    g.rect(
      WALL_SIDE_THICK - 11,
      WALL_TOP_THICK,
      11,
      h - WALL_TOP_THICK - WALL_BOTTOM_THICK,
    ).fill({ color: wallBase });
    g.rect(w - WALL_SIDE_THICK, 0, WALL_SIDE_THICK, h).fill({ color: wallTopCap });
    g.rect(w - WALL_SIDE_THICK, WALL_TOP_THICK, 11, h - WALL_TOP_THICK - WALL_BOTTOM_THICK).fill({
      color: wallBase,
    });
    for (let by = WALL_TOP_THICK; by < h - WALL_BOTTOM_THICK; by += 52) {
      g.moveTo(WALL_SIDE_THICK - 11, by)
        .lineTo(WALL_SIDE_THICK, by)
        .stroke({ color: mortarCol, width: 1.6 });
      g.moveTo(w - WALL_SIDE_THICK, by)
        .lineTo(w - WALL_SIDE_THICK + 11, by)
        .stroke({ color: mortarCol, width: 1.6 });
    }
    g.moveTo(WALL_SIDE_THICK, WALL_TOP_THICK)
      .lineTo(WALL_SIDE_THICK, h - WALL_BOTTOM_THICK)
      .stroke({ color: wallLip, width: 2.0 });
    g.moveTo(w - WALL_SIDE_THICK, WALL_TOP_THICK)
      .lineTo(w - WALL_SIDE_THICK, h - WALL_BOTTOM_THICK)
      .stroke({ color: wallLip, width: 2.0 });
  }

  private drawMirDungeonLandmarks(
    d: Graphics,
    chapterId: DungeonChapterId,
    w: number,
    h: number,
    cx: number,
    cy: number,
  ): void {
    const ink = 0x07060b;
    // Dragon-coiled dark stone columns along North temple wall (matching Scheme M3 screenshot!)
    for (const px of [w * 0.16, w * 0.84]) {
      d.roundRect(px - 18, 6, 36, WALL_TOP_THICK + 12, 5)
        .fill({ color: 0x221d28 })
        .stroke({ color: ink, width: 2.4 });
      d.roundRect(px - 22, WALL_TOP_THICK + 10, 44, 12, 3)
        .fill({ color: 0x302938 })
        .stroke({ color: ink, width: 2.0 });
      // Coiled dragon relief spiral on stone column
      d.moveTo(px - 12, 16)
        .quadraticCurveTo(px + 14, 26, px - 12, 38)
        .quadraticCurveTo(px + 14, 48, px - 8, 56)
        .stroke({ color: 0x64748b, width: 2.8, alpha: 0.55, cap: 'round' });
    }

    if (chapterId === 'ch1_goblin_mine') {
      // 妖月冥王窟: blood-moon demonic seal in center floor
      d.circle(cx, cy, 118).stroke({ color: 0xff2e63, width: 2.0, alpha: 0.24 });
      d.arc(cx, cy, 92, 0.3, Math.PI * 1.55).stroke({ color: 0xf43f5e, width: 3.2, alpha: 0.28 });
    } else if (chapterId === 'ch2_undead_crypt') {
      // 绿毒浴血宫: corner venomous emerald cauldron pools
      for (const [lx, ly] of [
        [WALL_SIDE_THICK + 44, WALL_TOP_THICK + 44],
        [w - WALL_SIDE_THICK - 44, WALL_TOP_THICK + 44],
        [WALL_SIDE_THICK + 44, h - WALL_BOTTOM_THICK - 44],
        [w - WALL_SIDE_THICK - 44, h - WALL_BOTTOM_THICK - 44],
      ]) {
        d.ellipse(lx, ly, 28, 17)
          .fill({ color: 0x064e3b, alpha: 0.78 })
          .stroke({ color: ink, width: 2.4 });
        d.ellipse(lx, ly, 18, 10).fill({ color: 0x22c55e, alpha: 0.68 });
        d.ellipse(lx, ly, 7, 3.8).fill({ color: 0xbbf7d0, alpha: 0.8 });
      }
    } else if (chapterId === 'ch3_thunder_volcano') {
      // 寒冰紫霞境: glowing amethyst & ice-crystal corner obelisks
      for (const [ox, oy] of [
        [WALL_SIDE_THICK + 52, WALL_TOP_THICK + 52],
        [w - WALL_SIDE_THICK - 52, WALL_TOP_THICK + 52],
        [WALL_SIDE_THICK + 52, h - WALL_BOTTOM_THICK - 52],
        [w - WALL_SIDE_THICK - 52, h - WALL_BOTTOM_THICK - 52],
      ]) {
        d.poly([ox, oy - 22, ox + 14, oy, ox, oy + 16, ox - 14, oy])
          .fill({ color: 0x1e1b4b })
          .stroke({ color: 0x00e5ff, width: 2.0, alpha: 0.82 });
        d.poly([ox, oy - 14, ox + 7, oy, ox, oy + 9, ox - 7, oy]).fill({
          color: 0xc084fc,
          alpha: 0.85,
        });
      }
    } else if (chapterId === 'ch4_astral_ruins') {
      // 残月耀阳殿: gilded sun-and-crescent imperial sanctuary border
      d.roundRect(
        WALL_SIDE_THICK + 22,
        WALL_TOP_THICK + 22,
        w - WALL_SIDE_THICK * 2 - 44,
        h - WALL_TOP_THICK - WALL_BOTTOM_THICK - 44,
        16,
      ).stroke({ color: 0xfbbf24, width: 2.2, alpha: 0.28 });
      d.circle(cx, cy, 128).stroke({ color: 0xf59e0b, width: 2.0, alpha: 0.26 });
    } else if (chapterId === 'ch5_dragon_sanctum') {
      // 开天辟地巅峰殿: molten corner lava veins + central ancient Mir rune ring & dragon-totem relief
      const lavaVeins: Array<[number, number, number, number, number, number]> = [
        [
          WALL_SIDE_THICK + 10,
          WALL_TOP_THICK + 52,
          WALL_SIDE_THICK + 78,
          WALL_TOP_THICK + 88,
          WALL_SIDE_THICK + 132,
          WALL_TOP_THICK + 148,
        ],
        [
          w - WALL_SIDE_THICK - 10,
          WALL_TOP_THICK + 56,
          w - WALL_SIDE_THICK - 82,
          WALL_TOP_THICK + 98,
          w - WALL_SIDE_THICK - 140,
          WALL_TOP_THICK + 142,
        ],
        [
          WALL_SIDE_THICK + 12,
          h - WALL_BOTTOM_THICK - 48,
          WALL_SIDE_THICK + 86,
          h - WALL_BOTTOM_THICK - 92,
          WALL_SIDE_THICK + 155,
          h - WALL_BOTTOM_THICK - 122,
        ],
        [
          w - WALL_SIDE_THICK - 12,
          h - WALL_BOTTOM_THICK - 52,
          w - WALL_SIDE_THICK - 92,
          h - WALL_BOTTOM_THICK - 88,
          w - WALL_SIDE_THICK - 148,
          h - WALL_BOTTOM_THICK - 134,
        ],
      ];
      for (const [x1, y1, x2, y2, x3, y3] of lavaVeins) {
        d.moveTo(x1, y1)
          .lineTo(x2, y2)
          .lineTo(x3, y3)
          .stroke({ color: 0x991b1b, width: 11, alpha: 0.36, cap: 'round', join: 'round' });
        d.moveTo(x1, y1)
          .lineTo(x2, y2)
          .lineTo(x3, y3)
          .stroke({ color: 0xff5a1f, width: 4.5, alpha: 0.8, cap: 'round', join: 'round' });
        d.moveTo(x1, y1)
          .lineTo(x2, y2)
          .lineTo(x3, y3)
          .stroke({ color: 0xfef08a, width: 1.6, alpha: 0.92, cap: 'round', join: 'round' });
      }

      // Glowing ancient Mir rune ring around central sanctum battleground (like Scheme M3 screenshot!)
      d.circle(cx, cy, 178).stroke({ color: 0xea580c, width: 2.4, alpha: 0.32 });
      d.circle(cx, cy, 152).stroke({ color: 0xf59e0b, width: 1.6, alpha: 0.28 });
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TWO_PI;
        const rx = cx + Math.cos(a) * 165;
        const ry = cy + Math.sin(a) * 165;
        d.circle(rx, ry, 2.8).fill({ color: i % 2 === 0 ? 0xff6b2c : 0xfde047, alpha: 0.48 });
      }
    }
  }

  private buildEndlessIllusionArena(
    d: Graphics,
    w: number,
    h: number,
    cx: number,
    cy: number,
    floorNum: number,
  ): void {
    const arenaR = Math.min(w, h) * 0.38;
    d.circle(cx, cy, arenaR)
      .fill({ color: 0x171130, alpha: 0.68 })
      .stroke({ color: 0xfbbf24, width: 3.8, alpha: 0.72 });
    d.circle(cx, cy, arenaR * 0.78).stroke({ color: 0xff2e93, width: 2.2, alpha: 0.52 });
    d.circle(cx, cy, arenaR * 0.46).stroke({ color: 0x00f0ff, width: 2.0, alpha: 0.48 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TWO_PI;
      d.moveTo(cx + Math.cos(a) * arenaR * 0.46, cy + Math.sin(a) * arenaR * 0.46)
        .lineTo(cx + Math.cos(a) * arenaR, cy + Math.sin(a) * arenaR)
        .stroke({ color: i % 2 === 0 ? 0xfbbf24 : 0xa855f7, width: 1.8, alpha: 0.38 });
    }
    this.arenaRuneRing.visible = true;
    this.arenaRuneRing.position.set(cx, cy);
    this.arenaRuneRing.tint = 0xffd700;
    this.arenaRuneRing.scale.set((arenaR * 2) / 138);

    this.arenaRuneGlow.visible = true;
    this.arenaRuneGlow.position.set(cx, cy);
    this.arenaRuneGlow.tint = 0xa855f7;
    this.arenaRuneGlow.scale.set(2.8);

    const isBossFloor = floorNum % 5 === 0;
    const title = isBossFloor
      ? `疯狂打宝·通天幻境 B${floorNum}层 [教主层]`
      : `疯狂打宝·通天幻境 B${floorNum}层`;
    const emblem = this.createPlaqueSprite(
      `endless_f_${floorNum}`,
      title,
      '百倍爆率 · 十彩神装圣地',
      isBossFloor ? '#FF2E93' : '#FACC15',
      isBossFloor ? '#FFE066' : '#E9D5FF',
      '#67E8F9',
    );
    emblem.position.set(cx, cy + 72);
    emblem.alpha = 0.86;
    this.roomLabelLayer.addChild(emblem);
  }

  /**
   * Builds authentic Legend of Mir **盟重省·土城安全区** (`Mengzhong Province Safe Zone`):
   * - Weathered desert-ochre & obsidian processional avenues
   * - Glowing golden `安全区` octagonal/rectangular rune perimeter boundary line + corner rune pylons
   * - Sabuk (`沙巴克`) imperial crimson-gold war-banners
   * - All 5 Mengzhong NPC stations (`portal`, `blacksmith`, `blindbox`, `altar`, `dragon`) with pre-baked plaques
   */
  private buildMengzhongTownSafeZone(
    w: number,
    h: number,
    overrides?: readonly TownStationPoint[],
  ): void {
    const cx = w * 0.5;
    const cy = h * 0.52;
    const d = this.roomDecorGfx;
    const ink = 0x09070c;

    // 1. Dark-obsidian & ochre royal Mengzhong stone processional crossroads
    d.roundRect(cx - 60, WALL_TOP_THICK + 16, 120, h - WALL_TOP_THICK - WALL_BOTTOM_THICK - 32, 10)
      .fill({ color: 0x1b1510, alpha: 0.84 })
      .stroke({ color: 0xb45309, width: 2.4, alpha: 0.68 });
    d.roundRect(WALL_SIDE_THICK + 24, cy - 52, w - WALL_SIDE_THICK * 2 - 48, 104, 10)
      .fill({ color: 0x1b1510, alpha: 0.84 })
      .stroke({ color: 0xb45309, width: 2.4, alpha: 0.68 });

    // 2. Classic Legend of Mir Glowing Golden `安全区` Rune Perimeter Line!
    const szW = 390;
    const szH = 250;
    const szX = cx - szW * 0.5;
    const szY = cy - szH * 0.5;
    // Outer soft golden halo band
    d.roundRect(szX - 3, szY - 3, szW + 6, szH + 6, 16).stroke({
      color: 0xf59e0b,
      width: 7.5,
      alpha: 0.22,
    });
    // Crisp double-gold `安全区` rune boundary line
    d.roundRect(szX, szY, szW, szH, 14)
      .fill({ color: 0x1c140d, alpha: 0.48 })
      .stroke({ color: 0xfde047, width: 2.6, alpha: 0.86 });
    d.roundRect(szX + 7, szY + 7, szW - 14, szH - 14, 10).stroke({
      color: 0x34d399,
      width: 1.3,
      alpha: 0.48,
    });
    // Corner golden Safe-Zone ward pylons
    for (const [px, py] of [
      [szX + 4, szY + 4],
      [szX + szW - 4, szY + 4],
      [szX + 4, szY + szH - 4],
      [szX + szW - 4, szY + szH - 4],
    ]) {
      d.poly([px, py - 9, px + 9, py, px, py + 9, px - 9, py])
        .fill({ color: 0xb45309 })
        .stroke({ color: 0xfef08a, width: 1.8 });
      d.circle(px, py, 3).fill({ color: 0x10f59a });
    }

    // 3. Central Mengzhong Sun-Dragon Safe Zone Medallion
    d.circle(cx, cy, 96).fill({ color: 0x221913 }).stroke({ color: ink, width: 3.2 });
    d.circle(cx, cy, 92).stroke({ color: 0xd97706, width: 3.0, alpha: 0.82 });
    d.circle(cx, cy, 74).stroke({ color: 0xfde047, width: 1.5, alpha: 0.5 });
    d.circle(cx, cy, 48)
      .fill({ color: 0x332114, alpha: 0.8 })
      .stroke({ color: 0xf59e0b, width: 2.0, alpha: 0.72 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TWO_PI;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      d.moveTo(cx + ca * 22, cy + sa * 22)
        .lineTo(cx + ca * 88, cy + sa * 88)
        .stroke({
          color: i % 2 === 0 ? 0xfbbf24 : 0xb45309,
          width: i % 2 === 0 ? 2.2 : 1.4,
          alpha: 0.56,
        });
      d.circle(cx + ca * 84, cy + sa * 84, 2.8).fill({ color: 0xfde047, alpha: 0.76 });
    }
    d.poly([cx, cy - 22, cx + 14, cy, cx, cy + 22, cx - 14, cy])
      .fill({ color: 0x991b1b, alpha: 0.88 })
      .stroke({ color: 0xfde047, width: 2.0 });

    // Cached Safe Zone plaque anchored neatly on the south golden perimeter border
    const safePlaque = this.createPlaqueSprite(
      'mengzhong_safe_zone_plaque',
      '❖ 盟重省 · 土城安全区 ❖',
      '沙巴克荣耀圣地 · 自动回血免伤',
      '#FACC15',
      '#FFE066',
      '#6EE7B7',
    );
    safePlaque.position.set(cx, szY + szH - 2);
    safePlaque.alpha = 0.92;
    this.roomLabelLayer.addChild(safePlaque);

    // 4. Sabuk Imperial War-Banners (`沙巴克皇城战旗`) flanking the North Portal Plaza
    for (const bx of [cx - 215, cx + 215]) {
      const by = WALL_TOP_THICK + 28;
      // Stone base + iron spear flagpole
      d.ellipse(bx, by + 26, 15, 7).fill({ color: 0x262026 }).stroke({ color: ink, width: 2.0 });
      d.moveTo(bx, by + 24).lineTo(bx, by - 46).stroke({ color: 0xd97706, width: 3.6, cap: 'round' });
      d.poly([bx, by - 56, bx + 5, by - 44, bx - 5, by - 44])
        .fill({ color: 0xfef08a })
        .stroke({ color: ink, width: 1.4 });
      // Swallowtail crimson-and-gold Sabuk imperial war-banner
      d.poly([
        bx - 16,
        by - 40,
        bx + 16,
        by - 40,
        bx + 18,
        by + 8,
        bx + 8,
        by - 2,
        bx,
        by + 12,
        bx - 8,
        by - 2,
        bx - 18,
        by + 8,
      ])
        .fill({ color: 0x991b1b })
        .stroke({ color: 0xfbbf24, width: 2.0 });
      // Golden Sabuk diamond crest inside banner
      d.poly([bx, by - 31, bx + 8, by - 20, bx, by - 9, bx - 8, by - 20])
        .fill({ color: 0xfbbf24 })
        .stroke({ color: 0xfffbeb, width: 1.0 });
    }

    this.arenaRuneRing.visible = true;
    this.arenaRuneRing.position.set(cx, cy);
    this.arenaRuneRing.tint = 0xfbbf24;
    this.arenaRuneRing.scale.set(1.48);

    this.arenaRuneGlow.visible = true;
    this.arenaRuneGlow.position.set(cx, cy);
    this.arenaRuneGlow.tint = 0xffa733;
    this.arenaRuneGlow.scale.set(1.75);

    // 5. All 5 Mengzhong Town Interactive Stations (guaranteeing `dragon` at (1035, 685)!)
    const defaults: TownStationPoint[] = [
      { id: 'portal', x: 680, y: 215, label: '盟重老兵·激情打宝' },
      { id: 'blacksmith', x: 245, y: 430, label: '皇冠锻造炉' },
      { id: 'blindbox', x: 1115, y: 430, label: '天关元宝寻宝' },
      { id: 'altar', x: 325, y: 685, label: '特戒神装合成师' },
      { id: 'dragon', x: 1035, y: 685, label: '圣龙神兽使者' },
    ];

    const stationList: TownStationPoint[] = [];
    if (overrides && overrides.length > 0) {
      for (let i = 0; i < overrides.length; i++) {
        const st = overrides[i];
        const fallback = defaults.find((x) => x.id === st.id);
        stationList.push({
          id: st.id,
          x: st.x,
          y: st.y,
          label: st.label ?? fallback?.label ?? st.id,
        });
      }
      // Guarantee all 5 Mengzhong stations render even if an older 4-station override was supplied
      for (let i = 0; i < defaults.length; i++) {
        const def = defaults[i];
        if (!stationList.some((s) => s.id === def.id)) {
          stationList.push(def);
        }
      }
    } else {
      stationList.push(...defaults);
    }

    for (let i = 0; i < stationList.length; i++) {
      this.createMengzhongStationNode(stationList[i], i);
    }
  }

  private createMengzhongStationNode(st: TownStationPoint, index: number): void {
    const theme = STATION_THEMES[st.id];
    const container = new Container();
    container.position.set(st.x, st.y);

    const floorRingPivot = new Container();
    floorRingPivot.position.set(0, 14);
    floorRingPivot.scale.set(1.0, 0.54);

    const floorRing = new Sprite(this.atlas.runeRing);
    floorRing.anchor.set(0.5);
    floorRing.blendMode = 'add';
    floorRing.tint = theme.themeColor;
    floorRing.scale.set(1.06);
    floorRingPivot.addChild(floorRing);

    const glow = new Sprite(this.atlas.softGlow);
    glow.anchor.set(0.5);
    glow.blendMode = 'add';
    glow.tint = theme.themeColor;
    glow.position.set(0, -10);
    const baseGlowScale = st.id === 'portal' ? 1.8 : 1.32;
    glow.scale.set(baseGlowScale);

    let spinSprite: Sprite | null = null;
    const prop = new Graphics();
    const ink = 0x09070c;

    if (st.id === 'portal') {
      // 盟重老兵·激情打宝: Stepped stone dimensional gate + glowing cyan-emerald Mir teleport vortex (ref_06.jpg!)
      prop.ellipse(0, 12, 58, 22).fill({ color: 0x29221c }).stroke({ color: ink, width: 2.6 });
      prop.ellipse(0, 8, 48, 17).fill({ color: 0x382e26 }).stroke({ color: 0xd97706, width: 1.8 });
      prop.roundRect(-58, -56, 18, 70, 4).fill({ color: 0x293242 }).stroke({ color: ink, width: 2.6 });
      prop.roundRect(40, -56, 18, 70, 4).fill({ color: 0x293242 }).stroke({ color: ink, width: 2.6 });
      prop.roundRect(-54, -52, 10, 62, 2).stroke({ color: 0xfbbf24, width: 1.5 });
      prop.roundRect(44, -52, 10, 62, 2).stroke({ color: 0xfbbf24, width: 1.5 });
      prop.roundRect(-64, -70, 128, 20, 6).fill({ color: 0x1b2230 }).stroke({ color: ink, width: 2.8 });
      prop.roundRect(-60, -66, 120, 12, 4).stroke({ color: 0xfbbf24, width: 1.8 });
      prop.poly([0, -82, 14, -66, 0, -52, -14, -66])
        .fill({ color: 0xf59e0b })
        .stroke({ color: ink, width: 2.0 });
      prop.circle(0, -66, 4.2).fill({ color: 0x00f0ff });
      prop.ellipse(0, -18, 37, 36)
        .fill({ color: 0x083344, alpha: 0.9 })
        .stroke({ color: 0x00e5ff, width: 3.2 });
      prop.ellipse(0, -18, 24, 24).fill({ color: 0x10f59a, alpha: 0.36 });

      spinSprite = new Sprite(this.atlas.runeRing);
      spinSprite.anchor.set(0.5);
      spinSprite.blendMode = 'add';
      spinSprite.tint = 0x00f0ff;
      spinSprite.position.set(0, -18);
      spinSprite.scale.set(0.58);
    } else if (st.id === 'blacksmith') {
      // 皇冠锻造炉: Crown-crested roaring dragon furnace + forged dark-steel anvil
      prop.roundRect(-48, -46, 96, 40, 6).fill({ color: 0x241d22 }).stroke({ color: ink, width: 2.6 });
      prop.roundRect(-44, -42, 88, 32, 4).stroke({ color: 0xd97706, width: 1.8 });
      // Shanda Golden Crown emblem above furnace
      prop.poly([-14, -46, -17, -58, -6, -51, 0, -61, 6, -51, 17, -58, 14, -46])
        .fill({ color: 0xfbbf24 })
        .stroke({ color: ink, width: 1.8 });
      prop.ellipse(0, -26, 28, 12.5).fill({ color: 0xdc2626 }).stroke({ color: 0xf59e0b, width: 2.2 });
      prop.ellipse(0, -26, 19, 7.5).fill({ color: 0xff6b2c });
      prop.ellipse(0, -26, 10, 4).fill({ color: 0xfef08a });
      // Heavy steel anvil
      prop.poly([-25, 4, 25, 4, 19, 15, -19, 15]).fill({ color: 0x16131a }).stroke({ color: ink, width: 2.2 });
      prop.roundRect(-15, -7, 30, 12, 2).fill({ color: 0x334155 }).stroke({ color: ink, width: 1.8 });
      prop.poly([-33, -8, 28, -8, 40, -15, -24, -15])
        .fill({ color: 0x475569 })
        .stroke({ color: ink, width: 2.2 });
      prop.moveTo(-22, -13.5).lineTo(35, -13.5).stroke({ color: 0xf1f5f9, width: 2.0 });

      spinSprite = new Sprite(this.atlas.ember);
      spinSprite.anchor.set(0.5);
      spinSprite.blendMode = 'add';
      spinSprite.tint = 0xfde047;
      spinSprite.position.set(0, -28);
      spinSprite.scale.set(0.58);
    } else if (st.id === 'blindbox') {
      // 天关元宝寻宝: Imperial crimson-gold pavilion + Ten-Color treasure chest & sycee gold ingots
      prop.roundRect(-50, -12, 100, 30, 6).fill({ color: 0x3d1a12 }).stroke({ color: ink, width: 2.6 });
      prop.roundRect(-46, -9, 92, 24, 4).stroke({ color: 0xfbbf24, width: 1.8 });
      prop.poly([-56, -34, 56, -34, 48, -58, -48, -58])
        .fill({ color: 0x991b1b })
        .stroke({ color: ink, width: 2.6 });
      for (let sx = -32; sx <= 32; sx += 16) {
        prop.rect(sx - 4, -56, 8, 21).fill({ color: 0xfbbf24, alpha: 0.8 });
      }
      prop.moveTo(-56, -34).lineTo(56, -34).stroke({ color: 0xfde047, width: 2.4 });
      // Ten-Color radiant treasure casket + flanked gold ingots
      prop.roundRect(-16, -24, 32, 20, 3).fill({ color: 0x78350f }).stroke({ color: 0xfde047, width: 2.0 });
      prop.roundRect(-15, -15, 30, 4, 1).fill({ color: 0xfbbf24 });
      prop.poly([0, -19, 5, -13, 0, -7, -5, -13]).fill({ color: 0xff2e93 }).stroke({ color: 0x00f0ff, width: 1.3 });
      // Mini gold ingots (`元宝`) on counter
      prop.ellipse(-28, -4, 7, 3.5).fill({ color: 0xfbbf24 }).stroke({ color: ink, width: 1.2 });
      prop.ellipse(28, -4, 7, 3.5).fill({ color: 0xfbbf24 }).stroke({ color: ink, width: 1.2 });

      spinSprite = new Sprite(this.atlas.ciyingSpark);
      spinSprite.anchor.set(0.5);
      spinSprite.blendMode = 'add';
      spinSprite.tint = 0xff2e93;
      spinSprite.position.set(0, -15);
      spinSprite.scale.set(0.52);
    } else if (st.id === 'altar') {
      // 特戒神装合成师: Octagonal Ten-Color synthesis cauldron (`十彩铸神鼎`) + levitating Paralysis Ring & crystal
      prop.circle(0, 2, 40).fill({ color: 0x211510 }).stroke({ color: ink, width: 2.8 });
      prop.circle(0, 2, 36).stroke({ color: 0xf59e0b, width: 2.4 });
      prop.circle(0, 2, 24).fill({ color: 0x3b1708 }).stroke({ color: 0xfde047, width: 1.8 });
      // Levitating Special Ring halo + Ten-Color prism crystal
      prop.ellipse(0, -22, 18, 8).stroke({ color: 0x00f0ff, width: 2.4 });
      prop.poly([0, -45, 13, -24, 6, -6, -6, -6, -13, -24])
        .fill({ color: 0xf59e0b })
        .stroke({ color: ink, width: 2.2 });
      prop.poly([0, -39, 7, -24, 0, -10, -7, -24]).fill({ color: 0xff2e93 });
      prop.poly([0, -33, 3.5, -24, 0, -15, -3.5, -24]).fill({ color: 0xffffff });

      spinSprite = new Sprite(this.atlas.star);
      spinSprite.anchor.set(0.5);
      spinSprite.blendMode = 'add';
      spinSprite.tint = 0xfde047;
      spinSprite.position.set(0, -24);
      spinSprite.scale.set(0.58);
    } else {
      // 圣龙神兽使者 (`dragon` at 1035, 685): Sculpted Golden Dragon Totem Altar + Jade Spirit Orb!
      prop.ellipse(0, 6, 42, 18).fill({ color: 0x1b2420 }).stroke({ color: ink, width: 2.8 });
      prop.ellipse(0, 3, 34, 14).fill({ color: 0x133328 }).stroke({ color: 0x10f59a, width: 2.0 });
      // Coiled golden dragon statue pillar + horned dragon head crest
      prop.roundRect(-16, -34, 32, 38, 6)
        .fill({ color: 0x292524 })
        .stroke({ color: 0xfbbf24, width: 2.0 });
      // Sweeping golden dragon wings on pedestal
      prop.poly([-14, -18, -38, -38, -30, -12, -14, -4])
        .fill({ color: 0xd97706 })
        .stroke({ color: ink, width: 2.0 });
      prop.poly([14, -18, 38, -38, 30, -12, 14, -4])
        .fill({ color: 0xd97706 })
        .stroke({ color: ink, width: 2.0 });
      // Golden dragon head & horns cradling levitating Divine Beast soul orb
      prop.poly([-11, -34, -20, -49, -6, -39, 0, -46, 6, -39, 20, -49, 11, -34])
        .fill({ color: 0xfbbf24 })
        .stroke({ color: ink, width: 1.8 });
      prop.circle(0, -24, 9.5).fill({ color: 0x10f59a }).stroke({ color: 0xfef08a, width: 2.0 });
      prop.circle(0, -24, 4.5).fill({ color: 0xffffff });

      spinSprite = new Sprite(this.atlas.ciyingSpark);
      spinSprite.anchor.set(0.5);
      spinSprite.blendMode = 'add';
      spinSprite.tint = 0x10f59a;
      spinSprite.position.set(0, -24);
      spinSprite.scale.set(0.56);
    }

    // Crisp cached Canvas2D NPC Title Plaque (zero per-frame PIXI.Text layout!)
    const plaqueSprite = this.createPlaqueSprite(
      `npc_station_${st.id}`,
      `★ ${theme.canonicalTitle}`,
      theme.subBadge,
      theme.borderHex,
      theme.textHex,
      theme.subHex,
    );
    const basePlaqueY = st.id === 'portal' ? (st.y < 190 ? 50 : -92) : -76;
    plaqueSprite.position.set(0, basePlaqueY);

    container.addChild(floorRingPivot, glow, prop);
    if (spinSprite) container.addChild(spinSprite);
    container.addChild(plaqueSprite);
    this.townStationLayer.addChild(container);

    this.townStations.push({
      id: st.id,
      container,
      floorRingPivot,
      floorRing,
      glow,
      spinSprite,
      plaqueSprite,
      phase: index * 1.35,
      baseGlowScale,
      basePlaqueY,
    });
  }

  private createPlaqueSprite(
    cacheKey: string,
    titleText: string,
    subText: string,
    borderHex: string,
    titleHex: string,
    subHex: string,
  ): Sprite {
    let cached = this.plaqueCache.get(cacheKey);
    if (!cached) {
      cached = this.bakePlaqueTexture(titleText, subText, borderHex, titleHex, subHex);
      if (this.plaqueCache.size >= MAX_CACHED_ENV_PLAQUES) {
        const oldestKey = this.plaqueCache.keys().next().value;
        if (oldestKey !== undefined) {
          const old = this.plaqueCache.get(oldestKey);
          this.plaqueCache.delete(oldestKey);
          if (old && !old.texture.destroyed) old.texture.destroy(true);
        }
      }
      this.plaqueCache.set(cacheKey, cached);
    }
    const sp = new Sprite(cached.texture);
    sp.anchor.set(0.5);
    sp.width = cached.width;
    sp.height = cached.height;
    return sp;
  }

  private bakePlaqueTexture(
    titleText: string,
    subText: string,
    borderHex: string,
    titleHex: string,
    subHex: string,
  ): CachedPlaqueTexture {
    const dpr = 2;
    const mCtx = getMeasureCtx();
    const titleFont = '900 13px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
    const subFont = '700 10.5px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';

    mCtx.font = titleFont;
    const w1 = mCtx.measureText(titleText).width;
    mCtx.font = subFont;
    const w2 = subText ? mCtx.measureText(subText).width : 0;

    const padX = 12;
    const logicalW = Math.ceil(Math.max(w1, w2) + padX * 2);
    const logicalH = subText ? 36 : 22;

    const canvas = document.createElement('canvas');
    canvas.width = logicalW * dpr;
    canvas.height = logicalH * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to acquire 2D context for NPC plaque');
    }

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, logicalW, logicalH);

    // Dark obsidian translucent plaque body
    ctx.fillStyle = 'rgba(8, 6, 13, 0.86)';
    ctx.beginPath();
    ctx.roundRect(1, 1, logicalW - 2, logicalH - 2, 5);
    ctx.fill();

    // Subtle top gilded sheen
    const topSheen = ctx.createLinearGradient(0, 1, 0, logicalH * 0.5);
    topSheen.addColorStop(0, 'rgba(255, 255, 255, 0.09)');
    topSheen.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = topSheen;
    ctx.fillRect(2, 2, logicalW - 4, logicalH * 0.45);

    // Crisp outer colored border + subtle inner antique gold hairline
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(1, 1, logicalW - 2, logicalH - 2, 5);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 224, 102, 0.22)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.roundRect(3, 3, logicalW - 6, logicalH - 6, 3.5);
    ctx.stroke();

    // Crisp outlined Chinese title & subtitle
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';

    const titleY = subText ? 11.5 : logicalH * 0.5 + 0.5;
    ctx.font = titleFont;
    ctx.strokeStyle = '#050308';
    ctx.lineWidth = 3.2;
    ctx.strokeText(titleText, logicalW * 0.5, titleY);
    ctx.fillStyle = titleHex;
    ctx.fillText(titleText, logicalW * 0.5, titleY);

    if (subText) {
      const subY = 26;
      ctx.font = subFont;
      ctx.strokeStyle = '#050308';
      ctx.lineWidth = 2.6;
      ctx.strokeText(subText, logicalW * 0.5, subY);
      ctx.fillStyle = subHex;
      ctx.fillText(subText, logicalW * 0.5, subY);
    }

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

  private buildPerimeterBraziers(
    d: Graphics,
    w: number,
    h: number,
    isTown: boolean,
    isEndless: boolean,
    mirPal: MirChapterPalette,
  ): void {
    const torchPositions: Array<[number, number, number, number]> = [
      [w * 0.22, WALL_TOP_THICK - 6, 0, 26],
      [w * 0.38, WALL_TOP_THICK - 6, 0, 26],
      [w * 0.62, WALL_TOP_THICK - 6, 0, 26],
      [w * 0.78, WALL_TOP_THICK - 6, 0, 26],
      [WALL_SIDE_THICK + 2, h * 0.26, 22, 10],
      [WALL_SIDE_THICK + 2, h * 0.74, 22, 10],
      [w - WALL_SIDE_THICK - 2, h * 0.26, -22, 10],
      [w - WALL_SIDE_THICK - 2, h * 0.74, -22, 10],
    ];

    // Add 4 roaring Safe-Zone courtyard corner fire braziers in Mengzhong Town (ref_04.jpg!)
    if (isTown) {
      const cx = w * 0.5;
      const cy = h * 0.52;
      torchPositions.push(
        [cx - 210, cy - 135, 0, 14],
        [cx + 210, cy - 135, 0, 14],
        [cx - 210, cy + 145, 0, 14],
        [cx + 210, cy + 145, 0, 14],
      );
    }

    const torchColor = isTown ? 0xff9f2e : isEndless ? 0xc084fc : mirPal.torchColor;
    const isWarmFire = isTown || (!isEndless && mirPal.warmFire);

    for (let i = 0; i < torchPositions.length; i++) {
      const [tx, ty, poolDx, poolDy] = torchPositions[i];

      d.roundRect(tx - 11, ty - 2, 22, 14, 3)
        .fill({ color: 0x241e24 })
        .stroke({ color: 0x09070c, width: 2.0 });
      d.moveTo(tx - 9, ty - 0.5).lineTo(tx + 9, ty - 0.5).stroke({ color: 0x64748b, width: 1.4 });
      d.poly([tx - 10, ty - 11, tx + 10, ty - 11, tx + 7, ty - 1, tx - 7, ty - 1])
        .fill({ color: 0x16121a })
        .stroke({ color: isWarmFire ? 0xd97706 : 0x64748b, width: 1.6 });
      d.ellipse(tx, ty - 10, 7.4, 3.2).fill({ color: torchColor, alpha: 0.92 });
      d.moveTo(tx - 5, ty - 11).lineTo(tx - 4, ty - 2).stroke({ color: 0x475569, width: 1.3 });
      d.moveTo(tx, ty - 11).lineTo(tx, ty - 2).stroke({ color: 0x475569, width: 1.3 });
      d.moveTo(tx + 5, ty - 11).lineTo(tx + 4, ty - 2).stroke({ color: 0x475569, width: 1.3 });

      const floorPool = new Sprite(this.atlas.softGlow);
      floorPool.anchor.set(0.5);
      floorPool.blendMode = 'add';
      floorPool.tint = isWarmFire ? 0xff7a1a : torchColor;
      floorPool.position.set(tx + poolDx, ty + poolDy);
      floorPool.scale.set(2.1, 1.32);
      floorPool.alpha = 0.22;

      const halo = new Sprite(this.atlas.softGlow);
      halo.anchor.set(0.5);
      halo.blendMode = 'add';
      halo.tint = torchColor;
      halo.position.set(tx, ty - 13);
      halo.scale.set(1.82);
      halo.alpha = 0.45;

      const flameOuter = new Sprite(this.atlas.ember);
      flameOuter.anchor.set(0.5);
      flameOuter.blendMode = 'add';
      flameOuter.tint = isWarmFire ? 0xffb347 : torchColor;
      flameOuter.position.set(tx, ty - 15);
      flameOuter.rotation = -Math.PI * 0.5;
      flameOuter.scale.set(0.7, 0.54);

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
        baseScale: 1.82,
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
      g.roundRect(cx - 29, cy - 19, 58, 36, 6)
        .fill({ color: 0x78350f })
        .stroke({ color: ink, width: 3.4 });
      g.roundRect(cx - 27, cy - 17, 54, 32, 5).stroke({ color: 0xfbbf24, width: 2.2 });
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
        .fill({ color: 0xff2e93 })
        .stroke({ color: 0xffffff, width: 1.6 });
    } else {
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

    const frame = new Graphics();
    const ink = 0x09070c;
    if (isHorizontal) {
      frame.roundRect(-55, -18, 110, 36, 8).fill({ color: 0x090b12 }).stroke({ color: ink, width: 4.0 });
      frame.roundRect(-53, -16, 106, 32, 6).stroke({ color: 0xd97706, width: 2.0 });
      frame.roundRect(-64, -21, 16, 42, 3).fill({ color: 0x332c36 }).stroke({ color: ink, width: 2.0 });
      frame.roundRect(48, -21, 16, 42, 3).fill({ color: 0x332c36 }).stroke({ color: ink, width: 2.0 });
      frame.circle(-56, 0, 3.2).fill({ color: 0xfbbf24 });
      frame.circle(56, 0, 3.2).fill({ color: 0xfbbf24 });
    } else {
      frame.roundRect(-18, -55, 36, 110, 8).fill({ color: 0x090b12 }).stroke({ color: ink, width: 4.0 });
      frame.roundRect(-16, -53, 32, 106, 6).stroke({ color: 0xd97706, width: 2.0 });
      frame.roundRect(-21, -64, 42, 16, 3).fill({ color: 0x332c36 }).stroke({ color: ink, width: 2.0 });
      frame.roundRect(-21, 48, 42, 16, 3).fill({ color: 0x332c36 }).stroke({ color: ink, width: 2.0 });
      frame.circle(0, -56, 3.2).fill({ color: 0xfbbf24 });
      frame.circle(0, 56, 3.2).fill({ color: 0xfbbf24 });
    }

    const sealedGfx = new Graphics();
    sealedGfx.blendMode = 'add';
    if (isHorizontal) {
      sealedGfx.roundRect(-48, -12, 96, 24, 5).fill({ color: 0xff2e63, alpha: 0.28 });
      for (let bx = -36; bx <= 36; bx += 18) {
        sealedGfx.moveTo(bx, -14).lineTo(bx, 14).stroke({ color: 0xff2e63, width: 3.4, alpha: 0.92 });
      }
    } else {
      sealedGfx.roundRect(-12, -48, 24, 96, 5).fill({ color: 0xff2e63, alpha: 0.28 });
      for (let by = -36; by <= 36; by += 18) {
        sealedGfx.moveTo(-14, by).lineTo(14, by).stroke({ color: 0xff2e63, width: 3.4, alpha: 0.92 });
      }
    }

    const openPortalGlow = new Sprite(this.atlas.softGlow);
    openPortalGlow.anchor.set(0.5);
    openPortalGlow.blendMode = 'add';
    openPortalGlow.tint = 0x00e5ff;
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
      openChevronGfx
        .moveTo(-14, 24)
        .lineTo(0, 12)
        .lineTo(14, 24)
        .stroke({ color: 0xfef08a, width: 3.6, cap: 'round', join: 'round' });
    } else if (dir === 'south') {
      openChevronGfx
        .moveTo(-14, -24)
        .lineTo(0, -12)
        .lineTo(14, -24)
        .stroke({ color: 0xfef08a, width: 3.6, cap: 'round', join: 'round' });
    } else if (dir === 'west') {
      openChevronGfx
        .moveTo(24, -14)
        .lineTo(12, 0)
        .lineTo(24, 14)
        .stroke({ color: 0xfef08a, width: 3.6, cap: 'round', join: 'round' });
    } else {
      openChevronGfx
        .moveTo(-24, -14)
        .lineTo(-12, 0)
        .lineTo(-24, 14)
        .stroke({ color: 0xfef08a, width: 3.6, cap: 'round', join: 'round' });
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

  update(_dt: number, elapsedSec: number, roomCleared: boolean): void {
    for (let i = 0; i < this.torches.length; i++) {
      const t = this.torches[i];
      const waveA = Math.sin(elapsedSec * 11.5 + t.phase);
      const waveB = Math.sin(elapsedSec * 23.5 + t.phase * 2.1);
      const flicker = 0.88 + 0.1 * waveA + 0.05 * waveB;

      t.floorPool.scale.set(2.1 * (0.94 + 0.08 * flicker), 1.32 * (0.94 + 0.08 * flicker));
      t.floorPool.alpha = 0.22 * flicker;

      t.halo.scale.set(t.baseScale * flicker);
      t.halo.alpha = 0.42 * flicker;

      t.flameOuter.scale.set(0.7 * (0.88 + 0.2 * flicker), 0.54 * (0.92 + 0.14 * waveA));
      t.flameOuter.alpha = 0.82 + 0.16 * flicker;

      t.flame.scale.set(0.36 * (0.86 + 0.24 * flicker));
      t.flame.rotation = elapsedSec * 1.5 + t.phase;
    }

    if (this.arenaRuneRing.visible) {
      this.arenaRuneRing.alpha = 0.36 + 0.14 * Math.sin(elapsedSec * 2.6);
      this.arenaRuneRing.rotation = elapsedSec * 0.24;
    }
    if (this.arenaRuneGlow.visible) {
      this.arenaRuneGlow.alpha = 0.24 + 0.1 * Math.sin(elapsedSec * 2.2);
    }

    if (this.currentRoom && this.currentRoom.type === 'treasure') {
      const opened = Boolean(this.currentRoom.chestOpened);
      if (opened !== this.lastChestOpened) {
        this.lastChestOpened = opened;
        this.redrawTreasureChest(
          this.currentRoom.width * 0.5,
          this.currentRoom.height * 0.52,
          opened,
        );
      }
      this.treasureGlow.alpha = opened ? 0.2 : 0.52 + 0.18 * Math.sin(elapsedSec * 4.2);
      if (this.treasureStar.visible) {
        this.treasureStar.rotation = elapsedSec * 1.9;
        this.treasureStar.scale.set(0.6 + 0.14 * Math.sin(elapsedSec * 5));
        this.treasureStar.alpha = 0.76 + 0.22 * Math.sin(elapsedSec * 6);
      }
    }

    for (let i = 0; i < this.townStations.length; i++) {
      const st = this.townStations[i];
      const highlighted = this.highlightedTownStationId === st.id;
      const pulse = 0.92 + 0.11 * Math.sin(elapsedSec * 4.2 + st.phase);
      const boost = highlighted ? 1.24 : 1.0;

      st.floorRing.scale.set(1.06 * pulse * boost);
      st.floorRing.rotation = elapsedSec * (highlighted ? 0.95 : 0.42);
      st.floorRing.alpha = (highlighted ? 0.98 : 0.68) * pulse;
      st.glow.scale.set(st.baseGlowScale * pulse * (highlighted ? 1.18 : 1));
      st.glow.alpha = (highlighted ? 0.74 : 0.46) * pulse;

      // Subtle floating hover on NPC title plaque when hero is within interaction range
      st.plaqueSprite.y =
        st.basePlaqueY - (highlighted ? 4 + Math.sin(elapsedSec * 6) * 2 : 0);
      st.plaqueSprite.alpha = highlighted ? 1.0 : 0.92;

      if (st.spinSprite) {
        if (st.id === 'blacksmith') {
          st.spinSprite.scale.set(0.54 * (0.9 + 0.18 * Math.sin(elapsedSec * 14 + st.phase)));
          st.spinSprite.alpha = 0.78 + 0.2 * Math.sin(elapsedSec * 11 + st.phase);
        } else {
          st.spinSprite.rotation = elapsedSec * (st.id === 'portal' ? 1.5 : 2.1);
          st.spinSprite.alpha = 0.76 + 0.22 * Math.sin(elapsedSec * 5 + st.phase);
        }
      }
    }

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

  private clearTorchesAndDoors(): void {
    this.torchLayer.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.doorLayer.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.townStationLayer.removeChildren().forEach((c) => c.destroy({ children: true }));
    // Detach roomLabelLayer sprites without destroying shared cached plaque textures!
    this.roomLabelLayer.removeChildren().forEach((c) => c.destroy({ children: true, texture: false }));
    this.torches.length = 0;
    this.doors.length = 0;
    this.townStations.length = 0;
  }

  destroy(): void {
    this.clearTorchesAndDoors();
    for (const cached of this.plaqueCache.values()) {
      if (!cached.texture.destroyed) {
        cached.texture.destroy(true);
      }
    }
    this.plaqueCache.clear();
    this.floorLayer.destroy({ children: true });
  }
}
