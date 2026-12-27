# 00_MASTER_BIBLE: NEON ENTROPY: OVERCLOCK

## 1. Project Vision & Commercial Goal
- **Title:** NEON ENTROPY: OVERCLOCK
- **Genre:** Cyber-Noir Circuit Synergy Deckbuilder Roguelike (Balatro x Kinetic Grid Puzzle)
- **Target Platforms:** GitHub Pages (Desktop & Mobile Responsive Web) -> Poki/CrazyGames -> Steam (Tauri Wrap)
- **Core Hook:** Place modular energy chips on a 5x5 Quantum Grid, hit [EXECUTE], and watch cascading electric pulses trigger exponential multiplier chains with tactile visual & audio juice.
- **Languages:** Built-in i18n from Day 1 (en default for global reach, ko instant toggle).

## 2. Monetization & Launch Pipeline
- **Phase A (Validation & Viral):** GitHub Pages + itch.io free demo/full build with Daily Challenge and one-click PNG Run Summary Share Card for Reddit (r/WebGames), X, and Shorts virality, plus Steam Wishlist funnel.
- **Phase B (Immediate Web Revenue):** Poki / CrazyGames portal submission using the same static web build with a lightweight rewarded-ad SDK wrapper.
- **Phase C (Scale-Up):** Steam ($4.99-$7.99) & Mobile release via Tauri/Capacitor wrapping with extended bosses, endless mode, and achievements.

## 3. Tech Stack & Strict Architecture Rules
- **Build Tool:** Vite + TypeScript (Strict Mode enabled)
- **Rendering:** Custom High-DPI HTML5 Canvas 2D Engine (60fps fixed/interpolated loop) + crisp HUD overlay (HTML/CSS). NO heavy 3D libraries.
- **Audio:** 100% Procedural Web Audio API Synthesizer (zero external MP3/WAV dependencies; dynamic pitch scaling during combo chains).
- **Persistence:** localStorage with versioned JSON schema + Deterministic Seeded PRNG (mulberry32) for Daily Challenges.
- **Deployment:** Static build (dist/) configured with relative base path (base: './') for seamless GitHub Pages & web portal deployment.

### Antigravity Engineering Mandates (NON-NEGOTIABLE)
1. **Strict Separation of Concerns:**
   - src/engine/ : Pure TypeScript simulation logic (Grid, Pulse Pathfinding, Synergy Math, RNG, Run State). Zero DOM/Canvas imports allowed here so logic is 100% deterministic and testable.
   - src/render/ : Canvas 2D rendering, particle system, screen shake, hitstop, floating numbers, neon glow compositing.
   - src/audio/ : Procedural Web Audio API synth (UI clicks, ascending combo chimes, bass drops on huge multipliers, boss warning sirens).
   - src/data/ : Registries for Chips, Relics, Bosses, and i18n strings (en.ts, ko.ts).
   - src/ui/ : Minimal reactive HUD, Shop modal, Deck viewer, Share Card exporter.
2. **Visual & Tactile "Juice" Standard:**
   - Every chip placement must have snap animation + micro-shake + synth click.
   - Every pulse trigger must escalate audio pitch semitone-by-semitone, spawn glowing spark particles, and scale floating score numbers dynamically by magnitude.
   - Palette: Deep Obsidian (#07090F), Neon Cyan (#00F0FF), Overclock Magenta (#FF2A85), Quantum Gold (#FFD000), Entropy Crimson (#FF3B30).
3. **Self-Verification Before Completion:**
   - Must pass "npx tsc --noEmit" and "npm run build" with ZERO errors before marking a phase complete.
4. **Handoff Protocol (docs/STATUS.md):**
   - After completing any phase spec, ALWAYS create or update docs/STATUS.md containing:
     - Completed Phase & Date
     - File Tree Summary
     - Verification Results (tsc, build, runtime smoke test)
     - Known Edge Cases / Tech Debt
     - Exact Readiness Status for Next Phase

## 4. Master 6-Phase Roadmap
- **Phase 1 (Current):** Project Bootstrap, Deterministic 5x5 Grid Engine, Sequential Pulse Execution, Procedural Audio v1, Playable Core Loop + GitHub Pages Workflow.
- **Phase 2:** Full Roguelike Run Structure (Ante/Quotas, 25+ Synergy Chips, Black Market Shop, Economy & Reroll, Chip Fusion/Upgrades).
- **Phase 3:** Relics (Passive Game-Breakers), 10 Unique Boss Modifiers (Tile Locks, Tax, Overload Limits), Risk-Reward Corrupted Contracts.
- **Phase 4:** AAA Indie "Juice" Overhaul (Hitstop, Chromatic Aberration, Exponential Number Formatting 1.24e9, CRT/Bloom Toggle, Mobile Touch Drag-and-Drop Optimization).
- **Phase 5:** Viral & Retention Systems (Daily Seeded Run, Run Summary PNG Share Card Generator, Meta-Progression Unlocks, Encyclopedia/Collection, EN/KO Full Polish).
- **Phase 6:** Monetization & Launch Prep (Poki/CrazyGames SDK Abstraction Layer, Analytics Hooks, Performance Profiling, itch.io & Steam Wishlist Funnel UI).