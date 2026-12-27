/**
 * Zero-dependency Web Portal SDK Abstraction Layer (Poki / CrazyGames ready).
 * Standalone GitHub Pages / itch.io web builds run safely as no-op stubs.
 */
export interface PortalAdapter {
  readonly platform: 'STANDALONE' | 'POKI' | 'CRAZYGAMES';
  init(): Promise<void>;
  onGameplayStart(): void;
  onGameplayStop(): void;
  onHappyTime(): void;
  requestRewardedAd(placementId?: string): Promise<boolean>;
}

class StandalonePortalAdapter implements PortalAdapter {
  public readonly platform = 'STANDALONE' as const;

  public async init(): Promise<void> {
    // Ready immediately in standalone browser mode
  }

  public onGameplayStart(): void {
    // Hook for PokiSDK.gameplayStart() / CrazyGames.SDK.game.gameplayStart()
  }

  public onGameplayStop(): void {
    // Hook for PokiSDK.gameplayStop() / CrazyGames.SDK.game.gameplayStop()
  }

  public onHappyTime(): void {
    // Hook for CrazyGames.SDK.game.happytime() on Boss / Ante clears
  }

  public async requestRewardedAd(_placementId?: string): Promise<boolean> {
    // Standalone mode returns false cleanly so no rewarded ad UI blocks gameplay
    return false;
  }
}

export const portalAdapter: PortalAdapter = new StandalonePortalAdapter();
