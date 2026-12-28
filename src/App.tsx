import { useCallback, useEffect, useRef, useState } from 'react';
import { GameEngine, type VfxQualityOverride } from './core';
import {
  getBlindBoxCost,
  getDarkGoldCraftCost,
  getSlotEnhanceBatchCost,
  getSlotEnhanceBonus,
} from './loot';
import { renderPaperDollPortrait } from './render';
import type {
  DarkGoldSetId,
  DifficultyId,
  DungeonChapterId,
  EquipSlot,
  RarityTier,
  UiSnapshot,
} from './types';
import {
  EquipmentModal,
  GildedDivider,
  GildedIcon,
  GildedPanel,
  HudOverlay,
  SettingsSaveModal,
  TownModals,
  type BlindBoxRevealResult,
  type NearbyTownStation,
  type TownEconomyHelpers,
  type TownModalTab,
} from './ui';

const TOWN_ECONOMY_HELPERS: TownEconomyHelpers = {
  getSlotEnhanceCost: (currentLevel, times = 1) =>
    getSlotEnhanceBatchCost(currentLevel, times),
  getSlotEnhanceBonus: (slot, level) => {
    const b = getSlotEnhanceBonus(slot, level);
    return {
      flatAttack: b.flatAtk,
      flatDefense: b.flatDef,
      flatHp: b.flatHp,
      pctMultiplier: b.pctBonus,
    };
  },
  getBlindBoxCost: (count, targetSlot, itemLevel) =>
    getBlindBoxCost(count, targetSlot ?? null, itemLevel).gold,
  getDarkGoldCraftCost: (setId) => getDarkGoldCraftCost(setId),
};

/**
 * Root shell for 《龙窟光刃：跨界打宝录》.
 * Mounts the 60FPS PixiJS v8 GameEngine beneath a throttled 10Hz React HUD,
 * Equipment Paper Doll Modal, Safe Town Hub Modals, and Settings/Save Modal.
 */
