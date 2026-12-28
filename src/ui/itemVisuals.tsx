import React from 'react';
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
import { hexToCss } from '../utils/math';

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

export function getRarityCardStyle(rarity: RarityTier): React.CSSProperties {
  const cfg = RARITY_CONFIG[rarity];
  if (rarity === 'darkgold') {
    return {
      borderColor: '#f59e0b',
      background:
        'linear-gradient(145deg, rgba(124,45,18,0.52) 0%, rgba(18,14,22,0.92) 60%, rgba(245,158,11,0.22) 100%)',
      boxShadow: '0 0 14px rgba(245,158,11,0.45), inset 0 0 10px rgba(124,45,18,0.55)',
    };
  }
  const glowAlpha =
    rarity === 'red'
      ? 0.45
      : rarity === 'orange'
        ? 0.35
        : rarity === 'purple'
          ? 0.28
          : rarity === 'blue'
            ? 0.2
            : 0.08;
  return {
    borderColor: `${cfg.colorHex}aa`,
    background: `linear-gradient(145deg, ${cfg.colorHex}20 0%, rgba(13,16,26,0.92) 72%)`,
    boxShadow: glowAlpha > 0.1 ? `0 0 12px ${cfg.colorHex}${Math.round(glowAlpha * 255).toString(16).padStart(2, '0')}` : undefined,
  };
}

interface ItemIconProps {
  slot: EquipSlot;
  weaponArchetype?: WeaponArchetype;
  primaryColor?: number;
  secondaryColor?: number;
  glowColor?: number;
  glowIntensity?: number;
  className?: string;
}

