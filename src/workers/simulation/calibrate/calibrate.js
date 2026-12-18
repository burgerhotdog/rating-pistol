import { createRunEquipMap } from './runEquipMap';
import { getCeil } from './getCeil';
import { detectSustain } from './detectSustain';
import { createGetPenaltyMult } from '../penalty';
import { runRotation } from '../rotation';

const MAX_ROLLS_PER_STAT = 2;
const MAX_DPS_LOSS = 0.1;

export function getSustainWeight(baseRates, dpsCeilRates, sustainCeilRates, sustainParts) {
  const reference = {
    damage: dpsCeilRates.damage || sustainCeilRates.damage || baseRates.damage || 1,
  };
  const damageLoss = dpsCeilRates.damage > 0
    ? Math.max(0, (dpsCeilRates.damage - sustainCeilRates.damage) / dpsCeilRates.damage)
    : 0;
  const captured = {};
  const weights = {};

  for (const part of sustainParts) {
    const baseline = baseRates[part];
    const dpsValue = dpsCeilRates[part];
    const sustainValue = sustainCeilRates[part];
    const improvement = sustainValue - baseline;

    reference[part] = dpsValue || sustainValue || baseline || 1;
    captured[part] = improvement > 0
      ? Math.max(0, Math.min(1, (dpsValue - baseline) / improvement))
      : 0;
    // Discount the relative sustain value by the improvement already captured.
    weights[part] = damageLoss < MAX_DPS_LOSS && sustainValue > dpsValue
      ? MAX_DPS_LOSS * (1 - captured[part])
      : 0;
  }

  return { calibration: { reference, damage: 1, ...weights }, damageLoss, captured };
}

export function calibrate(cache, equipMaps, specId, equipEnergyReqs) {
  const { gameId } = cache;

  const fullRotation = runRotation(cache, equipMaps, specId, undefined, true);
  const getAdjustedRates = createGetPenaltyMult(cache, equipMaps, specId, equipEnergyReqs, fullRotation);
  const simulation = { fullRotation, getAdjustedRates };
  const runEquipMap = createRunEquipMap(cache, equipMaps, specId, equipEnergyReqs, { damage: 1 }, simulation);

  const baseResults = runEquipMap();
  const baseRates = baseResults.rates;

  const optimize = (calibration, maxRollsPerStat) => {
    const runEquipMap = createRunEquipMap(cache, equipMaps, specId, equipEnergyReqs, calibration, simulation);
    return getCeil(gameId, runEquipMap, specId, equipEnergyReqs[specId], maxRollsPerStat);
  };

  const dpsCeilResults = optimize({ damage: 1, healing: 0.001, shield: 0.001 });

  const sustainStats = detectSustain(gameId, runEquipMap);
  const sustainParts = Object.keys(sustainStats);

  // Early exit for characters that don't provide sustain
  if (sustainParts.length === 0) {
    return {
      calibration: { damage: 1 },
      dpsCeiling: dpsCeilResults.dps,
      scoreCeiling: dpsCeilResults.score,
    };
  }

  console.log(sustainStats);

  // Realistic (roll-capped) versions of both ceilings, used only to derive
  // the sustain weight so neither side benefits from unrealistic roll stacking.
  const cappedDpsCeilResults = optimize({ damage: 1, healing: 0.001, shield: 0.001 }, MAX_ROLLS_PER_STAT);
  const cappedSustainCeilResults = optimize({ reference: baseRates, damage: 0.001, ...Object.fromEntries(sustainParts.map((part) => [part, 1])) }, MAX_ROLLS_PER_STAT);

  const { calibration, damageLoss, captured } = getSustainWeight(
    baseRates, cappedDpsCeilResults.rates, cappedSustainCeilResults.rates, sustainParts,
  );

  const hybridCeilResults = optimize(calibration);

  printLogs(baseResults, dpsCeilResults, cappedDpsCeilResults, cappedSustainCeilResults, hybridCeilResults, sustainParts, calibration, damageLoss, captured);

  return {
    calibration,
    dpsCeiling: dpsCeilResults.dps,
    scoreCeiling: hybridCeilResults.score,
  };
}

function printLogs(baseResults, dpsCeilResults, cappedDpsCeilResults, cappedSustainCeilResults, hybridCeilResults, sustainParts, calibration, damageLoss, captured) {
  console.log(
    `Calibration (${sustainParts.join(', ')})\n` +
    `Damage loss: ${(damageLoss * 100).toFixed(1)}%\n` +
    sustainParts.map((part) =>
      `${part}: ${(captured[part] * 100).toFixed(1)}% captured, weight ${calibration[part].toFixed(3)}`
    ).join('\n')
  );

  const getPct = (a, b) => b !== 0
    ? a / b * 100
    : a === 0 ? 100 : Infinity;

  const fmtPct = (pct) => `${pct > 100 ? '+' : ''}${(pct - 100).toFixed(1)}%`;

  const row = (a, b) => ({
    DPS: fmtPct(getPct(a.damage, b.damage)),
    HPS: fmtPct(getPct(a.healing, b.healing)),
    SPS: fmtPct(getPct(a.shield, b.shield)),
  });

  console.table({
    'capped dpsCeil vs baseline (totals)': row(cappedDpsCeilResults.totals, baseResults.totals),
    'capped dpsCeil vs baseline (rates)': row(cappedDpsCeilResults.rates, baseResults.rates),
    'capped sustainCeil vs baseline (totals)': row(cappedSustainCeilResults.totals, baseResults.totals),
    'capped sustainCeil vs baseline (rates)': row(cappedSustainCeilResults.rates, baseResults.rates),
    'capped sustainCeil vs capped dpsCeil (totals)': row(cappedSustainCeilResults.totals, cappedDpsCeilResults.totals),
    'capped sustainCeil vs capped dpsCeil (rates)': row(cappedSustainCeilResults.rates, cappedDpsCeilResults.rates),
    'dpsCeil vs baseline (totals)': row(dpsCeilResults.totals, baseResults.totals),
    'dpsCeil vs baseline (rates)': row(dpsCeilResults.rates, baseResults.rates),
    'hybrid vs dpsCeil (totals)': row(hybridCeilResults.totals, dpsCeilResults.totals),
    'hybrid vs dpsCeil (rates)': row(hybridCeilResults.rates, dpsCeilResults.rates),
  });
}
