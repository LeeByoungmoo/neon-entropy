import {
  getInitialLockedTilesForBoss,
  OMEGA_SHIELD_TRIGGERS,
  REGULAR_BOSS_IDS,
} from '../data/bosses';
import {
  CHIP_DEFS,
  getEffectiveMaxDurability,
  STARTER_DECK_RECIPE,
} from '../data/chips';
import { ALL_CONTRACT_IDS, OUTER_RING_COORDS } from '../data/contracts';
import { ALL_RELIC_IDS, MAX_RELICS } from '../data/relics';
import { canPlaceChip, simulateExecution } from './gridEngine';
import { createRng, getDailySeed, SeededRng } from './rng';
import {
  applySponsoredBoost,
  buyRelicOffer,
  buyShopOffer,
  createShopState,
  purgeOwnedChip,
  rerollShopOffers,
  rollBossRelicChoices,
  ShopActionResult,
  upgradeOwnedChip,
} from './shopEngine';
import {
  BossId,
  DeckCard,
  HandCard,
  NodeType,
  PayoutBreakdown,
  PlacedChip,
  RelicId,
  RunMode,
  RunState,
  SimulationResult,
} from './types';

export const MAX_CHARGES_PER_SECTOR = 3;
export const MAX_PLACEMENTS_PER_CHARGE = 3;
export const HAND_SIZE = 5;
export const FINAL_ANTE = 8;
export const INTEREST_PER_CREDITS = 5;
export const MAX_INTEREST_BONUS = 5;
export const CRYPTO_MINER_MAX_INTEREST = 10;
export const UNUSED_CHARGE_BONUS = 2;

const ANTE_QUOTAS: readonly [number, number, number][] = [
  [150, 240, 380],
  [600, 950, 1500],
  [2400, 3800, 6000],
  [9500, 15000, 24000],
  [40000, 65000, 105000],
  [180000, 300000, 500000],
  [900000, 1500000, 2600000],
  [4500000, 8000000, 15000000],
];

const NODE_TYPES: readonly NodeType[] = ['STANDARD', 'HEAVY', 'ELITE'];
const NODE_BASE_REWARDS: Record<NodeType, number> = {
  STANDARD: 4,
  HEAVY: 5,
  ELITE: 7,
};

export function getNodeType(nodeIndex: 0 | 1 | 2): NodeType {
  return NODE_TYPES[nodeIndex];
}

export function getNodeBaseReward(nodeType: NodeType): number {
  return NODE_BASE_REWARDS[nodeType];
}

export function getQuotaForNode(ante: number, nodeIndex: 0 | 1 | 2): number {
  if (ante >= 1 && ante <= ANTE_QUOTAS.length) {
    return ANTE_QUOTAS[ante - 1][nodeIndex];
  }
  const extra = Math.max(1, ante - ANTE_QUOTAS.length);
  const endlessBase = 15_000_000 * Math.pow(3.2, extra);
  const mult = nodeIndex === 0 ? 1.0 : nodeIndex === 1 ? 1.5 : 2.2;
  return Math.round((endlessBase * mult) / 100_000) * 100_000;
}

export function getNextSectorCoords(
  ante: number,
  nodeIndex: 0 | 1 | 2
): {
  ante: number;
  nodeIndex: 0 | 1 | 2;
  nodeType: NodeType;
  sector: number;
  quota: number;
} {
  const nextNode = ((nodeIndex + 1) % 3) as 0 | 1 | 2;
  const nextAnte = nextNode === 0 ? ante + 1 : ante;
  const nodeType = getNodeType(nextNode);
  return {
    ante: nextAnte,
    nodeIndex: nextNode,
    nodeType,
    sector: (nextAnte - 1) * 3 + nextNode + 1,
    quota: getQuotaForNode(nextAnte, nextNode),
  };
}

export function calculateInterest(
  credits: number,
  relics: readonly RelicId[] = []
): number {
  if (credits <= 0) return 0;
  const cap = relics.includes('CRYPTO_MINER')
    ? CRYPTO_MINER_MAX_INTEREST
    : MAX_INTEREST_BONUS;
  return Math.min(cap, Math.floor(credits / INTEREST_PER_CREDITS));
}

export interface PlaceResult {
  ok: boolean;
  placed?: PlacedChip;
  reason?:
    | 'NOT_PLANNING'
    | 'NO_PLACEMENTS_LEFT'
    | 'NO_CARD_SELECTED'
    | 'OUT_OF_BOUNDS'
    | 'CORE_PROTECTED'
    | 'OCCUPIED'
    | 'LOCKED';
}

