import React, { useId } from 'react';
import { DRAGON_STAGE_NAMES } from '../../config/constants';
import type { DragonStage, RarityTier, UiSnapshot } from '../../types';
import { GildedButton, GildedIcon, GildedPanel } from '../gildedChrome';

export interface MirDivineBeastPanelProps {
  snapshot: UiSnapshot;
  onFeedDragonJunk: (maxRarity: RarityTier) => void;
}

const DIVINE_BEAST_DETAILS: Readonly<
  Record<DragonStage, { color: string; desc: string; breath: string }>
> = {
  1: {
    color: '#4ade80',
    desc: '道门通灵小神兽，自动拾取周围元宝与装备，喷吐灵火协助补刀。',
    breath: '通灵冥火弹 (自动)',
  },
  2: {
    color: '#00e5ff',
    desc: '披挂重铠的烈焰白虎！全地图瞬吸战利品，每 6 秒横扫扇形白虎烈焰。',
    breath: '白虎裂地炎息 (6s)',
  },
  3: {
    color: '#c084fc',
    desc: '脚踏紫霞狂雷的祥瑞麒麟！穿透雷炎吐息 + 常驻 +15% 全图光柱爆率光环。',
    breath: '紫霞麒麟雷息 + 爆率光环',
  },
  4: {
    color: '#ffd700',
    desc: '终极十彩黄金耀阳圣龙！五珠护体全屏增伤 + 斩杀教主额外必爆「圣龙天关宝箱」！',
    breath: '十彩耀阳龙息 + 教主必爆宝箱',
  },
};

/**
 * Pure-SVG Zero-Filter Mir Divine Beast Crest (1阶灵骨神兽 -> 2阶烈焰白虎 -> 3阶紫霞麒麟 -> 4阶黄金耀阳圣龙).
 */
const DivineBeastEmblem: React.FC<{ stage: DragonStage; className?: string }> = React.memo(
  ({ stage, className = 'h-20 w-20' }) => {
    const uid = useId().replace(/:/g, '');
    const haloId = `beast-halo-${stage}-${uid}`;
    const info = DIVINE_BEAST_DETAILS[stage];
    const starCoords = [
      { cx: 14, cy: 13 },
      { cx: 23, cy: 7 },
      { cx: 32, cy: 5 },
      { cx: 41, cy: 7 },
      { cx: 50, cy: 13 },
    ];

    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <defs>
          <radialGradient id={haloId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={info.color} stopOpacity="0.42" />
            <stop offset="65%" stopColor={info.color} stopOpacity="0.12" />
            <stop offset="100%" stopColor={info.color} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="34" r="30" fill={`url(#${haloId})`} />

        {stage >= 3 && (
          <circle
            cx="32"
            cy="34"
            r="26"
            fill="none"
            stroke={stage === 4 ? '#ffe066' : info.color}
            strokeWidth={stage === 4 ? '2' : '1.4'}
            strokeDasharray={stage === 4 ? '5 3' : 'none'}
            opacity="0.78"
          />
        )}

        {/* Stage 4: 5 Orbiting Golden Star Pearls */}
        {stage === 4 &&
          starCoords.map((pt, i) => (
            <circle
              key={i}
              cx={pt.cx}
              cy={pt.cy}
              r="2.3"
              fill="#fff7cc"
              stroke="#d97706"
              strokeWidth="0.8"
            />
          ))}

        {/* Divine Wings / Coiling Mane */}
        <path
          d={
            stage === 1
              ? 'M20 37 C12 31 10 36 15 43 Z M44 37 C52 31 54 36 49 43 Z'
              : 'M22 35 C8 16 3 22 9 34 C5 39 11 45 21 41 Z M42 35 C56 16 61 22 55 34 C59 39 53 45 43 41 Z'
          }
          fill={info.color}
          stroke={stage === 4 ? '#fff7cc' : '#1c120b'}
          strokeWidth="1.2"
          opacity="0.92"
        />

        {/* Sculpted Beast Torso */}
        <ellipse
          cx="32"
          cy="41"
          rx="11"
          ry="12"
          fill={info.color}
          stroke="#1b110a"
          strokeWidth="1.9"
        />
        {stage >= 2 && (
          <ellipse cx="32" cy="43" rx="6.2" ry="7.2" fill="#fff3c4" opacity="0.6" />
        )}

        {/* Horns & Imperial Crest */}
        <circle cx="32" cy="27" r="10.5" fill={info.color} stroke="#1b110a" strokeWidth="1.9" />
        <path
          d="M24 20 L16.5 10 L28 17 Z M40 20 L47.5 10 L36 17 Z"
          fill={stage === 4 ? '#fff7cc' : '#f7e7c8'}
          stroke="#5c3610"
          strokeWidth="0.9"
        />
        {stage === 4 && (
          <polygon
            points="32,9.5 36,16 32,20 28,16"
            fill="#ff2e63"
            stroke="#fffbeb"
            strokeWidth="0.9"
          />
        )}

        {/* Glowing Eyes */}
        <circle cx="28" cy="27" r="2.2" fill="#180d07" />
        <circle cx="36" cy="27" r="2.2" fill="#180d07" />
        <circle cx="28.7" cy="26.2" r="0.9" fill="#ffffff" />
        <circle cx="36.7" cy="26.2" r="0.9" fill="#ffffff" />
      </svg>
    );
  },
);
DivineBeastEmblem.displayName = 'DivineBeastEmblem';

