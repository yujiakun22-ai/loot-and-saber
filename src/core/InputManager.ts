import type { Vec2 } from '../types';

export interface InputState {
  /** Normalized 8-directional movement vector (magnitude 0 or 1) */
  moveDir: Vec2;
  /** Latest pointer coordinates in world space */
  aimWorldPos: Vec2;
  /** Latest pointer coordinates in viewport/host space */
  mouseScreenPos: Vec2;
  /** True while left mouse button (on canvas) or J key is held */
  manualAttackHeld: boolean;
  /** True once the pointer has moved over the game canvas at least once */
  hasMouseMoved: boolean;
}

export interface InputCallbacks {
  onDodge?: () => void;
  onWeaponSkill?: () => void;
  onAwakening?: () => void;
  onToggleAutoAttack?: () => void;
  onToggleEquipment?: () => void;
  onQuickEquip?: () => void;
  onInteract?: () => void;
  onEscape?: () => void;
}

type ScreenToWorldFn = (screenX: number, screenY: number) => Vec2;

function isTextInputTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

function isUiControlTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return Boolean(
    target.closest(
      'button, a, input, select, textarea, [role="button"], [data-ui-interactive="true"]',
    ),
  );
}

/**
 * Unified keyboard & mouse input manager for 《龙窟光刃：跨界打宝录》.
 *
 * Controls:
 * - WASD / Arrow Keys: 8-direction movement
 * - Left Click Hold / J: Manual attack aimed toward cursor (+10% attack speed bonus)
 * - Right Click / Shift: Swift Dodge dash (i-frames)
 * - Q: Weapon Skill
 * - Space / R: Dark Gold Awakening Ultimate
 * - T: Toggle Auto-Attack
 * - B / I: Toggle Equipment & Inventory Modal
 * - E: Quick-Equip highest upgrade in bag
 * - Escape: Close active modal
 */
export class InputManager {
  private readonly host: HTMLElement;
  private readonly callbacks: InputCallbacks;
  private screenToWorld: ScreenToWorldFn;

  private readonly keysDown = new Set<string>();
  private leftMouseHeld = false;
  private uiBlocked = false;
  private attached = false;

  private readonly mouseScreenPos: Vec2 = { x: 0, y: 0 };
  private readonly aimWorldPos: Vec2 = { x: 0, y: 0 };
  private readonly moveDir: Vec2 = { x: 0, y: 0 };
  private hasMouseMoved = false;

  private readonly stateSnapshot: InputState = {
    moveDir: this.moveDir,
    aimWorldPos: this.aimWorldPos,
    mouseScreenPos: this.mouseScreenPos,
    manualAttackHeld: false,
    hasMouseMoved: false,
  };

  constructor(
    host: HTMLElement,
    callbacks: InputCallbacks = {},
    screenToWorld?: ScreenToWorldFn,
  ) {
    this.host = host;
    this.callbacks = callbacks;
    this.screenToWorld = screenToWorld ?? ((x, y) => ({ x, y }));
    this.attach();
  }

  setScreenToWorld(fn: ScreenToWorldFn): void {
    this.screenToWorld = fn;
  }

  /**
   * When true (e.g. Equipment Modal is open), gameplay movement, mouse attacks,
   * and combat hotkeys are cleanly ignored while B / I / Escape remain active.
   */
  setUiBlocked(blocked: boolean): void {
    if (this.uiBlocked === blocked) return;
    this.uiBlocked = blocked;
    if (blocked) {
      this.clearHeldInputs();
    }
  }

  isUiBlocked(): boolean {
    return this.uiBlocked;
  }

  clearHeldInputs(): void {
    this.keysDown.clear();
    this.leftMouseHeld = false;
    this.moveDir.x = 0;
    this.moveDir.y = 0;
  }

