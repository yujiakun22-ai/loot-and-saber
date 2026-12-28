import React, { useMemo } from 'react';
import { CHAPTER_CONFIG, RARITY_CONFIG } from '../config/constants';
import type {
  AffixEffectId,
  DarkGoldSetId,
  EquipSlot,
  ItemInstance,
  ItemVisualSpec,
  RarityTier,
  RoomType,
  UiSnapshot,
  WeaponArchetype,
} from '../types';
import { getGildedIconDataUrl } from './gildedIconBakery';

/* ============================================================================
 * Legend of Mir (sf05 2.0第三季 · 十彩刺影 · 开天辟地) Safe Bridge & Number Formatters
 * ============================================================================ */

export type MirSnapshotBridge = Partial<UiSnapshot> & {
  combatPower?: number;
  mapCoordText?: string;
  heroTitle?: string;
  playerPos?: { x: number; y: number };
};

export type MirVisualSpecBridge = Partial<ItemVisualSpec> & {
  prismatic?: boolean;
  ciyingTierName?: string;
};

/** Authentic Legend of Mir inner-view socket display names */
export const MIR_SLOT_LABELS: Readonly<Record<EquipSlot, string>> = {
  helmet: '头盔',
  armor: '神甲',
  weapon: '神兵',
  boots: '战靴',
  wings: '神翼',
  offhand: '神盾',
  necklace: '勋章项链',
  ring: '特戒',
};

/** Formats million/ten-million Hyper-Mir numbers into crisp Chinese 万 / 亿 notation (e.g. 1288.5万) */
export function formatMirWan(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '0';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 100_000_000) {
    return `${sign}${(abs / 100_000_000).toFixed(2).replace(/\.?0+$/, '')}亿`;
  }
  if (abs >= 10_000) {
    const wan = abs / 10_000;
    const digits = wan >= 1000 ? (decimals > 0 ? 1 : 0) : decimals;
    return `${sign}${wan.toFixed(digits).replace(/\.0+$/, '')}万`;
  }
  return `${sign}${Math.round(abs).toLocaleString('en-US')}`;
}

/** Formats integer combat stats with crisp commas up to 99,999,999 and 亿 above 100M */
export function formatMirExact(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const abs = Math.abs(value);
  if (abs >= 100_000_000) {
    return formatMirWan(value, 2);
  }
  return `${value < 0 ? '-' : ''}${Math.round(abs).toLocaleString('en-US')}`;
}

/** Safely reads `snapshot.combatPower` with a balanced Hyper-Mir fallback */
export function getMirCombatPower(snapshot: UiSnapshot): number {
  const ext = snapshot as MirSnapshotBridge;
  if (typeof ext.combatPower === 'number' && Number.isFinite(ext.combatPower) && ext.combatPower > 0) {
    return Math.round(ext.combatPower);
  }
  const { playerStats } = snapshot;
  const fallback =
    playerStats.effectiveDps * 12 +
    playerStats.maxHp * 1.4 +
    playerStats.defense * 18;
  return Math.max(1000, Math.round(fallback));
}

/** Safely reads `snapshot.heroTitle` with authentic sf05 Shanda Crown progression fallback */
export function getMirHeroTitle(snapshot: UiSnapshot): string {
  const ext = snapshot as MirSnapshotBridge;
  if (typeof ext.heroTitle === 'string' && ext.heroTitle.trim().length > 0) {
    return ext.heroTitle;
  }
  const hasKaitian = snapshot.playerStats.activeSets.some(
    (s) => s.setId === 'dragon_sovereign' && s.equippedCount >= 4,
  );
  if (hasKaitian) return '👑皇冠至尊·开天辟地';
  const power = getMirCombatPower(snapshot);
  if (power >= 9_000_000) return '👑皇冠至尊·开天辟地';
  if (power >= 4_500_000) return '★黄金耀阳尊者';
  if (power >= 1_600_000) return '★紫霞刺影宗师';
  if (power >= 350_000) return '★冥王打金猎手';
  return '★新晋玛法散人';
}

