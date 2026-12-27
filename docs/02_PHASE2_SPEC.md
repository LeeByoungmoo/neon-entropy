# 02_PHASE2_SPEC: Roguelike Dopamine Loop, 24 Chips, Black Market Shop & Live Path Preview

## Objective
Transform the Phase 1 vertical slice into a deeply addictive, replayable roguelike deckbuilder. Eliminate any "homework puzzle" feel by adding **Live Neon Ray Preview** on hover, a **Black Market Shop** with Credits/Interest/Rerolls/Upgrades/Purge, **24 distinct synergy chips** across 5 archetypes, **Chip Level Upgrades (MK-I to MK-III)**, and an **8-Ante (24-Sector) full run progression** with versioned `localStorage` auto-save.

---

## 1. Confirmed Rules & Architecture Updates
- **Keep `src/engine/` 100% Pure TypeScript:** Zero DOM, Canvas, or `localStorage` imports inside `src/engine/`.
- **Shattered Husk Rule (Confirmed from Phase 1 STATUS.md):** Shattered chips (`OVERCLOCK_X2`, `OVERCLOCK_X3`, `ENTROPY_SIPHON`) leave cracked husks that CAN be overwritten by placing a new chip on top. Add an optional `locked?: boolean` field on `GridCell` now to prepare cleanly for Phase 3 Boss Modifiers.
- **Persistence (`localStorage` v2):** Save full `RunState` cleanly after every Sector clear and Shop action so browser refresh resumes the exact run.

---

## 2. Full 24-Chip Roster (`src/data/chips.ts`)
Retain all 8 Phase 1 chips and add **16 new synergy chips** (all with crisp EN & KO names, icons, rarities, shop prices, and tooltips):

### Pricing by Rarity
- `COMMON`: 4 Credits
- `RARE`: 7 Credits
- `OVERCLOCK`: 11 Credits

### New 16 Chips (Deterministic Mechanics)
1. `TURBO_GEN` (COMMON, GENERATOR, `#00F0FF`): +35 Score. Forwards pulse straight.
2. `VOLT_SURGE` (RARE, GENERATOR, `#38BDF8`): +20 Score; permanently gains +10 Score for the rest of the current Sector each time it triggers.
3. `MULT_CORE` (RARE, MULTIPLIER, `#FF2A85`): +3.0 Mult. Forwards pulse straight.
4. `CHAIN_AMP` (RARE, MULTIPLIER, `#F472B6`): Adds +0.6 Mult for every 5 triggers already fired in this execution. Forwards pulse straight.
5. `CROSS_SPLIT` (RARE, SPLITTER, `#A855F7`): Splits incoming pulse into 3 directions (Straight, Left, Right).
6. `MIRROR_WALL` (COMMON, REDIRECTOR, `#22C55E`): Reflects incoming pulse 180 degrees back +15 Score.
7. `OVERCLOCK_X3` (OVERCLOCK, EXPONENT, `#FF3B30`): Multiplies total Mult by x3. Breaks after 1 trigger (`maxDurability: 1`).
8. `GOLD_MINER` (COMMON, ECONOMY, `#FFD000`): +10 Score and yields +1 Credit (capped at +3 Credits per chip per execution). Forwards pulse straight.
9. `GREED_AMP` (RARE, ECONOMY, `#FACC15`): Adds +0.4 Mult for every 5 Credits currently held. Forwards pulse straight.
10. `NOVA_HUB` (OVERCLOCK, AURA, `#FB7185`): Adds +0.9 Mult for every orthogonally adjacent active chip (including Core). Forwards pulse straight.
11. `PHASE_WARP` (RARE, REDIRECTOR, `#06B6D4`): +15 Score and warps pulse out from the opposite border of the 5x5 grid in the same direction (wrap-around raycast!).
12. `TURBO_CAPACITOR` (RARE, ACCUMULATOR, `#F59E0B`): Absorbs pulses; on 2nd trigger bursts for +120 Score, +4 Mult, and emits Left & Right.
13. `OVERDRIVE_LINK` (OVERCLOCK, REPEATER, `#60A5FA`): +20 Score, forwards pulse, and restores +1 durability to orthogonally adjacent non-shattered chips (once per execution).
14. `ENTROPY_SIPHON` (RARE, EXPONENT, `#EF4444`): +120 Score and +2.5 Mult, costs 1 durability (`maxDurability: 3`). Forwards pulse straight.
15. `LASER_FOCUS` (RARE, EXPONENT, `#EC4899`): If triggered at step 15 or later in the current execution, multiplies total Mult by x1.5; otherwise +25 Score. Forwards pulse straight.
16. `OMEGA_CORE` (OVERCLOCK, EXPONENT, `#FFD000`): +100 Score and x1.5 Mult. Emits a 4-way burst on its 1st trigger per execution, then forwards straight on subsequent hits.

---

