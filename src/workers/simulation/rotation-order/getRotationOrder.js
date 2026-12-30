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

export function withRotationOrder(cache, order) {
  return {
    ...cache,
    ...(order.length === 5 ? {
      rotationOrder: order,
    } : {
      memberIds: order,
      rotationOrder: undefined,
    }),
  };
}

export function getTestOrders(gameId, memberIds) {
  const [first, ...rest] = memberIds;

  if (
    gameId === WW &&
    Object.hasOwn(CHARACTER[WW][first], 'unison') &&
    memberIds.length === 3
  ) {
    const [a, b, c] = memberIds;
    return [[c, b, a, b, a]];
  }

  const permutations = getPermutations(rest);
  return permutations.map((perm) => [first, ...perm]);
}

export function getRotationOrder(cache, equipMaps) {
  let bestResults = { dps: -Infinity };

  const testOrders = getTestOrders(cache.gameId, cache.memberIds);

  for (const order of testOrders) {
    const testResults = testOrder(cache, equipMaps, order);

    if (testResults.dps > bestResults.dps) {
      bestResults = testResults;
    }
  }

  return bestResults;
}
