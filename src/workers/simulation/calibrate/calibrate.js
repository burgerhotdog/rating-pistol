import { createRunEquipMap } from './runEquipMap';
import { getCeil } from './getCeil';
import { detectSustain } from './detectSustain';
import { createGetPenaltyMult } from '../penalty';
import { runRotation } from '../rotation';

const getRates = ({ rates }) => rates;

// Cap applied only when comparing dps- vs sustain-focused ceilings to derive
// the sustain weight. Without it, the sustain ceiling can inflate its
// healing/shield gain by piling an unrealistic number of rolls (e.g. 5+ HP%
// rolls) onto a single artifact, which understates the real damage tradeoff.
// Does not affect the exposed dpsCeiling/scoreCeiling, which remain the true
// unconstrained ceilings.
const MAX_ROLLS_PER_STAT = 3;

function getSustainWeight(baseRates, dpsCeilResults, sustainCeilResults, sustainParts) {
  const dpsCeilRates = getRates(dpsCeilResults);
  const sustainCeilRates = getRates(sustainCeilResults);

  const pivotLoss = 0.01;
  const maxDpsLoss = 0.1;
  const minDamageWeight = 0.001;

  const sustainGain = sustainParts.reduce((acc, part) => {
    const baseline = baseRates[part] || 1;
    return acc + Math.max(0, sustainCeilRates[part] - dpsCeilRates[part]) / baseline;
  }, 0);

  if (sustainGain <= 0) return { damageWeight: 1, sustainWeight: 0, breakEven: 0 };

  const damageBaseline = baseRates.damage || 1;
  const dpsCeilDamageScore = dpsCeilRates.damage / damageBaseline;
  const damageLoss = Math.max(0, dpsCeilRates.damage - sustainCeilRates.damage) / damageBaseline;
  const damageLossPercent = dpsCeilDamageScore > 0
    ? damageLoss / dpsCeilDamageScore
    : 0;
  const breakEven = damageLoss / sustainGain;

  let damageWeight = 1;
  let sustainWeight;

  if (damageLossPercent <= pivotLoss) {
    const progress = damageLossPercent / pivotLoss;
    damageWeight = minDamageWeight + (1 - minDamageWeight) * progress;
    sustainWeight = 1 + (breakEven - 1) * progress;
  } else if (damageLossPercent < maxDpsLoss) {
    const progress = (damageLossPercent - pivotLoss) / (maxDpsLoss - pivotLoss);
    sustainWeight = breakEven * (1 - progress);
  } else {
    sustainWeight = 0;
  }

  return {
    damageWeight,
    sustainWeight,
    breakEven,
  };
}

export function calibrate(cache, equipMaps, specId, equipEnergyReqs) {
  const { gameId } = cache;

  const fullRotation = runRotation(cache, equipMaps, specId, undefined, true);
  const getAdjustedRates = createGetPenaltyMult(cache, equipMaps, specId, equipEnergyReqs, fullRotation);
  const simulation = { fullRotation, getAdjustedRates };
  const runEquipMap = createRunEquipMap(cache, equipMaps, specId, equipEnergyReqs, { damage: 1 }, simulation);

  const baseResults = runEquipMap();
  const baseRates = getRates(baseResults);

  const requiredEquipEr = equipEnergyReqs[specId];

  const optimize = (calibration, maxRollsPerStat) => {
    const runEquipMap = createRunEquipMap(cache, equipMaps, specId, equipEnergyReqs, calibration, simulation);
    return getCeil(gameId, runEquipMap, specId, requiredEquipEr, maxRollsPerStat);
  };

  const dpsCeilResults = optimize({ damage: 1, healing: 0.001, shield: 0.001 });

  const sustainParts = detectSustain(gameId, runEquipMap);

  // Early exit for characters that don't provide sustain
  if (sustainParts.length === 0) {
    return {
      calibration: { damage: 1 },
      dpsCeiling: dpsCeilResults.dps,
      scoreCeiling: dpsCeilResults.score,
    };
  }

  // Realistic (roll-capped) versions of both ceilings, used only to derive
  // the sustain weight so neither side benefits from unrealistic roll stacking.
  const dpsCalibrationResults = optimize({ damage: 1, healing: 0.001, shield: 0.001 }, MAX_ROLLS_PER_STAT);
  const sustainCeilResults = optimize({ reference: baseRates, damage: 0.001, ...Object.fromEntries(sustainParts.map((part) => [part, 1])) }, MAX_ROLLS_PER_STAT);

  const { damageWeight, sustainWeight, breakEven } = getSustainWeight(baseRates, dpsCalibrationResults, sustainCeilResults, sustainParts);

  const calibration = { reference: baseRates, damage: damageWeight, ...Object.fromEntries(sustainParts.map((part) => [part, sustainWeight])) };
  const hybridCeilResults = optimize(calibration);

  printLogs(dpsCeilResults, dpsCalibrationResults, sustainCeilResults, hybridCeilResults, sustainParts, damageWeight, sustainWeight, breakEven);

  return {
    calibration,
    dpsCeiling: dpsCeilResults.dps,
    scoreCeiling: hybridCeilResults.score,
  };
}

function fmtPct(value) {
  return `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`;
}

function getDiff(prev, next) {
  if (prev === 0) return 0;
  return next / prev * 100 - 100;
}

function printLogs(dpsCeilResults, dpsCalibrationResults, sustainCeilResults, hybridCeilResults, sustainParts, damageWeight, sustainWeight, breakEven) {
  const dpsCeilRates = getRates(dpsCeilResults);
  const dpsCalibrationRates = getRates(dpsCalibrationResults);
  const sustainCeilRates = getRates(sustainCeilResults);
  const hybridRates = getRates(hybridCeilResults);

  const row = (rates, baseline) => ({
    DPS: fmtPct(getDiff(baseline.damage, rates.damage)),
    HPS: fmtPct(getDiff(baseline.healing, rates.healing)),
    SPS: fmtPct(getDiff(baseline.shield, rates.shield)),
  });

  console.log(
    `Calibration (${sustainParts.join(', ')})\n` +
    `Break-even: ${breakEven.toFixed(3)}\n` +
    `Damage weight: ${damageWeight.toFixed(3)}\n` +
    `Sustain weight: ${sustainWeight.toFixed(3)}`
  );

  console.table({
    // Capped vs capped: isolates the real damage/sustain tradeoff from roll-stacking.
    'Sustain ceiling (vs capped DPS ceiling)': row(sustainCeilRates, dpsCalibrationRates),
    // Uncapped vs uncapped: both sides reflect the true achievable ceiling.
    'Hybrid result (vs DPS ceiling)': row(hybridRates, dpsCeilRates),
  });
}
