import assert from 'node:assert/strict';
import {
  ALL_BOSS_IDS,
  getInitialLockedTilesForBoss,
  OMEGA_SHIELD_TRIGGERS,
} from '../src/data/bosses';
import {
  ALL_CHIP_IDS,
  getEffectiveMaxDurability,
  scaleAddFloat,
  scaleAddInt,
  scaleExponent,
} from '../src/data/chips';
import { ALL_CONTRACT_IDS } from '../src/data/contracts';
import { ALL_RELIC_IDS, MAX_RELICS } from '../src/data/relics';
import {
  calculateInterest,
  GameStateEngine,
  getQuotaForNode,
} from '../src/engine/gameState';
import {
  GOLD_MINER_CAP_PER_EXEC,
  MAX_TRIGGER_STEPS,
  SIGNAL_DAMPENER_STEP_CAP,
  simulateExecution,
  SUPERCONDUCTOR_STEP_BONUS,
} from '../src/engine/gridEngine';
import { getDailySeed } from '../src/engine/rng';
import {
  getPurgeCost,
  getUpgradeCost,
  SPONSORED_SHOP_CREDIT_BONUS,
} from '../src/engine/shopEngine';
import {
  ChipId,
  ChipLevel,
  PlacedChip,
  RelicId,
} from '../src/engine/types';

function chip(
  instanceId: string,
  chipId: ChipId,
  x: number,
  y: number,
  rotation = 0,
  level: ChipLevel = 1
): PlacedChip {
  return {
    instanceId,
    deckId: `deck_${instanceId}`,
    chipId,
    level,
    x,
    y,
    rotation,
    durability: getEffectiveMaxDurability(chipId, level),
    shattered: false,
    sectorBonusScore: 0,
  };
}

// =========================================================================
// Test 1: All 24 Chips Roster Trigger Without Errors
// =========================================================================
assert.equal(ALL_CHIP_IDS.length, 24, 'Must have exactly 24 distinct chips');
assert.equal(ALL_RELIC_IDS.length, 12, 'Must have exactly 12 distinct relics');
assert.equal(ALL_BOSS_IDS.length, 8, 'Must have exactly 8 distinct boss modifiers');
assert.equal(ALL_CONTRACT_IDS.length, 6, 'Must have exactly 6 distinct corrupted contracts');

for (const chipId of ALL_CHIP_IDS) {
  const singleBoard: PlacedChip[] = [chip(`solo_${chipId}`, chipId, 2, 1, 0, 1)];
  const res = simulateExecution(singleBoard, { creditsHeld: 25 });
  const hitSteps = res.steps.filter((s) => s.kind !== 'MISS' && s.chipId === chipId);
  assert.ok(hitSteps.length >= 1, `Chip ${chipId} must trigger cleanly`);
}
console.log(
  `[PASS] Test 1 (Content Rosters & 24-Chip Trigger Smoke): 24 chips, 12 relics, 8 bosses, 6 contracts`
);

// =========================================================================
// Test 2: Infinite Loop Safety Caps (Normal 200 / Superconductor 260 / Dampener 90 / Both 150)
// =========================================================================
const cornerRingBoard: PlacedChip[] = [
  chip('cb1', 'CORNER_BOUNCE', 2, 0, 0),
  chip('echo1', 'ECHO_LOOP', 3, 0, 0),
  chip('cb2', 'CORNER_BOUNCE', 4, 0, 0),
  chip('cb3', 'CORNER_BOUNCE', 4, 4, 0),
  chip('cb4', 'CORNER_BOUNCE', 2, 4, 0),
];
const t0 = performance.now();
const ringRes = simulateExecution(cornerRingBoard);
const ringMs = performance.now() - t0;
assert.equal(ringRes.hitStepCap, true);
assert.equal(ringRes.effectiveStepCap, MAX_TRIGGER_STEPS);
assert.equal(ringRes.triggerCount, MAX_TRIGGER_STEPS);
assert.ok(ringMs < 150, `Corner loop must terminate fast (${ringMs.toFixed(2)}ms)`);

const warpMirrorBoard: PlacedChip[] = [
  chip('warp_e', 'PHASE_WARP', 4, 2, 0),
  chip('mirror_w', 'MIRROR_WALL', 1, 2, 0),
  chip('warp_w', 'PHASE_WARP', 0, 2, 0),
];
const t1 = performance.now();
const warpRes = simulateExecution(warpMirrorBoard);
const warpMs = performance.now() - t1;
assert.equal(warpRes.steps.some((s) => s.warped === true), true);
assert.equal(warpRes.hitStepCap, true);
assert.equal(warpRes.triggerCount, MAX_TRIGGER_STEPS);
assert.ok(warpMs < 150);

const superRes = simulateExecution(cornerRingBoard, {
  relics: ['SUPERCONDUCTOR'],
});
assert.equal(superRes.effectiveStepCap, MAX_TRIGGER_STEPS + SUPERCONDUCTOR_STEP_BONUS);
assert.equal(superRes.triggerCount, 260);
assert.equal(superRes.hitStepCap, true);

const dampRes = simulateExecution(cornerRingBoard, {
  activeBossId: 'SIGNAL_DAMPENER',
});
assert.equal(dampRes.effectiveStepCap, SIGNAL_DAMPENER_STEP_CAP);
assert.equal(dampRes.triggerCount, 90);
assert.equal(dampRes.hitStepCap, true);