/**
 * Mengzhong Town NPC 5: 圣龙神兽驯养使（吞噬装备进化 4 阶黄金耀阳圣龙）
 */
export const MirDivineBeastPanel: React.FC<MirDivineBeastPanelProps> = React.memo(
  ({ snapshot, onFeedDragonJunk }) => {
    const { dragonPet } = snapshot;
    const dragonXpPct =
      dragonPet.xpToNext > 0
        ? Math.min(100, (dragonPet.xp / dragonPet.xpToNext) * 100)
        : 100;

    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[368px_1fr]">
        {/* Left: Divine Beast Altar Pedestal */}
        <GildedPanel
          variant={dragonPet.stage >= 4 ? 'prismatic' : 'iron'}
          ornateCorners
          className="flex flex-col items-center justify-between gap-3 p-5 text-center"
        >
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ffe28a]/70 bg-[#2e1d10]/90 px-3 py-0.5 text-xs font-black text-[#ffe680]">
              <GildedIcon name="dragon" className="h-3.5 w-3.5" glow />
              <span className="gilded-num">
                {dragonPet.stage} 阶神兽 · Lv.{dragonPet.level}
              </span>
            </span>
            <h3
              data-testid="dragon-stage-title"
              className="gilded-title text-xl font-black text-[#fff6df]"
            >
              {DRAGON_STAGE_NAMES[dragonPet.stage]}
            </h3>
          </div>

          {/* Pedestal Ring */}
          <div className="relative flex h-36 w-36 items-center justify-center">
            <svg
              viewBox="0 0 144 144"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              <circle
                cx="72"
                cy="72"
                r="66"
                fill="rgba(16,11,13,0.72)"
                stroke="#dca94c"
                strokeOpacity="0.6"
                strokeWidth="1.5"
              />
              <circle
                cx="72"
                cy="72"
                r="58"
                fill="none"
                stroke="#00f0ff"
                strokeOpacity="0.38"
                strokeWidth="1"
                strokeDasharray="6 4"
              />
            </svg>
            <DivineBeastEmblem stage={dragonPet.stage} className="relative z-10 h-32 w-32" />
          </div>

          {/* Pure GPU scaleX Evolution XP Bar (zero animated width!) */}
          <div className="w-full space-y-1">
            <div className="flex justify-between text-xs">
              <span className="font-bold text-[#d8c4a3]">神兽进化灵气</span>
              <span className="gilded-num font-mono font-black text-[#10f59a]">
                {dragonPet.stage >= 4
                  ? '已化圣 · 四阶满阶黄金耀阳圣龙'
                  : `${dragonPet.xp} / ${dragonPet.xpToNext} 灵气`}
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full border border-[#8c6630]/65 bg-[#0c090a] p-[1px]">
              <div
                className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#10f59a] via-[#ffe066] to-[#ff2e93] transition-transform duration-200 will-change-transform"
                style={{
                  transform: `scaleX(${(dragonPet.stage >= 4 ? 100 : dragonXpPct) / 100})`,
                }}
              />
            </div>
          </div>

          {/* 4 Divine Beast Passives */}
          <div className="grid w-full grid-cols-2 gap-2 text-xs">
            <GildedPanel variant="inset" className="p-2">
              <div className="text-[10px] text-[#b5a082]">自动吸元宝范围</div>
              <div className="gilded-num mt-0.5 font-mono font-black text-[#00f0ff]">
                {dragonPet.stage >= 2 ? '全屏秒吸' : `${dragonPet.autoLootRadius}px`}
              </div>
            </GildedPanel>
            <GildedPanel variant="inset" className="p-2">
              <div className="text-[10px] text-[#b5a082]">光柱爆率光环</div>
              <div className="gilded-num mt-0.5 font-mono font-black text-[#ffe680]">
                +{Math.round(dragonPet.magicFindBonus * 100)}%
              </div>
            </GildedPanel>
            <GildedPanel variant="inset" className="p-2">
              <div className="text-[10px] text-[#b5a082]">圣龙切割增伤</div>
              <div className="gilded-num mt-0.5 font-mono font-black text-rose-300">
                +{Math.round(dragonPet.damageAuraBonus * 100)}%
              </div>
            </GildedPanel>
            <GildedPanel variant="inset" className="p-2">
              <div className="text-[10px] text-[#b5a082]">神兽吐息绝技</div>
              <div className="mt-0.5 truncate font-black text-amber-300">
                {DIVINE_BEAST_DETAILS[dragonPet.stage].breath}
              </div>
            </GildedPanel>
          </div>
        </GildedPanel>

        {/* Right: 4-Stage Divine Beast Evolution Roadmap & Gear Devouring Altar */}
        <div className="flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <GildedIcon name="crown" className="h-4 w-4" glow />
              <h4 className="gilded-title text-sm font-black text-[#ffe699]">
                玛法四阶圣兽化龙图谱
              </h4>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {([1, 2, 3, 4] as const).map((st) => {
                const unlocked = dragonPet.stage >= st;
                const current = dragonPet.stage === st;
                const detail = DIVINE_BEAST_DETAILS[st];
                return (
                  <div
                    key={st}
                    className={`relative flex items-center gap-3 rounded-xl border p-3 ${
                      current
                        ? 'ciying-prismatic-socket'
                        : unlocked
                          ? 'border-emerald-500/45 bg-[linear-gradient(140deg,rgba(12,68,48,0.34)_0%,rgba(17,13,13,0.95)_100%)]'
                          : 'gilded-inset border-[#5a4225]/45 opacity-70'
                    }`}
                  >
                    <DivineBeastEmblem stage={st} className="h-12 w-12 shrink-0" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="gilded-title text-xs font-black"
                          style={{ color: detail.color }}
                        >
                          {DRAGON_STAGE_NAMES[st]}
                        </span>
                        {current && (
                          <span className="rounded border border-amber-400/60 bg-amber-950/90 px-1.5 text-[9.5px] font-black text-[#ffe680]">
                            出战中
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-[#dfd0b6]">
                        {detail.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* One-Click Gear Devouring Sanctuary */}
          <GildedPanel variant="iron" ornateCorners className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="gilded-bevel-gold flex h-9 w-9 items-center justify-center rounded-lg bg-[#1c140e]">
                  <GildedIcon name="treasure" className="h-5 w-5" glow />
                </div>
                <div>
                  <h4 className="gilded-title text-sm font-black text-[#10f59a]">
                    吞噬闲置打宝装备 · 极速进化黄金耀阳圣龙
                  </h4>
                  <p className="text-[11px] text-[#b8a384]">
                    圣龙吞噬仓库内低阶装备转化为进化灵气，同时{' '}
                    <span className="font-black text-[#ffe699]">
                      100% 全额返还回收元宝与黑铁精粹
                    </span>
                    ！
                  </p>
                </div>
              </div>
              <span className="gilded-inset gilded-num rounded-md px-2.5 py-1 font-mono text-xs font-black text-[#ffe699]">
                仓库当前 {snapshot.inventory.length} 件
              </span>
            </div>

            <div className="mt-3.5 flex flex-wrap gap-2">
              <GildedButton
                variant="emerald"
                size="sm"
                data-testid="feed-dragon-green"
                onClick={() => onFeedDragonJunk('green')}
                className="px-4 py-2"
              >
                <GildedIcon name="dragon" className="h-4 w-4" />
                <span>一键吞噬皓月/绿毒装</span>
              </GildedButton>
              <GildedButton
                variant="iron"
                size="sm"
                data-testid="feed-dragon-blue"
                onClick={() => onFeedDragonJunk('blue')}
                className="border-cyan-400/65 px-4 py-2 text-cyan-200 hover:border-cyan-300"
              >
                <GildedIcon name="dragon" className="h-4 w-4" />
                <span>一键吞噬寒冰及以下</span>
              </GildedButton>
              <GildedButton
                variant="prismatic"
                size="sm"
                data-testid="feed-dragon-purple"
                onClick={() => onFeedDragonJunk('purple')}
                className="px-4 py-2"
              >
                <GildedIcon name="dragon" className="h-4 w-4" />
                <span>一键吞噬紫霞及以下</span>
              </GildedButton>
            </div>
          </GildedPanel>
        </div>
      </div>
    );
  },
);

MirDivineBeastPanel.displayName = 'MirDivineBeastPanel';
