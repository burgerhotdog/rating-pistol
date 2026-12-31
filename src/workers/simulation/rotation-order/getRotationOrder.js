import { CHARACTER, WW } from '@/data';
import { toMergedObj } from '@/utils';
import { runRotation } from '../rotation';
import { getEquipEnergyReqs, createGetPenaltyMult } from '../penalty';

function getPermutations(arr) {
  if (arr.length <= 1) return [arr];

  return arr.flatMap((id, i) =>
    getPermutations(arr.filter((_, j) => i !== j))
      .map((rest) => [id, ...rest])
  );
}

export function getTestOrders(gameId, memberIds) {
  const [firstId, ...rest] = memberIds;

  if (gameId === WW) {
    if (CHARACTER[WW][firstId].unison && memberIds.length === 3) {
      const [a, b, c] = memberIds;
      return [[c, b, a, b, a]];
    }
  }

  return getPermutations(rest).map((perm) => [firstId, ...perm]);
}

export function withRotationOrder(cache, order) {
  const newCache = { ...cache };

  if (order.length === 5) {
    newCache.rotationOrder = order;
  } else {
    newCache.memberIds = order;
    newCache.rotationOrder = undefined;
  }

  return newCache;
}

function testOrder(cache, equipMaps, order) {
  const testCache = withRotationOrder(cache, order);
  const { charId } = testCache;
  const fullRotation = runRotation(testCache, equipMaps, { specId: charId });
  const equipEnergyReqs = getEquipEnergyReqs(cache.gameId, fullRotation.energyRecord, equipMaps);
  const getAdjustedRates = createGetPenaltyMult(testCache, equipMaps, charId, equipEnergyReqs, fullRotation);

  const { baseMap, staticMap } = testCache.member[charId];
  const statMap = toMergedObj(baseMap, staticMap, equipMaps[charId] ?? {}, testCache.teamResonance?.stats ?? {});
  const snapshots = fullRotation.snapshots(statMap).map(({ unresolved: _, ...snapshot }) => snapshot);
  const dps = getAdjustedRates(equipMaps[charId]).damage;

  return {
    rotationOrder: order,
    snapshots,
    dps,
    equipEnergyReqs,
  };
}

export function getRotationOrder(cache, equipMaps) {
  const { gameId, memberIds } = cache;
  let bestResults = { dps: -Infinity };

  for (const order of getTestOrders(gameId, memberIds)) {
    const testResults = testOrder(cache, equipMaps, order);

    if (testResults.dps > bestResults.dps) {
      bestResults = testResults;
    }
  }

  return bestResults;
}
