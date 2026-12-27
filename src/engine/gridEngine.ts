import {
  CHIP_DEFS,
  getEffectiveMaxDurability,
  scaleAddFloat,
  scaleAddInt,
  scaleExponent,
} from '../data/chips';
import {
  Direction,
  GridCell,
  PlacedChip,
  PulseStepEvent,
  RelicId,
  SimulationOptions,
  SimulationResult,
} from './types';

export const GRID_SIZE = 5;
export const CORE_POS = { x: 2, y: 2 } as const;
export const MAX_TRIGGER_STEPS = 200;
export const SIGNAL_DAMPENER_STEP_CAP = 90;
export const SUPERCONDUCTOR_STEP_BONUS = 60;
export const GOLD_MINER_CAP_PER_EXEC = 3;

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

export function getChipAt(
  boardChips: readonly PlacedChip[],
  x: number,
  y: number
): PlacedChip | null {
  return boardChips.find((c) => c.x === x && c.y === y) ?? null;
}

export function canPlaceChip(
  boardChips: readonly PlacedChip[],
  x: number,
  y: number,
  lockedCoords?: ReadonlySet<string>
): {
  ok: boolean;
  reason?: 'OUT_OF_BOUNDS' | 'CORE_PROTECTED' | 'OCCUPIED' | 'LOCKED';
} {
  if (!inBounds(x, y)) return { ok: false, reason: 'OUT_OF_BOUNDS' };
  if (isCore(x, y)) return { ok: false, reason: 'CORE_PROTECTED' };
  if (lockedCoords?.has(`${x},${y}`)) return { ok: false, reason: 'LOCKED' };
  const existing = getChipAt(boardChips, x, y);
  if (existing && !existing.shattered) {
    return { ok: false, reason: 'OCCUPIED' };
  }
  return { ok: true };
}

export function buildGridCells(
  boardChips: readonly PlacedChip[],
  lockedCoords?: ReadonlySet<string>
): GridCell[][] {
  const grid: GridCell[][] = [];
  for (let y = 0; y < GRID_SIZE; y++) {
    const row: GridCell[] = [];
    for (let x = 0; x < GRID_SIZE; x++) {
      row.push({
        x,
        y,
        isCore: isCore(x, y),
        chip: getChipAt(boardChips, x, y),
        locked: lockedCoords?.has(`${x},${y}`) ?? false,
      });
    }
    grid.push(row);
  }
  return grid;
}

export function getCoreEmissionDirs(
  activeBossId: SimulationOptions['activeBossId'],
  chargeOrdinal = 1
): Direction[] {
  if (activeBossId === 'CORE_THROTTLE') {
    return chargeOrdinal % 2 === 1 ? ['N', 'S'] : ['E', 'W'];
  }
  return ['N', 'E', 'S', 'W'];
}

interface PendingPulse {
  fromX: number;
  fromY: number;
  dir: Direction;
  warped?: boolean;
}

function getWarpOrigin(
  x: number,
  y: number,
  dir: Direction
): { fromX: number; fromY: number } {
  switch (dir) {
    case 'E':
      return { fromX: -1, fromY: y };
    case 'W':
      return { fromX: GRID_SIZE, fromY: y };
    case 'S':
      return { fromX: x, fromY: -1 };
    case 'N':
      return { fromX: x, fromY: GRID_SIZE };
  }
}

