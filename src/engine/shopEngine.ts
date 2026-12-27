import { ALL_CHIP_IDS, CHIP_DEFS } from '../data/chips';
import { ALL_RELIC_IDS, MAX_RELICS, RELIC_DEFS } from '../data/relics';
import { SeededRng } from './rng';
import {
  ChipId,
  ChipLevel,
  ChipRarity,
  DeckCard,
  RelicId,
  RelicOffer,
  RunState,
  ShopOffer,
  ShopState,
} from './types';

export const SHOP_STOCK_SIZE = 4;
export const RELIC_SHELF_SIZE = 2;
export const INITIAL_REROLL_COST = 3;
export const REROLL_STEP_COST = 2;
export const UPGRADE_COST_MK2 = 6;
export const UPGRADE_COST_MK3 = 10;
export const INITIAL_PURGE_COST = 4;
export const PURGE_STEP_COST = 2;
export const MIN_DECK_SIZE = 5;

const CHIPS_BY_RARITY: Record<ChipRarity, ChipId[]> = {
  COMMON: ALL_CHIP_IDS.filter((id) => CHIP_DEFS[id].rarity === 'COMMON'),
  RARE: ALL_CHIP_IDS.filter((id) => CHIP_DEFS[id].rarity === 'RARE'),
  OVERCLOCK: ALL_CHIP_IDS.filter((id) => CHIP_DEFS[id].rarity === 'OVERCLOCK'),
};

export function getRarityWeightsForAnte(ante: number): {
  common: number;
  rare: number;
  overclock: number;
} {
  if (ante <= 1) return { common: 0.65, rare: 0.27, overclock: 0.08 };
  if (ante <= 3) return { common: 0.5, rare: 0.36, overclock: 0.14 };
  if (ante <= 5) return { common: 0.36, rare: 0.42, overclock: 0.22 };
  return { common: 0.25, rare: 0.45, overclock: 0.3 };
}

export function getPurgeCost(purgeCount: number): number {
  return INITIAL_PURGE_COST + purgeCount * PURGE_STEP_COST;
}

export function getUpgradeCost(currentLevel: ChipLevel): number | null {
  if (currentLevel === 1) return UPGRADE_COST_MK2;
  if (currentLevel === 2) return UPGRADE_COST_MK3;
  return null;
}

function rollRarity(ante: number, rng: SeededRng): ChipRarity {
  const w = getRarityWeightsForAnte(ante);
  const r = rng.next();
  if (r < w.common) return 'COMMON';
  if (r < w.common + w.rare) return 'RARE';
  return 'OVERCLOCK';
}

export function generateOffers(
  ante: number,
  rng: SeededRng,
  createOfferId: () => string
): ShopOffer[] {
  const offers: ShopOffer[] = [];
  const usedIds = new Set<ChipId>();

  for (let i = 0; i < SHOP_STOCK_SIZE; i++) {
    const rarity = rollRarity(ante, rng);
    let pool = CHIPS_BY_RARITY[rarity].filter((id) => !usedIds.has(id));
    if (pool.length === 0) {
      pool = ALL_CHIP_IDS.filter((id) => !usedIds.has(id));
    }
    const chipId = rng.pick(pool);
    usedIds.add(chipId);
    const def = CHIP_DEFS[chipId];
    offers.push({
      offerId: createOfferId(),
      chipId,
      level: 1,
      price: def.price,
      sold: false,
    });
  }

  return offers;
}

export function generateRelicOffers(
  ownedRelics: readonly RelicId[],
  rng: SeededRng,
  createOfferId: () => string
): RelicOffer[] {
  const ownedSet = new Set(ownedRelics);
  const available = rng.shuffle(ALL_RELIC_IDS.filter((id) => !ownedSet.has(id)));
  const chosen = available.slice(0, RELIC_SHELF_SIZE);
  return chosen.map((relicId) => ({
    offerId: createOfferId(),
    relicId,
    price: RELIC_DEFS[relicId].price,
    sold: false,
  }));
}

export function rollBossRelicChoices(
  ownedRelics: readonly RelicId[],
  rng: SeededRng,
  count = 3
): RelicId[] {
  const ownedSet = new Set(ownedRelics);
  const available = rng.shuffle(ALL_RELIC_IDS.filter((id) => !ownedSet.has(id)));
  return available.slice(0, count);
}

export function createShopState(
  ante: number,
  purgeCount: number,
  ownedRelics: readonly RelicId[],
  rng: SeededRng,
  createOfferId: () => string
): ShopState {
  return {
    offers: generateOffers(ante, rng, createOfferId),
    relicOffers: generateRelicOffers(ownedRelics, rng, createOfferId),
    rerollCost: INITIAL_REROLL_COST,
    upgradeCostMk2: UPGRADE_COST_MK2,
    upgradeCostMk3: UPGRADE_COST_MK3,
    purgeCost: getPurgeCost(purgeCount),
    adBoostUsed: false,
  };
}

export interface ShopActionResult {
  ok: boolean;
  reason?:
    | 'NOT_IN_SHOP'
    | 'OFFER_NOT_FOUND'
    | 'ALREADY_SOLD'
    | 'INSUFFICIENT_CREDITS'
    | 'CARD_NOT_FOUND'
    | 'ALREADY_MAX_LEVEL'
    | 'MIN_DECK_SIZE'
    | 'RELIC_SLOTS_FULL'
    | 'ALREADY_OWNED'
    | 'AD_BOOST_ALREADY_USED';
  card?: DeckCard;
  relicId?: RelicId;
}

