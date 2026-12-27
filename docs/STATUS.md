# STATUS.md — NEON ENTROPY: OVERCLOCK

## 1. Completed Release & Date
- **Release Version:** `v1.1.0` (Phase 4 — Monetization, Multi-Portal SDKs & Release Packager, `04_MONETIZATION_SPEC.md`)
- **Completion Date:** 2026-12-27
- **Status:** **v1.1.0 PORTAL & MONETIZATION READY** (All 4 targets built & audited, 3 release ZIPs packaged, 10/10 automated smoke suites passing)
- **Live GitHub Pages URL (v1.0 live):** https://leebyoungmoo.github.io/neon-entropy/
- **GitHub Repository:** https://github.com/LeeByoungmoo/neon-entropy

---

## 2. File Tree Summary
```text
NEON_ENTROPY/
├── .github/
│   └── workflows/
│       └── deploy.yml              # GitHub Pages auto-deploy (standalone build)
├── .gitignore                      # Ignores node_modules, dist, dist-ssr, release, *.gdoc
├── index.html                      # Entry HTML (Vite injects CrazyGames v3 or Poki v2 SDK only on portal targets)
├── package.json                    # v1.1.0 — multi-target scripts (build, build:itch, build:crazygames, build:poki, build:all, marketing, smoke)
├── package-lock.json
├── tsconfig.json                   # Strict TypeScript config (strict, noUnusedLocals, noUnusedParameters)
├── vite.config.ts                  # VITE_TARGET multi-build plugin (loadEnv, compile-time tree-shaking & portal SDK injection)
├── docs/
│   ├── 00_MASTER_BIBLE.md
│   ├── 01_PHASE1_SPEC.md
│   ├── 01_PHASE1_STARTER_CODE.md
│   ├── 02_PHASE2_SPEC.md
│   ├── 03_PHASE3_SPEC.md
│   ├── 04_MONETIZATION_SPEC.md
│   └── STATUS.md                   # This v1.1.0 handoff report
├── scripts/
│   ├── buildTarget.mjs             # Cross-platform VITE_TARGET build & release orchestrator
│   ├── packageRelease.mjs          # Zero-dependency pure-Node RFC-1951 ZIP packager (POSIX paths, index.html at root)
│   ├── marketing-kit.html          # One-click Cyber-Noir PNG Cover Art Generator (1280x720, 630x500, 512x512)
│   ├── promo-recorder.html         # One-click 14.2s 1280x720 VP9 WebM Gameplay Highlight Recorder (uses real engine)
│   ├── runSmoke.mjs                # Zero-extra-dependency esbuild smoke runner
│   └── smokeTest.ts                # Full v1.1.0 automated suite (10/10 suites incl. Revive, Sponsored Boost & v3 persistence)
├── dist/                           # Restored default `standalone` production bundle (zero portal SDK tags)
├── release/                        # Git-ignored portal upload packages, media assets & store copy
│   ├── neon-entropy-itch.zip       # 51.72 KB (itch.io HTML5)
│   ├── neon-entropy-crazygames.zip # 51.28 KB (CrazyGames SDK v3 flat build, zero external links)
│   ├── crazygames-files/           # Unzipped flat root files (index.html, index-*.js, index-*.css) for CrazyGames HTML5 uploader
│   ├── neon-entropy-poki.zip       # 51.09 KB (Poki SDK v2, zero external links)
│   ├── STORE_COPY.txt              # Portal-safe English listing copy, tags & embed settings (1-min manual upload ready)
│   ├── REDDIT_POST.txt             # Ready-to-post Reddit r/WebGames & X viral launch draft
│   └── assets/
│       ├── cover-16x9.png          # 1280x720 (1,016.57 KB) — CrazyGames/Poki landscape cover & banner
│       ├── itch-cover.png          # 630x500 (384.16 KB) — itch.io store cover
│       ├── icon-square.png         # 512x512 (276.78 KB) — Square store/portal icon
│       ├── ss1-live-preview.png    # 1024x576 (259.95 KB) — Live Neon Trajectory Preview + EST. PATH badge
│       ├── ss2-combo-execute.png   # 1024x576 (240.90 KB) — Mid-execution laser cascade & combo popups
│       ├── ss3-black-market.png    # 1024x576 (193.30 KB) — Black Market Terminal (4 chips + 2 Relics)
│       └── promo-gameplay.webm     # 1280x720 14.2s VP9 WebM (4,406.93 KB) — 56-hit 1.52e12 Overclock highlight reel
└── src/
    ├── main.ts                     # App bootstrap, Ad Safety Lock, visibilitychange auto-mute, 90s interstitial cooldown, Rewarded Ad handlers
    ├── vite-env.d.ts               # Vite client & compile-time target flag declarations
    ├── config/
    │   └── links.ts                # Compile-time gated support/funnel URLs (stripped completely on crazygames/poki)
    ├── audio/
    │   └── synthAudio.ts           # Procedural Web Audio synth + force-mute lock (`ad` / `visibility`) preserving user mute + Revive SFX
    ├── data/
    │   ├── chips.ts                # 24-chip roster + MK-I/II/III scaling math
    │   ├── relics.ts               # 12 Passive Relics (`MAX_RELICS = 5`)
    │   ├── bosses.ts               # 8 Boss Modifiers (`OMEGA_FIREWALL` final boss)
    │   ├── contracts.ts            # 6 Corrupted Contracts
    │   └── i18n.ts                 # EN/KO v1.1 dictionary (Rewarded Ad CTAs, toasts, Support Dev, Test Ads pill)
    ├── engine/                     # 100% Pure TypeScript simulation layer (ZERO DOM / Canvas / SDK / localStorage imports)
    │   ├── rng.ts                  # Deterministic Seeded Mulberry32 PRNG + Daily Seed (`YYYY-MM-DD`)
    │   ├── types.ts                # Schema v3 interfaces (`RunState.reviveUsedInRun`, `ShopState.adBoostUsed`)
    │   ├── gridEngine.ts           # Pure 5x5 ray-pulse BFS simulator
    │   ├── shopEngine.ts           # Black Market Shop + `applySponsoredBoost()` (+3¢ & free stock reroll)
    │   └── gameState.ts            # 8-Ante + Endless engine + `grantEmergencyRevive()` & `applySponsoredShopBoost()`
    ├── platform/
    │   └── portalAdapter.ts        # Compliant CrazyGames SDK v3, Poki SDK v2, Standalone/itch, and `?testAds=1` QA Simulator adapters
    ├── render/
    │   ├── particles.ts            # Spark bursts, neon shockwaves, dynamic floating score popups
    │   ├── canvasRenderer.ts       # High-DPI 60fps 5x5 renderer + `setPaused(paused)` for Ad Lock + `triggerReviveJuice()`
    │   └── shareCard.ts            # 1200x630 PNG Share Card (compile-time stripped GitHub footer on crazygames/poki) + emoji summary
    ├── styles/
    │   └── main.css                # Cyber-Noir AAA indie styling + Rewarded Ad CTAs, Support link, Ad Shield & Test Ad overlay
    └── ui/
        ├── hudController.ts        # Title/HUD/Defeat Revive CTA, Ad Shield, Test Ads pill, conditional Support link
        └── shopModal.ts            # Black Market Terminal + Sponsored Reroll Boost CTA (`+3¢ & FREE REROLL`)
```

