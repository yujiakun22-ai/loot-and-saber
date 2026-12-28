import React, { useEffect, useState } from 'react';
import {
  CHAPTER_CONFIG,
  CHAPTER_ORDER,
  DARKGOLD_SET_META,
  DIFFICULTY_CONFIG,
} from '../../config/constants';
import type {
  DifficultyId,
  DungeonChapterId,
  UiSnapshot,
} from '../../types';
import { hexToCss } from '../../utils/math';
import {
  GildedButton,
  GildedDivider,
  GildedIcon,
  GildedPanel,
} from '../gildedChrome';

export interface MirPortalPanelProps {
  snapshot: UiSnapshot;
  onEnterDungeon: (chapterId: DungeonChapterId, difficulty: DifficultyId) => void;
  onEnterEndless?: (startFloor?: number) => void;
}

const DIFFICULTY_ORDER: readonly DifficultyId[] = ['normal', 'hard', 'nightmare', 'abyss'];

const SF05_HOLY_GROUND_TAGS: Readonly<Record<DungeonChapterId, string>> = {
  ch1_goblin_mine: '[初级打宝]',
  ch2_undead_crypt: '[中级爆装]',
  ch3_thunder_volcano: '[高级紫霞]',
  ch4_astral_ruins: '[超级耀阳]',
  ch5_dragon_sanctum: '[终极激情·0.2s十彩]',
};

const LockSigil: React.FC<{ className?: string }> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={`inline-block shrink-0 ${className}`}
    aria-hidden="true"
  >
    <path
      d="M7.5 10.5V7.8C7.5 5.2 9.5 3.4 12 3.4C14.5 3.4 16.5 5.2 16.5 7.8V10.5"
      stroke="#b6915a"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
    <rect
      x="5.2"
      y="10.2"
      width="13.6"
      height="10.4"
      rx="2"
      fill="#2b1e15"
      stroke="#b6915a"
      strokeWidth="1.6"
    />
    <circle cx="12" cy="14.8" r="1.4" fill="#e6be6c" />
  </svg>
);

/**
 * Mengzhong Town NPC 1: 激情打宝传送阵（盟重老兵）
 * 5 Ciying Holy Grounds `[初级]..[终极激情]` + `疯狂打宝·通天幻境 [百倍爆率]`.
 */
