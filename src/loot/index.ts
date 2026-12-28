export {
  ALL_ITEM_TEMPLATES,
  ARMOR_WING_ITEM_TEMPLATES,
  DARKGOLD_SET_TEMPLATES,
  ITEM_TEMPLATES,
  SPECIAL_RING_ITEM_TEMPLATES,
  WEAPON_ITEM_TEMPLATES,
  computeHyperMirItemBaseStats,
  createStarterInventory,
  createStarterLoadout,
  findItemTemplate,
  getTemplatesBySlot,
  pickItemTemplate,
  type ItemTemplate,
} from './ItemTemplates';

export {
  STAT_AFFIX_TEMPLATES,
  TRIGGER_AFFIX_TEMPLATES,
  computePowerScore,
  createItemFromTemplate,
  generateItem,
  rollRarity,
  type GenerateItemOptions,
  type StatAffixTemplate,
  type TriggerAffixTemplate,
} from './AffixPool';

export {
  ENHANCEMENT_PCT_PER_LEVEL,
  HYPER_MIR_GOLD_SCALE,
  HYPER_MIR_STAT_SCALE,
  calculatePlayerStats,
  createDefaultEnhancements,
  createEmptyLoadout,
  getSlotFlatEnhancementBonus,
  type DragonStatBonuses,
} from './StatsCalculator';

export {
  DARKGOLD_SET_DEFINITIONS,
  DARKGOLD_SET_ORDER,
  getPrimaryAwakeningSet,
  getSetPieceTemplateId,
  getSetTierSummaries,
  type DarkGoldSetDefinition,
  type SetTierSpec,
  type SetTierStatBonus,
  type SetTierSummary,
} from './DarkGoldSets';

export {
  DRAGON_STAGE_SPECS,
  craftDarkGoldSetPiece,
  getBlindBoxCost,
  getDarkGoldCraftCost,
  getDragonStageForLevel,
  getItemDragonXp,
  getItemSalvageShards,
  getSlotEnhanceBatchCost,
  getSlotEnhanceBonus,
  getSlotEnhanceCost,
  rollBlindBox,
  type BlindBoxCost,
  type BlindBoxRollOptions,
  type BlindBoxRollResult,
  type DarkGoldCraftCost,
  type DragonStageSpec,
  type SlotEnhanceBonusSummary,
  type SlotEnhanceCost,
} from './TownEconomy';
