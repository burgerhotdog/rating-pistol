import { MAINSTAT, GI, ZZZ } from '@/data';
import { buildEquipMap, getTotals, toMergedObj } from '@/utils';
import { runRotation } from '../rotation';
import { createGetPenaltyMult } from '../penalty';

function getPreMergedMap(cache, specId) {
  const { baseMap, staticMap } = cache.member[specId];
  const statMap = toMergedObj(baseMap, staticMap);
  if (cache.gameId !== GI) return statMap;
  return toMergedObj(statMap, cache.teamResonance.stats);
}

function runEquipMap(preMerged, equipMap, rotation, partWeights, baseRates, getAdjustedRates) {
  const statMap = toMergedObj(preMerged, equipMap);

  const snapshots = rotation.snapshots(statMap);
  const totals = getTotals(snapshots);

  const rates = getAdjustedRates
    ? getAdjustedRates(equipMap, totals)
    : Object.fromEntries(
      Object.entries(totals).map(([part, total]) => [part, total / rotation.durationSeconds]),
    );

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

  const { reference, ...weights } = calibration;
  const partWeights = Object.entries(weights).filter(Boolean);

  if (cache.gameId !== ZZZ) {
    const fullRotation = simulation.fullRotation ?? runRotation(cache, equipMaps, { specId });
    const getAdjustedRates = simulation.getAdjustedRates ??
      createGetPenaltyMult(cache, equipMaps, specId, equipEnergyReqs, fullRotation);

    return (equipMap = {}) => runEquipMap(preMergedMap, equipMap, fullRotation, partWeights, reference, getAdjustedRates);
  }

  const equipListWithoutSlot6 = cache.member[specId].equipList.map(
    (equip, index) => index === 5 ? null : equip,
  );
  const equipMapWithoutSlot6 = buildEquipMap(equipListWithoutSlot6);

  const rotationWithoutSlot6 = runRotation(cache, {
    ...equipMaps,
    [specId]: equipMapWithoutSlot6,
  }, { specId });

  const rotationWithImpact = runRotation(cache, {
    ...equipMaps,
    [specId]: {
      ...equipMapWithoutSlot6,
      'impact%': MAINSTAT[ZZZ][5]['impact%'].value,
    },
  }, { specId });

  const rotationWithAnomalyMastery = runRotation(cache, {
    ...equipMaps,
    [specId]: {
      ...equipMapWithoutSlot6,
      'anomalyMastery%': MAINSTAT[ZZZ][5]['anomalyMastery%'].value,
    },
  }, { specId });

  return (equipMap = {}) => {
    if (equipMap['impact%']) {
      return runEquipMap(preMergedMap, equipMap, rotationWithImpact, partWeights, reference);
    }

    if (equipMap['anomalyMastery%']) {
      return runEquipMap(preMergedMap, equipMap, rotationWithAnomalyMastery, partWeights, reference);
    }

    return runEquipMap(preMergedMap, equipMap, rotationWithoutSlot6, partWeights, reference);
  }
}
