import { Application, Container, type Ticker } from 'pixi.js';
import {
  CombatSimulation,
  TOWN_STATIONS,
  type CombatEvent,
  type CombatInput,
  type EnhanceSlotResult,
  type FeedDragonResult,
  type Phase2DemoKitOptions,
  type Phase3DebugStateOptions,
  type PlayerRuntimeState,
  type TownStationId,
} from '../combat';
import { PERF_BUDGETS, RARITY_RANK } from '../config/constants';
import type { BlindBoxRollResult } from '../loot';
import {
  DragonPetRenderer,
  DungeonMapRenderer,
  PaperDoll,
  VfxEngine,
  createGlowTextureAtlas,
  destroyGlowTextureAtlas,
  type GlowTextureAtlas,
} from '../render';
import type {
  DarkGoldSetId,
  DifficultyId,
  DungeonChapterId,
  EquipSlot,
  ItemInstance,
  RarityTier,
  UiSnapshot,
  Vec2,
  VfxQualityLevel,
} from '../types';
import { clamp, damp, randRange } from '../utils/math';
import { PerfMonitor } from '../utils/perf';
import { AudioSynth, type AudioState } from './AudioSynth';
import { InputManager } from './InputManager';
import {
  clearSavedGame,
  exportSaveCode as encodeSaveCode,
  importSaveCode as decodeSaveCode,
  loadFromStorage,
  saveToStorage,
} from './SaveManager';

export type TownModalKind = TownStationId | 'dragon';
export type VfxQualityOverride = VfxQualityLevel | 'auto';

export interface NearbyStationInfo {
  id: TownStationId;
  label: string;
}

export interface GameEngineCallbacks {
  onSnapshot: (snapshot: UiSnapshot) => void;
  onToggleEquipment?: () => void;
  onSetEquipmentOpen?: (open: boolean) => void;
  onOpenTownTab?: (tab: TownModalKind) => void;
  onSetSettingsOpen?: (open: boolean) => void;
  onNearbyStationChange?: (station: NearbyStationInfo | null) => void;
  onBlindBoxOpened?: (payload: {
    items: ItemInstance[];
    triggeredPity: boolean;
    count: 1 | 10;
  }) => void;
  onAudioStateChange?: (state: AudioState) => void;
  onSavedAtChange?: (timestamp: number | null) => void;
  onEscape?: () => void;
}

export interface DragonVaultQaBridge {
  getSnapshot: () => UiSnapshot;
  getPlayerState: () => PlayerRuntimeState;
  grantDemoKit: (opts?: Phase2DemoKitOptions) => UiSnapshot;
  setPhase3State: (opts: Phase3DebugStateOptions) => UiSnapshot;
  enterTown: () => void;
  enterDungeon: (chapterId?: DungeonChapterId, difficulty?: DifficultyId) => void;
  enterEndless: (floor?: number) => void;
  advanceEndlessFloor: () => void;
  enhanceSlot: (slot: EquipSlot, times?: 1 | 5) => EnhanceSlotResult;
  openBlindBox: (count: 1 | 10, targetSlot?: EquipSlot | null) => BlindBoxRollResult | null;
  craftDarkGoldPiece: (setId: DarkGoldSetId, slot: EquipSlot) => ItemInstance | null;
  feedDragonJunk: (maxRarity?: RarityTier) => FeedDragonResult;
  equipItem: (uid: string) => boolean;
  equipBestAll: () => number;
  triggerAwakening: () => boolean;
  triggerWeaponSkill: () => boolean;
  spawnTestLootBurst: () => void;
  openTownModal: (tab: TownModalKind | null) => void;
  setEquipmentModal: (open: boolean) => void;
  openSettingsModal: (open: boolean) => void;
  saveNow: () => boolean;
  exportSaveCode: () => string;
  importSaveCode: (code: string) => { ok: boolean; error?: string };
  resetSave: () => void;
  getAudioState: () => AudioState;
  setVfxQualityMode: (mode: VfxQualityOverride) => void;
}

declare global {
  interface Window {
    __DRAGON_VAULT_QA__?: DragonVaultQaBridge;
  }
}

const AUTO_SAVE_INTERVAL_SEC = 15;

/**
 * Main PixiJS v8 + CombatSimulation + PaperDoll + DragonPetRenderer + VfxEngine + AudioSynth + SaveManager controller.
 */
export class GameEngine {
  private readonly host: HTMLElement;
  private readonly callbacks: GameEngineCallbacks;

  private readonly sim: CombatSimulation;
  private readonly perfMonitor: PerfMonitor;
  private readonly audio: AudioSynth;

  private app: Application | null = null;
  private atlas: GlowTextureAtlas | null = null;
  private worldContainer: Container | null = null;
  private mapRenderer: DungeonMapRenderer | null = null;
  private paperDoll: PaperDoll | null = null;
  private dragonPetRenderer: DragonPetRenderer | null = null;
  private vfx: VfxEngine | null = null;
  private inputManager: InputManager | null = null;

  private initialized = false;
  private destroyed = false;
  private modalOpen = false;
  private lastNearbyStation: TownStationId | null = null;
  private qaBridgeRef: DragonVaultQaBridge | null = null;

