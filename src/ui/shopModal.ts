import {
  CHIP_DEFS,
  getChipDescForLevel,
  levelBadge,
  levelRoman,
} from '../data/chips';
import { formatScore, getDict } from '../data/i18n';
import { MAX_RELICS, RELIC_DEFS } from '../data/relics';
import { calculateInterest, getNextSectorCoords } from '../engine/gameState';
import { getUpgradeCost, MIN_DECK_SIZE } from '../engine/shopEngine';
import { DeckCard, Lang, RunState } from '../engine/types';
import { portalAdapter } from '../platform/portalAdapter';

export type ShopSubView = 'STOCK' | 'UPGRADE' | 'PURGE';

export interface ShopModalCallbacks {
  onBuyOffer: (offerId: string) => void;
  onBuyRelic: (offerId: string) => void;
  onReroll: () => void;
  onSponsoredBoost: () => void;
  onUpgradeChip: (deckId: string) => void;
  onPurgeChip: (deckId: string) => void;
  onNextSector: () => void;
  onOpenDeckViewer: () => void;
  onCloseDeckViewer: () => void;
}

const RARITY_ORDER = { OVERCLOCK: 0, RARE: 1, COMMON: 2 } as const;

function sortDeckCards(cards: readonly DeckCard[]): DeckCard[] {
  return [...cards].sort((a, b) => {
    if (b.level !== a.level) return b.level - a.level;
    const ra = RARITY_ORDER[CHIP_DEFS[a.chipId].rarity];
    const rb = RARITY_ORDER[CHIP_DEFS[b.chipId].rarity];
    if (ra !== rb) return ra - rb;
    return a.chipId.localeCompare(b.chipId);
  });
}

export class ShopModalController {
  private shopOverlayEl: HTMLElement;
  private deckOverlayEl: HTMLElement;
  private cb: ShopModalCallbacks;
  private subView: ShopSubView = 'STOCK';
  private deckOpen = false;
  private feedbackMsg: { text: string; variant: 'ok' | 'warn' } | null = null;
  private feedbackTimer: number | null = null;

  constructor(
    shopOverlayEl: HTMLElement,
    deckOverlayEl: HTMLElement,
    callbacks: ShopModalCallbacks
  ) {
    this.shopOverlayEl = shopOverlayEl;
    this.deckOverlayEl = deckOverlayEl;
    this.cb = callbacks;
  }

  public resetSubView(): void {
    this.subView = 'STOCK';
  }

  public setDeckViewerOpen(open: boolean): void {
    this.deckOpen = open;
  }

  public isDeckViewerOpen(): boolean {
    return this.deckOpen;
  }

  public flashFeedback(text: string, variant: 'ok' | 'warn' = 'ok'): void {
    this.feedbackMsg = { text, variant };
    if (this.feedbackTimer !== null) {
      window.clearTimeout(this.feedbackTimer);
    }
    this.feedbackTimer = window.setTimeout(() => {
      this.feedbackMsg = null;
      this.feedbackTimer = null;
      const el = this.shopOverlayEl.querySelector('.ne-shop-feedback');
      if (el) el.classList.add('hidden');
    }, 2000);
  }

  public render(state: RunState, lang: Lang): void {
    this.renderShop(state, lang);
    this.renderDeckViewer(state, lang);
  }