---

## 3. v1.1.0 Implemented Highlights
- **Multi-Target Build Pipeline (`vite.config.ts`, `scripts/buildTarget.mjs`):**
  - `VITE_TARGET` (`standalone` | `itch` | `crazygames` | `poki`) compiles tailored bundles with zero code duplication:
    - `standalone` (`npm run build`): GitHub Pages clean build, zero ad SDK tags, external links enabled.
    - `itch` (`npm run build:itch`): Clean HTML5 build + `release/neon-entropy-itch.zip` + unobtrusive `[♥ SUPPORT DEV]` link.
    - `crazygames` (`npm run build:crazygames`): Auto-injects `https://sdk.crazygames.com/crazygames-sdk-v3.js` in `<head>`, activates `CrazyGamesPortalAdapter`, strips ALL outbound links & GitHub mentions at compile time, packages `release/neon-entropy-crazygames.zip`.
    - `poki` (`npm run build:poki`): Auto-injects `https://game-cdn.poki.com/scripts/v2/poki-sdk.js` in `<head>`, activates `PokiPortalAdapter`, strips ALL outbound links & GitHub mentions at compile time, packages `release/neon-entropy-poki.zip`.
- **Portal QA Compliance & Ad Safety Lock (`portalAdapter.ts`, `synthAudio.ts`, `canvasRenderer.ts`, `main.ts`):**
  - `CrazyGamesAdapter` awaits `SDK.init()`, checks `SDK.environment !== 'disabled'`, and wraps `SDK.game.*` + `SDK.ad.requestAd('midgame' | 'rewarded', ...)` gracefully.
  - `PokiAdapter` wires `PokiSDK.init()`, `gameLoadingFinished()`, paired `gameplayStart()` / `gameplayStop()`, `commercialBreak()`, and `rewardedBreak()`.
  - **Ad Safety Lock (`adBusy`):** Prevents overlapping ad calls, suspends Web Audio via `SynthAudio.setForceMuted('ad', true)` (preserving user mute setting), pauses the Canvas `requestAnimationFrame` loop, and covers the viewport with a full-screen input-blocking shield (`#ne-ad-shield`) + `keydown` block.
  - **Tab Visibility Auto-Mute:** `document.addEventListener('visibilitychange', ...)` automatically suspends/resumes audio whenever the browser tab is hidden/shown.
  - **Zero External Link Leaks on Portals:** Compile-time `__NE_ALLOW_EXTERNAL_LINKS__` flag tree-shakes `PORTAL_LINKS` and `"PLAY FREE ON GITHUB PAGES"` out of `crazygames` and `poki` JS bundles (audited `0` matches).