const dampSuperRes = simulateExecution(cornerRingBoard, {
  activeBossId: 'SIGNAL_DAMPENER',
  relics: ['SUPERCONDUCTOR'],
});
assert.equal(
  dampSuperRes.effectiveStepCap,
  SIGNAL_DAMPENER_STEP_CAP + SUPERCONDUCTOR_STEP_BONUS
);
assert.equal(dampSuperRes.triggerCount, 150);

console.log(
  `[PASS] Test 2 (Loop Cap Safety): Base=${ringRes.triggerCount} (${ringMs.toFixed(2)}ms), Warp=${warpRes.triggerCount} (${warpMs.toFixed(2)}ms), Super=${superRes.triggerCount}, Damp=${dampRes.triggerCount}, Damp+Super=${dampSuperRes.triggerCount}`
);

// =========================================================================
// Test 3: MK-I / MK-II / MK-III Scaling & Phase 2 Chip Mechanics
// =========================================================================
assert.equal(scaleAddInt(15, 1), 15);
assert.equal(scaleAddInt(15, 2), 24);
assert.equal(scaleAddInt(15, 3), 38);
assert.equal(scaleAddFloat(1.5, 1), 1.5);
assert.equal(scaleAddFloat(1.5, 2), 2.4);
assert.equal(scaleAddFloat(1.5, 3), 3.75);
assert.equal(scaleExponent(2, 1), 2);
assert.equal(scaleExponent(2, 2), 2.5);
assert.equal(scaleExponent(2, 3), 3);
assert.equal(getEffectiveMaxDurability('OVERCLOCK_X2', 1), 2);
assert.equal(getEffectiveMaxDurability('OVERCLOCK_X2', 2), 3);
assert.equal(getEffectiveMaxDurability('OVERCLOCK_X2', 3), 4);

const mkBoard: PlacedChip[] = [
  chip('amp2', 'AMP_NODE', 2, 1, 0, 2),
  chip('sp3', 'SPARK_GEN', 2, 0, 0, 3),
  chip('oc3', 'OVERCLOCK_X2', 3, 2, 0, 3),
];
const mkRes = simulateExecution(mkBoard);
assert.equal(mkRes.finalBaseScore, 38);
assert.equal(mkRes.finalMult, 10.2);
assert.equal(mkRes.totalOutput, Math.round(38 * 10.2));

const goldLoopBoard: PlacedChip[] = [
  ...cornerRingBoard,
  chip('gm1', 'GOLD_MINER', 4, 2, 0, 1),
];
const goldRes = simulateExecution(goldLoopBoard);
assert.equal(goldRes.creditsEarned, GOLD_MINER_CAP_PER_EXEC);

console.log(
  `[PASS] Test 3 (MK-I/II/III Scaling & Gold Cap): MK-III out=${mkRes.totalOutput}, GoldCap=${goldRes.creditsEarned}¢`
);

// =========================================================================
// Test 4: All 12 Passive Relics Mechanical Verification
// =========================================================================
// 4.1 TESLA_COIL (+40 score every 5th trigger)
const fiveTriggerBoard: PlacedChip[] = [
  chip('s1', 'SPARK_GEN', 2, 1), // 1 (N)
  chip('s2', 'SPARK_GEN', 3, 2), // 2 (E)
  chip('s3', 'SPARK_GEN', 2, 3), // 3 (S)
  chip('s4', 'SPARK_GEN', 1, 2), // 4 (W)
  chip('s5', 'SPARK_GEN', 2, 0), // 5 (N depth 2) -> +40 Tesla bonus!
];
const base5 = simulateExecution(fiveTriggerBoard);
const tesla5 = simulateExecution(fiveTriggerBoard, { relics: ['TESLA_COIL'] });
assert.equal(tesla5.finalBaseScore, base5.finalBaseScore + 40, 'TESLA_COIL +40 on 5th trigger');

// 4.2 SUPERCONDUCTOR (+60 cap & +0.2 mult per step past 40 -> 220 steps * 0.2 = +44 mult)
assert.ok(
  superRes.finalMult >= 1 + (260 - 40) * 0.2 - 0.01,
  `SUPERCONDUCTOR must add +0.2 mult per step past 40 (got ${superRes.finalMult})`
);

// 4.3 GLASS_CANNON (x1.75 output + 2 charges on next sector)
const gcBase = simulateExecution([chip('g1', 'TURBO_GEN', 2, 1)]);
const gcRelic = simulateExecution([chip('g1', 'TURBO_GEN', 2, 1)], {
  relics: ['GLASS_CANNON'],
});
assert.equal(gcRelic.totalOutput, Math.round(gcBase.totalOutput * 1.75));
const gcEngine = new GameStateEngine(1001);
gcEngine.getState().relics.push('GLASS_CANNON');
gcEngine.getState().phase = 'SHOP';
gcEngine.advanceToNextSector();
assert.equal(gcEngine.getState().maxCharges, 2, 'GLASS_CANNON lowers maxCharges to 2');
assert.equal(gcEngine.getState().chargesLeft, 2);