export class GameStateEngine {
  private state: RunState;
  private rng: SeededRng;
  // Track per-chip ENTROPY_TAX payments during current charge so Undo refunds cleanly
  private entropyTaxLedger = new Map<string, 'PAID' | 'ZERO'>();

  constructor(
    seed: number = Date.now() >>> 0,
    runMode: RunMode = 'STANDARD',
    dailyDateKey: string | null = null
  ) {
    this.rng = createRng(seed);
    this.state = this.buildInitialRunState(seed, runMode, dailyDateKey);
  }

  public getState(): RunState {
    return this.state;
  }

  public exportRunState(): RunState {
    this.state.rngState = this.rng.getState();
    return JSON.parse(JSON.stringify(this.state)) as RunState;
  }

  /**
   * Imports v3 RunState cleanly, or gracefully upgrades a v2 RunState to v3.
   */
  public importRunState(saved: unknown): boolean {
    if (!saved || typeof saved !== 'object') return false;
    const raw = saved as Record<string, unknown>;
    const version = raw.schemaVersion;
    if (version !== 3 && version !== 2) return false;
    if (!Array.isArray(raw.ownedDeck) || raw.ownedDeck.length === 0) return false;

    const cloned = JSON.parse(JSON.stringify(raw)) as Partial<RunState>;
    const migrated: RunState = {
      schemaVersion: 3,
      runMode: cloned.runMode === 'DAILY' ? 'DAILY' : 'STANDARD',
      dailyDateKey: cloned.dailyDateKey ?? null,
      seed: Number(cloned.seed) || 1,
      rngState: (Number(cloned.rngState) || Number(cloned.seed) || 1) >>> 0,
      nextIdCounter: Number(cloned.nextIdCounter) || 100,
      ante: Number(cloned.ante) || 1,
      nodeIndex: (cloned.nodeIndex === 1 || cloned.nodeIndex === 2 ? cloned.nodeIndex : 0),
      nodeType: cloned.nodeType ?? 'STANDARD',
      sector: Number(cloned.sector) || 1,
      quota: Number(cloned.quota) || 150,
      sectorScore: Number(cloned.sectorScore) || 0,
      totalRunScore: Number(cloned.totalRunScore) || 0,
      bestExecutionOutput: Number(cloned.bestExecutionOutput) || 0,
      totalTriggersInRun: Number(cloned.totalTriggersInRun) || 0,
      credits: Number(cloned.credits) || 0,
      sectorCombatCredits: Number(cloned.sectorCombatCredits) || 0,
      purgeCount: Number(cloned.purgeCount) || 0,
      chargesLeft: Number(cloned.chargesLeft) ?? MAX_CHARGES_PER_SECTOR,
      maxCharges: Number(cloned.maxCharges) || MAX_CHARGES_PER_SECTOR,
      sectorExecutionOrdinal: Number(cloned.sectorExecutionOrdinal) || 0,
      placementsLeft: Number(cloned.placementsLeft) ?? MAX_PLACEMENTS_PER_CHARGE,
      maxPlacementsPerCharge:
        Number(cloned.maxPlacementsPerCharge) || MAX_PLACEMENTS_PER_CHARGE,
      boardChips: Array.isArray(cloned.boardChips) ? cloned.boardChips : [],
      placedThisChargeIds: Array.isArray(cloned.placedThisChargeIds)
        ? cloned.placedThisChargeIds
        : [],
      lockedTiles: Array.isArray(cloned.lockedTiles) ? cloned.lockedTiles : [],
      ownedDeck: cloned.ownedDeck as DeckCard[],
      drawPile: Array.isArray(cloned.drawPile) ? cloned.drawPile : [],
      hand: Array.isArray(cloned.hand) ? cloned.hand : [],
      discardPile: Array.isArray(cloned.discardPile) ? cloned.discardPile : [],
      selectedHandId: cloned.selectedHandId ?? null,
      relics: Array.isArray(cloned.relics) ? cloned.relics : [],
      pendingRelicChoices: Array.isArray(cloned.pendingRelicChoices)
        ? cloned.pendingRelicChoices
        : [],
      usedBossIds: Array.isArray(cloned.usedBossIds) ? cloned.usedBossIds : [],
      activeBossId: cloned.activeBossId ?? null,
      omegaShieldRemaining: Number(cloned.omegaShieldRemaining) || 0,
      entropyTaxZeroCreditPlacements:
        Number(cloned.entropyTaxZeroCreditPlacements) || 0,
      offeredContractId: cloned.offeredContractId ?? null,
      contractDismissed: Boolean(cloned.contractDismissed),
      activeContractId: cloned.activeContractId ?? null,
      freeShopRerolls: Number(cloned.freeShopRerolls) || 0,
      freeShopUpgrades: Number(cloned.freeShopUpgrades) || 0,
      phase: cloned.phase === 'EXECUTING' ? 'PLANNING' : (cloned.phase ?? 'PLANNING'),
      lastSimulation: cloned.lastSimulation ?? null,
      lastPayout: cloned.lastPayout ?? null,
      shop: cloned.shop
        ? {
            ...cloned.shop,
            relicOffers: Array.isArray(cloned.shop.relicOffers)
              ? cloned.shop.relicOffers
              : [],
            adBoostUsed: Boolean(cloned.shop.adBoostUsed),
          }
        : null,
      executionCount: Number(cloned.executionCount) || 0,
      endlessMode: Boolean(cloned.endlessMode),
      reviveUsedInRun: Boolean(cloned.reviveUsedInRun),
    };

    this.entropyTaxLedger.clear();
    this.rng = createRng(migrated.rngState >>> 0);
    this.state = migrated;
    return true;
  }

