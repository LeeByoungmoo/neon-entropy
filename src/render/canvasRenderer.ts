import { SynthAudio } from '../audio/synthAudio';
import {
  CHIP_DEFS,
  getEffectiveMaxDurability,
  levelRoman,
  scaleAddFloat,
  scaleAddInt,
  scaleExponent,
} from '../data/chips';
import {
  canPlaceChip,
  CORE_POS,
  getCoreEmissionDirs,
  GRID_SIZE,
  isCore,
} from '../engine/gridEngine';
import {
  Direction,
  HandCard,
  PlacedChip,
  PulseStepEvent,
  RunState,
  SimulationResult,
} from '../engine/types';
import { ParticleSystem } from './particles';

const MAX_PREVIEW_STEPS = 40;
const CHROMATIC_THRESHOLDS = [10_000, 100_000, 1_000_000] as const;

interface ActiveBeam {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  elapsed: number;
  duration: number;
  isMiss: boolean;
  warped: boolean;
}

interface NodePulseAnim {
  scale: number;
  glow: number;
  color: string;
}

interface PlaybackState {
  sim: SimulationResult;
  nextStepIdx: number;
  stepTimer: number;
  comboCount: number;
  finishingTimer: number | null;
  crossedThresholds: Set<number>;
  liveDurabilities: Map<string, number>;
  liveShattered: Set<string>;
  liveCapacitorCharges: Map<string, number>;
  onStep: (event: PulseStepEvent, comboCount: number) => void;
  onComplete: () => void;
}

export interface GridHoverState {
  x: number;
  y: number;
}