  private renderShop(state: RunState, lang: Lang): void {
    if (state.phase !== 'SHOP' || !state.shop) {
      this.shopOverlayEl.classList.add('hidden');
      this.shopOverlayEl.innerHTML = '';
      this.subView = 'STOCK';
      return;
    }

    const dict = getDict(lang);
    const shop = state.shop;
    const next = getNextSectorCoords(state.ante, state.nodeIndex);
    const nextInterest = calculateInterest(state.credits, state.relics);
    const interestCap = state.relics.includes('CRYPTO_MINER') ? 10 : 5;

    const rerollLabel =
      state.freeShopRerolls > 0
        ? `↻ ${dict.shopReroll} (${dict.shopFreeTag} ×${state.freeShopRerolls})`
        : `↻ ${dict.shopReroll} (${shop.rerollCost}¢)`;

    const upgradeLabel =
      state.freeShopUpgrades > 0
        ? `▲ ${dict.shopUpgradeBay} (${dict.shopFreeTag} ×${state.freeShopUpgrades})`
        : `▲ ${dict.shopUpgradeBay} (${shop.upgradeCostMk2}¢/${shop.upgradeCostMk3}¢)`;

    const canReroll = state.freeShopRerolls > 0 || state.credits >= shop.rerollCost;

    this.shopOverlayEl.classList.remove('hidden');
    this.shopOverlayEl.innerHTML = `
      <div class="ne-shop-modal">
        <div class="ne-shop-header">
          <div>
            <div class="ne-shop-kicker">${dict.ante} ${String(state.ante).padStart(2, '0')} · ${dict.shopTitle}</div>
            <p class="ne-shop-sub">${dict.shopSub}</p>
          </div>
          <div class="ne-shop-wallet">
            <div class="ne-wallet-credits">${state.credits}¢</div>
            <div class="ne-wallet-interest">${dict.shopInterestHint} (max +${interestCap}¢ · now +${nextInterest}¢)</div>
          </div>
        </div>

        <div class="ne-shop-next-banner ${next.nodeType === 'ELITE' ? 'is-elite' : ''}">
          <span>${dict.shopNextPreview}: <strong>${dict.ante} ${next.ante} · ${dict.nodeLabel[next.nodeType]}</strong></span>
          <span>${dict.quota}: <strong>${formatScore(next.quota)}</strong></span>
        </div>

        <div class="ne-shop-feedback ${this.feedbackMsg ? `is-${this.feedbackMsg.variant}` : 'hidden'}">
          ${this.feedbackMsg?.text ?? ''}
        </div>

        <div class="ne-shop-body" id="ne-shop-body"></div>

        <div class="ne-shop-footer">
          <div class="ne-shop-services">
            ${
              this.subView === 'STOCK'
                ? `
                  <button type="button" class="ne-shop-btn ne-shop-btn-reroll" id="ne-shop-reroll" ${
                    canReroll ? '' : 'disabled'
                  }>
                    ${rerollLabel}
                  </button>
                  ${
                    portalAdapter.supportsAds
                      ? `<button type="button" class="ne-shop-btn ne-btn-ad-boost" id="ne-shop-ad-boost" ${
                          shop.adBoostUsed ? 'disabled' : ''
                        }>
                           ${
                             shop.adBoostUsed
                               ? `✓ ${dict.adBoostClaimed}`
                               : `▶ ${dict.watchAdShopBoostBtn}`
                           }
                         </button>`
                      : ''
                  }
                  <button type="button" class="ne-shop-btn ne-shop-btn-upgrade" id="ne-shop-open-upgrade">
                    ${upgradeLabel}
                  </button>
                  <button type="button" class="ne-shop-btn ne-shop-btn-purge" id="ne-shop-open-purge">
                    ✕ ${dict.shopPurgeProtocol} (${shop.purgeCost}¢)
                  </button>
                  <button type="button" class="ne-shop-btn ne-shop-btn-deck" id="ne-shop-open-deck">
                    ▤ ${dict.deckViewer} (${state.ownedDeck.length})
                  </button>
                `
                : `
                  <button type="button" class="ne-shop-btn ne-shop-btn-deck" id="ne-shop-back">
                    ${dict.shopBackToStock}
                  </button>
                `
            }
          </div>

          <button type="button" class="ne-btn-primary ne-shop-next-btn" id="ne-shop-next">
            ${dict.nextSectorBtn}
          </button>
        </div>
      </div>
    `;

    const bodyEl = this.shopOverlayEl.querySelector<HTMLElement>('#ne-shop-body')!;
    if (this.subView === 'STOCK') {
      this.renderStockAndRelics(bodyEl, state, lang);
    } else if (this.subView === 'UPGRADE') {
      this.renderUpgradePicker(bodyEl, state, lang);
    } else {
      this.renderPurgePicker(bodyEl, state, lang);
    }

    this.shopOverlayEl
      .querySelector<HTMLButtonElement>('#ne-shop-reroll')
      ?.addEventListener('click', () => this.cb.onReroll());
    this.shopOverlayEl
      .querySelector<HTMLButtonElement>('#ne-shop-ad-boost')
      ?.addEventListener('click', () => this.cb.onSponsoredBoost());
    this.shopOverlayEl
      .querySelector<HTMLButtonElement>('#ne-shop-open-upgrade')
      ?.addEventListener('click', () => {
        this.subView = 'UPGRADE';
        this.renderShop(state, lang);
      });
    this.shopOverlayEl
      .querySelector<HTMLButtonElement>('#ne-shop-open-purge')
      ?.addEventListener('click', () => {
        this.subView = 'PURGE';
        this.renderShop(state, lang);
      });
    this.shopOverlayEl
      .querySelector<HTMLButtonElement>('#ne-shop-open-deck')
      ?.addEventListener('click', () => this.cb.onOpenDeckViewer());
    this.shopOverlayEl
      .querySelector<HTMLButtonElement>('#ne-shop-back')
      ?.addEventListener('click', () => {
        this.subView = 'STOCK';
        this.renderShop(state, lang);
      });
    this.shopOverlayEl
      .querySelector<HTMLButtonElement>('#ne-shop-next')
      ?.addEventListener('click', () => this.cb.onNextSector());
  }