// 4.4 QUANTUM_MIRROR (1st active OVERCLOCK triggers twice; ignores 0-output capacitor charge)
const qmBoard: PlacedChip[] = [
  chip('qc_charge', 'QUANTUM_CAPACITOR', 2, 1), // N depth 1: 0-output charge 1/3 (must NOT waste mirror)
  chip('oc_first', 'OVERCLOCK_X2', 3, 2),       // E depth 1: OVERCLOCK -> x2 mirrored to x4!
  chip('oc_second', 'OVERCLOCK_X2', 2, 3),      // S depth 1: 2nd OVERCLOCK -> normal x2 only!
  chip('sp_w', 'SPARK_GEN', 1, 2),              // W depth 1: +15
];
const qmRes = simulateExecution(qmBoard, { relics: ['QUANTUM_MIRROR'] });
assert.equal(qmRes.finalMult, 8, 'QUANTUM_MIRROR should make 1st OVERCLOCK_X2 x4 and 2nd x2 -> 8x');

// 4.5 CRYPTO_MINER (Interest cap 10¢ + +1 mult per 10¢ held)
assert.equal(calculateInterest(50, []), 5);
assert.equal(calculateInterest(50, ['CRYPTO_MINER']), 10);
const cmRes = simulateExecution([chip('s1', 'SPARK_GEN', 2, 1)], {
  creditsHeld: 35,
  relics: ['CRYPTO_MINER'],
});
assert.equal(cmRes.finalMult, 4, 'CRYPTO_MINER with 35¢ grants +3 starting mult (1 -> 4)');

// 4.6 REPAIR_NANITES (+1 max durability when placed)
const rnEngine = new GameStateEngine(1002);
rnEngine.getState().relics.push('REPAIR_NANITES');
rnEngine.getState().hand.push({
  handId: 'h_rn_test',
  deckId: 'd_rn_test',
  chipId: 'OVERCLOCK_X2',
  level: 1,
  rotation: 0,
});
const rnPlace = rnEngine.placeHandCardAt('h_rn_test', 2, 1);
assert.equal(rnPlace.ok, true);
assert.equal(rnPlace.placed?.durability, 3, 'REPAIR_NANITES boosts MK-I OVERCLOCK_X2 dur 2 -> 3');

// 4.7 OVERLOAD_CORE (2nd Core wave on final Charge -> 8 pulses)
const ocNorm = simulateExecution([chip('s1', 'SPARK_GEN', 2, 1)], {
  relics: ['OVERLOAD_CORE'],
  isFinalCharge: false,
});
const ocFinal = simulateExecution([chip('s1', 'SPARK_GEN', 2, 1)], {
  relics: ['OVERLOAD_CORE'],
  isFinalCharge: true,
});
assert.equal(ocNorm.triggerCount, 1);
assert.equal(ocFinal.triggerCount, 2, 'OVERLOAD_CORE fires 2 waves on final charge');
assert.equal(ocFinal.finalBaseScore, ocNorm.finalBaseScore * 2);

// 4.8 PRISM_ENGINE (+1.2 mult per PRISM_SPLIT / CROSS_SPLIT)
const peRes = simulateExecution(
  [chip('p1', 'PRISM_SPLIT', 2, 1), chip('p2', 'CROSS_SPLIT', 3, 2)],
  { relics: ['PRISM_ENGINE'] }
);
assert.equal(peRes.finalMult, 3.4, 'PRISM_ENGINE adds +1.2x per split (1 + 1.2 + 1.2 = 3.4)');

// 4.9 VOID_BATTERY (+12 starting score per empty non-core tile)
const vbRes = simulateExecution([chip('s1', 'SPARK_GEN', 2, 1)], {
  relics: ['VOID_BATTERY'],
});
// 24 non-core tiles - 1 chip = 23 empty * 12 = 276 + 15 SPARK_GEN = 291
assert.equal(vbRes.finalBaseScore, 23 * 12 + 15, 'VOID_BATTERY grants +12 per empty tile');

// 4.10 GOLDEN_LOOP (+3¢ once when reaching 25+ triggers)
const glRes = simulateExecution(cornerRingBoard, { relics: ['GOLDEN_LOOP'] });
assert.equal(glRes.goldenLoopAwarded, true);
assert.equal(glRes.creditsEarned, 3, 'GOLDEN_LOOP grants +3¢ once at 25+ triggers');

// 4.11 WARP_DRIVE (+0.8 mult on CORNER_BOUNCE / MIRROR_WALL / PHASE_WARP)
const wdRes = simulateExecution(
  [chip('mw', 'MIRROR_WALL', 2, 1), chip('cb', 'CORNER_BOUNCE', 3, 2)],
  { relics: ['WARP_DRIVE'] }
);
assert.equal(wdRes.finalMult, 2.6, 'WARP_DRIVE adds +0.8x per bounce/mirror/warp (1 + 1.6 = 2.6)');

// 4.12 SINGULARITY_LENS (x2.0 final output when mult >= 20)
const lowMultBoard: PlacedChip[] = [
  chip('sp', 'SPARK_GEN', 2, 1),
  chip('mc', 'MULT_CORE', 3, 2), // mult = 4 (< 20)
];
const slLow = simulateExecution(lowMultBoard, { relics: ['SINGULARITY_LENS'] });
assert.equal(slLow.singularityTriggered, false);
assert.equal(slLow.totalOutput, Math.round(15 * 4));

