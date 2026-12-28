import React, { useCallback, useMemo, useState } from 'react';
import type { UiSnapshot } from '../types';
import type { TownModalTab } from './TownModals';
import { MirBossAndDropBanner } from './hud/MirBossAndDropBanner';
import { MirBottomDualOrbDock } from './hud/MirBottomDualOrbDock';
import { MirCoordMinimap } from './hud/MirCoordMinimap';
import { MirPowerCrownBadge } from './hud/MirPowerCrownBadge';
import {
  MirQuickEquipToast,
  countUpgrades,
  findBestUpgrade,
  type NearbyTownStation,
  type UpgradeCandidate,
} from './hud/MirQuickEquipToast';

export { findBestUpgrade };
export type { NearbyTownStation, UpgradeCandidate };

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

/**
 * Throttled 10Hz Scheme M3 × HERO Engine Ten-Color Ciying Legend of Mir HUD Shell.
 * Composes 5 isolated `React.memo` HUD widgets with strictly GPU-composited animations.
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

    const bestUpgrade = useMemo(() => findBestUpgrade(snapshot), [snapshot]);
    const upgradeCount = useMemo(() => countUpgrades(snapshot), [snapshot]);

    const showQuickEquip =
      !isEquipmentOpen &&
      bestUpgrade !== null &&
      bestUpgrade.item.uid !== dismissedUpgradeUid;

    const handleDismissUpgrade = useCallback((uid: string) => {
      setDismissedUpgradeUid(uid);
    }, []);

    return (
      <div className="pointer-events-none absolute inset-0 z-20 select-none overflow-hidden">
        {/* Top-Left: Dragon Crown Combat Power Badge + Shanda Crown Title + Town NPC Bar */}
        <MirPowerCrownBadge
          snapshot={snapshot}
          onToggleEquipment={onToggleEquipment}
          onOpenTownTab={onOpenTownTab}
        />

        {/* Top-Center: Dragon-Horned Boss HP Crest Bar + Epic Drop Announcement Banner */}
        <MirBossAndDropBanner
          boss={snapshot.boss}
          recentBanners={snapshot.recentBanners}
        />

        {/* Top-Right: Classic Mir Grid Coordinate Header + 60 FPS + Minimap */}
        <MirCoordMinimap
          snapshot={snapshot}
          audioMuted={audioMuted}
          onToggleAudioMute={onToggleAudioMute}
          onOpenSettings={onOpenSettings}
          onOpenTownTab={onOpenTownTab}
        />

        {/* Bottom-Center: Floating Quick-Equip/Prompts + Dual-Orb Roaring-Dragon Dock */}
        <div className="hud-cluster pointer-events-none absolute bottom-1.5 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5">
          <MirQuickEquipToast
            snapshot={snapshot}
            bestUpgrade={bestUpgrade}
            showQuickEquip={showQuickEquip}
            nearbyTownStation={nearbyTownStation}
            onQuickEquip={onQuickEquip}
            onDismissUpgrade={handleDismissUpgrade}
            onOpenTownTab={onOpenTownTab}
            onAdvanceEndlessFloor={onAdvanceEndlessFloor}
          />

          <MirBottomDualOrbDock
            snapshot={snapshot}
            isEquipmentOpen={isEquipmentOpen}
            upgradeCount={upgradeCount}
            onTriggerDodge={onTriggerDodge}
            onTriggerWeaponSkill={onTriggerWeaponSkill}
            onTriggerAwakening={onTriggerAwakening}
            onToggleAutoAttack={onToggleAutoAttack}
            onToggleAutoSkillQ={onToggleAutoSkillQ}
            onToggleEquipment={onToggleEquipment}
            onOpenTownTab={onOpenTownTab}
            onEnterTown={onEnterTown}
            onRestartDungeon={onRestartDungeon}
          />
        </div>
      </div>
    );
  },
);

HudOverlay.displayName = 'HudOverlay';
