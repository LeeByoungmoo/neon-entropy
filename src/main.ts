import './styles/main.css';
import { SynthAudio } from './audio/synthAudio';
import { CHIP_DEFS, getEffectiveMaxDurability } from './data/chips';
import { getDict } from './data/i18n';
import { RELIC_DEFS } from './data/relics';
import { GameStateEngine } from './engine/gameState';
import { getChipAt, isCore } from './engine/gridEngine';
import { formatLocalDateKey } from './engine/rng';
import { HandCard, RelicId, RunState, SavedMeta } from './engine/types';
import { AdLifecycleCallbacks, portalAdapter } from './platform/portalAdapter';
import { CanvasRenderer, GridHoverState } from './render/canvasRenderer';
import { buildShareSummaryText, downloadShareCardPng } from './render/shareCard';
import { HudController, InspectorPayload } from './ui/hudController';
import { ShopModalController } from './ui/shopModal';

const META_STORAGE_KEY_V3 = 'neon_entropy_overclock_meta_v3';
const RUN_STORAGE_KEY_V3 = 'neon_entropy_overclock_run_v3';
const META_STORAGE_KEY_V2 = 'neon_entropy_overclock_meta_v2';
const RUN_STORAGE_KEY_V2 = 'neon_entropy_overclock_run_v2';

const INTERSTITIAL_COOLDOWN_MS = 90_000;
const HAPPYTIME_OUTPUT_THRESHOLD = 100_000;

function loadMeta(): SavedMeta {
  const fallback: SavedMeta = {
    schemaVersion: 3,
    lang: 'en',
    muted: false,
    crtEnabled: true,
    bestRunScore: 0,
    bestExecutionOutput: 0,
    highestSectorCleared: 0,
    highestAnteCleared: 0,
    totalRuns: 0,
    dailyBestByDate: {},
  };
  try {
    const rawV3 = localStorage.getItem(META_STORAGE_KEY_V3);
    const raw = rawV3 ?? localStorage.getItem(META_STORAGE_KEY_V2);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SavedMeta>;
    return {
      schemaVersion: 3,
      lang: parsed.lang === 'ko' ? 'ko' : 'en',
      muted: Boolean(parsed.muted),
      crtEnabled: parsed.crtEnabled !== undefined ? Boolean(parsed.crtEnabled) : true,
      bestRunScore: Number(parsed.bestRunScore) || 0,
      bestExecutionOutput: Number(parsed.bestExecutionOutput) || 0,
      highestSectorCleared: Number(parsed.highestSectorCleared) || 0,
      highestAnteCleared: Number(parsed.highestAnteCleared) || 0,
      totalRuns: Number(parsed.totalRuns) || 0,
      dailyBestByDate:
        parsed.dailyBestByDate && typeof parsed.dailyBestByDate === 'object'
          ? parsed.dailyBestByDate
          : {},
    };
  } catch {
    return fallback;
  }
}

function saveMeta(meta: SavedMeta): void {
  try {
    localStorage.setItem(META_STORAGE_KEY_V3, JSON.stringify(meta));
  } catch {
    // Ignore storage quota / private browsing errors
  }
}