export function buyShopOffer(
  state: RunState,
  offerId: string,
  createDeckId: () => string
): ShopActionResult {
  if (state.phase !== 'SHOP' || !state.shop) {
    return { ok: false, reason: 'NOT_IN_SHOP' };
  }
  const offer = state.shop.offers.find((o) => o.offerId === offerId);
  if (!offer) return { ok: false, reason: 'OFFER_NOT_FOUND' };
  if (offer.sold) return { ok: false, reason: 'ALREADY_SOLD' };
  if (state.credits < offer.price) {
    return { ok: false, reason: 'INSUFFICIENT_CREDITS' };
  }

  state.credits -= offer.price;
  offer.sold = true;
  const newCard: DeckCard = {
    deckId: createDeckId(),
    chipId: offer.chipId,
    level: offer.level,
  };
  state.ownedDeck.push(newCard);
  return { ok: true, card: newCard };
}

export function buyRelicOffer(
  state: RunState,
  offerId: string
): ShopActionResult {
  if (state.phase !== 'SHOP' || !state.shop) {
    return { ok: false, reason: 'NOT_IN_SHOP' };
  }
  if (state.relics.length >= MAX_RELICS) {
    return { ok: false, reason: 'RELIC_SLOTS_FULL' };
  }
  const offer = state.shop.relicOffers.find((o) => o.offerId === offerId);
  if (!offer) return { ok: false, reason: 'OFFER_NOT_FOUND' };
  if (offer.sold) return { ok: false, reason: 'ALREADY_SOLD' };
  if (state.relics.includes(offer.relicId)) {
    return { ok: false, reason: 'ALREADY_OWNED' };
  }
  if (state.credits < offer.price) {
    return { ok: false, reason: 'INSUFFICIENT_CREDITS' };
  }

  state.credits -= offer.price;
  offer.sold = true;
  state.relics.push(offer.relicId);
  return { ok: true, relicId: offer.relicId };
}

export function rerollShopOffers(
  state: RunState,
  rng: SeededRng,
  createOfferId: () => string
): ShopActionResult {
  if (state.phase !== 'SHOP' || !state.shop) {
    return { ok: false, reason: 'NOT_IN_SHOP' };
  }

  if (state.freeShopRerolls > 0) {
    state.freeShopRerolls -= 1;
  } else {
    if (state.credits < state.shop.rerollCost) {
      return { ok: false, reason: 'INSUFFICIENT_CREDITS' };
    }
    state.credits -= state.shop.rerollCost;
    state.shop.rerollCost += REROLL_STEP_COST;
  }

  state.shop.offers = generateOffers(state.ante, rng, createOfferId);
  state.shop.relicOffers = generateRelicOffers(state.relics, rng, createOfferId);
  return { ok: true };
}

export const SPONSORED_SHOP_CREDIT_BONUS = 3;

/**
 * Rewarded Ad Shop Boost (once per Shop visit):
 * Grants +3 Credits and rerolls all shop stock without escalating rerollCost.
 */
export function applySponsoredBoost(
  state: RunState,
  rng: SeededRng,
  createOfferId: () => string
): ShopActionResult {
  if (state.phase !== 'SHOP' || !state.shop) {
    return { ok: false, reason: 'NOT_IN_SHOP' };
  }
  if (state.shop.adBoostUsed) {
    return { ok: false, reason: 'AD_BOOST_ALREADY_USED' };
  }

  state.shop.adBoostUsed = true;
  state.credits += SPONSORED_SHOP_CREDIT_BONUS;
  state.shop.offers = generateOffers(state.ante, rng, createOfferId);
  state.shop.relicOffers = generateRelicOffers(state.relics, rng, createOfferId);
  return { ok: true };
}

export function upgradeOwnedChip(
  state: RunState,
  deckId: string
): ShopActionResult {
  if (state.phase !== 'SHOP' || !state.shop) {
    return { ok: false, reason: 'NOT_IN_SHOP' };
  }
  const card = state.ownedDeck.find((c) => c.deckId === deckId);
  if (!card) return { ok: false, reason: 'CARD_NOT_FOUND' };
  const cost = getUpgradeCost(card.level);
  if (cost === null) return { ok: false, reason: 'ALREADY_MAX_LEVEL' };

  if (state.freeShopUpgrades > 0) {
    state.freeShopUpgrades -= 1;
  } else {
    if (state.credits < cost) return { ok: false, reason: 'INSUFFICIENT_CREDITS' };
    state.credits -= cost;
  }

  card.level = (card.level + 1) as ChipLevel;
  return { ok: true, card };
}

export function purgeOwnedChip(
  state: RunState,
  deckId: string
): ShopActionResult {
  if (state.phase !== 'SHOP' || !state.shop) {
    return { ok: false, reason: 'NOT_IN_SHOP' };
  }
  if (state.ownedDeck.length <= MIN_DECK_SIZE) {
    return { ok: false, reason: 'MIN_DECK_SIZE' };
  }
  const idx = state.ownedDeck.findIndex((c) => c.deckId === deckId);
  if (idx === -1) return { ok: false, reason: 'CARD_NOT_FOUND' };

  const cost = state.shop.purgeCost;
  if (state.credits < cost) return { ok: false, reason: 'INSUFFICIENT_CREDITS' };

  state.credits -= cost;
  const [removed] = state.ownedDeck.splice(idx, 1);
  state.purgeCount += 1;
  state.shop.purgeCost = getPurgeCost(state.purgeCount);
  return { ok: true, card: removed };
}