  private renderStockAndRelics(bodyEl: HTMLElement, state: RunState, lang: Lang): void {
    const dict = getDict(lang);
    const shop = state.shop!;
    const relicsFull = state.relics.length >= MAX_RELICS;

    bodyEl.innerHTML = `
      <div class="ne-shop-section-title">${dict.shopStock}</div>
      <div class="ne-shop-stock-grid"></div>
      <div class="ne-shop-section-title" style="margin-top: 14px;">
        ${dict.shopRelicShelf} · ${state.relics.length}/${MAX_RELICS}
      </div>
      <div class="ne-shop-relic-grid"></div>
    `;

    const chipGrid = bodyEl.querySelector<HTMLElement>('.ne-shop-stock-grid')!;
    for (const offer of shop.offers) {
      const def = CHIP_DEFS[offer.chipId];
      const canAfford = state.credits >= offer.price && !offer.sold;
      const cardEl = document.createElement('div');
      cardEl.className = `ne-shop-card rarity-${def.rarity.toLowerCase()} ${
        offer.sold ? 'is-sold' : ''
      }`;
      cardEl.style.setProperty('--chip-color', def.color);
      cardEl.innerHTML = `
        <div class="ne-shop-card-top">
          <span class="ne-card-rarity">${dict.rarity[def.rarity]}</span>
          <span class="ne-mk-badge mk-${offer.level}">${levelBadge(offer.level)}</span>
        </div>
        <div class="ne-shop-card-symbol">${def.symbol}</div>
        <div class="ne-shop-card-name">${def.name[lang]}</div>
        <p class="ne-shop-card-desc">${getChipDescForLevel(offer.chipId, offer.level, lang)}</p>
        <button type="button" class="ne-shop-buy-btn" ${canAfford ? '' : 'disabled'}>
          ${offer.sold ? dict.shopSold : `${dict.shopBuy} · ${offer.price}¢`}
        </button>
      `;

      cardEl
        .querySelector<HTMLButtonElement>('.ne-shop-buy-btn')
        ?.addEventListener('click', () => this.cb.onBuyOffer(offer.offerId));
      chipGrid.appendChild(cardEl);
    }

    const relicGrid = bodyEl.querySelector<HTMLElement>('.ne-shop-relic-grid')!;
    for (const ro of shop.relicOffers) {
      const def = RELIC_DEFS[ro.relicId];
      const canBuy = !ro.sold && !relicsFull && state.credits >= ro.price;
      const el = document.createElement('div');
      el.className = `ne-shop-relic-card ${ro.sold ? 'is-sold' : ''}`;
      el.style.setProperty('--chip-color', def.color);
      el.innerHTML = `
        <div class="ne-relic-icon-lg">${def.symbol}</div>
        <div class="ne-relic-card-info">
          <div class="ne-shop-card-top">
            <strong class="ne-relic-card-name">${def.name[lang]}</strong>
            <span class="ne-card-rarity">${dict.relicRarity[def.rarity]}</span>
          </div>
          <p class="ne-shop-card-desc">${def.desc[lang]}</p>
        </div>
        <button type="button" class="ne-shop-buy-btn ne-relic-buy-btn" ${canBuy ? '' : 'disabled'}>
          ${
            ro.sold
              ? dict.shopSold
              : relicsFull
                ? dict.shopRelicFull
                : `${dict.shopBuy} · ${ro.price}¢`
          }
        </button>
      `;

      el.querySelector<HTMLButtonElement>('.ne-relic-buy-btn')?.addEventListener(
        'click',
        () => this.cb.onBuyRelic(ro.offerId)
      );
      relicGrid.appendChild(el);
    }
  }

