import React, { useMemo, useState } from 'react';
import {
  AWAKENING_MAX_ENERGY,
  CHAPTER_CONFIG,
  DARKGOLD_SET_META,
  DIFFICULTY_CONFIG,
  DRAGON_STAGE_NAMES,
  RARITY_CONFIG,
  SLOT_LABELS,
} from '../config/constants';
import type { ItemInstance, MinimapRoomSnapshot, UiSnapshot } from '../types';
import { formatCompactNumber, hexToCss } from '../utils/math';
import type { TownModalTab } from './TownModals';
import { ItemIconSvg, ROOM_TYPE_LABELS, itemToIconProps } from './itemVisuals';

export interface NearbyTownStation {
  tab: TownModalTab;
  label: string;
}

export interface HudOverlayProps {
  snapshot: UiSnapshot;
  isEquipmentOpen: boolean;
  nearbyTownStation?: NearbyTownStation | null;
  audioMuted?: boolean;
  onToggleAudioMute?: () => void;
  onOpenSettings?: () => void;
  onToggleEquipment: () => void;
  onOpenTownTab?: (tab: TownModalTab) => void;
  onEnterTown?: () => void;
  onAdvanceEndlessFloor?: () => void;
  onToggleAutoAttack: () => void;
  onToggleAutoSkillQ: () => void;
  onRestartDungeon: () => void;
  onTriggerDodge: () => void;
  onTriggerWeaponSkill: () => void;
  onTriggerAwakening: () => void;
  onQuickEquip: (uid: string) => void;
}

export interface UpgradeCandidate {
  item: ItemInstance;
  gain: number;
}

export function findBestUpgrade(snapshot: UiSnapshot): UpgradeCandidate | null {
  let best: UpgradeCandidate | null = null;
  for (let i = 0; i < snapshot.inventory.length; i++) {
    const item = snapshot.inventory[i];
    const equipped = snapshot.equipment[item.slot];
    const gain = item.powerScore - (equipped?.powerScore ?? 0);
    if (gain > 0 && (!best || gain > best.gain)) {
      best = { item, gain };
    }
  }
  return best;
}

function countUpgrades(snapshot: UiSnapshot): number {
  let count = 0;
  for (let i = 0; i < snapshot.inventory.length; i++) {
    const item = snapshot.inventory[i];
    const equipped = snapshot.equipment[item.slot];
    if (item.powerScore > (equipped?.powerScore ?? 0)) {
      count++;
    }
  }
  return count;
}

