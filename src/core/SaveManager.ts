import {
  CHAPTER_ORDER,
  EQUIP_SLOTS,
  RARITY_ORDER,
  SAVE_STORAGE_KEY,
} from '../config/constants';
import type {
  DragonStage,
  DungeonChapterId,
  EquipmentLoadout,
  ItemInstance,
  RarityTier,
  SaveData,
  SlotEnhancements,
} from '../types';

export const SAVE_CODE_PREFIX = 'DV1:';
export const CURRENT_SAVE_VERSION = 1;

export type ImportSaveResult =
  | { ok: true; data: SaveData }
  | { ok: false; error: string };

const VALID_CHAPTERS = new Set<string>(CHAPTER_ORDER);
const VALID_RARITIES = new Set<string>(RARITY_ORDER);
const VALID_SLOTS = new Set<string>(EQUIP_SLOTS);

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isFiniteNonNeg(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0;
}

function isValidItemInstance(raw: unknown): raw is ItemInstance {
  if (!isPlainObject(raw)) return false;
  if (typeof raw.uid !== 'string' || raw.uid.length === 0) return false;
  if (typeof raw.templateId !== 'string' || typeof raw.name !== 'string') return false;
  if (typeof raw.slot !== 'string' || !VALID_SLOTS.has(raw.slot)) return false;
  if (typeof raw.rarity !== 'string' || !VALID_RARITIES.has(raw.rarity)) return false;
  if (!isFiniteNonNeg(raw.itemLevel)) return false;
  if (!Array.isArray(raw.affixes)) return false;
  if (!isPlainObject(raw.visual) || typeof raw.visual.modelId !== 'string') return false;
  return true;
}