  public resetRun(
    seed: number = Date.now() >>> 0,
    runMode: RunMode = 'STANDARD',
    dailyDateKey: string | null = null
  ): RunState {
    this.entropyTaxLedger.clear();
    this.rng = createRng(seed);
    this.state = this.buildInitialRunState(seed, runMode, dailyDateKey);
    return this.state;
  }

  public startDailyRun(dateKey: string): RunState {
    const seed = getDailySeed(dateKey);
    return this.resetRun(seed, 'DAILY', dateKey);
  }

  private nextId(prefix: string): string {
    const id = `${prefix}_${this.state.nextIdCounter}`;
    this.state.nextIdCounter += 1;
    return id;
  }

  private buildInitialRunState(
    seed: number,
    runMode: RunMode,
    dailyDateKey: string | null
  ): RunState {
    let counter = 1;
    const ownedDeck: DeckCard[] = STARTER_DECK_RECIPE.map((chipId) => ({
      deckId: `deck_${counter++}`,
      chipId,
      level: 1,
    }));

    const drawPile = this.rng.shuffle(ownedDeck);

    const state: RunState = {
      schemaVersion: 3,
      runMode,
      dailyDateKey,
      seed,
      rngState: this.rng.getState(),
      nextIdCounter: counter,
      ante: 1,
      nodeIndex: 0,
      nodeType: 'STANDARD',
      sector: 1,
      quota: getQuotaForNode(1, 0),
      sectorScore: 0,
      totalRunScore: 0,
      bestExecutionOutput: 0,
      totalTriggersInRun: 0,
      credits: 0,
      sectorCombatCredits: 0,
      purgeCount: 0,
      chargesLeft: MAX_CHARGES_PER_SECTOR,
      maxCharges: MAX_CHARGES_PER_SECTOR,
      sectorExecutionOrdinal: 0,
      placementsLeft: MAX_PLACEMENTS_PER_CHARGE,
      maxPlacementsPerCharge: MAX_PLACEMENTS_PER_CHARGE,
      boardChips: [],
      placedThisChargeIds: [],
      lockedTiles: [],
      ownedDeck,
      drawPile,
      hand: [],
      discardPile: [],
      selectedHandId: null,
      relics: [],
      pendingRelicChoices: [],
      usedBossIds: [],
      activeBossId: null,
      omegaShieldRemaining: 0,
      entropyTaxZeroCreditPlacements: 0,
      offeredContractId: this.rng.pick(ALL_CONTRACT_IDS),
      contractDismissed: false,
      activeContractId: null,
      freeShopRerolls: 0,
      freeShopUpgrades: 0,
      phase: 'PLANNING',
      lastSimulation: null,
      lastPayout: null,
      shop: null,
      executionCount: 0,
      endlessMode: false,
      reviveUsedInRun: false,
    };

    this.state = state;
    this.drawUpToHandSize(state);
    state.rngState = this.rng.getState();
    return state;
  }

  private pickBossForAnte(ante: number): BossId {
    if (ante === FINAL_ANTE) {
      return 'OMEGA_FIREWALL';
    }
    const unused = REGULAR_BOSS_IDS.filter(
      (id) => !this.state.usedBossIds.includes(id)
    );
    const pool = unused.length > 0 ? unused : REGULAR_BOSS_IDS;
    const chosen = this.rng.pick(pool);
    if (!this.state.usedBossIds.includes(chosen)) {
      this.state.usedBossIds.push(chosen);
    }
    return chosen;
  }