const MinimapWidget: React.FC<{
  rooms: readonly MinimapRoomSnapshot[];
  cleared: boolean;
  enemiesRemaining: number;
}> = React.memo(({ rooms, cleared, enemiesRemaining }) => {
  const { minX, maxX, minY, maxY } = useMemo(() => {
    let mnX = 0;
    let mxX = 0;
    let mnY = 0;
    let mxY = 0;
    for (let i = 0; i < rooms.length; i++) {
      const r = rooms[i];
      if (i === 0) {
        mnX = mxX = r.gridX;
        mnY = mxY = r.gridY;
      } else {
        if (r.gridX < mnX) mnX = r.gridX;
        if (r.gridX > mxX) mxX = r.gridX;
        if (r.gridY < mnY) mnY = r.gridY;
        if (r.gridY > mxY) mxY = r.gridY;
      }
    }
    return { minX: mnX, maxX: mxX, minY: mnY, maxY: mxY };
  }, [rooms]);

  const cols = Math.max(1, maxX - minX + 1);
  const rows = Math.max(1, maxY - minY + 1);
  const roomByKey = useMemo(() => {
    const map = new Map<string, MinimapRoomSnapshot>();
    for (const r of rooms) {
      map.set(`${r.gridX},${r.gridY}`, r);
    }
    return map;
  }, [rooms]);

  const cellSize = 26;
  const gap = 8;
  const width = cols * cellSize + (cols - 1) * gap;
  const height = rows * cellSize + (rows - 1) * gap;

  return (
    <div className="rounded-xl border border-amber-500/25 bg-[#0b0f1a]/88 p-2.5 shadow-xl backdrop-blur-md">
      <div className="mb-1.5 flex items-center justify-between gap-3 text-[10px]">
        <span className="font-bold tracking-wider text-amber-300/90">地下城小地图</span>
        <span className={cleared ? 'font-semibold text-emerald-400' : 'text-rose-300'}>
          {cleared ? '✦ 传送门已开' : `敌军 ${enemiesRemaining}`}
        </span>
      </div>

      <div className="relative mx-auto" style={{ width, height }}>
        <svg
          width={width}
          height={height}
          className="pointer-events-none absolute inset-0"
        >
          {rooms.map((r) => {
            const x1 = (r.gridX - minX) * (cellSize + gap) + cellSize / 2;
            const y1 = (r.gridY - minY) * (cellSize + gap) + cellSize / 2;
            const lines: React.ReactNode[] = [];
            const right = roomByKey.get(`${r.gridX + 1},${r.gridY}`);
            if (right) {
              const x2 = (right.gridX - minX) * (cellSize + gap) + cellSize / 2;
              lines.push(
                <line
                  key={`${r.id}-e`}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y1}
                  stroke={r.visited || right.visited ? '#64748b' : '#334155'}
                  strokeWidth="3"
                  strokeLinecap="round"
                />,
              );
            }
            const down = roomByKey.get(`${r.gridX},${r.gridY + 1}`);
            if (down) {
              const y2 = (down.gridY - minY) * (cellSize + gap) + cellSize / 2;
              lines.push(
                <line
                  key={`${r.id}-s`}
                  x1={x1}
                  y1={y1}
                  x2={x1}
                  y2={y2}
                  stroke={r.visited || down.visited ? '#64748b' : '#334155'}
                  strokeWidth="3"
                  strokeLinecap="round"
                />,
              );
            }
            return lines;
          })}
        </svg>

        {rooms.map((r) => {
          const left = (r.gridX - minX) * (cellSize + gap);
          const top = (r.gridY - minY) * (cellSize + gap);

          let bg = 'bg-slate-800/70 border-slate-600/50 text-slate-400';
          if (r.current) {
            bg =
              'bg-cyan-500/35 border-cyan-300 text-white shadow-[0_0_10px_rgba(34,211,238,0.7)]';
          } else if (r.type === 'boss') {
            bg = r.cleared
              ? 'bg-emerald-900/60 border-emerald-400/60 text-emerald-300'
              : 'bg-rose-950/85 border-rose-500/80 text-rose-300';
          } else if (r.type === 'treasure') {
            bg = r.cleared
              ? 'bg-amber-900/40 border-amber-500/40 text-amber-200/70'
              : 'bg-amber-500/25 border-amber-400/85 text-amber-300';
          } else if (r.type === 'elite') {
            bg = r.cleared
              ? 'bg-emerald-900/50 border-emerald-500/50 text-emerald-300'
              : 'bg-purple-900/70 border-purple-400/75 text-purple-200';
          } else if (r.cleared) {
            bg = 'bg-emerald-950/70 border-emerald-500/55 text-emerald-300';
          } else if (r.visited) {
            bg = 'bg-slate-700/80 border-slate-400/70 text-slate-200';
          }

          const glyph =
            r.type === 'boss'
              ? '♛'
              : r.type === 'treasure'
                ? '❖'
                : r.type === 'elite'
                  ? '★'
                  : r.cleared
                    ? '✓'
                    : r.current
                      ? '●'
                      : '·';

          return (
            <div
              key={r.id}
              title={ROOM_TYPE_LABELS[r.type]}
              style={{ left, top, width: cellSize, height: cellSize }}
              className={`absolute flex items-center justify-center rounded-md border text-[11px] font-bold transition-colors ${bg}`}
            >
              {glyph}
            </div>
          );
        })}
      </div>
    </div>
  );
});

MinimapWidget.displayName = 'MinimapWidget';

/**
 * Throttled 10Hz combat & Town Hub HUD overlay for 《龙窟光刃：跨界打宝录》.
 * Outer wrapper is strictly `pointer-events-none`; only interactive controls use `pointer-events-auto`.
 */