const highMultBoard: PlacedChip[] = [
  chip('sp', 'SPARK_GEN', 2, 1),       // +15
  chip('mc1', 'MULT_CORE', 3, 2, 0, 3), // +7.5 -> 8.5
  chip('oc3', 'OVERCLOCK_X3', 2, 3, 0, 1), // x3 -> 25.5 (>= 20!)
];
const slHighBase = simulateExecution(highMultBoard);
const slHigh = simulateExecution(highMultBoard, { relics: ['SINGULARITY_LENS'] });
assert.equal(slHigh.singularityTriggered, true);
assert.equal(
  slHigh.totalOutput,
  Math.round(slHighBase.finalBaseScore * slHighBase.finalMult * 2)
);

console.log('[PASS] Test 4 (All 12 Passive Relics Verified Deterministically): 12/12 OK');

// =========================================================================
// Test 5: All 8 Boss Modifiers Mechanical Verification
// =========================================================================
// 5.1 FIREWALL_LOCK
const fwEngine = new GameStateEngine(2001);
fwEngine.getState().activeBossId = 'FIREWALL_LOCK';
fwEngine.getState().lockedTiles = getInitialLockedTilesForBoss('FIREWALL_LOCK');
assert.deepEqual(fwEngine.getState().lockedTiles, ['1,0', '3,0', '1,4', '3,4']);
const fwCard = fwEngine.getState().hand[0];
const fwPlace = fwEngine.placeHandCardAt(fwCard.handId, 1, 0);
assert.equal(fwPlace.ok, false);
assert.equal(fwPlace.reason, 'LOCKED');

// 5.2 BURNT_CIRCUIT (Shattered chip permanently locks its tile)
const bcEngine = new GameStateEngine(2002);
bcEngine.getState().activeBossId = 'BURNT_CIRCUIT';
bcEngine.getState().boardChips = [chip('fragile_bc', 'OVERCLOCK_X3', 2, 1, 0, 1)]; // dur 1
bcEngine.beginExecution();
bcEngine.completeExecution();
assert.ok(
  bcEngine.getState().lockedTiles.includes('2,1'),
  'BURNT_CIRCUIT must lock shattered chip tile (2,1)'
);
const bcTryOverwrite = bcEngine.placeHandCardAt(bcEngine.getState().hand[0].handId, 2, 1);
assert.equal(bcTryOverwrite.ok, false);
assert.equal(bcTryOverwrite.reason, 'LOCKED');

// 5.3 ENTROPY_TAX (1¢ per place + undo refund; 0¢ penalty -15% base score + undo refund)
const etEngine = new GameStateEngine(2003);
etEngine.getState().activeBossId = 'ENTROPY_TAX';
etEngine.getState().credits = 1;
const etCard1 = etEngine.getState().hand[0];
const etCard2 = etEngine.getState().hand[1];
assert.equal(etEngine.placeHandCardAt(etCard1.handId, 2, 1).ok, true);
assert.equal(etEngine.getState().credits, 0, 'ENTROPY_TAX drains 1¢ on place');
assert.equal(etEngine.placeHandCardAt(etCard2.handId, 3, 2).ok, true);
assert.equal(etEngine.getState().entropyTaxZeroCreditPlacements, 1, 'ENTROPY_TAX records 0¢ penalty');
// Undo second (0¢) placement -> penalty clears
etEngine.undoLastPlacement();
assert.equal(etEngine.getState().entropyTaxZeroCreditPlacements, 0);
// Undo first (1¢) placement -> credit refunds cleanly!
etEngine.undoLastPlacement();
assert.equal(etEngine.getState().credits, 1);

const etPenaltySim = simulateExecution([chip('t1', 'TURBO_GEN', 2, 1)], {
  activeBossId: 'ENTROPY_TAX',
  entropyTaxPenaltyCount: 1,
});
assert.equal(etPenaltySim.finalBaseScore, Math.round(35 * 0.85), 'ENTROPY_TAX applies -15% base score');

// 5.4 SIGNAL_DAMPENER (already verified 90 cap in Test 2)
assert.equal(dampRes.triggerCount, 90);

// 5.5 CORE_THROTTLE (Odd charge: N/S only; Even charge: E/W only)
const ctBoard: PlacedChip[] = [
  chip('north_chip', 'SPARK_GEN', 2, 1),
  chip('east_chip', 'TURBO_GEN', 3, 2),
];
const ctOdd = simulateExecution(ctBoard, { activeBossId: 'CORE_THROTTLE', chargeOrdinal: 1 });
const ctEven = simulateExecution(ctBoard, { activeBossId: 'CORE_THROTTLE', chargeOrdinal: 2 });
assert.equal(ctOdd.finalBaseScore, 15, 'CORE_THROTTLE odd charge hits only N/S');
assert.equal(ctEven.finalBaseScore, 35, 'CORE_THROTTLE even charge hits only E/W');

// 5.6 STATIC_INTERFERENCE (Max 2 placements per Charge)
const siEngine = new GameStateEngine(2006);
siEngine.getState().activeBossId = 'STATIC_INTERFERENCE';
siEngine.getState().maxPlacementsPerCharge = 2;
siEngine.getState().placementsLeft = 2;
assert.equal(siEngine.placeHandCardAt(siEngine.getState().hand[0].handId, 2, 1).ok, true);
assert.equal(siEngine.placeHandCardAt(siEngine.getState().hand[0].handId, 3, 2).ok, true);
const siThird = siEngine.placeHandCardAt(siEngine.getState().hand[0].handId, 1, 2);
assert.equal(siThird.ok, false);
assert.equal(siThird.reason, 'NO_PLACEMENTS_LEFT');