export function simulateExecution(
  boardChips: readonly PlacedChip[],
  options: SimulationOptions = {}
): SimulationResult {
  const creditsHeldBase = options.creditsHeld ?? 0;
  const relicSet = new Set<RelicId>(options.relics ?? []);
  const hasRelic = (id: RelicId): boolean => relicSet.has(id);
  const boss = options.activeBossId ?? null;
  const contract = options.activeContractId ?? null;
  const chargeOrdinal = options.chargeOrdinal ?? 1;

  // Hard step cap calculation (Boss SIGNAL_DAMPENER + Relic SUPERCONDUCTOR)
  let effectiveStepCap =
    boss === 'SIGNAL_DAMPENER' ? SIGNAL_DAMPENER_STEP_CAP : MAX_TRIGGER_STEPS;
  if (hasRelic('SUPERCONDUCTOR')) {
    effectiveStepCap += SUPERCONDUCTOR_STEP_BONUS;
  }

  // Clone mutable per-execution chip state so simulation remains 100% pure
  const chipMap = new Map<string, PlacedChip>();
  for (const c of boardChips) {
    if (!c.shattered) {
      chipMap.set(`${c.x},${c.y}`, { ...c });
    }
  }

  const baseDirs = getCoreEmissionDirs(boss, chargeOrdinal);
  const initialDirs =
    hasRelic('OVERLOAD_CORE') && options.isFinalCharge
      ? [...baseDirs, ...baseDirs]
      : baseDirs;

  const queue: PendingPulse[] = initialDirs.map((dir) => ({
    fromX: CORE_POS.x,
    fromY: CORE_POS.y,
    dir,
  }));

  const steps: PulseStepEvent[] = [];
  const echoUsed = new Set<string>();
  const overdriveUsed = new Set<string>();
  const omegaBurstUsed = new Set<string>();
  const capacitorCharges = new Map<string, number>();
  const goldMinerYielded = new Map<string, number>();
  const shatteredIds = new Set<string>();

  // Relic starting bonuses
  const emptyTiles = Math.max(0, GRID_SIZE * GRID_SIZE - 1 - chipMap.size);
  let baseScore = hasRelic('VOID_BATTERY') ? emptyTiles * 12 : 0;
  let rawMult =
    1 + (hasRelic('CRYPTO_MINER') ? Math.floor(creditsHeldBase / 10) : 0);

  const computeEffectiveMult = (m: number): number => {
    if (boss === 'OVERHEAT_LIMIT' && m > 10) {
      return Number((10 + (m - 10) * 0.5).toFixed(2));
    }
    return Number(m.toFixed(2));
  };

  let mult = computeEffectiveMult(rawMult);
  let creditsEarned = 0;
  let triggerCount = 0;
  let hitStepCap = false;
  let quantumMirrorUsed = false;
  let goldenLoopAwarded = false;
  let omegaShield = Math.max(0, options.omegaShieldRemaining ?? 0);

  const durabilityLossPerHit = contract === 'OVERCLOCK_SURGE' ? 2 : 1;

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

  const restoreAdjacentDurability = (x: number, y: number): number => {
    let restored = 0;
    for (const d of ORDER) {
      const nx = x + DIRS[d].dx;
      const ny = y + DIRS[d].dy;
      const neighbor = chipMap.get(`${nx},${ny}`);
      if (!neighbor || neighbor.shattered || neighbor.durability === null) continue;
      const baseMax = getEffectiveMaxDurability(neighbor.chipId, neighbor.level);
      const maxDur =
        baseMax !== null
          ? baseMax + (hasRelic('REPAIR_NANITES') ? 1 : 0)
          : null;
      if (maxDur !== null && neighbor.durability < maxDur) {
        neighbor.durability = Math.min(maxDur, neighbor.durability + 1);
        restored += 1;
      }
    }
    return restored;
  };

  const consumeDurability = (chip: PlacedChip): boolean => {
    if (chip.durability === null) return false;
    chip.durability -= durabilityLossPerHit;
    if (chip.durability <= 0) {
      chip.durability = 0;
      chip.shattered = true;
      shatteredIds.add(chip.instanceId);
      return true;
    }
    return false;
  };

  while (queue.length > 0) {
    if (triggerCount >= effectiveStepCap) {
      hitStepCap = true;
      break;
    }

    const pulse = queue.shift()!;
    const ray = castRay(pulse.fromX, pulse.fromY, pulse.dir);

    if (!ray.hitChip) {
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
          color: pulse.warped ? '#06B6D4' : '#334155',
          warped: pulse.warped,
        });
      }
      continue;
    }

    const chip = ray.hitChip;
    const def = CHIP_DEFS[chip.chipId];
    const lvl = chip.level ?? 1;
    const triggersBefore = triggerCount;
    triggerCount += 1;

    let deltaScore = 0;
    let deltaMultAdd = 0;
    let deltaMultFactor = 1;
    let deltaCredits = 0;
    let label = '';
    let kind: PulseStepEvent['kind'] = 'TRIGGER';
    const nextPulses: PendingPulse[] = [];

    const pushDir = (dir: Direction) => {
      nextPulses.push({ fromX: chip.x, fromY: chip.y, dir });
    };

    switch (chip.chipId) {
      case 'SPARK_GEN':
        deltaScore = scaleAddInt(15, lvl);
        label = `+${deltaScore}`;
        pushDir(pulse.dir);
        break;

      case 'AMP_NODE':
        deltaMultAdd = scaleAddFloat(1.5, lvl);
        label = `+${deltaMultAdd}x`;
        pushDir(pulse.dir);
        break;

      case 'PRISM_SPLIT':
        deltaScore = lvl === 1 ? 0 : lvl === 2 ? 15 : 35;
        label = deltaScore > 0 ? `+${deltaScore} SPLIT` : 'SPLIT';
        pushDir(turnCCW(pulse.dir));
        pushDir(turnCW(pulse.dir));
        break;

      case 'OVERCLOCK_X2': {
        deltaMultFactor = scaleExponent(2, lvl);
        const broke = consumeDurability(chip);
        if (broke) {
          kind = 'SHATTER';
          label = `x${deltaMultFactor} SHATTER!`;
        } else {
          label = `x${deltaMultFactor} OVERCLOCK!`;
        }
        pushDir(pulse.dir);
        break;
      }

      case 'ECHO_LOOP':
        deltaScore = scaleAddInt(10, lvl);
        label = `+${deltaScore} ECHO`;
        pushDir(pulse.dir);
        if (!echoUsed.has(chip.instanceId)) {
          echoUsed.add(chip.instanceId);
          pushDir(oppositeDir(pulse.dir));
        }
        break;

      case 'SYNERGY_HUB': {
        const adj = countAdjacentChips(chip.x, chip.y);
        deltaScore = adj * scaleAddInt(25, lvl);
        label = `+${deltaScore}`;
        pushDir(pulse.dir);
        break;
      }

      case 'CORNER_BOUNCE': {
        deltaScore = scaleAddInt(5, lvl);
        const bounced =
          chip.rotation % 2 === 0 ? turnCW(pulse.dir) : turnCCW(pulse.dir);
        label = `+${deltaScore}`;
        pushDir(bounced);
        break;
      }

      case 'QUANTUM_CAPACITOR': {
        const charges = (capacitorCharges.get(chip.instanceId) ?? 0) + 1;
        if (charges >= 3) {
          capacitorCharges.set(chip.instanceId, 0);
          deltaScore = scaleAddInt(300, lvl);
          deltaMultFactor = scaleExponent(3, lvl);
          kind = 'CAPACITOR_BURST';
          label = `+${deltaScore} x${deltaMultFactor} BURST!`;
          for (const d of ORDER) pushDir(d);
        } else {
          capacitorCharges.set(chip.instanceId, charges);
          label = `CHARGE ${charges}/3`;
        }
        break;
      }

      case 'TURBO_GEN':
        deltaScore = scaleAddInt(35, lvl);
        label = `+${deltaScore}`;
        pushDir(pulse.dir);
        break;

      case 'VOLT_SURGE': {
        const base = scaleAddInt(20, lvl);
        const growth = scaleAddInt(10, lvl);
        const currentBonus = chip.sectorBonusScore ?? 0;
        deltaScore = base + currentBonus;
        chip.sectorBonusScore = currentBonus + growth;
        label = `+${deltaScore} SURGE`;
        pushDir(pulse.dir);
        break;
      }

      case 'MULT_CORE':
        deltaMultAdd = scaleAddFloat(3.0, lvl);
        label = `+${deltaMultAdd}x`;
        pushDir(pulse.dir);
        break;

      case 'CHAIN_AMP': {
        const stacks = Math.floor(triggersBefore / 5);
        deltaMultAdd = Number((stacks * scaleAddFloat(0.6, lvl)).toFixed(2));
        label = deltaMultAdd > 0 ? `+${deltaMultAdd}x CHAIN` : 'CHAIN 0';
        pushDir(pulse.dir);
        break;
      }

      case 'CROSS_SPLIT':
        deltaScore = lvl === 1 ? 0 : lvl === 2 ? 15 : 35;
        label = deltaScore > 0 ? `+${deltaScore} CROSS` : 'CROSS 3x';
        pushDir(pulse.dir);
        pushDir(turnCCW(pulse.dir));
        pushDir(turnCW(pulse.dir));
        break;

      case 'MIRROR_WALL':
        deltaScore = scaleAddInt(15, lvl);
        label = `+${deltaScore} ⇄`;
        pushDir(oppositeDir(pulse.dir));
        break;

      case 'OVERCLOCK_X3': {
        deltaMultFactor = scaleExponent(3, lvl);
        const broke = consumeDurability(chip);
        if (broke) {
          kind = 'SHATTER';
          label = `x${deltaMultFactor} SHATTER!`;
        } else {
          label = `x${deltaMultFactor} OVERCLOCK!`;
        }
        pushDir(pulse.dir);
        break;
      }

      case 'GOLD_MINER': {
        deltaScore = scaleAddInt(10, lvl);
        const yielded = goldMinerYielded.get(chip.instanceId) ?? 0;
        if (yielded < GOLD_MINER_CAP_PER_EXEC) {
          goldMinerYielded.set(chip.instanceId, yielded + 1);
          deltaCredits = 1;
          creditsEarned += 1;
          label = `+${deltaScore} +1¢`;
        } else {
          label = `+${deltaScore}`;
        }
        pushDir(pulse.dir);
        break;
      }

      case 'GREED_AMP': {
        const stacks = Math.floor((creditsHeldBase + creditsEarned) / 5);
        deltaMultAdd = Number((stacks * scaleAddFloat(0.4, lvl)).toFixed(2));
        label = deltaMultAdd > 0 ? `+${deltaMultAdd}x GREED` : 'GREED 0';
        pushDir(pulse.dir);
        break;
      }

      case 'NOVA_HUB': {
        const adj = countAdjacentChips(chip.x, chip.y);
        deltaMultAdd = Number((adj * scaleAddFloat(0.9, lvl)).toFixed(2));
        label = `+${deltaMultAdd}x NOVA`;
        pushDir(pulse.dir);
        break;
      }

      case 'PHASE_WARP': {
        deltaScore = scaleAddInt(15, lvl);
        label = `+${deltaScore} WARP`;
        const warpOrigin = getWarpOrigin(chip.x, chip.y, pulse.dir);
        nextPulses.push({
          fromX: warpOrigin.fromX,
          fromY: warpOrigin.fromY,
          dir: pulse.dir,
          warped: true,
        });
        break;
      }

      case 'TURBO_CAPACITOR': {
        const charges = (capacitorCharges.get(chip.instanceId) ?? 0) + 1;
        if (charges >= 2) {
          capacitorCharges.set(chip.instanceId, 0);
          deltaScore = scaleAddInt(120, lvl);
          deltaMultAdd = scaleAddFloat(4, lvl);
          kind = 'CAPACITOR_BURST';
          label = `+${deltaScore} +${deltaMultAdd}x BURST!`;
          pushDir(turnCCW(pulse.dir));
          pushDir(turnCW(pulse.dir));
        } else {
          capacitorCharges.set(chip.instanceId, charges);
          label = `CHARGE ${charges}/2`;
        }
        break;
      }

      case 'OVERDRIVE_LINK': {
        deltaScore = scaleAddInt(20, lvl);
        let restored = 0;
        if (!overdriveUsed.has(chip.instanceId)) {
          overdriveUsed.add(chip.instanceId);
          restored = restoreAdjacentDurability(chip.x, chip.y);
        }
        label = restored > 0 ? `+${deltaScore} +DUR` : `+${deltaScore}`;
        pushDir(pulse.dir);
        break;
      }

      case 'ENTROPY_SIPHON': {
        deltaScore = scaleAddInt(120, lvl);
        deltaMultAdd = scaleAddFloat(2.5, lvl);
        const broke = consumeDurability(chip);
        if (broke) {
          kind = 'SHATTER';
          label = `+${deltaScore} SHATTER!`;
        } else {
          label = `+${deltaScore} +${deltaMultAdd}x`;
        }
        pushDir(pulse.dir);
        break;
      }

      case 'LASER_FOCUS': {
        if (triggerCount >= 15) {
          deltaMultFactor = scaleExponent(1.5, lvl);
          label = `x${deltaMultFactor} FOCUS!`;
        } else {
          deltaScore = scaleAddInt(25, lvl);
          label = `+${deltaScore}`;
        }
        pushDir(pulse.dir);
        break;
      }

      case 'OMEGA_CORE': {
        deltaScore = scaleAddInt(100, lvl);
        deltaMultFactor = scaleExponent(1.5, lvl);
        if (!omegaBurstUsed.has(chip.instanceId)) {
          omegaBurstUsed.add(chip.instanceId);
          kind = 'CAPACITOR_BURST';
          label = `+${deltaScore} x${deltaMultFactor} Ω!`;
          for (const d of ORDER) pushDir(d);
        } else {
          label = `+${deltaScore} x${deltaMultFactor}`;
          pushDir(pulse.dir);
        }
        break;
      }
    }

    // === Boss OMEGA_FIREWALL Shield absorption (first 20 triggers shatter shield before scoring) ===
    if (omegaShield > 0) {
      omegaShield -= 1;
      deltaScore = 0;
      deltaMultAdd = 0;
      deltaMultFactor = 1;
      label = omegaShield === 0 ? 'SHIELD SHATTERED!' : `SHIELD ${omegaShield}`;
    } else {
      // === Passive Relic Triggers ===
      // QUANTUM_MIRROR: First OVERCLOCK rarity chip with active output triggers TWICE
      if (
        hasRelic('QUANTUM_MIRROR') &&
        !quantumMirrorUsed &&
        def.rarity === 'OVERCLOCK' &&
        (deltaScore > 0 || deltaMultAdd > 0 || deltaMultFactor > 1)
      ) {
        quantumMirrorUsed = true;
        deltaScore *= 2;
        deltaMultAdd = Number((deltaMultAdd * 2).toFixed(2));
        deltaMultFactor = Number((deltaMultFactor * deltaMultFactor).toFixed(2));
        label = `${label} MIRROR!`;
      }

      // TESLA_COIL: Every 5th trigger grants +40 Score
      if (hasRelic('TESLA_COIL') && triggerCount % 5 === 0) {
        deltaScore += 40;
        label = `${label} +40⌁`;
      }

      // SUPERCONDUCTOR: +0.2 Mult per step past step 40
      if (hasRelic('SUPERCONDUCTOR') && triggerCount > 40) {
        deltaMultAdd = Number((deltaMultAdd + 0.2).toFixed(2));
      }

      // PRISM_ENGINE: PRISM_SPLIT / CROSS_SPLIT grants +1.2 Mult
      if (
        hasRelic('PRISM_ENGINE') &&
        (chip.chipId === 'PRISM_SPLIT' || chip.chipId === 'CROSS_SPLIT')
      ) {
        deltaMultAdd = Number((deltaMultAdd + 1.2).toFixed(2));
        label = `${label} +1.2x`;
      }

      // WARP_DRIVE: CORNER_BOUNCE / MIRROR_WALL / PHASE_WARP grants +0.8 Mult
      if (
        hasRelic('WARP_DRIVE') &&
        (chip.chipId === 'CORNER_BOUNCE' ||
          chip.chipId === 'MIRROR_WALL' ||
          chip.chipId === 'PHASE_WARP')
      ) {
        deltaMultAdd = Number((deltaMultAdd + 0.8).toFixed(2));
        label = `${label} +0.8x`;
      }

      // GOLDEN_LOOP: 25+ triggers awards +3¢ immediately (once per Charge)
      if (hasRelic('GOLDEN_LOOP') && triggerCount >= 25 && !goldenLoopAwarded) {
        goldenLoopAwarded = true;
        deltaCredits += 3;
        creditsEarned += 3;
        label = `${label} +3¢ LOOP!`;
      }
    }

    baseScore += deltaScore;
    rawMult = Number(((rawMult + deltaMultAdd) * deltaMultFactor).toFixed(2));
    mult = computeEffectiveMult(rawMult);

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
      deltaCredits: deltaCredits || undefined,
      runningScore: baseScore,
      runningMult: mult,
      label,
      color: omegaShield > 0 ? '#FF3B30' : def.color,
      warped: pulse.warped,
    });

    for (const np of nextPulses) {
      queue.push(np);
    }
  }

  // Final output adjustments (ENTROPY_TAX, GLASS_CANNON, SINGULARITY_LENS, OVERCLOCK_SURGE)
  let finalBaseScore = baseScore;
  if (boss === 'ENTROPY_TAX' && (options.entropyTaxPenaltyCount ?? 0) > 0) {
    finalBaseScore = Math.round(finalBaseScore * 0.85);
  }

  let finalOutput = finalBaseScore * mult;
  if (hasRelic('GLASS_CANNON')) {
    finalOutput *= 1.75;
  }

  let singularityTriggered = false;
  if (hasRelic('SINGULARITY_LENS') && mult >= 20) {
    finalOutput *= 2.0;
    singularityTriggered = true;
  }

  if (contract === 'OVERCLOCK_SURGE') {
    finalOutput *= 1.5;
  }

  const finalDurabilities: Record<string, number> = {};
  const finalSectorBonuses: Record<string, number> = {};
  for (const chip of chipMap.values()) {
    if (chip.durability !== null) {
      finalDurabilities[chip.instanceId] = chip.durability;
    }
    if (chip.sectorBonusScore !== undefined) {
      finalSectorBonuses[chip.instanceId] = chip.sectorBonusScore;
    }
  }

  return {
    steps,
    finalBaseScore,
    finalMult: mult,
    totalOutput: Math.round(finalOutput),
    creditsEarned,
    triggerCount,
    effectiveStepCap,
    hitStepCap,
    shatteredInstanceIds: Array.from(shatteredIds),
    finalDurabilities,
    finalSectorBonuses,
    omegaShieldRemainingAfter: omegaShield,
    goldenLoopAwarded,
    singularityTriggered,
  };
}