export const HudOverlay: React.FC<HudOverlayProps> = React.memo(
  ({
    snapshot,
    isEquipmentOpen,
    nearbyTownStation,
    audioMuted = false,
    onToggleAudioMute,
    onOpenSettings,
    onToggleEquipment,
    onOpenTownTab,
    onEnterTown,
    onAdvanceEndlessFloor,
    onToggleAutoAttack,
    onToggleAutoSkillQ,
    onRestartDungeon,
    onTriggerDodge,
    onTriggerWeaponSkill,
    onTriggerAwakening,
    onQuickEquip,
  }) => {
    const [dismissedUpgradeUid, setDismissedUpgradeUid] = useState<string | null>(null);

    const isTown = snapshot.mode === 'town';
    const isEndless = snapshot.mode === 'endless';
    const hpPct = Math.max(
      0,
      Math.min(100, (snapshot.playerHp / Math.max(1, snapshot.playerMaxHp)) * 100),
    );
    const shieldPct = Math.max(
      0,
      Math.min(100, (snapshot.playerShield / Math.max(1, snapshot.playerMaxHp)) * 100),
    );

    const chapterCfg = CHAPTER_CONFIG[snapshot.chapterId];
    const diffCfg = DIFFICULTY_CONFIG[snapshot.difficulty];

    const bestUpgrade = useMemo(() => findBestUpgrade(snapshot), [snapshot]);
    const upgradeCount = useMemo(() => countUpgrades(snapshot), [snapshot]);
    const showQuickEquip =
      !isEquipmentOpen &&
      bestUpgrade !== null &&
      bestUpgrade.item.uid !== dismissedUpgradeUid;

    const { skills, perf, boss, room, dragonPet } = snapshot;
    const dodgePct =
      skills.dodgeMaxCooldown > 0
        ? Math.min(100, (skills.dodgeCooldown / skills.dodgeMaxCooldown) * 100)
        : 0;
    const qPct =
      skills.weaponSkillMaxCooldown > 0
        ? Math.min(100, (skills.weaponSkillCooldown / skills.weaponSkillMaxCooldown) * 100)
        : 0;
    const awakeningPct = Math.max(
      0,
      Math.min(100, (skills.awakeningEnergy / AWAKENING_MAX_ENERGY) * 100),
    );
    const awakeningReady = awakeningPct >= 100 || skills.awakeningActive;
    const awakeningSetMeta = skills.awakeningSetId
      ? DARKGOLD_SET_META[skills.awakeningSetId]
      : null;
    const awakeningAccent = awakeningSetMeta ? hexToCss(awakeningSetMeta.themeColor) : '#f59e0b';

    const fpsColor =
      perf.fps >= 55
        ? 'text-emerald-400'
        : perf.fps >= 40
          ? 'text-amber-400'
          : 'text-rose-400';

    const qualityBadge =
      perf.vfxQuality === 'high'
        ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-300'
        : perf.vfxQuality === 'medium'
          ? 'border-amber-400/40 bg-amber-500/15 text-amber-300'
          : 'border-rose-400/40 bg-rose-500/15 text-rose-300';

    return (
      <div className="pointer-events-none absolute inset-0 z-20 select-none overflow-hidden">
        {/* ======================== TOP-LEFT HUD ======================== */}
        <div className="pointer-events-auto absolute top-3 left-3 flex w-[328px] flex-col gap-2">
          {/* Hero Vitals + Currency Card */}
          <div className="rounded-xl border border-amber-500/25 bg-[#0b0f1a]/88 p-2.5 shadow-xl backdrop-blur-md">
            {/* Location / Chapter Row */}
            <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px]">
              {isTown ? (
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate font-extrabold text-amber-200">
                    🏰 安全主城 · 龙窟整备广场
                  </span>
                  <span className="shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                    安全区
                  </span>
                </div>
              ) : isEndless ? (
                <>
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      data-testid="endless-floor-badge"
                      className="truncate font-extrabold text-violet-200"
                    >
                      🌌 无尽深渊 · 第 B{snapshot.endlessFloor} 层
                    </span>
                    <span className="shrink-0 rounded bg-violet-500/25 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-200">
                      最高 B{snapshot.highestEndlessFloor}F
                    </span>
                  </div>
                  {room && (
                    <span className="shrink-0 font-mono text-[10px] text-slate-300">
                      {room.cleared ? '✦ 已通关' : `敌军 ${room.enemiesRemaining}`}
                    </span>
                  )}
                </>
              ) : (
                <>
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate font-extrabold text-amber-200">
                      第{chapterCfg.index}章 · {chapterCfg.name}
                    </span>
                    <span
                      className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold"
                      style={{
                        color: diffCfg.colorHex,
                        backgroundColor: `${diffCfg.colorHex}20`,
                      }}
                    >
                      {diffCfg.label}
                    </span>
                  </div>
                  {room && (
                    <span className="shrink-0 font-mono text-[10px] text-slate-300">
                      房 {room.index + 1}/{room.totalRooms} · {ROOM_TYPE_LABELS[room.type]}
                    </span>
                  )}
                </>
              )}
            </div>

            {/* HP Bar with Shield Overlay */}
            <div className="relative h-6 w-full overflow-hidden rounded-lg border border-rose-500/40 bg-slate-950/90">
              <div
                className="h-full bg-gradient-to-r from-rose-700 via-red-500 to-orange-400 transition-[width] duration-150"
                style={{ width: `${hpPct}%` }}
              />
              {shieldPct > 0 && (
                <div
                  className="absolute inset-y-0 left-0 border-r-2 border-cyan-300 bg-cyan-400/35 transition-[width] duration-150"
                  style={{ width: `${shieldPct}%` }}
                />
              )}
              <div className="absolute inset-0 flex items-center justify-between px-2.5 text-[11px] font-bold drop-shadow">
                <span className="text-white">
                  HP {Math.ceil(snapshot.playerHp)} / {Math.ceil(snapshot.playerMaxHp)}
                </span>
                {snapshot.playerShield > 0 && (
                  <span className="text-cyan-200">
                    🛡 +{Math.round(snapshot.playerShield)}
                  </span>
                )}
              </div>
            </div>

            {/* DPS & Currencies Row */}
            <div className="mt-2 grid grid-cols-4 gap-1.5 text-center">
              <div
                title={`峰值 DPS: ${formatCompactNumber(snapshot.dpsMeter.peakDps)}`}
                className="rounded-lg border border-white/8 bg-slate-900/75 px-1.5 py-1"
              >
                <div className="text-[9.5px] text-slate-400">
                  {isTown ? '木桩 DPS' : '实时 DPS'}
                </div>
                <div className="font-mono text-xs font-black text-cyan-300">
                  {formatCompactNumber(snapshot.dpsMeter.currentDps)}
                </div>
              </div>
              <div className="rounded-lg border border-white/8 bg-slate-900/75 px-1.5 py-1">
                <div className="text-[9.5px] text-slate-400">金币</div>
                <div className="font-mono text-xs font-bold text-amber-300">
                  {formatCompactNumber(snapshot.gold)}
                </div>
              </div>
              <div className="rounded-lg border border-white/8 bg-slate-900/75 px-1.5 py-1">
                <div className="text-[9.5px] text-slate-400">粉尘</div>
                <div className="font-mono text-xs font-bold text-purple-300">
                  {formatCompactNumber(snapshot.dust)}
                </div>
              </div>
              <div className="rounded-lg border border-white/8 bg-slate-900/75 px-1.5 py-1">
                <div className="text-[9.5px] text-slate-400">暗金碎片</div>
                <div className="font-mono text-xs font-bold text-orange-300">
                  {formatCompactNumber(snapshot.darkGoldShards)}
                </div>
              </div>
            </div>

            {/* Town Peak DPS & Dragon Pet Compact Pill */}
            <div className="mt-1.5 flex items-center justify-between gap-2 text-[10.5px]">
              <button
                type="button"
                data-ui-interactive="true"
                onClick={() => onOpenTownTab?.('dragon')}
                className="flex cursor-pointer items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-950/40 px-2 py-0.5 font-bold text-emerald-200 transition hover:border-emerald-400"
              >
                <span>🐉</span>
                <span>
                  {dragonPet.stage}阶·{DRAGON_STAGE_NAMES[dragonPet.stage]}
                </span>
                <span className="font-mono text-emerald-400">Lv.{dragonPet.level}</span>
              </button>
              <span className="font-mono text-slate-400">
                峰值 {formatCompactNumber(snapshot.dpsMeter.peakDps)}
              </span>
            </div>
          </div>

          {/* Quick Toggles & Action Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-ui-interactive="true"
              onClick={onToggleAutoAttack}
              className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                snapshot.autoAttackEnabled
                  ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200 shadow-[0_0_10px_rgba(52,211,153,0.28)]'
                  : 'border-slate-600/60 bg-slate-900/85 text-slate-400 hover:text-slate-200'
              }`}
            >
              ⚔ 自动攻击(T): {snapshot.autoAttackEnabled ? '开' : '关'}
            </button>

            <button
              type="button"
              data-ui-interactive="true"
              onClick={onToggleAutoSkillQ}
              className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                snapshot.autoSkillQEnabled
                  ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-600/60 bg-slate-900/85 text-slate-400 hover:text-slate-200'
              }`}
            >
              ⚡ 自动战技: {snapshot.autoSkillQEnabled ? '开' : '关'}
            </button>

            <button
              type="button"
              data-ui-interactive="true"
              onClick={onToggleEquipment}
              className="relative cursor-pointer rounded-lg border border-amber-400/65 bg-amber-500/20 px-2.5 py-1 text-[11px] font-extrabold text-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.25)] transition hover:bg-amber-500/30"
            >
              🎒 背包换装(B)
              {upgradeCount > 0 && (
                <span className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-black text-slate-950">
                  +{upgradeCount}
                </span>
              )}
            </button>

            {!isTown && onEnterTown && (
              <button
                type="button"
                data-ui-interactive="true"
                data-testid="return-town-btn"
                title="安全返回主城，100% 保留本局全部装备、金币与暗金碎片"
                onClick={onEnterTown}
                className="cursor-pointer rounded-lg border border-sky-400/65 bg-sky-500/20 px-2.5 py-1 text-[11px] font-extrabold text-sky-200 transition hover:bg-sky-500/35"
              >
                🏰 安全回城
              </button>
            )}

            {!isTown && !isEndless && (
              <button
                type="button"
                data-ui-interactive="true"
                onClick={onRestartDungeon}
                className="cursor-pointer rounded-lg border border-slate-500/50 bg-slate-900/85 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-slate-300 hover:bg-slate-800"
              >
                ↻ 重新开刷
              </button>
            )}
          </div>
        </div>

        {/* ======================== TOP-CENTER: TOWN QUICK-NAV / BOSS BAR / BANNERS ======================== */}
        <div className="pointer-events-none absolute top-3 left-1/2 flex w-[560px] max-w-[54vw] -translate-x-1/2 flex-col items-center gap-2">
          {/* Sleek Safe Town Hub Quick-Nav Bar */}
          {isTown && onOpenTownTab && (
            <div
              data-testid="town-quick-nav"
              className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-amber-500/35 bg-[#0b0f1a]/90 px-2.5 py-1.5 shadow-[0_10px_30px_rgba(0,0,0,0.7)] backdrop-blur-md"
            >
              <button
                type="button"
                data-ui-interactive="true"
                data-testid="town-nav-portal"
                onClick={() => onOpenTownTab('portal')}
                className="cursor-pointer rounded-xl border border-emerald-400/80 bg-gradient-to-b from-emerald-400 to-teal-500 px-3 py-1.5 text-xs font-black text-slate-950 shadow-[0_0_14px_rgba(52,211,153,0.4)] transition hover:brightness-110"
              >
                ⚔️ 进入地下城
              </button>
              <button
                type="button"
                data-ui-interactive="true"
                data-testid="town-nav-blacksmith"
                onClick={() => onOpenTownTab('blacksmith')}
                className="cursor-pointer rounded-xl border border-amber-400/45 bg-amber-500/15 px-2.5 py-1.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/30"
              >
                🔨 无损强化
              </button>
              <button
                type="button"
                data-ui-interactive="true"
                data-testid="town-nav-blindbox"
                onClick={() => onOpenTownTab('blindbox')}
                className="cursor-pointer rounded-xl border border-fuchsia-400/50 bg-fuchsia-500/15 px-2.5 py-1.5 text-xs font-bold text-fuchsia-200 transition hover:bg-fuchsia-500/30"
              >
                🎁 神秘十连盲盒
              </button>
              <button
                type="button"
                data-ui-interactive="true"
                data-testid="town-nav-altar"
                onClick={() => onOpenTownTab('altar')}
                className="cursor-pointer rounded-xl border border-orange-400/50 bg-orange-500/15 px-2.5 py-1.5 text-xs font-bold text-orange-200 transition hover:bg-orange-500/30"
              >
                ✦ 暗金碎片祭坛
              </button>
              <button
                type="button"
                data-ui-interactive="true"
                data-testid="town-nav-dragon"
                onClick={() => onOpenTownTab('dragon')}
                className="cursor-pointer rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/30"
              >
                🐉 随行小龙
              </button>
            </div>
          )}

          {/* Boss HP Bar (in Dungeon Boss/Elite rooms) */}
          {boss && boss.tier !== 'dummy' && (
            <div className="w-[460px] max-w-full rounded-xl border-2 border-rose-500/65 bg-gradient-to-b from-rose-950/90 to-[#120912]/92 px-3.5 py-2 shadow-[0_0_28px_rgba(244,63,94,0.38)] backdrop-blur-md">
              <div className="mb-1 flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5 font-black tracking-wide text-amber-200">
                  <span className="text-rose-400">♛</span>
                  <span>{boss.name}</span>
                </div>
                <span className="rounded bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-bold text-rose-200">
                  {boss.tier === 'boss' ? `领主 · 阶段 ${boss.phase}` : '精英首领'}
                </span>
              </div>
              <div className="relative h-4 w-full overflow-hidden rounded-full border border-rose-400/50 bg-black/75">
                <div
                  className="h-full bg-gradient-to-r from-red-700 via-rose-500 to-amber-400 transition-[width] duration-100"
                  style={{
                    width: `${Math.max(0, Math.min(100, (boss.hp / Math.max(1, boss.maxHp)) * 100))}%`,
                  }}
                />
                <div className="absolute inset-0 flex items-center justify-center font-mono text-[10.5px] font-extrabold text-white drop-shadow">
                  {formatCompactNumber(Math.ceil(boss.hp))} / {formatCompactNumber(Math.ceil(boss.maxHp))} (
                  {Math.round((boss.hp / Math.max(1, boss.maxHp)) * 100)}%)
                </div>
              </div>
            </div>
          )}

          {/* Epic Loot Drop & Evolution Banners */}
          {snapshot.recentBanners.length > 0 && (
            <div className="flex w-full flex-col items-center gap-1.5">
              {snapshot.recentBanners.slice(-3).map((banner) => {
                const cfg = RARITY_CONFIG[banner.rarity];
                const isEpic = banner.rarity === 'darkgold' || banner.rarity === 'red';
                return (
                  <div
                    key={banner.id}
                    className={`flex items-center gap-2 rounded-full border px-4 py-1 text-xs font-extrabold tracking-wide shadow-lg backdrop-blur-md ${
                      banner.rarity === 'darkgold' ? 'darkgold-glow' : ''
                    } ${isEpic ? 'animate-pulse' : ''}`}
                    style={{
                      color: cfg.colorHex,
                      borderColor: `${cfg.colorHex}cc`,
                      background:
                        banner.rarity === 'darkgold'
                          ? 'linear-gradient(90deg, rgba(124,45,18,0.92), rgba(24,18,12,0.95), rgba(124,45,18,0.92))'
                          : `linear-gradient(90deg, rgba(10,14,24,0.92), ${cfg.colorHex}26, rgba(10,14,24,0.92))`,
                      boxShadow: `0 0 18px ${cfg.colorHex}55`,
                    }}
                  >
                    <span>{banner.rarity === 'darkgold' ? '★' : '✦'}</span>
                    <span className="truncate">{banner.text}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ======================== TOP-RIGHT: AUDIO/SETTINGS, MINIMAP & PERF TELEMETRY ======================== */}
        <div className="pointer-events-auto absolute top-3 right-3 flex flex-col items-end gap-2">
          {/* Compact Audio & Settings Controls */}
          <div className="flex items-center gap-1.5">
            {onToggleAudioMute && (
              <button
                type="button"
                data-ui-interactive="true"
                data-testid="audio-toggle-btn"
                title={audioMuted ? '点击开启音效' : '点击静音'}
                onClick={onToggleAudioMute}
                className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-bold shadow-md backdrop-blur-md transition ${
                  audioMuted
                    ? 'border-rose-500/50 bg-slate-950/90 text-rose-300 hover:border-rose-400'
                    : 'border-amber-500/35 bg-[#0b0f1a]/90 text-amber-200 hover:border-amber-400'
                }`}
              >
                {audioMuted ? '🔇 静音' : '🔊 音效'}
              </button>
            )}
            {onOpenSettings && (
              <button
                type="button"
                data-ui-interactive="true"
                data-testid="settings-btn"
                onClick={onOpenSettings}
                className="cursor-pointer rounded-lg border border-slate-600/60 bg-[#0b0f1a]/90 px-2.5 py-1 text-xs font-bold text-slate-200 shadow-md backdrop-blur-md transition hover:border-cyan-400 hover:text-cyan-200"
              >
                ⚙️ 存档/设置
              </button>
            )}
          </div>

          {!isTown && !isEndless && room && room.gridRooms.length > 0 && (
            <MinimapWidget
              rooms={room.gridRooms}
              cleared={room.cleared}
              enemiesRemaining={room.enemiesRemaining}
            />
          )}

          {/* Always-Readable Perf Telemetry Badge */}
          <div
            data-testid="perf-telemetry"
            className="rounded-xl border border-slate-600/45 bg-[#090d17]/90 px-3 py-1.5 font-mono text-[11px] shadow-xl backdrop-blur-md"
          >
            <div className="flex items-center gap-2.5">
              <span className={`font-black ${fpsColor}`}>{perf.fps} FPS</span>
              <span className="text-slate-300">{perf.frameTimeMs.toFixed(1)}ms</span>
              <span className="text-cyan-300">P:{perf.activeParticles}</span>
              <span className={`rounded border px-1.5 py-0.2 text-[10px] font-bold uppercase ${qualityBadge}`}>
                {perf.vfxQuality}
              </span>
            </div>
            <div className="mt-0.5 flex items-center justify-between gap-3 text-[10px] text-slate-400">
              <span>怪:{perf.activeEnemies}</span>
              <span>光柱:{perf.activeLootBeams}</span>
              <span>击杀:{snapshot.runStats.kills}</span>
            </div>
          </div>
        </div>

        {/* ======================== BOTTOM-CENTER: STATION PROMPT, ENDLESS NEXT, QUICK EQUIP & SKILL BAR ======================== */}
        <div className="pointer-events-none absolute bottom-3 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2">
          {/* Endless Abyss Next Floor Quick Advance */}
          {isEndless && room?.cleared && onAdvanceEndlessFloor && (
            <button
              type="button"
              data-ui-interactive="true"
              data-testid="next-endless-floor-btn"
              onClick={onAdvanceEndlessFloor}
              className="darkgold-glow pointer-events-auto flex cursor-pointer items-center gap-2 rounded-full border-2 border-amber-400 bg-gradient-to-r from-violet-600 via-fuchsia-600 to-amber-500 px-5 py-2 text-xs font-black text-white shadow-[0_0_24px_rgba(167,139,250,0.65)] transition hover:scale-105"
            >
              <span>⚡ 本层已清空！立即进入第 B{snapshot.endlessFloor + 1} 层</span>
              <span className="rounded bg-black/30 px-1.5 py-0.5 text-[10px]">
                或穿过北方传送门
              </span>
            </button>
          )}

          {/* In-World Town Station [F] Prompt */}
          {isTown && nearbyTownStation && onOpenTownTab && (
            <button
              type="button"
              data-ui-interactive="true"
              onClick={() => onOpenTownTab(nearbyTownStation.tab)}
              className="pointer-events-auto flex cursor-pointer items-center gap-2 rounded-full border border-cyan-300/80 bg-slate-950/92 px-4 py-1.5 text-xs font-black text-cyan-200 shadow-[0_0_20px_rgba(34,211,238,0.45)] transition hover:scale-105"
            >
              <span className="rounded bg-cyan-400 px-1.5 py-0.5 font-mono text-[11px] text-slate-950">
                F
              </span>
              <span>点击或按 F 打开「{nearbyTownStation.label}」</span>
            </button>
          )}

          {/* Quick-Equip Upgrade Popup */}
          {showQuickEquip && bestUpgrade && (
            <div
              data-ui-interactive="true"
              className={`pointer-events-auto flex items-center gap-2.5 rounded-xl border bg-[#0d1220]/94 px-3 py-2 shadow-2xl backdrop-blur-md ${
                bestUpgrade.item.rarity === 'darkgold' ? 'darkgold-glow' : ''
              }`}
              style={{
                borderColor: `${RARITY_CONFIG[bestUpgrade.item.rarity].colorHex}bb`,
                boxShadow: `0 8px 28px rgba(0,0,0,0.65), 0 0 16px ${RARITY_CONFIG[bestUpgrade.item.rarity].colorHex}44`,
              }}
            >
              <div
                className="flex h-10 w-10 items-center justify-center rounded-lg border bg-slate-950/85"
                style={{
                  borderColor: `${RARITY_CONFIG[bestUpgrade.item.rarity].colorHex}99`,
                }}
              >
                <ItemIconSvg {...itemToIconProps(bestUpgrade.item)} className="h-7 w-7" />
              </div>

              <div className="min-w-[130px] max-w-[200px]">
                <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-400">
                  <span>▲ 发现更强装备 (+{formatCompactNumber(bestUpgrade.gain)}战力)</span>
                </div>
                <div
                  className="truncate text-xs font-extrabold"
                  style={{ color: RARITY_CONFIG[bestUpgrade.item.rarity].colorHex }}
                >
                  {bestUpgrade.item.name}
                </div>
                <div className="text-[10px] text-slate-400">
                  {SLOT_LABELS[bestUpgrade.item.slot]} · Lv.{bestUpgrade.item.itemLevel}
                </div>
              </div>

              <button
                type="button"
                data-ui-interactive="true"
                onClick={() => onQuickEquip(bestUpgrade.item.uid)}
                className="cursor-pointer rounded-lg border border-emerald-400/70 bg-gradient-to-b from-emerald-500 to-emerald-600 px-3 py-1.5 text-xs font-black text-slate-950 shadow-[0_0_14px_rgba(52,211,153,0.45)] transition hover:brightness-110"
              >
                立即穿戴 (E)
              </button>

              <button
                type="button"
                data-ui-interactive="true"
                onClick={() => setDismissedUpgradeUid(bestUpgrade.item.uid)}
                aria-label="忽略提示"
                className="cursor-pointer rounded p-1 text-xs text-slate-400 hover:bg-white/10 hover:text-white"
              >
                ✕
              </button>
            </div>
          )}

          {/* 3-Button Arcade Skill Bar */}
          <div className="pointer-events-auto flex items-end gap-2.5 rounded-2xl border border-amber-500/30 bg-[#0b0f1a]/90 px-3.5 py-2 shadow-[0_10px_35px_rgba(0,0,0,0.75)] backdrop-blur-md">
            {/* Skill 1: Dodge (Shift / Right-Click) */}
            <button
              type="button"
              data-ui-interactive="true"
              onClick={onTriggerDodge}
              className="group relative flex h-14 w-24 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border border-sky-400/50 bg-slate-900/90 transition hover:border-sky-300"
            >
              <span
                className={`relative z-10 text-[10px] font-bold text-sky-300 transition-opacity ${
                  skills.dodgeCooldown > 0.05 ? 'opacity-0' : 'opacity-100'
                }`}
              >
                Shift / 右键
              </span>
              <span
                className={`relative z-10 text-xs font-extrabold text-white transition-opacity ${
                  skills.dodgeCooldown > 0.05 ? 'opacity-0' : 'opacity-100'
                }`}
              >
                疾风闪避
              </span>
              {skills.dodgeCooldown > 0.05 && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/92">
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 bg-sky-400/20"
                    style={{ height: `${dodgePct}%` }}
                  />
                  <span className="relative z-10 text-[9.5px] font-semibold text-sky-400/85">
                    疾风闪避
                  </span>
                  <span className="relative z-10 font-mono text-sm leading-tight font-black text-sky-100">
                    {skills.dodgeCooldown.toFixed(1)}s
                  </span>
                </div>
              )}
            </button>

            {/* Skill 2: Weapon Skill (Q) */}
            <button
              type="button"
              data-ui-interactive="true"
              onClick={onTriggerWeaponSkill}
              className="group relative flex h-14 w-28 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border border-cyan-400/55 bg-slate-900/90 px-1.5 transition hover:border-cyan-300"
            >
              <div
                className={`relative z-10 flex items-center gap-1 text-[10px] font-bold text-cyan-300 transition-opacity ${
                  skills.weaponSkillCooldown > 0.05 ? 'opacity-0' : 'opacity-100'
                }`}
              >
                <span>Q 武器战技</span>
                {snapshot.autoSkillQEnabled && (
                  <span className="rounded bg-cyan-500/25 px-1 text-[9px] text-cyan-200">
                    AUTO
                  </span>
                )}
              </div>
              <span
                className={`relative z-10 max-w-full truncate text-xs font-extrabold text-white transition-opacity ${
                  skills.weaponSkillCooldown > 0.05 ? 'opacity-0' : 'opacity-100'
                }`}
              >
                {skills.weaponSkillName}
              </span>
              {skills.weaponSkillCooldown > 0.05 && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/92 px-1">
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 bg-cyan-400/20"
                    style={{ height: `${qPct}%` }}
                  />
                  <span className="relative z-10 max-w-full truncate text-[9.5px] font-semibold text-cyan-400/85">
                    {skills.weaponSkillName}
                  </span>
                  <span className="relative z-10 font-mono text-sm leading-tight font-black text-cyan-100">
                    {skills.weaponSkillCooldown.toFixed(1)}s
                  </span>
                </div>
              )}
            </button>

            {/* Skill 3: Dark Gold Awakening Burst (Space / R) */}
            <button
              type="button"
              data-ui-interactive="true"
              data-testid="awakening-skill-btn"
              onClick={onTriggerAwakening}
              className={`relative flex h-16 w-48 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 px-2.5 transition ${
                skills.awakeningActive
                  ? 'darkgold-glow bg-amber-950/85'
                  : awakeningReady
                    ? 'animate-pulse bg-gradient-to-b from-amber-500/35 to-orange-900/75'
                    : 'bg-slate-900/90 hover:border-amber-400/70'
              }`}
              style={{
                borderColor: awakeningReady ? awakeningAccent : `${awakeningAccent}66`,
                boxShadow: awakeningReady ? `0 0 24px ${awakeningAccent}88` : undefined,
              }}
            >
              {/* Glowing Energy Fill Bar */}
              <div
                className="absolute inset-y-0 left-0 transition-[width] duration-150"
                style={{
                  width: `${skills.awakeningActive ? 100 : awakeningPct}%`,
                  background: `linear-gradient(90deg, ${awakeningAccent}66, ${awakeningAccent}aa, #fde68a99)`,
                }}
              />
              <span className="relative z-10 text-[10px] font-bold text-amber-200">
                Space / R · {awakeningSetMeta ? `${awakeningSetMeta.name}` : '觉醒爆发'}
              </span>
              <span className="relative z-10 max-w-full truncate text-xs font-black text-white drop-shadow">
                {skills.awakeningName}
              </span>
              <span className="relative z-10 font-mono text-[10px] font-extrabold text-amber-100">
                {skills.awakeningActive
                  ? `★ 爆发中 ${skills.awakeningRemaining.toFixed(1)}s`
                  : awakeningReady
                    ? '★ 能量已满！按 Space 觉醒'
                    : `充能 ${Math.floor(awakeningPct)}%`}
              </span>
            </button>
          </div>

          {/* Subtle Control Hint Strip */}
          <div className="rounded-full bg-slate-950/65 px-3 py-0.5 text-[10px] text-slate-400 backdrop-blur-sm">
            {isTown
              ? 'WASD 走近主城设施按 F 交互 · 广场木桩可随时测伤蓄满觉醒 · B 换装'
              : 'WASD 移动 · 左键/J 手动攻击(+10%攻速) · 右键/Shift 闪避 · Q 战技 · Space 觉醒 · B 换装'}
          </div>
        </div>
      </div>
    );
  },
);

HudOverlay.displayName = 'HudOverlay';