// 5.7 OVERHEAT_LIMIT (Mult > 10 compressed: 10 + (m - 10) * 0.5)
const ohBoard: PlacedChip[] = [
  chip('mc1', 'MULT_CORE', 2, 1, 0, 3), // +7.5 -> 8.5
  chip('mc2', 'MULT_CORE', 3, 2, 0, 2), // +4.8 -> 13.3
  chip('oc2', 'OVERCLOCK_X2', 2, 3, 0, 1), // *2 -> raw 26.6 -> 10 + (26.6 - 10) * 0.5 = 18.3
];
const ohRes = simulateExecution(ohBoard, { activeBossId: 'OVERHEAT_LIMIT' });
assert.equal(ohRes.finalMult, 18.3, 'OVERHEAT_LIMIT compresses raw mult 26.6 -> 18.3');

// 5.8 OMEGA_FIREWALL (Ante 8 Node C: 4 corners locked, 1.35x quota, 20-hit shield)
const omegaEngine = new GameStateEngine(2008);
omegaEngine.getState().ante = 8;
omegaEngine.getState().nodeIndex = 1; // Node B -> next is Ante 8 Node C!
omegaEngine.getState().phase = 'SHOP';
const omegaState = omegaEngine.advanceToNextSector();
assert.equal(omegaState.activeBossId, 'OMEGA_FIREWALL');
assert.deepEqual(omegaState.lockedTiles, ['0,0', '4,0', '0,4', '4,4']);
assert.equal(omegaState.quota, Math.round(getQuotaForNode(8, 2) * 1.35));
assert.equal(omegaState.omegaShieldRemaining, OMEGA_SHIELD_TRIGGERS);

// Shield absorbs first 20 hits (0 score), scores starting on hit 21
const shieldSmallSim = simulateExecution([chip('s1', 'TURBO_GEN', 2, 1)], {
  activeBossId: 'OMEGA_FIREWALL',
  omegaShieldRemaining: 20,
});
assert.equal(shieldSmallSim.finalBaseScore, 0, 'Shield absorbs single hit (0 score)');
assert.equal(shieldSmallSim.omegaShieldRemainingAfter, 19);

const shieldBreakSim = simulateExecution(cornerRingBoard, {
  activeBossId: 'OMEGA_FIREWALL',
  omegaShieldRemaining: 20,
});
assert.equal(shieldBreakSim.omegaShieldRemainingAfter, 0, '200-step loop shatters 20-hit shield');
assert.ok(shieldBreakSim.totalOutput > 0, 'Triggers after shield break generate score');
const first20ScoreSum = shieldBreakSim.steps
  .filter((s) => s.kind !== 'MISS')
  .slice(0, 20)
  .reduce((acc, s) => acc + s.deltaScore, 0);
assert.equal(first20ScoreSum, 0, 'Exact first 20 triggers must deal 0 score while breaking shield');

console.log('[PASS] Test 5 (All 8 Boss Modifiers Verified Deterministically): 8/8 OK');

// =========================================================================
// Test 6: All 6 Corrupted Contracts Verification
// =========================================================================
function clearWithContract(
  contractId: (typeof ALL_CONTRACT_IDS)[number],
  presetRelics: RelicId[] = []
) {
  const e = new GameStateEngine(3000);
  e.getState().relics = [...presetRelics];
  e.getState().offeredContractId = contractId;
  const accepted = e.acceptContract();
  assert.equal(accepted, true, `Contract ${contractId} must be accepted cleanly`);
  return e;
}

// 6.1 DARK_DEAL: locks 3 outer tiles, +6¢ payout
const dd = clearWithContract('DARK_DEAL');
assert.equal(dd.getState().lockedTiles.length, 3);
dd.getState().boardChips = [chip('b1', 'OMEGA_CORE', 2, 1, 0, 3)];
dd.beginExecution();
dd.completeExecution();
assert.equal(dd.getState().lastPayout?.contractCredits, 6);

// 6.2 SPEED_HACK: -1 Charge, +8¢ & +1 freeShopRerolls
const sh = clearWithContract('SPEED_HACK');
assert.equal(sh.getState().chargesLeft, 2);
sh.getState().boardChips = [chip('b1', 'OMEGA_CORE', 2, 1, 0, 3)];
sh.beginExecution();
sh.completeExecution();
assert.equal(sh.getState().lastPayout?.contractCredits, 8);
assert.equal(sh.getState().freeShopRerolls, 1);

// 6.3 FRAGILE_GRID: max 2 placements, +1 freeShopUpgrades
const fg = clearWithContract('FRAGILE_GRID');
assert.equal(fg.getState().maxPlacementsPerCharge, 2);
fg.getState().boardChips = [chip('b1', 'OMEGA_CORE', 2, 1, 0, 3)];
fg.beginExecution();
fg.completeExecution();
assert.equal(fg.getState().freeShopUpgrades, 1);

