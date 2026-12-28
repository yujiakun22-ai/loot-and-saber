import React, { useMemo } from 'react';
import { RARITY_CONFIG } from '../config/constants';
import type {
  AffixEffectId,
  DarkGoldSetId,
  EquipSlot,
  ItemInstance,
  RarityTier,
  RoomType,
  WeaponArchetype,
} from '../types';
import { getGildedIconDataUrl } from './gildedIconBakery';

/** Fallback descriptions for all 10 visual trigger affixes (DESIGN.md Section 5.2) */
export const TRIGGER_AFFIX_DESCRIPTIONS: Readonly<Record<AffixEffectId, string>> = {
  sword_wave: '每第 3 次攻击发射贯穿前方的月牙激光能量波',
  chain_lightning: '攻击有概率召唤天雷在最多 5 名敌人间连锁弹射',
  meteor: '暴击时在目标头顶砸落烈焰陨石造成范围灼烧爆炸',
  frost_nova: '受击或击杀时向外扩散冰环冻结周围敌人并碎冰爆伤',
  orbit_swords: '身旁常驻发光小剑环绕旋转，自动切割触碰敌人',
  blood_giant_blade: '击杀叠层使武器尺寸实时放大最高 +45% 并扩大范围',
  afterimage: '普攻有概率触发金色残影额外再斩一刀',
  chain_explode: '击杀怪物原地发生连环爆裂，炸伤周围大群目标',
  greed_hand: '击杀概率喷发双倍金币喷泉并提升暗金掉率',
  lifesteal: '攻击按造成伤害比例吸血回复生命，站撸割草不掉血',
};

/** Dark Gold set tier descriptions (DESIGN.md Section 6) */
export interface SetTierBonusLine {
  pieces: number;
  summary: string;
}

export const DARKGOLD_SET_TIER_LINES: Readonly<Record<DarkGoldSetId, readonly SetTierBonusLine[]>> = {
  dragon_sovereign: [
    { pieces: 2, summary: '攻击 +35%，普攻附带龙炎灼烧与火星粒子' },
    { pieces: 3, summary: '挥砍喷射扇形龙焰波，胸甲与龙角流淌岩浆纹' },
    { pieces: 4, summary: '全伤 +45%、减伤 25%，解锁觉醒大招并展开火羽龙翼' },
    { pieces: 5, summary: '暴击 +25%，击杀触发熔岩喷发，脚步踩出燃烧熔岩足迹' },
    { pieces: 6, summary: '全属性翻倍，觉醒进化【真龙降临·灭世龙息】清屏扫射' },
  ],
  astral_saber: [
    { pieces: 2, summary: '攻速 +35%，斩击范围 +30%，霓虹等离子流光刃' },
    { pieces: 3, summary: '普攻分裂 2 道反弹激光刃波，移动悬浮并带推进尾焰' },
    { pieces: 4, summary: '暴伤 +80%，每 5 秒刷新全息吸收盾，解锁觉醒大招' },
    { pieces: 5, summary: '身旁常驻 4 把高速旋转激光浮游刃自动切割' },
    { pieces: 6, summary: '炫彩超长双头光剑，觉醒进化【超新星·光子剑阵】' },
  ],
  celestial_lotus: [
    { pieces: 2, summary: '普攻额外御出 2 把追踪飞剑，移速 +25%' },
    { pieces: 3, summary: '飞剑命中触发青莲剑气炸裂，剑匣浮空开匣发光' },
    { pieces: 4, summary: '暴击召唤 3 把青色幻影剑穿刺，解锁觉醒大招' },
    { pieces: 5, summary: '背后八卦剑轮定期向全屏发射 8 向穿透剑气' },
    { pieces: 6, summary: '青莲仙气环绕，觉醒进化【万剑归宗·九天剑雨】' },
  ],
  asgard_thunder: [
    { pieces: 2, summary: '普攻高频触发紫金连锁天雷弹射周围敌人' },
    { pieces: 3, summary: '移速暴涨，角色周身电弧窜动，攻速大幅提升' },
    { pieces: 4, summary: '解锁觉醒大招【雷神审判】，全屏连劈巨型天雷' },
  ],
  abyss_reaper: [
    { pieces: 2, summary: '高额攻击吸血，移动留下幽蓝鬼火足迹' },
    { pieces: 3, summary: '暴击召唤暗影分身额外补刀收割' },
    { pieces: 4, summary: '解锁觉醒大招【死神领域】，暗影瞬移连斩全屏' },
  ],
  greed_dragon: [
    { pieces: 2, summary: '金币获取 +100%，装备掉率 +40%' },
    { pieces: 3, summary: '击杀精英/BOSS 额外爆出保底高阶光柱，解锁暴富觉醒' },
  ],
};

