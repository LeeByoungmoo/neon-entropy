import { PORTAL_LINKS } from '../config/links';
import { BOSS_DEFS, OMEGA_SHIELD_TRIGGERS } from '../data/bosses';
import {
  CHIP_DEFS,
  getChipDescForLevel,
  getEffectiveMaxDurability,
  levelBadge,
  levelRoman,
} from '../data/chips';
import { CONTRACT_DEFS } from '../data/contracts';
import { formatMult, formatScore, getDict } from '../data/i18n';
import { MAX_RELICS, RELIC_DEFS } from '../data/relics';
import {
  BossId,
  ChipId,
  ChipLevel,
  ContractId,
  HandCard,
  Lang,
  PlacedChip,
  RelicId,
  RunState,
  SavedMeta,
  SimulationResult,
} from '../engine/types';
import { portalAdapter } from '../platform/portalAdapter';

export interface HudCallbacks {
  onSelectHand: (handId: string | null) => void;
  onRotateHand: (handId: string) => void;
  onExecute: () => void;
  onUndo: () => void;
  onToggleLang: () => void;
  onToggleMute: () => void;
  onToggleCrt: () => void;
  onOpenMenu: () => void;
  onContinueRun: () => void;
  onNewStandardRun: () => void;
  onStartDailyRun: () => void;
  onProceedAfterClear: () => void;
  onPickBossRelic: (relicId: RelicId | null) => void;
  onAcceptContract: () => void;
  onDismissContract: () => void;
  onOpenDeckViewer: () => void;
  onDownloadSharePng: () => void;
  onCopyShareText: () => void;
  onRewardedRevive: () => void;
  onInspectChip: (info: InspectorPayload | null) => void;
  onStartDrag: (card: HandCard, event: PointerEvent) => void;
}

export interface InspectorPayload {
  kind: 'CORE' | 'CHIP' | 'RELIC' | 'BOSS' | 'CONTRACT' | 'LOCKED';
  chipId?: ChipId;
  level?: ChipLevel;
  rotation?: number;
  durability?: number | null;
  shattered?: boolean;
  sectorBonusScore?: number;
  relicId?: RelicId;
  bossId?: BossId;
  contractId?: ContractId;
}

export interface LiveExecutionMetrics {
  baseScore: number;
  mult: number;
  output: number;
  comboCount: number;
  liveCreditsEarned?: number;
  hitStepCap?: boolean;
}

export interface TitleScreenContext {
  visible: boolean;
  hasSavedRun: boolean;
  todayKey: string;
}

export class HudController {
  private root: HTMLElement;
  private cb: HudCallbacks;

  private canvasEl!: HTMLCanvasElement;
  private anteEl!: HTMLElement;
  private nodeBadgeEl!: HTMLElement;
  private creditsPillEl!: HTMLElement;
  private bestEl!: HTMLElement;
  private seedEl!: HTMLElement;
  private quotaLabelEl!: HTMLElement;
  private quotaFillEl!: HTMLElement;
  private quotaTextEl!: HTMLElement;
  private baseScoreEl!: HTMLElement;
  private multEl!: HTMLElement;
  private outputEl!: HTMLElement;
  private comboTagEl!: HTMLElement;
  private chargesEl!: HTMLElement;
  private placementsEl!: HTMLElement;
  private relicBarEl!: HTMLElement;
  private modifiersStripEl!: HTMLElement;
  private deckBtnEl!: HTMLButtonElement;
  private handGridEl!: HTMLElement;
  private handTitleEl!: HTMLElement;
  private handHintEl!: HTMLElement;
  private executeBtn!: HTMLButtonElement;
  private undoBtn!: HTMLButtonElement;
  private langBtn!: HTMLButtonElement;
  private muteBtn!: HTMLButtonElement;
  private crtBtn!: HTMLButtonElement;
  private shareBtn!: HTMLButtonElement;
  private menuBtn!: HTMLButtonElement;
  private inspectorEl!: HTMLElement;
  private previewBadgeEl!: HTMLElement;
  private toastEl!: HTMLElement;
  private overlayEl!: HTMLElement;
  private shopOverlayEl!: HTMLElement;
  private deckOverlayEl!: HTMLElement;
  private titleOverlayEl!: HTMLElement;
  private adShieldEl!: HTMLElement;
  private testAdsPillEl!: HTMLElement;

  private toastTimer: number | null = null;
  private currentInspector: InspectorPayload | null = null;

  constructor(root: HTMLElement, callbacks: HudCallbacks) {
    this.root = root;
    this.cb = callbacks;
    this.mountSkeleton();
    this.bindStaticEvents();
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvasEl;
  }

  public getShopOverlay(): HTMLElement {
    return this.shopOverlayEl;
  }

  public getDeckOverlay(): HTMLElement {
    return this.deckOverlayEl;
  }