  private drawUpToHandSize(state: RunState): void {
    while (state.hand.length < HAND_SIZE) {
      if (state.drawPile.length === 0) {
        if (state.discardPile.length > 0) {
          state.drawPile = this.rng.shuffle(state.discardPile);
          state.discardPile = [];
        } else {
          const placedDeckIds = new Set(state.boardChips.map((c) => c.deckId));
          const handDeckIds = new Set(state.hand.map((h) => h.deckId));
          const available = state.ownedDeck.filter(
            (c) => !placedDeckIds.has(c.deckId) && !handDeckIds.has(c.deckId)
          );
          if (available.length > 0) {
            state.drawPile = this.rng.shuffle(available);
          } else {
            state.drawPile = this.rng.shuffle(state.ownedDeck);
          }
        }
      }
      const nextCard = state.drawPile.pop();
      if (!nextCard) break;
      state.hand.push({
        handId: this.nextId('hand'),
        deckId: nextCard.deckId,
        chipId: nextCard.chipId,
        level: nextCard.level,
        rotation: 0,
      });
    }
  }

  public canOfferContract(): boolean {
    return (
      this.state.phase === 'PLANNING' &&
      this.state.offeredContractId !== null &&
      !this.state.contractDismissed &&
      this.state.activeContractId === null &&
      this.state.boardChips.length === 0 &&
      this.state.sectorExecutionOrdinal === 0
    );
  }

  public acceptContract(): boolean {
    if (!this.canOfferContract() || !this.state.offeredContractId) return false;
    const cid = this.state.offeredContractId;
    this.state.activeContractId = cid;

    switch (cid) {
      case 'DARK_DEAL': {
        const existingLocked = new Set(this.state.lockedTiles);
        const candidates = this.rng.shuffle(
          OUTER_RING_COORDS.filter((coord) => !existingLocked.has(coord))
        );
        this.state.lockedTiles.push(...candidates.slice(0, 3));
        break;
      }
      case 'SPEED_HACK':
        this.state.maxCharges = Math.max(1, this.state.maxCharges - 1);
        this.state.chargesLeft = Math.max(1, this.state.chargesLeft - 1);
        break;
      case 'FRAGILE_GRID':
        this.state.maxPlacementsPerCharge = Math.min(
          this.state.maxPlacementsPerCharge,
          2
        );
        this.state.placementsLeft = Math.min(this.state.placementsLeft, 2);
        break;
      case 'HIGH_STAKES':
        this.state.quota = Math.round(this.state.quota * 1.35);
        break;
      case 'BLIND_PROTOCOL':
      case 'OVERCLOCK_SURGE':
        // Enforced dynamically in preview / simulation
        break;
    }

    this.state.rngState = this.rng.getState();
    return true;
  }

  public dismissContract(): void {
    this.state.contractDismissed = true;
  }

  public selectHandCard(handId: string | null): void {
    if (this.state.phase !== 'PLANNING') return;
    if (handId === null) {
      this.state.selectedHandId = null;
      return;
    }
    const exists = this.state.hand.some((h) => h.handId === handId);
    this.state.selectedHandId = exists ? handId : null;
  }

  public getSelectedHandCard(): HandCard | null {
    if (!this.state.selectedHandId) return null;
    return this.state.hand.find((h) => h.handId === this.state.selectedHandId) ?? null;
  }

  public rotateHandCard(handId?: string): boolean {
    if (this.state.phase !== 'PLANNING') return false;
    const targetId = handId ?? this.state.selectedHandId;
    if (!targetId) return false;
    const card = this.state.hand.find((h) => h.handId === targetId);
    if (!card) return false;
    const def = CHIP_DEFS[card.chipId];
    if (!def.rotatable) return false;
    card.rotation = (card.rotation + 1) % 2;
    return true;
  }

  public placeSelectedChip(x: number, y: number): PlaceResult {
    if (!this.state.selectedHandId) {
      return { ok: false, reason: 'NO_CARD_SELECTED' };
    }
    return this.placeHandCardAt(this.state.selectedHandId, x, y);
  }