// 6.4 HIGH_STAKES: +35% quota, +1 Relic (or +12¢ when relics full)
const hs1 = clearWithContract('HIGH_STAKES');
assert.equal(hs1.getState().quota, Math.round(150 * 1.35));
hs1.getState().boardChips = [chip('b1', 'OMEGA_CORE', 2, 1, 0, 3)];
hs1.beginExecution();
hs1.completeExecution();
assert.equal(hs1.getState().relics.length, 1, 'HIGH_STAKES awards free Relic when slot open');

const hsFull = clearWithContract('HIGH_STAKES', [
  'TESLA_COIL',
  'SUPERCONDUCTOR',
  'GLASS_CANNON',
  'QUANTUM_MIRROR',
  'CRYPTO_MINER',
]);
hsFull.getState().boardChips = [chip('b1', 'OMEGA_CORE', 2, 1, 0, 3)];
hsFull.beginExecution();
hsFull.completeExecution();
assert.equal(hsFull.getState().relics.length, MAX_RELICS);
assert.equal(hsFull.getState().lastPayout?.contractCredits, 12, 'HIGH_STAKES awards +12¢ when relics full');

// 6.5 BLIND_PROTOCOL: +7¢ on clear
const bp = clearWithContract('BLIND_PROTOCOL');
assert.equal(bp.getState().activeContractId, 'BLIND_PROTOCOL');
bp.getState().boardChips = [chip('b1', 'OMEGA_CORE', 2, 1, 0, 3)];
bp.beginExecution();
bp.completeExecution();
assert.equal(bp.getState().lastPayout?.contractCredits, 7);

// 6.6 OVERCLOCK_SURGE: durability chips lose 2 dur/hit (shatters MK-I OVERCLOCK_X2 in 1 hit!) + x1.5 output
const surgeBase = simulateExecution([
  chip('sp', 'SPARK_GEN', 2, 0),
  chip('oc', 'OVERCLOCK_X2', 2, 1, 0, 1), // dur 2
]);
const surgeOn = simulateExecution(
  [chip('sp', 'SPARK_GEN', 2, 0), chip('oc', 'OVERCLOCK_X2', 2, 1, 0, 1)],
  { activeContractId: 'OVERCLOCK_SURGE' }
);
assert.equal(surgeBase.shatteredInstanceIds.length, 0);
assert.deepEqual(
  surgeOn.shatteredInstanceIds,
  ['oc'],
  'OVERCLOCK_SURGE shatters dur-2 chip in 1 hit'
);
assert.equal(surgeOn.totalOutput, Math.round(surgeBase.totalOutput * 1.5));

console.log('[PASS] Test 6 (All 6 Corrupted Contracts Verified Deterministically): 6/6 OK');

// =========================================================================
// Test 7: Black Market Shop v3 (Relics, Free Tokens, Boss 1-of-3 Relic Draft)
// =========================================================================
const shopEngine = new GameStateEngine(4001);
shopEngine.getState().nodeIndex = 2;
shopEngine.getState().nodeType = 'ELITE';
shopEngine.getState().boardChips = [chip('boss_kill', 'OMEGA_CORE', 2, 1, 0, 3)];
shopEngine.beginExecution();
shopEngine.completeExecution();
assert.equal(shopEngine.getState().phase, 'SECTOR_CLEARED');
assert.equal(shopEngine.getState().pendingRelicChoices.length, 3, 'Boss clear prepares 3 Relic choices');

// Enter BOSS_RELIC_PICK and pick 1st relic -> transitions cleanly into SHOP
shopEngine.proceedAfterSectorClear();
assert.equal(shopEngine.getState().phase, 'BOSS_RELIC_PICK');
const pickedRelic = shopEngine.getState().pendingRelicChoices[0];
shopEngine.pickBossRelic(pickedRelic);
assert.equal(shopEngine.getState().phase, 'SHOP');
assert.ok(shopEngine.getState().relics.includes(pickedRelic));
assert.equal(shopEngine.getState().shop?.offers.length, 4);
assert.equal(shopEngine.getState().shop?.relicOffers.length, 2, 'Shop exposes 2-slot Relic Shelf');

// Free reroll + Free upgrade token consumption + Relic purchase + Max-5 guard
shopEngine.getState().credits = 100;
shopEngine.getState().freeShopRerolls = 1;
shopEngine.getState().freeShopUpgrades = 1;

const creditsBeforeFreeReroll = shopEngine.getState().credits;
assert.equal(shopEngine.rerollShop().ok, true);
assert.equal(shopEngine.getState().credits, creditsBeforeFreeReroll, 'Free reroll costs 0¢');
assert.equal(shopEngine.getState().freeShopRerolls, 0);
assert.equal(shopEngine.getState().shop?.rerollCost, 3, 'Free reroll does not escalate rerollCost');

const creditsBeforeFreeUpg = shopEngine.getState().credits;
const upgTarget = shopEngine.getState().ownedDeck[0];
assert.equal(shopEngine.upgradeDeckChip(upgTarget.deckId).ok, true);
assert.equal(shopEngine.getState().credits, creditsBeforeFreeUpg, 'Free upgrade costs 0¢');
assert.equal(upgTarget.level, 2);
assert.equal(shopEngine.getState().freeShopUpgrades, 0);