- **High-Conversion Monetization & Local `?testAds=1` QA Simulator:**
  - **Emergency Overclock Revive (`once per Run`):** On Defeat (`GAME_OVER`), offers `[▶ WATCH AD: EMERGENCY +1 CHARGE (1/RUN)]` → restores 1 Charge, preserves board/score, plays revive chord + shockwave.
  - **Sponsored Shop Boost (`once per Shop visit`):** Inside Black Market Terminal, offers `[▶ WATCH AD: +3¢ & FREE REROLL]` → adds +3¢ and refreshes stock without escalating `rerollCost`.
  - **Natural Interstitial Pacing:** Triggers ONLY when retrying from Defeat/Victory OR leaving Shop after clearing an Ante Boss (Node C), guarded by a strict **90-second cooldown** after any Rewarded Ad or prior Interstitial.
  - **Local QA (`?testAds=1`):** Append `?testAds=1` to `npm run dev` or `standalone` URL (e.g. `http://localhost:5173/?testAds=1`) to preview both Rewarded Ad buttons, the simulated 3s ad modal (`COMPLETE` vs `SIMULATE SKIP/ERROR`), audio mute, and input lock locally.
- **Zero-Dependency ZIP Packager & Marketing Cover Kit (`scripts/`):**
  - `scripts/packageRelease.mjs` builds RFC-1951 ZIPs with POSIX `/` paths and `index.html` at exact root (safe for Linux portal unzip servers).
  - `scripts/marketing-kit.html` (`npm run marketing`) generates ready-to-upload Cyber-Noir PNG covers: `cover-16x9.png` (`1280×720`), `itch-cover.png` (`630×500`), and `icon-square.png` (`512×512`).

---

## 4. Verification Results
| Check | Command / Audit | Result | Details |
| :--- | :--- | :--- | :--- |
| TypeScript Strict Check | `npx tsc --noEmit` | **PASS (0 errors)** | `strict: true`, `noUnusedLocals`, `noUnusedParameters` all clean |
| Engine Purity Check | `Select-String` on `src/engine/*.ts` | **PASS (`PURITY_OK`)** | Zero DOM / Canvas / `localStorage` / `CrazyGames` / `PokiSDK` references |
| itch.io Target + ZIP | `npm run build:itch` | **PASS (620ms)** | `release/neon-entropy-itch.zip` — **51.72 KB** (3 files, `index.html` at root) |
| CrazyGames Target + Audit | `npm run build:crazygames` | **PASS (879ms)** | `crazygames-sdk-v3.js` injected (`True`), external leaks **`0`**, `release/neon-entropy-crazygames.zip` — **51.32 KB** |
| Poki Target + Audit | `npm run build:poki` | **PASS (651ms)** | `poki-sdk.js` injected (`True`), external leaks **`0`**, `release/neon-entropy-poki.zip` — **51.09 KB** |
| Standalone Default Restore | `npm run build` | **PASS (595ms)** | `dist/` restored to clean `standalone` (`0` portal SDK tags; CSS 31.74 kB, JS 162.17 kB / 45.74 kB gzip) |
| v1.1.0 Smoke Suite | `npm run smoke` | **PASS (10/10)** | Full engine suite + Emergency Revive, Sponsored Shop Boost & v3 persistence |

