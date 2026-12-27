# STATUS.md — NEON ENTROPY: OVERCLOCK

## 1. Completed Release & Date
- **Release Version:** `v1.0.0` (Phase 3 — Global Launch Release, `03_PHASE3_SPEC.md`)
- **Completion Date:** 2026-12-27
- **Status:** **v1.0 LIVE ON GITHUB PAGES** (Deployed & HTTP 200 Verified)
- **Live Game URL:** https://leebyoungmoo.github.io/neon-entropy/
- **GitHub Repository:** https://github.com/LeeByoungmoo/neon-entropy

---

## 2. File Tree Summary
```text
NEON_ENTROPY/
├── .github/
│   └── workflows/
│       └── deploy.yml              # GitHub Pages auto-deploy (actions/upload-pages-artifact + deploy-pages)
├── .gitignore
├── index.html                      # Entry HTML with Orbitron + JetBrains Mono fonts
├── package.json                    # v1.0.0 — Vite 6 + TypeScript 5.7 strict scripts (dev, build, typecheck, smoke)
├── package-lock.json
├── tsconfig.json                   # Strict TypeScript config (strict, noUnusedLocals, noUnusedParameters)
├── vite.config.ts                  # Relative base path (base: './', outDir: 'dist')
├── docs/
│   ├── 00_MASTER_BIBLE.md
│   ├── 01_PHASE1_SPEC.md
│   ├── 01_PHASE1_STARTER_CODE.md
│   ├── 02_PHASE2_SPEC.md
│   ├── 03_PHASE3_SPEC.md
│   └── STATUS.md                   # This launch readiness report
├── scripts/
│   ├── runSmoke.mjs                # Zero-extra-dependency esbuild smoke runner
│   └── smokeTest.ts                # Full v1.0 automated suite (24 chips, 12 relics, 8 bosses, 6 contracts, daily seed, v3/v2 storage)
├── dist/                           # Verified static production bundle (relative ./assets/ paths, <50 kB gzipped total)
└── src/
    ├── main.ts                     # App bootstrap, Title/Daily/Standard flow, CRT/Bloom toggle, localStorage v3 + v2 migration, Share actions
    ├── vite-env.d.ts               # Vite client type declarations
    ├── audio/
    │   └── synthAudio.ts           # Procedural Web Audio synth (combo pentatonic, shop SFX, Boss siren, Relic unlock, Contract accept, Victory fanfare)
    ├── data/
    │   ├── chips.ts                # 24-chip roster + MK-I/II/III scaling math + EN/KO descriptions
    │   ├── relics.ts               # 12 Passive Relics (`MAX_RELICS = 5`, RARE 8¢ / OVERCLOCK 13¢)
    │   ├── bosses.ts               # 8 Boss Modifiers (`OMEGA_FIREWALL` final boss, initial locked coords, 20-hit shield)
    │   ├── contracts.ts            # 6 Corrupted Contracts + outer ring coordinates
    │   └── i18n.ts                 # Complete EN (default) / KO dictionary + exponential score formatter (`K / M / B / e12+`)
    ├── engine/                     # 100% Pure TypeScript simulation layer (ZERO DOM / Canvas / localStorage imports)
    │   ├── rng.ts                  # Deterministic Seeded Mulberry32 PRNG + FNV-1a Daily Seed (`getDailySeed(YYYY-MM-DD)`)
    │   ├── types.ts                # Schema v3 interfaces (`RelicId`, `BossId`, `ContractId`, `RunMode`, `RunState`, `SavedMeta`)
    │   ├── gridEngine.ts           # Pure 5x5 ray-pulse BFS simulator (24 chips + 12 relics + 8 bosses + 6 contracts + dynamic step caps)
    │   ├── shopEngine.ts           # Black Market Shop (4 chips + 2-slot Relic Shelf, free reroll/upgrade tokens, Boss 1-of-3 Relic draft)
    │   └── gameState.ts            # 8-Ante + Endless engine, Daily mode, Boss/Contract lifecycle, Undo tax ledger, v3/v2 import & export
    ├── platform/
    │   └── portalAdapter.ts        # Zero-dependency Poki / CrazyGames SDK adapter interface + Standalone stub
    ├── render/
    │   ├── particles.ts            # Spark bursts, neon shockwaves, dynamic floating score popups
    │   ├── canvasRenderer.ts       # High-DPI 60fps 5x5 renderer, Live Preview, Locked hazard tiles, Core Throttle pips, Omega Shield, Chromatic Aberration, CRT/LITE bloom
    │   └── shareCard.ts            # 1200x630 offscreen Canvas PNG Share Card generator + copyable emoji-grid text summary
    ├── styles/
    │   └── main.css                # Cyber-Noir AAA indie styling, CRT scanline toggle, Title overlay, Relic Bar, Boss/Contract banners, responsive PC/mobile
    └── ui/
        ├── hudController.ts        # Title/Mode Selector, Relic Bar, Boss/Omega Shield banner, Corrupted Contract strip, Boss Relic Draft, Victory/Defeat Share UI
        └── shopModal.ts            # Black Market Terminal (4 chips, 2-slot Relic Shelf, FREE reroll/upgrade badges, Upgrade Bay, Purge Protocol) + Deck Viewer
```