  public placeHandCardAt(handId: string, x: number, y: number): PlaceResult {
    if (this.state.phase !== 'PLANNING') {
      return { ok: false, reason: 'NOT_PLANNING' };
    }
    if (this.state.placementsLeft <= 0) {
      return { ok: false, reason: 'NO_PLACEMENTS_LEFT' };
    }

    const handIdx = this.state.hand.findIndex((h) => h.handId === handId);
    if (handIdx === -1) {
      return { ok: false, reason: 'NO_CARD_SELECTED' };
    }

    const lockedSet = new Set(this.state.lockedTiles);
    const check = canPlaceChip(this.state.boardChips, x, y, lockedSet);
    if (!check.ok) {
      return { ok: false, reason: check.reason };
    }

    const [card] = this.state.hand.splice(handIdx, 1);
    const baseMaxDur = getEffectiveMaxDurability(card.chipId, card.level);
    const maxDur =
      baseMaxDur !== null
        ? baseMaxDur + (this.state.relics.includes('REPAIR_NANITES') ? 1 : 0)
        : null;

    // Shattered husks CAN be overwritten unless tile is locked (e.g. BURNT_CIRCUIT)
    this.state.boardChips = this.state.boardChips.filter(
      (c) => !(c.x === x && c.y === y && c.shattered)
    );

    const placed: PlacedChip = {
      instanceId: this.nextId('chip'),
      deckId: card.deckId,
      chipId: card.chipId,
      level: card.level,
      x,
      y,
      rotation: card.rotation,
      durability: maxDur,
      shattered: false,
      sectorBonusScore: 0,
    };

    // Boss ENTROPY_TAX: 1¢ per chip placed (or -15% base score penalty if at 0¢)
    if (this.state.activeBossId === 'ENTROPY_TAX') {
      if (this.state.credits > 0) {
        this.state.credits -= 1;
        this.entropyTaxLedger.set(placed.instanceId, 'PAID');
      } else {
        this.state.entropyTaxZeroCreditPlacements += 1;
        this.entropyTaxLedger.set(placed.instanceId, 'ZERO');
      }
    }

    this.state.boardChips.push(placed);
    this.state.placedThisChargeIds.push(placed.instanceId);
    this.state.placementsLeft -= 1;

    if (this.state.selectedHandId === handId) {
      this.state.selectedHandId = null;
    }

    return { ok: true, placed };
  }

  public undoLastPlacement(): PlacedChip | null {
    if (this.state.phase !== 'PLANNING') return null;
    const lastId = this.state.placedThisChargeIds.pop();
    if (!lastId) return null;

    const idx = this.state.boardChips.findIndex((c) => c.instanceId === lastId);
    if (idx === -1) return null;

    const [removed] = this.state.boardChips.splice(idx, 1);

    // Refund ENTROPY_TAX ledger entry if present
    const taxStatus = this.entropyTaxLedger.get(removed.instanceId);
    if (taxStatus === 'PAID') {
      this.state.credits += 1;
    } else if (taxStatus === 'ZERO') {
      this.state.entropyTaxZeroCreditPlacements = Math.max(
        0,
        this.state.entropyTaxZeroCreditPlacements - 1
      );
    }
    this.entropyTaxLedger.delete(removed.instanceId);

    const returnedCard: HandCard = {
      handId: this.nextId('hand'),
      deckId: removed.deckId,
      chipId: removed.chipId,
      level: removed.level,
      rotation: removed.rotation,
    };
    this.state.hand.push(returnedCard);
    this.state.placementsLeft = Math.min(
      this.state.maxPlacementsPerCharge,
      this.state.placementsLeft + 1
    );
    this.state.selectedHandId = returnedCard.handId;
    return removed;
  }

  private buildSimulationOptions(
    extraZeroCreditPlacement = false
  ) {
    return {
      creditsHeld: this.state.credits,
      relics: this.state.relics,
      activeBossId: this.state.activeBossId,
      activeContractId: this.state.activeContractId,
      isFinalCharge: this.state.chargesLeft === 1,
      chargeOrdinal: this.state.sectorExecutionOrdinal + 1,
      entropyTaxPenaltyCount:
        this.state.entropyTaxZeroCreditPlacements +
        (extraZeroCreditPlacement &&
        this.state.activeBossId === 'ENTROPY_TAX' &&
        this.state.credits === 0
          ? 1
          : 0),
      omegaShieldRemaining: this.state.omegaShieldRemaining,
    };
  }