  private mountSkeleton(): void {
    this.root.innerHTML = `
      <div class="ne-shell">
        <header class="ne-topbar">
          <div class="ne-brand">
            <div class="ne-logo-mark">⚡</div>
            <div class="ne-brand-text">
              <h1 class="ne-title">NEON ENTROPY</h1>
              <span class="ne-subtitle">OVERCLOCK</span>
            </div>
          </div>

          <div class="ne-top-meta">
            <span class="ne-meta-pill ne-credits-pill" id="ne-credits-pill">0¢</span>
            <span class="ne-meta-pill" id="ne-best-pill">BEST 0</span>
            <span class="ne-meta-pill ne-seed-pill" id="ne-seed-pill">SEED #0</span>
            <span class="ne-meta-pill ne-test-ads-pill hidden" id="ne-test-ads-pill">TEST ADS</span>
          </div>

          <div class="ne-top-actions">
            <button type="button" class="ne-btn-ghost" id="ne-share-btn">⇪ SHARE</button>
            <button type="button" class="ne-btn-ghost" id="ne-crt-btn">CRT: ON</button>
            <button type="button" class="ne-btn-ghost" id="ne-lang-btn">EN → 한</button>
            <button type="button" class="ne-btn-ghost" id="ne-mute-btn">SFX ON</button>
            <button type="button" class="ne-btn-ghost ne-btn-danger-ghost" id="ne-menu-btn">☰ MENU</button>
          </div>
        </header>

        <section class="ne-telemetry" id="ne-telemetry">
          <div class="ne-sector-box" id="ne-sector-box">
            <span class="ne-label" id="ne-ante-label">ANTE 01/08</span>
            <strong class="ne-sector-val" id="ne-ante-val">S-01</strong>
            <span class="ne-node-badge" id="ne-node-badge">NODE A · STANDARD</span>
          </div>

          <div class="ne-quota-box">
            <div class="ne-quota-head">
              <span class="ne-label" id="ne-quota-label">QUOTA</span>
              <span class="ne-quota-numbers" id="ne-quota-text">0 / 150</span>
            </div>
            <div class="ne-quota-track">
              <div class="ne-quota-fill" id="ne-quota-fill" style="width: 0%"></div>
            </div>
          </div>

          <div class="ne-math-box">
            <div class="ne-math-cell ne-math-score">
              <span class="ne-math-label" id="ne-lbl-score">BASE</span>
              <strong id="ne-base-score">0</strong>
            </div>
            <span class="ne-math-op">×</span>
            <div class="ne-math-cell ne-math-mult">
              <span class="ne-math-label" id="ne-lbl-mult">MULT</span>
              <strong id="ne-mult">1x</strong>
            </div>
            <span class="ne-math-op">=</span>
            <div class="ne-math-cell ne-math-output">
              <span class="ne-math-label" id="ne-lbl-output">OUTPUT</span>
              <strong id="ne-output">0</strong>
            </div>
            <span class="ne-combo-tag hidden" id="ne-combo-tag">0 HIT</span>
          </div>

          <div class="ne-resource-box">
            <div class="ne-res-row">
              <span class="ne-label" id="ne-lbl-charges">CHARGES</span>
              <div class="ne-pips" id="ne-charges-pips"></div>
            </div>
            <div class="ne-res-row">
              <span class="ne-label" id="ne-lbl-slots">SLOTS</span>
              <div class="ne-pips" id="ne-slots-pips"></div>
            </div>
          </div>
        </section>

        <section class="ne-relic-bar" id="ne-relic-bar"></section>
        <section class="ne-modifiers-strip hidden" id="ne-modifiers-strip"></section>

        <main class="ne-main">
          <div class="ne-board-stage">
            <div class="ne-preview-badge hidden" id="ne-preview-badge"></div>
            <div class="ne-canvas-wrap">
              <canvas id="ne-grid-canvas" aria-label="5x5 Quantum Grid"></canvas>
            </div>
            <div class="ne-toast hidden" id="ne-toast"></div>
          </div>

          <aside class="ne-control-dock">
            <div class="ne-inspector" id="ne-inspector"></div>

            <div class="ne-hand-panel">
              <div class="ne-hand-header">
                <span class="ne-hand-title" id="ne-hand-title">CIRCUIT HAND</span>
                <button type="button" class="ne-deck-pill ne-deck-btn" id="ne-deck-btn">
                  ▤ DECK 16
                </button>
              </div>
              <p class="ne-hand-hint" id="ne-hand-hint"></p>
              <div class="ne-hand-grid" id="ne-hand-grid"></div>
            </div>

            <div class="ne-action-row">
              <button type="button" class="ne-btn-undo" id="ne-undo-btn">↩ UNDO</button>
              <button type="button" class="ne-btn-execute" id="ne-execute-btn">
                <span class="ne-exec-icon">⚡</span>
                <span class="ne-exec-label">EXECUTE</span>
              </button>
            </div>
          </aside>
        </main>

        <div class="ne-overlay hidden" id="ne-overlay"></div>
        <div class="ne-overlay hidden" id="ne-shop-overlay"></div>
        <div class="ne-overlay hidden" id="ne-deck-overlay"></div>
        <div class="ne-overlay hidden" id="ne-title-overlay"></div>
        <div class="ne-ad-shield hidden" id="ne-ad-shield"></div>
      </div>
    `;

    this.canvasEl = this.q<HTMLCanvasElement>('#ne-grid-canvas');
    this.anteEl = this.q('#ne-ante-val');
    this.nodeBadgeEl = this.q('#ne-node-badge');
    this.creditsPillEl = this.q('#ne-credits-pill');
    this.bestEl = this.q('#ne-best-pill');
    this.seedEl = this.q('#ne-seed-pill');
    this.quotaLabelEl = this.q('#ne-quota-label');
    this.quotaFillEl = this.q('#ne-quota-fill');
    this.quotaTextEl = this.q('#ne-quota-text');
    this.baseScoreEl = this.q('#ne-base-score');
    this.multEl = this.q('#ne-mult');
    this.outputEl = this.q('#ne-output');
    this.comboTagEl = this.q('#ne-combo-tag');
    this.chargesEl = this.q('#ne-charges-pips');
    this.placementsEl = this.q('#ne-slots-pips');
    this.relicBarEl = this.q('#ne-relic-bar');
    this.modifiersStripEl = this.q('#ne-modifiers-strip');
    this.deckBtnEl = this.q<HTMLButtonElement>('#ne-deck-btn');
    this.handGridEl = this.q('#ne-hand-grid');
    this.handTitleEl = this.q('#ne-hand-title');
    this.handHintEl = this.q('#ne-hand-hint');
    this.executeBtn = this.q<HTMLButtonElement>('#ne-execute-btn');
    this.undoBtn = this.q<HTMLButtonElement>('#ne-undo-btn');
    this.langBtn = this.q<HTMLButtonElement>('#ne-lang-btn');
    this.muteBtn = this.q<HTMLButtonElement>('#ne-mute-btn');
    this.crtBtn = this.q<HTMLButtonElement>('#ne-crt-btn');
    this.shareBtn = this.q<HTMLButtonElement>('#ne-share-btn');
    this.menuBtn = this.q<HTMLButtonElement>('#ne-menu-btn');
    this.inspectorEl = this.q('#ne-inspector');
    this.previewBadgeEl = this.q('#ne-preview-badge');
    this.toastEl = this.q('#ne-toast');
    this.overlayEl = this.q('#ne-overlay');
    this.shopOverlayEl = this.q('#ne-shop-overlay');
    this.deckOverlayEl = this.q('#ne-deck-overlay');
    this.titleOverlayEl = this.q('#ne-title-overlay');
    this.adShieldEl = this.q('#ne-ad-shield');
    this.testAdsPillEl = this.q('#ne-test-ads-pill');
  }