// Buy Relic from Relic Shelf
const relicOffer0 = shopEngine.getState().shop!.relicOffers[0];
const buyRelicRes = shopEngine.buyShopRelic(relicOffer0.offerId);
assert.equal(buyRelicRes.ok, true);
assert.ok(shopEngine.getState().relics.includes(relicOffer0.relicId));

// Max 5 Relics Guard
while (shopEngine.getState().relics.length < MAX_RELICS) {
  const nextUnowned = ALL_RELIC_IDS.find((r) => !shopEngine.getState().relics.includes(r))!;
  shopEngine.getState().relics.push(nextUnowned);
}
const relicOffer1 = shopEngine.getState().shop!.relicOffers[1];
const fullBuyRes = shopEngine.buyShopRelic(relicOffer1.offerId);
assert.equal(fullBuyRes.ok, false);
assert.equal(fullBuyRes.reason, 'RELIC_SLOTS_FULL');

// Standard paid upgrade/purge escalation check
assert.equal(getUpgradeCost(1), 6);
assert.equal(getUpgradeCost(2), 10);
assert.equal(getUpgradeCost(3), null);
assert.equal(getPurgeCost(0), 4);
const purgeRes = shopEngine.purgeDeckChip(
  shopEngine.getState().ownedDeck[shopEngine.getState().ownedDeck.length - 1].deckId
);
assert.equal(purgeRes.ok, true);
assert.equal(shopEngine.getState().shop?.purgeCost, 6);

console.log(
  `[PASS] Test 7 (Shop v3, Relic Shelf, Free Tokens & Boss Relic Draft): OK`
);

// =========================================================================
// Test 8: Daily Challenge Deterministic Seed (YYYY-MM-DD)
// =========================================================================
const seedDay1A = getDailySeed('2026-12-27');
const seedDay1B = getDailySeed('2026-12-27');
const seedDay2 = getDailySeed('2026-12-28');
assert.equal(seedDay1A, seedDay1B, 'Same date must produce identical Daily Seed');
assert.notEqual(seedDay1A, seedDay2, 'Different dates must produce distinct Daily Seeds');

const dailyA = new GameStateEngine();
dailyA.startDailyRun('2026-12-27');
const dailyB = new GameStateEngine();
dailyB.startDailyRun('2026-12-27');

assert.equal(dailyA.getState().runMode, 'DAILY');
assert.equal(dailyA.getState().dailyDateKey, '2026-12-27');
assert.deepEqual(
  dailyA.exportRunState(),
  dailyB.exportRunState(),
  'Two Daily Runs on same YYYY-MM-DD must have 100% identical deck, hand, contract & RNG state'
);

// Even opening the shop must yield identical stock + relic shelf!
dailyA.getState().phase = 'SECTOR_CLEARED';
dailyB.getState().phase = 'SECTOR_CLEARED';
dailyA.openShop();
dailyB.openShop();
assert.deepEqual(
  dailyA.getState().shop,
  dailyB.getState().shop,
  'Daily Challenge Shop offers & Relic shelf must be 100% deterministic'
);

console.log(
  `[PASS] Test 8 (Daily Challenge Determinism 2026-12-27 -> seed #${seedDay1A}): OK`
);

// =========================================================================
// Test 9: localStorage v3 Round-Trip & v2 -> v3 Graceful Migration
// =========================================================================
const exportedV3 = shopEngine.exportRunState();
assert.equal(exportedV3.schemaVersion, 3);
const restoredV3 = new GameStateEngine(1);
assert.equal(restoredV3.importRunState(JSON.parse(JSON.stringify(exportedV3))), true);
assert.deepEqual(
  restoredV3.exportRunState(),
  exportedV3,
  'v3 RunState round-trip must be 100% lossless'
);

// Verify deterministic live preview after v3 restore
const previewEngineA = new GameStateEngine(777);
const previewEngineB = new GameStateEngine(1);
assert.equal(previewEngineB.importRunState(previewEngineA.exportRunState()), true);
const cardA = previewEngineA.getState().hand[0];
const cardB = previewEngineB.getState().hand[0];
assert.deepEqual(
  previewEngineA.previewPlacement(cardA, 2, 1),
  previewEngineB.previewPlacement(cardB, 2, 1),
  'Live preview must be 100% deterministic across v3 save/load'
);

// Graceful v2 -> v3 migration test (synthetic Phase 2 save missing all v3 fields)
const legacyV2Save = {
  schemaVersion: 2,
  seed: 55555,
  rngState: 55555,
  nextIdCounter: 42,
  ante: 3,
  nodeIndex: 1,
  nodeType: 'HEAVY',
  sector: 8,
  quota: 3800,
  sectorScore: 400,
  totalRunScore: 9500,
  credits: 18,
  sectorCombatCredits: 2,
  purgeCount: 1,
  chargesLeft: 2,
  maxCharges: 3,
  placementsLeft: 3,
  maxPlacementsPerCharge: 3,
  boardChips: [],
  placedThisChargeIds: [],
  lockedTiles: [],
  ownedDeck: [
    { deckId: 'deck_1', chipId: 'SPARK_GEN', level: 2 },
    { deckId: 'deck_2', chipId: 'AMP_NODE', level: 1 },
    { deckId: 'deck_3', chipId: 'CORNER_BOUNCE', level: 1 },
    { deckId: 'deck_4', chipId: 'PRISM_SPLIT', level: 1 },
    { deckId: 'deck_5', chipId: 'OVERCLOCK_X2', level: 2 },
  ],
  drawPile: [],
  hand: [{ handId: 'hand_1', deckId: 'deck_1', chipId: 'SPARK_GEN', level: 2, rotation: 0 }],
  discardPile: [],
  selectedHandId: null,
  phase: 'SHOP',
  lastSimulation: null,
  lastPayout: null,
  shop: {
    offers: [],
    rerollCost: 3,
    purgeCost: 6,
  },
  executionCount: 10,
  endlessMode: false,
};

