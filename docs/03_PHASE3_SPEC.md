# 03_PHASE3_SPEC: Relics, Boss Modifiers, Corrupted Contracts, Viral Share Card & Launch Polish

## Objective
Deliver the **v1.0 Launch Release** of **NEON ENTROPY: OVERCLOCK**. Plug Balatro-grade passive **Relics (12)**, dramatic **Boss Modifiers (8)**, Risk-Reward **Corrupted Contracts (6)**, **Daily Seeded Runs**, a **One-Click PNG Share Card Generator**, and AAA visual/audio polish cleanly into the existing pure `src/engine/` architecture — ready for immediate public deployment on GitHub Pages.

---

## 1. Architecture & Compatibility Mandates
- **Engine Purity (`src/engine/`):** Maintain ZERO DOM, Canvas, or `localStorage` imports inside `src/engine/`.
- **Persistence (`localStorage` v3):** Cleanly migrate or upgrade v2 saves to v3 schema storing `relics`, `activeBossId`, `activeContractId`, `runMode` (`STANDARD` | `DAILY`), `dailyDateKey`, `peakExecutionScore`, and personal stats (`bestScore`, `totalRuns`, `dailyBestByDate`).
- **Portal Readiness (`src/platform/portalAdapter.ts`):** Add a tiny zero-dependency abstraction stub (`onGameplayStart`, `onGameplayStop`, `onHappyTime`, `requestRewardedAd` returning `false` in standalone web mode) so Poki/CrazyGames SDKs can drop in later without touching game code.

---

## 2. Game-Breaking Passive Relics (12 Relics — `src/data/relics.ts`)
Players can hold up to **5 Relics** (displayed as glowing icon chips in a dedicated Relic Bar under the top HUD, with hover/tap tooltips). Relics appear in a new **Relic Shelf (2 slots)** inside the Black Market Shop (`8¢` Rare / `13¢` Overclock) and 1 free Relic choice (pick 1 of 3) is awarded after clearing any **Ante Boss (Node C)**.

1. `TESLA_COIL` (RARE, `8¢`): Every 5th pulse trigger in an execution grants `+40 Score`.
2. `SUPERCONDUCTOR` (OVERCLOCK, `13¢`): Raises hard simulation step cap from `200` to `260` and adds `+0.2 Mult` per step past step 40.
3. `GLASS_CANNON` (OVERCLOCK, `13¢`): Multiply final execution output by `x1.75`, but start every Sector with `-1 Charge` (minimum 2).
4. `QUANTUM_MIRROR` (RARE, `8¢`): The first `OVERCLOCK` rarity chip triggered each execution triggers TWICE.
5. `CRYPTO_MINER` (RARE, `8¢`): Interest cap increases from `+5¢` to `+10¢`, and every `10¢` held grants `+1.0` starting `Mult`.
6. `REPAIR_NANITES` (RARE, `8¢`): All durability-limited chips (`OVERCLOCK_X2`, `OVERCLOCK_X3`, `ENTROPY_SIPHON`) gain `+1` max durability when placed.
7. `OVERLOAD_CORE` (OVERCLOCK, `13¢`): Core Source emits a second wave on the **final Charge** of each Sector (doubling Core emissions to 8 pulses!).
8. `PRISM_ENGINE` (RARE, `8¢`): Every `PRISM_SPLIT` or `CROSS_SPLIT` trigger also adds `+1.2 Mult`.
9. `VOID_BATTERY` (RARE, `8¢`): Empty tiles left on the 5x5 grid at execution time grant `+12 Score` each.
10. `GOLDEN_LOOP` (RARE, `8¢`): Hitting 25+ triggers in a single execution awards `+3¢` immediately (once per Charge).
11. `WARP_DRIVE` (RARE, `8¢`): Every `CORNER_BOUNCE`, `MIRROR_WALL`, or `PHASE_WARP` trigger adds `+0.8 Mult`.
12. `SINGULARITY_LENS` (OVERCLOCK, `13¢`): If an execution reaches `Mult >= 20`, multiply final output by an additional `x2.0`!

---

## 3. 8 Unique Boss Modifiers (`src/data/bosses.ts`)
Every **Node C (`ELITE`)** in Antes 1 through 8 selects a deterministic non-repeating **Boss Firewall** (using the run RNG; Ante 8 always features a climactic Boss). Display a **Boss Warning Banner** (EN/KO title + rule icon) on the HUD and play a procedural low warning siren on Sector entry:

1. `FIREWALL_LOCK` (Tile Lock): Locks 4 symmetric outer tiles (`GridCell.locked = true`) with red hazard stripes.
2. `BURNT_CIRCUIT` (Permanent Husk): Shattered chips become **locked** tiles for the rest of the Sector (cannot be overwritten).
3. `ENTROPY_TAX` (Credit Drain): Each chip placed costs `1¢` (free if at `0¢`, but deducts `-15%` base score on that execution).
4. `SIGNAL_DAMPENER` (Step Cap Squeeze): Hard pulse cap reduced to `90` steps for this Sector (unless overridden by `SUPERCONDUCTOR`, which adds `+60`).
5. `CORE_THROTTLE` (Directional Jam): Core Source only fires in 2 axes (`N/S` on odd charges, `E/W` on even charges — visually shown on the Core!).
6. `STATIC_INTERFERENCE` (Placement Limit): Only `2` chip placements allowed per Charge instead of `3`.
7. `OVERHEAT_LIMIT` (Mult Compression): Any `Mult` gained above `10x` is halved (`10 + (mult - 10) * 0.5`).
8. `OMEGA_FIREWALL` (Ante 8 Final Boss): Locks the 4 corner tiles AND starts with `1.35x` Quota Shield (first 20 triggers shatter the shield before normal scoring ramps up — clearly shown on HUD!).