  public previewPlacement(
    card: HandCard,
    x: number,
    y: number
  ): SimulationResult | null {
    if (this.state.phase !== 'PLANNING' || this.state.placementsLeft <= 0) {
      return null;
    }
    const lockedSet = new Set(this.state.lockedTiles);
    const check = canPlaceChip(this.state.boardChips, x, y, lockedSet);
    if (!check.ok) return null;

    const baseMaxDur = getEffectiveMaxDurability(card.chipId, card.level);
    const maxDur =
      baseMaxDur !== null
        ? baseMaxDur + (this.state.relics.includes('REPAIR_NANITES') ? 1 : 0)
        : null;

    const hypotheticalBoard: PlacedChip[] = this.state.boardChips.filter(
      (c) => !(c.x === x && c.y === y && c.shattered)
    );
    hypotheticalBoard.push({
      instanceId: '__preview__',
      deckId: card.deckId,
      chipId: card.chipId,
      level: card.level,
      x,
      y,
      rotation: card.rotation,
      durability: maxDur,
      shattered: false,
      sectorBonusScore: 0,
    });

    return simulateExecution(hypotheticalBoard, this.buildSimulationOptions(true));
  }

  public beginExecution(): SimulationResult | null {
    if (this.state.phase !== 'PLANNING') return null;
    if (this.state.chargesLeft <= 0) return null;

    const result = simulateExecution(
      this.state.boardChips,
      this.buildSimulationOptions(false)
    );
    this.state.phase = 'EXECUTING';
    this.state.chargesLeft -= 1;
    this.state.sectorExecutionOrdinal += 1;
    this.state.executionCount += 1;
    this.state.selectedHandId = null;
    this.state.lastSimulation = result;
    this.entropyTaxLedger.clear();
    return result;
  }

  public completeExecution(): RunState {
    if (this.state.phase !== 'EXECUTING' || !this.state.lastSimulation) {
      return this.state;
    }

    const sim = this.state.lastSimulation;
    const shatteredSet = new Set(sim.shatteredInstanceIds);

    for (const chip of this.state.boardChips) {
      if (shatteredSet.has(chip.instanceId)) {
        chip.shattered = true;
        chip.durability = 0;
        // Boss BURNT_CIRCUIT: Shattered chips permanently lock their tile this Sector
        if (this.state.activeBossId === 'BURNT_CIRCUIT') {
          const coord = `${chip.x},${chip.y}`;
          if (!this.state.lockedTiles.includes(coord)) {
            this.state.lockedTiles.push(coord);
          }
        }
      } else if (chip.instanceId in sim.finalDurabilities) {
        chip.durability = sim.finalDurabilities[chip.instanceId];
      }
      if (chip.instanceId in sim.finalSectorBonuses) {
        chip.sectorBonusScore = sim.finalSectorBonuses[chip.instanceId];
      }
    }

    this.state.sectorScore += sim.totalOutput;
    this.state.totalRunScore += sim.totalOutput;
    this.state.totalTriggersInRun += sim.triggerCount;
    this.state.omegaShieldRemaining = sim.omegaShieldRemainingAfter;

    if (sim.totalOutput > this.state.bestExecutionOutput) {
      this.state.bestExecutionOutput = sim.totalOutput;
    }

    if (sim.creditsEarned > 0) {
      this.state.credits += sim.creditsEarned;
      this.state.sectorCombatCredits += sim.creditsEarned;
    }

    // Reset per-execution ENTROPY_TAX zero-credit penalty counter
    this.state.entropyTaxZeroCreditPlacements = 0;
    this.state.placedThisChargeIds = [];

    if (this.state.sectorScore >= this.state.quota) {
      const baseReward = getNodeBaseReward(this.state.nodeType);
      const unusedCharges = this.state.chargesLeft;
      const unusedChargesBonus = unusedCharges * UNUSED_CHARGE_BONUS;
      const interestBonus = calculateInterest(this.state.credits, this.state.relics);

      // Corrupted Contract Rewards
      let contractCredits = 0;
      let contractBonusTag: string | undefined;
      switch (this.state.activeContractId) {
        case 'DARK_DEAL':
          contractCredits = 6;
          contractBonusTag = '+6¢';
          break;
        case 'SPEED_HACK':
          contractCredits = 8;
          this.state.freeShopRerolls += 1;
          contractBonusTag = '+8¢ & FREE REROLL';
          break;
        case 'FRAGILE_GRID':
          this.state.freeShopUpgrades += 1;
          contractBonusTag = '+1 FREE MK UPGRADE';
          break;
        case 'HIGH_STAKES': {
          const unowned = ALL_RELIC_IDS.filter(
            (id) => !this.state.relics.includes(id)
          );
          if (this.state.relics.length < MAX_RELICS && unowned.length > 0) {
            const rewardRelic = this.rng.pick(unowned);
            this.state.relics.push(rewardRelic);
            contractBonusTag = `+RELIC (${rewardRelic})`;
          } else {
            contractCredits = 12;
            contractBonusTag = '+12¢';
          }
          break;
        }
        case 'BLIND_PROTOCOL':
          contractCredits = 7;
          contractBonusTag = '+7¢';
          break;
        case 'OVERCLOCK_SURGE':
          contractBonusTag = 'x1.5 OUTPUT';
          break;
      }

      const totalShopPayout =
        baseReward + unusedChargesBonus + interestBonus + contractCredits;
      this.state.credits += totalShopPayout;

      const payout: PayoutBreakdown = {
        baseReward,
        unusedCharges,
        unusedChargesBonus,
        interestBonus,
        combatCredits: this.state.sectorCombatCredits,
        contractCredits,
        contractBonusTag,
        totalShopPayout,
      };
      this.state.lastPayout = payout;

      // Boss Clear (Node C) prepares free 1-of-3 Relic draft if slots remain
      if (
        this.state.nodeType === 'ELITE' &&
        this.state.relics.length < MAX_RELICS
      ) {
        this.state.pendingRelicChoices = rollBossRelicChoices(
          this.state.relics,
          this.rng,
          3
        );
      } else {
        this.state.pendingRelicChoices = [];
      }

      const isFinalBoss =
        this.state.ante === FINAL_ANTE &&
        this.state.nodeIndex === 2 &&
        !this.state.endlessMode;
      this.state.phase = isFinalBoss ? 'RUN_VICTORY' : 'SECTOR_CLEARED';
    } else if (this.state.chargesLeft <= 0) {
      this.state.phase = 'GAME_OVER';
    } else {
      this.state.phase = 'PLANNING';
      this.state.placementsLeft = this.state.maxPlacementsPerCharge;
      this.drawUpToHandSize(this.state);
    }

    this.state.rngState = this.rng.getState();
    return this.state;
  }