/** Safely reads `snapshot.mapCoordText` with authentic Mir grid coordinates fallback */
export function getMirMapCoordText(snapshot: UiSnapshot): string {
  const ext = snapshot as MirSnapshotBridge;
  if (typeof ext.mapCoordText === 'string' && ext.mapCoordText.trim().length > 0) {
    return ext.mapCoordText;
  }
  const pos = ext.playerPos;
  const gx = pos ? Math.max(10, Math.round(pos.x / 4)) : snapshot.mode === 'town' ? 330 : 192;
  const gy = pos ? Math.max(10, Math.round(pos.y / 4)) : snapshot.mode === 'town' ? 330 : 268;
  if (snapshot.mode === 'town') {
    return `盟重省 ${gx}:${gy}`;
  }
  if (snapshot.mode === 'endless') {
    return `疯狂打宝幻境 B${snapshot.endlessFloor} ${gx}:${gy}`;
  }
  const chName = CHAPTER_CONFIG[snapshot.chapterId]?.name ?? '刺影魔殿';
  return `${chName} ${gx}:${gy}`;
}

/** True when an item uses the Ten-Color (`开天十彩`) prismatic chrome frame */
export function isItemPrismatic(item: ItemInstance | null | undefined): boolean {
  if (!item) return false;
  const vis = item.visual as MirVisualSpecBridge;
  return Boolean(vis.prismatic) || item.rarity === 'darkgold';
}

/** True specifically for 0.2s Ten-Color cycling (`开天辟地`) gear */
export function isZeroTwoSecPrismatic(item: ItemInstance | null | undefined): boolean {
  if (!item) return false;
  const vis = item.visual as MirVisualSpecBridge;
  return Boolean(vis.prismatic) || item.setId === 'dragon_sovereign';
}

/** Returns the sf05 Ciying tier tag for tooltips & badges */
export function getItemCiyingTierName(item: ItemInstance): string {
  const vis = item.visual as MirVisualSpecBridge;
  if (typeof vis.ciyingTierName === 'string' && vis.ciyingTierName.trim().length > 0) {
    return vis.ciyingTierName;
  }
  if (item.setId === 'dragon_sovereign') return '开天辟地';
  if (item.setId === 'astral_saber') return '黄金耀阳';
  return RARITY_CONFIG[item.rarity]?.label ?? '刺影神装';
}

/* ============================================================================
 * Ten-Color Ciying Affix, Set & Room Labels
 * ============================================================================ */

export const TRIGGER_AFFIX_DESCRIPTIONS: Readonly<Record<AffixEffectId, string>> = {
  sword_wave: '每第 3 刀劈出贯穿全场的半月刺影十彩剑气',
  chain_lightning: '挥砍高频引落紫霞疾光雷电，在最多 5 名怪物间麻痹弹射',
  meteor: '暴击召唤耀阳流星火雨砸落目标头顶，造成范围熔岩灼烧',
  frost_nova: '受击或斩杀迸发寒冰咆哮冰环，冰冻群怪并触发碎冰爆伤',
  orbit_swords: '周身常驻十彩护体飞剑高速环绕，自动切割近身妖魔',
  blood_giant_blade: '斩杀叠层激发开天嗜血巨刃，神兵尺寸最高暴涨 +45% 横扫千军',
  afterimage: '攻击触发刺影幻影连斩，金色幻影额外再劈一记烈火重刀',
  chain_explode: '击杀怪物引爆绿毒爆裂火墙，连环炸伤整片怪群',
  greed_hand: '激活百倍元宝打金手，击杀狂喷双倍元宝泉并提升十彩光柱爆率',
  lifesteal: '虹魔刀刀吸血，按伤害比例瞬回生命，顶怪站撸教主不掉血',
};

export interface SetTierBonusLine {
  pieces: number;
  summary: string;
}

