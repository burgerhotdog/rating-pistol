import { GI } from '@/data';
import { getTotals, toMergedObj } from '@/utils';
import { runRotation } from '../rotation';
import { getPenaltyMult } from '../penalty';

function getPreMergedMap(cache, specId) {
  const { baseMap, staticMap } = cache.member[specId];
  const statMap = toMergedObj(baseMap, staticMap);
  if (cache.gameId !== GI) return statMap;
  return toMergedObj(statMap, cache.teamResonance.stats);
}

function runEquipMap(preMerged, equipMap, resolveSnapshots, partWeights, baseRates, penaltyMultGetter, durationSeconds) {
  const statMap = toMergedObj(preMerged, equipMap);

  const snapshots = resolveSnapshots(statMap);
  const totals = getTotals(snapshots);

  const fullScore = partWeights.reduce((acc, [part, weight]) => {
    const value = totals[part] ?? 0;
    const divisor = baseRates?.[part] || 1;

    return acc + value / divisor * weight;
  }, 0);

  const penaltyMult = penaltyMultGetter(equipMap);

  const score = fullScore * penaltyMult / durationSeconds;
  const dps = totals.damage * penaltyMult / durationSeconds;

  return {
    snapshots,
    totals,
    fullScore,
    penaltyMult,
    durationSeconds,
    score,
    dps,
  };
}

export function createRunEquipMap(cache, equipMaps, specId, equipEnergyReqs, calibration) {
  const preMergedMap = getPreMergedMap(cache, specId);

  const { snapshots: resolveSnapshots, durationSeconds } = runRotation(cache, equipMaps, specId, true);

  const { reference, ...weights } = calibration;
  const partWeights = Object.entries(weights).filter(Boolean);

  const penaltyMultGetter = (equipMap = {}) =>
    getPenaltyMult(cache.gameId, equipEnergyReqs, { ...equipMaps, [specId]: equipMap });

  return (equipMap = {}) => runEquipMap(preMergedMap, equipMap, resolveSnapshots, partWeights, reference, penaltyMultGetter, durationSeconds);
}
