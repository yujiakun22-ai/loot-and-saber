export {
  ALL_ITEM_TEMPLATES,
  DARKGOLD_SET_TEMPLATES,
  ITEM_TEMPLATES,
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