## 3. Chip Level Upgrades (`MK-I -> MK-II -> MK-III`)
Every chip instance in the player's Deck carries `level: 1 | 2 | 3`:
- **MK-I (Lv.1):** Base stats.
- **MK-II (Lv.2 — Cyan/Silver border + `II` badge):** `1.6x` additive Score/Mult effects; Exponent chips gain `+0.5` factor (e.g. `x2 -> x2.5`, `x1.5 -> x2.0`); Durability chips gain `+1` max durability.
- **MK-III (Lv.3 — Quantum Gold border + `III` badge):** `2.5x` additive Score/Mult effects; Exponent chips gain `+1.0` factor (e.g. `x2 -> x3.0`); Durability chips gain `+2` max durability.
- Track `level` in `DeckCard`, `HandCard`, and `PlacedChip` so upgrades persist across the entire run.

---

## 4. 8-Ante Progression & Credit Economy (`src/engine/gameState.ts`)
Replace the Phase 1 3-sector demo loop with a structured **8-Ante (24-Sector) Roguelike Run** (plus Endless Mode after Ante 8 Victory):
- Each **Ante (1 to 8)** consists of 3 Nodes:
  1. `NODE A (Standard)` — Base Quota, Base Reward `4¢`
  2. `NODE B (Heavy)` — `1.5x` Quota, Base Reward `5¢`
  3. `NODE C (ELITE)` — `2.2x` Quota, Base Reward `7¢` (visually styled with crimson/gold Elite header; Phase 3 will attach Boss Modifiers here)
- **Quota Curve (Ante 1 -> Ante 8 Standard Base):**
  - Ante 1: `150` / `240` / `380`
  - Ante 2: `600` / `950` / `1,500`
  - Ante 3: `2,400` / `3,800` / `6,000`
  - Ante 4: `9,500` / `15,000` / `24,000`
  - Ante 5: `40,000` / `65,000` / `105,000`
  - Ante 6: `180,000` / `300,000` / `500,000`
  - Ante 7: `900,000` / `1.5M` / `2.6M`
  - Ante 8: `4.5M` / `8M` / `15M` (Clearing Ante 8 Node C triggers **RUN VICTORY** with option to enter **ENDLESS OVERCLOCK**!)
- **Sector Clear Payout Breakdown (displayed cleanly in Victory Modal before entering Shop):**
  - Sector Base Reward (`4¢ / 5¢ / 7¢`)
  - Unused Charges Bonus: `+2¢` per remaining Charge
  - Interest Bonus: `+1¢` per `5¢` currently held (capped at `+5¢`)
  - In-Combat Credits earned via `GOLD_MINER`

---

## 5. Black Market Shop & Deck Management (`src/engine/shopEngine.ts` + `src/ui/shopModal.ts`)
Between every cleared Sector, open the **BLACK MARKET TERMINAL** modal:
1. **Chip Stock (4 Slots):** Weighted by Ante (higher Antes increase `RARE` & `OVERCLOCK` odds). Clicking buys chip into Deck with crisp synth sound + particle burst.
2. **Reroll Terminal:** Starts at `3¢` per shop visit, increases by `+2¢` per reroll (`3¢ -> 5¢ -> 7¢...`), resets on next Shop.
3. **Upgrade Bay (`6¢` for MK-I->II, `10¢` for MK-II->III):** Opens Deck picker to upgrade any owned chip.
4. **Purge Protocol (`4¢`, +`2¢` per purge in run):** Permanently removes 1 unwanted chip from Deck (essential deck-thinning strategy!).
5. **Deck Viewer Button (HUD + Shop):** Lets player inspect all chips in their Deck (grouped/sorted with MK badges) at any time.
6. **[NEXT SECTOR ->]** button closes Shop and starts the next Sector.

---

## 6. Critical UX Upgrade: Live Neon Trajectory Preview (`canvasRenderer.ts`)
To make the game instantly intuitive and wildly satisfying without reading a manual:
- When the player **hovers (desktop)** or **taps to preview (mobile)** a valid empty tile while holding/selecting a chip from Hand:
  - Run a lightweight deterministic simulation (`simulateExecution` with the hypothetical chip placed) in memory (fast: <1ms!).
  - Render translucent, animated dashed neon trajectory beams on the Canvas for the first 40 pulse steps so the player IMMEDIATELY sees how their placement connects, bounces, splits, or loops!
  - Display a subtle floating preview badge near the top of the grid: e.g. `EST. PATH: 14 HITS | ~1,420 PTS` (live dopamine feedback before clicking!).

---

## 7. Verification & Handoff Checklist (`docs/STATUS.md`)
Before finishing Phase 2, Antigravity MUST verify and log in `docs/STATUS.md`:
1. `npx tsc --noEmit` passes with 0 errors.
2. `npm run build` succeeds with clean relative `./assets/` paths.
3. Engine purity check: ZERO DOM/Canvas/`localStorage` references inside `src/engine/*.ts`.
4. Expand `scripts/smokeTest.ts` (`npm run smoke`) to test:
   - All 24 chips trigger without runtime errors.
   - `PHASE_WARP` wrap-around + `MIRROR_WALL` infinite loop safety (strictly terminates at 200-step cap).
   - `MK-I / MK-II / MK-III` scaling math verification.
   - Shop purchase, reroll cost escalation, upgrade, purge, and interest calculation.
   - Full `localStorage` v2 serialize/deserialize round-trip integrity.
5. Update `docs/STATUS.md` with Phase 2 completion report and Phase 3 readiness status.