/** Validates untrusted JSON parsed from localStorage or an imported save code */
export function validateSaveData(raw: unknown): SaveData | null {
  if (!isPlainObject(raw)) return null;
  if (typeof raw.version !== 'number' || raw.version < 1) return null;
  if (
    !isFiniteNonNeg(raw.gold) ||
    !isFiniteNonNeg(raw.dust) ||
    !isFiniteNonNeg(raw.darkGoldShards) ||
    !isFiniteNonNeg(raw.gamblePity) ||
    !isFiniteNonNeg(raw.highestEndlessFloor)
  ) {
    return null;
  }

  // Validate unlockedChapters
  if (!Array.isArray(raw.unlockedChapters)) return null;
  const unlockedChapters: DungeonChapterId[] = [];
  for (const ch of raw.unlockedChapters) {
    if (typeof ch === 'string' && VALID_CHAPTERS.has(ch)) {
      unlockedChapters.push(ch as DungeonChapterId);
    }
  }
  if (unlockedChapters.length === 0) {
    unlockedChapters.push('ch1_goblin_mine');
  }

  // Validate chapterSigils
  const chapterSigils: Partial<Record<DungeonChapterId, number>> = {};
  if (isPlainObject(raw.chapterSigils)) {
    for (const [k, v] of Object.entries(raw.chapterSigils)) {
      if (VALID_CHAPTERS.has(k) && isFiniteNonNeg(v)) {
        chapterSigils[k as DungeonChapterId] = Math.floor(v);
      }
    }
  }

  // Validate equipment (8 slots)
  if (!isPlainObject(raw.equipment)) return null;
  const equipment = {} as EquipmentLoadout;
  for (const slot of EQUIP_SLOTS) {
    const val = raw.equipment[slot];
    if (val === null || val === undefined) {
      equipment[slot] = null;
    } else if (isValidItemInstance(val)) {
      equipment[slot] = val;
    } else {
      return null;
    }
  }

  // Validate enhancements (8 slots)
  if (!isPlainObject(raw.enhancements)) return null;
  const enhancements = {} as SlotEnhancements;
  for (const slot of EQUIP_SLOTS) {
    const lvl = raw.enhancements[slot];
    enhancements[slot] = isFiniteNonNeg(lvl) ? Math.floor(lvl) : 0;
  }

  // Validate inventory
  if (!Array.isArray(raw.inventory)) return null;
  const inventory: ItemInstance[] = [];
  for (const entry of raw.inventory) {
    if (!isValidItemInstance(entry)) return null;
    inventory.push(entry);
  }

  // Validate dragonPet
  if (!isPlainObject(raw.dragonPet)) return null;
  const stageNum = raw.dragonPet.stage;
  if (
    stageNum !== 1 &&
    stageNum !== 2 &&
    stageNum !== 3 &&
    stageNum !== 4
  ) {
    return null;
  }
  if (
    !isFiniteNonNeg(raw.dragonPet.level) ||
    !isFiniteNonNeg(raw.dragonPet.xp) ||
    !isFiniteNonNeg(raw.dragonPet.xpToNext) ||
    typeof raw.dragonPet.name !== 'string'
  ) {
    return null;
  }

  const autoFilterRarity: RarityTier | null =
    typeof raw.autoFilterRarity === 'string' && VALID_RARITIES.has(raw.autoFilterRarity)
      ? (raw.autoFilterRarity as RarityTier)
      : null;

  return {
    version: CURRENT_SAVE_VERSION,
    savedAt: isFiniteNonNeg(raw.savedAt) ? raw.savedAt : Date.now(),
    gold: Math.floor(raw.gold),
    dust: Math.floor(raw.dust),
    darkGoldShards: Math.floor(raw.darkGoldShards),
    chapterSigils,
    gamblePity: Math.min(100, Math.floor(raw.gamblePity)),
    highestEndlessFloor: Math.floor(raw.highestEndlessFloor),
    unlockedChapters,
    autoAttackEnabled:
      typeof raw.autoAttackEnabled === 'boolean' ? raw.autoAttackEnabled : true,
    autoSkillQEnabled:
      typeof raw.autoSkillQEnabled === 'boolean' ? raw.autoSkillQEnabled : false,
    autoFilterRarity,
    equipment,
    enhancements,
    inventory,
    dragonPet: {
      stage: stageNum as DragonStage,
      level: Math.max(1, Math.floor(raw.dragonPet.level)),
      xp: Math.floor(raw.dragonPet.xp),
      xpToNext: Math.max(1, Math.floor(raw.dragonPet.xpToNext)),
      name: raw.dragonPet.name,
    },
  };
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    const slice = bytes.subarray(i, Math.min(bytes.length, i + chunk));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToUint8(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** Encodes SaveData into a portable UTF-8-safe Base64 code prefixed with `DV1:` */
export function exportSaveCode(data: SaveData): string {
  const json = JSON.stringify({ ...data, version: CURRENT_SAVE_VERSION, savedAt: Date.now() });
  const bytes = new TextEncoder().encode(json);
  return `${SAVE_CODE_PREFIX}${uint8ToBase64(bytes)}`;
}

/** Decodes & strictly validates a `DV1:` save code without throwing on malformed input */
export function importSaveCode(rawCode: string): ImportSaveResult {
  const trimmed = rawCode.trim();
  if (!trimmed) {
    return { ok: false, error: '请先粘贴存档码' };
  }
  if (!trimmed.startsWith(SAVE_CODE_PREFIX)) {
    return { ok: false, error: `存档码格式错误（必须以 ${SAVE_CODE_PREFIX} 开头）` };
  }

  try {
    const payload = trimmed.slice(SAVE_CODE_PREFIX.length).replace(/\s+/g, '');
    const bytes = base64ToUint8(payload);
    const json = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    const parsed: unknown = JSON.parse(json);
    const validated = validateSaveData(parsed);
    if (!validated) {
      return { ok: false, error: '存档数据校验失败：内容缺失或已损坏' };
    }
    return { ok: true, data: validated };
  } catch {
    return { ok: false, error: '存档码无法解析，请确认复制完整无多余字符' };
  }
}

/** Saves game state to LocalStorage safely */
export function saveToStorage(data: SaveData): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const stamped: SaveData = {
      ...data,
      version: CURRENT_SAVE_VERSION,
      savedAt: Date.now(),
    };
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(stamped));
    return true;
  } catch {
    return false;
  }
}

/** Loads & validates saved game from LocalStorage, returning null if absent or invalid */
export function loadFromStorage(): SaveData | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return validateSaveData(parsed);
  } catch {
    return null;
  }
}

/** Deletes persisted LocalStorage save cleanly */
export function clearSavedGame(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}