  /**
   * Transitions from SECTOR_CLEARED / RUN_VICTORY to either BOSS_RELIC_PICK or SHOP.
   */
  public proceedAfterSectorClear(): RunState {
    if (this.state.phase !== 'SECTOR_CLEARED' && this.state.phase !== 'RUN_VICTORY') {
      return this.state;
    }
    if (this.state.phase === 'RUN_VICTORY') {
      this.state.endlessMode = true;
    }
    if (
      this.state.pendingRelicChoices.length > 0 &&
      this.state.relics.length < MAX_RELICS
    ) {
      this.state.phase = 'BOSS_RELIC_PICK';
      this.state.rngState = this.rng.getState();
      return this.state;
    }
    return this.openShop();
  }

  public pickBossRelic(relicId: RelicId | null): RunState {
    if (this.state.phase !== 'BOSS_RELIC_PICK') return this.state;
    if (
      relicId !== null &&
      this.state.pendingRelicChoices.includes(relicId) &&
      this.state.relics.length < MAX_RELICS &&
      !this.state.relics.includes(relicId)
    ) {
      this.state.relics.push(relicId);
    } else if (relicId === null) {
      this.state.credits += 6;
    }
    this.state.pendingRelicChoices = [];
    return this.openShop();
  }

  public openShop(): RunState {
    if (
      this.state.phase !== 'SECTOR_CLEARED' &&
      this.state.phase !== 'RUN_VICTORY' &&
      this.state.phase !== 'BOSS_RELIC_PICK'
    ) {
      return this.state;
    }
    if (this.state.phase === 'RUN_VICTORY') {
      this.state.endlessMode = true;
    }

    this.state.shop = createShopState(
      this.state.ante,
      this.state.purgeCount,
      this.state.relics,
      this.rng,
      () => this.nextId('offer')
    );
    this.state.phase = 'SHOP';
    this.state.rngState = this.rng.getState();
    return this.state;
  }

  public buyShopItem(offerId: string): ShopActionResult {
    const res = buyShopOffer(this.state, offerId, () => this.nextId('deck'));
    this.state.rngState = this.rng.getState();
    return res;
  }

  public buyShopRelic(offerId: string): ShopActionResult {
    const res = buyRelicOffer(this.state, offerId);
    this.state.rngState = this.rng.getState();
    return res;
  }

  public rerollShop(): ShopActionResult {
    const res = rerollShopOffers(this.state, this.rng, () => this.nextId('offer'));
    this.state.rngState = this.rng.getState();
    return res;
  }

  public upgradeDeckChip(deckId: string): ShopActionResult {
    const res = upgradeOwnedChip(this.state, deckId);
    this.state.rngState = this.rng.getState();
    return res;
  }