export const DARKGOLD_SET_TIER_LINES: Readonly<Record<DarkGoldSetId, readonly SetTierBonusLine[]>> = {
  dragon_sovereign: [
    { pieces: 2, summary: '攻击 +35%，刀刀附带开天烈火灼烧与十彩星芒' },
    { pieces: 3, summary: '挥砍喷射扇形十彩剑波，刺影龙肩流淌霓虹流光' },
    { pieces: 4, summary: '全伤 +45%、减伤 25%，激活 0.2秒十彩变色神翼与合击大招' },
    { pieces: 5, summary: '暴击 +25%，斩杀触发开天裂地，脚踏旋转十彩魂环' },
    { pieces: 6, summary: '全属性翻倍，合击进化【开天辟地·十彩灭世斩】无敌清屏' },
  ],
  astral_saber: [
    { pieces: 2, summary: '攻速 +35%，斩击范围 +30%，黄金耀阳双斩流光刃' },
    { pieces: 3, summary: '普攻分裂 2 道耀阳破魂刃波，疾行留金光残影' },
    { pieces: 4, summary: '暴伤 +80%，每 5 秒刷新耀阳护身神盾，解锁合击大招' },
    { pieces: 5, summary: '周身常驻 4 柄高速旋转黄金浮游斩刃自动切割' },
    { pieces: 6, summary: '至尊耀阳双刃完全体，合击进化【黄金耀阳·至尊千刃阵】' },
  ],
  celestial_lotus: [
    { pieces: 2, summary: '普攻额外御出 2 把寒冰追踪飞剑，移速 +25%' },
    { pieces: 3, summary: '飞剑命中触发残月剑气炸裂，乾坤符匣浮空发光' },
    { pieces: 4, summary: '暴击召唤 3 把寒冰幻影剑穿刺，解锁合击大招' },
    { pieces: 5, summary: '背后八卦太极剑轮定期向全屏齐射 8 向穿透剑气' },
    { pieces: 6, summary: '寒冰残月天尊护体，合击进化【残月無雙·寒冰万剑阵】' },
  ],
  asgard_thunder: [
    { pieces: 2, summary: '普攻高频触发紫霞狂雷连锁麻痹周围群怪' },
    { pieces: 3, summary: '移速与攻速暴涨，角色周身紫电雷弧环绕' },
    { pieces: 4, summary: '解锁合击大招【紫霞天劫·灭世雷暴】，全屏连劈狂雷' },
  ],
  abyss_reaper: [
    { pieces: 2, summary: '高额虹魔刀刀吸血，移动留下绿毒幽冥鬼火' },
    { pieces: 3, summary: '暴击召唤浴血刺影分身瞬移补刀收割' },
    { pieces: 4, summary: '解锁合击大招【十步一杀·绿毒血狱】，全屏残影十五连斩' },
  ],
  greed_dragon: [
    { pieces: 2, summary: '元宝获取 +100%，全地图装备光柱爆率 +40%' },
    { pieces: 3, summary: '斩杀精英/教主必爆高阶光柱，解锁【百倍爆率·元宝天降】' },
  ],
};

export const ROOM_TYPE_LABELS: Readonly<Record<RoomType, string>> = {
  start: '圣地入口',
  combat: '激情刷怪殿',
  elite: '精英爆装厅',
  treasure: '天关藏宝阁',
  boss: '教主魔殿',
  town: '盟重省安全区',
  endless_arena: '通天打宝幻境',
};

/**
 * Scheme M3 × Ten-Color Ciying Recessed Socket & Warehouse Card Surface by rarity tier.
 * Static high-contrast metallic bevels (`寒冰蓝` -> `紫霞紫` -> `残月橙` -> `耀阳红` -> `开天十彩幻金`).
 * ZERO animated box-shadow or filter cost!
 */