---

## 3. Phase 3 (v1.0) Implemented Highlights
- **12 Passive Relics (`src/data/relics.ts`, `src/engine/gridEngine.ts`, `src/engine/gameState.ts`):**
  - `TESLA_COIL`, `SUPERCONDUCTOR` (`200→260` cap & `+0.2` mult/step past 40), `GLASS_CANNON` (`x1.75` output & 2 charges), `QUANTUM_MIRROR` (doubles first active `OVERCLOCK` chip per execution), `CRYPTO_MINER` (`10¢` interest cap & `+1` mult per `10¢`), `REPAIR_NANITES` (`+1` durability on place), `OVERLOAD_CORE` (8-pulse double Core wave on final charge), `PRISM_ENGINE`, `VOID_BATTERY`, `GOLDEN_LOOP` (`+3¢` at 25+ triggers), `WARP_DRIVE`, `SINGULARITY_LENS` (`x2.0` output at `Mult ≥ 20`).
  - Acquired via 2-slot Black Market Relic Shelf (`8¢ RARE` / `13¢ OVERCLOCK`), free 1-of-3 Boss Relic Draft (`BOSS_RELIC_PICK`) after clearing Elite Nodes, or `HIGH_STAKES` contract reward (up to `MAX_RELICS = 5`).
- **8 Unique Boss Modifiers (`src/data/bosses.ts`):**
  - Non-repeating regular Boss selection across Antes 1–7 (`FIREWALL_LOCK`, `BURNT_CIRCUIT`, `ENTROPY_TAX` with clean Undo refund ledger, `SIGNAL_DAMPENER` 90-step cap, `CORE_THROTTLE` alternating N/S & E/W axes, `STATIC_INTERFERENCE` 2-placement cap, `OVERHEAT_LIMIT` mult compression above `10x`).
  - **Ante 8 Final Boss (`OMEGA_FIREWALL`):** Locks all 4 corners, scales quota `1.35×`, and deploys a `20`-hit golden Omega Shield that absorbs the first 20 triggers before scoring begins.
- **6 Risk-Reward Corrupted Contracts (`src/data/contracts.ts`):**
  - Optional pre-placement pact on Standard/Heavy Nodes (`DARK_DEAL`, `SPEED_HACK`, `FRAGILE_GRID`, `HIGH_STAKES`, `BLIND_PROTOCOL`, `OVERCLOCK_SURGE`) with instant rule enforcement, live HUD badge, and automatic payout/free-token grants on Sector clear.
- **Daily Challenge Mode (`YYYY-MM-DD` Deterministic Seed):**
  - FNV-1a 32-bit hash of local date (`getDailySeed`) guarantees every player worldwide receives the exact same deck order, contracts, boss sequence, and shop stock; tracks daily personal bests in `SavedMeta` v3.
- **Viral 1200×630 PNG Share Card & Text Summary (`src/render/shareCard.ts`):**
  - One-click `DOWNLOAD PNG CARD` renders a crisp Cyber-Noir 1200×630 snapshot containing mode/date, Ante/Sector, Peak & Total Score, 5×5 live grid schematic, Relic loadout badges, and run seed; `COPY TEXT SUMMARY` copies a compact emoji-grid snippet ready for X/Reddit/Discord.
- **AAA Indie Polish, Storage v3 & Portal Readiness:**
  - Title / Mode Selector overlay (`CONTINUE RUN` / `NEW STANDARD RUN` / `DAILY CHALLENGE`), `CRT` / `LITE` visual toggle, Chromatic Aberration flash on `10K / 100K / 1M` & Boss breakthroughs, exponential score formatting (`K / M / B / e12+`), Boss siren / Relic unlock / Contract accept / Victory fanfare synth SFX.
  - `localStorage` v3 (`neon_entropy_overclock_meta_v3`, `neon_entropy_overclock_run_v3`) with automatic graceful migration from Phase 2 (`v2`) saves.
  - `src/platform/portalAdapter.ts` exposes clean lifecycle hooks (`init`, `onGameplayStart`, `onGameplayStop`, `onHappyTime`, `requestRewardedAd`) with zero external SDK dependencies.