  private renderUpgradePicker(bodyEl: HTMLElement, state: RunState, lang: Lang): void {
    const dict = getDict(lang);
    const sorted = sortDeckCards(state.ownedDeck);
    const hasFree = state.freeShopUpgrades > 0;

    bodyEl.innerHTML = `
      <div class="ne-shop-section-title">
        ${dict.shopSelectUpgrade}${hasFree ? ` [${dict.shopFreeTag} ×${state.freeShopUpgrades}]` : ''}
      </div>
      <div class="ne-shop-deck-grid"></div>
    `;
    const grid = bodyEl.querySelector<HTMLElement>('.ne-shop-deck-grid')!;

    for (const card of sorted) {
      const def = CHIP_DEFS[card.chipId];
      const cost = getUpgradeCost(card.level);
      const canUpgrade = cost !== null && (hasFree || state.credits >= cost);

      const el = document.createElement('div');
      el.className = `ne-deck-tile mk-border-${card.level}`;
      el.style.setProperty('--chip-color', def.color);
      el.innerHTML = `
        <div class="ne-deck-tile-top">
          <span class="ne-mk-badge mk-${card.level}">${levelBadge(card.level)}</span>
          <span class="ne-card-rarity">${dict.rarity[def.rarity]}</span>
        </div>
        <div class="ne-deck-tile-sym">${def.symbol}</div>
        <div class="ne-deck-tile-name">${def.name[lang]}</div>
        <p class="ne-deck-tile-desc">${getChipDescForLevel(card.chipId, card.level, lang)}</p>
        <button type="button" class="ne-shop-buy-btn" ${canUpgrade ? '' : 'disabled'}>
          ${
            cost === null
              ? dict.shopMaxLevel
              : hasFree
                ? `▲ MK-${levelRoman((card.level + 1) as 2 | 3)} (${dict.shopFreeTag})`
                : `▲ MK-${levelRoman((card.level + 1) as 2 | 3)} (${cost}¢)`
          }
        </button>
      `;

      el.querySelector<HTMLButtonElement>('.ne-shop-buy-btn')?.addEventListener(
        'click',
        () => this.cb.onUpgradeChip(card.deckId)
      );
      grid.appendChild(el);
    }
  }