export function getRarityCardStyle(rarity: RarityTier): React.CSSProperties {
  if (rarity === 'darkgold') {
    // Let `.darkgold-glow` / `.ciying-prismatic-socket` supply the multi-stop prismatic border-box;
    // opaque dark obsidian padding-box base blocks neon border-box bleed-through into interior!
    return {
      borderColor: 'transparent',
      background:
        'radial-gradient(circle at 50% 35%, rgba(255,224,102,0.16) 0%, rgba(255,46,147,0.11) 42%, rgba(0,240,255,0.07) 70%, rgba(12,8,14,0) 100%) padding-box, linear-gradient(180deg, #1c131d 0%, #120c14 55%, #0b080d 100%) padding-box, linear-gradient(135deg, #ffe066 0%, #ff2e93 22%, #00f0ff 45%, #10f59a 67%, #a855f7 85%, #ffe066 100%) border-box',
      boxShadow:
        '0 0 14px rgba(255,46,147,0.32), 0 0 8px rgba(0,240,255,0.22), inset 0 1px 0 rgba(255,248,214,0.46), inset 0 0 12px rgba(0,0,0,0.62)',
    };
  }

  if (rarity === 'red') {
    return {
      borderColor: '#ff3366',
      background:
        'radial-gradient(circle at 50% 42%, rgba(255,46,99,0.32) 0%, rgba(104,12,30,0.52) 48%, rgba(15,8,11,0.98) 90%)',
      boxShadow:
        '0 0 12px rgba(255,46,99,0.36), inset 0 1px 0 rgba(255,205,216,0.38), inset 0 -1px 0 rgba(45,6,14,0.9), inset 0 0 12px rgba(136,19,55,0.55)',
    };
  }

  if (rarity === 'orange') {
    return {
      borderColor: '#f59238',
      background:
        'radial-gradient(circle at 50% 42%, rgba(251,146,60,0.28) 0%, rgba(116,48,12,0.46) 48%, rgba(17,10,8,0.98) 90%)',
      boxShadow:
        '0 0 11px rgba(251,146,60,0.32), inset 0 1px 0 rgba(254,240,138,0.36), inset 0 -1px 0 rgba(56,22,6,0.88), inset 0 0 12px rgba(124,45,18,0.48)',
    };
  }

  if (rarity === 'purple') {
    return {
      borderColor: '#b57aff',
      background:
        'radial-gradient(circle at 50% 42%, rgba(192,132,252,0.28) 0%, rgba(64,20,108,0.5) 50%, rgba(14,9,20,0.98) 90%)',
      boxShadow:
        '0 0 10px rgba(192,132,252,0.28), inset 0 1px 0 rgba(233,213,255,0.3), inset 0 -1px 0 rgba(28,10,48,0.88), inset 0 0 11px rgba(88,28,135,0.48)',
    };
  }

  if (rarity === 'blue') {
    return {
      borderColor: '#19d3ff',
      background:
        'radial-gradient(circle at 50% 42%, rgba(0,229,255,0.24) 0%, rgba(12,52,84,0.52) 52%, rgba(10,15,22,0.98) 92%)',
      boxShadow:
        '0 0 9px rgba(0,229,255,0.24), inset 0 1px 0 rgba(186,242,255,0.28), inset 0 -1px 0 rgba(8,24,42,0.88), inset 0 0 10px rgba(14,116,144,0.42)',
    };
  }

  const cfg = RARITY_CONFIG[rarity];
  return {
    borderColor: rarity === 'green' ? 'rgba(34, 197, 94, 0.62)' : 'rgba(148, 163, 184, 0.42)',
    background: `radial-gradient(circle at 50% 40%, ${cfg.colorHex}1e 0%, rgba(20,16,14,0.96) 62%, rgba(11,9,9,0.99) 100%)`,
    boxShadow:
      'inset 0 1px 0 rgba(247,222,154,0.16), inset 0 -1px 0 rgba(0,0,0,0.82), inset 0 0 10px rgba(0,0,0,0.6)',
  };
}

/* ============================================================================
 * Ten-Color Ciying Relief Corner Filigree & Faceted Gem Frame
 * ============================================================================ */

