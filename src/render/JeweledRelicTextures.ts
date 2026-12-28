/* ============================================================================
 * Clean Backward-Compatible Facade (`JeweledRelicTextures.ts`)
 * ============================================================================
 * Delegates 100% of procedural Canvas2D baking & bounded 96-Texture LRU caching
 * to `src/render/bakery/` while preserving every legacy type & function export.
 * ============================================================================ */

export {
  destroyBakedRelicTextures as destroyJeweledRelicTextures,
  getBakedArmorRelic,
  getBakedBootsRelic,
  getBakedHelmetRelic,
  getBakedOffhandRelic,
  getBakedWeaponRelic,
  getBakedWingRelic,
  type ArmorBakeKind,
  type ArmorBakeParams,
  type BakedRelicLayer,
  type BakedRelicPair,
  type BakedWingRelic,
  type BootsBakeKind,
  type BootsBakeParams,
  type HelmetBakeKind,
  type HelmetBakeParams,
  type OffhandBakeKind,
  type OffhandBakeParams,
  type WeaponBakeParams,
  type WingBakeKind,
  type WingBakeParams,
} from './bakery';
