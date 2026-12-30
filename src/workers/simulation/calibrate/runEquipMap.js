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

function runEquipMap(preMerged, equipMap, resolveSnapshots, partWeights, baseRates, getAdjustedRates) {
  const statMap = toMergedObj(preMerged, equipMap);

  const snapshots = resolveSnapshots(statMap);
  const totals = getTotals(snapshots);

  const rates = getAdjustedRates(equipMap, totals);

  let score = 0;
  for (const [part, weight] of partWeights) {
    const divisor = baseRates?.[part] || 1;
    score += rates[part] / divisor * weight;
  }

  return {
    snapshots,
    totals,
    rates,
    score,
  };
}

export function createRunEquipMap(cache, equipMaps, specId, equipEnergyReqs, calibration, simulation = {}) {
  const preMergedMap = getPreMergedMap(cache, specId);

  const fullRotation = simulation.fullRotation ?? runRotation(cache, equipMaps, { specId });
  const { snapshots: resolveSnapshots } = fullRotation;

  const { reference, ...weights } = calibration;
  const partWeights = Object.entries(weights).filter(Boolean);

  const getAdjustedRates = simulation.getAdjustedRates ??
    createGetPenaltyMult(cache, equipMaps, specId, equipEnergyReqs, fullRotation);

  return (equipMap = {}) => runEquipMap(preMergedMap, equipMap, resolveSnapshots, partWeights, reference, getAdjustedRates);
}
