import React from 'react';
import {
  DARKGOLD_SET_META,
  RARITY_CONFIG,
  WEAPON_ARCHETYPE_META,
} from '../config/constants';
import { getSetTierSummaries } from '../loot';
import type { ActiveSetBonus, ItemInstance, RarityTier } from '../types';
import { GildedCornerOrnament, GildedDivider, GildedIcon } from './gildedChrome';
import {
  I3RarityCornerFrame,
  ItemIconSvg,
  MIR_SLOT_LABELS,
  TRIGGER_AFFIX_DESCRIPTIONS,
  formatMirExact,
  formatMirWan,
  getItemCiyingTierName,
  getRarityCardStyle,
  isItemPrismatic,
  isZeroTwoSecPrismatic,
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

const TrendArrow: React.FC<{ up: boolean; className?: string }> = ({
  up,
  className = 'h-2.5 w-2.5',
}) => (
  <svg
    viewBox="0 0 10 10"
    className={`inline-block shrink-0 ${className}`}
    fill="currentColor"
    aria-hidden="true"
  >
    {up ? <polygon points="5,1.2 9.2,8.6 0.8,8.6" /> : <polygon points="0.8,1.4 9.2,1.4 5,8.8" />}
  </svg>
);

function getCornerTone(
  rarity: RarityTier,
  prismatic: boolean,
): 'gold' | 'crimson' | 'emerald' | 'darkgold' | 'prismatic' {
  if (prismatic || rarity === 'darkgold') return 'prismatic';
  if (rarity === 'red') return 'crimson';
  if (rarity === 'green') return 'emerald';
  return 'gold';
}

function renderDelta(
  current: number,
  baseline: number | undefined,
  mode: 'stat' | 'float' = 'stat',
  suffix = '',
): React.ReactNode {
  if (baseline === undefined) return null;
  const diff = current - baseline;
  if (Math.abs(diff) < 0.005) return null;
  const isUp = diff > 0;
  const formatted =
    mode === 'float'
      ? `${isUp ? '+' : '-'}${Math.abs(diff).toFixed(2)}${suffix}`
      : `${isUp ? '+' : '-'}${formatMirWan(Math.abs(diff), 1)}${suffix}`;

  return (
    <span
      className={`gilded-num ml-1.5 inline-flex items-center gap-0.5 text-[10.5px] font-extrabold ${
        isUp ? 'text-emerald-400' : 'text-rose-400'
      }`}
    >
      (<TrendArrow up={isUp} className="h-2 w-2" />
      <span>{formatted}</span>)
    </span>
  );
}

/**
 * HERO Engine × Scheme M3 Ten-Color Ciying Equipment Inspection & Comparison Card.
 * Features static multi-stop rainbow-gold prismatic border for `darkgold`/prismatic gear,
 * `★极品` & `ciyingTierName` badges, million-scale `▲ +xxx万 战力` comparison,
 * cyan-bracketed Ciying trigger affixes, and full set awakening progression lines.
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
    const prismatic = isItemPrismatic(item);
    const zeroTwoCycling = isZeroTwoSecPrismatic(item);
    const ciyingTierName = getItemCiyingTierName(item);
    const isJipin =
      prismatic || item.rarity === 'red' || item.rarity === 'orange' || Boolean(item.setId);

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
    const setTierLines = item.setId ? getSetTierSummaries(item.setId, setCount) : null;
    const weaponMeta = item.weaponArchetype
      ? WEAPON_ARCHETYPE_META[item.weaponArchetype]
      : null;

    const prefixLabel = item.name.includes(ciyingTierName)
      ? rarityCfg.label
      : ciyingTierName;
    const displayName = item.name.startsWith('【')
      ? item.name
      : item.name.includes(prefixLabel)
        ? item.name
        : `【${prefixLabel}】${item.name}`;

    return (
      <div
        className={`relative w-[342px] overflow-hidden rounded-xl text-left backdrop-blur-md ${
          prismatic
            ? 'ciying-tooltip-prismatic'
            : 'border bg-[linear-gradient(180deg,rgba(24,18,17,0.985)_0%,rgba(11,8,10,0.995)_100%)]'
        }`}
        style={
          prismatic
            ? undefined
            : {
                borderColor: `${rarityCfg.colorHex}d0`,
                boxShadow: `0 20px 48px rgba(0,0,0,0.9), 0 0 0 1px rgba(8,6,7,0.96), 0 0 20px ${rarityCfg.colorHex}33, inset 0 1px 0 rgba(255,230,153,0.28)`,
              }
        }
      >
        <GildedCornerOrnament size="sm" tone={getCornerTone(item.rarity, prismatic)} />

        {/* Top Prismatic / Tier Shimmer Accent Bar */}
        <div
          className="h-[2.5px] w-full"
          style={{
            background: prismatic
              ? 'linear-gradient(90deg, #ffe066 0%, #ff2e93 22%, #00f0ff 46%, #10f59a 70%, #a855f7 88%, #ffe066 100%)'
              : `linear-gradient(90deg, transparent 0%, ${rarityCfg.colorHex}dd 50%, transparent 100%)`,
          }}
        />

        {/* Header Plaque */}
        <div
          className="relative flex items-start gap-2.5 border-b border-[#8c6630]/38 px-3 py-2.5"
          style={{
            background: prismatic
              ? 'radial-gradient(ellipse at 22% 15%, rgba(255,224,102,0.22) 0%, rgba(255,46,147,0.18) 42%, rgba(0,240,255,0.1) 72%, rgba(14,10,15,0.88) 100%)'
              : `radial-gradient(ellipse at 18% 15%, ${rarityCfg.colorHex}2e 0%, rgba(20,15,14,0.75) 65%, rgba(12,9,10,0.9) 100%)`,
          }}
        >
          {/* 1:1 Jeweled Icon Socket */}
          <div
            className={`relative flex h-13 w-13 shrink-0 items-center justify-center rounded-lg border ${
              prismatic ? 'ciying-prismatic-socket' : ''
            }`}
            style={prismatic ? undefined : getRarityCardStyle(item.rarity)}
          >
            <I3RarityCornerFrame rarity={item.rarity} size="xs" />
            <ItemIconSvg {...itemToIconProps(item)} className="relative z-10 h-11 w-11" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1">
              <h4
                className={`gilded-title truncate text-[13.5px] leading-tight font-black tracking-wide ${
                  prismatic ? 'mir-prismatic-text' : ''
                }`}
                style={
                  prismatic
                    ? undefined
                    : {
                        color: rarityCfg.colorHex,
                        textShadow: '0 1px 3px rgba(0,0,0,0.95)',
                      }
                }
              >
                {displayName}
              </h4>

              {isJipin && (
                <span className="shrink-0 rounded border border-amber-300/75 bg-gradient-to-b from-amber-500/35 to-amber-950/90 px-1.5 py-[0.5px] text-[9.5px] font-black text-[#ffe680] shadow">
                  ★极品
                </span>
              )}

              {isEquipped && (
                <span className="inline-flex shrink-0 items-center gap-0.5 rounded border border-emerald-400/60 bg-emerald-950/85 px-1.5 py-[0.5px] text-[9.5px] font-extrabold text-emerald-300">
                  <GildedIcon name="check" className="h-2.5 w-2.5" />
                  <span>当前穿戴</span>
                </span>
              )}
            </div>

            {/* Subtitle: Mir Slot + Enhancement + Green Power Upgrade Badge */}
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10.5px] text-[#e5d4b7]">
              <span className="font-bold text-[#f3dfc1]">
                {MIR_SLOT_LABELS[item.slot]}
                {slotEnhancement > 0 ? ` · 强化+${slotEnhancement}` : ''}
              </span>

              <span
                className="rounded border px-1.5 py-[0.5px] text-[9.5px] font-extrabold"
                style={{
                  color: prismatic ? '#ffe066' : rarityCfg.colorHex,
                  borderColor: prismatic ? 'rgba(255,224,102,0.55)' : `${rarityCfg.colorHex}66`,
                  backgroundColor: prismatic ? 'rgba(168,85,247,0.22)' : `${rarityCfg.colorHex}20`,
                }}
              >
                {ciyingTierName}
              </span>

              {zeroTwoCycling && (
                <span className="rounded border border-cyan-300/65 bg-[linear-gradient(90deg,rgba(255,46,147,0.32),rgba(0,240,255,0.28))] px-1.5 py-[0.5px] text-[9px] font-black text-cyan-100">
                  0.2s十彩变色
                </span>
              )}

              <span className="gilded-num ml-auto font-mono text-[10px] font-bold text-[#a89477]">
                Lv.{item.itemLevel}
              </span>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-1.5 px-3 py-2 text-[11.5px]">
          {/* Million-Scale Power Score & Comparison Delta Plaque */}
          <div className="gilded-inset flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5">
            <div className="flex items-center gap-1.5">
              <GildedIcon name="dps" className="h-3.5 w-3.5" glow={prismatic} />
              <span className="text-[10.5px] font-bold text-[#b8a384]">装备战力</span>
              <span className="gilded-num font-mono text-[13px] font-black text-[#ffe699]">
                {formatMirWan(item.powerScore, 1)}
              </span>
            </div>

            {powerDiff !== null && powerDiff !== 0 ? (
              <span
                className={`gilded-num inline-flex items-center gap-1 rounded border px-1.5 py-[1px] font-mono text-[10.5px] font-black ${
                  powerDiff > 0
                    ? 'border-emerald-400/55 bg-emerald-950/85 text-emerald-300'
                    : 'border-rose-400/55 bg-rose-950/85 text-rose-300'
                }`}
              >
                <TrendArrow up={powerDiff > 0} className="h-2.5 w-2.5" />
                <span>
                  {powerDiff > 0 ? '+' : '-'}
                  {formatMirWan(Math.abs(powerDiff), 1)} 战力
                </span>
              </span>
            ) : !isEquipped && !compareTarget ? (
              <span className="inline-flex items-center gap-1 rounded border border-emerald-400/55 bg-emerald-950/85 px-1.5 py-[1px] text-[10px] font-black text-emerald-300">
                <TrendArrow up className="h-2.5 w-2.5" />
                <span>+{formatMirWan(item.powerScore, 1)} 战力</span>
              </span>
            ) : null}
          </div>

          {/* Base Stats Ledger */}
          <div className="space-y-0.5 leading-snug">
            {item.baseAttack > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-[#b5a082]">基础攻击</span>
                <span className="gilded-num font-mono font-bold text-[#fff1d6]">
                  +{formatMirExact(item.baseAttack)}
                  {renderDelta(item.baseAttack, compareTarget?.baseAttack)}
                </span>
              </div>
            )}
            {item.baseDefense > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-[#b5a082]">基础防御</span>
                <span className="gilded-num font-mono font-bold text-[#fff1d6]">
                  +{formatMirExact(item.baseDefense)}
                  {renderDelta(item.baseDefense, compareTarget?.baseDefense)}
                </span>
              </div>
            )}
            {item.baseHp > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-[#b5a082]">基础生命</span>
                <span className="gilded-num font-mono font-bold text-[#fff1d6]">
                  +{formatMirExact(item.baseHp)}
                  {renderDelta(item.baseHp, compareTarget?.baseHp)}
                </span>
              </div>
            )}
            {item.attackSpeed !== undefined && (
              <div className="flex items-center justify-between">
                <span className="text-[#b5a082]">出刀攻速</span>
                <span className="gilded-num font-mono font-semibold text-cyan-200">
                  {item.attackSpeed.toFixed(2)} 刀/秒
                  {renderDelta(item.attackSpeed, compareTarget?.attackSpeed, 'float')}
                </span>
              </div>
            )}
            {weaponMeta && (
              <div className="flex items-center justify-between">
                <span className="text-[#b5a082]">神兵流派</span>
                <span className="text-[10.5px] font-bold text-[#f5d07a]">
                  {weaponMeta.label} · [Q: {weaponMeta.skillName}]
                </span>
              </div>
            )}
            {slotEnhancement > 0 && (
              <div className="mt-0.5 flex items-center justify-between rounded-md border border-[#dca94c]/40 bg-[#2a1d11]/75 px-2 py-0.5 text-[10.5px] text-[#ffe699]">
                <span className="inline-flex items-center gap-1 font-bold">
                  <GildedIcon name="blacksmith" className="h-3 w-3" />
                  <span>皇冠槽位无损强化继承</span>
                </span>
                <span className="gilded-num font-mono font-black text-amber-300">
                  +{slotEnhancement} (+{slotEnhancement * 8}%)
                </span>
              </div>
            )}
          </div>

          {(statAffixes.length > 0 || triggerAffixes.length > 0) && (
            <GildedDivider
              className="my-1"
              tone={prismatic ? 'prismatic' : item.rarity === 'red' ? 'crimson' : 'gold'}
            />
          )}

          {/* Rolled Stat Affixes */}
          {statAffixes.length > 0 && (
            <div className="space-y-0.5">
              {statAffixes.map((affix) => (
                <div
                  key={affix.id}
                  className="flex items-center gap-1.5 text-[10.5px] leading-snug font-semibold text-[#e2f2ff]"
                >
                  <span
                    className="h-1.5 w-1.5 shrink-0 rotate-45 border border-cyan-200/85 bg-cyan-400"
                    aria-hidden="true"
                  />
                  <span>{affix.label}</span>
                </div>
              ))}
            </div>
          )}

          {/* Highlighted Ciying Visual Trigger Affixes (Mockup Cyan/Gold Bracket Style) */}
          {triggerAffixes.length > 0 && (
            <div className="space-y-1 pt-0.5">
              {triggerAffixes.map((affix) => {
                const desc =
                  affix.description ??
                  (affix.effectId ? TRIGGER_AFFIX_DESCRIPTIONS[affix.effectId] : '');
                return (
                  <div
                    key={affix.id}
                    className="rounded-lg border border-cyan-400/45 bg-[linear-gradient(135deg,rgba(8,56,78,0.52)_0%,rgba(20,14,22,0.92)_68%,rgba(126,34,92,0.28)_100%)] px-2 py-1 shadow-[inset_0_1px_0_rgba(165,243,252,0.22)]"
                  >
                    <div className="flex items-center justify-between gap-1 text-[10.5px] leading-tight font-black text-[#5ef2ff]">
                      <span className="inline-flex items-center gap-1">
                        <GildedIcon name="sparkles" className="h-3 w-3" glow />
                        <span>[{affix.label}]</span>
                      </span>
                      {affix.procChance !== undefined && affix.procChance < 1 && (
                        <span className="gilded-num rounded border border-cyan-300/45 bg-cyan-950/80 px-1.5 py-[0.5px] font-mono text-[9.5px] font-black text-cyan-200">
                          触发 {Math.round(affix.procChance * 100)}%
                        </span>
                      )}
                    </div>
                    {desc && (
                      <p className="mt-0.5 text-[10px] leading-snug text-[#d8f6ff]/92">
                        {desc}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Ultimate Ciying Set Progression Section */}
          {setMeta && setTierLines && (
            <>
              <GildedDivider className="my-1" tone={prismatic ? 'prismatic' : 'crimson'} />
              <div className="rounded-lg border border-amber-400/55 bg-[linear-gradient(180deg,rgba(78,24,42,0.48)_0%,rgba(16,11,14,0.95)_100%)] px-2.5 py-1.5 shadow-[inset_0_1px_0_rgba(255,232,163,0.28)]">
                <div className="flex items-center justify-between text-[11px] leading-tight font-black text-[#ffe680]">
                  <span className="inline-flex items-center gap-1.5">
                    <GildedIcon name="crown" className="h-3.5 w-3.5" glow />
                    <span className="gilded-title">{setMeta.name}</span>
                  </span>
                  <span className="gilded-num rounded border border-amber-300/50 bg-amber-950/85 px-1.5 py-[1px] font-mono text-[9.5px] text-amber-200">
                    {setCount}/{setMeta.maxPieces}
                  </span>
                </div>
                <div className="mt-0.5 inline-flex items-center gap-1 text-[10px] leading-tight font-extrabold text-[#ff9ed2]">
                  <GildedIcon name="awakening" className="h-3 w-3" />
                  <span>
                    ({setMeta.maxPieces}/{setMeta.maxPieces}) 合击觉醒：{setMeta.awakeningName}
                  </span>
                </div>
                <div className="mt-1 space-y-0.5">
                  {setTierLines.map((tier) => (
                    <div
                      key={tier.pieces}
                      className={`flex items-start gap-1 text-[10px] leading-[1.3] ${
                        tier.unlocked ? 'font-bold text-[#fef0c7]' : 'text-[#877560]'
                      }`}
                    >
                      <span className="gilded-num mt-[1px] inline-flex shrink-0 items-center gap-0.5 font-mono">
                        {tier.unlocked ? (
                          <GildedIcon name="check" className="h-2.5 w-2.5" />
                        ) : (
                          <span
                            className="inline-block h-1.5 w-1.5 rotate-45 border border-[#6e5638]"
                            aria-hidden="true"
                          />
                        )}
                        <span>({tier.pieces}件)</span>
                      </span>
                      <span>{tier.description}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Footer: Salvage Ingot & Black-Iron Essence Yield */}
          <div className="flex items-center justify-between border-t border-[#8c6630]/35 pt-1 text-[10px] text-[#a89478]">
            <div className="flex items-center gap-2.5">
              <span className="gilded-num inline-flex items-center gap-1 font-mono font-bold text-[#ffe082]">
                <GildedIcon name="coin" className="h-3 w-3" />
                <span>回收 {formatMirWan(item.sellValue, 1)}元宝</span>
              </span>
              <span className="gilded-num inline-flex items-center gap-1 font-mono font-bold text-purple-300">
                <GildedIcon name="dust" className="h-3 w-3" />
                <span>+{formatMirWan(item.dustValue, 1)}精粹</span>
              </span>
            </div>
            {hintText && (
              <span className="font-bold text-[#f3ca74]">{hintText}</span>
            )}
          </div>
        </div>
      </div>
    );
  },
);

ItemTooltip.displayName = 'ItemTooltip';
