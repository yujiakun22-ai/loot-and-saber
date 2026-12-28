import React from 'react';
import { AWAKENING_MAX_ENERGY } from '../../config/constants';
import type { UiSnapshot } from '../../types';
import type { TownModalTab } from '../TownModals';
import { GildedIcon, type GildedIconName } from '../gildedChrome';
import { formatMirWan } from '../itemVisuals';

export interface MirBottomDualOrbDockProps {
  snapshot: UiSnapshot;
  isEquipmentOpen: boolean;
  upgradeCount: number;
  onTriggerDodge: () => void;
  onTriggerWeaponSkill: () => void;
  onTriggerAwakening: () => void;
  onToggleAutoAttack: () => void;
  onToggleAutoSkillQ: () => void;
  onToggleEquipment: () => void;
  onOpenTownTab?: (tab: TownModalTab) => void;
  onEnterTown?: () => void;
  onRestartDungeon: () => void;
}

const DragonOrbBezelSvg: React.FC<{ mirrored?: boolean; idSuffix: string }> = React.memo(
  ({ mirrored = false, idSuffix }) => {
    const gradId = `mir-orb-dragon-${idSuffix}`;
    return (
      <svg
        viewBox="0 0 112 104"
        fill="none"
        className={`pointer-events-none absolute -top-2.5 h-[104px] w-[112px] ${
          mirrored ? '-right-4 -scale-x-100' : '-left-4'
        }`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="8" y1="6" x2="98" y2="96" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fff5c8" />
            <stop offset="38%" stopColor="#e6af4b" />
            <stop offset="78%" stopColor="#945d18" />
            <stop offset="100%" stopColor="#3c2107" />
          </linearGradient>
        </defs>
        {/* Outer Sculpted Roaring Dragon Crest & Claw Flank */}
        <path
          d="M26 88C11 77 6 58 11 40C14 27 23 16 36 12L29 3L43 9L54 3L51 12C64 12 77 18 86 28"
          stroke={`url(#${gradId})`}
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M8 62L18 56L15 68L25 77L18 86L32 94L52 98"
          fill="#26170b"
          stroke={`url(#${gradId})`}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Sculpted Golden Bezel Ring around 86x86 Globe */}
        <circle cx="61" cy="53" r="42.5" stroke="#150d08" strokeWidth="5.2" />
        <circle cx="61" cy="53" r="42.5" stroke={`url(#${gradId})`} strokeWidth="2.8" />
        {/* Dragon Horn Gem */}
        <polygon points="18,39 24,34 26,42 19,45" fill="#ff2e63" stroke="#fff2bf" strokeWidth="0.9" />
      </svg>
    );
  },
);
DragonOrbBezelSvg.displayName = 'DragonOrbBezelSvg';

const MirUtilityBtn: React.FC<{
  icon: GildedIconName;
  label: string;
  active?: boolean;
  prismatic?: boolean;
  badgeText?: string;
  title?: string;
  testId?: string;
  onClick: () => void;
}> = React.memo(({ icon, label, active = false, prismatic = false, badgeText, title, testId, onClick }) => (
  <button
    type="button"
    data-ui-interactive="true"
    data-testid={testId}
    title={title}
    onClick={onClick}
    className="group flex cursor-pointer flex-col items-center gap-0.5 transition active:translate-y-[1px]"
  >
    <div
      className={`relative flex h-[40px] w-[42px] items-center justify-center rounded-lg border transition group-hover:brightness-115 ${
        prismatic
          ? 'ciying-prismatic-socket'
          : active
            ? 'border-[#ffe28a] bg-[radial-gradient(circle_at_50%_32%,rgba(228,175,78,0.32)_0%,rgba(24,16,13,0.96)_78%)] shadow-[0_0_12px_rgba(245,158,11,0.38)]'
            : 'border-[#7d5b2c]/75 bg-[linear-gradient(180deg,rgba(32,23,19,0.95)_0%,rgba(14,10,10,0.98)_100%)] hover:border-[#dca94c]'
      }`}
    >
      <GildedIcon name={icon} className="h-[19px] w-[19px]" glow={active || prismatic} />
      {active && (
        <span className="absolute right-1 bottom-1 h-1.5 w-1.5 rounded-full bg-[#10f59a] shadow-[0_0_5px_#10f59a]" />
      )}
      {badgeText && (
        <span className="gilded-num absolute -top-1.5 -right-1.5 flex h-[16px] min-w-[16px] items-center justify-center rounded-full border border-emerald-200/90 bg-gradient-to-b from-emerald-500 to-emerald-800 px-1 text-[9px] font-black text-white shadow-[0_2px_5px_rgba(0,0,0,0.85)]">
          {badgeText}
        </span>
      )}
    </div>
    <span
      className={`gilded-text-shadow whitespace-nowrap text-[9.5px] leading-none font-bold ${
        active || prismatic ? 'text-[#ffe699]' : 'text-[#c4b090] group-hover:text-[#fff1cf]'
      }`}
    >
      {label}
    </span>
  </button>
));
MirUtilityBtn.displayName = 'MirUtilityBtn';