### Smoke Test Exact Outputs (`npm run smoke`)
```text
[PASS] Test 1 (Content Rosters & 24-Chip Trigger Smoke): 24 chips, 12 relics, 8 bosses, 6 contracts
[PASS] Test 2 (Loop Cap Safety): Base=200 (0.44ms), Warp=200 (0.45ms), Super=260, Damp=90, Damp+Super=150
[PASS] Test 3 (MK-I/II/III Scaling & Gold Cap): MK-III out=388, GoldCap=3¢
[PASS] Test 4 (All 12 Passive Relics Verified Deterministically): 12/12 OK
[PASS] Test 5 (All 8 Boss Modifiers Verified Deterministically): 8/8 OK
[PASS] Test 6 (All 6 Corrupted Contracts Verified Deterministically): 6/6 OK
[PASS] Test 7 (Shop v3, Relic Shelf, Free Tokens & Boss Relic Draft): OK
[PASS] Test 8 (Daily Challenge Determinism 2026-12-27 -> seed #1077569499): OK
[PASS] Test 9 (localStorage v3 Round-Trip & v2->v3 Migration): OK
[PASS] Test 10 (v1.1 Monetization: Emergency Revive, Sponsored Shop Boost & v3 Persist): OK

ALL v1.1.0 SMOKE TESTS PASSED SUCCESSFULLY.
```

---

## 5. Portal Launch Status & Operational Notes
| Platform | Status | URL / Notes |
| :--- | :--- | :--- |
| **GitHub Pages (v1.1.0)** | **LIVE (HTTP 200)** | https://leebyoungmoo.github.io/neon-entropy/ (Commit `3ad8d84`, Actions `#52108493240` succeeded; `?testAds=1` live QA active) |
| **itch.io** | **DEFERRED (Cloudflare Turnstile)** | Automated browser hit Cloudflare Turnstile verification loop on `itch.io/login`; deferred per instructions. Ready for 1-minute upload in regular Chrome using `release/neon-entropy-itch.zip`, `release/assets/itch-cover.png`, `ss1~ss3`, and `release/STORE_COPY.txt` (then connect PayPal/Stripe at https://itch.io/user/settings/seller). |
| **CrazyGames Developer Portal** | **DRAFT SAVED · STEP 1 & 2 DONE (Reopens 2027-01-10)** | **Draft URL:** https://developer.crazygames.com/games/5ee9811b-845d-463f-96de-1e7074389e0a<br>**QA Preview URL:** https://www.crazygames.com/preview/5ee9811b-845d-463f-96de-1e7074389e0a?gameBuildId=390183f6-584e-4197-98ed-bfd26e431c30&qaTool=true&role=developer<br>- **Step 1 (Upload):** Passed! 3 flat HTML5 files (`index.html`, `index-Bs-ig5Bt.css`, `index-XIafuon8.js`, total `0.2 MB` < 50 MB limit), Mobile (`BOTH`), `LocalStorage` save.<br>- **Step 2 (QA Preview):** Booted cleanly inside `games.crazygames.com` gameframe with **0 game-originated console errors**.<br>- **Step 3 (Details & Media) / Step 4 (Submit):** Portal holiday freeze (`21 Dec – 10 Jan`, `submissionBlocked=true`) temporarily hides Step 3 until **2027-01-10**. `[Submit for Review]` was **NOT** clicked. |
| **Poki** | **PACKAGE READY** | `release/neon-entropy-poki.zip` (`51.09 KB`, SDK v2 pre-wired, 0 external link leaks) + `release/assets/cover-16x9.png` & `icon-square.png` ready. |
| **Promo & Viral Kit** | **READY** | `release/assets/promo-gameplay.webm` (14.2s 1280×720 VP9, 56 HITS → `1.52e12` output, 4.41 MB) & `release/REDDIT_POST.txt` generated and verified. |

1. **CrazyGames Flat HTML5 Upload Discovery:** CrazyGames' HTML5 uploader rejects `.zip` archives and expects flat/unpacked files with root `index.html`. `vite.config.ts` now sets `assetsDir: ''` for `VITE_TARGET=crazygames` and exports unpacked root files to `release/crazygames-files/`.
2. **Google Drive Virtual FS (`H:\`) & `npm install`:** No new npm dependencies were added in v1.1.0; all ZIP packaging, cover generation, and 14s video recording run natively without external packages.
3. **Portal Submission Files Ready in `release/`:**
   - `release/STORE_COPY.txt` — Copy-paste English listing text, tags, and embed config (zero external URLs for CrazyGames/Poki).
   - `release/REDDIT_POST.txt` — Ready-to-post r/WebGames & X viral post draft.
   - `release/crazygames-files/` — Unpacked flat HTML5 build for CrazyGames direct file upload.
   - `release/assets/` — 3 store covers (`cover-16x9.png`, `itch-cover.png`, `icon-square.png`), 3 gameplay screenshots (`ss1~ss3`), and `promo-gameplay.webm`.