/** Crisp stylized SVG silhouette representing any of the 8 gear slots & 7 weapon archetypes */
export const ItemIconSvg: React.FC<ItemIconProps> = React.memo(
  ({
    slot,
    weaponArchetype,
    primaryColor = 0x94a3b8,
    secondaryColor = 0xe2e8f0,
    glowColor = 0x38bdf8,
    glowIntensity = 0,
    className = 'h-7 w-7',
  }) => {
    const p = hexToCss(primaryColor);
    const s = hexToCss(secondaryColor);
    const g = hexToCss(glowColor);
    const hasGlow = glowIntensity >= 0.25;

    const filterStyle = hasGlow
      ? { filter: `drop-shadow(0 0 ${Math.min(7, 2 + glowIntensity * 3.5)}px ${g})` }
      : undefined;

    if (slot === 'weapon') {
      switch (weaponArchetype) {
        case 'doublesaber':
          return (
            <svg viewBox="0 0 32 32" className={className} style={filterStyle}>
              <line x1="5" y1="27" x2="13" y2="19" stroke={g} strokeWidth="5" strokeLinecap="round" opacity={hasGlow ? 0.55 : 0.2} />
              <line x1="19" y1="13" x2="27" y2="5" stroke={g} strokeWidth="5" strokeLinecap="round" opacity={hasGlow ? 0.55 : 0.2} />
              <line x1="5" y1="27" x2="13" y2="19" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
              <line x1="19" y1="13" x2="27" y2="5" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
              <line x1="12" y1="20" x2="20" y2="12" stroke={s} strokeWidth="3.6" strokeLinecap="round" />
              <circle cx="16" cy="16" r="2.2" fill={p} />
            </svg>
          );
        case 'greatsword':
          return (
            <svg viewBox="0 0 32 32" className={className} style={filterStyle}>
              <polygon points="27,4 24,14 14,22 10,18 18,8" fill={p} stroke={hasGlow ? g : s} strokeWidth="1.4" />
              <line x1="25" y1="6" x2="13" y2="19" stroke="#ffffff" strokeWidth="1.5" opacity="0.8" />
              <line x1="8" y1="16" x2="16" y2="24" stroke={s} strokeWidth="3" strokeLinecap="round" />
              <line x1="11" y1="21" x2="6" y2="26" stroke={s} strokeWidth="2.6" strokeLinecap="round" />
            </svg>
          );
        case 'hammer':
          return (
            <svg viewBox="0 0 32 32" className={className} style={filterStyle}>
              <line x1="7" y1="25" x2="20" y2="12" stroke={s} strokeWidth="3" strokeLinecap="round" />
              <rect x="14" y="5" width="13" height="9" rx="2" transform="rotate(45 20 9)" fill={p} stroke={hasGlow ? g : s} strokeWidth="1.4" />
            </svg>
          );
        case 'staff':
          return (
            <svg viewBox="0 0 32 32" className={className} style={filterStyle}>
              <line x1="7" y1="26" x2="20" y2="12" stroke={s} strokeWidth="2.6" strokeLinecap="round" />
              <circle cx="23" cy="9" r="5" fill={hasGlow ? g : p} opacity="0.35" />
              <circle cx="23" cy="9" r="3.4" fill={p} stroke="#ffffff" strokeWidth="1.2" />
              <path d="M18 10 Q23 16 27 11" fill="none" stroke={s} strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          );
        case 'flyingsword':
          return (
            <svg viewBox="0 0 32 32" className={className} style={filterStyle}>
              <polygon points="26,5 17,18 14,15" fill={p} stroke="#ffffff" strokeWidth="1" />
              <polygon points="15,6 10,16 8,14" fill={g} opacity="0.75" />
              <polygon points="27,17 18,24 16,22" fill={g} opacity="0.75" />
              <line x1="13" y1="15" x2="17" y2="19" stroke={s} strokeWidth="2.2" />
              <line x1="14" y1="18" x2="10" y2="23" stroke={s} strokeWidth="2" />
            </svg>
          );
        case 'bow':
          return (
            <svg viewBox="0 0 32 32" className={className} style={filterStyle}>
              <path d="M9 6 Q24 16 9 26" fill="none" stroke={p} strokeWidth="2.8" strokeLinecap="round" />
              <line x1="9" y1="6" x2="9" y2="26" stroke={s} strokeWidth="1.2" />
              <line x1="8" y1="16" x2="26" y2="16" stroke={hasGlow ? g : '#ffffff'} strokeWidth="2" strokeLinecap="round" />
              <polygon points="27,16 22,13 22,19" fill="#ffffff" />
            </svg>
          );
        case 'saber':
        default:
          return (
            <svg viewBox="0 0 32 32" className={className} style={filterStyle}>
              <line x1="13" y1="19" x2="26" y2="6" stroke={hasGlow ? g : p} strokeWidth="5.4" strokeLinecap="round" opacity={hasGlow ? 0.55 : 0.3} />
              <line x1="13" y1="19" x2="26" y2="6" stroke={hasGlow ? '#ffffff' : p} strokeWidth="2.4" strokeLinecap="round" />
              <line x1="9" y1="16" x2="16" y2="23" stroke={s} strokeWidth="2.6" strokeLinecap="round" />
              <line x1="12" y1="20" x2="7" y2="25" stroke={s} strokeWidth="3" strokeLinecap="round" />
            </svg>
          );
      }
    }

    switch (slot) {
      case 'offhand':
        return (
          <svg viewBox="0 0 32 32" className={className} style={filterStyle}>
            <path
              d="M16 4 L26 8 V16 C26 22 21 26 16 28 C11 26 6 22 6 16 V8 Z"
              fill={p}
              stroke={hasGlow ? g : s}
              strokeWidth="1.8"
            />
            <path d="M16 8 V24 M10 14 H22" stroke={s} strokeWidth="1.5" opacity="0.8" />
          </svg>
        );
      case 'helmet':
        return (
          <svg viewBox="0 0 32 32" className={className} style={filterStyle}>
            <path
              d="M7 18 C7 10 11 6 16 6 C21 6 25 10 25 18 V24 H21 V20 H11 V24 H7 Z"
              fill={p}
              stroke={hasGlow ? g : s}
              strokeWidth="1.6"
            />
            <path d="M7 12 L4 6 L10 9 M25 12 L28 6 L22 9" fill={s} />
            <rect x="10" y="14" width="12" height="3" rx="1.2" fill={hasGlow ? g : '#0f172a'} />
          </svg>
        );
      case 'armor':
        return (
          <svg viewBox="0 0 32 32" className={className} style={filterStyle}>
            <path
              d="M10 6 L16 9 L22 6 L27 11 L24 16 L22 14 V26 H10 V14 L8 16 L5 11 Z"
              fill={p}
              stroke={hasGlow ? g : s}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <polygon points="16,12 19,16 16,20 13,16" fill={hasGlow ? g : s} />
          </svg>
        );
      case 'boots':
        return (
          <svg viewBox="0 0 32 32" className={className} style={filterStyle}>
            <path
              d="M9 6 H17 V18 L24 20 C26 21 26 25 23 25 H8 V20 L9 18 Z"
              fill={p}
              stroke={hasGlow ? g : s}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <line x1="9" y1="12" x2="17" y2="12" stroke={s} strokeWidth="1.8" />
          </svg>
        );
      case 'wings':
        return (
          <svg viewBox="0 0 32 32" className={className} style={filterStyle}>
            <path
              d="M15 16 C11 9 5 7 3 10 C4 14 7 16 5 19 C7 21 11 21 15 19"
              fill={p}
              stroke={hasGlow ? g : s}
              strokeWidth="1.4"
            />
            <path
              d="M17 16 C21 9 27 7 29 10 C28 14 25 16 27 19 C25 21 21 21 17 19"
              fill={p}
              stroke={hasGlow ? g : s}
              strokeWidth="1.4"
            />
            <circle cx="16" cy="17" r="2.2" fill={s} />
          </svg>
        );
      case 'ring':
        return (
          <svg viewBox="0 0 32 32" className={className} style={filterStyle}>
            <circle cx="16" cy="18" r="8" fill="none" stroke={s} strokeWidth="3.2" />
            <polygon points="16,5 21,10 16,14 11,10" fill={hasGlow ? g : p} stroke="#ffffff" strokeWidth="1" />
          </svg>
        );
      case 'necklace':
        return (
          <svg viewBox="0 0 32 32" className={className} style={filterStyle}>
            <path d="M7 8 Q16 20 25 8" fill="none" stroke={s} strokeWidth="2" strokeLinecap="round" />
            <polygon points="16,14 21,21 16,27 11,21" fill={hasGlow ? g : p} stroke="#ffffff" strokeWidth="1.2" />
          </svg>
        );
    }
  },
);

ItemIconSvg.displayName = 'ItemIconSvg';

export function itemToIconProps(item: ItemInstance): Omit<ItemIconProps, 'className'> {
  return {
    slot: item.slot,
    weaponArchetype: item.weaponArchetype,
    primaryColor: item.visual.primaryColor,
    secondaryColor: item.visual.secondaryColor,
    glowColor: item.visual.glowColor,
    glowIntensity: item.visual.glowIntensity,
  };
}
