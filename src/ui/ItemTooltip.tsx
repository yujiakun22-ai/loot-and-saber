import React from 'react';
import {
  DARKGOLD_SET_META,
  RARITY_CONFIG,
  SLOT_LABELS,
  WEAPON_ARCHETYPE_META,
} from '../config/constants';
import { getSetTierSummaries } from '../loot';
import type { ActiveSetBonus, ItemInstance, RarityTier } from '../types';
import { formatCompactNumber } from '../utils/math';
import { GildedCornerOrnament, GildedDivider, GildedIcon } from './gildedChrome';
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
    {up ? <polygon points="5,1.5 9,8.5 1,8.5" /> : <polygon points="1,1.5 9,1.5 5,8.5" />}
  </svg>
);

function getCornerTone(rarity: RarityTier): 'gold' | 'crimson' | 'emerald' | 'darkgold' {
  if (rarity === 'darkgold') return 'darkgold';
  if (rarity === 'red') return 'crimson';
  if (rarity === 'green') return 'emerald';
  return 'gold';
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
    <span
      className={`gilded-num ml-1.5 inline-flex items-center gap-0.5 text-[11px] font-bold ${
        isUp ? 'text-emerald-400' : 'text-rose-400'
      }`}
    >
      (<TrendArrow up={isUp} className="h-2 w-2" />
      <span>{formatted}</span>)
    </span>
  );
}