  private renderPurgePicker(bodyEl: HTMLElement, state: RunState, lang: Lang): void {
    const dict = getDict(lang);
    const shop = state.shop!;
    const sorted = sortDeckCards(state.ownedDeck);
    const atMinDeck = state.ownedDeck.length <= MIN_DECK_SIZE;

    bodyEl.innerHTML = `
      <div class="ne-shop-section-title">
        ${atMinDeck ? dict.shopMinDeckWarn : `${dict.shopSelectPurge} (${shop.purgeCost}¢)`}
      </div>
      <div class="ne-shop-deck-grid"></div>
    `;
    const grid = bodyEl.querySelector<HTMLElement>('.ne-shop-deck-grid')!;

    for (const card of sorted) {
      const def = CHIP_DEFS[card.chipId];
      const canPurge = !atMinDeck && state.credits >= shop.purgeCost;

      const el = document.createElement('div');
      el.className = `ne-deck-tile mk-border-${card.level}`;
      el.style.setProperty('--chip-color', def.color);
      el.innerHTML = `
        <div class="ne-deck-tile-top">
          <span class="ne-mk-badge mk-${card.level}">${levelBadge(card.level)}</span>
          <span class="ne-card-rarity">${dict.rarity[def.rarity]}</span>
        </div>
        <div class="ne-deck-tile-sym">${def.symbol}</div>
        <div class="ne-deck-tile-name">${def.name[lang]}</div>
        <p class="ne-deck-tile-desc">${getChipDescForLevel(card.chipId, card.level, lang)}</p>
        <button type="button" class="ne-shop-buy-btn ne-shop-purge-confirm" ${
          canPurge ? '' : 'disabled'
        }>
          ✕ ${dict.shopPurgeProtocol} (${shop.purgeCost}¢)
        </button>
      `;

      el.querySelector<HTMLButtonElement>('.ne-shop-buy-btn')?.addEventListener(
        'click',
        () => this.cb.onPurgeChip(card.deckId)
      );
      grid.appendChild(el);
    }
  }

  private renderDeckViewer(state: RunState, lang: Lang): void {
    if (!this.deckOpen) {
      this.deckOverlayEl.classList.add('hidden');
      this.deckOverlayEl.innerHTML = '';
      return;
    }

    const dict = getDict(lang);
    const sorted = sortDeckCards(state.ownedDeck);

    this.deckOverlayEl.classList.remove('hidden');
    this.deckOverlayEl.innerHTML = `
      <div class="ne-shop-modal ne-deck-modal">
        <div class="ne-shop-header">
          <div>
            <div class="ne-shop-kicker">${dict.deckModalTitle} (${sorted.length})</div>
            <p class="ne-shop-sub">${dict.deckModalSub}</p>
          </div>
          <button type="button" class="ne-btn-ghost" id="ne-deck-close">✕ ${dict.closeBtn}</button>
        </div>
        <div class="ne-shop-body">
          <div class="ne-shop-deck-grid" id="ne-deck-viewer-grid"></div>
        </div>
      </div>
    `;

    const grid = this.deckOverlayEl.querySelector<HTMLElement>('#ne-deck-viewer-grid')!;
    for (const card of sorted) {
      const def = CHIP_DEFS[card.chipId];
      const el = document.createElement('div');
      el.className = `ne-deck-tile mk-border-${card.level}`;
      el.style.setProperty('--chip-color', def.color);
      el.innerHTML = `
        <div class="ne-deck-tile-top">
          <span class="ne-mk-badge mk-${card.level}">${levelBadge(card.level)}</span>
          <span class="ne-card-rarity">${dict.rarity[def.rarity]}</span>
        </div>
        <div class="ne-deck-tile-sym">${def.symbol}</div>
        <div class="ne-deck-tile-name">${def.name[lang]}</div>
        <p class="ne-deck-tile-desc">${getChipDescForLevel(card.chipId, card.level, lang)}</p>
      `;
      grid.appendChild(el);
    }

    this.deckOverlayEl
      .querySelector<HTMLButtonElement>('#ne-deck-close')
      ?.addEventListener('click', () => this.cb.onCloseDeckViewer());
    this.deckOverlayEl.onclick = (e) => {
      if (e.target === this.deckOverlayEl) this.cb.onCloseDeckViewer();
    };
  }
}
