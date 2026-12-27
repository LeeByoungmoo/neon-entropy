# 04_MONETIZATION_SPEC: Multi-Portal SDK Integration, Rewarded Ads & Release Packager

## Objective
Upgrade **NEON ENTROPY: OVERCLOCK v1.0.0** to **v1.1.0 (Monetization & Portal Ready)** with clean multi-target builds (`standalone`, `itch`, `crazygames`, `poki`), compliant HTML5 Portal SDK adapters, high-conversion opt-in Rewarded Video offers, automatic audio/input suspension during ads, strict external-link stripping on portal builds, and one-command ZIP + Cover Art packaging.

---

## 1. Multi-Target Build Architecture (`vite.config.ts` & `package.json`)
Use `VITE_TARGET` environment variable (`standalone` | `itch` | `crazygames` | `poki`, defaulting to `standalone`) to compile tailored builds without duplicating game logic:

- `npm run build` -> `VITE_TARGET=standalone` (GitHub Pages: clean, zero ads, external links allowed).
- `npm run build:itch` -> `VITE_TARGET=itch` (Outputs `dist/` + packages `release/neon-entropy-itch.zip`, optional tip/support link on Title & Victory).
- `npm run build:crazygames` -> `VITE_TARGET=crazygames` (Injects CrazyGames HTML5 SDK v3 script in `index.html`, enables `CrazyGamesAdapter`, strips ALL external outbound links, packages `release/neon-entropy-crazygames.zip`).
- `npm run build:poki` -> `VITE_TARGET=poki` (Injects Poki SDK v2 script in `index.html`, enables `PokiAdapter`, strips ALL external outbound links, packages `release/neon-entropy-poki.zip`).
- Keep `src/engine/` 100% pure TypeScript (ZERO DOM, SDK, or Canvas imports).

---

## 2. Compliant Portal SDK Adapters (`src/platform/portalAdapter.ts`)
Expand `PortalAdapter` interface with:
- `readonly target: 'standalone' | 'itch' | 'crazygames' | 'poki'`
- `readonly allowExternalLinks: boolean` (`true` only on `standalone` and `itch`)
- `readonly supportsAds: boolean` (`true` on `crazygames` and `poki`, `false` on `standalone` and `itch`)
- `init(): Promise<void>`
- `onLoadingStart(): void` / `onLoadingFinished(): void`
- `onGameplayStart(): void` / `onGameplayStop(): void`
- `onHappyTime(): void` (triggered on Boss Breach, Run Victory, or Peak Score > 100K)
- `requestInterstitial(callbacks: AdLifecycleCallbacks): Promise<void>`
- `requestRewardedAd(placement: 'revive' | 'shop_boost', callbacks: AdLifecycleCallbacks): Promise<boolean>`

### Implementation Details (CRITICAL FOR PORTAL QA)
1. **CrazyGames HTML5 SDK v3 (`CrazyGamesAdapter`):**
   - Script tag injected ONLY on `crazygames` build: `<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>` in `<head>` before module scripts.
   - Must `await window.CrazyGames.SDK.init()` before calling any SDK module.
   - Respect `window.CrazyGames.SDK.environment`: if `'disabled'` or SDK missing (e.g. offline/adblock), degrade gracefully without throwing errors.
   - Use v3 methods: `SDK.game.loadingStart()`, `SDK.game.loadingStop()`, `SDK.game.gameplayStart()`, `SDK.game.gameplayStop()`, `SDK.game.happytime()`.
   - Ads: `SDK.ad.requestAd('midgame' | 'rewarded', { adStarted, adFinished, adError })` wrapped cleanly in a Promise.
2. **Poki HTML5 SDK v2 (`PokiAdapter`):**
   - Script tag injected ONLY on `poki` build: `<script src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js"></script>` in `<head>`.
   - Call `PokiSDK.init().catch(() => {})` on boot, then `PokiSDK.gameLoadingFinished()`.
   - Lifecycle: `PokiSDK.gameplayStart()` on first real play / resume, `PokiSDK.gameplayStop()` on Game Over / Shop / Title / Ad start.
   - Ads: `PokiSDK.commercialBreak(onStart)` for interstitials; `PokiSDK.rewardedBreak(onStart)` returning `Promise<boolean>` for rewards.