export function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [snapshot, setSnapshot] = useState<UiSnapshot | null>(null);
  const [isEquipmentOpen, setIsEquipmentOpen] = useState(false);
  const [activeTownTab, setActiveTownTab] = useState<TownModalTab | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [blindBoxReveal, setBlindBoxReveal] = useState<BlindBoxRevealResult | null>(null);
  const [nearbyTownStation, setNearbyTownStation] = useState<NearbyTownStation | null>(null);

  const [audioMuted, setAudioMuted] = useState(false);
  const [audioVolume, setAudioVolume] = useState(0.55);
  const [vfxQualityMode, setVfxQualityMode] = useState<VfxQualityOverride>('auto');
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);

  // Mount & cleanly teardown PixiJS v8 GameEngine (React StrictMode safe)
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const engine = new GameEngine(host, {
      onSnapshot: (next) => {
        setSnapshot(next);
      },
      onToggleEquipment: () => {
        setActiveTownTab(null);
        setIsSettingsOpen(false);
        setIsEquipmentOpen((prev) => !prev);
      },
      onSetEquipmentOpen: (open) => {
        if (open) {
          setActiveTownTab(null);
          setIsSettingsOpen(false);
        }
        setIsEquipmentOpen(open);
      },
      onOpenTownTab: (tab) => {
        setIsEquipmentOpen(false);
        setIsSettingsOpen(false);
        setActiveTownTab(tab);
      },
      onSetSettingsOpen: (open) => {
        if (open) {
          setIsEquipmentOpen(false);
          setActiveTownTab(null);
        }
        setIsSettingsOpen(open);
      },
      onNearbyStationChange: (station) => {
        setNearbyTownStation(
          station ? { tab: station.id, label: station.label } : null,
        );
      },
      onBlindBoxOpened: (payload) => {
        setBlindBoxReveal({
          items: payload.items,
          triggeredPity: payload.triggeredPity,
          count: payload.count,
          timestamp: Date.now(),
        });
      },
      onAudioStateChange: (state) => {
        setAudioMuted(state.muted);
        setAudioVolume(state.volume);
      },
      onSavedAtChange: (ts) => {
        setLastSavedAt(ts);
      },
      onEscape: () => {
        setIsEquipmentOpen(false);
        setActiveTownTab(null);
        setIsSettingsOpen(false);
      },
    });

    engineRef.current = engine;
    void engine.init();

    return () => {
      engine.destroy();
      if (engineRef.current === engine) {
        engineRef.current = null;
      }
    };
  }, []);

  // Pause & block combat hotkeys cleanly whenever any modal is open
  const anyModalOpen = isEquipmentOpen || activeTownTab !== null || isSettingsOpen;
  useEffect(() => {
    engineRef.current?.setModalOpen(anyModalOpen);
  }, [anyModalOpen]);

  // Stable action callbacks (prevents unnecessary React.memo re-renders)
  const handleToggleEquipment = useCallback(() => {
    setActiveTownTab(null);
    setIsSettingsOpen(false);
    setIsEquipmentOpen((prev) => !prev);
  }, []);

  const handleCloseEquipment = useCallback(() => {
    setIsEquipmentOpen(false);
  }, []);

  const handleOpenTownTab = useCallback((tab: TownModalTab) => {
    setIsEquipmentOpen(false);
    setIsSettingsOpen(false);
    setActiveTownTab(tab);
  }, []);

  const handleCloseTownModal = useCallback(() => {
    setActiveTownTab(null);
  }, []);

  const handleOpenSettings = useCallback(() => {
    setIsEquipmentOpen(false);
    setActiveTownTab(null);
    setIsSettingsOpen(true);
  }, []);

  const handleCloseSettings = useCallback(() => {
    setIsSettingsOpen(false);
  }, []);

  const handleEnterTown = useCallback(() => {
    setIsEquipmentOpen(false);
    setActiveTownTab(null);
    setIsSettingsOpen(false);
    engineRef.current?.enterTown();
  }, []);

  const handleEnterDungeon = useCallback(
    (chapterId: DungeonChapterId, difficulty: DifficultyId) => {
      setIsEquipmentOpen(false);
      setActiveTownTab(null);
      setIsSettingsOpen(false);
      setBlindBoxReveal(null);
      engineRef.current?.enterDungeon(chapterId, difficulty);
    },
    [],
  );

  const handleEnterEndless = useCallback((startFloor = 1) => {
    setIsEquipmentOpen(false);
    setActiveTownTab(null);
    setIsSettingsOpen(false);
    setBlindBoxReveal(null);
    engineRef.current?.enterEndless(startFloor);
  }, []);

  const handleAdvanceEndlessFloor = useCallback(() => {
    engineRef.current?.advanceEndlessFloor();
  }, []);

  const handleEnhanceSlot = useCallback((slot: EquipSlot, times: 1 | 5) => {
    engineRef.current?.enhanceSlot(slot, times);
  }, []);

  const handleOpenBlindBox = useCallback(
    (count: 1 | 10, targetSlot?: EquipSlot) => {
      engineRef.current?.openBlindBox(count, targetSlot ?? null);
    },
    [],
  );

  const handleDismissBlindBoxReveal = useCallback(() => {
    setBlindBoxReveal(null);
  }, []);

  const handleCraftDarkGoldPiece = useCallback(
    (setId: DarkGoldSetId, slot: EquipSlot) => {
      engineRef.current?.craftDarkGoldPiece(setId, slot);
    },
    [],
  );

  const handleFeedItemToDragon = useCallback((uid: string) => {
    engineRef.current?.feedItemToDragon(uid);
  }, []);

  const handleFeedDragonJunk = useCallback((maxRarity: RarityTier) => {
    engineRef.current?.feedDragonJunk(maxRarity);
  }, []);

  const handleToggleAutoAttack = useCallback(() => {
    engineRef.current?.toggleAutoAttack();
  }, []);

  const handleToggleAutoSkillQ = useCallback(() => {
    engineRef.current?.toggleAutoSkillQ();
  }, []);

  const handleRestartDungeon = useCallback(() => {
    setIsEquipmentOpen(false);
    setActiveTownTab(null);
    setIsSettingsOpen(false);
    engineRef.current?.restartDungeon();
  }, []);

  const handleTriggerDodge = useCallback(() => {
    engineRef.current?.triggerDodge();
  }, []);

  const handleTriggerWeaponSkill = useCallback(() => {
    engineRef.current?.triggerWeaponSkill();
  }, []);

  const handleTriggerAwakening = useCallback(() => {
    engineRef.current?.triggerAwakening();
  }, []);

  const handleEquipItem = useCallback((uid: string) => {
    engineRef.current?.equipItem(uid);
  }, []);

  const handleUnequipSlot = useCallback((slot: EquipSlot) => {
    engineRef.current?.unequipSlot(slot);
  }, []);

  const handleEquipBestAll = useCallback(() => {
    engineRef.current?.equipBestAll();
  }, []);

  const handleSalvageItem = useCallback((uid: string) => {
    engineRef.current?.salvageItem(uid);
  }, []);

  const handleSalvageBelowRarity = useCallback((maxRarity: RarityTier) => {
    engineRef.current?.salvageBelowRarity(maxRarity);
  }, []);

  const handleSetAutoFilterRarity = useCallback((rarity: RarityTier | null) => {
    engineRef.current?.setAutoFilterRarity(rarity);
  }, []);

  const handleToggleAudioMute = useCallback(() => {
    engineRef.current?.toggleAudioMute();
  }, []);

  const handleSetAudioMuted = useCallback((muted: boolean) => {
    engineRef.current?.setAudioMuted(muted);
  }, []);

  const handleSetAudioVolume = useCallback((vol: number) => {
    engineRef.current?.setAudioVolume(vol);
  }, []);

  const handleTestAudio = useCallback(() => {
    engineRef.current?.testAudio();
  }, []);

  const handleSetVfxQualityMode = useCallback((mode: VfxQualityOverride) => {
    setVfxQualityMode(mode);
    engineRef.current?.setVfxQualityMode(mode);
  }, []);

  const handleManualSave = useCallback(() => {
    return engineRef.current?.saveNow() ?? false;
  }, []);

  const handleExportSaveCode = useCallback(() => {
    return engineRef.current?.exportSaveCode() ?? '';
  }, []);

  const handleImportSaveCode = useCallback((code: string) => {
    return (
      engineRef.current?.importSaveCode(code) ?? {
        ok: false,
        error: '游戏引擎尚未就绪',
      }
    );
  }, []);

  const handleResetSave = useCallback(() => {
    setBlindBoxReveal(null);
    engineRef.current?.resetSaveData();
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0c0908]">
      {/* PixiJS v8 WebGL Viewport Mount Target */}
      <div
        id="game-canvas-host"
        ref={canvasHostRef}
        className="absolute inset-0 h-full w-full"
      />

      {/* Brief Startup Loading Overlay until PixiJS initial snapshot arrives */}
      {!snapshot && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[radial-gradient(circle_at_50%_45%,rgba(46,24,12,0.55)_0%,rgba(11,8,7,0.96)_72%)]">
          <GildedPanel
            variant="modal"
            ornateCorners
            className="flex w-[360px] max-w-[90vw] flex-col items-center gap-3 px-8 py-7 text-center"
          >
            <div className="relative flex h-14 w-14 items-center justify-center rounded-full border border-[#d6a954]/70 bg-[#1a110c] shadow-[0_0_24px_rgba(245,158,11,0.32)]">
              <div className="absolute inset-0 animate-spin rounded-full border-2 border-[#f7de9a]/80 border-t-transparent border-r-transparent" />
              <GildedIcon name="dragon" className="h-7 w-7" glow />
            </div>
            <h1 className="gilded-title bg-gradient-to-b from-[#fff4cf] via-[#e4b65c] to-[#a66d22] bg-clip-text text-xl font-black text-transparent">
              龙窟光刃：跨界打宝录
            </h1>
            <GildedDivider className="w-44" />
            <p className="text-xs tracking-wide text-[#c5b08d]">
              正在点亮暗黑铸金圣殿、随行神龙与光刃引擎...
            </p>
          </GildedPanel>
        </div>
      )}

      {/* Throttled ~10Hz Combat, Town & Endless Abyss HUD Overlay */}
      {snapshot && (
        <HudOverlay
          snapshot={snapshot}
          isEquipmentOpen={anyModalOpen}
          nearbyTownStation={nearbyTownStation}
          audioMuted={audioMuted}
          onToggleAudioMute={handleToggleAudioMute}
          onOpenSettings={handleOpenSettings}
          onToggleEquipment={handleToggleEquipment}
          onOpenTownTab={handleOpenTownTab}
          onEnterTown={handleEnterTown}
          onAdvanceEndlessFloor={handleAdvanceEndlessFloor}
          onToggleAutoAttack={handleToggleAutoAttack}
          onToggleAutoSkillQ={handleToggleAutoSkillQ}
          onRestartDungeon={handleRestartDungeon}
          onTriggerDodge={handleTriggerDodge}
          onTriggerWeaponSkill={handleTriggerWeaponSkill}
          onTriggerAwakening={handleTriggerAwakening}
          onQuickEquip={handleEquipItem}
        />
      )}

      {/* Real-Time Paper Doll Equipment & 60-Slot Inventory Modal */}
      {snapshot && (
        <EquipmentModal
          isOpen={isEquipmentOpen}
          snapshot={snapshot}
          renderPortrait={renderPaperDollPortrait}
          onClose={handleCloseEquipment}
          onEquipItem={handleEquipItem}
          onUnequipSlot={handleUnequipSlot}
          onEquipBestAll={handleEquipBestAll}
          onSalvageItem={handleSalvageItem}
          onSalvageBelowRarity={handleSalvageBelowRarity}
          onFeedItemToDragon={handleFeedItemToDragon}
          onFeedDragonJunk={handleFeedDragonJunk}
          onSetAutoFilterRarity={handleSetAutoFilterRarity}
        />
      )}

      {/* Safe Town Hub Modals (5-Chapter & Endless Portal, Blacksmith, 10x Blind Box, Shard Altar, 4-Stage Dragon) */}
      {snapshot && (
        <TownModals
          activeTab={activeTownTab}
          snapshot={snapshot}
          economy={TOWN_ECONOMY_HELPERS}
          blindBoxReveal={blindBoxReveal}
          onSelectTab={handleOpenTownTab}
          onClose={handleCloseTownModal}
          onEnterDungeon={handleEnterDungeon}
          onEnterEndless={handleEnterEndless}
          onEnhanceSlot={handleEnhanceSlot}
          onOpenBlindBox={handleOpenBlindBox}
          onDismissBlindBoxReveal={handleDismissBlindBoxReveal}
          onCraftDarkGoldPiece={handleCraftDarkGoldPiece}
          onFeedDragonJunk={handleFeedDragonJunk}
          onEquipItem={handleEquipItem}
          onEquipBestAll={handleEquipBestAll}
        />
      )}

      {/* Settings, Web Audio Synth, VFX Quality & Save Code Import/Export Modal */}
      {snapshot && (
        <SettingsSaveModal
          isOpen={isSettingsOpen}
          audioMuted={audioMuted}
          audioVolume={audioVolume}
          vfxQualityMode={vfxQualityMode}
          currentVfxQuality={snapshot.perf.vfxQuality}
          lastSavedAt={lastSavedAt}
          onClose={handleCloseSettings}
          onSetMuted={handleSetAudioMuted}
          onSetVolume={handleSetAudioVolume}
          onTestAudio={handleTestAudio}
          onSetVfxQualityMode={handleSetVfxQualityMode}
          onManualSave={handleManualSave}
          onExportSaveCode={handleExportSaveCode}
          onImportSaveCode={handleImportSaveCode}
          onResetSave={handleResetSave}
        />
      )}
    </div>
  );
}

export default App;