export const ROOM_TYPE_LABELS: Readonly<Record<RoomType, string>> = {
  start: '入口大厅',
  combat: '割草战厅',
  elite: '精英狂欢厅',
  treasure: '秘宝藏室',
  boss: '领主魔窟',
  town: '安全主城',
  endless_arena: '无尽深渊',
};

/**
 * Heirloom I3 Recessed Vault Card Surface styling by rarity tier.
 * Static high-contrast metallic bevels & warm velvet depth with ZERO animated box-shadow cost.
 */
export function getRarityCardStyle(rarity: RarityTier): React.CSSProperties {
  if (rarity === 'darkgold') {
    return {
      borderColor: '#eab342',
      background:
        'radial-gradient(circle at 50% 42%, rgba(251,191,36,0.28) 0%, rgba(124,45,18,0.44) 46%, rgba(18,11,8,0.98) 88%)',
      boxShadow:
        '0 0 14px rgba(245,158,11,0.42), inset 0 1px 0 rgba(254,243,199,0.52), inset 0 -1px 0 rgba(68,24,7,0.9), inset 0 0 14px rgba(146,64,14,0.62)',
    };
  }

  if (rarity === 'red') {
    return {
      borderColor: '#d94854',
      background:
        'radial-gradient(circle at 50% 42%, rgba(244,63,94,0.28) 0%, rgba(92,15,24,0.48) 48%, rgba(16,9,10,0.98) 90%)',
      boxShadow:
        '0 0 12px rgba(244,63,94,0.34), inset 0 1px 0 rgba(254,205,211,0.34), inset 0 -1px 0 rgba(45,6,12,0.88), inset 0 0 12px rgba(127,29,29,0.52)',
    };
  }

  if (rarity === 'orange') {
    return {
      borderColor: '#e08b36',
      background:
        'radial-gradient(circle at 50% 42%, rgba(251,146,60,0.26) 0%, rgba(112,48,14,0.42) 48%, rgba(18,11,8,0.98) 90%)',
      boxShadow:
        '0 0 11px rgba(251,146,60,0.3), inset 0 1px 0 rgba(254,240,138,0.34), inset 0 -1px 0 rgba(56,22,6,0.86), inset 0 0 12px rgba(124,45,18,0.46)',
    };
  }

  if (rarity === 'purple') {
    return {
      borderColor: '#a876e8',
      background:
        'radial-gradient(circle at 50% 42%, rgba(192,132,252,0.24) 0%, rgba(59,23,98,0.46) 50%, rgba(15,10,20,0.98) 90%)',
      boxShadow:
        '0 0 10px rgba(192,132,252,0.24), inset 0 1px 0 rgba(233,213,255,0.28), inset 0 -1px 0 rgba(28,10,48,0.85), inset 0 0 11px rgba(76,29,149,0.45)',
    };
  }

  if (rarity === 'blue') {
    return {
      borderColor: '#4e9fd1',
      background:
        'radial-gradient(circle at 50% 42%, rgba(56,189,248,0.2) 0%, rgba(18,46,74,0.48) 52%, rgba(12,16,22,0.98) 92%)',
      boxShadow:
        '0 0 8px rgba(56,189,248,0.18), inset 0 1px 0 rgba(186,230,253,0.24), inset 0 -1px 0 rgba(8,24,42,0.85), inset 0 0 10px rgba(12,74,110,0.42)',
    };
  }

  const cfg = RARITY_CONFIG[rarity];
  return {
    borderColor: rarity === 'green' ? 'rgba(74, 222, 128, 0.56)' : 'rgba(148, 163, 184, 0.42)',
    background: `radial-gradient(circle at 50% 40%, ${cfg.colorHex}18 0%, rgba(22,17,14,0.96) 62%, rgba(12,9,8,0.99) 100%)`,
    boxShadow:
      'inset 0 1px 0 rgba(247,222,154,0.16), inset 0 -1px 0 rgba(0,0,0,0.8), inset 0 0 10px rgba(0,0,0,0.58)',
  };
}

/* ============================================================================
 * I3 Gilded Relief Corner Filigree & Faceted Gem Frame (Row 3 Concept Sheet!)
 * ============================================================================ */

