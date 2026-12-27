/**
 * Compliant Multi-Portal SDK Abstraction Layer (v1.1.0)
 * Supports:
 * - standalone (GitHub Pages: zero ads, external links allowed)
 * - itch       (itch.io HTML5: zero ads, external links allowed)
 * - crazygames (CrazyGames HTML5 SDK v3, zero external links)
 * - poki       (Poki HTML5 SDK v2, zero external links)
 * - ?testAds=1 (Local test-ad simulator overlay for standalone/itch QA)
 */

export type BuildTarget = 'standalone' | 'itch' | 'crazygames' | 'poki';
export type RewardedPlacement = 'revive' | 'shop_boost';

export interface AdLifecycleCallbacks {
  onAdStart: () => void;
  onAdEnd: () => void;
  onAdError?: (err?: unknown) => void;
}

export interface PortalAdapter {
  readonly target: BuildTarget;
  readonly allowExternalLinks: boolean;
  readonly supportsAds: boolean;
  readonly isTestAdMode: boolean;
  init(): Promise<void>;
  onLoadingStart(): void;
  onLoadingFinished(): void;
  onGameplayStart(): void;
  onGameplayStop(): void;
  onHappyTime(): void;
  requestInterstitial(callbacks: AdLifecycleCallbacks): Promise<void>;
  requestRewardedAd(
    placement: RewardedPlacement,
    callbacks: AdLifecycleCallbacks
  ): Promise<boolean>;
}

// =========================================================================
// External Portal SDK Ambient Window Types
// =========================================================================
interface CrazyGamesAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error: unknown) => void;
}

interface CrazyGamesSdkV3 {
  environment?: 'crazygames' | 'local' | 'disabled' | string;
  init(): Promise<void>;
  game: {
    loadingStart(): void;
    loadingStop(): void;
    gameplayStart(): void;
    gameplayStop(): void;
    happytime(): void;
  };
  ad: {
    requestAd(
      type: 'midgame' | 'rewarded',
      callbacks: CrazyGamesAdCallbacks
    ): void;
  };
}

interface PokiSdkV2 {
  init(): Promise<void>;
  gameLoadingFinished(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  commercialBreak(onStart?: () => void): Promise<void>;
  rewardedBreak(onStart?: () => void): Promise<boolean>;
}

declare global {
  interface Window {
    CrazyGames?: { SDK?: CrazyGamesSdkV3 };
    PokiSDK?: PokiSdkV2;
  }
}

// =========================================================================
// 1. Standalone / itch.io Adapter (No Ads)
// =========================================================================
class StandalonePortalAdapter implements PortalAdapter {
  public readonly target: BuildTarget;
  public readonly allowExternalLinks: boolean;
  public readonly supportsAds = false;
  public readonly isTestAdMode = false;

  constructor(target: 'standalone' | 'itch') {
    this.target = target;
    this.allowExternalLinks = true;
  }

  public async init(): Promise<void> {}
  public onLoadingStart(): void {}
  public onLoadingFinished(): void {}
  public onGameplayStart(): void {}
  public onGameplayStop(): void {}
  public onHappyTime(): void {}

  public async requestInterstitial(_cb: AdLifecycleCallbacks): Promise<void> {}

  public async requestRewardedAd(
    _placement: RewardedPlacement,
    _cb: AdLifecycleCallbacks
  ): Promise<boolean> {
    return false;
  }
}

// =========================================================================
// 2. Local ?testAds=1 Interactive Simulator Adapter (QA Only)
// =========================================================================
class TestAdsPortalAdapter implements PortalAdapter {
  public readonly target: BuildTarget;
  public readonly allowExternalLinks: boolean;
  public readonly supportsAds = true;
  public readonly isTestAdMode = true;

  constructor(target: BuildTarget, allowExternalLinks: boolean) {
    this.target = target;
    this.allowExternalLinks = allowExternalLinks;
  }

  public async init(): Promise<void> {}
  public onLoadingStart(): void {}
  public onLoadingFinished(): void {}
  public onGameplayStart(): void {}
  public onGameplayStop(): void {}
  public onHappyTime(): void {}

  public requestInterstitial(callbacks: AdLifecycleCallbacks): Promise<void> {
    return this.openTestAdModal('INTERSTITIAL (MIDGAME)', false, callbacks).then(
      () => undefined
    );
  }

  public requestRewardedAd(
    placement: RewardedPlacement,
    callbacks: AdLifecycleCallbacks
  ): Promise<boolean> {
    const label =
      placement === 'revive'
        ? 'REWARDED AD · EMERGENCY REVIVE (+1 CHARGE)'
        : 'REWARDED AD · SPONSORED SHOP BOOST (+3¢ & FREE REROLL)';
    return this.openTestAdModal(label, true, callbacks);
  }

