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
  type DragonStatBonuses,
} from './StatsCalculator';