export interface I3RarityCornerFrameProps {
  rarity: RarityTier;
  /** xs = compact 40-56px sockets/bag cells, sm = 64px equip slots, md = large reveal cards */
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
    metalMid: '#5ea87a',
    metalDark: '#1c3b29',
    gemBright: '#dcfce7',
    gemMid: '#4ade80',
    gemDeep: '#166534',
    innerBorder: 'rgba(74, 222, 128, 0.22)',
    hasGems: false,
    isSpiked: false,
    isMasterwork: false,
  },
  blue: {
    metalLight: '#dbeafe',
    metalMid: '#7c93b0',
    metalDark: '#1f2d42',
    gemBright: '#e0f2fe',
    gemMid: '#38bdf8',
    gemDeep: '#1d4ed8',
    innerBorder: 'rgba(125, 211, 252, 0.34)',
    hasGems: true,
    isSpiked: false,
    isMasterwork: false,
  },
  purple: {
    metalLight: '#f3e8ff',
    metalMid: '#b597d4',
    metalDark: '#3b215c',
    gemBright: '#faf5ff',
    gemMid: '#c084fc',
    gemDeep: '#6b21a8',
    innerBorder: 'rgba(216, 180, 254, 0.38)',
    hasGems: true,
    isSpiked: false,
    isMasterwork: false,
  },
  orange: {
    metalLight: '#fef08a',
    metalMid: '#d99838',
    metalDark: '#6b370d',
    gemBright: '#fffbeb',
    gemMid: '#fb923c',
    gemDeep: '#9a3412',
    innerBorder: 'rgba(251, 191, 36, 0.44)',
    hasGems: true,
    isSpiked: false,
    isMasterwork: false,
  },
  red: {
    metalLight: '#fde68a',
    metalMid: '#c98834',
    metalDark: '#4a1414',
    gemBright: '#ffe4e6',
    gemMid: '#f43f5e',
    gemDeep: '#881337',
    innerBorder: 'rgba(251, 113, 133, 0.48)',
    hasGems: true,
    isSpiked: true,
    isMasterwork: false,
  },
  darkgold: {
    metalLight: '#fffbeb',
    metalMid: '#eab342',
    metalDark: '#6e3c09',
    gemBright: '#ffffff',
    gemMid: '#fbbf24',
    gemDeep: '#92400e',
    innerBorder: 'rgba(253, 224, 71, 0.56)',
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
      {/* Recessed dark iron corner backing */}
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
      {/* Top-left bright metallic filigree bevel & dragon-scroll curl */}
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
      {/* Faceted Corner Diamond Gemstone */}
      <polygon
        points="6.5,1.8 11.2,6.5 6.5,11.2 1.8,6.5"
        fill={pal.gemMid}
        stroke={pal.metalDark}
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      {/* Upper-left illuminated gem facet */}
      <polygon points="6.5,2.6 10,6.5 6.5,6.5 3,6.5" fill={pal.gemBright} opacity="0.88" />
      {/* Lower-right shaded gem facet */}
      <polygon points="10,6.5 6.5,10.4 6.5,6.5" fill={pal.gemDeep} opacity="0.72" />
      {/* Optical pinpoint glint */}
      <circle cx="5.4" cy="5.3" r="1.05" fill="#ffffff" />
      {pal.isMasterwork && (
        <>
          <circle cx="17.5" cy="4.2" r="1" fill="#fef08a" opacity="0.9" />
          <circle cx="4.2" cy="17.5" r="1" fill="#fef08a" opacity="0.9" />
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

/**
 * Lightweight pure-SVG I3 Gilded Relief Corner Filigree & Faceted Gemstone Frame
 * matching Row 3 of the approved I3 concept sheet. Aspect-ratio independent & 120FPS safe!
 */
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
        {/* Double-bevel recessed inner hairline */}
        <span
          className={`absolute inset-[3px] border ${innerRadius}`}
          style={{ borderColor: pal.innerBorder }}
        />

        {/* 4 Mirrored Ornate Filigree + Faceted Gemstone Corners */}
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

        {/* Midpoint Faceted Jewel Studs for Medium/Large Cards (Blind Box Reveal / Dark Gold Showcase) */}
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
                fill={pal.gemMid}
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
 * High-DPI Cached I3 Gilded Relief Equipment Icon Component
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
  isEmpty?: boolean;
  className?: string;
}

/**
 * High-DPI 144x144 cached I3 Gilded Relief & Jeweled Cloisonné icon across all
 * 8 equipment slots, 7 weapon archetypes, 9 motifs, and 66 modelIds.
 * Backwards-compatible drop-in replacement with zero runtime SVG/CSS filter cost.
 */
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
    glowColor = 0x38bdf8,
    glowIntensity = 0,
    isEmpty = false,
    className = 'h-7 w-7',
  }) => {
    const src = useMemo(
      () =>
        getGildedIconDataUrl({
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
        }),
      [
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
      ],
    );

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
    isEmpty: false,
  };
}
