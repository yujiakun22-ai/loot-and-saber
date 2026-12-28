import React from 'react';
import {
  DARKGOLD_SET_META,
  RARITY_CONFIG,
  SLOT_LABELS,
  WEAPON_ARCHETYPE_META,
} from '../config/constants';
import { getSetTierSummaries } from '../loot';
import type { ActiveSetBonus, ItemInstance } from '../types';
import { formatCompactNumber } from '../utils/math';
import {
  ItemIconSvg,
  TRIGGER_AFFIX_DESCRIPTIONS,
  itemToIconProps,
} from './itemVisuals';

export interface ItemTooltipProps {
  item: ItemInstance;
  equippedItem?: ItemInstance | null;
  slotEnhancement?: number;
  activeSets?: readonly ActiveSetBonus[];
  isEquipped?: boolean;
  hintText?: string;
}

function renderDelta(current: number, baseline: number | undefined, suffix = ''): React.ReactNode {
  if (baseline === undefined) return null;
  const diff = current - baseline;
  if (Math.abs(diff) < 0.005) return null;
  const isUp = diff > 0;
  const formatted =
    Number.isInteger(diff) || Math.abs(diff) >= 10
      ? `${isUp ? '+' : ''}${Math.round(diff)}${suffix}`
      : `${isUp ? '+' : ''}${diff.toFixed(2)}${suffix}`;
  return (
    <span className={`ml-1.5 text-[11px] font-semibold ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
      ({isUp ? '▲' : '▼'} {formatted})
    </span>
  );
}

/**
 * Rich ARPG gear inspection & comparison card.
 * Displays rarity styling, base stats, upgrade delta, stat affixes,
 * highlighted trigger mechanism affixes, and Dark Gold set tier progression.
 */
export const ItemTooltip: React.FC<ItemTooltipProps> = React.memo(
  ({
    item,
    equippedItem,
    slotEnhancement = 0,
    activeSets = [],
    isEquipped = false,
    hintText,
  }) => {
    const rarityCfg = RARITY_CONFIG[item.rarity];
    const compareTarget =
      !isEquipped && equippedItem && equippedItem.uid !== item.uid ? equippedItem : null;
    const powerDiff = compareTarget ? item.powerScore - compareTarget.powerScore : null;

    const statAffixes = item.affixes.filter((a) => a.kind === 'stat');
    const triggerAffixes = item.affixes.filter((a) => a.kind === 'trigger');

    const setMeta = item.setId ? DARKGOLD_SET_META[item.setId] : null;
    const activeSetEntry = item.setId
      ? activeSets.find((s) => s.setId === item.setId)
      : undefined;
    const setCount = activeSetEntry?.equippedCount ?? 0;
    const setTierLines = item.setId
      ? getSetTierSummaries(item.setId, setCount)
      : null;
    const weaponMeta = item.weaponArchetype
      ? WEAPON_ARCHETYPE_META[item.weaponArchetype]
      : null;

    return (
      <div
        className={`w-[300px] rounded-xl border bg-[#0c101b]/96 text-left shadow-2xl backdrop-blur-md ${
          item.rarity === 'darkgold' ? 'darkgold-glow' : ''
        }`}
        style={{
          borderColor:
            item.rarity === 'darkgold' ? '#f59e0b' : `${rarityCfg.colorHex}aa`,
          boxShadow:
            item.rarity === 'darkgold'
              ? undefined
              : `0 16px 40px rgba(0,0,0,0.75), 0 0 18px ${rarityCfg.colorHex}33`,
        }}
      >
        {/* Top Rarity Header */}
        <div
          className="flex items-start gap-2.5 rounded-t-xl border-b border-white/10 px-3.5 py-2.5"
          style={{
            background:
              item.rarity === 'darkgold'
                ? 'linear-gradient(135deg, rgba(124,45,18,0.75) 0%, rgba(245,158,11,0.22) 100%)'
                : `linear-gradient(135deg, ${rarityCfg.colorHex}26 0%, rgba(15,23,42,0.5) 100%)`,
          }}
        >
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border bg-slate-950/75"
            style={{ borderColor: `${rarityCfg.colorHex}99` }}
          >
            <ItemIconSvg {...itemToIconProps(item)} className="h-8 w-8" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h4
                className="truncate text-sm font-extrabold tracking-wide"
                style={{ color: rarityCfg.colorHex }}
              >
                {item.name}
              </h4>
              {isEquipped && (
                <span className="shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                  已装备
                </span>
              )}
            </div>

            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-300">
              <span
                className="rounded px-1.5 py-0.2 font-semibold"
                style={{
                  color: rarityCfg.colorHex,
                  backgroundColor: `${rarityCfg.colorHex}1f`,
                }}
              >
                {rarityCfg.tierCode} {rarityCfg.label}
              </span>
              <span>{SLOT_LABELS[item.slot]}</span>
              {weaponMeta && (
                <span className="text-cyan-300">· {weaponMeta.label}</span>
              )}
              <span className="ml-auto text-slate-400">Lv.{item.itemLevel}</span>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-2.5 px-3.5 py-2.5 text-xs">
          {/* Power Score & Comparison Row */}
          <div className="flex items-center justify-between rounded-lg border border-white/8 bg-slate-900/75 px-2.5 py-1.5">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-400">综合战力</span>
              <span className="font-mono text-sm font-black text-amber-300">
                {formatCompactNumber(item.powerScore)}
              </span>
            </div>
            {powerDiff !== null && powerDiff !== 0 ? (
              <span
                className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                  powerDiff > 0
                    ? 'bg-emerald-500/18 text-emerald-300'
                    : 'bg-rose-500/18 text-rose-300'
                }`}
              >
                {powerDiff > 0 ? '▲ +' : '▼ '}
                {formatCompactNumber(Math.abs(powerDiff))}
              </span>
            ) : !isEquipped && !compareTarget ? (
              <span className="rounded-md bg-emerald-500/18 px-1.5 py-0.5 text-[11px] font-bold text-emerald-300">
                ▲ 空槽提升
              </span>
            ) : null}
          </div>

          {/* Base Stats */}
          <div className="space-y-1 border-b border-white/8 pb-2">
            {item.baseAttack > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-slate-400">基础攻击</span>
                <span className="font-mono font-bold text-slate-100">
                  +{Math.round(item.baseAttack)}
                  {renderDelta(item.baseAttack, compareTarget?.baseAttack)}
                </span>
              </div>
            )}
            {item.baseDefense > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-slate-400">基础防御</span>
                <span className="font-mono font-bold text-slate-100">
                  +{Math.round(item.baseDefense)}
                  {renderDelta(item.baseDefense, compareTarget?.baseDefense)}
                </span>
              </div>
            )}
            {item.baseHp > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-slate-400">基础生命</span>
                <span className="font-mono font-bold text-slate-100">
                  +{Math.round(item.baseHp)}
                  {renderDelta(item.baseHp, compareTarget?.baseHp)}
                </span>
              </div>
            )}
            {item.attackSpeed !== undefined && (
              <div className="flex items-center justify-between">
                <span className="text-slate-400">攻击速度</span>
                <span className="font-mono text-cyan-200">
                  {item.attackSpeed.toFixed(2)} 次/秒
                  {renderDelta(item.attackSpeed, compareTarget?.attackSpeed)}
                </span>
              </div>
            )}
            {item.attackRange !== undefined && (
              <div className="flex items-center justify-between">
                <span className="text-slate-400">攻击射程</span>
                <span className="font-mono text-slate-200">
                  {Math.round(item.attackRange)}
                  {weaponMeta && (
                    <span className="ml-1.5 text-[10px] text-cyan-400">
                      [Q: {weaponMeta.skillName}]
                    </span>
                  )}
                </span>
              </div>
            )}
            {slotEnhancement > 0 && (
              <div className="flex items-center justify-between text-[11px] text-amber-300">
                <span>槽位无损强化继承</span>
                <span className="font-mono font-bold">
                  +{slotEnhancement} (+{slotEnhancement * 8}% 基础属性)
                </span>
              </div>
            )}
          </div>

          {/* Standard Stat Affixes */}
          {statAffixes.length > 0 && (
            <div className="space-y-1">
              {statAffixes.map((affix) => (
                <div
                  key={affix.id}
                  className="flex items-center gap-1.5 text-[11px] text-sky-300"
                >
                  <span className="text-[9px] text-sky-400">◆</span>
                  <span>{affix.label}</span>
                </div>
              ))}
            </div>
          )}

          {/* Highlighted Visual Trigger Mechanism Affixes */}
          {triggerAffixes.length > 0 && (
            <div className="space-y-1.5 pt-0.5">
              {triggerAffixes.map((affix) => {
                const desc =
                  affix.description ??
                  (affix.effectId ? TRIGGER_AFFIX_DESCRIPTIONS[affix.effectId] : '');
                return (
                  <div
                    key={affix.id}
                    className="rounded-lg border border-amber-400/35 bg-gradient-to-r from-amber-500/14 to-fuchsia-500/10 px-2.5 py-1.5"
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-amber-300">
                      <span>✦ 特效词条 · {affix.label}</span>
                      {affix.procChance !== undefined && affix.procChance < 1 && (
                        <span className="rounded bg-amber-500/20 px-1 text-[10px] font-mono text-amber-200">
                          {Math.round(affix.procChance * 100)}%
                        </span>
                      )}
                    </div>
                    {desc && (
                      <p className="mt-0.5 text-[10.5px] leading-snug text-amber-100/85">
                        {desc}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Dark Gold Epic Set Section */}
          {setMeta && setTierLines && (
            <div className="rounded-lg border border-amber-500/45 bg-gradient-to-b from-amber-950/60 to-slate-950/80 px-2.5 py-2">
              <div className="flex items-center justify-between text-[11px] font-extrabold text-amber-400">
                <span>★ {setMeta.name}</span>
                <span className="font-mono">
                  ({setCount}/{setMeta.maxPieces})
                </span>
              </div>
              <div className="mt-0.5 text-[10px] text-amber-200/80">
                觉醒大招：{setMeta.awakeningName}
              </div>
              <div className="mt-1.5 space-y-1">
                {setTierLines.map((tier) => (
                  <div
                    key={tier.pieces}
                    className={`flex items-start gap-1 text-[10.5px] leading-tight ${
                      tier.unlocked ? 'font-semibold text-amber-200' : 'text-slate-500'
                    }`}
                  >
                    <span className="shrink-0 font-mono">
                      {tier.unlocked ? '✓' : '○'} ({tier.pieces}件)
                    </span>
                    <span>{tier.description}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-white/8 pt-1.5 text-[10.5px] text-slate-400">
            <div className="flex items-center gap-2.5">
              <span>金币 {item.sellValue}</span>
              <span className="text-purple-300">粉尘 +{item.dustValue}</span>
            </div>
            {hintText && <span className="font-medium text-cyan-300">{hintText}</span>}
          </div>
        </div>
      </div>
    );
  },
);

ItemTooltip.displayName = 'ItemTooltip';