export const MirPortalPanel: React.FC<MirPortalPanelProps> = React.memo(
  ({ snapshot, onEnterDungeon, onEnterEndless }) => {
    const [selectedChapter, setSelectedChapter] = useState<DungeonChapterId>(
      snapshot.chapterId,
    );
    const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyId>(
      snapshot.difficulty,
    );

    useEffect(() => {
      if (!snapshot.unlockedChapters.includes(selectedChapter)) {
        setSelectedChapter(snapshot.unlockedChapters[0] ?? 'ch1_goblin_mine');
      }
    }, [snapshot.unlockedChapters, selectedChapter]);

    const endlessUnlocked =
      (snapshot.chapterSigils.ch5_dragon_sanctum ?? 0) > 0 ||
      snapshot.highestEndlessFloor > 0;
    const chapterCfg = CHAPTER_CONFIG[selectedChapter];

    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.38fr_1fr]">
        {/* Left: 5 Ciying Holy Grounds Selector */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <GildedIcon name="portal" className="h-4.5 w-4.5" glow />
              <h3 className="gilded-title text-sm font-black text-[#ffe699]">
                盟重老兵 · 五大十彩刺影打宝圣地
              </h3>
            </div>
            <span className="text-[11px] font-bold text-[#10f59a]">
              全图免费进入 · 满屏光柱 · 回城100%保装
            </span>
          </div>

          <div className="space-y-2">
            {CHAPTER_ORDER.map((chId) => {
              const ch = CHAPTER_CONFIG[chId];
              const unlocked = snapshot.unlockedChapters.includes(chId);
              const sigilCount = snapshot.chapterSigils[chId] ?? 0;
              const selected = selectedChapter === chId && unlocked;
              const isKaitian = chId === 'ch5_dragon_sanctum';
              const glowHex = hexToCss(ch.ambientGlowColor);

              return (
                <button
                  key={chId}
                  type="button"
                  data-ui-interactive="true"
                  data-chapter-id={chId}
                  data-chapter-locked={!unlocked ? 'true' : 'false'}
                  disabled={!unlocked}
                  onClick={() => {
                    if (unlocked) setSelectedChapter(chId);
                  }}
                  className={`relative flex w-full items-center justify-between gap-3 overflow-hidden rounded-xl border p-3 text-left transition-all duration-150 ${
                    !unlocked
                      ? 'gilded-inset cursor-not-allowed border-[#4a3620]/40 opacity-60'
                      : selected
                        ? isKaitian
                          ? 'ciying-prismatic-socket cursor-pointer'
                          : 'cursor-pointer border-[#ffe082] bg-[linear-gradient(105deg,rgba(132,48,22,0.46)_0%,rgba(24,17,15,0.96)_58%,rgba(182,126,42,0.22)_100%)] shadow-[0_0_20px_rgba(220,169,76,0.28)]'
                        : 'cursor-pointer border-[#78572a]/55 bg-[linear-gradient(180deg,rgba(30,22,19,0.92)_0%,rgba(16,12,11,0.96)_100%)] hover:border-[#dca94c]/85'
                  }`}
                >
                  <span
                    className="pointer-events-none absolute inset-y-2 left-0 w-1 rounded-r-full"
                    style={{ backgroundColor: unlocked ? glowHex : '#4b3b2c' }}
                    aria-hidden="true"
                  />

                  <div className="min-w-0 pl-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="rounded border px-1.5 py-0.5 text-[10px] font-black"
                        style={{
                          color: isKaitian ? '#00f0ff' : glowHex,
                          borderColor: `${glowHex}77`,
                          backgroundColor: `${glowHex}20`,
                        }}
                      >
                        {SF05_HOLY_GROUND_TAGS[chId]}
                      </span>
                      <span className="gilded-title font-black text-[#fff3dc]">
                        {ch.name}
                      </span>
                      <span className="gilded-num text-[10.5px] font-bold text-[#bda889]">
                        爆装 Lv.{ch.baseItemLevel}+
                      </span>
                      {sigilCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-400/50 bg-emerald-950/80 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                          <GildedIcon name="check" className="h-2.5 w-2.5" />
                          <span>已斩教主 ({sigilCount}令)</span>
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#c7b292]">
                      <span className="inline-flex items-center gap-1 font-bold text-rose-200">
                        <GildedIcon name="crown" className="h-3 w-3" />
                        <span>镇殿教主：{ch.bossName}</span>
                      </span>
                      <span className="text-[#6e5535]">·</span>
                      <span className="font-bold text-[#ffe082]">
                        专属神装：
                        {ch.targetSets
                          .map(
                            (s) =>
                              `${DARKGOLD_SET_META[s].name}(${DARKGOLD_SET_META[s].maxPieces}件)`,
                          )
                          .join(' / ')}
                      </span>
                    </div>
                  </div>

                  {!unlocked ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#6a4e2a]/55 bg-[#16100c] px-2.5 py-1 text-[10.5px] font-bold text-[#9c876c]">
                      <LockSigil className="h-3 w-3" />
                      <span>斩杀第{ch.index - 1}殿教主解锁</span>
                    </span>
                  ) : selected ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#fff2bf] bg-[linear-gradient(180deg,#ecc362_0%,#8f5d17_100%)] px-2.5 py-0.5 text-[10.5px] font-black text-[#1d1004] shadow">
                      <GildedIcon name="star" className="h-3 w-3" />
                      <span>当前锁定</span>
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: 4 Hyper-Mir Drop-Rate Seals & Endless Fantasy Tower */}
        <GildedPanel variant="iron" ornateCorners className="flex flex-col justify-between gap-3 p-4">
          <div className="space-y-3">
            <div>
              <div className="flex items-center gap-1.5">
                <GildedIcon name="shield" className="h-4 w-4" />
                <h3 className="gilded-title text-sm font-black text-[#ffe699]">
                  选择爆率阶梯模式
                </h3>
              </div>
              <p className="mt-0.5 text-[11px] text-[#b8a384]">
                难度越高，耀阳至尊与开天十彩通天光柱爆率成倍飙升，深渊必爆十彩神石！
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {DIFFICULTY_ORDER.map((diffId) => {
                const d = DIFFICULTY_CONFIG[diffId];
                const active = selectedDifficulty === diffId;
                return (
                  <button
                    key={diffId}
                    type="button"
                    data-ui-interactive="true"
                    data-difficulty-id={diffId}
                    onClick={() => setSelectedDifficulty(diffId)}
                    className={`relative cursor-pointer rounded-xl border p-2.5 text-left transition-all duration-150 ${
                      active
                        ? 'bg-[linear-gradient(160deg,rgba(48,30,24,0.98)_0%,rgba(18,12,12,0.98)_100%)]'
                        : 'gilded-inset border-[#6b4f27]/45 hover:border-[#c89643]/80'
                    }`}
                    style={{
                      borderColor: active ? d.colorHex : undefined,
                      boxShadow: active
                        ? `0 0 16px ${d.colorHex}3a, inset 0 1px 0 rgba(254,240,138,0.3)`
                        : undefined,
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="gilded-title text-sm font-black"
                        style={{ color: d.colorHex }}
                      >
                        {d.label}
                      </span>
                      <span className="gilded-num font-mono text-xs font-black text-[#ffe699]">
                        {d.dropRateMultiplier.toFixed(1)}倍爆率
                      </span>
                    </div>
                    <div className="mt-1 text-[10.5px] text-[#b8a384]">
                      妖魔血量 ×{d.enemyHpMultiplier}
                      {d.guaranteedDarkGoldShards && (
                        <span className="ml-1 font-black text-[#00f0ff]">· 必爆神石</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <GildedPanel variant="inset" className="p-3 text-xs">
              <div className="font-black text-[#fff1d6]">
                传送目的地：{chapterCfg.name}（{DIFFICULTY_CONFIG[selectedDifficulty].label}）
              </div>
              <div className="mt-1 text-[11px] leading-relaxed text-[#b8a384]">
                进图开启自动烈火半月挂机与圣龙全屏吸元宝，教主必掉对应刺影/耀阳/开天毕业套装部件！
              </div>
            </GildedPanel>
          </div>

          <GildedButton
            variant="gold"
            size="md"
            data-testid="launch-dungeon-btn"
            onClick={() => onEnterDungeon(selectedChapter, selectedDifficulty)}
            className="w-full py-3 tracking-wider"
          >
            <GildedIcon name="sword" className="h-4 w-4" />
            <span className="gilded-title">盟重老兵传送 · 立即进图砍怪爆光柱！</span>
          </GildedButton>

          <GildedDivider className="my-0.5" tone="prismatic" />

          {/* Endless Fantasy Tower: 疯狂打宝·通天幻境 [百倍爆率] */}
          <GildedPanel
            variant={endlessUnlocked ? 'prismatic' : 'inset'}
            ornateCorners={endlessUnlocked}
            data-testid="endless-abyss-panel"
            className={`p-3.5 ${endlessUnlocked ? '' : 'opacity-75'}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-sm font-black text-[#fff3b0]">
                <GildedIcon name="awakening" className="h-4 w-4" glow={endlessUnlocked} />
                <span className="gilded-title">疯狂打宝·通天幻境 [百倍爆率]</span>
              </div>
              <span
                data-testid="highest-endless-badge"
                className="gilded-num rounded border border-amber-300/60 bg-[#1a0f18]/90 px-2 py-0.5 font-mono text-[11px] font-black text-[#ffe699]"
              >
                最高纪录 B{snapshot.highestEndlessFloor}F
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[#eee0c8]/95">
              超高密度怪海激情刷元宝，每 5 层刷新十彩变异教主，全 6 套十彩神装与特戒无上限狂爆！
            </p>
            <div className="mt-2.5 flex items-center gap-2">
              <GildedButton
                variant={endlessUnlocked ? 'crimson' : 'iron'}
                size="sm"
                data-testid="launch-endless-btn"
                disabled={!endlessUnlocked || !onEnterEndless}
                onClick={() => onEnterEndless?.(1)}
                className="flex-1 py-2"
              >
                {endlessUnlocked ? (
                  <>
                    <GildedIcon name="portal" className="h-3.5 w-3.5" glow />
                    <span>杀入通天幻境 (B1F)</span>
                  </>
                ) : (
                  <>
                    <LockSigil className="h-3.5 w-3.5" />
                    <span>斩杀第 5 圣地终极教主解锁</span>
                  </>
                )}
              </GildedButton>

              {endlessUnlocked && onEnterEndless && snapshot.highestEndlessFloor >= 5 && (
                <GildedButton
                  variant="gold"
                  size="sm"
                  data-testid="launch-endless-highest-btn"
                  onClick={() => onEnterEndless(Math.max(1, snapshot.highestEndlessFloor))}
                  className="py-2"
                >
                  <span>直飞 B{snapshot.highestEndlessFloor}F</span>
                </GildedButton>
              )}
            </div>
          </GildedPanel>
        </GildedPanel>
      </div>
    );
  },
);

MirPortalPanel.displayName = 'MirPortalPanel';