  private vfxQualityMode: VfxQualityOverride = 'auto';
  private lastSavedAt: number | null = null;
  private autoSaveAccumSec = 0;

  // Timing, camera, shake & hitstop
  private elapsedSec = 0;
  private snapshotAccumMs = 0;
  private snapshotDirty = true;
  private hitstopTimer = 0;

  private camX = 0;
  private camY = 0;
  private cameraInitialized = false;

  private shakeIntensity = 0;
  private shakeTimer = 0;
  private shakeMaxDuration = 0.001;

  // Reusable zero-allocation scratch structures for 60FPS ticker
  private readonly combatInputScratch: CombatInput = {
    moveDir: { x: 0, y: 0 },
    manualAttackHeld: false,
    aimWorldPos: null,
  };
  private readonly aimWorldScratch: Vec2 = { x: 0, y: 0 };
  private readonly perfCountsScratch = {
    activeParticles: 0,
    activeEnemies: 0,
    activeLootBeams: 0,
    activeDamageNumbers: 0,
  };

  constructor(host: HTMLElement, callbacks: GameEngineCallbacks) {
    this.host = host;
    this.callbacks = callbacks;
    this.sim = new CombatSimulation('ch1_goblin_mine', 'normal', 'town');
    this.perfMonitor = new PerfMonitor(60);
    this.audio = new AudioSynth();

    // Auto-hydrate persisted LocalStorage save if present
    const saved = loadFromStorage();
    if (saved) {
      this.sim.loadSaveData(saved);
      this.lastSavedAt = saved.savedAt;
    }
  }

  /** Async PixiJS v8 boot with React StrictMode double-mount safety */
  async init(): Promise<void> {
    if (this.destroyed || this.initialized) {
      return;
    }

    const app = new Application();
    await app.init({
      resizeTo: this.host,
      antialias: true,
      backgroundColor: 0x0b0d14,
      preference: 'webgl',
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
    });

    // React StrictMode may call destroy() while app.init() is still resolving!
    if (this.destroyed) {
      try {
        app.destroy(true, { children: true });
      } catch {
        // Ignore teardown race errors on aborted init
      }
      return;
    }

    this.app = app;

    // Ensure host contains only our live canvas
    while (this.host.firstChild) {
      this.host.removeChild(this.host.firstChild);
    }
    this.host.appendChild(app.canvas);

    // Build procedural texture atlas & rendering subsystems
    const atlas = createGlowTextureAtlas();
    const worldContainer = new Container();
    worldContainer.label = 'world-root';

    const mapRenderer = new DungeonMapRenderer(atlas);
    const paperDoll = new PaperDoll(atlas);
    const dragonPetRenderer = new DragonPetRenderer(atlas);
    const vfx = new VfxEngine(atlas);

    // Mount world layers in exact 2.5D depth order
    worldContainer.addChild(
      mapRenderer.floorLayer,
      vfx.groundLayer,
      mapRenderer.lootLayer,
      mapRenderer.entityLayer,
      vfx.midLayer,
      vfx.topLayer,
    );

    // Place PaperDoll & DragonPetRenderer inside mapRenderer.entityLayer for seamless 2.5D Y-sorting!
    mapRenderer.entityLayer.addChild(paperDoll.container, dragonPetRenderer.container);

    // Mount world & screen-space vignette layer on PixiJS stage
    app.stage.addChild(worldContainer);
    app.stage.addChild(vfx.screenLayer);

    this.atlas = atlas;
    this.worldContainer = worldContainer;
    this.mapRenderer = mapRenderer;
    this.paperDoll = paperDoll;
    this.dragonPetRenderer = dragonPetRenderer;
    this.vfx = vfx;

    // Lazy-unlock Web Audio strictly on first real user gesture (zero autoplay warnings!)
    window.addEventListener('pointerdown', this.handleAudioGesture, { passive: true });
    window.addEventListener('keydown', this.handleAudioGesture, { passive: true });
    window.addEventListener('beforeunload', this.handleBeforeUnload);
    document.addEventListener('visibilitychange', this.handleVisibilitySave);

    // Attach unified InputManager
    this.inputManager = new InputManager(
      this.host,
      {
        onDodge: () => {
          this.triggerDodge();
        },
        onWeaponSkill: () => {
          this.triggerWeaponSkill();
        },
        onAwakening: () => {
          this.triggerAwakening();
        },
        onToggleAutoAttack: () => {
          this.toggleAutoAttack();
        },
        onToggleEquipment: () => {
          this.callbacks.onToggleEquipment?.();
        },
        onQuickEquip: () => {
          this.quickEquipBestUpgrade();
        },
        onInteract: () => {
          if (this.lastNearbyStation) {
            this.callbacks.onOpenTownTab?.(this.lastNearbyStation);
          }
        },
        onEscape: () => {
          this.callbacks.onEscape?.();
        },
      },
      (sx, sy) => ({
        x: sx - (this.worldContainer?.x ?? 0),
        y: sy - (this.worldContainer?.y ?? 0),
      }),
    );

    this.inputManager.setUiBlocked(this.modalOpen);
    this.sim.setPaused(this.modalOpen);

    // Drain bootstrap events (room_changed & loadout_changed) silently so boot plays zero stray audio
    this.consumeCombatEvents(true);

    // Sync initial hero, dragon pet & camera immediately
    const room = this.sim.getCurrentRoom();
    const player = this.sim.getPlayerState();
    paperDoll.container.position.set(player.x, player.y);
    paperDoll.container.zIndex = player.y;
    paperDoll.setFacing(player.facing);
    dragonPetRenderer.sync(this.sim.getDragonPet(), 0, 0);
    this.snapCameraToPlayer();

    // Sync first visual frame so there is no empty flash
    mapRenderer.syncEnemies(this.sim.getEnemies(), 0, 0);
    mapRenderer.syncLootDrops(this.sim.getLootDrops(), 0);
    mapRenderer.update(0, 0, room.cleared);

    this.initialized = true;
    this.installQaBridge();
    this.callbacks.onAudioStateChange?.(this.audio.getState());
    this.callbacks.onSavedAtChange?.(this.lastSavedAt);
    this.pushUiSnapshot();

    app.ticker.add(this.handleTick);
  }