const migratedEngine = new GameStateEngine(1);
assert.equal(
  migratedEngine.importRunState(legacyV2Save),
  true,
  'Legacy v2 RunState must migrate gracefully to v3'
);
const migState = migratedEngine.getState();
assert.equal(migState.schemaVersion, 3);
assert.equal(migState.runMode, 'STANDARD');
assert.deepEqual(migState.relics, []);
assert.equal(migState.activeBossId, null);
assert.equal(migState.activeContractId, null);
assert.deepEqual(migState.shop?.relicOffers, []);
assert.equal(migState.ante, 3);
assert.equal(migState.credits, 18);
assert.equal(migState.reviveUsedInRun, false);
assert.equal(migState.shop?.adBoostUsed, false);

console.log('[PASS] Test 9 (localStorage v3 Round-Trip & v2->v3 Migration): OK');

// =========================================================================
// Test 10: v1.1 Monetization Engine (Emergency Revive & Sponsored Shop Boost)
// =========================================================================
// 10.1 Emergency Revive: once-per-run guard, restores 1 charge, preserves board & score
const revEngine = new GameStateEngine(9100);
revEngine.getState().boardChips = [chip('stay1', 'SPARK_GEN', 2, 1)];
revEngine.getState().sectorScore = 100;
revEngine.getState().chargesLeft = 0;
revEngine.getState().phase = 'GAME_OVER';
revEngine.getState().hand = [];

assert.equal(revEngine.canUseEmergencyRevive(), true);
assert.equal(revEngine.grantEmergencyRevive(), true, 'First Emergency Revive must succeed');
assert.equal(revEngine.getState().phase, 'PLANNING');
assert.equal(revEngine.getState().chargesLeft, 1);
assert.equal(revEngine.getState().reviveUsedInRun, true);
assert.equal(revEngine.getState().sectorScore, 100, 'Revive must preserve sectorScore');
assert.equal(revEngine.getState().boardChips.length, 1, 'Revive must preserve boardChips');
assert.ok(revEngine.getState().hand.length > 0, 'Revive must draw hand if empty');

// Second revive attempt in same run must be rejected even if GAME_OVER again
revEngine.getState().chargesLeft = 0;
revEngine.getState().phase = 'GAME_OVER';
assert.equal(revEngine.canUseEmergencyRevive(), false);
assert.equal(revEngine.grantEmergencyRevive(), false, 'Second revive in same run must fail');

// 10.2 Sponsored Shop Boost: once-per-shop guard, +3 credits, free reroll without escalating rerollCost
const boostEngine = new GameStateEngine(9200);
boostEngine.getState().phase = 'SECTOR_CLEARED';
boostEngine.openShop();
assert.equal(boostEngine.canUseSponsoredShopBoost(), true);
const creditsBefore = boostEngine.getState().credits;
const rerollCostBefore = boostEngine.getState().shop!.rerollCost;
const oldOfferIds = boostEngine.getState().shop!.offers.map((o) => o.offerId);

const boostRes1 = boostEngine.applySponsoredShopBoost();
assert.equal(boostRes1.ok, true, 'First Sponsored Shop Boost must succeed');
assert.equal(boostEngine.getState().shop!.adBoostUsed, true);
assert.equal(
  boostEngine.getState().credits,
  creditsBefore + SPONSORED_SHOP_CREDIT_BONUS,
  'Sponsored Shop Boost grants +3 credits'
);
assert.equal(
  boostEngine.getState().shop!.rerollCost,
  rerollCostBefore,
  'Sponsored Shop Boost must NOT escalate rerollCost'
);
const newOfferIds = boostEngine.getState().shop!.offers.map((o) => o.offerId);
assert.notDeepEqual(newOfferIds, oldOfferIds, 'Sponsored Shop Boost must refresh shop offers');

// Second boost in same shop visit must fail
assert.equal(boostEngine.canUseSponsoredShopBoost(), false);
const boostRes2 = boostEngine.applySponsoredShopBoost();
assert.equal(boostRes2.ok, false);
assert.equal(boostRes2.reason, 'AD_BOOST_ALREADY_USED');

// 10.3 v3 Round-trip preserves both reviveUsedInRun & adBoostUsed
boostEngine.getState().reviveUsedInRun = true;
const expMon = boostEngine.exportRunState();
const impMon = new GameStateEngine(1);
assert.equal(impMon.importRunState(JSON.parse(JSON.stringify(expMon))), true);
assert.equal(impMon.getState().reviveUsedInRun, true);
assert.equal(impMon.getState().shop?.adBoostUsed, true);

console.log(
  '[PASS] Test 10 (v1.1 Monetization: Emergency Revive, Sponsored Shop Boost & v3 Persist): OK'
);
console.log('\nALL v1.1.0 SMOKE TESTS PASSED SUCCESSFULLY.');