  /**
   * Poll current continuous input state once per simulation tick.
   * Re-projects mouse screen coordinates to world space so camera motion
   * never leaves aim stale.
   */
  getState(): Readonly<InputState> {
    if (this.uiBlocked) {
      this.moveDir.x = 0;
      this.moveDir.y = 0;
      this.stateSnapshot.manualAttackHeld = false;
    } else {
      let mx = 0;
      let my = 0;
      if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) mx -= 1;
      if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) mx += 1;
      if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) my -= 1;
      if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) my += 1;

      if (mx !== 0 && my !== 0) {
        const inv = Math.SQRT1_2;
        mx *= inv;
        my *= inv;
      }
      this.moveDir.x = mx;
      this.moveDir.y = my;
      this.stateSnapshot.manualAttackHeld =
        this.leftMouseHeld || this.keysDown.has('KeyJ');
    }

    if (this.hasMouseMoved) {
      const world = this.screenToWorld(this.mouseScreenPos.x, this.mouseScreenPos.y);
      this.aimWorldPos.x = world.x;
      this.aimWorldPos.y = world.y;
    }

    this.stateSnapshot.hasMouseMoved = this.hasMouseMoved;
    return this.stateSnapshot;
  }

  destroy(): void {
    if (!this.attached) return;
    this.attached = false;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);

    this.host.removeEventListener('pointermove', this.handlePointerMove);
    this.host.removeEventListener('pointerdown', this.handlePointerDown);
    this.host.removeEventListener('contextmenu', this.handleContextMenu);
    this.clearHeldInputs();
  }

  private attach(): void {
    if (this.attached) return;
    this.attached = true;

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    this.host.addEventListener('pointermove', this.handlePointerMove);
    this.host.addEventListener('pointerdown', this.handlePointerDown);
    this.host.addEventListener('contextmenu', this.handleContextMenu);
  }

  private updateMouseFromEvent(e: PointerEvent): void {
    const rect = this.host.getBoundingClientRect();
    this.mouseScreenPos.x = e.clientX - rect.left;
    this.mouseScreenPos.y = e.clientY - rect.top;
    this.hasMouseMoved = true;

    const world = this.screenToWorld(this.mouseScreenPos.x, this.mouseScreenPos.y);
    this.aimWorldPos.x = world.x;
    this.aimWorldPos.y = world.y;
  }

  private readonly handlePointerMove = (e: PointerEvent): void => {
    this.updateMouseFromEvent(e);
  };

  private readonly handlePointerDown = (e: PointerEvent): void => {
    if (this.uiBlocked || isUiControlTarget(e.target)) {
      return;
    }
    this.updateMouseFromEvent(e);

    if (e.button === 0) {
      this.leftMouseHeld = true;
    } else if (e.button === 2) {
      e.preventDefault();
      this.callbacks.onDodge?.();
    }
  };

  private readonly handlePointerUp = (e: PointerEvent): void => {
    if (e.button === 0) {
      this.leftMouseHeld = false;
    }
  };

  private readonly handleContextMenu = (e: MouseEvent): void => {
    if (!this.uiBlocked) {
      e.preventDefault();
    }
  };

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    // Allow Escape even when a select/input had focus, unless typing text
    if (e.code === 'Escape') {
      if (!e.repeat) {
        this.callbacks.onEscape?.();
      }
      return;
    }

    if (isTextInputTarget(e.target) || isTextInputTarget(document.activeElement)) {
      return;
    }

    // Do not intercept browser shortcuts (Ctrl+R, Ctrl+T, Alt+..., Meta+...)
    if (e.ctrlKey || e.metaKey || e.altKey) {
      return;
    }

    // Modal toggle keys always work cleanly whether modal is open or closed
    if (e.code === 'KeyB' || e.code === 'KeyI') {
      if (!e.repeat) {
        e.preventDefault();
        this.callbacks.onToggleEquipment?.();
      }
      return;
    }

    if (this.uiBlocked) {
      return;
    }

    // Prevent page scrolling or focused-button re-click on Space/Arrows during combat
    if (
      e.code === 'Space' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight'
    ) {
      e.preventDefault();
      if (e.code === 'Space' && document.activeElement instanceof HTMLButtonElement) {
        document.activeElement.blur();
      }
    }

    this.keysDown.add(e.code);

    if (e.repeat) {
      return;
    }

    switch (e.code) {
      case 'ShiftLeft':
      case 'ShiftRight':
        this.callbacks.onDodge?.();
        break;
      case 'KeyQ':
        this.callbacks.onWeaponSkill?.();
        break;
      case 'Space':
      case 'KeyR':
        this.callbacks.onAwakening?.();
        break;
      case 'KeyT':
        this.callbacks.onToggleAutoAttack?.();
        break;
      case 'KeyE':
        this.callbacks.onQuickEquip?.();
        break;
      case 'KeyF':
        this.callbacks.onInteract?.();
        break;
      default:
        break;
    }
  };

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code);
  };

  private readonly handleWindowBlur = (): void => {
    this.clearHeldInputs();
  };

  private readonly handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearHeldInputs();
    }
  };
}