function loadSavedRun(): unknown | null {
  try {
    const raw =
      localStorage.getItem(RUN_STORAGE_KEY_V3) ??
      localStorage.getItem(RUN_STORAGE_KEY_V2);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function saveRunState(state: RunState): void {
  try {
    localStorage.setItem(RUN_STORAGE_KEY_V3, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function clearSavedRun(): void {
  try {
    localStorage.removeItem(RUN_STORAGE_KEY_V3);
    localStorage.removeItem(RUN_STORAGE_KEY_V2);
  } catch {
    // Ignore
  }
}

class NeonEntropyApp {
  private engine: GameStateEngine;
  private audio: SynthAudio;
  private hud: HudController;
  private shopModal: ShopModalController;
  private renderer: CanvasRenderer;
  private meta: SavedMeta;

  private titleVisible = true;
  private hasActiveSavedRun = false;
  private todayKey = formatLocalDateKey(new Date());

  // Ad safety lock & interstitial pacing cooldowns
  private adBusy = false;
  private lastRewardedAdAt = 0;
  private lastInterstitialAt = 0;

  private activeHoverCell: GridHoverState | null = null;
  private touchPreviewCell: GridHoverState | null = null;
  private lastPointerType: string = 'mouse';

  private dragSession: {
    card: HandCard;
    startX: number;
    startY: number;
    active: boolean;
    ghostEl: HTMLDivElement | null;
  } | null = null;

  constructor(root: HTMLElement) {
    this.meta = loadMeta();
    this.engine = new GameStateEngine();

    // Load v3 (or migrate v2) saved run cleanly
    const savedRun = loadSavedRun();
    if (savedRun && this.engine.importRunState(savedRun)) {
      if (this.engine.getState().phase !== 'GAME_OVER') {
        this.hasActiveSavedRun = true;
      } else {
        this.engine.resetRun();
      }
    }

    this.audio = new SynthAudio();
    this.audio.muted = this.meta.muted;

    this.hud = new HudController(root, {
      onSelectHand: (handId) => this.handleSelectHand(handId),
      onRotateHand: (handId) => this.handleRotateHand(handId),
      onExecute: () => this.handleExecute(),
      onUndo: () => this.handleUndo(),
      onToggleLang: () => this.handleToggleLang(),
      onToggleMute: () => this.handleToggleMute(),
      onToggleCrt: () => this.handleToggleCrt(),
      onOpenMenu: () => this.handleOpenMenu(),
      onContinueRun: () => this.handleContinueRun(),
      onNewStandardRun: () => void this.handleNewStandardRun(),
      onStartDailyRun: () => this.handleStartDailyRun(),
      onProceedAfterClear: () => this.handleProceedAfterClear(),
      onPickBossRelic: (rid) => this.handlePickBossRelic(rid),
      onAcceptContract: () => this.handleAcceptContract(),
      onDismissContract: () => this.handleDismissContract(),
      onOpenDeckViewer: () => this.handleToggleDeckViewer(true),
      onDownloadSharePng: () => this.handleDownloadSharePng(),
      onCopyShareText: () => this.handleCopyShareText(),
      onRewardedRevive: () => void this.handleRewardedRevive(),
      onInspectChip: (info) => this.hud.setInspector(info, this.meta.lang),
      onStartDrag: (card, e) => this.beginHandPointer(card, e),
    });

    this.shopModal = new ShopModalController(
      this.hud.getShopOverlay(),
      this.hud.getDeckOverlay(),
      {
        onBuyOffer: (offerId) => this.handleBuyOffer(offerId),
        onBuyRelic: (offerId) => this.handleBuyRelic(offerId),
        onReroll: () => this.handleRerollShop(),
        onSponsoredBoost: () => void this.handleRewardedShopBoost(),
        onUpgradeChip: (deckId) => this.handleUpgradeChip(deckId),
        onPurgeChip: (deckId) => this.handlePurgeChip(deckId),
        onNextSector: () => void this.handleNextSector(),
        onOpenDeckViewer: () => this.handleToggleDeckViewer(true),
        onCloseDeckViewer: () => this.handleToggleDeckViewer(false),
      }
    );

    this.renderer = new CanvasRenderer(
      this.hud.getCanvas(),
      this.audio,
      () => this.engine.getState()
    );

    this.applyCrtSetting();
    this.bindCanvasAndGlobalEvents();
    this.syncAllUi();
    this.renderer.start();
    void this.initPortalLifecycle();
  }

  private async initPortalLifecycle(): Promise<void> {
    await portalAdapter.init();
    portalAdapter.onLoadingStart();
    portalAdapter.onLoadingFinished();
  }

  private cancelActiveDrag(): void {
    if (this.dragSession) {
      this.dragSession.ghostEl?.remove();
      this.dragSession = null;
      this.renderer.setDragCard(null);
      this.setHoverAndPreview(null);
    }
  }

  private buildAdCallbacks(): AdLifecycleCallbacks {
    return {
      onAdStart: () => {
        this.cancelActiveDrag();
        this.audio.setForceMuted('ad', true);
        this.renderer.setPaused(true);
        portalAdapter.onGameplayStop();
        this.hud.setAdShieldVisible(true, this.meta.lang);
      },
      onAdEnd: () => {
        this.audio.setForceMuted('ad', false);
        this.renderer.setPaused(false);
        this.hud.setAdShieldVisible(false, this.meta.lang);
      },
      onAdError: () => {
        this.audio.setForceMuted('ad', false);
        this.renderer.setPaused(false);
        this.hud.setAdShieldVisible(false, this.meta.lang);
      },
    };
  }

  /**
   * Fires a natural midgame / commercial break ONLY when:
   * - Portal supports ads & no ad is currently running
   * - At least 90s has passed since the last Rewarded Ad OR Interstitial
   */
  private async maybeTriggerInterstitial(): Promise<void> {
    if (!portalAdapter.supportsAds || this.adBusy) return;
    const now = Date.now();
    if (now - this.lastRewardedAdAt < INTERSTITIAL_COOLDOWN_MS) return;
    if (now - this.lastInterstitialAt < INTERSTITIAL_COOLDOWN_MS) return;

    this.adBusy = true;
    const callbacks = this.buildAdCallbacks();
    try {
      await portalAdapter.requestInterstitial(callbacks);
      this.lastInterstitialAt = Date.now();
    } finally {
      callbacks.onAdEnd();
      this.adBusy = false;
    }
  }

  private async handleRewardedRevive(): Promise<void> {
    if (this.adBusy || !portalAdapter.supportsAds) return;
    if (!this.engine.canUseEmergencyRevive()) return;

    this.adBusy = true;
    const callbacks = this.buildAdCallbacks();
    let rewarded = false;
    try {
      rewarded = await portalAdapter.requestRewardedAd('revive', callbacks);
    } finally {
      callbacks.onAdEnd();
      this.adBusy = false;
    }

    const dict = getDict(this.meta.lang);
    if (rewarded && this.engine.grantEmergencyRevive()) {
      this.lastRewardedAdAt = Date.now();
      this.audio.playRevive();
      this.renderer.triggerReviveJuice();
      portalAdapter.onGameplayStart();
      this.persistRun();
      this.syncAllUi();
      this.hud.showToast(dict.reviveSuccessToast, 'gold');
    } else {
      this.audio.playError();
      this.hud.showToast(dict.adSkippedToast, 'warn');
      this.syncAllUi();
    }
  }

  private async handleRewardedShopBoost(): Promise<void> {
    if (this.adBusy || !portalAdapter.supportsAds) return;
    if (!this.engine.canUseSponsoredShopBoost()) return;

    this.adBusy = true;
    const callbacks = this.buildAdCallbacks();
    let rewarded = false;
    try {
      rewarded = await portalAdapter.requestRewardedAd('shop_boost', callbacks);
    } finally {
      callbacks.onAdEnd();
      this.adBusy = false;
    }

    const dict = getDict(this.meta.lang);
    if (rewarded) {
      const res = this.engine.applySponsoredShopBoost();
      if (res.ok) {
        this.lastRewardedAdAt = Date.now();
        this.audio.playUpgrade();
        this.shopModal.flashFeedback(dict.shopBoostSuccessToast, 'ok');
        this.persistRun();
        this.syncAllUi();
        return;
      }
    }

    this.audio.playError();
    this.shopModal.flashFeedback(dict.adSkippedToast, 'warn');
    this.syncAllUi();
  }

  private applyCrtSetting(): void {
    document.body.classList.toggle('ne-crt-on', this.meta.crtEnabled);
    this.renderer.setHighBloom(this.meta.crtEnabled);
  }

  private persistRun(): void {
    const exported = this.engine.exportRunState();
    if (exported.phase === 'GAME_OVER') {
      clearSavedRun();
      this.hasActiveSavedRun = false;
    } else {
      saveRunState(exported);
      this.hasActiveSavedRun = true;
    }
  }

  private syncAllUi(): void {
    const state = this.engine.getState();
    this.hud.render(
      state,
      this.meta,
      {
        visible: this.titleVisible,
        hasSavedRun: this.hasActiveSavedRun,
        todayKey: this.todayKey,
      },
      this.engine.canOfferContract()
    );
    this.shopModal.render(state, this.meta.lang);
    this.refreshTrajectoryPreview();
  }

  private refreshTrajectoryPreview(): void {
    const state = this.engine.getState();
    if (state.phase !== 'PLANNING' || this.titleVisible || this.adBusy) {
      this.renderer.setTrajectoryPreview(null);
      this.hud.updateTrajectoryBadge(null, state, this.meta.lang);
      return;
    }

    const previewCard = this.dragSession?.active
      ? this.dragSession.card
      : this.engine.getSelectedHandCard();
    const targetCell = this.dragSession?.active
      ? this.activeHoverCell
      : this.activeHoverCell ?? this.touchPreviewCell;

    if (previewCard && targetCell) {
      const sim = this.engine.previewPlacement(previewCard, targetCell.x, targetCell.y);
      this.renderer.setTrajectoryPreview(sim);
      this.hud.updateTrajectoryBadge(sim, state, this.meta.lang);
    } else {
      this.renderer.setTrajectoryPreview(null);
      this.hud.updateTrajectoryBadge(null, state, this.meta.lang);
    }
  }

  private handleOpenMenu(): void {
    if (this.adBusy) return;
    this.audio.playUiClick();
    portalAdapter.onGameplayStop();
    this.titleVisible = true;
    this.syncAllUi();
  }

  private handleContinueRun(): void {
    if (this.adBusy) return;
    this.audio.playUiClick();
    this.titleVisible = false;
    if (this.engine.getState().phase === 'PLANNING') {
      portalAdapter.onGameplayStart();
    }
    this.syncAllUi();
  }

  private async handleNewStandardRun(): Promise<void> {
    if (this.adBusy) return;
    const prevPhase = this.engine.getState().phase;
    const fromEndModal =
      !this.titleVisible &&
      (prevPhase === 'GAME_OVER' || prevPhase === 'RUN_VICTORY');

    this.audio.playUiClick();

    // Natural interstitial transition #1: Retry / New Run from Defeat or Victory
    if (fromEndModal) {
      await this.maybeTriggerInterstitial();
    }

    this.renderer.clearEffects();
    this.shopModal.resetSubView();
    this.shopModal.setDeckViewerOpen(false);
    this.touchPreviewCell = null;
    this.titleVisible = false;
    this.meta.totalRuns += 1;
    saveMeta(this.meta);
    this.engine.resetRun(Date.now() >>> 0, 'STANDARD', null);
    this.hud.setInspector(null, this.meta.lang);
    portalAdapter.onGameplayStart();
    this.persistRun();
    this.syncAllUi();
  }

  private handleStartDailyRun(): void {
    if (this.adBusy) return;
    this.audio.playRelicUnlock();
    this.renderer.clearEffects();
    this.shopModal.resetSubView();
    this.shopModal.setDeckViewerOpen(false);
    this.touchPreviewCell = null;
    this.titleVisible = false;
    this.todayKey = formatLocalDateKey(new Date());
    this.meta.totalRuns += 1;
    saveMeta(this.meta);
    this.engine.startDailyRun(this.todayKey);
    this.hud.setInspector(null, this.meta.lang);
    portalAdapter.onGameplayStart();
    this.persistRun();
    this.syncAllUi();
  }

  private handleAcceptContract(): void {
    if (this.adBusy) return;
    if (!this.engine.acceptContract()) return;
    this.audio.playContractAccept();
    this.renderer.triggerChromaticFlash(0.6);
    this.persistRun();
    this.syncAllUi();
  }

  private handleDismissContract(): void {
    if (this.adBusy) return;
    this.audio.playUiClick();
    this.engine.dismissContract();
    this.persistRun();
    this.syncAllUi();
  }

  private handleSelectHand(handId: string | null): void {
    if (this.adBusy) return;
    this.audio.playUiClick();
    const state = this.engine.getState();
    const nextId = state.selectedHandId === handId ? null : handId;
    this.engine.selectHandCard(nextId);
    this.touchPreviewCell = null;

    const card = this.engine.getSelectedHandCard();
    if (card) {
      const baseDur = getEffectiveMaxDurability(card.chipId, card.level);
      const maxDur =
        baseDur !== null
          ? baseDur + (state.relics.includes('REPAIR_NANITES') ? 1 : 0)
          : null;
      this.hud.setInspector(
        {
          kind: 'CHIP',
          chipId: card.chipId,
          level: card.level,
          rotation: card.rotation,
          durability: maxDur,
        },
        this.meta.lang
      );
    } else {
      this.hud.setInspector(null, this.meta.lang);
    }
    this.syncAllUi();
  }

  private handleRotateHand(handId?: string): void {
    if (this.adBusy) return;
    const rotated = this.engine.rotateHandCard(handId);
    if (!rotated) return;
    this.audio.playRotate();
    const state = this.engine.getState();
    const card = state.hand.find((h) => h.handId === (handId ?? state.selectedHandId));
    if (card) {
      this.hud.setInspector(
        {
          kind: 'CHIP',
          chipId: card.chipId,
          level: card.level,
          rotation: card.rotation,
          durability: getEffectiveMaxDurability(card.chipId, card.level),
        },
        this.meta.lang
      );
    }
    this.syncAllUi();
  }

  private attemptPlacement(handId: string, x: number, y: number): void {
    if (this.adBusy) return;
    const dict = getDict(this.meta.lang);
    const res = this.engine.placeHandCardAt(handId, x, y);
    this.touchPreviewCell = null;

    if (res.ok && res.placed) {
      this.audio.playPlace();
      this.renderer.triggerPlacementJuice(res.placed);
      this.hud.setInspector(HudController.fromPlacedChip(res.placed), this.meta.lang);
      this.persistRun();
      this.syncAllUi();
      return;
    }

    this.audio.playError();
    this.renderer.triggerErrorJuice(x, y);
    if (res.reason === 'NO_PLACEMENTS_LEFT') {
      this.hud.showToast(dict.noPlacementsLeft, 'warn');
    } else if (res.reason === 'CORE_PROTECTED') {
      this.hud.showToast(dict.coreProtected, 'warn');
    } else if (res.reason === 'LOCKED') {
      this.hud.showToast(dict.cellLocked, 'warn');
    } else if (res.reason === 'OCCUPIED') {
      this.hud.showToast(dict.cellOccupied, 'warn');
    }
    this.refreshTrajectoryPreview();
  }

  private handleUndo(): void {
    if (this.adBusy) return;
    const removed = this.engine.undoLastPlacement();
    if (!removed) return;
    this.touchPreviewCell = null;
    this.audio.playUndo();
    this.persistRun();
    this.syncAllUi();
  }

  private handleExecute(): void {
    if (this.adBusy) return;
    const stateBefore = this.engine.getState();
    if (stateBefore.phase !== 'PLANNING') return;

    const sim = this.engine.beginExecution();
    if (!sim) return;

    this.touchPreviewCell = null;
    this.audio.playExecuteStart();
    this.syncAllUi();
    this.hud.updateLiveMetrics(
      this.engine.getState(),
      { baseScore: 0, mult: 1, output: 0, comboCount: 0, liveCreditsEarned: 0 },
      this.meta.lang
    );

    let liveCredits = 0;

    this.renderer.startPlayback(
      sim,
      this.engine.getState().boardChips,
      (step, comboCount) => {
        if (step.deltaCredits) {
          liveCredits += step.deltaCredits;
        }
        const currentOutput = Math.round(step.runningScore * step.runningMult);
        this.hud.updateLiveMetrics(
          this.engine.getState(),
          {
            baseScore: step.runningScore,
            mult: step.runningMult,
            output: currentOutput,
            comboCount,
            liveCreditsEarned: liveCredits,
          },
          this.meta.lang
        );
      },
      () => {
        if (sim.hitStepCap) {
          this.hud.showToast(
            `${getDict(this.meta.lang).stepCapBanner} (${sim.effectiveStepCap})`,
            'gold'
          );
        }
        const postState = this.engine.completeExecution();
        this.updateMetaRecords(postState);
        this.persistRun();

        const hugeOutput = sim.totalOutput > HAPPYTIME_OUTPUT_THRESHOLD;

        if (postState.phase === 'RUN_VICTORY') {
          this.audio.playVictoryFanfare();
          this.renderer.triggerChromaticFlash(1.3);
          this.renderer.addShake(15);
          portalAdapter.onHappyTime();
          portalAdapter.onGameplayStop();
        } else if (postState.phase === 'SECTOR_CLEARED') {
          this.audio.playQuotaClear();
          if (postState.nodeType === 'ELITE' || hugeOutput) {
            this.renderer.triggerChromaticFlash(1.1);
            portalAdapter.onHappyTime();
          }
          portalAdapter.onGameplayStop();
          this.renderer.addShake(12);
        } else if (postState.phase === 'GAME_OVER') {
          this.audio.playDefeat();
          this.renderer.addShake(14);
          portalAdapter.onGameplayStop();
        } else if (hugeOutput) {
          portalAdapter.onHappyTime();
        }
        this.syncAllUi();
      }
    );
  }

  private updateMetaRecords(state: RunState): void {
    let changed = false;
    if (state.totalRunScore > this.meta.bestRunScore) {
      this.meta.bestRunScore = state.totalRunScore;
      changed = true;
    }
    if (state.bestExecutionOutput > this.meta.bestExecutionOutput) {
      this.meta.bestExecutionOutput = state.bestExecutionOutput;
      changed = true;
    }
    if (state.runMode === 'DAILY' && state.dailyDateKey) {
      const prev = this.meta.dailyBestByDate[state.dailyDateKey] ?? 0;
      if (state.totalRunScore > prev) {
        this.meta.dailyBestByDate[state.dailyDateKey] = state.totalRunScore;
        changed = true;
      }
    }
    if (state.phase === 'SECTOR_CLEARED' || state.phase === 'RUN_VICTORY') {
      if (state.sector > this.meta.highestSectorCleared) {
        this.meta.highestSectorCleared = state.sector;
        changed = true;
      }
      if (state.nodeIndex === 2 && state.ante > this.meta.highestAnteCleared) {
        this.meta.highestAnteCleared = state.ante;
        changed = true;
      }
    }
    if (changed) saveMeta(this.meta);
  }

  private handleProceedAfterClear(): void {
    if (this.adBusy) return;
    this.audio.playUiClick();
    this.shopModal.resetSubView();
    this.engine.proceedAfterSectorClear();
    portalAdapter.onGameplayStop();
    this.persistRun();
    this.syncAllUi();
  }

  private handlePickBossRelic(relicId: RelicId | null): void {
    if (this.adBusy) return;
    if (relicId) {
      this.audio.playRelicUnlock();
    } else {
      this.audio.playCoin();
    }
    this.shopModal.resetSubView();
    this.engine.pickBossRelic(relicId);
    this.persistRun();
    this.syncAllUi();
  }

  private handleBuyOffer(offerId: string): void {
    if (this.adBusy) return;
    const dict = getDict(this.meta.lang);
    const res = this.engine.buyShopItem(offerId);
    if (res.ok && res.card) {
      this.audio.playBuy();
      this.shopModal.flashFeedback(
        `${CHIP_DEFS[res.card.chipId].name[this.meta.lang]} — ${dict.shopPurchased}`,
        'ok'
      );
      this.persistRun();
    } else {
      this.audio.playError();
      this.shopModal.flashFeedback(dict.shopNotEnoughCredits, 'warn');
    }
    this.syncAllUi();
  }

  private handleBuyRelic(offerId: string): void {
    if (this.adBusy) return;
    const dict = getDict(this.meta.lang);
    const res = this.engine.buyShopRelic(offerId);
    if (res.ok && res.relicId) {
      this.audio.playRelicUnlock();
      this.shopModal.flashFeedback(
        `${RELIC_DEFS[res.relicId].name[this.meta.lang]} — ${dict.shopPurchased}`,
        'ok'
      );
      this.persistRun();
    } else {
      this.audio.playError();
      this.shopModal.flashFeedback(
        res.reason === 'RELIC_SLOTS_FULL'
          ? dict.shopRelicFull
          : dict.shopNotEnoughCredits,
        'warn'
      );
    }
    this.syncAllUi();
  }

  private handleRerollShop(): void {
    if (this.adBusy) return;
    const dict = getDict(this.meta.lang);
    const res = this.engine.rerollShop();
    if (res.ok) {
      this.audio.playReroll();
      this.persistRun();
    } else {
      this.audio.playError();
      this.shopModal.flashFeedback(dict.shopNotEnoughCredits, 'warn');
    }
    this.syncAllUi();
  }

  private handleUpgradeChip(deckId: string): void {
    if (this.adBusy) return;
    const dict = getDict(this.meta.lang);
    const res = this.engine.upgradeDeckChip(deckId);
    if (res.ok && res.card) {
      this.audio.playUpgrade();
      this.shopModal.flashFeedback(
        `${CHIP_DEFS[res.card.chipId].name[this.meta.lang]} MK-${res.card.level === 3 ? 'III' : 'II'} — ${dict.shopUpgraded}`,
        'ok'
      );
      this.persistRun();
    } else {
      this.audio.playError();
      this.shopModal.flashFeedback(dict.shopNotEnoughCredits, 'warn');
    }
    this.syncAllUi();
  }

  private handlePurgeChip(deckId: string): void {
    if (this.adBusy) return;
    const dict = getDict(this.meta.lang);
    const res = this.engine.purgeDeckChip(deckId);
    if (res.ok && res.card) {
      this.audio.playPurge();
      this.shopModal.flashFeedback(
        `${CHIP_DEFS[res.card.chipId].name[this.meta.lang]} — ${dict.shopPurged}`,
        'ok'
      );
      this.persistRun();
    } else {
      this.audio.playError();
      this.shopModal.flashFeedback(
        res.reason === 'MIN_DECK_SIZE'
          ? dict.shopMinDeckWarn
          : dict.shopNotEnoughCredits,
        'warn'
      );
    }
    this.syncAllUi();
  }

  private async handleNextSector(): Promise<void> {
    if (this.adBusy) return;
    const wasBossClear = this.engine.getState().nodeType === 'ELITE';

    // Natural interstitial transition #2: Exiting Shop after clearing an Ante Boss (Node C)
    if (wasBossClear) {
      await this.maybeTriggerInterstitial();
    }

    this.renderer.clearEffects();
    this.shopModal.resetSubView();
    this.shopModal.setDeckViewerOpen(false);
    const nextState = this.engine.advanceToNextSector();
    if (nextState.activeBossId) {
      this.audio.playBossWarning();
      this.renderer.triggerChromaticFlash(0.85);
      this.renderer.addShake(8);
    } else {
      this.audio.playUiClick();
    }
    this.hud.setInspector(null, this.meta.lang);
    portalAdapter.onGameplayStart();
    this.persistRun();
    this.syncAllUi();
  }

  private handleDownloadSharePng(): void {
    if (this.adBusy) return;
    this.audio.playUiClick();
    const ok = downloadShareCardPng(
      this.engine.getState(),
      this.meta.lang,
      portalAdapter.allowExternalLinks
    );
    if (ok) {
      this.hud.showToast(getDict(this.meta.lang).pngSavedToast, 'gold');
    }
  }

  private handleCopyShareText(): void {
    if (this.adBusy) return;
    this.audio.playUiClick();
    const summary = buildShareSummaryText(this.engine.getState(), this.meta.lang);
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(summary).then(() => {
        this.hud.showToast(getDict(this.meta.lang).copiedToast, 'info');
      });
    } else {
      this.hud.showToast(getDict(this.meta.lang).copiedToast, 'info');
    }
  }

  private handleToggleDeckViewer(open: boolean): void {
    if (this.adBusy) return;
    this.audio.playUiClick();
    this.shopModal.setDeckViewerOpen(open);
    this.shopModal.render(this.engine.getState(), this.meta.lang);
  }

  private handleToggleLang(): void {
    if (this.adBusy) return;
    this.audio.playUiClick();
    this.meta.lang = this.meta.lang === 'en' ? 'ko' : 'en';
    saveMeta(this.meta);
    this.syncAllUi();
  }

  private handleToggleMute(): void {
    if (this.adBusy) return;
    this.meta.muted = !this.meta.muted;
    this.audio.muted = this.meta.muted;
    saveMeta(this.meta);
    if (!this.meta.muted) this.audio.playUiClick();
    this.syncAllUi();
  }

  private handleToggleCrt(): void {
    if (this.adBusy) return;
    this.audio.playUiClick();
    this.meta.crtEnabled = !this.meta.crtEnabled;
    saveMeta(this.meta);
    this.applyCrtSetting();
    this.syncAllUi();
  }

  private beginHandPointer(card: HandCard, event: PointerEvent): void {
    if (this.adBusy) return;
    this.audio.unlock();
    this.lastPointerType = event.pointerType;
    this.dragSession = {
      card,
      startX: event.clientX,
      startY: event.clientY,
      active: false,
      ghostEl: null,
    };
  }

  private createDragGhost(
    card: HandCard,
    clientX: number,
    clientY: number
  ): HTMLDivElement {
    const def = CHIP_DEFS[card.chipId];
    const ghost = document.createElement('div');
    ghost.className = 'ne-drag-ghost';
    ghost.style.setProperty('--chip-color', card.level === 3 ? '#FFD000' : def.color);
    const symbol =
      card.chipId === 'CORNER_BOUNCE'
        ? card.rotation % 2 === 0
          ? '↱'
          : '↰'
        : def.symbol;
    ghost.innerHTML = `
      <span class="ne-drag-ghost-symbol">${symbol}</span>
      <span class="ne-drag-ghost-sub">${def.name[this.meta.lang]}</span>
    `;
    ghost.style.left = `${clientX}px`;
    ghost.style.top = `${clientY}px`;
    document.body.appendChild(ghost);
    return ghost;
  }

  private inspectCell(x: number, y: number): InspectorPayload | null {
    const state = this.engine.getState();
    if (isCore(x, y)) return { kind: 'CORE' };
    if (state.lockedTiles.includes(`${x},${y}`)) return { kind: 'LOCKED' };
    const chip = getChipAt(state.boardChips, x, y);
    if (chip) return HudController.fromPlacedChip(chip);
    return null;
  }

  private setHoverAndPreview(cell: GridHoverState | null): void {
    const same =
      this.activeHoverCell?.x === cell?.x && this.activeHoverCell?.y === cell?.y;
    if (same) return;
    this.activeHoverCell = cell;
    this.renderer.setHoverCell(cell);
    this.refreshTrajectoryPreview();
  }

  private bindCanvasAndGlobalEvents(): void {
    const canvas = this.hud.getCanvas();

    // Required by CrazyGames & Poki QA: auto-mute whenever browser tab is hidden
    document.addEventListener('visibilitychange', () => {
      this.audio.setForceMuted('visibility', document.hidden);
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (this.adBusy) return;
      this.lastPointerType = e.pointerType;
    });

    canvas.addEventListener('pointermove', (e) => {
      if (this.adBusy || this.dragSession?.active) return;
      this.lastPointerType = e.pointerType;
      const cell = this.renderer.getCellFromClientPoint(e.clientX, e.clientY);
      this.setHoverAndPreview(cell);
      if (cell) {
        const info = this.inspectCell(cell.x, cell.y);
        if (info) {
          this.hud.setInspector(info, this.meta.lang);
        }
      }
    });

    canvas.addEventListener('pointerleave', () => {
      if (!this.dragSession?.active) {
        this.setHoverAndPreview(null);
      }
    });

    canvas.addEventListener('click', (e) => {
      if (this.adBusy) return;
      this.audio.unlock();
      const cell = this.renderer.getCellFromClientPoint(e.clientX, e.clientY);
      if (!cell) return;

      const state = this.engine.getState();
      if (state.phase === 'PLANNING' && state.selectedHandId) {
        if (this.lastPointerType === 'touch') {
          const isSamePreview =
            this.touchPreviewCell?.x === cell.x &&
            this.touchPreviewCell?.y === cell.y;
          if (!isSamePreview) {
            this.touchPreviewCell = cell;
            this.renderer.setHoverCell(cell);
            this.refreshTrajectoryPreview();
            this.audio.playUiClick();
            return;
          }
        }
        this.attemptPlacement(state.selectedHandId, cell.x, cell.y);
        return;
      }

      const info = this.inspectCell(cell.x, cell.y);
      this.hud.setInspector(info, this.meta.lang);
    });

    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (!this.adBusy && this.engine.getState().phase === 'PLANNING') {
        this.handleUndo();
      }
    });

    window.addEventListener('pointermove', (e) => {
      const ds = this.dragSession;
      if (!ds || this.adBusy) return;

      const dist = Math.hypot(e.clientX - ds.startX, e.clientY - ds.startY);
      if (!ds.active && dist > 8) {
        ds.active = true;
        ds.ghostEl = this.createDragGhost(ds.card, e.clientX, e.clientY);
        this.renderer.setDragCard(ds.card);
      }

      if (ds.active && ds.ghostEl) {
        ds.ghostEl.style.left = `${e.clientX}px`;
        ds.ghostEl.style.top = `${e.clientY}px`;
        const cell = this.renderer.getCellFromClientPoint(e.clientX, e.clientY);
        this.setHoverAndPreview(cell);
      }
    });

    window.addEventListener('pointerup', (e) => {
      const ds = this.dragSession;
      if (!ds) return;
      this.dragSession = null;

      if (this.adBusy) {
        ds.ghostEl?.remove();
        this.renderer.setDragCard(null);
        return;
      }

      if (ds.active) {
        ds.ghostEl?.remove();
        this.renderer.setDragCard(null);
        const cell = this.renderer.getCellFromClientPoint(e.clientX, e.clientY);
        this.setHoverAndPreview(null);
        if (cell) {
          this.attemptPlacement(ds.card.handId, cell.x, cell.y);
        } else {
          this.handleSelectHand(ds.card.handId);
        }
      } else {
        this.handleSelectHand(ds.card.handId);
      }
    });

    window.addEventListener('pointercancel', () => {
      this.cancelActiveDrag();
    });

    window.addEventListener('keydown', (e) => {
      if (this.adBusy) {
        e.preventDefault();
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'r') {
        if (this.dragSession?.active) {
          this.handleRotateHand(this.dragSession.card.handId);
        } else {
          this.handleRotateHand();
        }
      } else if ((e.ctrlKey || e.metaKey) && key === 'z') {
        e.preventDefault();
        this.handleUndo();
      } else if (key === 'escape') {
        if (this.shopModal.isDeckViewerOpen()) {
          this.handleToggleDeckViewer(false);
        } else {
          this.touchPreviewCell = null;
          this.engine.selectHandCard(null);
          this.syncAllUi();
        }
      }
    });

    const resizeObserver = new ResizeObserver(() => this.renderer.resize());
    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }
    window.addEventListener('resize', () => this.renderer.resize());
  }
}

const root = document.getElementById('app');
if (root) {
  new NeonEntropyApp(root);
}