  /** Cleanly stops ticker, detaches listeners, and releases all PixiJS GPU & audio resources */
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;

    window.removeEventListener('pointerdown', this.handleAudioGesture);
    window.removeEventListener('keydown', this.handleAudioGesture);
    window.removeEventListener('beforeunload', this.handleBeforeUnload);
    document.removeEventListener('visibilitychange', this.handleVisibilitySave);

    if (typeof window !== 'undefined' && window.__DRAGON_VAULT_QA__ === this.qaBridgeRef) {
      delete window.__DRAGON_VAULT_QA__;
    }
    this.qaBridgeRef = null;

    if (this.inputManager) {
      this.inputManager.destroy();
      this.inputManager = null;
    }

    if (this.app) {
      this.app.ticker.remove(this.handleTick);
    }

    if (this.paperDoll) {
      this.paperDoll.container.removeFromParent();
      this.paperDoll.destroy();
      this.paperDoll = null;
    }

    if (this.dragonPetRenderer) {
      this.dragonPetRenderer.container.removeFromParent();
      this.dragonPetRenderer.destroy();
      this.dragonPetRenderer = null;
    }

    if (this.vfx) {
      this.vfx.destroy();
      this.vfx = null;
    }

    if (this.mapRenderer) {
      this.mapRenderer.destroy();
      this.mapRenderer = null;
    }

    if (this.atlas) {
      destroyGlowTextureAtlas(this.atlas);
      this.atlas = null;
    }

    this.audio.destroy();

    if (this.app) {
      const canvas = this.app.canvas;
      try {
        this.app.destroy(true, { children: true });
      } catch {
        // Guard against double-destroy inside dev HMR / StrictMode
      }
      if (canvas && canvas.parentElement === this.host) {
        this.host.removeChild(canvas);
      }
      this.app = null;
    }