export interface I3RarityCornerFrameProps {
  rarity: RarityTier;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

interface CornerPalette {
  metalLight: string;
  metalMid: string;
  metalDark: string;
  gemBright: string;
  gemMid: string;
  gemDeep: string;
  innerBorder: string;
  hasGems: boolean;
  isSpiked: boolean;
  isMasterwork: boolean;
}

const I3_CORNER_PALETTES: Readonly<Record<RarityTier, CornerPalette>> = {
  white: {
    metalLight: '#cbd5e1',
    metalMid: '#7d8898',
    metalDark: '#272c35',
    gemBright: '#e2e8f0',
    gemMid: '#94a3b8',
    gemDeep: '#475569',
    innerBorder: 'rgba(203, 213, 225, 0.16)',
    hasGems: false,
    isSpiked: false,
    isMasterwork: false,
  },
  green: {
    metalLight: '#bbf7d0',
    metalMid: '#34d399',
    metalDark: '#143825',
    gemBright: '#dcfce7',
    gemMid: '#22c55e',
    gemDeep: '#166534',
    innerBorder: 'rgba(34, 197, 94, 0.25)',
    hasGems: false,
    isSpiked: false,
    isMasterwork: false,
  },
  blue: {
    metalLight: '#e0f9ff',
    metalMid: '#38bdf8',
    metalDark: '#122b40',
    gemBright: '#f0fdff',
    gemMid: '#00e5ff',
    gemDeep: '#0369a1',
    innerBorder: 'rgba(0, 229, 255, 0.36)',
    hasGems: true,
    isSpiked: false,
    isMasterwork: false,
  },
  purple: {
    metalLight: '#f3e8ff',
    metalMid: '#c084fc',
    metalDark: '#361a58',
    gemBright: '#faf5ff',
    gemMid: '#c084fc',
    gemDeep: '#6b21a8',
    innerBorder: 'rgba(192, 132, 252, 0.4)',
    hasGems: true,
    isSpiked: false,
    isMasterwork: false,
  },
  orange: {
    metalLight: '#fef08a',
    metalMid: '#e59a38',
    metalDark: '#6b340c',
    gemBright: '#fffbeb',
    gemMid: '#fb923c',
    gemDeep: '#9a3412',
    innerBorder: 'rgba(251, 146, 60, 0.46)',
    hasGems: true,
    isSpiked: false,
    isMasterwork: false,
  },
  red: {
    metalLight: '#fde68a',
    metalMid: '#d68834',
    metalDark: '#4c101a',
    gemBright: '#ffe4ea',
    gemMid: '#ff2e63',
    gemDeep: '#881337',
    innerBorder: 'rgba(255, 46, 99, 0.5)',
    hasGems: true,
    isSpiked: true,
    isMasterwork: false,
  },
  darkgold: {
    metalLight: '#fffbeb',
    metalMid: '#ffe066',
    metalDark: '#42163b',
    gemBright: '#ffffff',
    gemMid: '#00f0ff',
    gemDeep: '#ff2e93',
    innerBorder: 'rgba(255, 224, 102, 0.55)',
    hasGems: true,
    isSpiked: true,
    isMasterwork: true,
  },
};

const CORNER_SIZE_CLASS: Readonly<Record<'xs' | 'sm' | 'md', string>> = {
  xs: 'h-3 w-3',
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
};

const CornerBracketSvg: React.FC<{
  pal: CornerPalette;
  className: string;
}> = React.memo(({ pal, className }) => {
  if (!pal.hasGems) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M2 14V4.5C2 3.1 3.1 2 4.5 2H14"
          stroke={pal.metalMid}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M4.5 9V4.5H9"
          stroke={pal.metalLight}
          strokeWidth="1.1"
          strokeLinecap="round"
          opacity="0.72"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d={
          pal.isSpiked
            ? 'M1 19V5L5 1H19L15 6H7.5L6 7.5V15L1 19Z'
            : 'M1.5 18V5.5C1.5 3.3 3.3 1.5 5.5 1.5H18L14.5 5.5H7.2C6.2 5.5 5.5 6.2 5.5 7.2V14.5L1.5 18Z'
        }
        fill={pal.metalDark}
        stroke={pal.metalMid}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d={
          pal.isMasterwork
            ? 'M2.5 16.5V5.2L5.2 2.5H16.5M8.5 12.5C9.2 9.5 10.5 8.8 13.5 8.5'
            : 'M3 15V5.2L5.2 3H15'
        }
        stroke={pal.metalLight}
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      <polygon
        points="6.5,1.8 11.2,6.5 6.5,11.2 1.8,6.5"
        fill={pal.gemMid}
        stroke={pal.metalDark}
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <polygon points="6.5,2.6 10,6.5 6.5,6.5 3,6.5" fill={pal.gemBright} opacity="0.9" />
      <polygon points="10,6.5 6.5,10.4 6.5,6.5" fill={pal.gemDeep} opacity="0.78" />
      <circle cx="5.4" cy="5.3" r="1.05" fill="#ffffff" />
      {pal.isMasterwork && (
        <>
          <circle cx="17.5" cy="4.2" r="1.05" fill="#10f59a" opacity="0.95" />
          <circle cx="4.2" cy="17.5" r="1.05" fill="#ff2e93" opacity="0.95" />
        </>
      )}
    </svg>
  );
});
CornerBracketSvg.displayName = 'CornerBracketSvg';

const INNER_RADIUS_CLASS: Readonly<Record<'xs' | 'sm' | 'md', string>> = {
  xs: 'rounded-[5px]',
  sm: 'rounded-[7px]',
  md: 'rounded-[9px]',
};

