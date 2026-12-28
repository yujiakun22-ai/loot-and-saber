import { useCallback, useEffect, useRef, useState } from 'react';
import { GameEngine } from './core';
import { renderPaperDollPortrait } from './render';
import type { EquipSlot, RarityTier, UiSnapshot } from './types';
import { EquipmentModal, HudOverlay } from './ui';

/**
 * Root shell for 《龙窟光刃：跨界打宝录》.
 * Mounts the 60FPS PixiJS v8 GameEngine beneath a throttled 10Hz React HUD & Equipment Modal.
 */
export function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [snapshot, setSnapshot] = useState<UiSnapshot | null>(null);
  const [isEquipmentOpen, setIsEquipmentOpen] = useState(false);

  // Mount & cleanly teardown PixiJS v8 GameEngine (React StrictMode safe)
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const engine = new GameEngine(host, {
      onSnapshot: (next) => {
        setSnapshot(next);
      },
      onToggleEquipment: () => {
        setIsEquipmentOpen((prev) => !prev);
      },
      onEscape: () => {
        setIsEquipmentOpen(false);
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

  // Sync modal overlay pause / input blocking cleanly with GameEngine
  useEffect(() => {
    engineRef.current?.setModalOpen(isEquipmentOpen);
  }, [isEquipmentOpen]);

  // Stable action callbacks (prevents unnecessary React.memo re-renders)
  const handleToggleEquipment = useCallback(() => {
    setIsEquipmentOpen((prev) => !prev);
  }, []);

  const handleCloseEquipment = useCallback(() => {
    setIsEquipmentOpen(false);
  }, []);

  const handleToggleAutoAttack = useCallback(() => {
    engineRef.current?.toggleAutoAttack();
  }, []);

  const handleToggleAutoSkillQ = useCallback(() => {
    engineRef.current?.toggleAutoSkillQ();
  }, []);

  const handleRestartDungeon = useCallback(() => {
    setIsEquipmentOpen(false);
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

  const handleSpawnTestLootBurst = useCallback(() => {
    engineRef.current?.spawnTestLootBurst();
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#090b12]">
      {/* PixiJS v8 WebGL Viewport Mount Target */}
      <div
        id="game-canvas-host"
        ref={canvasHostRef}
        className="absolute inset-0 h-full w-full"
      />

      {/* Brief Startup Loading Overlay until PixiJS initial snapshot arrives */}
      {!snapshot && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#090b12]/90">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-amber-500/35 bg-slate-950/90 px-8 py-6 text-center shadow-2xl">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
            <h1 className="bg-gradient-to-r from-amber-200 via-amber-400 to-cyan-300 bg-clip-text text-xl font-black tracking-wide text-transparent">
              龙窟光刃：跨界打宝录
            </h1>
            <p className="text-xs text-slate-400">正在点亮龙窟火把与光剑引擎...</p>
          </div>
        </div>
      )}

      {/* Throttled ~10Hz Combat HUD Overlay */}
      {snapshot && (
        <HudOverlay
          snapshot={snapshot}
          isEquipmentOpen={isEquipmentOpen}
          onToggleEquipment={handleToggleEquipment}
          onToggleAutoAttack={handleToggleAutoAttack}
          onToggleAutoSkillQ={handleToggleAutoSkillQ}
          onRestartDungeon={handleRestartDungeon}
          onTriggerDodge={handleTriggerDodge}
          onTriggerWeaponSkill={handleTriggerWeaponSkill}
          onTriggerAwakening={handleTriggerAwakening}
          onQuickEquip={handleEquipItem}
          onSpawnTestLootBurst={handleSpawnTestLootBurst}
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
          onSetAutoFilterRarity={handleSetAutoFilterRarity}
        />
      )}
    </div>
  );
}

export default App;