  private openTestAdModal(
    title: string,
    isRewarded: boolean,
    callbacks: AdLifecycleCallbacks
  ): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      callbacks.onAdStart();

      const overlay = document.createElement('div');
      overlay.className = 'ne-test-ad-overlay';
      let remaining = 3;
      let settled = false;
      let timerId: number | null = null;

      const finish = (granted: boolean, isError = false) => {
        if (settled) return;
        settled = true;
        if (timerId !== null) window.clearInterval(timerId);
        overlay.remove();
        if (isError) {
          callbacks.onAdError?.(new Error('Simulated ad cancel/error'));
        }
        callbacks.onAdEnd();
        resolve(granted);
      };

      overlay.innerHTML = `
        <div class="ne-test-ad-box">
          <div class="ne-test-ad-kicker">LOCAL QA MODE (?testAds=1)</div>
          <h3 class="ne-test-ad-title">${title}</h3>
          <p class="ne-test-ad-desc">
            Audio is force-muted and canvas inputs are locked during playback.
          </p>
          <div class="ne-test-ad-timer" id="ne-test-ad-timer">Completing in ${remaining}s...</div>
          <div class="ne-test-ad-actions">
            <button type="button" class="ne-btn-primary" id="ne-test-ad-complete">
              ${isRewarded ? '✓ COMPLETE & GRANT REWARD' : '✓ CLOSE AD'}
            </button>
            ${
              isRewarded
                ? `<button type="button" class="ne-btn-danger" id="ne-test-ad-cancel">✕ SIMULATE SKIP / ERROR</button>`
                : ''
            }
          </div>
        </div>
      `;

      document.body.appendChild(overlay);

      const timerEl = overlay.querySelector<HTMLElement>('#ne-test-ad-timer');
      overlay
        .querySelector<HTMLButtonElement>('#ne-test-ad-complete')
        ?.addEventListener('click', () => finish(true, false));
      overlay
        .querySelector<HTMLButtonElement>('#ne-test-ad-cancel')
        ?.addEventListener('click', () => finish(false, true));

      timerId = window.setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          finish(true, false);
        } else if (timerEl) {
          timerEl.textContent = `Completing in ${remaining}s...`;
        }
      }, 1000);
    });
  }
}

// =========================================================================
// 3. CrazyGames HTML5 SDK v3 Adapter
// =========================================================================
class CrazyGamesPortalAdapter implements PortalAdapter {
  public readonly target: BuildTarget = 'crazygames';
  public readonly allowExternalLinks = false;
  public readonly supportsAds = true;
  public readonly isTestAdMode = false;

  private initialized = false;
  private disabled = false;
  private gameplayActive = false;

  private getSdk(): CrazyGamesSdkV3 | null {
    if (this.disabled) return null;
    const sdk = window.CrazyGames?.SDK;
    if (!sdk || sdk.environment === 'disabled') {
      return null;
    }
    return sdk;
  }

  public async init(): Promise<void> {
    if (this.initialized) return;
    const sdk = window.CrazyGames?.SDK;
    if (!sdk) {
      this.disabled = true;
      return;
    }
    try {
      await sdk.init();
      if (sdk.environment === 'disabled') {
        this.disabled = true;
        return;
      }
      this.initialized = true;
      if (this.gameplayActive) {
        sdk.game.gameplayStart();
      }
    } catch {
      this.disabled = true;
    }
  }

  public onLoadingStart(): void {
    try {
      if (!this.initialized) return;
      this.getSdk()?.game.loadingStart();
    } catch {
      // Graceful degrade
    }
  }

  public onLoadingFinished(): void {
    try {
      if (!this.initialized) return;
      this.getSdk()?.game.loadingStop();
    } catch {
      // Graceful degrade
    }
  }

  public onGameplayStart(): void {
    if (this.gameplayActive) return;
    this.gameplayActive = true;
    try {
      if (!this.initialized) return;
      this.getSdk()?.game.gameplayStart();
    } catch {
      // Graceful degrade
    }
  }

  public onGameplayStop(): void {
    if (!this.gameplayActive) return;
    this.gameplayActive = false;
    try {
      if (!this.initialized) return;
      this.getSdk()?.game.gameplayStop();
    } catch {
      // Graceful degrade
    }
  }

  public onHappyTime(): void {
    try {
      if (!this.initialized) return;
      this.getSdk()?.game.happytime();
    } catch {
      // Graceful degrade
    }
  }