export class CanvasRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private particles = new ParticleSystem();
  private audio: SynthAudio;

  private cssWidth = 420;
  private cssHeight = 420;
  private dpr = 1;
  private boardX = 0;
  private boardY = 0;
  private boardSize = 400;
  private cellSize = 80;

  private rafId: number | null = null;
  private paused = false;
  private lastTime = 0;
  private elapsedTime = 0;
  private shakeIntensity = 0;
  private chromaticFlash = 0;
  private hitstopTimer = 0;
  private corePulseGlow = 0;
  private highBloom = true;

  private hoverCell: GridHoverState | null = null;
  private dragCard: HandCard | null = null;
  private trajectoryPreview: SimulationResult | null = null;
  private activeBeams: ActiveBeam[] = [];
  private nodeAnims = new Map<string, NodePulseAnim>();
  private playback: PlaybackState | null = null;
  private getState: () => RunState;

  constructor(
    canvas: HTMLCanvasElement,
    audio: SynthAudio,
    getState: () => RunState
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Failed to acquire 2D canvas context');
    }
    this.ctx = context;
    this.audio = audio;
    this.getState = getState;
    this.resize();
  }

  public setHighBloom(enabled: boolean): void {
    this.highBloom = enabled;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.stop();
    } else {
      this.start();
    }
  }

  public start(): void {
    if (this.rafId !== null || this.paused) return;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      if (this.paused) {
        this.rafId = null;
        return;
      }
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.update(rawDt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public resize(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const size = Math.max(260, Math.floor(Math.min(rect.width, rect.height)));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.cssWidth = size;
    this.cssHeight = size;
    this.canvas.width = Math.floor(size * this.dpr);
    this.canvas.height = Math.floor(size * this.dpr);
    this.canvas.style.width = `${size}px`;
    this.canvas.style.height = `${size}px`;

    const pad = Math.max(12, Math.floor(size * 0.035));
    this.boardSize = size - pad * 2;
    this.cellSize = this.boardSize / GRID_SIZE;
    this.boardX = pad;
    this.boardY = pad;
  }

  public getCellFromClientPoint(clientX: number, clientY: number): GridHoverState | null {
    const rect = this.canvas.getBoundingClientRect();
    const lx = clientX - rect.left - this.boardX;
    const ly = clientY - rect.top - this.boardY;
    if (lx < 0 || ly < 0 || lx >= this.boardSize || ly >= this.boardSize) {
      return null;
    }
    const x = Math.floor(lx / this.cellSize);
    const y = Math.floor(ly / this.cellSize);
    if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) return null;
    return { x, y };
  }

  public setHoverCell(cell: GridHoverState | null): void {
    this.hoverCell = cell;
  }

  public setDragCard(card: HandCard | null): void {
    this.dragCard = card;
  }

  public setTrajectoryPreview(sim: SimulationResult | null): void {
    this.trajectoryPreview = sim;
  }

  public triggerChromaticFlash(strength = 1): void {
    this.chromaticFlash = Math.min(1.4, Math.max(this.chromaticFlash, strength));
  }

  public triggerPlacementJuice(chip: PlacedChip): void {
    const pos = this.cellCenter(chip.x, chip.y);
    const def = CHIP_DEFS[chip.chipId];
    this.nodeAnims.set(chip.instanceId, {
      scale: 1.32,
      glow: 1,
      color: def.color,
    });
    this.particles.spawnSparks(pos.x, pos.y, def.color, 14, 0.85);
    this.particles.spawnShockwave(pos.x, pos.y, def.color, this.cellSize * 0.62, 2.5);
    this.addShake(3.5);
  }

  public triggerErrorJuice(x: number, y: number): void {
    const pos = this.cellCenter(x, y);
    this.particles.spawnShockwave(pos.x, pos.y, '#FF3B30', this.cellSize * 0.45, 2.5);
    this.addShake(4.5);
  }

  public triggerReviveJuice(): void {
    const corePos = this.cellCenter(CORE_POS.x, CORE_POS.y);
    this.corePulseGlow = 1.4;
    this.particles.spawnSparks(corePos.x, corePos.y, '#FFD000', 30, 1.35);
    this.particles.spawnSparks(corePos.x, corePos.y, '#00F0FF', 22, 1.2);
    this.particles.spawnShockwave(corePos.x, corePos.y, '#FFD000', this.boardSize * 0.55, 4);
    this.particles.spawnShockwave(corePos.x, corePos.y, '#00F0FF', this.boardSize * 0.4, 3);
    this.triggerChromaticFlash(1.1);
    this.addShake(11);
  }

  public addShake(amount: number): void {
    this.shakeIntensity = Math.min(26, this.shakeIntensity + amount);
  }

  public clearEffects(): void {
    this.playback = null;
    this.trajectoryPreview = null;
    this.activeBeams = [];
    this.nodeAnims.clear();
    this.particles.clear();
    this.shakeIntensity = 0;
    this.chromaticFlash = 0;
    this.hitstopTimer = 0;
  }

  public startPlayback(
    sim: SimulationResult,
    boardChips: readonly PlacedChip[],
    onStep: (event: PulseStepEvent, comboCount: number) => void,
    onComplete: () => void
  ): void {
    const liveDurabilities = new Map<string, number>();
    for (const c of boardChips) {
      if (c.durability !== null) {
        liveDurabilities.set(c.instanceId, c.durability);
      }
    }

    this.trajectoryPreview = null;
    this.activeBeams = [];
    this.corePulseGlow = 1;
    const corePx = this.cellCenter(CORE_POS.x, CORE_POS.y);
    this.particles.spawnShockwave(corePx.x, corePx.y, '#00F0FF', this.cellSize * 0.95, 3.5);
    this.particles.spawnSparks(corePx.x, corePx.y, '#00F0FF', 18, 1.1);
    this.addShake(4);

    this.playback = {
      sim,
      nextStepIdx: 0,
      stepTimer: 0.06,
      comboCount: 0,
      finishingTimer: null,
      crossedThresholds: new Set<number>(),
      liveDurabilities,
      liveShattered: new Set<string>(),
      liveCapacitorCharges: new Map<string, number>(),
      onStep,
      onComplete,
    };
  }

  private getStepIntervalSec(comboIndex: number): number {
    if (comboIndex < 10) return 0.18;
    if (comboIndex < 25) return 0.105;
    return 0.055;
  }

  private cellCenter(x: number, y: number): { x: number; y: number } {
    return {
      x: this.boardX + (x + 0.5) * this.cellSize,
      y: this.boardY + (y + 0.5) * this.cellSize,
    };
  }

  private endpointPx(x: number, y: number): { x: number; y: number } {
    const px =
      x < 0
        ? this.boardX
        : x >= GRID_SIZE
          ? this.boardX + this.boardSize
          : this.boardX + (x + 0.5) * this.cellSize;
    const py =
      y < 0
        ? this.boardY
        : y >= GRID_SIZE
          ? this.boardY + this.boardSize
          : this.boardY + (y + 0.5) * this.cellSize;
    return { x: px, y: py };
  }

  private update(dt: number): void {
    this.elapsedTime += dt;

    this.shakeIntensity *= Math.pow(0.001, dt);
    if (this.shakeIntensity < 0.08) this.shakeIntensity = 0;

    this.chromaticFlash = Math.max(0, this.chromaticFlash - dt * 2.8);
    this.corePulseGlow = Math.max(0, this.corePulseGlow - dt * 2.2);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.particles.update(dt * 0.35);
      return;
    }

    this.particles.update(dt);

    for (let i = this.activeBeams.length - 1; i >= 0; i--) {
      const b = this.activeBeams[i];
      b.elapsed += dt;
      if (b.elapsed >= b.duration) {
        this.activeBeams.splice(i, 1);
      }
    }

    for (const [id, anim] of this.nodeAnims.entries()) {
      anim.scale += (1 - anim.scale) * Math.min(1, dt * 16);
      anim.glow = Math.max(0, anim.glow - dt * 3.2);
      if (Math.abs(anim.scale - 1) < 0.004 && anim.glow <= 0.004) {
        this.nodeAnims.delete(id);
      }
    }

    if (this.playback) {
      const pb = this.playback;
      if (pb.finishingTimer !== null) {
        pb.finishingTimer -= dt;
        if (pb.finishingTimer <= 0) {
          const done = pb.onComplete;
          this.playback = null;
          done();
        }
        return;
      }

      pb.stepTimer -= dt;
      while (pb.stepTimer <= 0 && pb.nextStepIdx < pb.sim.steps.length) {
        const step = pb.sim.steps[pb.nextStepIdx];
        pb.nextStepIdx += 1;
        this.fireStepVisual(step, pb);

        if (step.kind === 'MISS') {
          pb.stepTimer += 0.035;
        } else {
          const interval = this.getStepIntervalSec(pb.comboCount);
          pb.stepTimer += interval;
          break;
        }
      }

      if (pb.nextStepIdx >= pb.sim.steps.length && pb.finishingTimer === null) {
        pb.finishingTimer = pb.sim.steps.length > 0 ? 0.36 : 0.12;
      }
    }
  }

  private fireStepVisual(step: PulseStepEvent, pb: PlaybackState): void {
    const fromPx = this.endpointPx(step.fromX, step.fromY);
    const toPx = this.endpointPx(step.toX, step.toY);
    const isMiss = step.kind === 'MISS';
    const duration = isMiss
      ? 0.22
      : Math.max(0.18, this.getStepIntervalSec(pb.comboCount) * 1.9);

    this.activeBeams.push({
      fromX: fromPx.x,
      fromY: fromPx.y,
      toX: toPx.x,
      toY: toPx.y,
      color: step.color,
      elapsed: 0,
      duration,
      isMiss,
      warped: Boolean(step.warped),
    });

    if (step.warped) {
      this.particles.spawnShockwave(fromPx.x, fromPx.y, '#06B6D4', 28, 2.5);
      this.particles.spawnSparks(fromPx.x, fromPx.y, '#06B6D4', 8, 0.7);
    }

    if (isMiss) {
      this.particles.spawnSparks(toPx.x, toPx.y, '#475569', 4, 0.45);
      return;
    }

    pb.comboCount += 1;
    const isMassive =
      step.kind === 'CAPACITOR_BURST' ||
      step.deltaMultFactor >= 3 ||
      step.kind === 'SHATTER';
    const isHeavy = isMassive || step.deltaMultFactor >= 1.5;

    // Trigger Chromatic Aberration pulse on huge score milestones (10K / 100K / 1M)
    const liveOut = step.runningScore * step.runningMult;
    for (const threshold of CHROMATIC_THRESHOLDS) {
      if (liveOut >= threshold && !pb.crossedThresholds.has(threshold)) {
        pb.crossedThresholds.add(threshold);
        this.triggerChromaticFlash(threshold >= 1_000_000 ? 1.3 : 0.9);
        this.addShake(10);
      }
    }

    const state = this.getState();
    const targetChip = state.boardChips.find(
      (c) => c.x === step.toX && c.y === step.toY && !c.shattered
    );

    if (targetChip) {
      this.nodeAnims.set(targetChip.instanceId, {
        scale: isMassive ? 1.38 : isHeavy ? 1.28 : 1.18,
        glow: 1,
        color: step.color,
      });

      if (
        targetChip.chipId === 'OVERCLOCK_X2' ||
        targetChip.chipId === 'OVERCLOCK_X3' ||
        targetChip.chipId === 'ENTROPY_SIPHON'
      ) {
        const loss = state.activeContractId === 'OVERCLOCK_SURGE' ? 2 : 1;
        const curDur =
          pb.liveDurabilities.get(targetChip.instanceId) ?? targetChip.durability ?? 0;
        const nextDur = Math.max(0, curDur - loss);
        pb.liveDurabilities.set(targetChip.instanceId, nextDur);
        if (nextDur <= 0 || step.kind === 'SHATTER') {
          pb.liveShattered.add(targetChip.instanceId);
        }
      } else if (
        targetChip.chipId === 'QUANTUM_CAPACITOR' ||
        targetChip.chipId === 'TURBO_CAPACITOR'
      ) {
        if (step.kind === 'CAPACITOR_BURST') {
          pb.liveCapacitorCharges.set(targetChip.instanceId, 0);
        } else {
          const nextCharge =
            (pb.liveCapacitorCharges.get(targetChip.instanceId) ?? 0) + 1;
          pb.liveCapacitorCharges.set(targetChip.instanceId, nextCharge);
        }
      }
    }

    if (step.kind === 'SHATTER') {
      this.audio.playShatter();
    } else if (step.deltaCredits && step.deltaCredits > 0) {
      this.audio.playCoin();
    } else {
      this.audio.playComboStep(pb.comboCount - 1, isHeavy);
    }

    this.addShake(isHeavy ? 14 : 4);
    if (isMassive) {
      this.hitstopTimer = 0.04;
      this.triggerChromaticFlash(0.65);
      this.particles.spawnSparks(toPx.x, toPx.y, step.color, 34, 1.55);
      this.particles.spawnShockwave(toPx.x, toPx.y, step.color, this.cellSize * 1.4, 4.5);
    } else if (isHeavy) {
      this.hitstopTimer = 0.024;
      this.particles.spawnSparks(toPx.x, toPx.y, step.color, 22, 1.2);
      this.particles.spawnShockwave(toPx.x, toPx.y, step.color, this.cellSize * 0.95, 3.5);
    } else {
      this.particles.spawnSparks(toPx.x, toPx.y, step.color, 10, 0.85);
      this.particles.spawnShockwave(toPx.x, toPx.y, step.color, this.cellSize * 0.58, 2);
    }

    if (step.label) {
      const mag = isMassive ? 'MASSIVE' : isHeavy ? 'HIGH' : 'NORMAL';
      this.particles.spawnFloatingText(toPx.x, toPx.y, step.label, step.color, mag);
    }

    pb.onStep(step, pb.comboCount);
  }

  private glowBlur(px: number): number {
    return this.highBloom ? px : 0;
  }

  private render(): void {
    const ctx = this.ctx;
    const state = this.getState();

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    if (this.shakeIntensity > 0) {
      const sx = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      const sy = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      ctx.translate(sx, sy);
    }

    // 1. Deep Obsidian background
    ctx.fillStyle = '#07090F';
    ctx.fillRect(-30, -30, this.cssWidth + 60, this.cssHeight + 60);

    const centerPx = this.cellCenter(CORE_POS.x, CORE_POS.y);
    const isElite = state.nodeType === 'ELITE';
    const radial = ctx.createRadialGradient(
      centerPx.x,
      centerPx.y,
      this.cellSize * 0.2,
      centerPx.x,
      centerPx.y,
      this.boardSize * 0.65
    );
    radial.addColorStop(0, isElite ? 'rgba(255, 59, 48, 0.13)' : 'rgba(0, 240, 255, 0.10)');
    radial.addColorStop(0.55, 'rgba(255, 42, 133, 0.04)');
    radial.addColorStop(1, 'rgba(7, 9, 15, 0)');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, this.cssWidth, this.cssHeight);

    // 2. Cyber backdrop & Boss/Omega Shield frame
    this.drawCyberBackdrop(ctx, state);

    // 3. 5x5 Grid tiles (with crimson hazard stripes on locked tiles!)
    this.drawGridTiles(ctx, state);

    // 4. Core guide lanes OR Live Neon Trajectory Preview while planning
    if (state.phase === 'PLANNING') {
      if (this.trajectoryPreview && this.trajectoryPreview.steps.length > 0) {
        this.drawTrajectoryPreview(ctx, this.trajectoryPreview);
      } else {
        this.drawCoreGuideLanes(ctx, state);
      }
    }

    // 5. Active execution beams
    this.drawActiveBeams(ctx);

    // 6. Core Source node at (2, 2) (shows CORE_THROTTLE active/jammed axes!)
    this.drawCoreNode(ctx, state);

    // 7. Placed chips
    for (const chip of state.boardChips) {
      this.drawPlacedChip(ctx, chip, state);
    }

    // 8. Hover / Drag holographic preview
    this.drawPlacementPreview(ctx, state);

    // 9. Particles, shockwaves, floating text
    this.particles.render(ctx);

    // 10. Chromatic Aberration & Impact Vignette overlay on huge spikes
    if (this.chromaticFlash > 0.02) {
      this.drawChromaticOverlay(ctx, this.chromaticFlash);
    }

    ctx.restore();
  }

  private drawChromaticOverlay(ctx: CanvasRenderingContext2D, strength: number): void {
    const offset = Math.min(8, strength * 5.5);
    const alpha = Math.min(0.45, strength * 0.34);

    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    // Cyan left-shifted border split
    ctx.strokeStyle = `rgba(0, 240, 255, ${alpha})`;
    ctx.lineWidth = 4;
    this.roundRect(
      ctx,
      this.boardX - offset,
      this.boardY,
      this.boardSize,
      this.boardSize,
      14
    );
    ctx.stroke();

    // Magenta right-shifted border split
    ctx.strokeStyle = `rgba(255, 42, 133, ${alpha})`;
    ctx.lineWidth = 4;
    this.roundRect(
      ctx,
      this.boardX + offset,
      this.boardY,
      this.boardSize,
      this.boardSize,
      14
    );
    ctx.stroke();

    // Subtle neon impact edge wash
    const edgeGrad = ctx.createRadialGradient(
      this.cssWidth / 2,
      this.cssHeight / 2,
      this.boardSize * 0.3,
      this.cssWidth / 2,
      this.cssHeight / 2,
      this.boardSize * 0.72
    );
    edgeGrad.addColorStop(0, 'rgba(255, 42, 133, 0)');
    edgeGrad.addColorStop(1, `rgba(255, 42, 133, ${alpha * 0.5})`);
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(0, 0, this.cssWidth, this.cssHeight);
    ctx.restore();
  }

  private drawCyberBackdrop(ctx: CanvasRenderingContext2D, state: RunState): void {
    const isElite = state.nodeType === 'ELITE';
    const scanY = ((this.elapsedTime * 38) % (this.cssHeight + 80)) - 40;
    const grad = ctx.createLinearGradient(0, scanY - 30, 0, scanY + 30);
    grad.addColorStop(0, 'rgba(0, 240, 255, 0)');
    grad.addColorStop(
      0.5,
      isElite ? 'rgba(255, 59, 48, 0.06)' : 'rgba(0, 240, 255, 0.045)'
    );
    grad.addColorStop(1, 'rgba(0, 240, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(this.boardX, this.boardY, this.boardSize, this.boardSize);

    ctx.save();
    ctx.strokeStyle =
      state.omegaShieldRemaining > 0
        ? 'rgba(255, 208, 0, 0.7)'
        : isElite
          ? 'rgba(255, 59, 48, 0.5)'
          : 'rgba(0, 240, 255, 0.28)';
    ctx.lineWidth = state.omegaShieldRemaining > 0 ? 2.5 : isElite ? 2 : 1.5;
    if (state.omegaShieldRemaining > 0) {
      ctx.shadowBlur = this.glowBlur(16);
      ctx.shadowColor = '#FFD000';
    }
    this.roundRect(
      ctx,
      this.boardX - 4,
      this.boardY - 4,
      this.boardSize + 8,
      this.boardSize + 8,
      14
    );
    ctx.stroke();
    ctx.restore();
  }

  private drawGridTiles(ctx: CanvasRenderingContext2D, state: RunState): void {
    const gap = Math.max(4, Math.floor(this.cellSize * 0.08));
    const lockedSet = new Set(state.lockedTiles);

    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const tx = this.boardX + x * this.cellSize + gap / 2;
        const ty = this.boardY + y * this.cellSize + gap / 2;
        const tw = this.cellSize - gap;
        const th = this.cellSize - gap;

        const hovered = this.hoverCell?.x === x && this.hoverCell?.y === y;
        const core = isCore(x, y);
        const locked = lockedSet.has(`${x},${y}`);

        ctx.save();
        ctx.fillStyle = locked
          ? 'rgba(42, 10, 16, 0.92)'
          : core
            ? 'rgba(0, 240, 255, 0.09)'
            : hovered && state.phase === 'PLANNING'
              ? 'rgba(0, 240, 255, 0.09)'
              : 'rgba(13, 18, 30, 0.88)';
        ctx.strokeStyle = locked
          ? 'rgba(255, 59, 48, 0.72)'
          : core
            ? 'rgba(0, 240, 255, 0.55)'
            : hovered && state.phase === 'PLANNING'
              ? 'rgba(0, 240, 255, 0.6)'
              : 'rgba(51, 65, 85, 0.55)';
        ctx.lineWidth = locked || hovered ? 1.8 : 1;

        this.roundRect(ctx, tx, ty, tw, th, 10);
        ctx.fill();
        ctx.stroke();

        // Red diagonal hazard stripes + padlock on locked Firewall/Contract tiles
        if (locked) {
          ctx.save();
          this.roundRect(ctx, tx + 1, ty + 1, tw - 2, th - 2, 9);
          ctx.clip();
          ctx.strokeStyle = 'rgba(255, 59, 48, 0.22)';
          ctx.lineWidth = 4;
          for (let d = -th; d < tw + th; d += 12) {
            ctx.beginPath();
            ctx.moveTo(tx + d, ty);
            ctx.lineTo(tx + d - th, ty + th);
            ctx.stroke();
          }
          ctx.restore();

          ctx.fillStyle = 'rgba(255, 90, 80, 0.9)';
          ctx.font = `700 ${Math.floor(tw * 0.28)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🔒', tx + tw / 2, ty + th / 2);
        } else {
          const tick = 5;
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(tx + 4, ty + 4 + tick);
          ctx.lineTo(tx + 4, ty + 4);
          ctx.lineTo(tx + 4 + tick, ty + 4);
          ctx.moveTo(tx + tw - 4 - tick, ty + th - 4);
          ctx.lineTo(tx + tw - 4, ty + th - 4);
          ctx.lineTo(tx + tw - 4, ty + th - 4 - tick);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  private drawCoreGuideLanes(ctx: CanvasRenderingContext2D, state: RunState): void {
    const c = this.cellCenter(CORE_POS.x, CORE_POS.y);
    const minX = this.boardX + this.cellSize * 0.2;
    const maxX = this.boardX + this.boardSize - this.cellSize * 0.2;
    const minY = this.boardY + this.cellSize * 0.2;
    const maxY = this.boardY + this.boardSize - this.cellSize * 0.2;

    const activeDirs = new Set(
      getCoreEmissionDirs(state.activeBossId, state.sectorExecutionOrdinal + 1)
    );

    ctx.save();
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 7]);
    ctx.lineDashOffset = -this.elapsedTime * 22;

    const rays: Array<[Direction, number, number]> = [
      ['N', c.x, minY],
      ['S', c.x, maxY],
      ['W', minX, c.y],
      ['E', maxX, c.y],
    ];
    for (const [dir, ex, ey] of rays) {
      ctx.strokeStyle = activeDirs.has(dir)
        ? 'rgba(0, 240, 255, 0.2)'
        : 'rgba(255, 59, 48, 0.14)';
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawTrajectoryPreview(
    ctx: CanvasRenderingContext2D,
    sim: SimulationResult
  ): void {
    const steps = sim.steps.slice(0, MAX_PREVIEW_STEPS);
    const dashOffset = -this.elapsedTime * 54;
    const triggeredNodes = new Map<
      string,
      { x: number; y: number; color: string; hits: number }
    >();

    ctx.save();
    ctx.lineCap = 'round';

    for (let i = 0; i < steps.length; i++) {
      const s = steps[i];
      const p1 = this.endpointPx(s.fromX, s.fromY);
      const p2 = this.endpointPx(s.toX, s.toY);
      const isMiss = s.kind === 'MISS';
      const fade = Math.max(0.24, 1 - (i / MAX_PREVIEW_STEPS) * 0.65);

      ctx.strokeStyle = isMiss ? 'rgba(100, 116, 139, 0.45)' : s.color;
      ctx.globalAlpha = isMiss ? 0.32 * fade : 0.72 * fade;
      ctx.lineWidth = isMiss ? 2 : 3.2;
      ctx.setLineDash(isMiss ? [4, 6] : [8, 6]);
      ctx.lineDashOffset = dashOffset;

      if (!isMiss) {
        ctx.shadowBlur = this.glowBlur(12);
        ctx.shadowColor = s.color;
      } else {
        ctx.shadowBlur = 0;
      }

      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      if (!isMiss) {
        const mx = (p1.x + p2.x) * 0.5;
        const my = (p1.y + p2.y) * 0.5;
        const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
        const arrowLen = 6;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(mx + Math.cos(angle) * arrowLen, my + Math.sin(angle) * arrowLen);
        ctx.lineTo(
          mx + Math.cos(angle + 2.45) * arrowLen,
          my + Math.sin(angle + 2.45) * arrowLen
        );
        ctx.moveTo(mx + Math.cos(angle) * arrowLen, my + Math.sin(angle) * arrowLen);
        ctx.lineTo(
          mx + Math.cos(angle - 2.45) * arrowLen,
          my + Math.sin(angle - 2.45) * arrowLen
        );
        ctx.stroke();

        if (s.warped) {
          ctx.fillStyle = '#06B6D4';
          ctx.beginPath();
          ctx.arc(p1.x, p1.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }

        const key = `${s.toX},${s.toY}`;
        const existing = triggeredNodes.get(key);
        if (existing) {
          existing.hits += 1;
        } else {
          triggeredNodes.set(key, { x: p2.x, y: p2.y, color: s.color, hits: 1 });
        }
      }
    }

    ctx.setLineDash([]);
    const pulse = 0.5 + 0.5 * Math.sin(this.elapsedTime * 7);
    for (const node of triggeredNodes.values()) {
      ctx.globalAlpha = 0.45 + pulse * 0.35;
      ctx.strokeStyle = node.color;
      ctx.lineWidth = 2;
      ctx.shadowBlur = this.glowBlur(14);
      ctx.shadowColor = node.color;
      ctx.beginPath();
      ctx.arc(node.x, node.y, this.cellSize * (0.41 + pulse * 0.04), 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawCoreNode(ctx: CanvasRenderingContext2D, state: RunState): void {
    const c = this.cellCenter(CORE_POS.x, CORE_POS.y);
    const pulse = 0.5 + 0.5 * Math.sin(this.elapsedTime * 3.4);
    const radius = this.cellSize * 0.31;
    const activeDirs = new Set(
      getCoreEmissionDirs(state.activeBossId, state.sectorExecutionOrdinal + 1)
    );

    ctx.save();
    ctx.translate(c.x, c.y);

    ctx.save();
    ctx.rotate(this.elapsedTime * 0.75);
    ctx.strokeStyle = '#00F0FF';
    ctx.lineWidth = 2;
    ctx.shadowBlur = this.glowBlur(18);
    ctx.shadowColor = '#00F0FF';
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, radius * (1.02 + this.corePulseGlow * 0.15), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.rotate(-this.elapsedTime * 0.55);
    ctx.fillStyle = `rgba(0, 240, 255, ${0.22 + pulse * 0.18 + this.corePulseGlow * 0.3})`;
    ctx.strokeStyle = '#E0FCFF';
    ctx.lineWidth = 2;
    ctx.shadowBlur = this.glowBlur(18);
    ctx.shadowColor = '#00F0FF';
    const d = radius * 0.62;
    ctx.beginPath();
    ctx.moveTo(0, -d);
    ctx.lineTo(d, 0);
    ctx.lineTo(0, d);
    ctx.lineTo(-d, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 4-way emitter pips (visually dim/crimson jammed axes during CORE_THROTTLE)
    const pipDist = this.cellSize * 0.4;
    const pipSpecs: Array<[Direction, number, number]> = [
      ['N', 0, -1],
      ['E', 1, 0],
      ['S', 0, 1],
      ['W', -1, 0],
    ];
    for (const [dir, dx, dy] of pipSpecs) {
      const enabled = activeDirs.has(dir);
      ctx.fillStyle = enabled ? '#00F0FF' : '#FF3B30';
      ctx.shadowBlur = this.glowBlur(enabled ? 10 : 4);
      ctx.shadowColor = enabled ? '#00F0FF' : '#FF3B30';
      ctx.beginPath();
      ctx.arc(dx * pipDist, dy * pipDist, enabled ? 3 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.shadowBlur = 0;
    ctx.font = `800 ${Math.max(8, Math.floor(this.cellSize * 0.13))}px 'Orbitron', monospace`;
    ctx.fillStyle = '#E0FCFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      state.activeBossId === 'CORE_THROTTLE'
        ? activeDirs.has('N')
          ? 'N↕S'
          : 'W↔E'
        : 'CORE',
      0,
      0.5
    );

    ctx.restore();
  }

  private drawPlacedChip(
    ctx: CanvasRenderingContext2D,
    chip: PlacedChip,
    state: RunState
  ): void {
    const def = CHIP_DEFS[chip.chipId];
    const center = this.cellCenter(chip.x, chip.y);
    const anim = this.nodeAnims.get(chip.instanceId);
    const scale = anim?.scale ?? 1;
    const glow = anim?.glow ?? 0;
    const lvl = chip.level ?? 1;

    const isLiveShattered =
      chip.shattered || (this.playback?.liveShattered.has(chip.instanceId) ?? false);
    const liveDur =
      this.playback?.liveDurabilities.get(chip.instanceId) ?? chip.durability;
    const baseMaxDur = getEffectiveMaxDurability(chip.chipId, lvl);
    const maxDur =
      baseMaxDur !== null
        ? baseMaxDur + (state.relics.includes('REPAIR_NANITES') ? 1 : 0)
        : null;
    const liveCharge =
      this.playback?.liveCapacitorCharges.get(chip.instanceId) ?? 0;
    const isUndoable =
      state.phase === 'PLANNING' && state.placedThisChargeIds.includes(chip.instanceId);

    const tileSize = this.cellSize * 0.78;
    const half = tileSize / 2;

    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.scale(scale, scale);

    if (isLiveShattered) {
      ctx.globalAlpha = 0.42;
    }

    const borderColor = isLiveShattered
      ? '#64748B'
      : lvl === 3
        ? '#FFD000'
        : lvl === 2
          ? '#E2F8FF'
          : def.color;

    ctx.fillStyle = isLiveShattered ? 'rgba(30, 20, 26, 0.92)' : 'rgba(10, 14, 24, 0.95)';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = glow > 0.05 ? 3 : lvl === 3 ? 2.5 : 2;
    if (!isLiveShattered) {
      ctx.shadowBlur = this.glowBlur(glow > 0.05 ? 18 : lvl === 3 ? 14 : 8);
      ctx.shadowColor = lvl === 3 ? '#FFD000' : def.color;
    }
    this.roundRect(ctx, -half, -half, tileSize, tileSize, 10);
    ctx.fill();
    ctx.stroke();

    if (!isLiveShattered && lvl >= 2) {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 1.2;
      this.roundRect(ctx, -half + 3, -half + 3, tileSize - 6, tileSize - 6, 7);
      ctx.stroke();
    }

    if (glow > 0.05 && !isLiveShattered) {
      ctx.fillStyle = def.color;
      ctx.globalAlpha = glow * 0.28;
      this.roundRect(ctx, -half + 2, -half + 2, tileSize - 4, tileSize - 4, 8);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    const symbolText =
      chip.chipId === 'CORNER_BOUNCE'
        ? chip.rotation % 2 === 0
          ? '↱'
          : '↰'
        : def.symbol;

    const symFontSize =
      symbolText.length >= 2
        ? Math.floor(tileSize * 0.34)
        : Math.floor(tileSize * 0.42);

    ctx.shadowBlur = isLiveShattered ? 0 : this.glowBlur(12);
    ctx.shadowColor = def.color;
    ctx.fillStyle = isLiveShattered ? '#94A3B8' : def.color;
    ctx.font = `800 ${symFontSize}px 'Orbitron', 'JetBrains Mono', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(symbolText, 0, -tileSize * 0.04);

    ctx.shadowBlur = 0;

    if (!isLiveShattered && lvl >= 2) {
      ctx.fillStyle = lvl === 3 ? '#FFD000' : '#E2F8FF';
      ctx.font = `900 ${Math.max(8, Math.floor(tileSize * 0.16))}px 'Orbitron', monospace`;
      ctx.textAlign = 'left';
      ctx.fillText(levelRoman(lvl), -half + 5, -half + 9);
      ctx.textAlign = 'center';
    }

    const subTag = this.getChipMicroTag(
      chip,
      isLiveShattered,
      liveDur,
      maxDur,
      liveCharge
    );

    ctx.font = `700 ${Math.max(8, Math.floor(tileSize * 0.15))}px 'JetBrains Mono', monospace`;
    ctx.fillStyle = isLiveShattered ? '#FF3B30' : 'rgba(226, 232, 240, 0.88)';
    ctx.fillText(subTag, 0, half - tileSize * 0.14);

    if (isLiveShattered) {
      ctx.strokeStyle = '#FF3B30';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-half + 6, -half + 6);
      ctx.lineTo(-2, 0);
      ctx.lineTo(4, -5);
      ctx.lineTo(half - 6, half - 6);
      ctx.stroke();
    }

    if (isUndoable) {
      ctx.fillStyle = '#FFD000';
      ctx.beginPath();
      ctx.arc(half - 7, -half + 7, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private getChipMicroTag(
    chip: PlacedChip,
    shattered: boolean,
    liveDur: number | null,
    maxDur: number | null,
    liveCharge: number
  ): string {
    if (shattered) return 'BROKEN';
    const lvl = chip.level ?? 1;
    switch (chip.chipId) {
      case 'CORNER_BOUNCE':
        return chip.rotation % 2 === 0 ? 'CW' : 'CCW';
      case 'OVERCLOCK_X2':
      case 'OVERCLOCK_X3':
      case 'ENTROPY_SIPHON':
        if (liveDur !== null && maxDur !== null) {
          return `${'●'.repeat(Math.max(0, liveDur))}${'○'.repeat(Math.max(0, maxDur - liveDur))}`;
        }
        return 'DUR';
      case 'QUANTUM_CAPACITOR':
        return `${liveCharge}/3`;
      case 'TURBO_CAPACITOR':
        return `${liveCharge}/2`;
      case 'SPARK_GEN':
        return `+${scaleAddInt(15, lvl)}`;
      case 'TURBO_GEN':
        return `+${scaleAddInt(35, lvl)}`;
      case 'VOLT_SURGE':
        return `+${scaleAddInt(20, lvl) + (chip.sectorBonusScore ?? 0)}`;
      case 'AMP_NODE':
        return `+${scaleAddFloat(1.5, lvl)}x`;
      case 'MULT_CORE':
        return `+${scaleAddFloat(3.0, lvl)}x`;
      case 'CHAIN_AMP':
        return 'CHAIN';
      case 'PRISM_SPLIT':
        return 'SPLIT';
      case 'CROSS_SPLIT':
        return '3-WAY';
      case 'MIRROR_WALL':
        return '180°';
      case 'ECHO_LOOP':
        return 'ECHO';
      case 'SYNERGY_HUB':
        return 'AURA';
      case 'NOVA_HUB':
        return 'NOVA';
      case 'GOLD_MINER':
        return '+1¢';
      case 'GREED_AMP':
        return 'GREED';
      case 'PHASE_WARP':
        return 'WARP';
      case 'OVERDRIVE_LINK':
        return '+DUR';
      case 'LASER_FOCUS':
        return `15+ x${scaleExponent(1.5, lvl)}`;
      case 'OMEGA_CORE':
        return `x${scaleExponent(1.5, lvl)} Ω`;
    }
  }

  private drawPlacementPreview(ctx: CanvasRenderingContext2D, state: RunState): void {
    if (state.phase !== 'PLANNING' || !this.hoverCell) return;

    const previewCard =
      this.dragCard ??
      (state.selectedHandId
        ? state.hand.find((h) => h.handId === state.selectedHandId) ?? null
        : null);

    if (!previewCard) return;

    const { x, y } = this.hoverCell;
    const lockedSet = new Set(state.lockedTiles);
    const check = canPlaceChip(state.boardChips, x, y, lockedSet);
    const valid = check.ok && state.placementsLeft > 0;
    const def = CHIP_DEFS[previewCard.chipId];
    const center = this.cellCenter(x, y);
    const tileSize = this.cellSize * 0.78;
    const half = tileSize / 2;
    const color = valid ? def.color : '#FF3B30';

    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = valid ? 'rgba(0, 240, 255, 0.14)' : 'rgba(255, 59, 48, 0.18)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.shadowBlur = this.glowBlur(14);
    ctx.shadowColor = color;
    this.roundRect(ctx, -half, -half, tileSize, tileSize, 10);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);

    const symbol =
      previewCard.chipId === 'CORNER_BOUNCE'
        ? previewCard.rotation % 2 === 0
          ? '↱'
          : '↰'
        : def.symbol;

    ctx.fillStyle = color;
    ctx.font = `800 ${Math.floor(tileSize * 0.38)}px 'Orbitron', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(valid ? symbol : '✕', 0, -3);

    if (valid && previewCard.chipId === 'CORNER_BOUNCE') {
      ctx.shadowBlur = 0;
      ctx.font = `700 ${Math.max(8, Math.floor(tileSize * 0.15))}px 'JetBrains Mono', monospace`;
      ctx.fillStyle = '#E2E8F0';
      ctx.fillText(previewCard.rotation % 2 === 0 ? 'CW [R]' : 'CCW [R]', 0, half - 10);
    }

    ctx.restore();
  }

  private drawActiveBeams(ctx: CanvasRenderingContext2D): void {
    for (const b of this.activeBeams) {
      const t = Math.min(1, b.elapsed / b.duration);
      const fade = 1 - t;
      const headT = Math.min(1, t * 2.2);
      const hx = b.fromX + (b.toX - b.fromX) * headT;
      const hy = b.fromY + (b.toY - b.fromY) * headT;

      ctx.save();
      ctx.lineCap = 'round';

      ctx.globalAlpha = fade * (b.isMiss ? 0.35 : 0.92);
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.isMiss ? 2.5 : b.warped ? 6 : 5;
      if (!b.isMiss) {
        ctx.shadowBlur = this.glowBlur(18);
        ctx.shadowColor = b.color;
      }
      ctx.beginPath();
      ctx.moveTo(b.fromX, b.fromY);
      ctx.lineTo(hx, hy);
      ctx.stroke();

      if (!b.isMiss) {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.8;
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.moveTo(b.fromX, b.fromY);
        ctx.lineTo(hx, hy);
        ctx.stroke();

        if (headT < 1) {
          ctx.fillStyle = '#FFFFFF';
          ctx.shadowBlur = this.glowBlur(18);
          ctx.shadowColor = b.color;
          ctx.beginPath();
          ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}