/**
 * Scheme M3 × HERO Engine Bottom-Center Dual-Orb Dragon Dock:
 * - Left 86x86 Roaring-Dragon Crimson HP Liquid Globe (GPU translate3d only!)
 * - Center Obsidian-Gold Bridge: HERO Magenta Drop Notice + Currency Strip + SHIFT / Q(自动) / SPACE 十彩合击 + Mir Utilities
 * - Right 86x86 Roaring-Dragon Sapphire -> Ten-Color Boiling Awakening/MP Globe (clickable to trigger awakening!)
 */
export const MirBottomDualOrbDock: React.FC<MirBottomDualOrbDockProps> = React.memo(
  ({
    snapshot,
    isEquipmentOpen,
    upgradeCount,
    onTriggerDodge,
    onTriggerWeaponSkill,
    onTriggerAwakening,
    onToggleAutoAttack,
    onToggleAutoSkillQ,
    onToggleEquipment,
    onOpenTownTab,
    onEnterTown,
    onRestartDungeon,
  }) => {
    const isTown = snapshot.mode === 'town';
    const isDungeon = snapshot.mode === 'dungeon';
    const { skills } = snapshot;

    const hpPct = Math.max(
      0,
      Math.min(100, (snapshot.playerHp / Math.max(1, snapshot.playerMaxHp)) * 100),
    );
    const hasShield = snapshot.playerShield > 0;

    const rawAwakeningPct = Math.max(
      0,
      Math.min(100, (skills.awakeningEnergy / AWAKENING_MAX_ENERGY) * 100),
    );
    const awakeningReady = rawAwakeningPct >= 100 || skills.awakeningActive;
    const mpFillPct = skills.awakeningActive ? 100 : rawAwakeningPct;

    const dodgePct =
      skills.dodgeMaxCooldown > 0
        ? Math.min(100, (skills.dodgeCooldown / skills.dodgeMaxCooldown) * 100)
        : 0;
    const qPct =
      skills.weaponSkillMaxCooldown > 0
        ? Math.min(100, (skills.weaponSkillCooldown / skills.weaponSkillMaxCooldown) * 100)
        : 0;

    const latestBanner =
      snapshot.recentBanners.length > 0
        ? snapshot.recentBanners[snapshot.recentBanners.length - 1]
        : null;
    const heroNoticeText = latestBanner
      ? latestBanner.text.startsWith('提示：') || latestBanner.text.startsWith('系统：')
        ? latestBanner.text
        : `提示：${latestBanner.text}`
      : isTown
        ? '提示：欢迎来到【2.0十彩刺影·开天辟地】，盟重安全区支持特戒神装免费在线一键合成！'
        : '提示：刀刀烈火切割暴击！蓄满右侧十彩怒气球按 SPACE 释放【十彩合击】无敌清屏！';

    return (
      <div className="pointer-events-auto relative flex items-end justify-center">
        {/* ======================== LEFT 86x86 ROARING-DRAGON CRIMSON HP GLOBE ======================== */}
        <div className="relative z-20 -mr-2.5 flex flex-col items-center">
          <div className="relative flex h-[86px] w-[86px] items-center justify-center">
            <DragonOrbBezelSvg idSuffix="hp-left" />

            <div
              className={`relative h-[76px] w-[76px] overflow-hidden rounded-full border-2 bg-[#170507] ${
                hasShield
                  ? 'border-[#00f0ff] shadow-[0_0_16px_rgba(0,240,255,0.6),inset_0_0_14px_rgba(0,0,0,0.9)]'
                  : 'border-[#e5b352]/85 shadow-[0_6px_18px_rgba(0,0,0,0.9),inset_0_0_14px_rgba(0,0,0,0.9)]'
              }`}
            >
              {/* Pure GPU translate3d Liquid Fill */}
              <div
                className="mir-orb-hp-liquid absolute inset-0 transition-transform duration-150"
                style={{
                  transform: `translate3d(0, ${(100 - hpPct).toFixed(1)}%, 0)`,
                }}
              >
                <div className="h-[3px] w-full bg-gradient-to-r from-red-400/55 via-amber-100/90 to-red-400/55" />
              </div>

              {/* Specular Crystal Highlight */}
              <svg
                viewBox="0 0 64 64"
                className="pointer-events-none absolute inset-0 h-full w-full"
                aria-hidden="true"
              >
                <path
                  d="M16 22C18 14 25 10 34 9.5"
                  stroke="rgba(255,248,235,0.55)"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  fill="none"
                />
                <circle cx="17" cy="28" r="1.6" fill="rgba(255,245,230,0.42)" />
              </svg>

              {/* Crisp HP Readout */}
              <div className="gilded-text-shadow-lg pointer-events-none absolute inset-0 flex flex-col items-center justify-center leading-tight">
                <span className="text-[11px] font-black tracking-wider text-[#ffe8d6]">HP</span>
                <span className="gilded-num font-mono text-[11px] font-black text-white">
                  {formatMirWan(Math.ceil(snapshot.playerHp), 1)}
                </span>
                {hasShield && (
                  <span className="gilded-num text-[8.5px] font-extrabold text-[#7ef9ff]">
                    盾+{formatMirWan(Math.round(snapshot.playerShield), 0)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Authentic HERO Engine Bottom HP Plaque */}
          <div className="gilded-num -mt-1.5 z-30 rounded border border-[#9e7334]/80 bg-[#0d0808]/95 px-2 py-[1px] font-mono text-[9.5px] font-extrabold text-[#ffe4c4] shadow">
            {Math.round(hpPct)}% · {formatMirWan(Math.ceil(snapshot.playerMaxHp), 0)}
          </div>
        </div>

        {/* ======================== CENTER SCULPTED OBSIDIAN-GOLD BRIDGE ======================== */}
        <div className="gilded-panel relative z-10 flex flex-col gap-1.5 rounded-2xl border-[#d4a146]/85 px-4 pt-1.5 pb-2">
          {/* Upper Docked HERO Engine Magenta/Gold Drop Notice + Compact Currency Strip */}
          <div className="flex items-center justify-between gap-2.5">
            <div className="mir-hero-notice-strip flex min-w-0 flex-1 items-center gap-1.5 rounded px-2 py-[2.5px] text-[10px]">
              <span className="mir-hero-magenta-badge shrink-0 rounded px-1 py-[0.5px] text-[9px] font-black">
                爆装播报
              </span>
              <span
                title={heroNoticeText}
                className="max-w-[330px] truncate font-bold tracking-tight text-[#ff7ad1]"
              >
                {heroNoticeText}
              </span>
            </div>

            {/* Compact Currency Strip (元宝 / 黑铁精粹 / 十彩神石) */}
            <div className="gilded-inset flex shrink-0 items-center gap-2.5 rounded px-2.5 py-[2.5px] text-[10px]">
              <span
                title="元宝"
                className="gilded-num inline-flex items-center gap-1 font-mono font-black text-[#ffe48f]"
              >
                <GildedIcon name="coin" className="h-3 w-3" />
                <span>{formatMirWan(snapshot.gold, 1)}</span>
              </span>
              <span
                title="黑铁精粹"
                className="gilded-num inline-flex items-center gap-1 font-mono font-bold text-purple-300"
              >
                <GildedIcon name="dust" className="h-3 w-3" />
                <span>{formatMirWan(snapshot.dust, 1)}</span>
              </span>
              <span
                title="十彩神石"
                className="gilded-num inline-flex items-center gap-1 font-mono font-black text-[#7ef9ff]"
              >
                <GildedIcon name="shard" className="h-3 w-3" />
                <span>{formatMirWan(snapshot.darkGoldShards, 1)}</span>
              </span>
            </div>
          </div>

          {/* Main Action Deck: [SHIFT + Q] | [SPACE 十彩合击] | [Mir Utilities] */}
          <div className="flex items-end justify-between gap-3">
            {/* Left Combat Skill Slots */}
            <div className="flex items-end gap-2">
              {/* SHIFT 野蛮冲撞 */}
              <button
                type="button"
                data-ui-interactive="true"
                onClick={onTriggerDodge}
                title="野蛮冲撞位移无敌帧 (Shift / 鼠标右键)"
                className="group flex cursor-pointer flex-col items-center gap-0.5 transition active:scale-95"
              >
                <div className="relative flex h-[44px] w-[46px] items-center justify-center overflow-hidden rounded-lg border border-[#d6a34a] bg-[radial-gradient(circle_at_35%_30%,#6e2812_0%,#24100a_70%,#0e0807_100%)] shadow-[0_4px_12px_rgba(0,0,0,0.85),inset_0_0_10px_rgba(249,115,22,0.35)] group-hover:border-[#ffe699]">
                  <GildedIcon name="dodge" className="h-6 w-6" glow={skills.dodgeCooldown <= 0.05} />
                  {skills.dodgeCooldown > 0.05 && (
                    <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#080607]/85">
                      <div
                        className="pointer-events-none absolute inset-0 origin-bottom bg-amber-400/25 will-change-transform"
                        style={{ transform: `scaleY(${dodgePct / 100})` }}
                      />
                      <span className="gilded-num relative z-10 font-mono text-xs font-black text-amber-100">
                        {skills.dodgeCooldown.toFixed(1)}
                      </span>
                    </div>
                  )}
                  <span className="absolute bottom-0.5 left-1 rounded bg-black/75 px-1 font-mono text-[8px] font-black text-[#ffe699]">
                    SHIFT
                  </span>
                </div>
                <span className="gilded-text-shadow text-[9.5px] leading-none font-bold text-[#e8d5b2]">
                  野蛮冲撞
                </span>
              </button>

              {/* Q Weapon Skill + 自动 Toggle Pill */}
              <div className="relative flex flex-col items-center gap-0.5">
                <button
                  type="button"
                  data-ui-interactive="true"
                  onClick={onTriggerWeaponSkill}
                  title={`神兵战技：${skills.weaponSkillName} (快捷键 Q)`}
                  className="group flex cursor-pointer flex-col items-center transition active:scale-95"
                >
                  <div className="relative flex h-[44px] w-[52px] items-center justify-center overflow-hidden rounded-lg border border-[#e0b25a] bg-[radial-gradient(circle_at_35%_30%,#7c1d2e_0%,#2b0f16_70%,#100709_100%)] shadow-[0_4px_12px_rgba(0,0,0,0.85),inset_0_0_10px_rgba(255,46,99,0.35)] group-hover:border-[#ffe699]">
                    <GildedIcon
                      name="flame_slash"
                      className="h-6 w-6"
                      glow={skills.weaponSkillCooldown <= 0.05}
                    />
                    {skills.weaponSkillCooldown > 0.05 && (
                      <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#080607]/85">
                        <div
                          className="pointer-events-none absolute inset-0 origin-bottom bg-rose-400/25 will-change-transform"
                          style={{ transform: `scaleY(${qPct / 100})` }}
                        />
                        <span className="gilded-num relative z-10 font-mono text-xs font-black text-rose-100">
                          {skills.weaponSkillCooldown.toFixed(1)}
                        </span>
                      </div>
                    )}
                    <span className="absolute bottom-0.5 left-1 rounded bg-black/75 px-1 font-mono text-[8.5px] font-black text-[#ffe699]">
                      Q
                    </span>
                  </div>
                </button>

                {/* Interactive 自动 Toggle Pill */}
                <button
                  type="button"
                  data-ui-interactive="true"
                  onClick={onToggleAutoSkillQ}
                  title="点击切换自动释放 Q 神兵战技"
                  className={`absolute -top-1.5 -right-2 z-30 cursor-pointer rounded-full border px-1.5 py-[0.5px] text-[8.5px] font-black shadow transition ${
                    snapshot.autoSkillQEnabled
                      ? 'border-[#10f59a] bg-emerald-950/95 text-[#10f59a]'
                      : 'border-[#7c5b2e] bg-[#16100d]/95 text-[#a89477] hover:text-[#ffe699]'
                  }`}
                >
                  自动
                </button>

                <span className="gilded-text-shadow max-w-[68px] truncate text-[9.5px] leading-none font-bold text-[#e8d5b2]">
                  {skills.weaponSkillName}
                </span>
              </div>
            </div>

            {/* Oversized Radiant Prismatic Centerpiece: SPACE 十彩合击 */}
            <button
              type="button"
              data-ui-interactive="true"
              data-testid="awakening-skill-btn"
              onClick={onTriggerAwakening}
              title={`${skills.awakeningName} (快捷键 Space / R)`}
              className="group relative -mt-4 flex w-[118px] cursor-pointer flex-col items-center transition active:scale-95"
            >
              <div
                className={`relative flex h-[64px] w-[64px] flex-col items-center justify-center rounded-full transition ${
                  awakeningReady
                    ? 'ciying-awakening-btn ciying-awakening-btn-ready'
                    : 'border-2 border-[#c69546] bg-[radial-gradient(circle_at_50%_38%,#3d1c2e_0%,#190e18_68%,#0c080c_100%)] shadow-[0_6px_18px_rgba(0,0,0,0.9)] group-hover:border-[#ffe699]'
                }`}
              >
                <span className="rounded bg-black/55 px-1.5 py-[0.5px] font-mono text-[8.5px] leading-none font-black tracking-wider text-[#fff4c2]">
                  SPACE
                </span>
                <span className="gilded-text-shadow-lg mt-0.5 text-[12px] leading-tight font-black text-white">
                  十彩合击
                </span>
                <span className="gilded-num text-[9px] leading-none font-black text-[#ffe680]">
                  {skills.awakeningActive
                    ? `${skills.awakeningRemaining.toFixed(1)}s`
                    : awakeningReady
                      ? 'MAX就绪'
                      : `${Math.floor(rawAwakeningPct)}%`}
                </span>
              </div>
              <span className="gilded-text-shadow mt-0.5 max-w-[118px] truncate text-[9.5px] leading-none font-black text-[#ffe699]">
                {skills.awakeningName}
              </span>
            </button>

            {/* Right Legend of Mir Utility Buttons */}
            <div className="flex items-end gap-1.5">
              <MirUtilityBtn
                icon="auto_attack"
                label="挂机(T)"
                active={snapshot.autoAttackEnabled}
                title="切换自动砍怪挂机 (快捷键 T)"
                onClick={onToggleAutoAttack}
              />

              <MirUtilityBtn
                icon="bag"
                label="内观背包(B)"
                active={isEquipmentOpen}
                badgeText={upgradeCount > 0 ? `+${upgradeCount}` : undefined}
                title="打开传奇人物内观与 60 格打金仓库 (快捷键 B)"
                onClick={onToggleEquipment}
              />

              {onOpenTownTab && (
                <MirUtilityBtn
                  icon="altar"
                  label="在线合成"
                  prismatic
                  title="打开特戒与十彩神装免费在线合成炉"
                  onClick={() => onOpenTownTab('altar')}
                />
              )}

              {onOpenTownTab && (
                <MirUtilityBtn
                  icon="dragon"
                  label="圣龙"
                  title="打开四阶黄金耀阳圣龙神兽驯养"
                  onClick={() => onOpenTownTab('dragon')}
                />
              )}

              {!isTown && onEnterTown ? (
                <MirUtilityBtn
                  icon="town"
                  label="回城"
                  testId="return-town-btn"
                  title="安全返回盟重省土城（100% 保留战利品）"
                  onClick={onEnterTown}
                />
              ) : (
                onOpenTownTab && (
                  <MirUtilityBtn
                    icon="portal"
                    label="老兵传送"
                    active
                    title="打开盟重老兵激情打宝传送阵"
                    onClick={() => onOpenTownTab('portal')}
                  />
                )
              )}

              {isDungeon && (
                <MirUtilityBtn
                  icon="refresh"
                  label="重刷"
                  title="立即重置并刷新当前打宝圣地"
                  onClick={onRestartDungeon}
                />
              )}
            </div>
          </div>

          {/* Bottom Hairline GPU Charge Progress Trim */}
          <div className="h-[3px] w-full overflow-hidden rounded-full bg-[#090608]">
            <div
              className="h-full w-full origin-left will-change-transform"
              style={{
                transform: `scaleX(${mpFillPct / 100})`,
                background: awakeningReady
                  ? 'linear-gradient(90deg, #ffe066 0%, #ff2e93 28%, #00f0ff 56%, #10f59a 80%, #ffe066 100%)'
                  : 'linear-gradient(90deg, #0284c7 0%, #00e5ff 100%)',
              }}
            />
          </div>
        </div>

        {/* ======================== RIGHT 86x86 SAPPHIRE -> TEN-COLOR AWAKENING/MP GLOBE ======================== */}
        <div className="relative z-20 -ml-2.5 flex flex-col items-center">
          <button
            type="button"
            data-ui-interactive="true"
            onClick={onTriggerAwakening}
            title={
              awakeningReady
                ? `怒气已沸腾！点击或按 SPACE 释放【${skills.awakeningName}】`
                : `合击怒气蓄力中 (${Math.floor(rawAwakeningPct)}%) · 零蓝耗惩罚`
            }
            className="group relative flex h-[86px] w-[86px] cursor-pointer items-center justify-center transition active:scale-95"
          >
            <DragonOrbBezelSvg mirrored idSuffix="mp-right" />

            <div
              className={`relative h-[76px] w-[76px] overflow-hidden rounded-full border-2 bg-[#070b1b] transition ${
                awakeningReady
                  ? 'border-[#ffe066] shadow-[0_0_20px_rgba(255,46,147,0.6),0_0_12px_rgba(0,240,255,0.5),inset_0_0_14px_rgba(255,248,200,0.45)]'
                  : 'border-[#5ec8ff]/80 shadow-[0_6px_18px_rgba(0,0,0,0.9),inset_0_0_14px_rgba(0,0,0,0.9)] group-hover:border-[#ffe699]'
              }`}
            >
              {/* Pure GPU translate3d Sapphire -> Ten-Color Boiling Liquid */}
              <div
                className={`absolute inset-0 transition-transform duration-150 ${
                  awakeningReady ? 'mir-orb-mp-prismatic' : 'mir-orb-mp-sapphire'
                }`}
                style={{
                  transform: `translate3d(0, ${(100 - Math.max(8, mpFillPct)).toFixed(1)}%, 0)`,
                }}
              >
                {awakeningReady && (
                  <div className="mir-orb-prismatic-vortex pointer-events-none absolute inset-0 opacity-75" />
                )}
                <div
                  className={`h-[3px] w-full ${
                    awakeningReady
                      ? 'bg-gradient-to-r from-[#ffe066] via-white to-[#00f0ff]'
                      : 'bg-gradient-to-r from-sky-400/55 via-cyan-100/90 to-sky-400/55'
                  }`}
                />
              </div>

              {/* Specular Crystal Highlight */}
              <svg
                viewBox="0 0 64 64"
                className="pointer-events-none absolute inset-0 h-full w-full"
                aria-hidden="true"
              >
                <path
                  d="M16 22C18 14 25 10 34 9.5"
                  stroke="rgba(255,252,245,0.58)"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  fill="none"
                />
                <circle cx="17" cy="28" r="1.6" fill="rgba(255,252,245,0.45)" />
              </svg>

              {/* Crisp MP / Awakening Readout */}
              <div className="gilded-text-shadow-lg pointer-events-none absolute inset-0 flex flex-col items-center justify-center leading-tight">
                <span className="text-[11px] font-black tracking-wider text-[#e0f7ff]">
                  {awakeningReady ? '十彩怒' : 'MP'}
                </span>
                <span className="gilded-num font-mono text-[11px] font-black text-white">
                  {skills.awakeningActive
                    ? `${skills.awakeningRemaining.toFixed(1)}s`
                    : `${Math.floor(rawAwakeningPct)}%`}
                </span>
              </div>
            </div>
          </button>

          {/* Authentic HERO Engine Bottom MP/Rage Plaque */}
          <div
            className={`gilded-num -mt-1.5 z-30 rounded border px-2 py-[1px] font-mono text-[9.5px] font-extrabold shadow ${
              awakeningReady
                ? 'border-[#ffe066] bg-[#241024]/95 text-[#ffe680]'
                : 'border-[#3b82f6]/75 bg-[#090d18]/95 text-sky-200'
            }`}
          >
            {awakeningReady ? '点击释放合击' : `怒气 ${Math.floor(rawAwakeningPct)}/100`}
          </div>
        </div>
      </div>
    );
  },
);

MirBottomDualOrbDock.displayName = 'MirBottomDualOrbDock';