  public requestInterstitial(callbacks: AdLifecycleCallbacks): Promise<void> {
    const sdk = this.initialized ? this.getSdk() : null;
    if (!sdk) return Promise.resolve();

    return new Promise<void>((resolve) => {
      let ended = false;
      const done = (err?: unknown) => {
        if (ended) return;
        ended = true;
        if (err !== undefined) callbacks.onAdError?.(err);
        callbacks.onAdEnd();
        resolve();
      };
      try {
        sdk.ad.requestAd('midgame', {
          adStarted: () => callbacks.onAdStart(),
          adFinished: () => done(),
          adError: (err) => done(err),
        });
      } catch (err) {
        done(err);
      }
    });
  }

  public requestRewardedAd(
    _placement: RewardedPlacement,
    callbacks: AdLifecycleCallbacks
  ): Promise<boolean> {
    const sdk = this.initialized ? this.getSdk() : null;
    if (!sdk) return Promise.resolve(false);

    return new Promise<boolean>((resolve) => {
      let ended = false;
      const done = (rewarded: boolean, err?: unknown) => {
        if (ended) return;
        ended = true;
        if (err !== undefined) callbacks.onAdError?.(err);
        callbacks.onAdEnd();
        resolve(rewarded);
      };
      try {
        sdk.ad.requestAd('rewarded', {
          adStarted: () => callbacks.onAdStart(),
          adFinished: () => done(true),
          adError: (err) => done(false, err),
        });
      } catch (err) {
        done(false, err);
      }
    });
  }
}

// =========================================================================
// 4. Poki HTML5 SDK v2 Adapter
// =========================================================================
class PokiPortalAdapter implements PortalAdapter {
  public readonly target: BuildTarget = 'poki';
  public readonly allowExternalLinks = false;
  public readonly supportsAds = true;
  public readonly isTestAdMode = false;

  private gameplayActive = false;

  private getSdk(): PokiSdkV2 | null {
    return window.PokiSDK ?? null;
  }

  public async init(): Promise<void> {
    const sdk = this.getSdk();
    if (!sdk) return;
    try {
      await sdk.init().catch(() => {});
    } catch {
      // Graceful degrade
    }
  }

  public onLoadingStart(): void {
    // Poki SDK v2 only expects gameLoadingFinished()
  }

  public onLoadingFinished(): void {
    try {
      this.getSdk()?.gameLoadingFinished();
    } catch {
      // Graceful degrade
    }
  }

  public onGameplayStart(): void {
    if (this.gameplayActive) return;
    this.gameplayActive = true;
    try {
      this.getSdk()?.gameplayStart();
    } catch {
      // Graceful degrade
    }
  }

  public onGameplayStop(): void {
    if (!this.gameplayActive) return;
    this.gameplayActive = false;
    try {
      this.getSdk()?.gameplayStop();
    } catch {
      // Graceful degrade
    }
  }

  public onHappyTime(): void {
    // Poki SDK v2 does not define happytime
  }

  public async requestInterstitial(
    callbacks: AdLifecycleCallbacks
  ): Promise<void> {
    const sdk = this.getSdk();
    if (!sdk) return;
    try {
      await sdk.commercialBreak(() => callbacks.onAdStart());
    } catch (err) {
      callbacks.onAdError?.(err);
    } finally {
      callbacks.onAdEnd();
    }
  }

  public async requestRewardedAd(
    _placement: RewardedPlacement,
    callbacks: AdLifecycleCallbacks
  ): Promise<boolean> {
    const sdk = this.getSdk();
    if (!sdk) return false;
    try {
      const rewarded = await sdk.rewardedBreak(() => callbacks.onAdStart());
      return Boolean(rewarded);
    } catch (err) {
      callbacks.onAdError?.(err);
      return false;
    } finally {
      callbacks.onAdEnd();
    }
  }
}

// =========================================================================
// Factory — Compile-time target selection + ?testAds=1 QA support
// =========================================================================
function isTestAdsQueryActive(): boolean {
  try {
    if (typeof window === 'undefined' || !window.location) return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('testAds') === '1';
  } catch {
    return false;
  }
}

function createPortalAdapter(): PortalAdapter {
  const buildTarget: BuildTarget =
    typeof __NE_BUILD_TARGET__ !== 'undefined'
      ? __NE_BUILD_TARGET__
      : 'standalone';

  if (buildTarget === 'crazygames') {
    return new CrazyGamesPortalAdapter();
  }
  if (buildTarget === 'poki') {
    return new PokiPortalAdapter();
  }

  const allowExternal =
    typeof __NE_ALLOW_EXTERNAL_LINKS__ !== 'undefined'
      ? __NE_ALLOW_EXTERNAL_LINKS__
      : true;

  if (isTestAdsQueryActive()) {
    return new TestAdsPortalAdapter(buildTarget, allowExternal);
  }

  return new StandalonePortalAdapter(buildTarget);
}

export const portalAdapter: PortalAdapter = createPortalAdapter();
