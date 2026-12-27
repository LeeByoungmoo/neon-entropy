export type Direction = 'N' | 'E' | 'S' | 'W';
export type Lang = 'en' | 'ko';
export type ChipRarity = 'COMMON' | 'RARE' | 'OVERCLOCK';
export type RelicRarity = 'RARE' | 'OVERCLOCK';
export type ChipLevel = 1 | 2 | 3;
export type NodeType = 'STANDARD' | 'HEAVY' | 'ELITE';
export type RunMode = 'STANDARD' | 'DAILY';

export type ChipCategory =
  | 'GENERATOR'
  | 'MULTIPLIER'
  | 'SPLITTER'
  | 'EXPONENT'
  | 'REPEATER'
  | 'AURA'
  | 'REDIRECTOR'
  | 'ACCUMULATOR'
  | 'ECONOMY';

export type ChipId =
  // Phase 1 Starter 8
  | 'SPARK_GEN'
  | 'AMP_NODE'
  | 'PRISM_SPLIT'
  | 'OVERCLOCK_X2'
  | 'ECHO_LOOP'
  | 'SYNERGY_HUB'
  | 'CORNER_BOUNCE'
  | 'QUANTUM_CAPACITOR'
  // Phase 2 New 16
  | 'TURBO_GEN'
  | 'VOLT_SURGE'
  | 'MULT_CORE'
  | 'CHAIN_AMP'
  | 'CROSS_SPLIT'
  | 'MIRROR_WALL'
  | 'OVERCLOCK_X3'
  | 'GOLD_MINER'
  | 'GREED_AMP'
  | 'NOVA_HUB'
  | 'PHASE_WARP'
  | 'TURBO_CAPACITOR'
  | 'OVERDRIVE_LINK'
  | 'ENTROPY_SIPHON'
  | 'LASER_FOCUS'
  | 'OMEGA_CORE';

export type RelicId =
  | 'TESLA_COIL'
  | 'SUPERCONDUCTOR'
  | 'GLASS_CANNON'
  | 'QUANTUM_MIRROR'
  | 'CRYPTO_MINER'
  | 'REPAIR_NANITES'
  | 'OVERLOAD_CORE'
  | 'PRISM_ENGINE'
  | 'VOID_BATTERY'
  | 'GOLDEN_LOOP'
  | 'WARP_DRIVE'
  | 'SINGULARITY_LENS';

export type BossId =
  | 'FIREWALL_LOCK'
  | 'BURNT_CIRCUIT'
  | 'ENTROPY_TAX'
  | 'SIGNAL_DAMPENER'
  | 'CORE_THROTTLE'
  | 'STATIC_INTERFERENCE'
  | 'OVERHEAT_LIMIT'
  | 'OMEGA_FIREWALL';

export type ContractId =
  | 'DARK_DEAL'
  | 'SPEED_HACK'
  | 'FRAGILE_GRID'
  | 'HIGH_STAKES'
  | 'BLIND_PROTOCOL'
  | 'OVERCLOCK_SURGE';

export interface ChipDef {
  id: ChipId;
  category: ChipCategory;
  rarity: ChipRarity;
  price: number;
  color: string;
  symbol: string;
  rotatable?: boolean;
  maxDurability?: number;
  name: Record<Lang, string>;
  desc: Record<Lang, string>;
}

export interface RelicDef {
  id: RelicId;
  rarity: RelicRarity;
  price: number;
  color: string;
  symbol: string;
  name: Record<Lang, string>;
  desc: Record<Lang, string>;
}

export interface BossDef {
  id: BossId;
  symbol: string;
  color: string;
  name: Record<Lang, string>;
  desc: Record<Lang, string>;
}

export interface ContractDef {
  id: ContractId;
  symbol: string;
  color: string;
  name: Record<Lang, string>;
  penaltyDesc: Record<Lang, string>;
  rewardDesc: Record<Lang, string>;
}

export interface DeckCard {
  deckId: string;
  chipId: ChipId;
  level: ChipLevel;
}

export interface HandCard {
  handId: string;
  deckId: string;
  chipId: ChipId;
  level: ChipLevel;
  rotation: number; // 0 = CW, 1 = CCW
}

export interface PlacedChip {
  instanceId: string;
  deckId: string;
  chipId: ChipId;
  level: ChipLevel;
  x: number;
  y: number;
  rotation: number;
  durability: number | null;
  shattered: boolean;
  sectorBonusScore?: number;
}

