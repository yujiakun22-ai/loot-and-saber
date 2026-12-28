import React, { useId } from 'react';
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
      borderColor: '#e8a838',
      background:
        'radial-gradient(circle at 24% 18%, rgba(251,191,36,0.24) 0%, transparent 52%), linear-gradient(155deg, rgba(124,45,18,0.62) 0%, rgba(24,15,11,0.96) 58%, rgba(180,83,9,0.28) 100%)',
      boxShadow:
        '0 0 16px rgba(245,158,11,0.48), inset 0 1px 0 rgba(254,240,138,0.45), inset 0 -1px 0 rgba(74,24,8,0.85), inset 0 0 12px rgba(124,45,18,0.68)',
    };
  }

  const glowAlpha =
    rarity === 'red'
      ? 0.44
      : rarity === 'orange'
        ? 0.34
        : rarity === 'purple'
          ? 0.26
          : rarity === 'blue'
            ? 0.18
            : 0.06;

  const outerGlow =
    glowAlpha > 0.1
      ? `0 0 13px ${cfg.colorHex}${Math.round(glowAlpha * 255).toString(16).padStart(2, '0')}, `
      : '';

  return {
    borderColor: `${cfg.colorHex}b8`,
    background: `radial-gradient(circle at 22% 16%, ${cfg.colorHex}26 0%, transparent 55%), linear-gradient(155deg, ${cfg.colorHex}1c 0%, rgba(22,16,13,0.95) 55%, rgba(12,9,8,0.98) 100%)`,
    boxShadow: `${outerGlow}inset 0 1px 0 rgba(247,222,154,0.2), inset 0 -1px 0 rgba(0,0,0,0.75), inset 0 0 10px rgba(0,0,0,0.52)`,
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

/** Crisp forged-metal SVG silhouette representing all 8 gear slots & 7 weapon archetypes */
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
    const uid = useId().replace(/:/g, '');
    const bodyGrad = `ib-${uid}`;
    const trimGrad = `it-${uid}`;
    const haloGrad = `ih-${uid}`;

    const p = hexToCss(primaryColor);
    const s = hexToCss(secondaryColor);
    const g = hexToCss(glowColor);
    const hasGlow = glowIntensity >= 0.25;
    const edgeColor = hasGlow ? g : s;

    const defs = (
      <>
        <defs>
          <linearGradient id={bodyGrad} x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fff7df" stopOpacity="0.92" />
            <stop offset="28%" stopColor={p} />
            <stop offset="100%" stopColor="#1c1410" />
          </linearGradient>
          <linearGradient id={trimGrad} x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fff3c4" />
            <stop offset="50%" stopColor={s} />
            <stop offset="100%" stopColor="#6e4b1f" />
          </linearGradient>
          {hasGlow && (
            <radialGradient id={haloGrad} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={g} stopOpacity={Math.min(0.45, 0.2 + glowIntensity * 0.16)} />
              <stop offset="100%" stopColor={g} stopOpacity="0" />
            </radialGradient>
          )}
        </defs>
        {hasGlow && <circle cx="16" cy="16" r="14" fill={`url(#${haloGrad})`} />}
      </>
    );

    if (slot === 'weapon') {
      switch (weaponArchetype) {
        case 'doublesaber':
          return (
            <svg viewBox="0 0 32 32" className={className}>
              {defs}
              <line x1="4.5" y1="27.5" x2="13" y2="19" stroke={g} strokeWidth="6" strokeLinecap="round" opacity={hasGlow ? 0.58 : 0.24} />
              <line x1="19" y1="13" x2="27.5" y2="4.5" stroke={g} strokeWidth="6" strokeLinecap="round" opacity={hasGlow ? 0.58 : 0.24} />
              <line x1="4.5" y1="27.5" x2="13" y2="19" stroke="#ffffff" strokeWidth="2.3" strokeLinecap="round" />
              <line x1="19" y1="13" x2="27.5" y2="4.5" stroke="#ffffff" strokeWidth="2.3" strokeLinecap="round" />
              <line x1="11.5" y1="20.5" x2="20.5" y2="11.5" stroke="#1b120d" strokeWidth="5.4" strokeLinecap="round" />
              <line x1="11.8" y1="20.2" x2="20.2" y2="11.8" stroke={`url(#${trimGrad})`} strokeWidth="3.6" strokeLinecap="round" />
              <circle cx="16" cy="16" r="2.4" fill={hasGlow ? g : p} stroke="#fff8e1" strokeWidth="0.9" />
            </svg>
          );
        case 'greatsword':
          return (
            <svg viewBox="0 0 32 32" className={className}>
              {defs}
              <polygon
                points="27.5,3.5 24.5,14.5 14.2,22.4 9.6,17.8 17.5,7.5"
                fill={`url(#${bodyGrad})`}
                stroke={edgeColor}
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <line x1="25.6" y1="5.6" x2="12.8" y2="19.2" stroke="#fffbeb" strokeWidth="1.6" strokeLinecap="round" opacity="0.9" />
              <path d="M7.5 15.2L16.8 24.5" stroke="#1d120b" strokeWidth="4.6" strokeLinecap="round" />
              <path d="M7.8 15.5L16.5 24.2" stroke={`url(#${trimGrad})`} strokeWidth="2.9" strokeLinecap="round" />
              <line x1="11.2" y1="20.8" x2="5.8" y2="26.2" stroke={`url(#${trimGrad})`} strokeWidth="2.7" strokeLinecap="round" />
              <circle cx="12.2" cy="19.8" r="1.8" fill={hasGlow ? g : '#dc2626'} stroke="#fff3c4" strokeWidth="0.7" />
              <circle cx="5.2" cy="26.8" r="1.9" fill={`url(#${trimGrad})`} stroke="#21140b" strokeWidth="0.8" />
            </svg>
          );
        case 'hammer':
          return (
            <svg viewBox="0 0 32 32" className={className}>
              {defs}
              <line x1="6.5" y1="25.5" x2="21" y2="11" stroke="#1b120b" strokeWidth="4.6" strokeLinecap="round" />
              <line x1="6.8" y1="25.2" x2="20.8" y2="11.2" stroke={`url(#${trimGrad})`} strokeWidth="2.8" strokeLinecap="round" />
              <rect
                x="13.5"
                y="4.5"
                width="13.5"
                height="9.5"
                rx="2"
                transform="rotate(45 20.2 9.2)"
                fill={`url(#${bodyGrad})`}
                stroke={edgeColor}
                strokeWidth="1.5"
              />
              <line x1="17.2" y1="6.4" x2="24.2" y2="13.4" stroke="#fffbeb" strokeWidth="1.3" opacity="0.75" />
              <circle cx="6.2" cy="25.8" r="1.8" fill={`url(#${trimGrad})`} />
            </svg>
          );
        case 'staff':
          return (
            <svg viewBox="0 0 32 32" className={className}>
              {defs}
              <line x1="6.5" y1="26.5" x2="20" y2="12" stroke="#1b120b" strokeWidth="4.2" strokeLinecap="round" />
              <line x1="6.8" y1="26.2" x2="19.8" y2="12.2" stroke={`url(#${trimGrad})`} strokeWidth="2.5" strokeLinecap="round" />
              <circle cx="23" cy="9" r="5.6" fill={hasGlow ? g : p} opacity="0.34" />
              <path d="M17.2 9.8 Q22.5 16.5 27.6 10.6" fill="none" stroke={`url(#${trimGrad})`} strokeWidth="2.2" strokeLinecap="round" />
              <circle cx="23" cy="9" r="3.6" fill={`url(#${bodyGrad})`} stroke="#fffbeb" strokeWidth="1.2" />
              <circle cx="21.8" cy="7.8" r="1.1" fill="#ffffff" opacity="0.85" />
            </svg>
          );
        case 'flyingsword':
          return (
            <svg viewBox="0 0 32 32" className={className}>
              {defs}
              <polygon points="15,5.5 9.6,16 7.5,14" fill={g} stroke="#fffbeb" strokeWidth="0.7" opacity="0.82" />
              <polygon points="27.2,16.8 18,24.4 16,22.2" fill={g} stroke="#fffbeb" strokeWidth="0.7" opacity="0.82" />
              <polygon
                points="26.8,4.6 17.5,18.2 13.8,14.6"
                fill={`url(#${bodyGrad})`}
                stroke="#fffbeb"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              <line x1="25" y1="6.6" x2="15.8" y2="16.2" stroke="#ffffff" strokeWidth="1.2" opacity="0.88" />
              <line x1="12.4" y1="14.2" x2="17.8" y2="19.6" stroke={`url(#${trimGrad})`} strokeWidth="2.4" strokeLinecap="round" />
              <line x1="14.2" y1="17.8" x2="9.4" y2="23.2" stroke={`url(#${trimGrad})`} strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          );
        case 'bow':
          return (
            <svg viewBox="0 0 32 32" className={className}>
              {defs}
              <path d="M9 5.5 Q24.5 16 9 26.5" fill="none" stroke="#1b120b" strokeWidth="4.6" strokeLinecap="round" />
              <path d="M9 5.5 Q24.5 16 9 26.5" fill="none" stroke={`url(#${bodyGrad})`} strokeWidth="2.8" strokeLinecap="round" />
              <line x1="9" y1="5.8" x2="9" y2="26.2" stroke={`url(#${trimGrad})`} strokeWidth="1.2" />
              <line x1="7.8" y1="16" x2="26" y2="16" stroke={hasGlow ? g : '#fffbeb'} strokeWidth="2.1" strokeLinecap="round" />
              <polygon points="28,16 22,12.6 23.4,16 22,19.4" fill="#ffffff" stroke={edgeColor} strokeWidth="0.6" />
            </svg>
          );
        case 'saber':
        default:
          return (
            <svg viewBox="0 0 32 32" className={className}>
              {defs}
              <line x1="12.8" y1="19.2" x2="26.5" y2="5.5" stroke={hasGlow ? g : p} strokeWidth="6" strokeLinecap="round" opacity={hasGlow ? 0.58 : 0.3} />
              <line x1="12.8" y1="19.2" x2="26.5" y2="5.5" stroke={hasGlow ? '#ffffff' : p} strokeWidth="2.5" strokeLinecap="round" />
              <line x1="8.8" y1="15.8" x2="16.2" y2="23.2" stroke="#1b120b" strokeWidth="4.4" strokeLinecap="round" />
              <line x1="9" y1="16" x2="16" y2="23" stroke={`url(#${trimGrad})`} strokeWidth="2.6" strokeLinecap="round" />
              <line x1="12" y1="20" x2="6.6" y2="25.4" stroke={`url(#${trimGrad})`} strokeWidth="3" strokeLinecap="round" />
              <circle cx="12.4" cy="19.6" r="1.4" fill={hasGlow ? g : '#f59e0b'} />
            </svg>
          );
      }
    }

    switch (slot) {
      case 'offhand':
        return (
          <svg viewBox="0 0 32 32" className={className}>
            {defs}
            <path
              d="M16 3.5 L26.2 7.8 V15.8 C26.2 22.2 21.2 26.4 16 28.5 C10.8 26.4 5.8 22.2 5.8 15.8 V7.8 Z"
              fill={`url(#${bodyGrad})`}
              stroke={edgeColor}
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <path d="M16 6.8 V25.2 M9.5 14 H22.5" stroke={`url(#${trimGrad})`} strokeWidth="1.6" opacity="0.88" />
            <polygon points="16,10.5 19.2,14 16,17.8 12.8,14" fill={hasGlow ? g : '#fff3c4'} stroke="#23140b" strokeWidth="0.8" />
          </svg>
        );
      case 'helmet':
        return (
          <svg viewBox="0 0 32 32" className={className}>
            {defs}
            <path d="M7.2 12.2 L3.4 5.4 L10.6 8.8 M24.8 12.2 L28.6 5.4 L21.4 8.8" fill={`url(#${trimGrad})`} stroke="#20130a" strokeWidth="0.9" strokeLinejoin="round" />
            <path
              d="M7 18 C7 9.8 11 5.8 16 5.8 C21 5.8 25 9.8 25 18 V24.5 H20.8 V20.2 H11.2 V24.5 H7 Z"
              fill={`url(#${bodyGrad})`}
              stroke={edgeColor}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <line x1="16" y1="6.5" x2="16" y2="14" stroke="#fff8e1" strokeWidth="1.4" opacity="0.7" />
            <rect x="9.8" y="14.2" width="12.4" height="3.2" rx="1.2" fill={hasGlow ? g : '#120d0a'} stroke={`url(#${trimGrad})`} strokeWidth="0.8" />
          </svg>
        );
      case 'armor':
        return (
          <svg viewBox="0 0 32 32" className={className}>
            {defs}
            <path
              d="M10 5.5 L16 8.8 L22 5.5 L27.5 10.8 L24.2 16.2 L22 14.2 V26.5 H10 V14.2 L7.8 16.2 L4.5 10.8 Z"
              fill={`url(#${bodyGrad})`}
              stroke={edgeColor}
              strokeWidth="1.65"
              strokeLinejoin="round"
            />
            <path d="M10.5 12.5 L16 14.8 L21.5 12.5" fill="none" stroke={`url(#${trimGrad})`} strokeWidth="1.4" />
            <polygon points="16,12 19.2,16.2 16,20.5 12.8,16.2" fill={hasGlow ? g : s} stroke="#fff8e1" strokeWidth="0.8" />
            <line x1="11.5" y1="22.8" x2="20.5" y2="22.8" stroke={`url(#${trimGrad})`} strokeWidth="1.5" />
          </svg>
        );
      case 'boots':
        return (
          <svg viewBox="0 0 32 32" className={className}>
            {defs}
            <path
              d="M8.8 5.5 H17.4 V17.6 L24.4 19.8 C26.4 20.8 26.4 25.4 23.2 25.4 H7.8 V20.2 L8.8 18 Z"
              fill={`url(#${bodyGrad})`}
              stroke={edgeColor}
              strokeWidth="1.65"
              strokeLinejoin="round"
            />
            <line x1="9" y1="11.5" x2="17.2" y2="11.5" stroke={`url(#${trimGrad})`} strokeWidth="2" />
            <line x1="9.2" y1="16.2" x2="17" y2="16.2" stroke="#fff8e1" strokeWidth="1" opacity="0.65" />
            <line x1="8.4" y1="23.2" x2="24.2" y2="23.2" stroke={`url(#${trimGrad})`} strokeWidth="1.4" />
          </svg>
        );
      case 'wings':
        return (
          <svg viewBox="0 0 32 32" className={className}>
            {defs}
            <path
              d="M15 16 C11 8.5 5 6.5 2.8 9.8 C4 14 7 16 4.8 19.4 C7 21.6 11.2 21.4 15 19.2"
              fill={`url(#${bodyGrad})`}
              stroke={edgeColor}
              strokeWidth="1.45"
              strokeLinejoin="round"
            />
            <path
              d="M17 16 C21 8.5 27 6.5 29.2 9.8 C28 14 25 16 27.2 19.4 C25 21.6 20.8 21.4 17 19.2"
              fill={`url(#${bodyGrad})`}
              stroke={edgeColor}
              strokeWidth="1.45"
              strokeLinejoin="round"
            />
            <path d="M6.5 11.8L13.2 16.5M25.5 11.8L18.8 16.5" stroke="#fff8e1" strokeWidth="1" opacity="0.7" />
            <circle cx="16" cy="17.2" r="2.4" fill={`url(#${trimGrad})`} stroke="#21140b" strokeWidth="0.9" />
          </svg>
        );
      case 'ring':
        return (
          <svg viewBox="0 0 32 32" className={className}>
            {defs}
            <circle cx="16" cy="18.2" r="8" fill="none" stroke="#1e130b" strokeWidth="4.6" />
            <circle cx="16" cy="18.2" r="8" fill="none" stroke={`url(#${trimGrad})`} strokeWidth="3.1" />
            <polygon
              points="16,4.6 21.5,9.8 16,14.4 10.5,9.8"
              fill={hasGlow ? g : `url(#${bodyGrad})`}
              stroke="#fffbeb"
              strokeWidth="1.15"
              strokeLinejoin="round"
            />
            <polygon points="16,6.6 18.6,9.8 16,12.2 13.4,9.8" fill="#ffffff" opacity="0.45" />
          </svg>
        );
      case 'necklace':
        return (
          <svg viewBox="0 0 32 32" className={className}>
            {defs}
            <path d="M6.5 7.5 Q16 20.5 25.5 7.5" fill="none" stroke="#1e130b" strokeWidth="3.6" strokeLinecap="round" />
            <path d="M6.5 7.5 Q16 20.5 25.5 7.5" fill="none" stroke={`url(#${trimGrad})`} strokeWidth="2.1" strokeLinecap="round" />
            <polygon
              points="16,13.4 21.4,20.8 16,27.4 10.6,20.8"
              fill={hasGlow ? g : `url(#${bodyGrad})`}
              stroke="#fffbeb"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <polygon points="16,16 18.6,20.8 16,24.6 13.4,20.8" fill="#ffffff" opacity="0.45" />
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