---

## 4. Risk-Reward Corrupted Contracts (`src/data/contracts.ts`)
At the start of **Node A** and **Node B** (non-Boss sectors), offer an optional compact **CORRUPTED CONTRACT** strip/banner before the first placement of the Sector (player can click **[ACCEPT CONTRACT]** or ignore/dismiss):
- Deterministically rolls 1 Contract per Sector:
  1. `DARK_DEAL`: Lock 3 random outer tiles this Sector -> Reward: `+6¢` on clear.
  2. `SPEED_HACK`: `-1 Charge` this Sector -> Reward: `+8¢` & free Shop Reroll.
  3. `FRAGILE_GRID`: Max 2 placements per Charge -> Reward: `+1 Free MK Upgrade` token in next Shop.
  4. `HIGH_STAKES`: `+35%` Quota this Sector -> Reward: `+1 Random Relic` (if slots available, else `+12¢`).
  5. `BLIND_PROTOCOL`: Disable Live Score estimate number (rays still show) -> Reward: `+7¢` on clear.
  6. `OVERCLOCK_SURGE`: All chips trigger `+1` extra durability loss -> Reward: `x1.5` final execution output this Sector!

---

## 5. Viral, Retention & Launch Polish
### A. Title / Mode Selector & Daily Challenge
- Clean cyber-noir **Title Overlay** on first launch (and accessible via Menu):
  - **[NEW RUN]** (Standard seeded run, shows seed code)
  - **[CONTINUE RUN]** (shown when valid `localStorage` v3 run exists)
  - **[DAILY CHALLENGE]** (Deterministic seed hashed from local `YYYY-MM-DD`, displays Today's Date + Personal Best for today)
- Keep fast entry: 1 click jumps straight into play.

### B. One-Click PNG Share Card Generator (`src/render/shareCard.ts`)
On **Run Victory**, **Defeat**, or via a small `[SHARE BUILD]` button in the HUD:
- Render a crisp **1200 x 630** Cyber-Noir PNG card on an offscreen Canvas containing:
  - Title (`NEON ENTROPY: OVERCLOCK`) + Mode Badge (`DAILY 2026-12-27` or `SEED #...`)
  - Outcome (`SYSTEM BREACHED` / `ENTROPY OVERLOAD` / `LIVE BUILD`)
  - Big Neon Metrics: **ANTE REACHED**, **PEAK SINGLE EXECUTION** (exponential format e.g. `4.82M` / `1.24e9`), **TOTAL TRIGGERS**
  - Mini visual snapshot of the player's 5x5 Board + Relic Icons + Top MK-III Chips
  - Bottom call-to-action URL/tag (`PLAY FREE ON GITHUB PAGES`)
- Provide **[DOWNLOAD PNG]** and **[COPY SUMMARY TEXT]** (compact emoji/grid summary for X, Reddit `r/WebGames`, Discord) with instant toast confirmation!

### C. AAA Indie "Juice" Overhaul
- **Exponential Score Formatting:** Smoothly format `1.25K`, `4.82M`, `1.24B`, `3.50e12` everywhere (HUD, floating popups, Preview badge, Share Card).
- **Chromatic Aberration + Impact Flash:** Trigger brief RGB split / neon vignette pulse when an execution crosses `10,000`, `100,000`, `1,000,000`, or shatters a Boss Quota.
- **Visual Settings Toggle (HUD icon):** Toggle **CRT Scanlines / High Bloom** (`ON` / `LITE`) for battery/low-end mobile performance.
- **Boss & Relic Audio (`synthAudio.ts`):** Add Boss Warning siren, Relic unlock chord, Contract accept glitch tone, and Victory fanfare arpeggio.

---

## 6. Verification & Final Launch Checklist (`docs/STATUS.md`)
Before marking v1.0 Launch Ready in `docs/STATUS.md`, Antigravity MUST verify:
1. `npx tsc --noEmit` passes with 0 errors (`strict: true`).
2. `npm run build` succeeds cleanly with relative `./assets/` paths and checks bundle size.
3. Engine purity check: ZERO DOM, Canvas, or `localStorage` references inside `src/engine/*.ts`.
4. Expand `scripts/smokeTest.ts` (`npm run smoke`) to verify:
   - All 12 Relics apply deterministic effects cleanly (including `SUPERCONDUCTOR` cap 260, `OVERLOAD_CORE`, `SINGULARITY_LENS`).
   - All 8 Boss Modifiers enforce rules cleanly (including `FIREWALL_LOCK` blocked placement, `BURNT_CIRCUIT`, `CORE_THROTTLE`, `OMEGA_FIREWALL` shield).
   - All 6 Corrupted Contracts activate & pay out properly.
   - Daily Seed determinism (`getDailySeed('2026-12-27')` produces identical deck/boss/shop sequence).
   - `localStorage` v3 round-trip integrity (including v2->v3 graceful migration/fallback).
5. Update `docs/STATUS.md` as **v1.0 LAUNCH READY** with exact verification outputs.