  private q<T extends HTMLElement = HTMLElement>(selector: string): T {
    const el = this.root.querySelector<T>(selector);
    if (!el) throw new Error(`Missing HUD element: ${selector}`);
    return el;
  }

  private bindStaticEvents(): void {
    this.executeBtn.addEventListener('click', () => this.cb.onExecute());
    this.undoBtn.addEventListener('click', () => this.cb.onUndo());
    this.langBtn.addEventListener('click', () => this.cb.onToggleLang());
    this.muteBtn.addEventListener('click', () => this.cb.onToggleMute());
    this.crtBtn.addEventListener('click', () => this.cb.onToggleCrt());
    this.shareBtn.addEventListener('click', () => this.cb.onDownloadSharePng());
    this.menuBtn.addEventListener('click', () => this.cb.onOpenMenu());
    this.deckBtnEl.addEventListener('click', () => this.cb.onOpenDeckViewer());
  }

  public showToast(message: string, variant: 'info' | 'warn' | 'gold' = 'info'): void {
    this.toastEl.textContent = message;
    this.toastEl.className = `ne-toast ne-toast-${variant}`;
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
    }
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.add('hidden');
      this.toastTimer = null;
    }, 2500);
  }

  public setAdShieldVisible(visible: boolean, lang: Lang): void {
    if (!visible) {
      this.adShieldEl.classList.add('hidden');
      this.adShieldEl.innerHTML = '';
      return;
    }
    this.adShieldEl.classList.remove('hidden');
    this.adShieldEl.innerHTML = `
      <div class="ne-ad-shield-badge">${getDict(lang).adBreakBanner}</div>
    `;
  }

  public setInspector(payload: InspectorPayload | null, lang: Lang): void {
    this.currentInspector = payload;
    this.renderInspector(lang);
  }

  public updateTrajectoryBadge(
    sim: SimulationResult | null,
    state: RunState,
    lang: Lang
  ): void {
    if (!sim || state.phase !== 'PLANNING') {
      this.previewBadgeEl.classList.add('hidden');
      return;
    }

    const dict = getDict(lang);
    const hits = sim.triggerCount;
    const isBlind = state.activeContractId === 'BLIND_PROTOCOL';
    const breachesQuota = !isBlind && state.sectorScore + sim.totalOutput >= state.quota;

    this.previewBadgeEl.classList.remove('hidden');
    this.previewBadgeEl.classList.toggle('is-breach', breachesQuota);
    this.previewBadgeEl.classList.toggle('is-cap', sim.hitStepCap);

    const extraTag = sim.hitStepCap
      ? `<span class="ne-prev-chip ne-prev-cap">∞ ${sim.effectiveStepCap} ${dict.estLoopCap}</span>`
      : breachesQuota
        ? `<span class="ne-prev-chip ne-prev-breach">★ ${dict.estQuotaBreach}</span>`
        : '';

    this.previewBadgeEl.innerHTML = `
      <span class="ne-prev-title">⚡ ${dict.estPath}:</span>
      <strong>${hits} ${dict.estHits}</strong>
      <span class="ne-prev-sep">│</span>
      <strong class="ne-prev-pts">${
        isBlind ? dict.estBlindPts : `~${formatScore(sim.totalOutput)} ${dict.estPts}`
      }</strong>
      ${!isBlind && sim.creditsEarned > 0 ? `<span class="ne-prev-credit">+${sim.creditsEarned}¢</span>` : ''}
      ${extraTag}
    `;
  }

  public updateLiveMetrics(
    state: RunState,
    metrics: LiveExecutionMetrics,
    lang: Lang
  ): void {
    this.baseScoreEl.textContent = formatScore(metrics.baseScore);
    this.multEl.textContent = formatMult(metrics.mult);
    this.outputEl.textContent = formatScore(metrics.output);

    this.bumpEl(this.baseScoreEl);
    if (metrics.mult > 1) this.bumpEl(this.multEl);
    this.bumpEl(this.outputEl);

    if (metrics.liveCreditsEarned !== undefined) {
      this.creditsPillEl.textContent = `${state.credits + metrics.liveCreditsEarned}¢`;
    }

    if (metrics.comboCount > 0) {
      this.comboTagEl.classList.remove('hidden');
      this.comboTagEl.textContent = `${metrics.comboCount} HIT`;
      this.bumpEl(this.comboTagEl);
    }

    const projectedSectorScore = state.sectorScore + metrics.output;
    const pct = Math.min(100, (projectedSectorScore / Math.max(1, state.quota)) * 100);
    this.quotaFillEl.style.width = `${pct.toFixed(1)}%`;
    this.quotaFillEl.classList.toggle('is-breached', projectedSectorScore >= state.quota);
    this.quotaTextEl.textContent = `${formatScore(projectedSectorScore)} / ${formatScore(state.quota)}`;

    if (metrics.hitStepCap) {
      this.showToast(getDict(lang).stepCapBanner, 'gold');
    }
  }

  private bumpEl(el: HTMLElement): void {
    el.classList.remove('ne-pop');
    void el.offsetWidth;
    el.classList.add('ne-pop');
  }

  public render(
    state: RunState,
    meta: SavedMeta,
    titleCtx: TitleScreenContext,
    canOfferContract: boolean
  ): void {
    const dict = getDict(meta.lang);

    this.q('.ne-title').textContent = dict.title;
    this.q('.ne-subtitle').textContent = dict.subtitle;
    this.creditsPillEl.textContent = `${state.credits}¢`;
    this.bestEl.textContent = `${dict.bestRun} ${formatScore(meta.bestRunScore)}`;
    this.seedEl.textContent =
      state.runMode === 'DAILY' && state.dailyDateKey
        ? `★ ${dict.dailyBadge} ${state.dailyDateKey}`
        : `${dict.seedLabel} #${(state.seed % 100000).toString().padStart(5, '0')}`;
    this.seedEl.classList.toggle('is-daily', state.runMode === 'DAILY');

    if (portalAdapter.isTestAdMode) {
      this.testAdsPillEl.classList.remove('hidden');
      this.testAdsPillEl.textContent = `▶ ${dict.testAdsPill}`;
    } else {
      this.testAdsPillEl.classList.add('hidden');
    }

    this.shareBtn.textContent = `⇪ ${dict.shareBtn}`;
    this.crtBtn.textContent = meta.crtEnabled ? dict.crtOn : dict.crtLite;
    this.langBtn.textContent = meta.lang === 'en' ? 'EN → 한' : '한 → EN';
    this.muteBtn.textContent = meta.muted ? `🔇 ${dict.soundOff}` : `🔊 ${dict.soundOn}`;
    this.menuBtn.textContent = `☰ ${dict.menuBtn}`;

    const sectorBox = this.q('#ne-sector-box');
    const isElite = state.nodeType === 'ELITE';
    sectorBox.classList.toggle('is-elite', isElite);
    this.q('#ne-ante-label').textContent = state.endlessMode
      ? `${dict.ante} ${state.ante} ∞`
      : `${dict.ante} ${String(state.ante).padStart(2, '0')}/08`;
    this.anteEl.textContent = `${dict.sector} ${String(state.sector).padStart(2, '0')}`;
    this.nodeBadgeEl.textContent = dict.nodeLabel[state.nodeType];
    this.nodeBadgeEl.className = `ne-node-badge node-${state.nodeType.toLowerCase()}`;

    this.quotaLabelEl.textContent = dict.quota;
    this.q('#ne-lbl-score').textContent = dict.score;
    this.q('#ne-lbl-mult').textContent = dict.mult;
    this.q('#ne-lbl-output').textContent = dict.output;
    this.q('#ne-lbl-charges').textContent = dict.charges;
    this.q('#ne-lbl-slots').textContent = dict.placements;

    const pct = Math.min(100, (state.sectorScore / Math.max(1, state.quota)) * 100);
    this.quotaFillEl.style.width = `${pct.toFixed(1)}%`;
    this.quotaFillEl.classList.toggle('is-breached', state.sectorScore >= state.quota);
    this.quotaTextEl.textContent = `${formatScore(state.sectorScore)} / ${formatScore(state.quota)}`;

    if (state.phase !== 'EXECUTING') {
      const last = state.lastSimulation;
      this.baseScoreEl.textContent = formatScore(last ? last.finalBaseScore : 0);
      this.multEl.textContent = formatMult(last ? last.finalMult : 1);
      this.outputEl.textContent = formatScore(last ? last.totalOutput : 0);
      if (!last) {
        this.comboTagEl.classList.add('hidden');
      }
    }

    this.chargesEl.innerHTML = Array.from({ length: state.maxCharges }, (_, i) => {
      const filled = i < state.chargesLeft;
      return `<span class="ne-pip ne-pip-charge ${filled ? 'filled' : ''}"></span>`;
    }).join('');

    this.placementsEl.innerHTML = Array.from(
      { length: state.maxPlacementsPerCharge },
      (_, i) => {
        const filled = i < state.placementsLeft;
        return `<span class="ne-pip ne-pip-slot ${filled ? 'filled' : ''}"></span>`;
      }
    ).join('');

    this.renderRelicBar(state, meta.lang);
    this.renderModifiersStrip(state, meta.lang, canOfferContract);

    this.handTitleEl.textContent = dict.handTitle;
    this.handHintEl.textContent = dict.handHint;
    this.deckBtnEl.textContent = `▤ ${dict.deckViewer} ${state.drawPile.length}/${state.ownedDeck.length}`;

    this.renderHand(state, meta.lang);

    const isPlanning = state.phase === 'PLANNING';
    this.executeBtn.disabled = !isPlanning || state.chargesLeft <= 0;
    this.executeBtn.classList.toggle('is-executing', state.phase === 'EXECUTING');
    this.q('.ne-exec-label').textContent =
      state.phase === 'EXECUTING' ? dict.executing : dict.execute;

    this.undoBtn.disabled = !isPlanning || state.placedThisChargeIds.length === 0;
    this.undoBtn.textContent = `↩ ${dict.undo}`;

    if (!this.currentInspector && state.selectedHandId) {
      const selected = state.hand.find((h) => h.handId === state.selectedHandId);
      if (selected) {
        this.currentInspector = {
          kind: 'CHIP',
          chipId: selected.chipId,
          level: selected.level,
          rotation: selected.rotation,
          durability: getEffectiveMaxDurability(selected.chipId, selected.level),
        };
      }
    }
    this.renderInspector(meta.lang);
    this.renderOverlay(state, meta.lang);
    this.renderTitleOverlay(titleCtx, meta);
  }

  private renderRelicBar(state: RunState, lang: Lang): void {
    const dict = getDict(lang);
    this.relicBarEl.innerHTML = `
      <span class="ne-relic-bar-label">${dict.relicBarLabel} ${state.relics.length}/${MAX_RELICS}</span>
      <div class="ne-relic-slots" id="ne-relic-slots"></div>
    `;
    const slotsEl = this.relicBarEl.querySelector<HTMLElement>('#ne-relic-slots')!;

    if (state.relics.length === 0) {
      slotsEl.innerHTML = `<span class="ne-relic-empty">${dict.relicEmptyHint}</span>`;
      return;
    }

    for (let i = 0; i < MAX_RELICS; i++) {
      const rid = state.relics[i];
      if (!rid) {
        const empty = document.createElement('div');
        empty.className = 'ne-relic-slot is-empty';
        slotsEl.appendChild(empty);
        continue;
      }
      const def = RELIC_DEFS[rid];
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'ne-relic-slot is-filled';
      pill.style.setProperty('--chip-color', def.color);
      pill.innerHTML = `
        <span class="ne-relic-sym">${def.symbol}</span>
        <span class="ne-relic-name">${def.name[lang]}</span>
      `;
      const inspect = () =>
        this.cb.onInspectChip({ kind: 'RELIC', relicId: rid });
      pill.addEventListener('pointerenter', inspect);
      pill.addEventListener('click', inspect);
      slotsEl.appendChild(pill);
    }
  }

  private renderModifiersStrip(
    state: RunState,
    lang: Lang,
    canOfferContract: boolean
  ): void {
    const dict = getDict(lang);

    // 1. Boss Warning Banner (Node C)
    if (state.activeBossId) {
      const boss = BOSS_DEFS[state.activeBossId];
      const shieldHtml =
        state.activeBossId === 'OMEGA_FIREWALL'
          ? `<span class="ne-omega-shield-pill">🛡 ${dict.omegaShieldLabel}: ${state.omegaShieldRemaining}/${OMEGA_SHIELD_TRIGGERS}</span>`
          : '';
      this.modifiersStripEl.className = 'ne-modifiers-strip is-boss';
      this.modifiersStripEl.innerHTML = `
        <div class="ne-mod-left" id="ne-boss-inspect">
          <span class="ne-mod-tag is-boss-tag">${boss.symbol} ${dict.bossWarningTag}</span>
          <strong class="ne-mod-title">${boss.name[lang]}</strong>
          <span class="ne-mod-desc">${boss.desc[lang]}</span>
        </div>
        ${shieldHtml}
      `;
      this.modifiersStripEl
        .querySelector('#ne-boss-inspect')
        ?.addEventListener('click', () =>
          this.cb.onInspectChip({ kind: 'BOSS', bossId: state.activeBossId! })
        );
      return;
    }

    // 2. Active Corrupted Contract badge
    if (state.activeContractId) {
      const c = CONTRACT_DEFS[state.activeContractId];
      this.modifiersStripEl.className = 'ne-modifiers-strip is-contract-active';
      this.modifiersStripEl.innerHTML = `
        <div class="ne-mod-left" id="ne-contract-inspect">
          <span class="ne-mod-tag is-contract-tag">${c.symbol} ${dict.contractActiveTag}</span>
          <strong class="ne-mod-title">${c.name[lang]}</strong>
          <span class="ne-mod-desc">${c.penaltyDesc[lang]} → <b>${c.rewardDesc[lang]}</b></span>
        </div>
      `;
      this.modifiersStripEl
        .querySelector('#ne-contract-inspect')
        ?.addEventListener('click', () =>
          this.cb.onInspectChip({
            kind: 'CONTRACT',
            contractId: state.activeContractId!,
          })
        );
      return;
    }

    // 3. Optional Corrupted Contract Offer (Node A / B before 1st placement)
    if (canOfferContract && state.offeredContractId) {
      const c = CONTRACT_DEFS[state.offeredContractId];
      this.modifiersStripEl.className = 'ne-modifiers-strip is-contract-offer';
      this.modifiersStripEl.innerHTML = `
        <div class="ne-mod-left">
          <span class="ne-mod-tag is-contract-tag">${c.symbol} ${dict.contractOfferTag}</span>
          <strong class="ne-mod-title">${c.name[lang]}</strong>
          <span class="ne-mod-desc">${c.penaltyDesc[lang]} → <b class="ne-mod-reward">${c.rewardDesc[lang]}</b></span>
        </div>
        <div class="ne-mod-actions">
          <button type="button" class="ne-btn-contract-accept" id="ne-contract-accept">${dict.contractAcceptBtn}</button>
          <button type="button" class="ne-btn-contract-dismiss" id="ne-contract-dismiss">${dict.contractDismissBtn}</button>
        </div>
      `;
      this.modifiersStripEl
        .querySelector<HTMLButtonElement>('#ne-contract-accept')
        ?.addEventListener('click', () => this.cb.onAcceptContract());
      this.modifiersStripEl
        .querySelector<HTMLButtonElement>('#ne-contract-dismiss')
        ?.addEventListener('click', () => this.cb.onDismissContract());
      return;
    }

    this.modifiersStripEl.className = 'ne-modifiers-strip hidden';
    this.modifiersStripEl.innerHTML = '';
  }

  private renderHand(state: RunState, lang: Lang): void {
    const dict = getDict(lang);
    this.handGridEl.innerHTML = '';

    for (const card of state.hand) {
      const def = CHIP_DEFS[card.chipId];
      const isSelected = state.selectedHandId === card.handId;
      const symbol =
        card.chipId === 'CORNER_BOUNCE'
          ? card.rotation % 2 === 0
            ? '↱'
            : '↰'
          : def.symbol;
      const baseDur = getEffectiveMaxDurability(card.chipId, card.level);
      const maxDur =
        baseDur !== null
          ? baseDur + (state.relics.includes('REPAIR_NANITES') ? 1 : 0)
          : null;

      const cardEl = document.createElement('div');
      cardEl.className = `ne-chip-card rarity-${def.rarity.toLowerCase()} mk-border-${card.level} ${
        isSelected ? 'selected' : ''
      } ${state.phase !== 'PLANNING' || state.placementsLeft <= 0 ? 'dimmed' : ''}`;
      cardEl.style.setProperty('--chip-color', def.color);
      cardEl.dataset.handId = card.handId;

      cardEl.innerHTML = `
        <div class="ne-card-top">
          ${
            card.level >= 2
              ? `<span class="ne-mk-badge mk-${card.level}">${levelRoman(card.level)}</span>`
              : `<span class="ne-card-rarity">${dict.rarity[def.rarity]}</span>`
          }
          ${
            def.rotatable
              ? `<button type="button" class="ne-card-rot-btn" title="${dict.rotate}">${
                  card.rotation % 2 === 0 ? 'CW ↻' : 'CCW ↺'
                }</button>`
              : maxDur !== null
                ? `<span class="ne-card-dur">${dict.durability} ${maxDur}</span>`
                : ''
          }
        </div>
        <div class="ne-card-symbol">${symbol}</div>
        <div class="ne-card-name">${def.name[lang]}</div>
      `;

      const rotBtn = cardEl.querySelector<HTMLButtonElement>('.ne-card-rot-btn');
      if (rotBtn) {
        rotBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
        rotBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.cb.onRotateHand(card.handId);
        });
      }

      cardEl.addEventListener('pointerenter', () => {
        this.cb.onInspectChip({
          kind: 'CHIP',
          chipId: card.chipId,
          level: card.level,
          rotation: card.rotation,
          durability: maxDur,
        });
      });

      cardEl.addEventListener('pointerdown', (e) => {
        if (state.phase !== 'PLANNING') return;
        this.cb.onStartDrag(card, e);
      });

      this.handGridEl.appendChild(cardEl);
    }
  }

  private renderInspector(lang: Lang): void {
    const dict = getDict(lang);
    const info = this.currentInspector;

    if (!info) {
      this.inspectorEl.innerHTML = `
        <div class="ne-inspector-empty">
          <span class="ne-insp-dot"></span>
          <span>${dict.needChipOrExecute}</span>
        </div>
      `;
      this.inspectorEl.style.removeProperty('--insp-color');
      return;
    }

    if (info.kind === 'CORE') {
      this.inspectorEl.style.setProperty('--insp-color', '#00F0FF');
      this.inspectorEl.innerHTML = `
        <div class="ne-insp-head">
          <span class="ne-insp-symbol">❖</span>
          <div>
            <div class="ne-insp-title">${dict.coreName}</div>
            <div class="ne-insp-tags"><span class="ne-insp-tag">SOURCE (2,2)</span></div>
          </div>
        </div>
        <p class="ne-insp-desc">${dict.coreDesc}</p>
      `;
      return;
    }

    if (info.kind === 'LOCKED') {
      this.inspectorEl.style.setProperty('--insp-color', '#FF3B30');
      this.inspectorEl.innerHTML = `
        <div class="ne-insp-head">
          <span class="ne-insp-symbol">🔒</span>
          <div>
            <div class="ne-insp-title">${dict.lockedTile}</div>
            <div class="ne-insp-tags"><span class="ne-insp-tag">BLOCKED</span></div>
          </div>
        </div>
        <p class="ne-insp-desc">${dict.cellLocked}</p>
      `;
      return;
    }

    if (info.kind === 'RELIC' && info.relicId) {
      const def = RELIC_DEFS[info.relicId];
      this.inspectorEl.style.setProperty('--insp-color', def.color);
      this.inspectorEl.innerHTML = `
        <div class="ne-insp-head">
          <span class="ne-insp-symbol">${def.symbol}</span>
          <div>
            <div class="ne-insp-title">${def.name[lang]}</div>
            <div class="ne-insp-tags"><span class="ne-insp-tag">${dict.relicRarity[def.rarity]}</span></div>
          </div>
        </div>
        <p class="ne-insp-desc">${def.desc[lang]}</p>
      `;
      return;
    }

    if (info.kind === 'BOSS' && info.bossId) {
      const def = BOSS_DEFS[info.bossId];
      this.inspectorEl.style.setProperty('--insp-color', def.color);
      this.inspectorEl.innerHTML = `
        <div class="ne-insp-head">
          <span class="ne-insp-symbol">${def.symbol}</span>
          <div>
            <div class="ne-insp-title">${def.name[lang]}</div>
            <div class="ne-insp-tags"><span class="ne-insp-tag">${dict.bossWarningTag}</span></div>
          </div>
        </div>
        <p class="ne-insp-desc">${def.desc[lang]}</p>
      `;
      return;
    }

    if (info.kind === 'CONTRACT' && info.contractId) {
      const def = CONTRACT_DEFS[info.contractId];
      this.inspectorEl.style.setProperty('--insp-color', def.color);
      this.inspectorEl.innerHTML = `
        <div class="ne-insp-head">
          <span class="ne-insp-symbol">${def.symbol}</span>
          <div>
            <div class="ne-insp-title">${def.name[lang]}</div>
            <div class="ne-insp-tags"><span class="ne-insp-tag">${dict.contractActiveTag}</span></div>
          </div>
        </div>
        <p class="ne-insp-desc">${def.penaltyDesc[lang]} → ${def.rewardDesc[lang]}</p>
      `;
      return;
    }

    if (!info.chipId) return;
    const def = CHIP_DEFS[info.chipId];
    const lvl = info.level ?? 1;
    const symbol =
      info.chipId === 'CORNER_BOUNCE'
        ? (info.rotation ?? 0) % 2 === 0
          ? '↱'
          : '↰'
        : def.symbol;

    const extraTags: string[] = [
      levelBadge(lvl),
      dict.rarity[def.rarity],
      dict.category[def.category],
    ];
    if (def.rotatable) {
      extraTags.push((info.rotation ?? 0) % 2 === 0 ? dict.cw : dict.ccw);
    }
    if (info.shattered) {
      extraTags.push(dict.shattered);
    } else if (info.durability !== undefined && info.durability !== null) {
      const maxDur = getEffectiveMaxDurability(info.chipId, lvl) ?? info.durability;
      extraTags.push(`${dict.durability} ${info.durability}/${Math.max(maxDur, info.durability)}`);
    }
    if (info.sectorBonusScore && info.sectorBonusScore > 0) {
      extraTags.push(`+${info.sectorBonusScore} SURGE`);
    }

    this.inspectorEl.style.setProperty('--insp-color', lvl === 3 ? '#FFD000' : def.color);
    this.inspectorEl.innerHTML = `
      <div class="ne-insp-head">
        <span class="ne-insp-symbol">${symbol}</span>
        <div>
          <div class="ne-insp-title">${def.name[lang]}</div>
          <div class="ne-insp-tags">
            ${extraTags.map((tag) => `<span class="ne-insp-tag">${tag}</span>`).join('')}
          </div>
        </div>
      </div>
      <p class="ne-insp-desc">${getChipDescForLevel(info.chipId, lvl, lang)}</p>
    `;
  }

  private renderOverlay(state: RunState, lang: Lang): void {
    const dict = getDict(lang);

    // Boss Free Relic Draft Modal (Pick 1 of 3)
    if (state.phase === 'BOSS_RELIC_PICK') {
      this.overlayEl.classList.remove('hidden');
      this.overlayEl.innerHTML = `
        <div class="ne-shop-modal ne-relic-draft-modal">
          <div class="ne-shop-header">
            <div>
              <div class="ne-shop-kicker">${dict.bossRelicDraftTitle}</div>
              <p class="ne-shop-sub">${dict.bossRelicDraftSub}</p>
            </div>
            <button type="button" class="ne-btn-ghost" id="ne-relic-skip">${dict.bossRelicSkipBtn}</button>
          </div>
          <div class="ne-relic-draft-grid" id="ne-relic-draft-grid"></div>
        </div>
      `;
      const grid = this.overlayEl.querySelector<HTMLElement>('#ne-relic-draft-grid')!;
      for (const rid of state.pendingRelicChoices) {
        const def = RELIC_DEFS[rid];
        const card = document.createElement('div');
        card.className = 'ne-draft-card';
        card.style.setProperty('--chip-color', def.color);
        card.innerHTML = `
          <div class="ne-card-rarity">${dict.relicRarity[def.rarity]}</div>
          <div class="ne-draft-sym">${def.symbol}</div>
          <h3 class="ne-draft-name">${def.name[lang]}</h3>
          <p class="ne-draft-desc">${def.desc[lang]}</p>
          <button type="button" class="ne-btn-primary ne-draft-btn">${dict.bossRelicPickBtn}</button>
        `;
        card
          .querySelector<HTMLButtonElement>('.ne-draft-btn')
          ?.addEventListener('click', () => this.cb.onPickBossRelic(rid));
        grid.appendChild(card);
      }
      this.overlayEl
        .querySelector<HTMLButtonElement>('#ne-relic-skip')
        ?.addEventListener('click', () => this.cb.onPickBossRelic(null));
      return;
    }

    if (
      state.phase !== 'SECTOR_CLEARED' &&
      state.phase !== 'RUN_VICTORY' &&
      state.phase !== 'GAME_OVER'
    ) {
      this.overlayEl.classList.add('hidden');
      this.overlayEl.innerHTML = '';
      return;
    }

    const isVictory = state.phase === 'SECTOR_CLEARED' || state.phase === 'RUN_VICTORY';
    const hasBossRelic =
      state.pendingRelicChoices.length > 0 && state.relics.length < MAX_RELICS;
    const title =
      state.phase === 'RUN_VICTORY'
        ? dict.runVictoryTitle
        : state.phase === 'SECTOR_CLEARED'
          ? dict.sectorBreachedTitle
          : dict.defeatTitle;
    const sub =
      state.phase === 'RUN_VICTORY'
        ? dict.runVictorySub
        : state.phase === 'SECTOR_CLEARED'
          ? dict.sectorBreachedSub
          : dict.defeatSub;

    const p = state.lastPayout;
    const payoutHtml =
      isVictory && p
        ? `
        <div class="ne-payout-box">
          <div class="ne-stat-item"><span>${dict.payoutBase}</span><strong>+${p.baseReward}¢</strong></div>
          <div class="ne-stat-item"><span>${dict.payoutCharges} (${p.unusedCharges})</span><strong>+${p.unusedChargesBonus}¢</strong></div>
          <div class="ne-stat-item"><span>${dict.payoutInterest}</span><strong>+${p.interestBonus}¢</strong></div>
          ${
            p.combatCredits > 0
              ? `<div class="ne-stat-item"><span>${dict.payoutCombat}</span><strong>+${p.combatCredits}¢</strong></div>`
              : ''
          }
          ${
            p.contractBonusTag
              ? `<div class="ne-stat-item"><span>${dict.payoutContract}</span><strong>${p.contractBonusTag}</strong></div>`
              : ''
          }
          <div class="ne-stat-item ne-payout-total"><span>${dict.payoutTotal}</span><strong>+${p.totalShopPayout}¢ → ${state.credits}¢</strong></div>
        </div>
      `
        : '';

    const showShareRow = state.phase === 'RUN_VICTORY' || state.phase === 'GAME_OVER';
    const canOfferRevive =
      state.phase === 'GAME_OVER' &&
      portalAdapter.supportsAds &&
      !state.reviveUsedInRun;
    const supportLinkHtml =
      state.phase === 'RUN_VICTORY' &&
      portalAdapter.allowExternalLinks &&
      PORTAL_LINKS.supportUrl
        ? `<a class="ne-btn-support" href="${PORTAL_LINKS.supportUrl}" target="_blank" rel="noopener noreferrer">${dict.supportDevBtn}</a>`
        : '';

    this.overlayEl.classList.remove('hidden');
    this.overlayEl.innerHTML = `
      <div class="ne-modal ${isVictory ? 'is-victory' : 'is-defeat'}">
        <div class="ne-modal-badge">${dict.ante} ${String(state.ante).padStart(2, '0')} · ${dict.nodeLabel[state.nodeType]}</div>
        <h2 class="ne-modal-title">${title}</h2>
        <p class="ne-modal-sub">${sub}</p>

        <div class="ne-modal-stats">
          <div class="ne-stat-item">
            <span>${dict.finalOutputLabel}</span>
            <strong>${formatScore(state.sectorScore)} / ${formatScore(state.quota)}</strong>
          </div>
          <div class="ne-stat-item">
            <span>${dict.peakComboLabel}</span>
            <strong>${formatScore(state.bestExecutionOutput)}</strong>
          </div>
          <div class="ne-stat-item">
            <span>${dict.totalRunScoreLabel}</span>
            <strong>${formatScore(state.totalRunScore)}</strong>
          </div>
        </div>

        ${payoutHtml}

        ${
          showShareRow
            ? `
            <div class="ne-share-row">
              <button type="button" class="ne-btn-share" id="ne-modal-png">🖼 ${dict.downloadPngBtn}</button>
              <button type="button" class="ne-btn-share" id="ne-modal-copy">📋 ${dict.copySummaryBtn}</button>
            </div>
          `
            : ''
        }

        <div class="ne-modal-actions">
          ${
            state.phase === 'SECTOR_CLEARED'
              ? `<button type="button" class="ne-btn-primary" id="ne-modal-proceed">${
                  hasBossRelic ? dict.claimBossRelicBtn : dict.enterShopBtn
                }</button>`
              : state.phase === 'RUN_VICTORY'
                ? `<button type="button" class="ne-btn-primary" id="ne-modal-proceed">${
                    hasBossRelic ? dict.claimBossRelicBtn : dict.continueEndlessBtn
                  }</button>
                   <button type="button" class="ne-btn-secondary" id="ne-modal-retry">${dict.newRunBtn}</button>
                   ${supportLinkHtml}`
                : `${
                    canOfferRevive
                      ? `<button type="button" class="ne-btn-ad-revive" id="ne-modal-revive">▶ ${dict.watchAdReviveBtn}</button>`
                      : ''
                  }
                   <button type="button" class="ne-btn-danger" id="ne-modal-retry">${dict.retryBtn}</button>`
          }
        </div>
      </div>
    `;

    this.overlayEl
      .querySelector<HTMLButtonElement>('#ne-modal-proceed')
      ?.addEventListener('click', () => this.cb.onProceedAfterClear());
    this.overlayEl
      .querySelector<HTMLButtonElement>('#ne-modal-revive')
      ?.addEventListener('click', () => this.cb.onRewardedRevive());
    this.overlayEl
      .querySelector<HTMLButtonElement>('#ne-modal-retry')
      ?.addEventListener('click', () => this.cb.onNewStandardRun());
    this.overlayEl
      .querySelector<HTMLButtonElement>('#ne-modal-png')
      ?.addEventListener('click', () => this.cb.onDownloadSharePng());
    this.overlayEl
      .querySelector<HTMLButtonElement>('#ne-modal-copy')
      ?.addEventListener('click', () => this.cb.onCopyShareText());
  }

  private renderTitleOverlay(ctx: TitleScreenContext, meta: SavedMeta): void {
    if (!ctx.visible) {
      this.titleOverlayEl.classList.add('hidden');
      this.titleOverlayEl.innerHTML = '';
      return;
    }

    const dict = getDict(meta.lang);
    const dailyBest = meta.dailyBestByDate[ctx.todayKey] ?? 0;

    this.titleOverlayEl.classList.remove('hidden');
    this.titleOverlayEl.innerHTML = `
      <div class="ne-title-modal">
        <div class="ne-title-hero-icon">⚡</div>
        <h2 class="ne-title-hero">${dict.title}</h2>
        <div class="ne-title-sub-hero">${dict.subtitle}</div>
        <p class="ne-title-tagline">${dict.titleTagline}</p>

        <div class="ne-title-stats">
          <div class="ne-tstat">
            <span>${dict.bestRun}</span>
            <strong>${formatScore(meta.bestRunScore)}</strong>
          </div>
          <div class="ne-tstat">
            <span>${dict.dailyBestLabel}</span>
            <strong>${formatScore(dailyBest)}</strong>
          </div>
          <div class="ne-tstat">
            <span>${dict.totalRunsLabel}</span>
            <strong>${meta.totalRuns}</strong>
          </div>
        </div>

        <div class="ne-title-buttons">
          ${
            ctx.hasSavedRun
              ? `<button type="button" class="ne-btn-primary ne-title-btn" id="ne-title-continue">▶ ${dict.continueRunBtn}</button>`
              : ''
          }
          <button type="button" class="ne-btn-execute ne-title-btn" id="ne-title-new">⚡ ${dict.newStandardBtn}</button>
          <button type="button" class="ne-btn-daily ne-title-btn" id="ne-title-daily">
            ★ ${dict.dailyChallengeBtn} <span>(${ctx.todayKey})</span>
          </button>
        </div>

        <div class="ne-title-footer">
          <button type="button" class="ne-btn-ghost" id="ne-title-lang">${
            meta.lang === 'en' ? 'EN → 한국어' : '한국어 → EN'
          }</button>
          <button type="button" class="ne-btn-ghost" id="ne-title-crt">${
            meta.crtEnabled ? dict.crtOn : dict.crtLite
          }</button>
          ${
            portalAdapter.allowExternalLinks && PORTAL_LINKS.supportUrl
              ? `<a class="ne-btn-support ne-btn-support-sm" href="${PORTAL_LINKS.supportUrl}" target="_blank" rel="noopener noreferrer">${dict.supportDevBtn}</a>`
              : ''
          }
        </div>
      </div>
    `;

    this.titleOverlayEl
      .querySelector<HTMLButtonElement>('#ne-title-continue')
      ?.addEventListener('click', () => this.cb.onContinueRun());
    this.titleOverlayEl
      .querySelector<HTMLButtonElement>('#ne-title-new')
      ?.addEventListener('click', () => this.cb.onNewStandardRun());
    this.titleOverlayEl
      .querySelector<HTMLButtonElement>('#ne-title-daily')
      ?.addEventListener('click', () => this.cb.onStartDailyRun());
    this.titleOverlayEl
      .querySelector<HTMLButtonElement>('#ne-title-lang')
      ?.addEventListener('click', () => this.cb.onToggleLang());
    this.titleOverlayEl
      .querySelector<HTMLButtonElement>('#ne-title-crt')
      ?.addEventListener('click', () => this.cb.onToggleCrt());
  }

  public static fromPlacedChip(chip: PlacedChip): InspectorPayload {
    return {
      kind: 'CHIP',
      chipId: chip.chipId,
      level: chip.level,
      rotation: chip.rotation,
      durability: chip.durability,
      shattered: chip.shattered,
      sectorBonusScore: chip.sectorBonusScore,
    };
  }
}
