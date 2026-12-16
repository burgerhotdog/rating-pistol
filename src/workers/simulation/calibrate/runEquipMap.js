import { GI } from '@/data';
import { getTotals, toMergedObj } from '@/utils';
import { runRotation } from '../rotation';
import { createGetPenaltyMult } from '../penalty';

function getPreMergedMap(cache, specId) {
  const { baseMap, staticMap } = cache.member[specId];
  const statMap = toMergedObj(baseMap, staticMap);
  if (cache.gameId !== GI) return statMap;
  return toMergedObj(statMap, cache.teamResonance.stats);
}

function runEquipMap(preMerged, equipMap, resolveSnapshots, partWeights, baseRates, getAdjustedRates, durationSeconds) {
  const statMap = toMergedObj(preMerged, equipMap);

  const snapshots = resolveSnapshots(statMap);
  const totals = getTotals(snapshots);

  const fullScore = partWeights.reduce((acc, [part, weight]) => {
    const value = totals[part] ?? 0;
    const divisor = baseRates?.[part] || 1;

    return acc + value / divisor * weight;
  }, 0);

  const rates = getAdjustedRates(equipMap, totals);
  const score = partWeights.reduce((acc, [part, weight]) => {
    const divisor = baseRates?.[part] || 1;
    return acc + rates[part] / divisor * weight;
  }, 0);

  return {
    snapshots,
    totals,
    fullScore,
    rates,
    durationSeconds,
    score,
    dps: rates.damage,
  };
}

export function createRunEquipMap(cache, equipMaps, specId, equipEnergyReqs, calibration, simulation = {}) {
  const preMergedMap = getPreMergedMap(cache, specId);

  const fullRotation = simulation.fullRotation ?? runRotation(cache, equipMaps, specId);
  const { snapshots: resolveSnapshots, durationSeconds } = fullRotation;

  const { reference, ...weights } = calibration;
  const partWeights = Object.entries(weights).filter(Boolean);

  const getAdjustedRates = simulation.getAdjustedRates ??
    createGetPenaltyMult(cache, equipMaps, specId, equipEnergyReqs, fullRotation);

  return (equipMap = {}) => runEquipMap(preMergedMap, equipMap, resolveSnapshots, partWeights, reference, getAdjustedRates, durationSeconds);
}
