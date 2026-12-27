# 01_PHASE1_STARTER_CODE: Reference Architecture & Core Implementation

Antigravity MUST use the following strict types, deterministic ray-pulse simulation engine, procedural Web Audio synth, and GitHub Pages workflow as the foundation for Phase 1. Build `gameState.ts`, `canvasRenderer.ts`, `particles.ts`, `hudController.ts`, `i18n.ts`, `main.ts`, and `main.css` directly on top of these interfaces.

---

## 1. Vite Config (`vite.config.ts`)
~~~ts
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
~~~

## 2. GitHub Pages Auto-Deploy (`.github/workflows/deploy.yml`)
~~~yaml
name: Deploy NEON ENTROPY to GitHub Pages

on:
  push:
    branches: ['main']
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: 'pages'
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npm ci
      - run: npx tsc --noEmit
      - run: npm run build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: ./dist

  deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    needs: build
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
~~~

## 3. Seeded PRNG (`src/engine/rng.ts`)
~~~ts
export interface SeededRng {
  next(): number;
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
  shuffle<T>(items: readonly T[]): T[];
}

export function createRng(seed: number): SeededRng {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    int(min: number, max: number): number {
      return Math.floor(next() * (max - min + 1)) + min;
    },
    pick<T>(items: readonly T[]): T {
      return items[Math.floor(next() * items.length)];
    },
    shuffle<T>(items: readonly T[]): T[] {
      const copy = [...items];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}
~~~

## 4. Core Types (`src/engine/types.ts`)
~~~ts
export type Direction = 'N' | 'E' | 'S' | 'W';
export type Lang = 'en' | 'ko';
export type ChipRarity = 'COMMON' | 'RARE' | 'OVERCLOCK';
export type ChipCategory =
  | 'GENERATOR'
  | 'MULTIPLIER'
  | 'SPLITTER'
  | 'EXPONENT'
  | 'REPEATER'
  | 'AURA'
  | 'REDIRECTOR'
  | 'ACCUMULATOR';

export type ChipId =
  | 'SPARK_GEN'
  | 'AMP_NODE'
  | 'PRISM_SPLIT'
  | 'OVERCLOCK_X2'
  | 'ECHO_LOOP'
  | 'SYNERGY_HUB'
  | 'CORNER_BOUNCE'
  | 'QUANTUM_CAPACITOR';

export interface ChipDef {
  id: ChipId;
  category: ChipCategory;
  rarity: ChipRarity;
  color: string;
  symbol: string;
  rotatable?: boolean;
  maxDurability?: number;
  name: Record<Lang, string>;
  desc: Record<Lang, string>;
}

export interface PlacedChip {
  instanceId: string;
  chipId: ChipId;
  x: number;
  y: number;
  rotation: number; // 0 = CW, 1 = CCW for redirectors
  durability: number | null;
  shattered: boolean;
}

export interface PulseStepEvent {
  stepIndex: number;
  kind: 'TRIGGER' | 'MISS' | 'SHATTER' | 'CAPACITOR_BURST';
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  dir: Direction;
  chipId?: ChipId;
  deltaScore: number;
  deltaMultAdd: number;
  deltaMultFactor: number;
  runningScore: number;
  runningMult: number;
  label?: string;
  color: string;
}

export interface SimulationResult {
  steps: PulseStepEvent[];
  finalBaseScore: number;
  finalMult: number;
  totalOutput: number;
  hitStepCap: boolean;
  shatteredInstanceIds: string[];
}
~~~

## 5. Starter 8 Chips Registry (`src/data/chips.ts`)
~~~ts
import { ChipDef, ChipId } from '../engine/types';

export const CHIP_DEFS: Record<ChipId, ChipDef> = {
  SPARK_GEN: {
    id: 'SPARK_GEN',
    category: 'GENERATOR',
    rarity: 'COMMON',
    color: '#00F0FF',
    symbol: '⚡',
    name: { en: 'Spark Generator', ko: '스파크 발전기' },
    desc: {
      en: '+15 Score. Forwards pulse straight.',
      ko: '점수 +15. 펄스를 직진 통과시킵니다.',
    },
  },
  AMP_NODE: {
    id: 'AMP_NODE',
    category: 'MULTIPLIER',
    rarity: 'COMMON',
    color: '#FF2A85',
    symbol: '▲',
    name: { en: 'Amp Node', ko: '증폭 노드' },
    desc: {
      en: '+1.5 Mult. Forwards pulse straight.',
      ko: '배수 +1.5. 펄스를 직진 통과시킵니다.',
    },
  },
  PRISM_SPLIT: {
    id: 'PRISM_SPLIT',
    category: 'SPLITTER',
    rarity: 'RARE',
    color: '#A855F7',
    symbol: '⑂',
    name: { en: 'Prism Splitter', ko: '프리즘 분배기' },
    desc: {
      en: 'Splits pulse 90 deg Left & Right.',
      ko: '들어온 펄스를 좌·우 90도 두 갈래로 분열시킵니다.',
    },
  },
  OVERCLOCK_X2: {
    id: 'OVERCLOCK_X2',
    category: 'EXPONENT',
    rarity: 'OVERCLOCK',
    color: '#FF3B30',
    symbol: '×2',
    maxDurability: 2,
    name: { en: 'Overclock x2', ko: '오버클럭 ×2' },
    desc: {
      en: 'Multiplies total Mult by x2. Breaks after 2 triggers.',
      ko: '현재 총 배수를 ×2 증폭합니다. 2회 발동 시 파손됩니다.',
    },
  },
  ECHO_LOOP: {
    id: 'ECHO_LOOP',
    category: 'REPEATER',
    rarity: 'RARE',
    color: '#38BDF8',
    symbol: '↺',
    name: { en: 'Echo Repeater', ko: '에코 리피터' },
    desc: {
      en: 'Forwards pulse & echoes back to source once per execution.',
      ko: '펄스를 직진시키며 실행당 1회 이전 칩으로 반사 에코를 보냅니다.',
    },
  },
  SYNERGY_HUB: {
    id: 'SYNERGY_HUB',
    category: 'AURA',
    rarity: 'RARE',
    color: '#FFD000',
    symbol: '✦',
    name: { en: 'Synergy Hub', ko: '시너지 허브' },
    desc: {
      en: '+25 Score per orthogonally adjacent chip. Forwards pulse.',
      ko: '상하좌우 인접한 칩 1개당 점수 +25. 펄스를 직진시킵니다.',
    },
  },
  CORNER_BOUNCE: {
    id: 'CORNER_BOUNCE',
    category: 'REDIRECTOR',
    rarity: 'COMMON',
    color: '#22C55E',
    symbol: '↱',
    rotatable: true,
    name: { en: 'Corner Bounce', ko: '코너 반사경' },
    desc: {
      en: 'Turns pulse 90 deg CW (press R to flip CCW). +5 Score.',
      ko: '펄스를 시계 방향 90도 꺾습니다 (R키로 반시계 전환). 점수 +5.',
    },
  },
  QUANTUM_CAPACITOR: {
    id: 'QUANTUM_CAPACITOR',
    category: 'ACCUMULATOR',
    rarity: 'OVERCLOCK',
    color: '#FFD000',
    symbol: '◎',
    name: { en: 'Quantum Capacitor', ko: '양자 축전기' },
    desc: {
      en: 'Absorbs pulses. On 3rd hit: +300 Score, x3 Mult & 4-way burst!',
      ko: '펄스를 저장합니다. 3회 충전 시 폭발: 점수 +300, 배수 ×3, 4방향 방출!',
    },
  },
};

export const ALL_CHIP_IDS = Object.keys(CHIP_DEFS) as ChipId[];
~~~

## 6. Deterministic Ray-Pulse Engine (`src/engine/gridEngine.ts`)
~~~ts
import { CHIP_DEFS } from '../data/chips';
import { Direction, PlacedChip, PulseStepEvent, SimulationResult } from './types';

export const GRID_SIZE = 5;
export const CORE_POS = { x: 2, y: 2 } as const;
export const MAX_TRIGGER_STEPS = 200;

const DIRS: Record<Direction, { dx: number; dy: number }> = {
  N: { dx: 0, dy: -1 },
  E: { dx: 1, dy: 0 },
  S: { dx: 0, dy: 1 },
  W: { dx: -1, dy: 0 },
};

const ORDER: Direction[] = ['N', 'E', 'S', 'W'];

export function turnCW(dir: Direction): Direction {
  return ORDER[(ORDER.indexOf(dir) + 1) % 4];
}

export function turnCCW(dir: Direction): Direction {
  return ORDER[(ORDER.indexOf(dir) + 3) % 4];
}

export function oppositeDir(dir: Direction): Direction {
  return ORDER[(ORDER.indexOf(dir) + 2) % 4];
}

export function isCore(x: number, y: number): boolean {
  return x === CORE_POS.x && y === CORE_POS.y;
}

export function inBounds(x: number, y: number): boolean {
  return x >= 0 && x < GRID_SIZE && y >= 0 && y < GRID_SIZE;
}

interface PendingPulse {
  fromX: number;
  fromY: number;
  dir: Direction;
}

export function simulateExecution(boardChips: readonly PlacedChip[]): SimulationResult {
  // Clone mutable durability state for pure deterministic simulation
  const chipMap = new Map<string, PlacedChip>();
  for (const c of boardChips) {
    if (!c.shattered) {
      chipMap.set(`${c.x},${c.y}`, { ...c });
    }
  }

  const queue: PendingPulse[] = ORDER.map((dir) => ({
    fromX: CORE_POS.x,
    fromY: CORE_POS.y,
    dir,
  }));

  const steps: PulseStepEvent[] = [];
  const echoUsed = new Set<string>();
  const capacitorCharges = new Map<string, number>();
  const shatteredIds = new Set<string>();

  let baseScore = 0;
  let mult = 1;
  let triggerCount = 0;
  let hitStepCap = false;

  const castRay = (
    sx: number,
    sy: number,
    dir: Direction
  ): { hitChip: PlacedChip | null; endX: number; endY: number } => {
    const { dx, dy } = DIRS[dir];
    let cx = sx + dx;
    let cy = sy + dy;
    let lastX = sx;
    let lastY = sy;

    while (inBounds(cx, cy)) {
      lastX = cx;
      lastY = cy;
      const found = chipMap.get(`${cx},${cy}`);
      if (found && !found.shattered) {
        return { hitChip: found, endX: cx, endY: cy };
      }
      cx += dx;
      cy += dy;
    }
    return { hitChip: null, endX: lastX, endY: lastY };
  };

  const countAdjacentChips = (x: number, y: number): number => {
    let count = 0;
    for (const d of ORDER) {
      const nx = x + DIRS[d].dx;
      const ny = y + DIRS[d].dy;
      if (isCore(nx, ny)) {
        count += 1;
        continue;
      }
      const neighbor = chipMap.get(`${nx},${ny}`);
      if (neighbor && !neighbor.shattered) count += 1;
    }
    return count;
  };

  while (queue.length > 0) {
    if (triggerCount >= MAX_TRIGGER_STEPS) {
      hitStepCap = true;
      break;
    }

    const pulse = queue.shift()!;
    const ray = castRay(pulse.fromX, pulse.fromY, pulse.dir);

    if (!ray.hitChip) {
      // Visual-only leak event so player sees unused pulse path
      if (ray.endX !== pulse.fromX || ray.endY !== pulse.fromY) {
        steps.push({
          stepIndex: steps.length,
          kind: 'MISS',
          fromX: pulse.fromX,
          fromY: pulse.fromY,
          toX: ray.endX,
          toY: ray.endY,
          dir: pulse.dir,
          deltaScore: 0,
          deltaMultAdd: 0,
          deltaMultFactor: 1,
          runningScore: baseScore,
          runningMult: mult,
          color: '#334155',
        });
      }
      continue;
    }

    const chip = ray.hitChip;
    const def = CHIP_DEFS[chip.chipId];
    triggerCount += 1;

    let deltaScore = 0;
    let deltaMultAdd = 0;
    let deltaMultFactor = 1;
    let label = '';
    let kind: PulseStepEvent['kind'] = 'TRIGGER';
    const nextDirs: Direction[] = [];

    switch (chip.chipId) {
      case 'SPARK_GEN':
        deltaScore = 15;
        label = '+15';
        nextDirs.push(pulse.dir);
        break;

      case 'AMP_NODE':
        deltaMultAdd = 1.5;
        label = '+1.5x';
        nextDirs.push(pulse.dir);
        break;

      case 'PRISM_SPLIT':
        label = 'SPLIT';
        nextDirs.push(turnCCW(pulse.dir), turnCW(pulse.dir));
        break;

      case 'OVERCLOCK_X2':
        deltaMultFactor = 2;
        label = 'x2 OVERCLOCK!';
        nextDirs.push(pulse.dir);
        if (chip.durability !== null) {
          chip.durability -= 1;
          if (chip.durability <= 0) {
            chip.shattered = true;
            shatteredIds.add(chip.instanceId);
            kind = 'SHATTER';
            label = 'x2 SHATTER!';
          }
        }
        break;

      case 'ECHO_LOOP':
        deltaScore = 10;
        label = '+10 ECHO';
        nextDirs.push(pulse.dir);
        if (!echoUsed.has(chip.instanceId)) {
          echoUsed.add(chip.instanceId);
          nextDirs.push(oppositeDir(pulse.dir));
        }
        break;

      case 'SYNERGY_HUB': {
        const adj = countAdjacentChips(chip.x, chip.y);
        deltaScore = adj * 25;
        label = `+${deltaScore}`;
        nextDirs.push(pulse.dir);
        break;
      }

      case 'CORNER_BOUNCE': {
        deltaScore = 5;
        const bounced = chip.rotation % 2 === 0 ? turnCW(pulse.dir) : turnCCW(pulse.dir);
        label = '+5';
        nextDirs.push(bounced);
        break;
      }

      case 'QUANTUM_CAPACITOR': {
        const charges = (capacitorCharges.get(chip.instanceId) ?? 0) + 1;
        if (charges >= 3) {
          capacitorCharges.set(chip.instanceId, 0);
          deltaScore = 300;
          deltaMultFactor = 3;
          kind = 'CAPACITOR_BURST';
          label = '+300 x3 BURST!';
          nextDirs.push('N', 'E', 'S', 'W');
        } else {
          capacitorCharges.set(chip.instanceId, charges);
          label = `CHARGE ${charges}/3`;
        }
        break;
      }
    }

    baseScore += deltaScore;
    mult = Number(((mult + deltaMultAdd) * deltaMultFactor).toFixed(2));

    steps.push({
      stepIndex: steps.length,
      kind,
      fromX: pulse.fromX,
      fromY: pulse.fromY,
      toX: chip.x,
      toY: chip.y,
      dir: pulse.dir,
      chipId: chip.chipId,
      deltaScore,
      deltaMultAdd,
      deltaMultFactor,
      runningScore: baseScore,
      runningMult: mult,
      label,
      color: def.color,
    });

    for (const nd of nextDirs) {
      queue.push({ fromX: chip.x, fromY: chip.y, dir: nd });
    }
  }

  return {
    steps,
    finalBaseScore: baseScore,
    finalMult: mult,
    totalOutput: Math.round(baseScore * mult),
    hitStepCap,
    shatteredInstanceIds: Array.from(shatteredIds),
  };
}
~~~

## 7. Procedural Web Audio Synth (`src/audio/synthAudio.ts`)
~~~ts
const PENTATONIC_HZ = [
  261.63, 293.66, 329.63, 392.0, 440.0,
  523.25, 587.33, 659.25, 783.99, 880.0,
  1046.5, 1174.66, 1318.51, 1567.98, 1760.0,
];

export class SynthAudio {
  private ctx: AudioContext | null = null;
  public muted = false;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public playPlace(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.06);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playComboStep(comboIndex: number, isHeavy: boolean): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const freq = PENTATONIC_HZ[Math.min(comboIndex, PENTATONIC_HZ.length - 1)];

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isHeavy ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(isHeavy ? 0.16 : 0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.24 : 0.14));
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);

    if (isHeavy) {
      this.playSubBass(90, 0.28);
    }
  }

  public playSubBass(startHz = 110, duration = 0.35): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + duration);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }
}
~~~

## 8. Renderer Juice Formula Reference (`src/render/canvasRenderer.ts`)
- **Dynamic Step Playback Interval:**
  - `step < 10`: `180ms`
  - `10 <= step < 25`: `105ms`
  - `step >= 25`: `55ms`
- **Neon Glow Rule:** Set `ctx.shadowBlur = 18; ctx.shadowColor = color;` when rendering active pulses and triggered nodes; reset `ctx.shadowBlur = 0` afterward for crisp 60fps performance.
- **Screen Shake:** Maintain `shakeIntensity` decaying at `shakeIntensity *= Math.pow(0.001, dt)`. Add `+4` on normal triggers, `+14` on `x2/x3` events or `CAPACITOR_BURST`.