  public purgeDeckChip(deckId: string): ShopActionResult {
    const res = purgeOwnedChip(this.state, deckId);
    this.state.rngState = this.rng.getState();
    return res;
  }

  public canUseEmergencyRevive(): boolean {
    return this.state.phase === 'GAME_OVER' && !this.state.reviveUsedInRun;
  }

  /**
   * Rewarded Ad Emergency Overclock Revive (once per Run):
   * Restores 1 Charge, resets phase to PLANNING, preserves board & sector score,
   * and ensures the player has a full hand.
   */
  public grantEmergencyRevive(): boolean {
    if (!this.canUseEmergencyRevive()) return false;
    this.state.reviveUsedInRun = true;
    this.state.chargesLeft = 1;
    this.state.placementsLeft = this.state.maxPlacementsPerCharge;
    this.state.placedThisChargeIds = [];
    this.state.phase = 'PLANNING';
    this.entropyTaxLedger.clear();
    this.drawUpToHandSize(this.state);
    this.state.rngState = this.rng.getState();
    return true;
  }

  public canUseSponsoredShopBoost(): boolean {
    return (
      this.state.phase === 'SHOP' &&
      this.state.shop !== null &&
      !this.state.shop.adBoostUsed
    );
  }

  public applySponsoredShopBoost(): ShopActionResult {
    const res = applySponsoredBoost(this.state, this.rng, () =>
      this.nextId('offer')
    );
    this.state.rngState = this.rng.getState();
    return res;
  }

  public advanceToNextSector(): RunState {
    if (
      this.state.phase !== 'SHOP' &&
      this.state.phase !== 'SECTOR_CLEARED' &&
      this.state.phase !== 'RUN_VICTORY'
    ) {
      return this.state;
    }
    if (this.state.phase === 'RUN_VICTORY') {
      this.state.endlessMode = true;
    }

    const next = getNextSectorCoords(this.state.ante, this.state.nodeIndex);
    const hasGlassCannon = this.state.relics.includes('GLASS_CANNON');
    const maxCharges = hasGlassCannon
      ? Math.max(2, MAX_CHARGES_PER_SECTOR - 1)
      : MAX_CHARGES_PER_SECTOR;

    let activeBossId: BossId | null = null;
    let lockedTiles: string[] = [];
    let quota = next.quota;
    let omegaShieldRemaining = 0;
    let maxPlacements = MAX_PLACEMENTS_PER_CHARGE;

    if (next.nodeType === 'ELITE') {
      activeBossId = this.pickBossForAnte(next.ante);
      lockedTiles = getInitialLockedTilesForBoss(activeBossId);
      if (activeBossId === 'OMEGA_FIREWALL') {
        quota = Math.round(quota * 1.35);
        omegaShieldRemaining = OMEGA_SHIELD_TRIGGERS;
      } else if (activeBossId === 'STATIC_INTERFERENCE') {
        maxPlacements = 2;
      }
    }

    this.state.ante = next.ante;
    this.state.nodeIndex = next.nodeIndex;
    this.state.nodeType = next.nodeType;
    this.state.sector = next.sector;
    this.state.quota = quota;
    this.state.sectorScore = 0;
    this.state.sectorCombatCredits = 0;
    this.state.chargesLeft = maxCharges;
    this.state.maxCharges = maxCharges;
    this.state.sectorExecutionOrdinal = 0;
    this.state.placementsLeft = maxPlacements;
    this.state.maxPlacementsPerCharge = maxPlacements;
    this.state.boardChips = [];
    this.state.placedThisChargeIds = [];
    this.state.lockedTiles = lockedTiles;
    this.state.activeBossId = activeBossId;
    this.state.omegaShieldRemaining = omegaShieldRemaining;
    this.state.entropyTaxZeroCreditPlacements = 0;
    this.state.offeredContractId =
      next.nodeType !== 'ELITE' ? this.rng.pick(ALL_CONTRACT_IDS) : null;
    this.state.contractDismissed = false;
    this.state.activeContractId = null;
    this.state.drawPile = this.rng.shuffle(this.state.ownedDeck);
    this.state.hand = [];
    this.state.discardPile = [];
    this.state.selectedHandId = null;
    this.state.lastSimulation = null;
    this.state.lastPayout = null;
    this.state.shop = null;
    this.state.phase = 'PLANNING';
    this.entropyTaxLedger.clear();

    this.drawUpToHandSize(this.state);
    this.state.rngState = this.rng.getState();
    return this.state;
  }
}