/**
 * Heirloom Dark Gilded Forge ARPG gear inspection & comparison plaque.
 * Displays rarity-forged double bevels, power delta, base stats, stat affixes,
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
    const isDarkGold = item.rarity === 'darkgold';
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

    return (
      <div
        className={`relative w-[328px] overflow-hidden rounded-xl border bg-[linear-gradient(180deg,rgba(28,20,16,0.98)_0%,rgba(14,10,8,0.99)_100%)] text-left backdrop-blur-md ${
          isDarkGold ? 'darkgold-glow' : ''
        }`}
        style={{
          borderColor: isDarkGold ? '#e8a838' : `${rarityCfg.colorHex}c8`,
          boxShadow: isDarkGold
            ? undefined
            : `0 20px 48px rgba(0,0,0,0.88), 0 0 0 1px rgba(10,7,5,0.95), 0 0 22px ${rarityCfg.colorHex}2e, inset 0 1px 0 rgba(247,222,154,0.28), inset 0 -1px 0 rgba(0,0,0,0.8)`,
        }}
      >
        {/* Forged Corner Filigree */}
        <GildedCornerOrnament size="sm" tone={getCornerTone(item.rarity)} />

        {/* Molten top trim accent bar */}
        <div
          className="h-[2px] w-full"
          style={{
            background: isDarkGold
              ? 'linear-gradient(90deg, transparent 0%, #9a3412 18%, #fde047 50%, #9a3412 82%, transparent 100%)'
              : `linear-gradient(90deg, transparent 0%, ${rarityCfg.colorHex}cc 50%, transparent 100%)`,
          }}
        />

        {/* Top Rarity Header Plaque */}
        <div
          className="relative flex items-start gap-2.5 border-b border-[#8c6630]/35 px-3 py-2"
          style={{
            background: isDarkGold
              ? 'radial-gradient(ellipse at 25% 15%, rgba(251,191,36,0.28) 0%, rgba(124,45,18,0.52) 48%, rgba(18,12,9,0.75) 100%)'
              : `radial-gradient(ellipse at 18% 15%, ${rarityCfg.colorHex}2c 0%, rgba(22,16,13,0.68) 65%, rgba(14,10,8,0.85) 100%)`,
          }}
        >
          {/* Jeweled Iron Icon Socket */}
          <div
            className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border bg-[radial-gradient(circle_at_35%_25%,rgba(255,244,214,0.12),rgba(11,8,7,0.96)_72%)] shadow-[inset_0_2px_6px_rgba(0,0,0,0.85)]"
            style={{
              borderColor: isDarkGold ? '#f59e0b' : `${rarityCfg.colorHex}b3`,
              boxShadow: isDarkGold
                ? '0 0 12px rgba(245,158,11,0.42), inset 0 1px 0 rgba(254,240,138,0.45), inset 0 0 8px rgba(124,45,18,0.75)'
                : `0 0 10px ${rarityCfg.colorHex}33, inset 0 1px 0 rgba(247,222,154,0.22)`,
            }}
          >
            <ItemIconSvg {...itemToIconProps(item)} className="h-7 w-7" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h4
                className="gilded-title truncate text-[13.5px] leading-tight font-black tracking-wide"
                style={{
                  color: isDarkGold ? '#fde68a' : rarityCfg.colorHex,
                  textShadow: isDarkGold
                    ? '0 1px 3px rgba(0,0,0,0.95), 0 0 12px rgba(245,158,11,0.65)'
                    : '0 1px 3px rgba(0,0,0,0.92)',
                }}
              >
                {item.name}
              </h4>
              {isEquipped && (
                <span className="inline-flex shrink-0 items-center gap-0.5 rounded border border-emerald-400/55 bg-emerald-950/80 px-1.5 py-[1px] text-[9.5px] font-extrabold text-emerald-300 shadow-[inset_0_1px_0_rgba(167,243,208,0.25)]">
                  <GildedIcon name="check" className="h-2.5 w-2.5" />
                  <span>已装备</span>
                </span>
              )}
            </div>

            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10.5px] text-[#d6c5a6]">
              <span
                className="rounded border px-1.5 py-[1px] text-[9.5px] font-extrabold"
                style={{
                  color: isDarkGold ? '#fde68a' : rarityCfg.colorHex,
                  borderColor: `${rarityCfg.colorHex}66`,
                  backgroundColor: `${rarityCfg.colorHex}20`,
                }}
              >
                {rarityCfg.tierCode} {rarityCfg.label}
              </span>
              <span className="text-[#cbb899]">{SLOT_LABELS[item.slot]}</span>
              {weaponMeta && (
                <span className="text-sky-300">· {weaponMeta.label}</span>
              )}
              <span className="gilded-num ml-auto font-mono text-[10px] font-bold text-[#a69276]">
                Lv.{item.itemLevel}
              </span>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-1.5 px-3 py-2 text-[11.5px]">
          {/* Forged Power Score & Delta Bar */}
          <div className="gilded-inset flex items-center justify-between rounded-lg px-2.5 py-1">
            <div className="flex items-center gap-1.5">
              <GildedIcon name="dps" className="h-3.5 w-3.5" glow={isDarkGold} />
              <span className="text-[10.5px] font-semibold text-[#a69276]">综合战力</span>
              <span className="gilded-num font-mono text-[13px] font-black text-[#f7de9a]">
                {formatCompactNumber(item.powerScore)}
              </span>
            </div>

            {powerDiff !== null && powerDiff !== 0 ? (
              <span
                className={`gilded-num inline-flex items-center gap-1 rounded border px-1.5 py-[1px] font-mono text-[10.5px] font-black ${
                  powerDiff > 0
                    ? 'border-emerald-400/45 bg-emerald-950/75 text-emerald-300'
                    : 'border-rose-400/45 bg-rose-950/75 text-rose-300'
                }`}
              >
                <TrendArrow up={powerDiff > 0} className="h-2.5 w-2.5" />
                <span>
                  {powerDiff > 0 ? '+' : '-'}
                  {formatCompactNumber(Math.abs(powerDiff))}
                </span>
              </span>
            ) : !isEquipped && !compareTarget ? (
              <span className="inline-flex items-center gap-1 rounded border border-emerald-400/45 bg-emerald-950/75 px-1.5 py-[1px] text-[10px] font-extrabold text-emerald-300">
                <TrendArrow up className="h-2.5 w-2.5" />
                <span>空槽提升</span>
              </span>
            ) : null}
          </div>

          {/* Base Stats Ledger */}
          <div className="space-y-0.5 leading-snug">
            {item.baseAttack > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-[#a69276]">基础攻击</span>
                <span className="gilded-num font-mono font-bold text-[#f5ead4]">
                  +{Math.round(item.baseAttack)}
                  {renderDelta(item.baseAttack, compareTarget?.baseAttack)}
                </span>
              </div>
            )}
            {item.baseDefense > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-[#a69276]">基础防御</span>
                <span className="gilded-num font-mono font-bold text-[#f5ead4]">
                  +{Math.round(item.baseDefense)}
                  {renderDelta(item.baseDefense, compareTarget?.baseDefense)}
                </span>
              </div>
            )}
            {item.baseHp > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-[#a69276]">基础生命</span>
                <span className="gilded-num font-mono font-bold text-[#f5ead4]">
                  +{Math.round(item.baseHp)}
                  {renderDelta(item.baseHp, compareTarget?.baseHp)}
                </span>
              </div>
            )}
            {item.attackSpeed !== undefined && (
              <div className="flex items-center justify-between">
                <span className="text-[#a69276]">攻击速度</span>
                <span className="gilded-num font-mono font-semibold text-sky-200">
                  {item.attackSpeed.toFixed(2)} 次/秒
                  {renderDelta(item.attackSpeed, compareTarget?.attackSpeed)}
                </span>
              </div>
            )}
            {item.attackRange !== undefined && (
              <div className="flex items-center justify-between">
                <span className="text-[#a69276]">攻击射程</span>
                <span className="gilded-num font-mono text-[#e8dcc2]">
                  {Math.round(item.attackRange)}
                  {weaponMeta && (
                    <span className="ml-1.5 text-[10px] font-bold text-[#e6be6c]">
                      [Q: {weaponMeta.skillName}]
                    </span>
                  )}
                </span>
              </div>
            )}
            {slotEnhancement > 0 && (
              <div className="mt-0.5 flex items-center justify-between rounded-md border border-[#d6a954]/35 bg-[#2a1d11]/70 px-2 py-0.5 text-[10.5px] text-[#f7de9a]">
                <span className="inline-flex items-center gap-1 font-bold">
                  <GildedIcon name="blacksmith" className="h-3 w-3" />
                  <span>槽位无损强化继承</span>
                </span>
                <span className="gilded-num font-mono font-black text-amber-300">
                  +{slotEnhancement} (+{slotEnhancement * 8}%)
                </span>
              </div>
            )}
          </div>

          {/* Engraved Divider before Affixes */}
          {(statAffixes.length > 0 || triggerAffixes.length > 0) && (
            <GildedDivider
              className="my-1"
              tone={item.rarity === 'red' ? 'crimson' : 'gold'}
            />
          )}

          {/* Standard Stat Affixes */}
          {statAffixes.length > 0 && (
            <div className="space-y-0.5">
              {statAffixes.map((affix) => (
                <div
                  key={affix.id}
                  className="flex items-center gap-1.5 text-[10.5px] leading-snug font-medium text-sky-200"
                >
                  <span
                    className="h-1.5 w-1.5 shrink-0 rotate-45 border border-sky-200/80 bg-sky-400/90 shadow-[0_0_5px_rgba(56,189,248,0.65)]"
                    aria-hidden="true"
                  />
                  <span>{affix.label}</span>
                </div>
              ))}
            </div>
          )}

          {/* Highlighted Visual Trigger Mechanism Affixes */}
          {triggerAffixes.length > 0 && (
            <div className="space-y-1 pt-0.5">
              {triggerAffixes.map((affix) => {
                const desc =
                  affix.description ??
                  (affix.effectId ? TRIGGER_AFFIX_DESCRIPTIONS[affix.effectId] : '');
                return (
                  <div
                    key={affix.id}
                    className="rounded-lg border border-[#d6a954]/50 bg-[linear-gradient(135deg,rgba(124,45,18,0.36)_0%,rgba(28,18,14,0.92)_68%,rgba(146,64,14,0.22)_100%)] px-2 py-1 shadow-[inset_0_1px_0_rgba(254,240,138,0.22)]"
                  >
                    <div className="flex items-center justify-between gap-1 text-[10.5px] leading-tight font-extrabold text-[#f7de9a]">
                      <span className="inline-flex items-center gap-1">
                        <GildedIcon name="sparkles" className="h-3 w-3" glow />
                        <span>特效词条 · {affix.label}</span>
                      </span>
                      {affix.procChance !== undefined && affix.procChance < 1 && (
                        <span className="gilded-num rounded border border-amber-400/45 bg-amber-950/80 px-1.5 py-[1px] font-mono text-[9.5px] font-black text-amber-200">
                          {Math.round(affix.procChance * 100)}%
                        </span>
                      )}
                    </div>
                    {desc && (
                      <p className="mt-0.5 text-[10px] leading-snug text-[#f2dfc0]/90">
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
            <>
              <GildedDivider className="my-1" tone="crimson" />
              <div className="rounded-lg border border-amber-500/55 bg-[linear-gradient(180deg,rgba(92,34,14,0.52)_0%,rgba(18,12,9,0.94)_100%)] px-2.5 py-1.5 shadow-[inset_0_1px_0_rgba(254,240,138,0.28)]">
                <div className="flex items-center justify-between text-[11px] leading-tight font-black text-[#fde68a]">
                  <span className="inline-flex items-center gap-1.5">
                    <GildedIcon name="crown" className="h-3.5 w-3.5" glow />
                    <span className="gilded-title">{setMeta.name}</span>
                  </span>
                  <span className="gilded-num rounded border border-amber-400/45 bg-amber-950/80 px-1.5 py-[1px] font-mono text-[9.5px] text-amber-200">
                    {setCount}/{setMeta.maxPieces}
                  </span>
                </div>
                <div className="mt-0.5 inline-flex items-center gap-1 text-[10px] leading-tight font-bold text-orange-200/90">
                  <GildedIcon name="awakening" className="h-3 w-3" />
                  <span>觉醒大招：{setMeta.awakeningName}</span>
                </div>
                <div className="mt-1 space-y-0.5">
                  {setTierLines.map((tier) => (
                    <div
                      key={tier.pieces}
                      className={`flex items-start gap-1 text-[10px] leading-[1.3] ${
                        tier.unlocked ? 'font-semibold text-[#fbe4b5]' : 'text-[#87745d]'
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

          {/* Engraved Value & Action Footer */}
          <div className="flex items-center justify-between border-t border-[#8c6630]/35 pt-1 text-[10px] text-[#a69276]">
            <div className="flex items-center gap-2.5">
              <span className="gilded-num inline-flex items-center gap-1 font-mono font-bold text-[#f5d589]">
                <GildedIcon name="coin" className="h-3 w-3" />
                <span>{item.sellValue}</span>
              </span>
              <span className="gilded-num inline-flex items-center gap-1 font-mono font-bold text-purple-300">
                <GildedIcon name="dust" className="h-3 w-3" />
                <span>+{item.dustValue}</span>
              </span>
            </div>
            {hintText && (
              <span className="font-semibold text-[#e6be6c]">{hintText}</span>
            )}
          </div>
        </div>
      </div>
    );
  },
);

ItemTooltip.displayName = 'ItemTooltip';