3. **Ad Safety Lock (`main.ts` + `synthAudio.ts`):**
   - Add `adBusy` guard so duplicate ad requests can never fire simultaneously.
   - When `onAdStart` fires: force-mute `SynthAudio` (preserving user's prior mute preference), pause Canvas animation loop / block all pointer & keyboard inputs via a transparent modal shield.
   - When `onAdEnd` / `onAdError` fires: restore prior mute state, unlock inputs, resume gameplay cleanly.
   - Also bind `document.addEventListener('visibilitychange', ...)` to auto-mute audio when the browser tab is hidden (required by both CrazyGames & Poki QA).

---

## 3. High-Conversion In-Game Monetization Placements
Only display ad buttons when `portalAdapter.supportsAds === true` (plus support a `?testAds=1` URL query param in dev/standalone mode so the developer can preview and test both rewarded flows locally!).

### A. Opt-In Rewarded Video Offers (Clear "WATCH AD" Label Required)
1. **Defeat Modal — Overclock Revive (`once per Run`):**
   - Engine state flag in `RunState`: `reviveUsedInRun: boolean`.
   - On `ENTROPY OVERLOAD` (Defeat), if `!reviveUsedInRun`, display prominent Gold/Magenta CTA button:
     - EN: `WATCH AD: EMERGENCY +1 CHARGE (1/RUN)`
     - KO: `광고 보고 긴급 부활 (+1 차지 · 런당 1회)`
   - On reward success (`true`): call `engine.grantEmergencyRevive()` (restores `chargesLeft = 1`, resets `phase = 'PLANNING'`, sets `reviveUsedInRun = true`, draws hand if empty, preserves board), trigger synth revive SFX + shockwave, and call `onGameplayStart()`.
   - On failure/cancel (`false`): grant NOTHING and keep normal `[RETRY]` button immediately accessible.
2. **Black Market Shop — Sponsored Reroll Boost (`once per Shop visit`):**
   - Engine state flag in `ShopState`: `adBoostUsed: boolean`.
   - Inside Shop Terminal, if `!adBoostUsed`, display button:
     - EN: `WATCH AD: +3¢ & FREE REROLL`
     - KO: `광고 보고 +3¢ & 무료 리롤`
   - On reward success (`true`): call `engine.applySponsoredShopBoost()` (+3 Credits, triggers free shop stock reroll without escalating reroll price, sets `adBoostUsed = true`).

### B. Natural Interstitial (`midgame` / `commercialBreak`) Pacing
- Trigger ONLY at natural transitions (NEVER mid-turn or mid-execution):
  1. When clicking `[RETRY]` / `[NEW RUN]` from Defeat or Victory screen (before starting the next run).
  2. When clicking `[NEXT SECTOR]` after clearing an **Ante Boss (Node C)** (once per Ante — roughly every 3–5 minutes of play).
- Never fire an interstitial right after the player just watched a Rewarded Ad (enforce a local 90-second cooldown after any rewarded ad in addition to the portal's own timer).

### C. Standalone / itch.io Funnel & Policy Compliance (`src/config/links.ts`)
- Centralize optional support/funnel links (`supportUrl`, `itchUrl`, `githubUrl`) in `src/config/links.ts`.
- On `standalone` and `itch` builds: show a sleek, unobtrusive `[SUPPORT DEV]` button on Title & Victory screens (only rendered if URL is non-empty).
- On `crazygames` and `poki` builds: `allowExternalLinks = false` — strictly hide ALL external links and replace the Share Card footer text `"PLAY FREE ON GITHUB PAGES"` with `"NEON ENTROPY: OVERCLOCK"` so zero external domains leak into portal builds.

---

## 4. Automated ZIP Packager & Marketing Cover Generator (`scripts/`)
1. **`scripts/packageRelease.mjs`:**
   - Zero extra npm dependencies required (use Node built-ins or PowerShell `Compress-Archive` on Windows / `zip` on Unix) to archive `dist/` cleanly with `index.html` at the ZIP root into:
     - `release/neon-entropy-itch.zip`
     - `release/neon-entropy-crazygames.zip`
     - `release/neon-entropy-poki.zip`
   - Print exact file count and ZIP size in KB to confirm well under portal limits.
2. **`scripts/generateMarketingAssets.html` (or Node SVG->PNG / Canvas exporter page):**
   - Provide a clean one-click local generator (`npm run marketing` or `scripts/marketing-kit.html`) that renders crisp, high-resolution, ready-to-upload Cyber-Noir PNG assets using the exact game palette & 5x5 neon grid visuals:
     - `cover-16x9.png` (`1280x720` — CrazyGames / Poki landscape thumbnail & YouTube/Reddit banner)
     - `itch-cover.png` (`630x500` — itch.io standard store cover)
     - `icon-square.png` (`512x512` — Square portal & store icon)

---

## 5. Verification & Handoff Checklist (`docs/STATUS.md`)
Before completing Phase 4, Antigravity MUST verify and record in `docs/STATUS.md`:
1. `npx tsc --noEmit` passes with 0 errors.
2. All 4 build targets compile cleanly:
   - `npm run build` (standalone)
   - `npm run build:itch` -> verifies `release/neon-entropy-itch.zip`
   - `npm run build:crazygames` -> verifies SDK v3 script tag in `dist/index.html` & `release/neon-entropy-crazygames.zip`
   - `npm run build:poki` -> verifies Poki SDK script tag in `dist/index.html` & `release/neon-entropy-poki.zip`
   - Restore default `npm run build` at the end so GitHub Pages build remains `standalone`.
3. Engine purity check: ZERO DOM / Canvas / SDK references in `src/engine/*.ts`.
4. Expand `scripts/smokeTest.ts` (`npm run smoke`) to test:
   - `grantEmergencyRevive()` (once-per-run guard, restores 1 charge, preserves board & score).
   - `applySponsoredShopBoost()` (once-per-shop guard, grants +3¢, rerolls stock without escalating reroll cost).
   - `localStorage` v3 round-trip preserves `reviveUsedInRun` and `adBoostUsed`.
5. Update `docs/STATUS.md` with v1.1.0 Monetization & Release Package summary and exact ZIP sizes.