export interface GridCell {
  x: number;
  y: number;
  isCore: boolean;
  chip: PlacedChip | null;
  locked?: boolean;
}

export interface PulseStepEvent {
  stepIndex: number;
  kind: 'TRIGGER' | 'MISS' | 'SHATTER' | 'CAPACITOR_BURST';
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  dir: Direction;
  chipId?: ChipId;
  deltaScore: number;
  deltaMultAdd: number;
  deltaMultFactor: number;
  deltaCredits?: number;
  runningScore: number;
  runningMult: number;
  label?: string;
  color: string;
  warped?: boolean;
}

export interface SimulationOptions {
  creditsHeld?: number;
  relics?: readonly RelicId[];
  activeBossId?: BossId | null;
  activeContractId?: ContractId | null;
  isFinalCharge?: boolean;
  chargeOrdinal?: number; // 1-based execution number within current Sector
  entropyTaxPenaltyCount?: number;
  omegaShieldRemaining?: number;
}

export interface SimulationResult {
  steps: PulseStepEvent[];
  finalBaseScore: number;
  finalMult: number;
  totalOutput: number;
  creditsEarned: number;
  triggerCount: number;
  effectiveStepCap: number;
  hitStepCap: boolean;
  shatteredInstanceIds: string[];
  finalDurabilities: Record<string, number>;
  finalSectorBonuses: Record<string, number>;
  omegaShieldRemainingAfter: number;
  goldenLoopAwarded: boolean;
  singularityTriggered: boolean;
}

export interface PayoutBreakdown {
  baseReward: number;
  unusedCharges: number;
  unusedChargesBonus: number;
  interestBonus: number;
  combatCredits: number;
  contractCredits: number;
  contractBonusTag?: string;
  totalShopPayout: number;
}

export interface ShopOffer {
  offerId: string;
  chipId: ChipId;
  level: ChipLevel;
  price: number;
  sold: boolean;
}

export interface RelicOffer {
  offerId: string;
  relicId: RelicId;
  price: number;
  sold: boolean;
}

export interface ShopState {
  offers: ShopOffer[];
  relicOffers: RelicOffer[];
  rerollCost: number;
  upgradeCostMk2: number;
  upgradeCostMk3: number;
  purgeCost: number;
  adBoostUsed: boolean;
}

export type RunPhase =
  | 'PLANNING'
  | 'EXECUTING'
  | 'SECTOR_CLEARED'
  | 'BOSS_RELIC_PICK'
  | 'SHOP'
  | 'RUN_VICTORY'
  | 'GAME_OVER';

export interface RunState {
  schemaVersion: 3;
  runMode: RunMode;
  dailyDateKey: string | null;
  seed: number;
  rngState: number;
  nextIdCounter: number;
  ante: number; // 1..8 (9+ endless)
  nodeIndex: 0 | 1 | 2;
  nodeType: NodeType;
  sector: number; // 1..24+
  quota: number;
  sectorScore: number;
  totalRunScore: number;
  bestExecutionOutput: number;
  totalTriggersInRun: number;
  credits: number;
  sectorCombatCredits: number;
  purgeCount: number;
  chargesLeft: number;
  maxCharges: number;
  sectorExecutionOrdinal: number;
  placementsLeft: number;
  maxPlacementsPerCharge: number;
  boardChips: PlacedChip[];
  placedThisChargeIds: string[];
  lockedTiles: string[]; // "x,y"
  ownedDeck: DeckCard[];
  drawPile: DeckCard[];
  hand: HandCard[];
  discardPile: DeckCard[];
  selectedHandId: string | null;
  relics: RelicId[];
  pendingRelicChoices: RelicId[];
  usedBossIds: BossId[];
  activeBossId: BossId | null;
  omegaShieldRemaining: number;
  entropyTaxZeroCreditPlacements: number;
  offeredContractId: ContractId | null;
  contractDismissed: boolean;
  activeContractId: ContractId | null;
  freeShopRerolls: number;
  freeShopUpgrades: number;
  phase: RunPhase;
  lastSimulation: SimulationResult | null;
  lastPayout: PayoutBreakdown | null;
  shop: ShopState | null;
  executionCount: number;
  endlessMode: boolean;
  reviveUsedInRun: boolean;
}

export interface SavedMeta {
  schemaVersion: 3;
  lang: Lang;
  muted: boolean;
  crtEnabled: boolean;
  bestRunScore: number;
  bestExecutionOutput: number;
  highestSectorCleared: number;
  highestAnteCleared: number;
  totalRuns: number;
  dailyBestByDate: Record<string, number>;
}
