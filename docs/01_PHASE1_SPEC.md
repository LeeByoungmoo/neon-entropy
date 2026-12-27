# 01_PHASE1_SPEC: Playable Vertical Slice & Core Kinetic Engine

## Objective
Build a rock-solid, visually striking, immediately playable vertical slice of **NEON ENTROPY: OVERCLOCK**. A player opening the app must be able to place chips on the 5x5 grid, press **[EXECUTE]**, watch/hear a satisfying cascading chain reaction with exponential score math, clear a Quota, and see the game deploy cleanly to GitHub Pages.

## 1. Project Initialization & Directory Structure
Initialize a Vite + TypeScript project with the following exact layout:
- .github/workflows/deploy.yml (Auto-deploy dist/ to GitHub Pages on push to main)
- docs/00_MASTER_BIBLE.md
- docs/01_PHASE1_SPEC.md
- docs/STATUS.md (Generated/updated upon completion)
- index.html
- vite.config.ts (base: './')
- tsconfig.json (strict: true)
- src/main.ts
- src/styles/main.css
- src/data/i18n.ts (EN / KO dictionary + toggle state)
- src/data/chips.ts (Starter 8 distinct synergy chips)
- src/engine/rng.ts (Seeded Mulberry32 PRNG)
- src/engine/types.ts (Core interfaces: Chip, GridCell, PulseStep, RunState)
- src/engine/gridEngine.ts (Placement rules, adjacency, deterministic execution planner)
- src/engine/gameState.ts (Round, Quota, Energy, Hand/Deck cycle)
- src/audio/synthAudio.ts (Web Audio API procedural SFX engine)
- src/render/canvasRenderer.ts (High-DPI 5x5 neon grid, animated pulse beams, glow)
- src/render/particles.ts (Spark particles, shockwaves, floating score numbers)
- src/ui/hudController.ts (Score/Quota bar, Hand tray, Execute button, Language toggle)

## 2. Core Gameplay Mechanics (Phase 1 Scope)
- **Board:** 5x5 interactive grid. Cell (2, 2) starts with an immutable **CORE SOURCE** node that emits 4-directional pulses (N, S, E, W) when [EXECUTE] is clicked.
- **Turn Structure:**
  1. Player starts each Sector (Round) with a target **Quota** (Sector 1 = 150, Sector 2 = 450, Sector 3 = 1,200), **3 Executions (Charges)**, and draws **5 Chips** into their Hand.
  2. Player drags-and-drops OR clicks-to-select & clicks-grid to place Chips onto empty tiles (up to 3 placements per charge). Placed chips persist on the board for the entire Sector.
  3. Player clicks **[EXECUTE]**.
  4. **Deterministic Step-by-Step Pulse Simulation (gridEngine.ts):**
     - Engine pre-calculates an ordered list of PulseEvent steps (BFS/queue wave propagation with a hard safety cap of 200 steps per execution to allow awesome loop combos without freezing the browser).
     - Each chip processes incoming pulses and outputs modified pulses/scores.
     - Base Score (Score) and Multiplier (Mult) are tracked live during execution. Final Execution Output = Score * Mult.
- **Starter 8 Chips (src/data/chips.ts) - Must demonstrate real synergy:**
  1. SPARK_GEN (Generator): Emits +15 Score, forwards pulse straight.
  2. AMP_NODE (Multiplier): Adds +1.5 Mult, forwards pulse straight.
  3. PRISM_SPLIT (Splitter): Splits incoming pulse into 2 perpendicular directions (Left & Right relative to incoming vector).
  4. OVERCLOCK_X2 (Exponent): Multiplies current Mult by x2, costs 1 durability (breaks after 2 triggers in a round).
  5. ECHO_LOOP (Repeater): Retriggers the previous adjacent tile once (capped per execution to prevent soft-lock).
  6. SYNERGY_HUB (Aura): Grants +25 Score for every orthogonally adjacent chip on the board.
  7. CORNER_BOUNCE (Redirector): Rotates pulse 90 degrees clockwise (player can rotate chip orientation with R key or tap icon before placing).
  8. QUANTUM_CAPACITOR (Accumulator): Stores incoming pulses; on its 3rd trigger in the same execution, explodes for +300 Score and x3 Mult.

## 3. Visual & Audio Polish Requirements (Minimum Bar for Phase 1)
- **Canvas Visuals:**
  - Deep obsidian dark background with subtle animated cyber-grid lines.
  - High-DPI (window.devicePixelRatio) crisp rendering; fully responsive on both 1920x1080 desktop and 390x844 mobile portrait screens.
  - Animated glowing energy packets traveling cell-to-cell along neon traces during execution.
  - Dynamic speed-up: As combo chain exceeds 10, 20, 40 steps, step interval accelerates smoothly (180ms -> 100ms -> 55ms) for exhilarating momentum.
  - Floating score popups (+25, x2!, OVERCLOCK!) with ease-out velocity and neon glow.
  - Screen shake scaling with multiplier spikes.
- **Procedural Audio (synthAudio.ts):**
  - Unlocks cleanly on first user interaction.
  - Mute toggle button in top bar.
  - Ascending pentatonic/cyber synth chime (C4 -> D4 -> E4 -> G4 -> A4 -> C5...) tied to combo step count.
  - Deep sub-bass impact thump when Mult multiplies (x2, x3) or when Quota is shattered.

## 4. UI / UX & Bilingual Support
- Clean top HUD: SECTOR, QUOTA PROGRESS BAR (live animated fill), CURRENT SCORE x MULT, CHARGES LEFT, EN/KO Toggle, Audio Toggle, Reset Run.
- Hover/tap tooltip on any chip in Hand or on Board showing crisp icon, rarity border color, and clear EN/KO effect description.
- Clear Victory ("SECTOR BREACHED -> NEXT SECTOR") and Defeat ("ENTROPY OVERLOAD -> RETRY") overlays.

## 5. Acceptance Criteria & Verification Checklist
Before finishing Phase 1, Antigravity MUST verify and report in docs/STATUS.md:
1. npm install completes cleanly.
2. npx tsc --noEmit passes with 0 errors.
3. npm run build produces a valid dist/ bundle with relative asset paths.
4. .github/workflows/deploy.yml is configured for GitHub Pages deployment via actions/upload-pages-artifact & actions/deploy-pages.
5. No infinite loops possible even when placing 4 CORNER_BOUNCE + ECHO_LOOP chips in a ring (verified via step cap / unit test script).
6. Update docs/STATUS.md with full handoff report so Phase 2 specification can be drafted immediately.