    this.worldContainer = null;
    this.initialized = false;
  }

  /* ==========================================================================
   * AUDIO, VFX QUALITY & SAVE MANAGEMENT API
   * ========================================================================== */

  getAudioState(): AudioState {
    return this.audio.getState();
  }

  setAudioMuted(muted: boolean): void {
    this.audio.unlock();
    this.audio.setMuted(muted);
    this.callbacks.onAudioStateChange?.(this.audio.getState());
  }

  toggleAudioMute(): void {
    this.setAudioMuted(!this.audio.getState().muted);
  }

  setAudioVolume(volume: number): void {
    this.audio.unlock();
    this.audio.setVolume(volume);
    this.callbacks.onAudioStateChange?.(this.audio.getState());
  }

  testAudio(): void {
    this.audio.playTestChime();
    this.callbacks.onAudioStateChange?.(this.audio.getState());
  }

  setVfxQualityMode(mode: VfxQualityOverride): void {
    this.vfxQualityMode = mode;
    this.perfMonitor.setQualityMode(mode);
    this.pushUiSnapshot();
  }

  getVfxQualityMode(): VfxQualityOverride {
    return this.vfxQualityMode;
  }

  saveNow(): boolean {
    const ok = saveToStorage(this.sim.exportSaveData());
    if (ok) {
      this.lastSavedAt = Date.now();
      this.autoSaveAccumSec = 0;
      this.callbacks.onSavedAtChange?.(this.lastSavedAt);
    }
    return ok;
  }

  exportSaveCode(): string {
    return encodeSaveCode(this.sim.exportSaveData());
  }

  importSaveCode(code: string): { ok: boolean; error?: string } {
    const decoded = decodeSaveCode(code);
    if (!decoded.ok) {
      return { ok: false, error: decoded.error };
    }
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.shakeTimer = 0;
    this.vfx?.clear();
    this.sim.loadSaveData(decoded.data);
    this.consumeCombatEvents(true);
    this.dragonPetRenderer?.sync(this.sim.getDragonPet(), 0, this.elapsedSec);
    this.snapCameraToPlayer();
    this.saveNow();
    this.pushUiSnapshot();
    return { ok: true };
  }

  resetSaveData(): void {
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.shakeTimer = 0;
    this.vfx?.clear();
    clearSavedGame();
    this.sim.resetSaveData();
    this.consumeCombatEvents(true);
    this.dragonPetRenderer?.sync(this.sim.getDragonPet(), 0, this.elapsedSec);
    this.snapCameraToPlayer();
    this.lastSavedAt = null;
    this.callbacks.onSavedAtChange?.(null);
    this.pushUiSnapshot();
  }

  /* ==========================================================================
   * PUBLIC UI, TOWN HUB, ENDLESS ABYSS & GAMEPLAY ACTION API
   * ========================================================================== */

  setModalOpen(open: boolean): void {
    this.modalOpen = open;
    this.inputManager?.setUiBlocked(open);
    this.sim.setPaused(open);
    this.pushUiSnapshot();
  }

  enterTown(): void {
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.shakeTimer = 0;
    this.vfx?.clear();
    this.sim.enterTown();
    this.consumeCombatEvents();
    this.snapCameraToPlayer();
    this.saveNow();
    this.pushUiSnapshot();
  }

  enterDungeon(chapterId?: DungeonChapterId, difficulty?: DifficultyId): void {
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.shakeTimer = 0;
    this.vfx?.clear();
    this.sim.enterDungeon(chapterId, difficulty);
    this.consumeCombatEvents();
    this.snapCameraToPlayer();
    this.pushUiSnapshot();
  }

  enterEndless(startFloor = 1): void {
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.shakeTimer = 0;
    this.vfx?.clear();
    this.sim.enterEndless(startFloor);
    this.consumeCombatEvents();
    this.snapCameraToPlayer();
    this.pushUiSnapshot();
  }

  advanceEndlessFloor(): void {
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.shakeTimer = 0;
    this.vfx?.clear();
    this.sim.advanceEndlessFloor();
    this.consumeCombatEvents();
    this.snapCameraToPlayer();
    this.saveNow();
    this.pushUiSnapshot();
  }

  restartDungeon(chapterId?: DungeonChapterId, difficulty?: DifficultyId): void {
    this.enterDungeon(chapterId, difficulty);
  }

  enhanceSlot(slot: EquipSlot, times: 1 | 5 = 1): EnhanceSlotResult {
    const result = this.sim.enhanceSlot(slot, times);
    if (result.upgraded > 0) {
      this.consumeCombatEvents();
      this.saveNow();
      this.pushUiSnapshot();
    }
    return result;
  }

  openBlindBox(
    count: 1 | 10,
    targetSlot?: EquipSlot | null,
  ): BlindBoxRollResult | null {
    const result = this.sim.openBlindBox(count, targetSlot ?? null);
    if (result) {
      this.consumeCombatEvents();
      this.saveNow();
      this.pushUiSnapshot();
    }
    return result;
  }

  craftDarkGoldPiece(setId: DarkGoldSetId, slot: EquipSlot): ItemInstance | null {
    const item = this.sim.craftDarkGoldPiece(setId, slot);
    if (item) {
      this.consumeCombatEvents();
      this.saveNow();
      this.pushUiSnapshot();
    }
    return item;
  }

  feedItemToDragon(uid: string): FeedDragonResult {
    const res = this.sim.feedItemToDragon(uid);
    if (res.count > 0) {
      this.consumeCombatEvents();
      this.saveNow();
      this.pushUiSnapshot();
    }
    return res;
  }

  feedDragonJunk(maxRarity: RarityTier = 'blue'): FeedDragonResult {
    const res = this.sim.feedDragonJunk(maxRarity);
    if (res.count > 0) {
      this.consumeCombatEvents();
      this.saveNow();
      this.pushUiSnapshot();
    }
    return res;
  }

  equipItem(uid: string): boolean {
    const changed = this.sim.equipItem(uid);
    if (changed) {
      this.consumeCombatEvents();
      this.saveNow();
      this.pushUiSnapshot();
    }
    return changed;
  }

  unequipSlot(slot: EquipSlot): boolean {
    const changed = this.sim.unequipSlot(slot);
    if (changed) {
      this.consumeCombatEvents();
      this.saveNow();
      this.pushUiSnapshot();
    }
    return changed;
  }

  equipBestAll(): number {
    const count = this.sim.equipBestAll();
    if (count > 0) {
      this.consumeCombatEvents();
      this.saveNow();
      this.pushUiSnapshot();
    }
    return count;
  }

  quickEquipBestUpgrade(): boolean {
    const changed = this.sim.quickEquipBestUpgrade();
    if (changed) {
      this.consumeCombatEvents();
      this.saveNow();
      this.pushUiSnapshot();
    }
    return changed;
  }

  salvageItem(uid: string): boolean {
    const changed = this.sim.salvageItem(uid);
    if (changed) {
      this.consumeCombatEvents();
      this.saveNow();
      this.pushUiSnapshot();
    }
    return changed;
  }

  salvageBelowRarity(maxRarity: RarityTier): number {
    const count = this.sim.salvageBelowRarity(maxRarity);
    if (count > 0) {
      this.consumeCombatEvents();
      this.saveNow();
      this.pushUiSnapshot();
    }
    return count;
  }

  setAutoAttack(enabled: boolean): void {
    this.sim.setAutoAttack(enabled);
    this.saveNow();
    this.pushUiSnapshot();
  }

  toggleAutoAttack(): void {
    const current = this.sim.buildUiSnapshot(this.perfMonitor.getMetrics()).autoAttackEnabled;
    this.setAutoAttack(!current);
  }

  setAutoSkillQ(enabled: boolean): void {
    this.sim.setAutoSkillQ(enabled);
    this.saveNow();
    this.pushUiSnapshot();
  }

  toggleAutoSkillQ(): void {
    const current = this.sim.buildUiSnapshot(this.perfMonitor.getMetrics()).autoSkillQEnabled;
    this.setAutoSkillQ(!current);
  }

  setAutoFilterRarity(rarity: RarityTier | null): void {
    this.sim.setAutoFilterRarity(rarity);
    this.saveNow();
    this.pushUiSnapshot();
  }

  triggerDodge(): boolean {
    const input = this.inputManager?.getState();
    const ok = this.sim.triggerDodge(input?.moveDir);
    if (ok) {
      this.audio.playDodge();
      this.consumeCombatEvents();
      this.pushUiSnapshot();
    }
    return ok;
  }

  triggerWeaponSkill(): boolean {
    const input = this.inputManager?.getState();
    const aim = input && input.hasMouseMoved ? input.aimWorldPos : null;
    const ok = this.sim.triggerWeaponSkill(aim);
    if (ok) {
      this.consumeCombatEvents();
      this.pushUiSnapshot();
    }
    return ok;
  }

  triggerAwakening(): boolean {
    const ok = this.sim.triggerAwakening();
    if (ok) {
      this.consumeCombatEvents();
      this.pushUiSnapshot();
    }
    return ok;
  }

  spawnTestLootBurst(): void {
    this.sim.spawnTestLootBurst();
    this.consumeCombatEvents();
    this.pushUiSnapshot();
  }

  /* ==========================================================================
   * 60FPS MAIN TICKER LOOP
   * ========================================================================== */

  private readonly handleTick = (ticker: Ticker): void => {
    if (
      this.destroyed ||
      !this.app ||
      !this.mapRenderer ||
      !this.paperDoll ||
      !this.dragonPetRenderer ||
      !this.vfx ||
      !this.worldContainer
    ) {
      return;
    }

    const rawDeltaMs = ticker.deltaMS;
    const dt = Math.min(rawDeltaMs * 0.001, PERF_BUDGETS.MAX_DELTA_SEC);
    this.elapsedSec += dt;

    // 1. Poll input into zero-allocation scratch struct
    if (this.inputManager) {
      const input = this.inputManager.getState();
      this.combatInputScratch.moveDir.x = input.moveDir.x;
      this.combatInputScratch.moveDir.y = input.moveDir.y;
      this.combatInputScratch.manualAttackHeld = input.manualAttackHeld;
      if (input.hasMouseMoved) {
        this.aimWorldScratch.x = input.aimWorldPos.x;
        this.aimWorldScratch.y = input.aimWorldPos.y;
        this.combatInputScratch.aimWorldPos = this.aimWorldScratch;
      } else {
        this.combatInputScratch.aimWorldPos = null;
      }
    }

    // 2. Step simulation (honoring short impact hitstop freeze frames)
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
    } else {
      this.sim.update(dt, this.combatInputScratch);
    }

    // 3. Consume & dispatch all structured CombatEvents to VfxEngine, PaperDoll, DragonPet & AudioSynth
    this.consumeCombatEvents();

    // 4. Sync PaperDoll, DragonPet, DungeonMap, Projectiles, OrbitSwords & VFX
    const player = this.sim.getPlayerState();
    const room = this.sim.getCurrentRoom();
    const enemies = this.sim.getEnemies();
    const drops = this.sim.getLootDrops();

    this.paperDoll.container.position.set(player.x, player.y);
    this.paperDoll.container.zIndex = player.y;
    this.paperDoll.container.alpha = player.isDodging ? 0.62 : 1.0;
    this.paperDoll.setFacing(player.facing);
    this.paperDoll.setBladeScale(player.bladeScale);
    this.paperDoll.update(
      dt,
      !this.modalOpen && player.isMoving,
      this.elapsedSec,
      player.awakeningActive,
    );

    const visualDt = this.modalOpen ? 0 : dt;
    this.dragonPetRenderer.sync(this.sim.getDragonPet(), visualDt, this.elapsedSec);

    if (player.awakeningActive) {
      this.vfx.updateAwakeningAnchor(player.x, player.y, player.aimAngle);
    }

    // Sync Town station proximity highlight & [F] prompt
    const nearbyStation =
      player.mode === 'town' ? this.sim.getNearbyTownStation(TOWN_STATIONS) : null;
    this.mapRenderer.setHighlightedTownStation(nearbyStation);
    if (nearbyStation !== this.lastNearbyStation) {
      this.lastNearbyStation = nearbyStation;
      const stationMeta = nearbyStation
        ? TOWN_STATIONS.find((s) => s.id === nearbyStation)
        : null;
      this.callbacks.onNearbyStationChange?.(
        stationMeta ? { id: stationMeta.id, label: stationMeta.label } : null,
      );
    }

    this.mapRenderer.syncEnemies(enemies, visualDt, this.elapsedSec);
    this.mapRenderer.syncLootDrops(drops, this.elapsedSec);
    this.mapRenderer.update(dt, this.elapsedSec, room.cleared);

    this.vfx.syncProjectiles(this.sim.getProjectiles(), visualDt);
    this.vfx.syncOrbitSwords(this.sim.getOrbitSwords());

    const budget = this.perfMonitor.getBudget();
    this.vfx.update(
      this.modalOpen ? dt * 0.25 : dt,
      budget,
      this.app.screen.width,
      this.app.screen.height,
    );

    // 5. Smooth camera follow & damped screen shake
    this.updateCamera(dt, player.x, player.y, room.width, room.height);

    // 6. Record rolling performance telemetry (zero GC)
    const vfxMetrics = this.vfx.getMetrics();
    this.perfCountsScratch.activeParticles = vfxMetrics.activeParticles;
    this.perfCountsScratch.activeEnemies = enemies.length;
    this.perfCountsScratch.activeLootBeams = this.mapRenderer.getActiveLootBeamCount();
    this.perfCountsScratch.activeDamageNumbers = vfxMetrics.activeDamageNumbers;
    this.perfMonitor.recordFrame(rawDeltaMs, this.perfCountsScratch);

    // 7. Periodic 15s auto-save guard
    this.autoSaveAccumSec += dt;
    if (this.autoSaveAccumSec >= AUTO_SAVE_INTERVAL_SEC) {
      this.saveNow();
    }

    // 8. Throttled ~10Hz HUD snapshot push (+ immediate flush on discrete events)
    this.snapshotAccumMs += rawDeltaMs;
    if (this.snapshotDirty || this.snapshotAccumMs >= PERF_BUDGETS.UI_SNAPSHOT_INTERVAL_MS) {
      this.snapshotAccumMs = 0;
      this.snapshotDirty = false;
      this.pushUiSnapshot();
    }
  };

  /* ==========================================================================
   * COMBAT EVENT DISPATCH (VFX + PAPER DOLL + AUDIO + AUTO-SAVE)
   * ========================================================================== */

  private consumeCombatEvents(silent = false): void {
    const events: CombatEvent[] = this.sim.drainEvents();
    if (events.length === 0) return;

    const vfx = this.vfx;
    const doll = this.paperDoll;
    const dragon = this.dragonPetRenderer;
    const map = this.mapRenderer;
    const budget = this.perfMonitor.getBudget();
    let shouldSave = false;

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      switch (ev.type) {
        case 'slash_arc': {
          doll?.triggerSwing(
            ev.angle,
            ev.archetype,
            ev.durationSec,
            ev.bladeScale,
          );
          vfx?.spawnSlashArc(
            ev.x,
            ev.y,
            ev.angle,
            ev.radius,
            ev.arcDeg,
            ev.color,
            ev.width,
            ev.isDouble,
          );
          if (!silent) {
            this.audio.playWeaponSwing(ev.archetype);
          }
          break;
        }
        case 'hit_sparks': {
          const scaledCount = this.perfMonitor.scaleParticleCount(ev.count, 'normal');
          vfx?.spawnHitSparks(ev.x, ev.y, ev.color, scaledCount);
          break;
        }
        case 'chain_lightning': {
          vfx?.spawnChainLightning(ev.points, ev.color);
          if (!silent) {
            this.audio.playLightning();
          }
          break;
        }
        case 'meteor': {
          vfx?.spawnMeteor(ev.x, ev.y, ev.radius, ev.color);
          if (!silent) {
            this.audio.playExplosion();
          }
          break;
        }
        case 'frost_nova': {
          vfx?.spawnFrostNova(ev.x, ev.y, ev.radius);
          break;
        }
        case 'explosion': {
          vfx?.spawnExplosion(ev.x, ev.y, ev.radius, ev.color);
          if (!silent) {
            this.audio.playExplosion();
          }
          break;
        }
        case 'damage_number': {
          vfx?.spawnDamageNumber(ev.x, ev.y, ev.text, ev.kind, ev.color, ev.scale);
          if (!silent) {
            if (ev.kind === 'crit' || ev.kind === 'mega_crit') {
              this.audio.playHit(true);
            } else if (ev.kind === 'normal') {
              this.audio.playHit(false);
            }
          }
          break;
        }
        case 'footprint': {
          if (budget.enableFootprints) {
            vfx?.spawnFootprint(ev.x, ev.y, ev.kind);
          }
          break;
        }
        case 'loot_dropped': {
          if (!silent) {
            this.audio.playLootDrop(ev.rarity);
          }
          break;
        }
        case 'epic_drop_flash': {
          if (budget.enableScreenFlash) {
            vfx?.spawnEpicDropFlash(ev.color);
          }
          if (!silent) {
            this.audio.playLootDrop(ev.rarity);
          }
          this.snapshotDirty = true;
          break;
        }
        case 'awakening_burst': {
          vfx?.spawnAwakeningBurst(ev.x, ev.y, ev.color);
          if (!silent) {
            this.audio.playAwakening();
          }
          this.snapshotDirty = true;
          break;
        }
        case 'set_awakening_vfx': {
          if (ev.setId) {
            vfx?.spawnSetAwakeningVfx(ev.setId, ev.x, ev.y, ev.angle, ev.roomW, ev.roomH);
          }
          this.snapshotDirty = true;
          break;
        }
        case 'dragon_breath': {
          vfx?.spawnDragonBreath(ev.x, ev.y, ev.angle, ev.stage);
          if (!silent) {
            this.audio.playDragonBreath(ev.stage);
          }
          break;
        }
        case 'dragon_evolved': {
          vfx?.spawnEvolutionBurst(ev.x, ev.y);
          dragon?.triggerEvolutionFlash();
          if (!silent) {
            this.audio.playDragonEvolved();
          }
          shouldSave = true;
          this.snapshotDirty = true;
          break;
        }
        case 'blindbox_opened': {
          this.callbacks.onBlindBoxOpened?.({
            items: ev.items,
            triggeredPity: ev.triggeredPity,
            count: ev.count,
          });
          if (!silent) {
            let bestRarity: RarityTier = 'blue';
            for (let j = 0; j < ev.items.length; j++) {
              if (RARITY_RANK[ev.items[j].rarity] > RARITY_RANK[bestRarity]) {
                bestRarity = ev.items[j].rarity;
              }
            }
            this.audio.playBlindBoxReveal(bestRarity);
          }
          this.snapshotDirty = true;
          break;
        }
        case 'slot_enhanced': {
          if (!silent) {
            this.audio.playEnhanceClang();
          }
          this.snapshotDirty = true;
          break;
        }
        case 'chest_opened': {
          map?.setTreasureChestOpened(true);
          vfx?.spawnChestOpenBurst(ev.x, ev.y);
          if (!silent) {
            this.audio.playChestOpened();
          }
          shouldSave = true;
          this.snapshotDirty = true;
          break;
        }
        case 'boss_spawned': {
          if (!silent) {
            this.audio.playBossSpawn();
          }
          this.snapshotDirty = true;
          break;
        }
        case 'chapter_unlocked':
        case 'endless_floor_cleared': {
          if (!silent) {
            this.audio.playDragonEvolved();
          }
          shouldSave = true;
          this.snapshotDirty = true;
          break;
        }
        case 'screen_shake': {
          if (ev.intensity >= this.shakeIntensity || this.shakeTimer <= 0) {
            this.shakeIntensity = Math.max(this.shakeIntensity, ev.intensity);
            this.shakeTimer = Math.max(this.shakeTimer, ev.duration);
            this.shakeMaxDuration = Math.max(this.shakeTimer, 0.05);
          }
          break;
        }
        case 'hitstop': {
          this.hitstopTimer = Math.max(this.hitstopTimer, clamp(ev.duration, 0, 0.055));
          break;
        }
        case 'room_changed': {
          const room = this.sim.getCurrentRoom();
          const endlessFloorNum =
            room.type === 'endless_arena'
              ? this.sim.buildUiSnapshot(this.perfMonitor.getMetrics()).endlessFloor
              : undefined;
          map?.loadRoom(
            room,
            ev.chapterId,
            room.type === 'town' ? TOWN_STATIONS : undefined,
            endlessFloorNum,
          );
          vfx?.clear();
          this.snapCameraToPlayer();
          this.snapshotDirty = true;
          break;
        }
        case 'loot_picked': {
          this.snapshotDirty = true;
          break;
        }
        case 'loadout_changed': {
          // 0ms real-time Paper Doll update on dungeon hero!
          doll?.setLoadout(ev.equipment, ev.activeSets);
          this.snapshotDirty = true;
          break;
        }
      }
    }

    if (shouldSave && !silent) {
      this.saveNow();
    }
  }

  /* ==========================================================================
   * LIFECYCLE HANDLERS, CAMERA, QA BRIDGE & UI SNAPSHOT
   * ========================================================================== */

  private readonly handleAudioGesture = (): void => {
    const wasUnlocked = this.audio.getState().unlocked;
    this.audio.unlock();
    if (!wasUnlocked) {
      this.callbacks.onAudioStateChange?.(this.audio.getState());
    }
  };

  private readonly handleBeforeUnload = (): void => {
    if (!this.destroyed) {
      saveToStorage(this.sim.exportSaveData());
    }
  };

  private readonly handleVisibilitySave = (): void => {
    if (document.hidden && !this.destroyed) {
      this.saveNow();
    }
  };

  private installQaBridge(): void {
    if (typeof window === 'undefined') return;
    const bridge: DragonVaultQaBridge = {
      getSnapshot: () => this.sim.buildUiSnapshot(this.perfMonitor.getMetrics()),
      getPlayerState: () => this.sim.getPlayerState(),
      grantDemoKit: (opts) => {
        this.sim.debugGrantPhase2DemoKit(opts);
        this.consumeCombatEvents();
        this.dragonPetRenderer?.sync(this.sim.getDragonPet(), 0, this.elapsedSec);
        this.pushUiSnapshot();
        return this.sim.buildUiSnapshot(this.perfMonitor.getMetrics());
      },
      setPhase3State: (opts) => {
        this.sim.debugSetPhase3State(opts);
        this.consumeCombatEvents();
        this.dragonPetRenderer?.sync(this.sim.getDragonPet(), 0, this.elapsedSec);
        this.snapCameraToPlayer();
        this.pushUiSnapshot();
        return this.sim.buildUiSnapshot(this.perfMonitor.getMetrics());
      },
      enterTown: () => this.enterTown(),
      enterDungeon: (ch, diff) => this.enterDungeon(ch, diff),
      enterEndless: (floor) => this.enterEndless(floor),
      advanceEndlessFloor: () => this.advanceEndlessFloor(),
      enhanceSlot: (slot, times = 1) => this.enhanceSlot(slot, times),
      openBlindBox: (count, targetSlot) => this.openBlindBox(count, targetSlot),
      craftDarkGoldPiece: (setId, slot) => this.craftDarkGoldPiece(setId, slot),
      feedDragonJunk: (maxRarity) => this.feedDragonJunk(maxRarity),
      equipItem: (uid) => this.equipItem(uid),
      equipBestAll: () => this.equipBestAll(),
      triggerAwakening: () => this.triggerAwakening(),
      triggerWeaponSkill: () => this.triggerWeaponSkill(),
      spawnTestLootBurst: () => this.spawnTestLootBurst(),
      openTownModal: (tab) => {
        if (tab) {
          this.callbacks.onOpenTownTab?.(tab);
        } else {
          this.callbacks.onEscape?.();
        }
      },
      setEquipmentModal: (open) => {
        if (this.callbacks.onSetEquipmentOpen) {
          this.callbacks.onSetEquipmentOpen(open);
        } else if (open) {
          this.callbacks.onToggleEquipment?.();
        } else {
          this.callbacks.onEscape?.();
        }
      },
      openSettingsModal: (open) => {
        this.callbacks.onSetSettingsOpen?.(open);
      },
      saveNow: () => this.saveNow(),
      exportSaveCode: () => this.exportSaveCode(),
      importSaveCode: (code) => this.importSaveCode(code),
      resetSave: () => this.resetSaveData(),
      getAudioState: () => this.getAudioState(),
      setVfxQualityMode: (mode) => this.setVfxQualityMode(mode),
    };
    this.qaBridgeRef = bridge;
    window.__DRAGON_VAULT_QA__ = bridge;
  }

  private snapCameraToPlayer(): void {
    if (!this.app || !this.worldContainer) return;
    const player = this.sim.getPlayerState();
    const room = this.sim.getCurrentRoom();
    const target = this.computeCameraTarget(
      player.x,
      player.y,
      room.width,
      room.height,
      this.app.screen.width,
      this.app.screen.height,
    );
    this.camX = target.x;
    this.camY = target.y;
    this.cameraInitialized = true;
    this.worldContainer.position.set(
      Math.round(this.app.screen.width * 0.5 - this.camX),
      Math.round(this.app.screen.height * 0.5 - this.camY),
    );
  }

  private computeCameraTarget(
    px: number,
    py: number,
    roomW: number,
    roomH: number,
    viewW: number,
    viewH: number,
  ): Vec2 {
    const padX = 76;
    const padY = 64;
    let tx: number;
    let ty: number;

    if (roomW + padX * 2 <= viewW) {
      tx = roomW * 0.5;
    } else {
      const minX = viewW * 0.5 - padX;
      const maxX = roomW - viewW * 0.5 + padX;
      tx = clamp(px, minX, maxX);
    }

    if (roomH + padY * 2 <= viewH) {
      ty = roomH * 0.5;
    } else {
      const minY = viewH * 0.5 - padY;
      const maxY = roomH - viewH * 0.5 + padY;
      ty = clamp(py, minY, maxY);
    }

    return { x: tx, y: ty };
  }

  private updateCamera(
    dt: number,
    playerX: number,
    playerY: number,
    roomW: number,
    roomH: number,
  ): void {
    if (!this.app || !this.worldContainer) return;
    const viewW = this.app.screen.width;
    const viewH = this.app.screen.height;
    const target = this.computeCameraTarget(playerX, playerY, roomW, roomH, viewW, viewH);

    if (!this.cameraInitialized) {
      this.camX = target.x;
      this.camY = target.y;
      this.cameraInitialized = true;
    } else {
      this.camX = damp(this.camX, target.x, 9.5, dt);
      this.camY = damp(this.camY, target.y, 9.5, dt);
    }

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const decay = this.shakeTimer / Math.max(0.05, this.shakeMaxDuration);
      const amp = this.shakeIntensity * decay;
      shakeX = randRange(-amp, amp);
      shakeY = randRange(-amp, amp);
      if (this.shakeTimer <= 0) {
        this.shakeIntensity = 0;
      }
    }

    this.worldContainer.position.set(
      Math.round(viewW * 0.5 - this.camX + shakeX),
      Math.round(viewH * 0.5 - this.camY + shakeY),
    );
  }

  private pushUiSnapshot(): void {
    if (this.destroyed) return;
    const metrics = this.perfMonitor.getMetrics();
    const snapshot = this.sim.buildUiSnapshot(metrics);
    this.callbacks.onSnapshot(snapshot);
  }
}