export const I3RarityCornerFrame: React.FC<I3RarityCornerFrameProps> = React.memo(
  ({ rarity, size = 'sm', className = '' }) => {
    const pal = I3_CORNER_PALETTES[rarity];
    const cornerSize = CORNER_SIZE_CLASS[size];
    const innerRadius = INNER_RADIUS_CLASS[size];
    const showMidStuds = size === 'md' && pal.hasGems;

    return (
      <div
        className={`pointer-events-none absolute inset-0 z-[5] overflow-hidden rounded-[inherit] ${className}`}
        aria-hidden="true"
      >
        <span
          className={`absolute inset-[3px] border ${innerRadius}`}
          style={{ borderColor: pal.innerBorder }}
        />

        <CornerBracketSvg pal={pal} className={`absolute top-0 left-0 ${cornerSize}`} />
        <CornerBracketSvg
          pal={pal}
          className={`absolute top-0 right-0 -scale-x-100 ${cornerSize}`}
        />
        <CornerBracketSvg
          pal={pal}
          className={`absolute bottom-0 left-0 -scale-y-100 ${cornerSize}`}
        />
        <CornerBracketSvg
          pal={pal}
          className={`absolute right-0 bottom-0 -scale-x-100 -scale-y-100 ${cornerSize}`}
        />

        {showMidStuds && (
          <>
            <svg
              viewBox="0 0 16 10"
              className="absolute top-0 left-1/2 h-2.5 w-4 -translate-x-1/2"
              aria-hidden="true"
            >
              <polygon
                points="8,0.8 14.5,5 8,9.2 1.5,5"
                fill={pal.gemMid}
                stroke={pal.metalLight}
                strokeWidth="1.1"
              />
              <polygon points="8,1.8 11.5,5 8,5 4.5,5" fill={pal.gemBright} opacity="0.88" />
            </svg>
            <svg
              viewBox="0 0 16 10"
              className="absolute bottom-0 left-1/2 h-2.5 w-4 -translate-x-1/2"
              aria-hidden="true"
            >
              <polygon
                points="8,0.8 14.5,5 8,9.2 1.5,5"
                fill={pal.gemDeep}
                stroke={pal.metalLight}
                strokeWidth="1.1"
              />
              <polygon points="8,1.8 11.5,5 8,5 4.5,5" fill={pal.gemBright} opacity="0.88" />
            </svg>
          </>
        )}
      </div>
    );
  },
);
I3RarityCornerFrame.displayName = 'I3RarityCornerFrame';

/* ============================================================================
 * High-DPI Cached 144x144 Equipment Icon Component (1:1 Bakery Parity)
 * ============================================================================ */

export interface ItemIconProps {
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
  className?: string;
}

export const ItemIconSvg: React.FC<ItemIconProps> = React.memo(
  ({
    slot,
    weaponArchetype,
    modelId,
    motif,
    rarity,
    setId,
    primaryColor = 0x94a3b8,
    secondaryColor = 0xe2e8f0,
    glowColor = 0x00e5ff,
    glowIntensity = 0,
    prismatic = false,
    ciyingTierName,
    isEmpty = false,
    className = 'h-7 w-7',
  }) => {
    const src = useMemo(() => {
      const bakeInput = {
        slot,
        weaponArchetype,
        modelId,
        motif,
        rarity,
        setId,
        primaryColor,
        secondaryColor,
        glowColor,
        glowIntensity,
        isEmpty,
        ...(prismatic ? { prismatic: true } : {}),
        ...(ciyingTierName ? { ciyingTierName } : {}),
      };
      return getGildedIconDataUrl(bakeInput);
    }, [
      slot,
      weaponArchetype,
      modelId,
      motif,
      rarity,
      setId,
      primaryColor,
      secondaryColor,
      glowColor,
      glowIntensity,
      prismatic,
      ciyingTierName,
      isEmpty,
    ]);

    if (!src) {
      return <span className={`inline-block shrink-0 ${className}`} aria-hidden="true" />;
    }

    return (
      <img
        src={src}
        alt=""
        aria-hidden="true"
        draggable={false}
        decoding="async"
        className={`pointer-events-none select-none object-contain ${className}`}
      />
    );
  },
);

ItemIconSvg.displayName = 'ItemIconSvg';

export function itemToIconProps(item: ItemInstance): Omit<ItemIconProps, 'className'> {
  const vis = item.visual as MirVisualSpecBridge;
  return {
    slot: item.slot,
    weaponArchetype: item.weaponArchetype,
    modelId: item.visual.modelId,
    motif: item.visual.motif,
    rarity: item.rarity,
    setId: item.setId,
    primaryColor: item.visual.primaryColor,
    secondaryColor: item.visual.secondaryColor,
    glowColor: item.visual.glowColor,
    glowIntensity: item.visual.glowIntensity,
    prismatic: Boolean(vis.prismatic) || item.setId === 'dragon_sovereign',
    ciyingTierName: vis.ciyingTierName,
    isEmpty: false,
  };
}