---

## 4. Verification Results
| Check | Command | Result | Details |
| :--- | :--- | :--- | :--- |
| TypeScript Strict Check | `npx tsc --noEmit` | **PASS (0 errors)** | `strict: true`, `noUnusedLocals`, `noUnusedParameters` all clean |
| Production Build | `npm run build` | **PASS (563ms)** | `dist/index.html` (0.92 kB), `index-CMK4HqOg.css` (28.93 kB / gzip 6.15 kB), `index-DONIOb4L.js` (150.69 kB / gzip 42.68 kB) |
| Relative Asset Paths | `Select-String` on `dist/index.html` | **PASS** | Confirmed `./assets/index-DONIOb4L.js` and `./assets/index-CMK4HqOg.css` |
| Engine Purity Check | `Select-String` on `src/engine/*.ts` | **PASS** | Zero DOM / Canvas / `localStorage` references inside `src/engine/` |
| Phase 3 (v1.0) Smoke Suite | `npm run smoke` | **PASS (9/9)** | 24 chips, loop caps, MK scaling, 12 relics, 8 bosses, 6 contracts, Shop v3, Daily seed & v3/v2 storage |

### Smoke Test Exact Outputs (`npm run smoke`)
```text
[PASS] Test 1 (Content Rosters & 24-Chip Trigger Smoke): 24 chips, 12 relics, 8 bosses, 6 contracts
[PASS] Test 2 (Loop Cap Safety): Base=200 (0.44ms), Warp=200 (0.50ms), Super=260, Damp=90, Damp+Super=150
[PASS] Test 3 (MK-I/II/III Scaling & Gold Cap): MK-III out=388, GoldCap=3¢
[PASS] Test 4 (All 12 Passive Relics Verified Deterministically): 12/12 OK
[PASS] Test 5 (All 8 Boss Modifiers Verified Deterministically): 8/8 OK
[PASS] Test 6 (All 6 Corrupted Contracts Verified Deterministically): 6/6 OK
[PASS] Test 7 (Shop v3, Relic Shelf, Free Tokens & Boss Relic Draft): OK
[PASS] Test 8 (Daily Challenge Determinism 2026-12-27 -> seed #1077569499): OK
[PASS] Test 9 (localStorage v3 Round-Trip & v2->v3 Migration): OK

ALL PHASE 3 (v1.0) SMOKE TESTS PASSED SUCCESSFULLY.
```

---

## 5. Known Edge Cases & Operational Notes
1. **Google Drive Virtual FS (`H:\`) & `npm install`:** When adding future npm dependencies, install on local NTFS and mirror `node_modules` via single-threaded `robocopy /MIR /MT:1`. `npx tsc --noEmit`, `npm run build`, and `npm run smoke` execute natively and fast (`< 1s`) directly on `H:\`.
2. **`QUANTUM_MIRROR` Precision Rule:** Only triggers on the first `OVERCLOCK` rarity chip that actually outputs score/mult (`deltaScore > 0 || deltaMultAdd > 0 || deltaMultFactor > 1`), preventing accidental consumption on a charging `QUANTUM_CAPACITOR` (1/3 or 2/3).
3. **Zero External Runtime Dependencies:** Total gzipped production bundle is **~49.3 kB** (`HTML + CSS + JS`), with all graphics and sound procedurally generated via Canvas 2D and Web Audio API — instant cold boot on mobile and web portals.

---

## 6. Launch & Deployment Status
- **Status:** **v1.0 LIVE & VERIFIED**
- **Live URL:** https://leebyoungmoo.github.io/neon-entropy/ (HTTP `200 OK` verified on HTML, JS `assets/index-DONIOb4L.js`, and CSS `assets/index-CMK4HqOg.css`)
- **GitHub Repository:** https://github.com/LeeByoungmoo/neon-entropy (`main` branch, Public)
- **GitHub Pages:** Enabled with `build_type: workflow` (`https_enforced: true`); initial deployment workflow (`#52075340267`) succeeded (`build` 14s + `deploy` 10s, `completed / success`) via `.github/workflows/deploy.yml`.
- **itch.io Web Release:** Zip the contents of `dist/` directly and upload as an HTML5 embed (`index.html` uses relative paths cleanly).
- **Poki / CrazyGames Submission:** Implement `PortalAdapter` in `src/platform/portalAdapter.ts` using the target portal's JS SDK; all lifecycle calls (`onGameplayStart`, `onGameplayStop`, `onHappyTime`) are already wired in `src/main.ts`.
