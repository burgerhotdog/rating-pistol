import { GI } from '@/data';
import { getTotals, toMergedObj } from '@/utils';
import { runRotation } from '../rotation';
import { getEquipEnergyReqs, getPenaltyMult } from '../penalty';

export function createEvaluateEquipMap(cache, equipMaps, evalId, calibration = { damage: 1 }) {
  const { gameId } = cache;
  const mCache = cache.member[evalId];
  const { snapshots: snapshotSpecs, energyRecord, durationSeconds } = runRotation(cache, equipMaps, evalId, true);
  const equipEnergyReqs = getEquipEnergyReqs(cache.gameId, energyRecord, equipMaps);

  const toMerge = [mCache.baseMap, mCache.staticMap];
  if (gameId === GI) {
    toMerge.push(cache.teamResonance.stats);
  }
  const preMerged = toMergedObj(...toMerge);

  const { reference, ...weights } = calibration;
  const partWeights = Object.entries(weights).filter(Boolean);

  const penaltyMultGetter = (equipMap = {}) =>
    getPenaltyMult(cache.gameId, equipEnergyReqs, { ...equipMaps, [evalId]: equipMap });

  return (evalEquipMap = {}) => {
    const evalStatMap = toMergedObj(preMerged, evalEquipMap);
    const snapshots = snapshotSpecs(evalStatMap);

    const totals = getTotals(snapshots);

    const fullScore = partWeights.reduce((acc, [part, weight]) => {
      const value = totals[part] ?? 0;
      const divisor = reference?.[part] || 1;

      return acc + value / divisor * weight;
    }, 0);

    const penaltyMult = penaltyMultGetter(evalEquipMap);

    const score = fullScore * penaltyMult / durationSeconds;
    const dps = totals.damage * penaltyMult / durationSeconds;

    return {
      snapshots,
      totals,
      fullScore,
      penaltyMult,
      score,
      dps,
    };
  };
}
